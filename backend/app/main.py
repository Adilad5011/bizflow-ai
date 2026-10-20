"""FastAPI entry point for BizFlow AI backend."""

from contextlib import asynccontextmanager
from typing import List, Optional
from fastapi import FastAPI, Depends, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import desc

from backend.app.config import settings
from backend.app.database import get_db, init_db, engine
from backend.app.models import (
    TaskModel,
    ApprovalDecisionModel,
    ToolExecutionModel,
    AuditEventModel,
)
from backend.app.schemas import (
    TaskCreateRequest,
    TaskResponse,
    ApprovalResponse,
    ApprovalDecisionRequest,
    AuditEventResponse,
    OrderLookupRequest,
    RefundEligibilityRequest,
    ExecuteRefundRequest,
)
from backend.app.tools import (
    lookup_order,
    check_refund_eligibility,
    execute_refund,
    ToolExecutionError,
    ActionBlockedError,
)
from backend.app.workflow import run_workflow, decide_approval


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize database tables on startup
    init_db()
    yield


app = FastAPI(
    title="BizFlow AI Backend API",
    description="FastAPI service for BizFlow AI workflow execution, Supabase PostgreSQL persistence, and human approval gating.",
    version="1.0.0",
    lifespan=lifespan,
)

# Enable CORS for Next.js frontend (localhost:3000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "service": "BizFlow AI Backend API",
        "status": "online",
        "supabase_configured": settings.is_supabase_configured,
        "environment": settings.ENVIRONMENT,
        "database_dialect": engine.dialect.name,
    }


@app.get("/api/health")
def health_check(db: Session = Depends(get_db)):
    try:
        # Verify database connectivity
        db.execute(TaskModel.__table__.select().limit(1))
        db_status = "connected"
    except Exception as e:
        db_status = f"error: {str(e)}"

    return {
        "status": "healthy" if db_status == "connected" else "unhealthy",
        "database": db_status,
        "database_dialect": engine.dialect.name,
        "supabase_configured": settings.is_supabase_configured,
        "auto_approval_threshold": settings.AUTO_APPROVAL_THRESHOLD,
    }


# ============================================================================
# Task Endpoints
# ============================================================================

@app.post("/api/tasks", response_model=TaskResponse, status_code=status.HTTP_201_CREATED)
def create_task(payload: TaskCreateRequest, db: Session = Depends(get_db)):
    """Run a new workflow task and persist all outputs and audit trails."""
    task = run_workflow(
        db=db,
        request_text=payload.request_text,
        scenario=payload.scenario,
        order_id=payload.order_id,
    )
    return task


@app.get("/api/tasks", response_model=List[TaskResponse])
def list_tasks(limit: int = 50, db: Session = Depends(get_db)):
    """List all persisted workflow tasks ordered newest first."""
    return db.query(TaskModel).order_by(desc(TaskModel.created_at)).limit(limit).all()


@app.get("/api/tasks/{task_id}", response_model=TaskResponse)
def get_task(task_id: str, db: Session = Depends(get_db)):
    """Retrieve full details of a task including tool executions and audit events."""
    task = db.query(TaskModel).filter(TaskModel.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail=f"Task '{task_id}' not found.")
    return task


# ============================================================================
# Human Approval Endpoints
# ============================================================================

@app.get("/api/approvals", response_model=List[ApprovalResponse])
def list_approvals(
    status_filter: Optional[str] = Query(default=None, description="pending | approved | rejected"),
    db: Session = Depends(get_db),
):
    """List approval decision records."""
    query = db.query(ApprovalDecisionModel)
    if status_filter:
        query = query.filter(ApprovalDecisionModel.status == status_filter)
    return query.order_by(desc(ApprovalDecisionModel.created_at)).all()


@app.post("/api/approvals/{approval_id}/decide", response_model=ApprovalResponse)
def handle_approval_decision(
    approval_id: str,
    payload: ApprovalDecisionRequest,
    db: Session = Depends(get_db),
):
    """Approve or reject a sensitive action proposal."""
    try:
        approval = decide_approval(
            db=db,
            approval_id=approval_id,
            decision=payload.decision,
            reviewer_note=payload.reviewer_note or "",
        )
        return approval
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


# ============================================================================
# Audit Trail Endpoints
# ============================================================================

@app.get("/api/audit", response_model=List[AuditEventResponse])
def list_audit_events(
    task_id: Optional[str] = None,
    limit: int = 100,
    db: Session = Depends(get_db),
):
    """Retrieve persisted audit trail events."""
    query = db.query(AuditEventModel)
    if task_id:
        query = query.filter(AuditEventModel.task_id == task_id)
    return query.order_by(desc(AuditEventModel.created_at)).limit(limit).all()


# ============================================================================
# Callable Demo Tools Direct Invocation
# ============================================================================

@app.post("/api/tools/order-lookup")
def call_order_lookup(payload: OrderLookupRequest):
    """Directly call the order lookup demo tool."""
    try:
        return lookup_order(payload.order_id)
    except ToolExecutionError as e:
        raise HTTPException(status_code=404, detail=str(e))


@app.post("/api/tools/refund-eligibility")
def call_refund_eligibility(payload: RefundEligibilityRequest):
    """Directly call the refund eligibility demo tool."""
    try:
        return check_refund_eligibility(
            order_id=payload.order_id,
            reason=payload.reason or "",
            threshold=settings.AUTO_APPROVAL_THRESHOLD,
        )
    except ToolExecutionError as e:
        raise HTTPException(status_code=404, detail=str(e))


@app.post("/api/tools/execute-refund")
def call_execute_refund(
    payload: ExecuteRefundRequest,
    approval_status: str = Query(default="pending", description="Must be 'approved' to authorize"),
):
    """Attempt executing a sensitive refund. Blocks if approval is not granted."""
    try:
        return execute_refund(
            task_id=payload.task_id,
            order_id=payload.order_id,
            amount=payload.amount,
            approval_status=approval_status,
        )
    except ActionBlockedError as e:
        raise HTTPException(status_code=403, detail=str(e))
