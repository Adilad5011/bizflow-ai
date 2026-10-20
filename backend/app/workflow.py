"""Workflow engine orchestrating tasks, tool executions, approvals, and audit trails."""

import uuid
from datetime import datetime, timezone
from typing import Dict, Any, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import desc

from backend.app.config import settings
from backend.app.models import (
    TaskModel,
    ApprovalDecisionModel,
    ToolExecutionModel,
    AuditEventModel,
    utc_now,
)
from backend.app.tools import (
    MOCK_ORDERS,
    lookup_order,
    check_refund_eligibility,
    execute_refund,
    ToolExecutionError,
    ActionBlockedError,
)

# Deterministic classification rules (transparently documented - no fake LLM claims)
INTENT_RULES = [
    {"category": "Refund Request", "keywords": ["refund", "money back", "reimburse", "return"], "priority": "High"},
    {"category": "Damaged Item Complaint", "keywords": ["damaged", "broken", "cracked", "defective"], "priority": "High"},
    {"category": "Shipping Delay", "keywords": ["late", "delay", "shipping", "tracking", "arrive"], "priority": "Low"},
    {"category": "Billing Question", "keywords": ["charge", "charged", "invoice", "billing"], "priority": "Medium"},
]


def classify_text(text: str) -> Tuple[str, str]:
    normalized = text.lower()
    for rule in INTENT_RULES:
        if any(k in normalized for k in rule["keywords"]):
            return rule["category"], rule["priority"]
    return "General Inquiry", "Low"


