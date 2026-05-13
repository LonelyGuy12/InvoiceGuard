"""FastAPI main application — all routes for InvoiceGuard."""

import time
import mimetypes
from datetime import datetime, timedelta
from typing import Optional
from collections import defaultdict

from fastapi import FastAPI, Depends, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import desc
from dotenv import load_dotenv

import models
import ai_engine
import fraud_checks
from database import get_db, init_db

load_dotenv()

app = FastAPI(title="InvoiceGuard API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    init_db()


# ── Pydantic schemas ─────────────────────────────────────

class POCreate(BaseModel):
    po_number: str
    vendor_name: str
    vendor_id: Optional[int] = None
    approved_amount: float
    category: Optional[str] = None
    description: Optional[str] = None
    expiry_date: Optional[str] = None


class StatusPatch(BaseModel):
    status: str
    actor: Optional[str] = "user"
    reason: Optional[str] = None


# ── Serializers ──────────────────────────────────────────

def serialize_invoice(inv: models.Invoice) -> dict:
    return {
        "id": inv.id,
        "filename": inv.filename,
        "vendor_name": inv.vendor_name,
        "vendor_id": inv.vendor_id,
        "invoice_number": inv.invoice_number,
        "invoice_date": inv.invoice_date,
        "due_date": inv.due_date,
        "subtotal": inv.subtotal,
        "tax": inv.tax,
        "total_amount": inv.total_amount,
        "currency": inv.currency,
        "po_number": inv.po_number,
        "line_items": inv.line_items or [],
        "status": inv.status,
        "risk_score": inv.risk_score,
        "risk_level": inv.risk_level,
        "recommendation": inv.recommendation,
        "confidence": inv.confidence,
        "reasoning_steps": inv.reasoning_steps or [],
        "anomalies": inv.anomalies or [],
        "rule_flags": inv.rule_flags or [],
        "processing_time_ms": inv.processing_time_ms,
        "ai_error": inv.ai_error,
        "ai_error_message": inv.ai_error_message,
        "po_id": inv.po_id,
        "vendor_ref_id": inv.vendor_ref_id,
        "created_at": inv.created_at.isoformat() if inv.created_at else None,
        "updated_at": inv.updated_at.isoformat() if inv.updated_at else None,
    }


def serialize_po(po: models.PurchaseOrder) -> dict:
    return {
        "id": po.id,
        "po_number": po.po_number,
        "vendor_name": po.vendor_name,
        "vendor_id": po.vendor_id,
        "approved_amount": po.approved_amount,
        "spent_amount": po.spent_amount,
        "category": po.category,
        "description": po.description,
        "status": po.status,
        "issue_date": po.issue_date.isoformat() if po.issue_date else None,
        "expiry_date": po.expiry_date.isoformat() if po.expiry_date else None,
        "created_at": po.created_at.isoformat() if po.created_at else None,
    }


# ── Invoice routes ───────────────────────────────────────

ALLOWED_MIME = {
    "application/pdf", "image/jpeg", "image/jpg",
    "image/png", "image/gif", "image/webp"
}


@app.post("/api/invoices/upload")
async def upload_invoice(file: UploadFile = File(...), db: Session = Depends(get_db)):
    mime = file.content_type or mimetypes.guess_type(file.filename or "")[0]
    if mime not in ALLOWED_MIME:
        raise HTTPException(400, f"Unsupported file type: {mime}")

    file_bytes = await file.read()
    start_ts = time.time()
    ai_err, ai_err_msg = False, None

    # Step 1: Extract via Claude
    try:
        extracted = ai_engine.extract_invoice_data(file_bytes, file.filename or "invoice", mime)
    except Exception as e:
        ai_err, ai_err_msg = True, str(e)
        extracted = {
            "vendor_name": "Unknown", "vendor_id": None,
            "invoice_number": f"UNK-{int(time.time())}",
            "invoice_date": None, "due_date": None, "line_items": [],
            "subtotal": 0.0, "tax": 0.0, "total_amount": 0.0,
            "currency": "USD", "po_number": None
        }

    vendor_name = extracted.get("vendor_name") or "Unknown"
    invoice_number = extracted.get("invoice_number") or ""
    total_amount = float(extracted.get("total_amount") or 0)
    po_number = extracted.get("po_number")

    # Step 2: Lookup PO & Vendor
    po_obj = None
    if po_number:
        po_obj = db.query(models.PurchaseOrder).filter(
            models.PurchaseOrder.po_number == po_number
        ).first()
    vendor_obj = db.query(models.Vendor).filter(
        models.Vendor.name.ilike(f"%{vendor_name}%")
    ).first()

    po_data = serialize_po(po_obj) if po_obj else None
    vendor_data = {
        "id": vendor_obj.id, "name": vendor_obj.name,
        "is_approved": vendor_obj.is_approved,
        "payment_terms": vendor_obj.payment_terms
    } if vendor_obj else None

    # Step 3: Rule checks
    rule_flags = fraud_checks.run_all_checks(
        db=db,
        invoice_number=invoice_number,
        vendor_name=vendor_name,
        total_amount=total_amount,
        invoice_date=extracted.get("invoice_date"),
        due_date=extracted.get("due_date"),
        po=po_obj,
    )

    # Step 4: AI fraud analysis
    try:
        fraud_result = ai_engine.analyze_fraud_risk(extracted, po_data, vendor_data, rule_flags)
    except Exception as e:
        ai_err = True
        ai_err_msg = (ai_err_msg or "") + f" | Fraud: {e}"
        fraud_result = ai_engine._fallback_risk_assessment(rule_flags)

    risk_score = float(fraud_result.get("risk_score", 0))
    is_dupe = any("uplicate" in f for f in rule_flags)

    if is_dupe:
        status = "DUPLICATE"
    elif risk_score < 25:
        status = "APPROVED"
    elif risk_score <= 60:
        status = "PENDING"
    else:
        status = "FLAGGED"

    processing_ms = (time.time() - start_ts) * 1000

    inv = models.Invoice(
        filename=file.filename,
        vendor_name=vendor_name,
        vendor_id=extracted.get("vendor_id"),
        invoice_number=invoice_number,
        invoice_date=extracted.get("invoice_date"),
        due_date=extracted.get("due_date"),
        subtotal=float(extracted.get("subtotal") or 0),
        tax=float(extracted.get("tax") or 0),
        total_amount=total_amount,
        currency=extracted.get("currency", "USD"),
        po_number=po_number,
        line_items=extracted.get("line_items", []),
        po_id=po_obj.id if po_obj else None,
        vendor_ref_id=vendor_obj.id if vendor_obj else None,
        status=status,
        risk_score=risk_score,
        risk_level=fraud_result.get("risk_level", "LOW"),
        recommendation=fraud_result.get("recommendation", "REVIEW"),
        confidence=float(fraud_result.get("confidence", 0)),
        reasoning_steps=fraud_result.get("reasoning_steps", []),
        anomalies=fraud_result.get("anomalies", []),
        rule_flags=rule_flags,
        extraction_raw=extracted,
        processing_time_ms=processing_ms,
        ai_error=ai_err,
        ai_error_message=ai_err_msg,
    )
    db.add(inv)
    db.flush()

    db.add(models.AuditLog(
        invoice_id=inv.id, action="INVOICE_PROCESSED", actor="system",
        details=f"Risk: {fraud_result.get('risk_level')} ({risk_score})",
        new_status=status,
    ))
    db.commit()
    db.refresh(inv)
    return serialize_invoice(inv)


@app.get("/api/invoices")
def list_invoices(
    status: Optional[str] = None, vendor: Optional[str] = None,
    search: Optional[str] = None, skip: int = 0, limit: int = 100,
    db: Session = Depends(get_db)
):
    q = db.query(models.Invoice)
    if status:
        q = q.filter(models.Invoice.status == status.upper())
    if vendor:
        q = q.filter(models.Invoice.vendor_name.ilike(f"%{vendor}%"))
    if search:
        q = q.filter(
            models.Invoice.invoice_number.ilike(f"%{search}%") |
            models.Invoice.vendor_name.ilike(f"%{search}%")
        )
    total = q.count()
    invoices = q.order_by(desc(models.Invoice.created_at)).offset(skip).limit(limit).all()
    return {"total": total, "invoices": [serialize_invoice(i) for i in invoices]}


@app.get("/api/invoices/{invoice_id}")
def get_invoice(invoice_id: int, db: Session = Depends(get_db)):
    inv = db.query(models.Invoice).filter(models.Invoice.id == invoice_id).first()
    if not inv:
        raise HTTPException(404, "Invoice not found")
    data = serialize_invoice(inv)
    if inv.po_id:
        po = db.query(models.PurchaseOrder).filter(models.PurchaseOrder.id == inv.po_id).first()
        data["po_data"] = serialize_po(po) if po else None
    else:
        data["po_data"] = None

    logs = db.query(models.AuditLog).filter(
        models.AuditLog.invoice_id == invoice_id
    ).order_by(models.AuditLog.created_at).all()
    data["audit_trail"] = [
        {
            "id": l.id, "action": l.action, "actor": l.actor,
            "details": l.details, "previous_status": l.previous_status,
            "new_status": l.new_status,
            "created_at": l.created_at.isoformat() if l.created_at else None
        }
        for l in logs
    ]
    return data


@app.patch("/api/invoices/{invoice_id}/status")
def update_invoice_status(invoice_id: int, patch: StatusPatch, db: Session = Depends(get_db)):
    inv = db.query(models.Invoice).filter(models.Invoice.id == invoice_id).first()
    if not inv:
        raise HTTPException(404, "Invoice not found")
    valid = {"APPROVED", "REJECTED", "PENDING", "FLAGGED", "DUPLICATE"}
    new_status = patch.status.upper()
    if new_status not in valid:
        raise HTTPException(400, f"Invalid status. Must be one of: {valid}")
    prev = inv.status
    inv.status = new_status
    db.add(models.AuditLog(
        invoice_id=inv.id, action="MANUAL_OVERRIDE", actor=patch.actor or "user",
        details=patch.reason or f"Status changed to {new_status}",
        previous_status=prev, new_status=new_status,
    ))
    db.commit()
    db.refresh(inv)
    return serialize_invoice(inv)


# ── Dashboard ────────────────────────────────────────────

@app.get("/api/dashboard/stats")
def dashboard_stats(db: Session = Depends(get_db)):
    now = datetime.utcnow()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    two_weeks_ago = now - timedelta(days=14)

    month_invs = db.query(models.Invoice).filter(models.Invoice.created_at >= month_start).all()
    all_invs = db.query(models.Invoice).all()

    fraud_caught = sum(1 for i in month_invs if i.status in ("FLAGGED", "DUPLICATE", "REJECTED"))
    fraud_amount = sum(i.total_amount or 0 for i in month_invs if i.status in ("FLAGGED", "DUPLICATE"))
    avg_ms = sum(i.processing_time_ms or 0 for i in month_invs) / max(len(month_invs), 1)

    status_counts: dict = defaultdict(int)
    risk_counts: dict = defaultdict(int)
    for inv in all_invs:
        status_counts[inv.status] += 1
        risk_counts[inv.risk_level or "LOW"] += 1

    recent = db.query(models.Invoice).filter(models.Invoice.created_at >= two_weeks_ago).all()
    daily: dict = defaultdict(int)
    for inv in recent:
        if inv.created_at:
            daily[inv.created_at.strftime("%Y-%m-%d")] += 1
    daily_series = [
        {"date": (now - timedelta(days=13 - i)).strftime("%Y-%m-%d"),
         "count": daily.get((now - timedelta(days=13 - i)).strftime("%Y-%m-%d"), 0)}
        for i in range(14)
    ]

    return {
        "kpis": {
            "total_this_month": len(month_invs),
            "fraud_caught": fraud_caught,
            "estimated_savings": round(fraud_amount, 2),
            "avg_processing_ms": round(avg_ms, 1),
            "manual_benchmark_hrs": 4.0,
        },
        "status_distribution": [{"status": k, "count": v} for k, v in status_counts.items()],
        "risk_distribution": [{"level": k, "count": v} for k, v in risk_counts.items()],
        "daily_volume": daily_series,
        "total_invoices": len(all_invs),
    }


# ── Purchase Orders ──────────────────────────────────────

@app.get("/api/purchase-orders")
def list_pos(db: Session = Depends(get_db)):
    pos = db.query(models.PurchaseOrder).order_by(desc(models.PurchaseOrder.created_at)).all()
    return [serialize_po(p) for p in pos]


@app.post("/api/purchase-orders")
def create_po(data: POCreate, db: Session = Depends(get_db)):
    expiry = None
    if data.expiry_date:
        try:
            expiry = datetime.strptime(data.expiry_date, "%Y-%m-%d")
        except ValueError:
            raise HTTPException(400, "expiry_date must be YYYY-MM-DD")
    po = models.PurchaseOrder(
        po_number=data.po_number, vendor_name=data.vendor_name,
        vendor_id=data.vendor_id, approved_amount=data.approved_amount,
        category=data.category, description=data.description,
        expiry_date=expiry, issue_date=datetime.utcnow(),
    )
    db.add(po)
    db.commit()
    db.refresh(po)
    return serialize_po(po)


# ── Vendors ──────────────────────────────────────────────

@app.get("/api/vendors")
def list_vendors(db: Session = Depends(get_db)):
    vendors = db.query(models.Vendor).all()
    return [
        {"id": v.id, "name": v.name, "vendor_code": v.vendor_code,
         "email": v.email, "is_approved": v.is_approved,
         "payment_terms": v.payment_terms,
         "created_at": v.created_at.isoformat() if v.created_at else None}
        for v in vendors
    ]


# ── Seed ─────────────────────────────────────────────────

@app.post("/api/seed")
def seed_database(db: Session = Depends(get_db)):
    import seed_data
    result = seed_data.run_seed(db)
    return {"message": "Seed complete", "details": result}


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "InvoiceGuard API"}
