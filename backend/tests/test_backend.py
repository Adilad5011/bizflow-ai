"""Automated test suite for BizFlow AI Backend.

Tests cover:
- Requirement 6: Tool registry functions (order lookup and refund eligibility)
- Requirement 7: Approval enforcement (blocking sensitive action when pending/rejected)
- Requirement 8: Persistence of tool outputs and approval decisions
- Requirement 9: Blocked execution before approval
- Requirement 10: Records remain available across backend restarts
"""

import os
import tempfile
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from starlette.testclient import TestClient

from backend.app.database import Base, get_db
from backend.app.models import (
    TaskModel,
    ApprovalDecisionModel,
    ToolExecutionModel,
    AuditEventModel,
)
from backend.app.tools import (
    lookup_order,
    check_refund_eligibility,
    execute_refund,
    ToolExecutionError,
    ActionBlockedError,
)
from backend.app.workflow import run_workflow, decide_approval
from backend.app.main import app


@pytest.fixture
def test_db():
    """Create a temporary persistent database for test execution."""
    fd, path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    db_url = f"sqlite:///{path}"
    engine = create_engine(db_url, connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = TestingSessionLocal()

    yield session, path

    session.close()
    engine.dispose()
    if os.path.exists(path):
        os.remove(path)


# ============================================================================
# 1. Tool Function Tests
# ============================================================================

def test_tool_order_lookup_success_and_failure():
    """Verify lookup_order returns expected data and handles failure modes."""
    # Existing order
    res = lookup_order("ORD-48213")
    assert res["success"] is True
    assert res["order"]["item"] == "Wireless Noise-Cancelling Headphones"
    assert res["order"]["amount"] == 129.99

    # Non-existent order
    with pytest.raises(ToolExecutionError) as exc_info:
        lookup_order("ORD-NONEXISTENT")
    assert "was not found" in str(exc_info.value)

    # Simulated gateway timeout failure
    with pytest.raises(ToolExecutionError) as exc_info:
        lookup_order("ORD-48213", simulate_failure=True)
    assert "504 Gateway Timeout" in str(exc_info.value)


def test_tool_refund_eligibility_and_thresholds():
    """Verify refund eligibility tool correctly computes thresholds and risk levels."""
    # Order below $50 threshold -> auto-approved
    low_res = check_refund_eligibility("ORD-47790", threshold=50.0)
    assert low_res["eligible"] is True
    assert low_res["amount"] == 42.50
    assert low_res["requires_human_approval"] is False
    assert low_res["risk_level"] == "Low"

    # Order above $50 threshold ($249.00) -> requires human approval
    high_res = check_refund_eligibility("ORD-47512", threshold=50.0)
    assert high_res["eligible"] is True
    assert high_res["amount"] == 249.00
    assert high_res["requires_human_approval"] is True
    assert high_res["risk_level"] == "High"


def test_sensitive_action_blocked_before_approval():
    """Verify execute_refund strictly blocks sensitive action until approval."""
    # Pending approval must be blocked
    with pytest.raises(ActionBlockedError) as exc_info:
        execute_refund("TSK-1001", "ORD-47512", 249.00, approval_status="pending")
    assert "BLOCKED" in str(exc_info.value)

    # Rejected approval must be blocked
    with pytest.raises(ActionBlockedError) as exc_info:
        execute_refund("TSK-1001", "ORD-47512", 249.00, approval_status="rejected")
    assert "REJECTED" in str(exc_info.value)

    # Approved executes simulated refund
    res = execute_refund("TSK-1001", "ORD-47512", 249.00, approval_status="approved")
    assert res["status"] == "authorized"
    assert res["amount"] == 249.00
    assert "simulated" in res["simulation_note"].lower()


# ============================================================================
# 2. Workflow Orchestration & Persistence Tests
# ============================================================================

def test_workflow_execution_and_gating(test_db):
    """Verify workflow halts on sensitive action and records all tool outputs in DB."""
    session, _ = test_db

    task = run_workflow(
        db=session,
        request_text="I want a refund for my office chair. It broke.",
        scenario="approval",
        order_id="ORD-47512",
    )

    assert task.status == "needs_review"
    assert task.result_headline == "Waiting for human approval"

    # Verify tool execution records are persisted
    tool_execs = session.query(ToolExecutionModel).filter(ToolExecutionModel.task_id == task.id).all()
    tool_names = [t.tool_name for t in tool_execs]
    assert "lookup_order" in tool_names
    assert "check_refund_eligibility" in tool_names
    assert "execute_refund" in tool_names

    # execute_refund tool call must be recorded as 'blocked'
    blocked_exec = next(t for t in tool_execs if t.tool_name == "execute_refund")
    assert blocked_exec.status == "blocked"
    assert "BLOCKED" in blocked_exec.error_message

    # Verify approval record is persisted in pending state
    approval = session.query(ApprovalDecisionModel).filter(ApprovalDecisionModel.task_id == task.id).first()
    assert approval is not None
    assert approval.status == "pending"
    assert float(approval.amount) == 249.00

    # Verify audit events persisted
    audit_events = session.query(AuditEventModel).filter(AuditEventModel.task_id == task.id).all()
    assert len(audit_events) >= 5

    # Now approve the decision
    decided = decide_approval(
        db=session,
        approval_id=approval.id,
        decision="approved",
        reviewer_note="Defect confirmed via photos",
    )
    assert decided.status == "approved"

    # Task status must transition to completed
    session.refresh(task)
    assert task.status == "completed"
    assert task.result_headline == "Refund approved by reviewer"

    # A successful execute_refund tool call is now recorded
    execs_after = session.query(ToolExecutionModel).filter(
        ToolExecutionModel.task_id == task.id,
        ToolExecutionModel.tool_name == "execute_refund",
        ToolExecutionModel.status == "success",
    ).all()
    assert len(execs_after) == 1


def test_workflow_rejection_polite_response(test_db):
    """Verify rejection blocks refund and outputs a polite non-refund message."""
    session, _ = test_db

    task = run_workflow(
        db=session,
        request_text="Refund my chair please",
        scenario="approval",
        order_id="ORD-47512",
    )

    approval = session.query(ApprovalDecisionModel).filter(ApprovalDecisionModel.task_id == task.id).first()
    decided = decide_approval(
        db=session,
        approval_id=approval.id,
        decision="rejected",
        reviewer_note="Beyond return policy window",
    )
    assert decided.status == "rejected"

    session.refresh(task)
    assert task.status == "completed"
    assert task.result_headline == "Refund rejected by reviewer"
    assert "unable to approve a refund" in task.draft_response.lower()


# ============================================================================
# 3. Requirement 10: Persistence Across Backend Restarts
# ============================================================================

def test_persistence_across_backend_restart(test_db):
    """Verify all records, tool outputs, and audit events remain accessible after restart."""
    session, db_path = test_db

    # Create a task in initial backend session
    task = run_workflow(
        db=session,
        request_text="Broken headphones refund request",
        scenario="approval",
        order_id="ORD-48213",
    )
    task_id = task.id
    approval_id = session.query(ApprovalDecisionModel).filter(ApprovalDecisionModel.task_id == task_id).first().id

    # Commit and simulate backend shutdown
    session.commit()
    session.close()

    # Restart backend: new engine, new connection pool, new session to same database
    new_engine = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False})
    NewSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=new_engine)
    new_session = NewSessionLocal()

    # Query reloaded backend
    reloaded_task = new_session.query(TaskModel).filter(TaskModel.id == task_id).first()
    assert reloaded_task is not None
    assert reloaded_task.request_text == "Broken headphones refund request"
    assert reloaded_task.status == "needs_review"

    # Check tool executions persisted
    tool_execs = new_session.query(ToolExecutionModel).filter(ToolExecutionModel.task_id == task_id).all()
    assert len(tool_execs) >= 2

    # Check approval persisted
    reloaded_approval = new_session.query(ApprovalDecisionModel).filter(ApprovalDecisionModel.id == approval_id).first()
    assert reloaded_approval is not None
    assert reloaded_approval.status == "pending"

    # Check audit events persisted
    audit_events = new_session.query(AuditEventModel).filter(AuditEventModel.task_id == task_id).all()
    assert len(audit_events) >= 4

    new_session.close()
    new_engine.dispose()


