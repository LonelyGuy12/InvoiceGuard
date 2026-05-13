interface KPICardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  accent?: "blue" | "green" | "red" | "yellow";
}

const accentMap = {
  blue: "text-accent border-accent/30",
  green: "text-success border-success/30",
  red: "text-danger border-danger/30",
  yellow: "text-warning border-warning/30",
};

export default function KPICard({ title, value, subtitle, icon, accent = "blue" }: KPICardProps) {
  const colors = accentMap[accent];
  return (
    <div className="card p-5 flex items-start gap-4">
      <div className={`p-2.5 rounded-md border ${colors} bg-navy-900 flex-shrink-0`}>
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-xs text-slate-400 uppercase tracking-wider font-medium">{title}</p>
        <p className="text-2xl font-semibold text-white mt-1 tabular-nums">{value}</p>
        {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
      </div>
    </div>
  );
}
