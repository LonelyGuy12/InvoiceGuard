import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle, XCircle, MessageSquare, AlertTriangle, Bot } from "lucide-react";
import StatusBadge from "../components/StatusBadge";
import RiskMeter from "../components/RiskMeter";
import AuditTrail from "../components/AuditTrail";
import { getInvoice, patchInvoiceStatus, type Invoice } from "../api/client";

function Field({ label, value, highlight }: { label: string; value?: string | number | null; highlight?: boolean }) {
  return (
    <div className={`p-3 rounded-md ${highlight ? "bg-warning/10 border border-warning/30" : "bg-navy-900"}`}>
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`text-sm font-medium mt-0.5 ${highlight ? "text-warning" : "text-slate-200"}`}>
        {value ?? "—"}
      </p>
    </div>
  );
}

export default function InvoiceDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [inv, setInv] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const load = () => {
    if (!id) return;
    setLoading(true);
    getInvoice(Number(id))
      .then(r => setInv(r.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [id]);

  const override = async (status: string, reason: string) => {
    if (!id) return;
    setUpdating(true);
    try {
      await patchInvoiceStatus(Number(id), status, reason);
      load();
    } finally { setUpdating(false); }
  };

  if (loading) return (
    <div className="space-y-4">
      <div className="skeleton h-6 w-48" />
      <div className="card p-6 skeleton h-48" />
      <div className="card p-6 skeleton h-64" />
    </div>
  );

  if (!inv) return <div className="text-slate-400">Invoice not found.</div>;

  const po = inv.po_data;
  const amtMismatch = po && inv.total_amount != null && Math.abs((inv.total_amount - po.approved_amount) / po.approved_amount) > 0.1;

  return (
    <div className="space-y-5 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate("/invoices")} className="text-slate-500 hover:text-slate-200">
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="page-title">Invoice {inv.invoice_number}</h1>
            <p className="page-subtitle">Uploaded {inv.created_at ? new Date(inv.created_at).toLocaleString() : ""}</p>
          </div>
        </div>
        <StatusBadge status={inv.status} />
      </div>

      {/* AI error banner */}
      {inv.ai_error && (
        <div className="border border-warning/30 bg-warning/5 rounded-lg p-3 flex items-center gap-2">
          <AlertTriangle size={14} className="text-warning flex-shrink-0" />
          <p className="text-xs text-warning">AI analysis unavailable — showing rule-based assessment only. {inv.ai_error_message}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Invoice + PO data */}
        <div className="lg:col-span-2 space-y-5">
          {/* Invoice data */}
          <div className="card p-5">
            <h2 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
              Invoice Data
              {inv.filename && <span className="text-xs text-slate-600 font-normal">{inv.filename}</span>}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <Field label="Invoice Number" value={inv.invoice_number} />
              <Field label="Vendor" value={inv.vendor_name} />
              <Field label="Currency" value={inv.currency} />
              <Field label="Invoice Date" value={inv.invoice_date} />
              <Field label="Due Date" value={inv.due_date} />
              <Field label="PO Number" value={inv.po_number} />
              <Field label="Subtotal" value={inv.subtotal != null ? `$${inv.subtotal.toLocaleString()}` : undefined} />
              <Field label="Tax" value={inv.tax != null ? `$${inv.tax.toLocaleString()}` : undefined} />
              <Field
                label="Total Amount"
                value={inv.total_amount != null ? `$${inv.total_amount.toLocaleString()}` : undefined}
                highlight={!!amtMismatch}
              />
            </div>

            {/* Line items */}
            {inv.line_items && inv.line_items.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Line Items</p>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-navy-600">
                      <th className="text-left py-1.5 text-slate-500 font-medium">Description</th>
                      <th className="text-right py-1.5 text-slate-500 font-medium">Qty</th>
                      <th className="text-right py-1.5 text-slate-500 font-medium">Unit Price</th>
                      <th className="text-right py-1.5 text-slate-500 font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inv.line_items.map((li, i) => (
                      <tr key={i} className="border-b border-navy-600/50">
                        <td className="py-1.5 text-slate-300">{li.description}</td>
                        <td className="py-1.5 text-right text-slate-400 tabular-nums">{li.qty}</td>
                        <td className="py-1.5 text-right text-slate-400 tabular-nums">${li.unit_price?.toLocaleString()}</td>
                        <td className="py-1.5 text-right text-slate-200 tabular-nums">${li.amount?.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Matched PO */}
          {po ? (
            <div className="card p-5">
              <h2 className="text-sm font-semibold text-slate-300 mb-3">Matched Purchase Order — {po.po_number}</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <Field label="PO Number" value={po.po_number} />
                <Field label="Vendor" value={po.vendor_name} highlight={po.vendor_name?.toLowerCase() !== inv.vendor_name?.toLowerCase()} />
                <Field label="Category" value={po.category} />
                <Field label="Approved Amount" value={`$${po.approved_amount?.toLocaleString()}`} highlight={!!amtMismatch} />
                <Field label="Spent" value={`$${(po.spent_amount ?? 0).toLocaleString()}`} />
                <Field label="Status" value={po.status} />
                <Field label="Issue Date" value={po.issue_date ? new Date(po.issue_date).toLocaleDateString() : undefined} />
                <Field label="Expiry Date" value={po.expiry_date ? new Date(po.expiry_date).toLocaleDateString() : undefined} />
              </div>
            </div>
          ) : (
            <div className="card p-4 border-warning/20">
              <p className="text-sm text-warning flex items-center gap-2">
                <AlertTriangle size={14} /> No matching Purchase Order found for this invoice
              </p>
            </div>
          )}
        </div>

        {/* Right: Risk + Actions + Trail */}
        <div className="space-y-5">
          {/* Risk meter */}
          <div className="card p-5 space-y-4">
            <RiskMeter score={inv.risk_score} level={inv.risk_level} />
            <div className="text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Recommendation</span>
                <span className="text-slate-300 font-semibold">{inv.recommendation ?? "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Confidence</span>
                <span className="text-slate-300 font-semibold">{inv.confidence?.toFixed(0) ?? "—"}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Processing</span>
                <span className="text-slate-300">{((inv.processing_time_ms ?? 0) / 1000).toFixed(1)}s</span>
              </div>
              {inv.rule_flags && inv.rule_flags.length > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Rule Flags</span>
                  <span className="text-danger font-semibold">{inv.rule_flags.length}</span>
                </div>
              )}
            </div>

            {/* Anomalies */}
            {inv.anomalies && inv.anomalies.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Anomalies</p>
                {inv.anomalies.map((a, i) => (
                  <p key={i} className="text-xs text-danger bg-danger/5 rounded px-2 py-1 flex items-start gap-1">
                    <AlertTriangle size={11} className="flex-shrink-0 mt-0.5" /> {a}
                  </p>
                ))}
              </div>
            )}
          </div>

          {/* Manual overrides */}
          {!["APPROVED", "REJECTED"].includes(inv.status) && (
            <div className="card p-4 space-y-2">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Manual Override</p>
              <button
                disabled={updating}
                onClick={() => override("APPROVED", "Manually approved after review")}
                className="btn-success w-full flex items-center justify-center gap-2"
              >
                <CheckCircle size={14} /> Approve Anyway
              </button>
              <button
                disabled={updating}
                onClick={() => override("REJECTED", "Manually rejected after review")}
                className="btn-danger w-full flex items-center justify-center gap-2"
              >
                <XCircle size={14} /> Reject Invoice
              </button>
              <button
                disabled={updating}
                onClick={() => override("PENDING", "More information requested")}
                className="btn-secondary w-full flex items-center justify-center gap-2"
              >
                <MessageSquare size={14} /> Request More Info
              </button>
            </div>
          )}

          {/* AI badge */}
          <div className="card p-3 flex items-center gap-2">
            <Bot size={14} className="text-accent flex-shrink-0" />
            <p className="text-xs text-slate-500">
              Analysis by Claude AI (claude-sonnet-4-20250514)
              {inv.ai_error ? " — fallback mode" : ""}
            </p>
          </div>
        </div>
      </div>

      {/* Audit Trail */}
      <div className="card p-5">
        <h2 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
          <Bot size={16} className="text-accent" /> AI Decision Trail & Audit Log
        </h2>
        <AuditTrail reasoningSteps={inv.reasoning_steps} steps={inv.audit_trail} />
      </div>
    </div>
  );
}
