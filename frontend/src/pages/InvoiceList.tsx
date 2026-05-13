import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, ChevronUp, ChevronDown } from "lucide-react";
import StatusBadge from "../components/StatusBadge";
import { listInvoices, type Invoice } from "../api/client";

const STATUSES = ["", "APPROVED", "PENDING", "FLAGGED", "DUPLICATE", "REJECTED"];

function fmt(d?: string) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function InvoiceList() {
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortKey, setSortKey] = useState<keyof Invoice>("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const load = (q?: string, s?: string) => {
    setLoading(true);
    listInvoices({ search: q, status: s || undefined })
      .then(r => { setInvoices(r.data.invoices); setTotal(r.data.total); })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleSearch = (e: React.FormEvent) => { e.preventDefault(); load(search, statusFilter); };

  const toggleSort = (key: keyof Invoice) => {
    if (sortKey === key) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir("asc"); }
  };

  const sorted = [...invoices].sort((a, b) => {
    const av = a[sortKey] as any ?? "";
    const bv = b[sortKey] as any ?? "";
    return sortDir === "asc" ? (av < bv ? -1 : 1) : (av > bv ? -1 : 1);
  });

  const SortIcon = ({ k }: { k: keyof Invoice }) =>
    sortKey === k
      ? sortDir === "asc" ? <ChevronUp size={12} /> : <ChevronDown size={12} />
      : <span className="opacity-0"><ChevronUp size={12} /></span>;

  const th = "px-5 py-4 text-left text-xs font-bold uppercase tracking-wider text-white/50 cursor-pointer hover:text-white/70 select-none transition-colors";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Invoice List</h1>
        <p className="page-subtitle">{total} invoice{total !== 1 ? "s" : ""} — click any row to view full analysis</p>
      </div>

      {/* Filters */}
      <div className="card p-5">
        <form onSubmit={handleSearch} className="flex gap-3 flex-wrap">
          <div className="relative flex-1 min-w-48">
            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
            <input
              className="input pl-11 w-full"
              placeholder="Search vendor or invoice #..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <select
            className="input min-w-40"
            value={statusFilter}
            onChange={e => { setStatusFilter(e.target.value); load(search, e.target.value); }}
          >
            {STATUSES.map(s => (
              <option key={s} value={s}>{s || "All Statuses"}</option>
            ))}
          </select>
          <button type="submit" className="btn-primary">Search</button>
          <button type="button" className="btn-secondary" onClick={() => { setSearch(""); setStatusFilter(""); load(); }}>
            Clear
          </button>
        </form>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-white/10 bg-white/[0.02]">
              <tr>
                {[
                  ["invoice_number", "Invoice #"],
                  ["vendor_name", "Vendor"],
                  ["total_amount", "Amount"],
                  ["invoice_date", "Date"],
                  ["po_number", "PO Match"],
                  ["risk_score", "Risk"],
                  ["status", "Status"],
                ].map(([k, label]) => (
                  <th key={k} className={th} onClick={() => toggleSort(k as keyof Invoice)}>
                    <span className="flex items-center gap-1.5">{label}<SortIcon k={k as keyof Invoice} /></span>
                  </th>
                ))}
                <th className="px-5 py-4 text-xs text-white/50 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading
                ? [...Array(5)].map((_, i) => (
                    <tr key={i} className={i % 2 === 0 ? "table-row-even" : "table-row-odd"}>
                      {[...Array(8)].map((_, j) => (
                        <td key={j} className="px-5 py-4"><div className="skeleton h-5 rounded" /></td>
                      ))}
                    </tr>
                  ))
                : sorted.length === 0
                  ? (
                    <tr>
                      <td colSpan={8} className="text-center py-16 text-white/40 text-sm">
                        No invoices found. Upload an invoice or load demo data.
                      </td>
                    </tr>
                  )
                  : sorted.map((inv, i) => (
                    <tr
                      key={inv.id}
                      className={`table-row-hover border-b border-white/5 ${i % 2 === 0 ? "table-row-even" : "table-row-odd"}`}
                      onClick={() => navigate(`/invoices/${inv.id}`)}
                    >
                      <td className="px-5 py-4 text-sm font-mono text-white font-semibold">{inv.invoice_number}</td>
                      <td className="px-5 py-4 text-sm text-white/80 max-w-[180px] truncate">{inv.vendor_name}</td>
                      <td className="px-5 py-4 text-sm tabular-nums text-white font-semibold">
                        ${(inv.total_amount ?? 0).toLocaleString()}
                      </td>
                      <td className="px-5 py-4 text-sm text-white/60">{fmt(inv.invoice_date ?? inv.created_at)}</td>
                      <td className="px-5 py-4 text-sm font-mono text-white/60">{inv.po_number ?? "—"}</td>
                      <td className="px-5 py-4">
                        <span className={`text-sm font-bold tabular-nums ${
                          inv.risk_score < 25 ? "text-green-400"
                          : inv.risk_score < 60 ? "text-yellow-400"
                          : "text-red-400"
                        }`}>{inv.risk_score.toFixed(0)}</span>
                      </td>
                      <td className="px-5 py-4"><StatusBadge status={inv.status} /></td>
                      <td className="px-5 py-4">
                        <button
                          className="btn-secondary text-xs py-1.5 px-3"
                          onClick={e => { e.stopPropagation(); navigate(`/invoices/${inv.id}`); }}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
