import type { AuditLog } from "../api/client";
import { CheckCircle, AlertTriangle, User, Bot, Info } from "lucide-react";

const ACTION_META: Record<string, { icon: typeof CheckCircle; color: string }> = {
  INVOICE_PROCESSED: { icon: Bot,           color: "text-accent" },
  MANUAL_OVERRIDE:   { icon: User,          color: "text-warning" },
  APPROVED:          { icon: CheckCircle,   color: "text-success" },
  REJECTED:          { icon: AlertTriangle, color: "text-danger" },
  DEFAULT:           { icon: Info,          color: "text-slate-400" },
};

function fmt(dt?: string) {
  if (!dt) return "—";
  return new Date(dt).toLocaleString("en-US", {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

interface AuditTrailProps {
  steps?: AuditLog[];
  reasoningSteps?: string[];
}

export default function AuditTrail({ steps, reasoningSteps }: AuditTrailProps) {
  return (
    <div className="space-y-4">
      {/* Claude reasoning steps */}
      {reasoningSteps && reasoningSteps.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
            AI Reasoning Chain
          </p>
          {reasoningSteps.map((step, i) => (
            <div key={i} className="flex gap-3">
              <div className="flex flex-col items-center">
                <div className="w-6 h-6 rounded-full bg-accent/10 border border-accent/30 flex items-center justify-center flex-shrink-0">
                  <span className="text-accent text-xs font-bold">{i + 1}</span>
                </div>
                {i < reasoningSteps.length - 1 && (
                  <div className="w-px flex-1 bg-navy-600 my-1" />
                )}
              </div>
              <div className="card p-3 flex-1 mb-1">
                <p className="text-sm text-slate-300 leading-relaxed">{step}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* System audit logs */}
      {steps && steps.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
            System Audit Log
          </p>
          {steps.map((log, i) => {
            const meta = ACTION_META[log.action] ?? ACTION_META.DEFAULT;
            const Icon = meta.icon;
            return (
              <div key={log.id ?? i} className="card p-3 flex items-start gap-3">
                <Icon size={15} className={`${meta.color} mt-0.5 flex-shrink-0`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-300">{log.action}</span>
                    <span className="text-xs text-slate-600">{fmt(log.created_at)}</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">{log.details}</p>
                  {log.previous_status && log.new_status && (
                    <p className="text-xs text-slate-600 mt-1">
                      {log.previous_status} → <span className="text-slate-400">{log.new_status}</span>
                    </p>
                  )}
                  <p className="text-xs text-slate-600 mt-0.5">by {log.actor}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