def run_workflow(
    db: Session,
    request_text: str,
    scenario: str = "success",
    order_id: str = None,
) -> TaskModel:
    """Run the complete deterministic workflow, persisting all steps in the database."""
    category, priority = classify_text(request_text)

    # Pick an order based on scenario and threshold
    if not order_id:
        if scenario == "approval":
            # Pick order that exceeds threshold to demonstrate human approval
            order_id = "ORD-47512"  # $249.00
        elif scenario == "failure":
            order_id = "ORD-47790"
        else:
            order_id = "ORD-48213"  # $129.99

    task_count = db.query(TaskModel).count() + 1001
    task_id = f"TSK-{task_count}-{uuid.uuid4().hex[:4].upper()}"
    apr_id = f"APR-{task_count}-{uuid.uuid4().hex[:4].upper()}"

    task = TaskModel(
        id=task_id,
        title=f"Process request for {order_id}",
        request_text=request_text,
        category=category,
        priority=priority,
        scenario=scenario,
        status="running",
        order_id=order_id,
        created_at=utc_now(),
        updated_at=utc_now(),
    )
    db.add(task)
    db.flush()

    audit_seq = db.query(AuditEventModel).count()

    def emit_audit(step_name: str, action: str, result: str, verification_status: str, approval_status: str):
        nonlocal audit_seq
        audit_seq += 1
        event = AuditEventModel(
            id=f"LOG-{audit_seq:04d}-{uuid.uuid4().hex[:4].upper()}",
            task_id=task.id,
            step_name=step_name,
            action=action,
            result=result,
            verification_status=verification_status,
            approval_status=approval_status,
            created_at=utc_now(),
        )
        db.add(event)
        return event

    # Log task creation
    emit_audit(
        step_name="Task Created",
        action=f"Task initiated with scenario '{scenario}'",
        result="Info",
        verification_status="Not Required",
        approval_status="N/A",
    )

    # Step 1: Intake
    emit_audit(
        step_name="Customer Request",
        action="Parsed natural-language customer intake",
        result="Success",
        verification_status="Verified",
        approval_status="N/A",
    )

    # Step 2: Classification
    emit_audit(
        step_name="AI Classification",
        action=f"Classified as '{category}' with priority '{priority}'",
        result="Success",
        verification_status="Verified",
        approval_status="N/A",
    )

    # Step 3: Tool Execution - Order Lookup
    simulate_failure = (scenario == "failure")
    try:
        lookup_result = lookup_order(order_id, simulate_failure=simulate_failure)
        db.add(ToolExecutionModel(
            task_id=task.id,
            tool_name="lookup_order",
            input_payload={"order_id": order_id, "simulate_failure": simulate_failure},
            output_payload=lookup_result,
            status="success",
            executed_at=utc_now(),
        ))
        emit_audit(
            step_name="Order Lookup",
            action=lookup_result["message"],
            result="Success",
            verification_status="Verified",
            approval_status="N/A",
        )
    except ToolExecutionError as err:
        db.add(ToolExecutionModel(
            task_id=task.id,
            tool_name="lookup_order",
            input_payload={"order_id": order_id, "simulate_failure": simulate_failure},
            output_payload={"error": str(err)},
            status="failed",
            error_message=str(err),
            executed_at=utc_now(),
        ))
        emit_audit(
            step_name="Order Lookup",
            action=f"Order lookup failed: {err}",
            result="Failed",
            verification_status="Failed",
            approval_status="N/A",
        )
        task.status = "failed"
        task.result_headline = "Workflow failed at Order Lookup"
        task.result_summary = "The order lookup tool failed. Execution was halted safely before any subsequent action."
        db.commit()
        db.refresh(task)
        return task

    # Step 4: Tool Execution - Check Refund Eligibility
    threshold = settings.AUTO_APPROVAL_THRESHOLD
    eligibility_result = check_refund_eligibility(order_id, reason=request_text, threshold=threshold)
    db.add(ToolExecutionModel(
        task_id=task.id,
        tool_name="check_refund_eligibility",
        input_payload={"order_id": order_id, "threshold": threshold},
        output_payload=eligibility_result,
        status="success",
        executed_at=utc_now(),
    ))
    emit_audit(
        step_name="Draft Response and Support Ticket",
        action=f"Drafted resolution proposal for {order_id} (${eligibility_result['amount']:.2f})",
        result="Success",
        verification_status="Verified",
        approval_status="N/A",
    )

    # Step 5: Verification & Sensitive Action Gating
    amount = eligibility_result["amount"]
    if eligibility_result["requires_human_approval"]:
        # Blocked: Needs human approval
        approval = ApprovalDecisionModel(
            id=apr_id,
            task_id=task.id,
            proposed_action=f"Issue full refund of ${amount:.2f} for {order_id}",
            amount=amount,
            reason=eligibility_result["policy_rationale"],
            risk_level=eligibility_result["risk_level"],
            status="pending",
            created_at=utc_now(),
        )
        db.add(approval)

        # Attempting execute_refund while pending strictly blocks the action
        try:
            execute_refund(task.id, order_id, amount, approval_status="pending")
        except ActionBlockedError as blocked_err:
            db.add(ToolExecutionModel(
                task_id=task.id,
                tool_name="execute_refund",
                input_payload={"order_id": order_id, "amount": amount, "approval_status": "pending"},
                output_payload={"status": "blocked", "message": str(blocked_err)},
                status="blocked",
                error_message=str(blocked_err),
                executed_at=utc_now(),
            ))

        task.status = "needs_review"
        task.result_headline = "Waiting for human approval"
        task.result_summary = (
            f"A refund of ${amount:.2f} was proposed. Sensitive financial actions are strictly blocked "
            "until an authorized reviewer approves or rejects this proposal."
        )
        task.draft_response = (
            f"Hi there, thank you for reaching out. We have reviewed order {order_id} and are proposing a full refund of "
            f"${amount:.2f}. A team member will confirm once it has been approved."
        )

        emit_audit(
            step_name="Result Verification",
            action=f"Refund ${amount:.2f} flagged: {eligibility_result['policy_rationale']}",
            result="Needs Review",
            verification_status="Pending",
            approval_status="Pending",
        )
    else:
        # Auto-approved within threshold: execute simulated refund tool
        refund_result = execute_refund(task.id, order_id, amount, approval_status="approved")
        db.add(ToolExecutionModel(
            task_id=task.id,
            tool_name="execute_refund",
            input_payload={"order_id": order_id, "amount": amount, "approval_status": "approved"},
            output_payload=refund_result,
            status="success",
            executed_at=utc_now(),
        ))

        task.status = "completed"
        task.result_headline = "Refund auto-approved within limit"
        task.result_summary = (
            f"The proposed refund of ${amount:.2f} is within the ${threshold:.2f} auto-approval limit. "
            "Action completed in simulation mode."
        )
        task.draft_response = (
            f"Hi there, thank you for reaching out. We have reviewed order {order_id} and confirmed your refund of "
            f"${amount:.2f} has been approved (simulated)."
        )

        emit_audit(
            step_name="Result Verification",
            action=f"Refund ${amount:.2f} auto-approved within ${threshold:.2f} limit",
            result="Success",
            verification_status="Verified",
            approval_status="N/A",
        )

    db.commit()
    db.refresh(task)
    return task


