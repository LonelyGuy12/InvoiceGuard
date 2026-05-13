const STATUS_CONFIG: Record<string, { dot: string; text: string; bg: string }> = {
  APPROVED: { dot: "bg-green-400", text: "text-green-400", bg: "bg-green-500/10 border-green-500/30" },
  PENDING:  { dot: "bg-yellow-400", text: "text-yellow-400", bg: "bg-yellow-500/10 border-yellow-500/30" },
  FLAGGED:  { dot: "bg-red-400",  text: "text-red-400",  bg: "bg-red-500/10 border-red-500/30" },
  DUPLICATE:{ dot: "bg-purple-400", text: "text-purple-400", bg: "bg-purple-500/10 border-purple-500/30" },
  REJECTED: { dot: "bg-red-400",  text: "text-red-400",  bg: "bg-red-500/10 border-red-500/30" },
};

export default function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status?.toUpperCase()] ?? {
    dot: "bg-white/40", text: "text-white/60", bg: "bg-white/5 border-white/10",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${cfg.bg} ${cfg.text} transition-all duration-200`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot} flex-shrink-0`} />
      {status}
    </span>
  );
}
