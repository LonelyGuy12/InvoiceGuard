"""
Rule-based fraud detection checks for InvoiceGuard.
Returns a list of flag strings — empty means no violations.
"""

from datetime import datetime, timedelta
from typing import Optional
from sqlalchemy.orm import Session
import models


# Amounts that are exactly round numbers are a fraud signal
ROUND_NUMBER_THRESHOLDS = [
    1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000,
    10000, 15000, 20000, 25000, 30000, 40000, 50000, 75000, 100000
]

PO_TOLERANCE = 0.10        # 10% over PO = flag
DUPLICATE_WINDOW_DAYS = 30
DUE_DATE_MAX_DAYS = 120


def check_duplicate(db: Session, invoice_number: str, vendor_name: str,
                    total_amount: float, invoice_id: Optional[int] = None) -> Optional[str]:
    """Check for duplicate invoice by number or vendor+amount within 30 days."""
    query = db.query(models.Invoice).filter(
        models.Invoice.invoice_number == invoice_number,
        models.Invoice.status != "REJECTED"
    )
    if invoice_id:
        query = query.filter(models.Invoice.id != invoice_id)
    if query.first():
        return f"Duplicate invoice number detected: '{invoice_number}' already exists in system"

    # Same vendor + same amount within 30 days
    cutoff = datetime.utcnow() - timedelta(days=DUPLICATE_WINDOW_DAYS)
    dupe = db.query(models.Invoice).filter(
        models.Invoice.vendor_name.ilike(f"%{vendor_name}%"),
        models.Invoice.total_amount == total_amount,
        models.Invoice.created_at >= cutoff,
        models.Invoice.status != "REJECTED"
    )
    if invoice_id:
        dupe = dupe.filter(models.Invoice.id != invoice_id)
    if dupe.first():
        return (
            f"Possible duplicate: same vendor '{vendor_name}' and amount "
            f"${total_amount:,.2f} submitted within {DUPLICATE_WINDOW_DAYS} days"
        )
    return None


def check_po_amount(po: Optional[models.PurchaseOrder], total_amount: float) -> Optional[str]:
    """Check if invoice amount exceeds PO approved amount by more than 10%."""
    if not po:
        return "No matching Purchase Order found for this invoice"
    ceiling = po.approved_amount * (1 + PO_TOLERANCE)
    if total_amount > ceiling:
        pct_over = ((total_amount - po.approved_amount) / po.approved_amount) * 100
        return (
            f"Invoice amount ${total_amount:,.2f} exceeds PO #{po.po_number} "
            f"approved amount ${po.approved_amount:,.2f} by {pct_over:.1f}% "
            f"(threshold: {int(PO_TOLERANCE * 100)}%)"
        )
    return None


def check_vendor_approved(db: Session, vendor_name: str) -> Optional[str]:
    """Check if vendor is in the approved vendor list."""
    vendor = db.query(models.Vendor).filter(
        models.Vendor.name.ilike(f"%{vendor_name}%"),
        models.Vendor.is_approved == True  # noqa: E712
    ).first()
    if not vendor:
        # Check if exists but unapproved
        any_vendor = db.query(models.Vendor).filter(
            models.Vendor.name.ilike(f"%{vendor_name}%")
        ).first()
        if any_vendor:
            return f"Vendor '{vendor_name}' exists but is NOT approved for payment"
        return f"Vendor '{vendor_name}' is not found in the approved vendor master list"
    return None


def check_due_date_anomaly(invoice_date_str: Optional[str], due_date_str: Optional[str]) -> Optional[str]:
    """Check for due date before invoice date or >120 days out."""
    if not invoice_date_str or not due_date_str:
        return None
    try:
        inv_date = datetime.strptime(invoice_date_str[:10], "%Y-%m-%d")
        due_date = datetime.strptime(due_date_str[:10], "%Y-%m-%d")
    except (ValueError, TypeError):
        return None

    if due_date < inv_date:
        return f"Due date ({due_date_str}) is before invoice date ({invoice_date_str}) — impossible"
    days_out = (due_date - inv_date).days
    if days_out > DUE_DATE_MAX_DAYS:
        return (
            f"Due date is {days_out} days from invoice date "
            f"(max allowed: {DUE_DATE_MAX_DAYS} days) — unusually long payment term"
        )
    return None


def check_round_number(total_amount: float) -> Optional[str]:
    """Flag suspiciously round amounts — common in fraudulent invoices."""
    if total_amount in ROUND_NUMBER_THRESHOLDS:
        return (
            f"Invoice amount ${total_amount:,.2f} is a suspiciously round number — "
            "common fraud pattern"
        )
    # Also flag if amount has exactly .00 cents and is > $1000
    if total_amount > 1000 and total_amount == int(total_amount):
        cents = total_amount - int(total_amount)
        if cents == 0.0:
            return (
                f"Invoice amount ${total_amount:,.2f} has no cents component on a large amount — "
                "potential round-number fraud signal"
            )
    return None


def check_vendor_name_mismatch(db: Session, vendor_name: str,
                                po: Optional[models.PurchaseOrder]) -> Optional[str]:
    """Check if invoice vendor name differs from PO vendor name."""
    if not po or not po.vendor_name:
        return None
    inv_lower = vendor_name.lower().strip()
    po_lower = po.vendor_name.lower().strip()
    if inv_lower != po_lower:
        return (
            f"Vendor name mismatch: invoice says '{vendor_name}' "
            f"but PO #{po.po_number} is issued to '{po.vendor_name}'"
        )
    return None


def run_all_checks(
    db: Session,
    invoice_number: str,
    vendor_name: str,
    total_amount: float,
    invoice_date: Optional[str],
    due_date: Optional[str],
    po: Optional[models.PurchaseOrder],
    invoice_id: Optional[int] = None
) -> list[str]:
    """
    Run all rule-based checks and return list of flag strings.
    Empty list = no flags.
    """
    flags = []

    result = check_duplicate(db, invoice_number, vendor_name, total_amount, invoice_id)
    if result:
        flags.append(result)

    result = check_po_amount(po, total_amount)
    if result:
        flags.append(result)

    result = check_vendor_approved(db, vendor_name)
    if result:
        flags.append(result)

    result = check_due_date_anomaly(invoice_date, due_date)
    if result:
        flags.append(result)

    result = check_round_number(total_amount)
    if result:
        flags.append(result)

    result = check_vendor_name_mismatch(db, vendor_name, po)
    if result:
        flags.append(result)

    return flags
