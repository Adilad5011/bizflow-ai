"""Callable demo tools for BizFlow AI.

All financial actions remain strictly simulated: no live Stripe, banking, or credit APIs are invoked.
"""

from typing import Dict, Any, Optional

# Local test data for orders matching the BizFlow prototype catalog
MOCK_ORDERS: Dict[str, Dict[str, Any]] = {
    "ORD-48213": {"id": "ORD-48213", "item": "Wireless Noise-Cancelling Headphones", "amount": 129.99, "delivered_on": "2026-10-17"},
    "ORD-47790": {"id": "ORD-47790", "item": "Ceramic Pour-Over Coffee Set", "amount": 42.50, "delivered_on": "2026-10-14"},
    "ORD-47512": {"id": "ORD-47512", "item": "Ergonomic Office Chair", "amount": 249.00, "delivered_on": "2026-10-11"},
    "ORD-46988": {"id": "ORD-46988", "item": "Smart LED Desk Lamp", "amount": 64.00, "delivered_on": "2026-10-09"},
    "ORD-46301": {"id": "ORD-46301", "item": "Merino Wool Running Jacket", "amount": 89.95, "delivered_on": "2026-10-06"},
}


class ToolExecutionError(Exception):
    """Raised when a tool encounters an execution error (e.g. gateway timeout or missing record)."""
    pass


class ActionBlockedError(PermissionError):
    """Raised when a sensitive action is blocked pending human approval."""
    pass


def lookup_order(order_id: str, simulate_failure: bool = False) -> Dict[str, Any]:
    """Callable tool: Retrieve an order from the local order database.
    
    Args:
        order_id: Order identifier (e.g. 'ORD-48213')
        simulate_failure: If True, simulates a 504 Gateway Timeout
    """
    if simulate_failure:
        raise ToolExecutionError(f"orders.lookup returned 504 Gateway Timeout for order {order_id} after 3 retries.")

    order = MOCK_ORDERS.get(order_id)
    if not order:
        raise ToolExecutionError(f"Order '{order_id}' was not found in the order registry.")

    return {
        "success": True,
        "order": order,
        "message": f"Found {order['id']}: {order['item']}, ${order['amount']:.2f}, delivered {order['delivered_on']}."
    }


def check_refund_eligibility(order_id: str, reason: str = "", threshold: float = 50.0) -> Dict[str, Any]:
    """Callable tool: Verify return policy compliance and determine if human approval is required.
    
    Args:
        order_id: Order identifier
        reason: Stated reason for the refund
        threshold: Auto-approval monetary ceiling
    """
    order = MOCK_ORDERS.get(order_id)
    if not order:
        raise ToolExecutionError(f"Cannot verify eligibility: Order '{order_id}' does not exist.")

    amount = float(order["amount"])

    # Determine risk level based on amount
    if amount >= 200.0:
        risk_level = "High"
    elif amount >= 75.0:
        risk_level = "Medium"
    else:
        risk_level = "Low"

    # Evaluate whether human review is required
    requires_approval = amount > threshold

    if requires_approval:
        rationale = f"Refund amount of ${amount:.2f} exceeds auto-approval threshold (${threshold:.2f}). Requires human authorization."
    else:
        rationale = f"Refund amount of ${amount:.2f} is within the ${threshold:.2f} auto-approval limit. No reviewer required."

    return {
        "eligible": True,
        "order_id": order_id,
        "item": order["item"],
        "amount": amount,
        "risk_level": risk_level,
        "requires_human_approval": requires_approval,
        "threshold": threshold,
        "policy_rationale": rationale,
    }


def execute_refund(task_id: str, order_id: str, amount: float, approval_status: str) -> Dict[str, Any]:
    """Callable tool: Execute a refund action.
    
    CRITICAL POLICY: Sensitive actions (refunds, payouts) remain strictly BLOCKED
    until explicit human approval is granted. Real monetary transactions are never executed.
    """
    normalized_status = approval_status.lower().strip()

    if normalized_status == "rejected":
        raise ActionBlockedError(
            f"Action BLOCKED: Refund for order {order_id} (${amount:.2f}) was REJECTED by human reviewer. "
            "No refund will be processed."
        )

    if normalized_status != "approved":
        raise ActionBlockedError(
            f"Action BLOCKED: Refund for order {order_id} (${amount:.2f}) requires human authorization. "
            f"Current status: '{approval_status}'. Action is held in human approval queue."
        )

    # Approved simulation branch
    return {
        "status": "authorized",
        "action": "refund_simulated",
        "task_id": task_id,
        "order_id": order_id,
        "amount": amount,
        "simulation_note": "Simulated refund authorization successful. No real payment or money transfer executed.",
        "confirmation_code": f"SIM-REFUND-{order_id.replace('ORD-', '')}",
    }
