"""SQLAlchemy ORM models for InvoiceGuard."""

from sqlalchemy import (
    Column, Integer, String, Float, DateTime, Boolean,
    Text, ForeignKey, JSON
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class Vendor(Base):
    __tablename__ = "vendors"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    vendor_code = Column(String(100), unique=True, nullable=False)
    email = Column(String(255))
    address = Column(Text)
    is_approved = Column(Boolean, default=True)
    payment_terms = Column(String(50), default="NET30")
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    invoices = relationship("Invoice", back_populates="vendor_ref")
    purchase_orders = relationship("PurchaseOrder", back_populates="vendor_ref")


class PurchaseOrder(Base):
    __tablename__ = "purchase_orders"

    id = Column(Integer, primary_key=True, index=True)
    po_number = Column(String(100), unique=True, nullable=False)
    vendor_id = Column(Integer, ForeignKey("vendors.id"), nullable=True)
    vendor_name = Column(String(255))
    approved_amount = Column(Float, nullable=False)
    spent_amount = Column(Float, default=0.0)
    category = Column(String(100))
    description = Column(Text)
    status = Column(String(50), default="ACTIVE")  # ACTIVE, CLOSED, EXPIRED
    issue_date = Column(DateTime(timezone=True))
    expiry_date = Column(DateTime(timezone=True))
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    vendor_ref = relationship("Vendor", back_populates="purchase_orders")
    invoices = relationship("Invoice", back_populates="po_ref")


class Invoice(Base):
    __tablename__ = "invoices"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(500))

    # Extracted fields
    vendor_name = Column(String(255))
    vendor_id = Column(String(100))
    invoice_number = Column(String(100), index=True)
    invoice_date = Column(String(50))
    due_date = Column(String(50))
    subtotal = Column(Float)
    tax = Column(Float)
    total_amount = Column(Float)
    currency = Column(String(10), default="USD")
    po_number = Column(String(100), index=True)
    line_items = Column(JSON)  # List of {description, qty, unit_price, amount}

    # Matched references
    po_id = Column(Integer, ForeignKey("purchase_orders.id"), nullable=True)
    vendor_ref_id = Column(Integer, ForeignKey("vendors.id"), nullable=True)

    # Status & risk
    status = Column(String(50), default="PENDING")
    # PENDING | APPROVED | FLAGGED | DUPLICATE | REJECTED
    risk_score = Column(Float, default=0.0)
    risk_level = Column(String(20), default="LOW")
    recommendation = Column(String(20))
    confidence = Column(Float, default=0.0)

    # AI outputs
    reasoning_steps = Column(JSON)
    anomalies = Column(JSON)
    rule_flags = Column(JSON)

    # Processing metadata
    extraction_raw = Column(JSON)
    processing_time_ms = Column(Float)
    ai_error = Column(Boolean, default=False)
    ai_error_message = Column(Text)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    po_ref = relationship("PurchaseOrder", back_populates="invoices")
    vendor_ref = relationship("Vendor", back_populates="invoices")
    audit_logs = relationship("AuditLog", back_populates="invoice_ref")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    invoice_id = Column(Integer, ForeignKey("invoices.id"), nullable=False)
    action = Column(String(100), nullable=False)
    actor = Column(String(100), default="system")
    details = Column(Text)
    previous_status = Column(String(50))
    new_status = Column(String(50))
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    invoice_ref = relationship("Invoice", back_populates="audit_logs")