def decide_approval(
    db: Session,
    approval_id: str,
    decision: str,
    reviewer_note: str = "",
) -> ApprovalDecisionModel:
    """Approve or reject a pending approval decision, strictly controlling tool execution."""
    approval = db.query(ApprovalDecisionModel).filter(ApprovalDecisionModel.id == approval_id).first()
    if not approval:
        raise ValueError(f"Approval '{approval_id}' not found.")
    if approval.status != "pending":
        raise ValueError(f"Approval '{approval_id}' is already decided ({approval.status}).")

    task = db.query(TaskModel).filter(TaskModel.id == approval.task_id).first()
    if not task:
        raise ValueError(f"Task '{approval.task_id}' not found.")

    is_approved = (decision.lower() == "approved")
    now = utc_now()
    approval.status = "approved" if is_approved else "rejected"
    approval.decided_at = now
    approval.reviewer_note = reviewer_note

    order_id = task.order_id
    amount = float(approval.amount)

    audit_seq = db.query(AuditEventModel).count() + 1
    event_id = f"LOG-{audit_seq:04d}-{uuid.uuid4().hex[:4].upper()}"

    if is_approved:
        # Execute simulated refund tool
        refund_result = execute_refund(task.id, order_id, amount, approval_status="approved")
        db.add(ToolExecutionModel(
            task_id=task.id,
            tool_name="execute_refund",
            input_payload={"order_id": order_id, "amount": amount, "approval_status": "approved"},
            output_payload=refund_result,
            status="success",
            executed_at=now,
        ))
        task.status = "completed"
        task.result_headline = "Refund approved by reviewer"
        task.result_summary = "The reviewer approved the proposed refund. Policy checks verified (simulated)."
        task.draft_response = (
            f"Hi there, thank you for reaching out. We have reviewed order {order_id} and confirmed your refund of "
            f"${amount:.2f} has been approved (simulated)."
        )

        db.add(AuditEventModel(
            id=event_id,
            task_id=task.id,
            step_name="Human Approval",
            action=f"Reviewer approved refund of ${amount:.2f}{f' — \"{reviewer_note}\"' if reviewer_note else ''}",
            result="Success",
            verification_status="Verified",
            approval_status="Approved",
            created_at=now,
        ))
    else:
        # Rejection: Execute tool call record showing blocked
        try:
            execute_refund(task.id, order_id, amount, approval_status="rejected")
        except ActionBlockedError as err:
            db.add(ToolExecutionModel(
                task_id=task.id,
                tool_name="execute_refund",
                input_payload={"order_id": order_id, "amount": amount, "approval_status": "rejected"},
                output_payload={"status": "blocked", "message": str(err)},
                status="blocked",
                error_message=str(err),
                executed_at=now,
            ))

        task.status = "completed"
        task.result_headline = "Refund rejected by reviewer"
        task.result_summary = "The reviewer rejected the proposed refund. The customer will receive standard assistance instead."
        task.draft_response = (
            f"Hi there, thank you for reaching out. We have carefully reviewed your request regarding order {order_id}. "
            "We are unable to approve a refund for this request under our return policy. Our support team is available to assist you with alternative solutions."
        )

        db.add(AuditEventModel(
            id=event_id,
            task_id=task.id,
            step_name="Human Approval",
            action=f"Reviewer rejected refund of ${amount:.2f}{f' — \"{reviewer_note}\"' if reviewer_note else ''}",
            result="Info",
            verification_status="Verified",
            approval_status="Rejected",
            created_at=now,
        ))

    db.commit()
    db.refresh(approval)
    db.refresh(task)
    return approval
