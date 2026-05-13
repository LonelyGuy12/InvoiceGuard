const STATUS_CONFIG: Record<string, { dot: string; text: string; bg: string }> = {
  APPROVED: { dot: "bg-success", text: "text-success", bg: "bg-success/10 border-success/20" },
  PENDING:  { dot: "bg-warning", text: "text-warning", bg: "bg-warning/10 border-warning/20" },
  FLAGGED:  { dot: "bg-danger",  text: "text-danger",  bg: "bg-danger/10 border-danger/20" },
  DUPLICATE:{ dot: "bg-duplicate", text: "text-duplicate", bg: "bg-duplicate/10 border-duplicate/20" },
  REJECTED: { dot: "bg-danger",  text: "text-danger",  bg: "bg-danger/10 border-danger/20" },
};

export default function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status?.toUpperCase()] ?? {
    dot: "bg-slate-400", text: "text-slate-400", bg: "bg-slate-400/10 border-slate-400/20",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${cfg.bg} ${cfg.text} transition-all duration-200`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot} flex-shrink-0`} />
      {status}
    </span>
  );
}
