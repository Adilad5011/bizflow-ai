"""Pydantic schemas for API requests and responses."""

from datetime import datetime
from typing import List, Optional, Any, Dict
from pydantic import BaseModel, Field, ConfigDict


class OrderData(BaseModel):
    id: str
    item: str
    amount: float
    delivered_on: str


class TaskCreateRequest(BaseModel):
    request_text: str = Field(..., min_length=5, description="Customer request in natural language")
    scenario: str = Field(default="success", description="success | failure | approval")
    order_id: Optional[str] = Field(default=None, description="Optional target order ID")


class ApprovalDecisionRequest(BaseModel):
    decision: str = Field(..., description="'approved' or 'rejected'")
    reviewer_note: Optional[str] = Field(default="", max_length=500)


class ToolExecutionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    task_id: str
    tool_name: str
    input_payload: Dict[str, Any]
    output_payload: Dict[str, Any]
    status: str
    error_message: Optional[str] = None
    executed_at: datetime


class ApprovalResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    task_id: str
    proposed_action: str
    amount: float
    reason: str
    risk_level: str
    status: str
    reviewer_note: Optional[str] = None
    created_at: datetime
    decided_at: Optional[datetime] = None


class AuditEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    task_id: str
    step_name: str
    action: str
    result: str
    verification_status: str
    approval_status: str
    created_at: datetime


class TaskResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    request_text: str
    category: str
    priority: str
    scenario: str
    status: str
    order_id: str
    result_headline: Optional[str] = None
    result_summary: Optional[str] = None
    draft_response: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    approvals: List[ApprovalResponse] = []
    tool_executions: List[ToolExecutionResponse] = []
    audit_events: List[AuditEventResponse] = []


class OrderLookupRequest(BaseModel):
    order_id: str


class RefundEligibilityRequest(BaseModel):
    order_id: str
    reason: Optional[str] = "Customer refund request"


class ExecuteRefundRequest(BaseModel):
    task_id: str
    order_id: str
    amount: float
