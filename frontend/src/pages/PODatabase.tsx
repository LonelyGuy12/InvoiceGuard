import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { listPOs, createPO, type PurchaseOrder } from "../api/client";

function fmt(d?: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

const STATUS_COLORS: Record<string, string> = {
  ACTIVE: "text-success", CLOSED: "text-slate-500", EXPIRED: "text-danger",
};

export default function PODatabase() {
  const [pos, setPos] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    po_number: "", vendor_name: "", approved_amount: "",
    category: "", description: "", expiry_date: "",
  });

  const load = () => {
    setLoading(true);
    listPOs().then(r => setPos(r.data)).catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createPO({
        po_number: form.po_number,
        vendor_name: form.vendor_name,
        approved_amount: parseFloat(form.approved_amount),
        category: form.category || undefined,
        description: form.description || undefined,
        expiry_date: form.expiry_date || undefined,
      });
      setShowForm(false);
      setForm({ po_number: "", vendor_name: "", approved_amount: "", category: "", description: "", expiry_date: "" });
      load();
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const th = "px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500";

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">PO Database</h1>
          <p className="page-subtitle">{pos.length} Purchase Orders — matched against incoming invoices</p>
        </div>
        <button onClick={() => setShowForm(true)} className="btn-primary flex items-center gap-2">
          <Plus size={15} /> New PO
        </button>
      </div>

      {/* Add PO form */}
      {showForm && (
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-300">New Purchase Order</h2>
            <button onClick={() => setShowForm(false)} className="text-slate-500 hover:text-slate-300">
              <X size={16} />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-500 block mb-1">PO Number *</label>
              <input className="input w-full" required value={form.po_number}
                onChange={e => setForm(f => ({ ...f, po_number: e.target.value }))}
                placeholder="PO-2024-011" />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">Vendor Name *</label>
              <input className="input w-full" required value={form.vendor_name}
                onChange={e => setForm(f => ({ ...f, vendor_name: e.target.value }))}
                placeholder="Acme Supplies Inc." />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">Approved Amount ($) *</label>
              <input className="input w-full" type="number" step="0.01" required value={form.approved_amount}
                onChange={e => setForm(f => ({ ...f, approved_amount: e.target.value }))}
                placeholder="15000.00" />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">Category</label>
              <input className="input w-full" value={form.category}
                onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                placeholder="Office Supplies" />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">Expiry Date</label>
              <input className="input w-full" type="date" value={form.expiry_date}
                onChange={e => setForm(f => ({ ...f, expiry_date: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">Description</label>
              <input className="input w-full" value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Brief description..." />
            </div>
            <div className="col-span-2 flex gap-2 justify-end mt-1">
              <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? "Saving..." : "Create PO"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-navy-600">
              <tr>
                <th className={th}>PO Number</th>
                <th className={th}>Vendor</th>
                <th className={th}>Category</th>
                <th className={th}>Approved</th>
                <th className={th}>Spent</th>
                <th className={th}>Utilization</th>
                <th className={th}>Status</th>
                <th className={th}>Expiry</th>
              </tr>
            </thead>
            <tbody>
              {loading
                ? [...Array(5)].map((_, i) => (
                    <tr key={i} className={i % 2 === 0 ? "table-row-even" : "table-row-odd"}>
                      {[...Array(8)].map((_, j) => (
                        <td key={j} className="px-4 py-3"><div className="skeleton h-4 rounded" /></td>
                      ))}
                    </tr>
                  ))
                : pos.map((po, i) => {
                    const util = po.approved_amount > 0 ? (po.spent_amount / po.approved_amount) * 100 : 0;
                    return (
                      <tr key={po.id} className={`border-b border-navy-600/50 ${i % 2 === 0 ? "table-row-even" : "table-row-odd"}`}>
                        <td className="px-4 py-3 text-sm font-mono text-accent">{po.po_number}</td>
                        <td className="px-4 py-3 text-sm text-slate-300 max-w-[200px] truncate">{po.vendor_name}</td>
                        <td className="px-4 py-3 text-sm text-slate-400">{po.category ?? "—"}</td>
                        <td className="px-4 py-3 text-sm tabular-nums text-slate-200">
                          ${po.approved_amount.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-sm tabular-nums text-slate-400">
                          ${(po.spent_amount ?? 0).toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 bg-navy-600 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${util > 90 ? "bg-danger" : util > 70 ? "bg-warning" : "bg-success"}`}
                                style={{ width: `${Math.min(util, 100)}%` }}
                              />
                            </div>
                            <span className="text-xs text-slate-500 tabular-nums w-8">{util.toFixed(0)}%</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm font-medium">
                          <span className={STATUS_COLORS[po.status] ?? "text-slate-400"}>{po.status}</span>
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-400">{fmt(po.expiry_date)}</td>
                      </tr>
                    );
                  })
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
