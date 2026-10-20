"""SQLAlchemy ORM models for BizFlow AI."""

from datetime import datetime, timezone
from sqlalchemy import (
    Column,
    String,
    Text,
    Numeric,
    DateTime,
    Integer,
    ForeignKey,
    JSON,
)
from sqlalchemy.orm import relationship
from backend.app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class TaskModel(Base):
    __tablename__ = "tasks"

    id = Column(String(64), primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    request_text = Column(Text, nullable=False)
    category = Column(String(64), nullable=False)
    priority = Column(String(32), nullable=False)
    scenario = Column(String(32), nullable=False)
    status = Column(String(32), nullable=False, index=True)
    order_id = Column(String(64), nullable=False)
    result_headline = Column(String(255), nullable=True)
    result_summary = Column(Text, nullable=True)
    draft_response = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    approvals = relationship("ApprovalDecisionModel", back_populates="task", cascade="all, delete-orphan")
    tool_executions = relationship("ToolExecutionModel", back_populates="task", cascade="all, delete-orphan")
    audit_events = relationship("AuditEventModel", back_populates="task", cascade="all, delete-orphan")


class ApprovalDecisionModel(Base):
    __tablename__ = "approval_decisions"

    id = Column(String(64), primary_key=True, index=True)
    task_id = Column(String(64), ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False, index=True)
    proposed_action = Column(String(255), nullable=False)
    amount = Column(Numeric(10, 2), nullable=False)
    reason = Column(Text, nullable=False)
    risk_level = Column(String(32), nullable=False)
    status = Column(String(32), default="pending", nullable=False, index=True)
    reviewer_note = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    decided_at = Column(DateTime(timezone=True), nullable=True)

    task = relationship("TaskModel", back_populates="approvals")


class ToolExecutionModel(Base):
    __tablename__ = "tool_executions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    task_id = Column(String(64), ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False, index=True)
    tool_name = Column(String(64), nullable=False)
    input_payload = Column(JSON, nullable=False)
    output_payload = Column(JSON, nullable=False)
    status = Column(String(32), nullable=False)  # success, failed, blocked
    error_message = Column(Text, nullable=True)
    executed_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    task = relationship("TaskModel", back_populates="tool_executions")


class AuditEventModel(Base):
    __tablename__ = "audit_events"

    id = Column(String(64), primary_key=True, index=True)
    task_id = Column(String(64), ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False, index=True)
    step_name = Column(String(128), nullable=False)
    action = Column(Text, nullable=False)
    result = Column(String(32), nullable=False)
    verification_status = Column(String(32), nullable=False)
    approval_status = Column(String(32), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False, index=True)

    task = relationship("TaskModel", back_populates="audit_events")
