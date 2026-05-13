"""
Seed data for InvoiceGuard demo.
Idempotent: safe to run multiple times.
"""

from datetime import datetime, timedelta
from sqlalchemy.orm import Session
import models


VENDORS = [
    {"name": "Acme Supplies Inc.", "vendor_code": "ACM001", "email": "billing@acme.com",
     "is_approved": True, "payment_terms": "NET30"},
    {"name": "TechFlow Solutions", "vendor_code": "TFS002", "email": "ap@techflow.io",
     "is_approved": True, "payment_terms": "NET45"},
    {"name": "Global Office Partners", "vendor_code": "GOP003", "email": "invoices@gopartners.com",
     "is_approved": True, "payment_terms": "NET30"},
    {"name": "ShadowBay Trading LLC", "vendor_code": "SBT004", "email": "contact@shadowbay.net",
     "is_approved": False, "payment_terms": "NET15"},
    {"name": "Acme Supplies lnc.",  # typosquatting fraud sim (I vs l)
     "vendor_code": "ACM999", "email": "billing@acme-supplies.co",
     "is_approved": False, "payment_terms": "NET30"},
]

POS = [
    {"po_number": "PO-2024-001", "vendor_name": "Acme Supplies Inc.",
     "approved_amount": 12500.00, "category": "Office Supplies",
     "description": "Annual office supply contract Q1"},
    {"po_number": "PO-2024-002", "vendor_name": "TechFlow Solutions",
     "approved_amount": 38000.00, "category": "Software Licenses",
     "description": "SaaS platform annual subscription"},
    {"po_number": "PO-2024-003", "vendor_name": "Global Office Partners",
     "approved_amount": 7200.00, "category": "Facilities",
     "description": "Janitorial services Q1"},
    {"po_number": "PO-2024-004", "vendor_name": "Acme Supplies Inc.",
     "approved_amount": 4800.00, "category": "Printing",
     "description": "Bulk print materials"},
    {"po_number": "PO-2024-005", "vendor_name": "TechFlow Solutions",
     "approved_amount": 15000.00, "category": "Consulting",
     "description": "IT consulting hours block"},
    {"po_number": "PO-2024-006", "vendor_name": "Global Office Partners",
     "approved_amount": 22000.00, "category": "Furniture",
     "description": "Office furniture refresh"},
    {"po_number": "PO-2024-007", "vendor_name": "Acme Supplies Inc.",
     "approved_amount": 9300.00, "category": "Lab Supplies",
     "description": "Lab consumables Q1"},
    {"po_number": "PO-2024-008", "vendor_name": "TechFlow Solutions",
     "approved_amount": 48000.00, "category": "Hardware",
     "description": "Server hardware procurement"},
    {"po_number": "PO-2024-009", "vendor_name": "Global Office Partners",
     "approved_amount": 3100.00, "category": "Catering",
     "description": "Event catering services"},
    {"po_number": "PO-2024-010", "vendor_name": "Acme Supplies Inc.",
     "approved_amount": 6600.00, "category": "Safety",
     "description": "Safety equipment annual restock"},
]


def _make_invoice(db, *, vendor_name, invoice_number, invoice_date, due_date,
                  po_number, total_amount, subtotal, tax, line_items,
                  status, risk_score, risk_level, recommendation, confidence,
                  reasoning_steps, anomalies, rule_flags, po_obj, vendor_obj,
                  processing_ms=3200.0):
    inv = models.Invoice(
        filename=f"{invoice_number}.pdf",
        vendor_name=vendor_name,
        invoice_number=invoice_number,
        invoice_date=invoice_date,
        due_date=due_date,
        subtotal=subtotal,
        tax=tax,
        total_amount=total_amount,
        currency="USD",
        po_number=po_number,
        line_items=line_items,
        po_id=po_obj.id if po_obj else None,
        vendor_ref_id=vendor_obj.id if vendor_obj else None,
        status=status,
        risk_score=risk_score,
        risk_level=risk_level,
        recommendation=recommendation,
        confidence=confidence,
        reasoning_steps=reasoning_steps,
        anomalies=anomalies,
        rule_flags=rule_flags,
        processing_time_ms=processing_ms,
        ai_error=False,
    )
    db.add(inv)
    db.flush()
    db.add(models.AuditLog(
        invoice_id=inv.id, action="INVOICE_PROCESSED", actor="system",
        details=f"Seeded invoice. Risk: {risk_level} ({risk_score})",
        new_status=status,
    ))
    return inv


