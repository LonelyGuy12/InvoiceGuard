import { useEffect, useState } from "react";
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import {
  FileText, AlertTriangle, DollarSign, Zap, RefreshCw,
} from "lucide-react";
import KPICard from "../components/KPICard";
import { getDashboardStats, runSeed, type DashboardStats } from "../api/client";

const STATUS_COLORS: Record<string, string> = {
  APPROVED: "#00e599", PENDING: "#f5a623",
  FLAGGED: "#ff4444", DUPLICATE: "#a855f7", REJECTED: "#ff4444",
};
const RISK_COLORS: Record<string, string> = {
  LOW: "#00e599", MEDIUM: "#f5a623", HIGH: "#ff4444", CRITICAL: "#991b1b",
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-black/90 backdrop-blur-sm border border-white/20 rounded-lg px-4 py-3 text-xs shadow-2xl">
      <p className="text-white/60 font-medium mb-1">{label}</p>
      {payload.map((p: any) => (
        <p key={p.name} style={{ color: p.color }} className="font-semibold">
          {p.name}: <strong>{p.value}</strong>
        </p>
      ))}
    </div>
  );
};

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const load = () => {
    setLoading(true);
    getDashboardStats()
      .then(r => setStats(r.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleSeed = async () => {
    setSeeding(true);
    try { await runSeed(); load(); } finally { setSeeding(false); }
  };

  if (loading) return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><div className="skeleton h-7 w-48" /><div className="skeleton h-4 w-64 mt-2" /></div>
      </div>
      <div className="grid grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => <div key={i} className="card p-5 skeleton h-28" />)}
      </div>
      <div className="grid grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => <div key={i} className="card p-5 skeleton h-64" />)}
      </div>
    </div>
  );

  const kpis = stats?.kpis;
  const avgSec = kpis ? (kpis.avg_processing_ms / 1000).toFixed(1) : "—";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Real-time invoice processing & fraud detection overview</p>
        </div>
        <div className="flex gap-3">
          <button onClick={handleSeed} disabled={seeding} className="btn-secondary flex items-center gap-2">
            <RefreshCw size={16} className={seeding ? "animate-spin" : ""} />
            {seeding ? "Seeding..." : "Load Demo Data"}
          </button>
          <button onClick={load} className="btn-primary flex items-center gap-2">
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KPICard
          title="Invoices This Month"
          value={kpis?.total_this_month ?? 0}
          subtitle={`${stats?.total_invoices ?? 0} total all time`}
          icon={<FileText size={18} className="text-blue-400" />}
          accent="blue"
          index={0}
        />
        <KPICard
          title="Fraud / Dupes Caught"
          value={kpis?.fraud_caught ?? 0}
          subtitle="Flagged, duplicated, or rejected"
          icon={<AlertTriangle size={18} className="text-red-400" />}
          accent="red"
          index={1}
        />
        <KPICard
          title="Estimated $ Saved"
          value={`$${(kpis?.estimated_savings ?? 0).toLocaleString()}`}
          subtitle="Blocked fraudulent invoice value"
          icon={<DollarSign size={18} className="text-green-400" />}
          accent="green"
          index={2}
        />
        <KPICard
          title="Avg Processing Time"
          value={`${avgSec}s`}
          subtitle={`vs ~${kpis?.manual_benchmark_hrs ?? 4}hrs manual review`}
          icon={<Zap size={18} className="text-yellow-400" />}
          accent="yellow"
          index={3}
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Daily volume line chart */}
        <div className="card p-6 xl:col-span-2">
          <h2 className="text-base font-bold text-white mb-6">Invoice Volume — Last 14 Days</h2>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={stats?.daily_volume ?? []}>
              <XAxis dataKey="date" tick={{ fontSize: 12, fill: "#888" }} tickFormatter={d => d.slice(5)} />
              <YAxis tick={{ fontSize: 12, fill: "#888" }} allowDecimals={false} />
              <Tooltip content={<CustomTooltip />} />
              <Line type="monotone" dataKey="count" stroke="#ffffff" strokeWidth={2.5}
                dot={{ fill: "#ffffff", r: 4 }} name="Invoices" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Risk donut */}
        <div className="card p-6">
          <h2 className="text-base font-bold text-white mb-6">Risk Level Distribution</h2>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={stats?.risk_distribution ?? []} dataKey="count" nameKey="level"
                cx="50%" cy="50%" innerRadius={60} outerRadius={90} paddingAngle={4}>
                {(stats?.risk_distribution ?? []).map((entry) => (
                  <Cell key={entry.level} fill={RISK_COLORS[entry.level] ?? "#666"} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
              <Legend formatter={(v) => <span className="text-xs text-white/60 font-medium">{v}</span>} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Status bar chart */}
      <div className="card p-6">
        <h2 className="text-base font-bold text-white mb-6">Invoice Status Breakdown</h2>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={stats?.status_distribution ?? []} barSize={40}>
            <XAxis dataKey="status" tick={{ fontSize: 12, fill: "#888" }} />
            <YAxis tick={{ fontSize: 12, fill: "#888" }} allowDecimals={false} />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="count" name="Invoices" radius={[6, 6, 0, 0]}>
              {(stats?.status_distribution ?? []).map((entry) => (
                <Cell key={entry.status} fill={STATUS_COLORS[entry.status] ?? "#666"} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