# ============================================================================
# 4. FastAPI Endpoints Integration Tests
# ============================================================================

def test_fastapi_api_endpoints(test_db):
    """Test REST API routes using TestClient."""
    session, _ = test_db

    def override_get_db():
        try:
            yield session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)

    # Health check
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "healthy"

    # Create task
    task_res = client.post("/api/tasks", json={
        "request_text": "Desk lamp flickers, request refund",
        "scenario": "approval",
        "order_id": "ORD-46988"
    })
    assert task_res.status_code == 201
    task_data = task_res.json()
    assert task_data["status"] == "needs_review"
    task_id = task_data["id"]

    # List tasks
    list_res = client.get("/api/tasks")
    assert list_res.status_code == 200
    assert any(t["id"] == task_id for t in list_res.json())

    # Get single task
    get_res = client.get(f"/api/tasks/{task_id}")
    assert get_res.status_code == 200
    assert len(get_res.json()["tool_executions"]) >= 2

    # List approvals
    appr_res = client.get("/api/approvals?status_filter=pending")
    assert appr_res.status_code == 200
    approvals = appr_res.json()
    assert len(approvals) >= 1
    approval_id = approvals[0]["id"]

    # Blocked tool execution endpoint test: 403 when pending
    blocked_res = client.post("/api/tools/execute-refund", json={
        "task_id": task_id,
        "order_id": "ORD-46988",
        "amount": 64.00,
    }, params={"approval_status": "pending"})
    assert blocked_res.status_code == 403
    assert "BLOCKED" in blocked_res.json()["detail"]

    # Decide approval via API
    decide_res = client.post(f"/api/approvals/{approval_id}/decide", json={
        "decision": "approved",
        "reviewer_note": "Approved via test suite"
    })
    assert decide_res.status_code == 200
    assert decide_res.json()["status"] == "approved"

    # Verify audit log includes decision
    audit_res = client.get(f"/api/audit?task_id={task_id}")
    assert audit_res.status_code == 200
    actions = [e["action"] for e in audit_res.json()]
    assert any("approved refund" in a.lower() for a in actions)

    app.dependency_overrides.clear()