def run_seed(db: Session) -> dict:
    created = {"vendors": 0, "pos": 0, "invoices": 0}

    # Seed vendors
    for v in VENDORS:
        exists = db.query(models.Vendor).filter(
            models.Vendor.vendor_code == v["vendor_code"]
        ).first()
        if not exists:
            db.add(models.Vendor(**v))
            created["vendors"] += 1
    db.commit()

    # Seed POs
    now = datetime.utcnow()
    for p in POS:
        exists = db.query(models.PurchaseOrder).filter(
            models.PurchaseOrder.po_number == p["po_number"]
        ).first()
        if not exists:
            db.add(models.PurchaseOrder(
                po_number=p["po_number"],
                vendor_name=p["vendor_name"],
                approved_amount=p["approved_amount"],
                category=p["category"],
                description=p["description"],
                issue_date=now - timedelta(days=30),
                expiry_date=now + timedelta(days=335),
                status="ACTIVE",
            ))
            created["pos"] += 1
    db.commit()

    # ── Invoice 1: LEGIT ──────────────────────────────────
    if not db.query(models.Invoice).filter(models.Invoice.invoice_number == "INV-2024-8841").first():
        acme = db.query(models.Vendor).filter(models.Vendor.vendor_code == "ACM001").first()
        po1 = db.query(models.PurchaseOrder).filter(models.PurchaseOrder.po_number == "PO-2024-001").first()
        _make_invoice(
            db,
            vendor_name="Acme Supplies Inc.",
            invoice_number="INV-2024-8841",
            invoice_date="2024-03-01",
            due_date="2024-03-31",
            po_number="PO-2024-001",
            total_amount=11875.00,
            subtotal=10625.00,
            tax=1250.00,
            line_items=[
                {"description": "A4 Paper (Pallet)", "qty": 50, "unit_price": 45.00, "amount": 2250.00},
                {"description": "Ballpoint Pens (Box x500)", "qty": 20, "unit_price": 38.75, "amount": 775.00},
                {"description": "Filing Cabinets (4-drawer)", "qty": 10, "unit_price": 360.00, "amount": 3600.00},
                {"description": "Desk Organizers", "qty": 100, "unit_price": 20.00, "amount": 2000.00},
                {"description": "Whiteboard Markers Set", "qty": 200, "unit_price": 10.00, "amount": 2000.00},
            ],
            status="APPROVED",
            risk_score=8.0,
            risk_level="LOW",
            recommendation="APPROVE",
            confidence=95,
            reasoning_steps=[
                "Invoice vendor 'Acme Supplies Inc.' matches PO-2024-001 vendor exactly.",
                "Invoice amount $11,875.00 is within 10% of PO approved amount $12,500.00 (5.0% under).",
                "Vendor is in the approved vendor master list with active status.",
                "Due date (Mar 31) is 30 days from invoice date (Mar 1) — consistent with NET30 terms.",
                "Line items are itemized, plausible, and sum correctly to subtotal.",
                "No round-number anomalies detected.",
                "No duplicates found in the system.",
                "All checks pass. This invoice appears legitimate. Recommend auto-approval.",
            ],
            anomalies=[],
            rule_flags=[],
            po_obj=po1,
            vendor_obj=acme,
        )
        created["invoices"] += 1
    db.commit()

    # ── Invoice 2: DUPLICATE ──────────────────────────────
    if not db.query(models.Invoice).filter(models.Invoice.invoice_number == "INV-2024-8841-DUP").first():
        acme = db.query(models.Vendor).filter(models.Vendor.vendor_code == "ACM001").first()
        po1 = db.query(models.PurchaseOrder).filter(models.PurchaseOrder.po_number == "PO-2024-001").first()
        flags = ["Possible duplicate: same vendor 'Acme Supplies Inc.' and amount $11,875.00 submitted within 30 days"]
        _make_invoice(
            db,
            vendor_name="Acme Supplies Inc.",
            invoice_number="INV-2024-8841-DUP",
            invoice_date="2024-03-05",
            due_date="2024-04-04",
            po_number="PO-2024-001",
            total_amount=11875.00,
            subtotal=10625.00,
            tax=1250.00,
            line_items=[
                {"description": "A4 Paper (Pallet)", "qty": 50, "unit_price": 45.00, "amount": 2250.00},
                {"description": "Ballpoint Pens (Box x500)", "qty": 20, "unit_price": 38.75, "amount": 775.00},
                {"description": "Filing Cabinets (4-drawer)", "qty": 10, "unit_price": 360.00, "amount": 3600.00},
                {"description": "Desk Organizers", "qty": 100, "unit_price": 20.00, "amount": 2000.00},
                {"description": "Whiteboard Markers Set", "qty": 200, "unit_price": 10.00, "amount": 2000.00},
            ],
            status="DUPLICATE",
            risk_score=72.0,
            risk_level="HIGH",
            recommendation="REJECT",
            confidence=91,
            reasoning_steps=[
                "Invoice number INV-2024-8841-DUP differs slightly from a previous invoice (INV-2024-8841) but the vendor and amount are identical.",
                "Exact same amount $11,875.00 from 'Acme Supplies Inc.' was processed just 4 days ago.",
                "This is a classic double-billing pattern — the same goods/services cannot be invoiced twice.",
                "While vendor is approved, the duplicate submission raises serious concern.",
                "Duplicate detection rule triggered. High confidence this is a duplicate submission.",
                "Recommendation: REJECT and notify vendor of duplicate invoice received.",
            ],
            anomalies=["Duplicate payment attempt detected — same vendor and amount within 30 days"],
            rule_flags=flags,
            po_obj=po1,
            vendor_obj=acme,
        )
        created["invoices"] += 1
    db.commit()

    # ── Invoice 3: FRAUD ──────────────────────────────────
    if not db.query(models.Invoice).filter(models.Invoice.invoice_number == "INV-SBT-0042").first():
        shadow = db.query(models.Vendor).filter(models.Vendor.vendor_code == "SBT004").first()
        po8 = db.query(models.PurchaseOrder).filter(models.PurchaseOrder.po_number == "PO-2024-008").first()
        flags = [
            "Invoice amount $62,400.00 exceeds PO #PO-2024-008 approved amount $48,000.00 by 30.0% (threshold: 10%)",
            "Vendor 'ShadowBay Trading LLC' exists but is NOT approved for payment",
            "Invoice amount $62,400.00 has no cents component on a large amount — potential round-number fraud signal",
        ]
        _make_invoice(
            db,
            vendor_name="ShadowBay Trading LLC",
            invoice_number="INV-SBT-0042",
            invoice_date="2024-03-10",
            due_date="2024-04-09",
            po_number="PO-2024-008",
            total_amount=62400.00,
            subtotal=56000.00,
            tax=6400.00,
            line_items=[
                {"description": "Enterprise Server Rack Units", "qty": 8, "unit_price": 7000.00, "amount": 56000.00},
            ],
            status="FLAGGED",
            risk_score=91.0,
            risk_level="CRITICAL",
            recommendation="REJECT",
            confidence=97,
            reasoning_steps=[
                "Vendor 'ShadowBay Trading LLC' is flagged as NOT approved in the vendor master list.",
                "Invoice amount $62,400.00 exceeds PO-2024-008 approved ceiling by 30% — well above the 10% tolerance.",
                "PO-2024-008 was issued to 'TechFlow Solutions', not 'ShadowBay Trading LLC' — vendor mismatch.",
                "The total amount $62,400.00 is a suspiciously round number with no cents — common in fraudulent invoices.",
                "Single line item for $56,000 with generic description 'Enterprise Server Rack Units' lacks specificity.",
                "No prior relationship exists between this company and ShadowBay Trading.",
                "Multiple high-severity flags: unapproved vendor + PO breach + round number + vendor mismatch.",
                "Risk assessment: CRITICAL. This invoice exhibits multiple hallmarks of fraudulent billing. Immediate rejection and investigation recommended.",
            ],
            anomalies=[
                "Unapproved vendor attempting payment",
                "Amount 30% above PO authorized limit",
                "Vendor name does not match PO vendor",
                "Round number amount on large invoice",
                "Single vague line item for large amount",
            ],
            rule_flags=flags,
            po_obj=po8,
            vendor_obj=shadow,
        )
        created["invoices"] += 1
    db.commit()

    return created


if __name__ == "__main__":
    from database import SessionLocal, init_db
    init_db()
    db = SessionLocal()
    result = run_seed(db)
    print(f"Seed complete: {result}")
    db.close()
