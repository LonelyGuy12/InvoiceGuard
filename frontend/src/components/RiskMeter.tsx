interface RiskMeterProps {
  score: number;
  level?: string;
}

function getColor(score: number) {
  if (score < 25) return { bar: "bg-success", text: "text-success", track: "bg-success/20" };
  if (score < 60) return { bar: "bg-warning", text: "text-warning", track: "bg-warning/20" };
  if (score < 80) return { bar: "bg-danger",  text: "text-danger",  track: "bg-danger/20" };
  return { bar: "bg-danger", text: "text-danger", track: "bg-danger/20" };
}

export default function RiskMeter({ score, level }: RiskMeterProps) {
  const pct = Math.min(Math.max(score, 0), 100);
  const colors = getColor(pct);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="text-slate-400 font-medium">Risk Score</span>
        <span className={`font-bold text-lg tabular-nums ${colors.text}`}>
          {pct.toFixed(0)}<span className="text-xs font-normal text-slate-500">/100</span>
        </span>
      </div>
      <div className={`h-3 rounded-full ${colors.track} overflow-hidden`}>
        <div
          className={`h-full rounded-full ${colors.bar} transition-all duration-700`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {level && (
        <div className="flex justify-between text-xs text-slate-500">
          <span>Low</span>
          <span className={`font-semibold ${colors.text}`}>{level}</span>
          <span>Critical</span>
        </div>
      )}
    </div>
  );
}
