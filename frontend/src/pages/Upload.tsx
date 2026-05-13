import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Upload as UploadIcon, FileText, X, CheckCircle, AlertTriangle } from "lucide-react";
import { uploadInvoice, type Invoice } from "../api/client";

type UploadState = "idle" | "dragging" | "uploading" | "success" | "error";

export default function Upload() {
  const navigate = useNavigate();
  const [state, setState] = useState<UploadState>("idle");
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<Invoice | null>(null);
  const [error, setError] = useState<string>("");

  const handleFile = useCallback(async (f: File) => {
    setFile(f);
    setState("uploading");
    setError("");
    try {
      const res = await uploadInvoice(f);
      setResult(res.data);
      setState("success");
    } catch (e: any) {
      setError(e?.response?.data?.detail ?? e?.message ?? "Upload failed");
      setState("error");
    }
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setState("idle");
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  }, [handleFile]);

  const onInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) handleFile(f);
  };

  const reset = () => { setState("idle"); setFile(null); setResult(null); setError(""); };

  const riskColor = result
    ? result.risk_score < 25 ? "text-green-400"
      : result.risk_score < 60 ? "text-yellow-400"
      : "text-red-400"
    : "";

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div>
        <h1 className="page-title">Upload Invoice</h1>
        <p className="page-subtitle">Drag and drop a PDF or image — AI extraction runs automatically</p>
      </div>

      {/* Dropzone */}
      {state === "idle" || state === "dragging" ? (
        <label
          className={`block border-2 border-dashed rounded-2xl p-16 text-center cursor-pointer transition-all duration-200
            ${state === "dragging"
              ? "border-white/40 bg-white/5 scale-[1.02]"
              : "border-white/20 hover:border-white/30 hover:bg-white/[0.02]"}`}
          onDragOver={e => { e.preventDefault(); setState("dragging"); }}
          onDragLeave={() => setState("idle")}
          onDrop={onDrop}
          htmlFor="invoice-file-input"
        >
          <input
            id="invoice-file-input"
            type="file"
            accept=".pdf,image/*"
            className="hidden"
            onChange={onInput}
          />
          <UploadIcon className="mx-auto text-white/40 mb-6" size={48} strokeWidth={1.5} />
          <p className="text-white text-lg font-semibold mb-2">Drop your invoice here</p>
          <p className="text-white/50 text-sm mb-6">Supports PDF, JPEG, PNG, WebP</p>
          <div className="mt-6">
            <span className="btn-primary inline-block">Browse Files</span>
          </div>
        </label>
      ) : null}

      {/* Uploading skeleton */}
      {state === "uploading" && (
        <div className="card p-8 space-y-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/5 rounded-xl">
              <FileText size={24} className="text-white flex-shrink-0" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-base font-semibold text-white truncate">{file?.name}</p>
              <p className="text-sm text-white/50 mt-1">{((file?.size ?? 0) / 1024).toFixed(1)} KB</p>
            </div>
          </div>
          <div className="space-y-3">
            {["Sending to Claude AI...", "Extracting invoice fields...", "Running fraud checks...", "Computing risk score..."].map((s, i) => (
              <div key={i} className="flex items-center gap-3" style={{ animationDelay: `${i * 0.1}s` }}>
                <div className="w-4 h-4 rounded-full bg-white/20 animate-pulse" style={{ animationDelay: `${i * 0.15}s` }} />
                <span className="text-sm text-white/60">{s}</span>
              </div>
            ))}
          </div>
          <div className="h-2 bg-white/5 rounded-full overflow-hidden relative">
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
            <div className="h-full bg-white rounded-full transition-all duration-300" style={{ width: "70%" }} />
          </div>
        </div>
      )}

      {/* Success result */}
      {state === "success" && result && (
        <div className="card p-8 space-y-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <CheckCircle size={20} className="text-green-400" />
              <span className="text-base font-bold text-green-400">Analysis Complete</span>
            </div>
            <button onClick={reset} className="text-white/40 hover:text-white transition-colors">
              <X size={18} />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            {[
              ["Invoice #", result.invoice_number],
              ["Vendor", result.vendor_name],
              ["Amount", `$${(result.total_amount ?? 0).toLocaleString()}`],
              ["PO Number", result.po_number ?? "—"],
              ["Invoice Date", result.invoice_date ?? "—"],
              ["Status", result.status],
            ].map(([k, v]) => (
              <div key={k} className="bg-white/5 rounded-xl p-4 border border-white/10">
                <p className="text-xs text-white/50 font-semibold uppercase tracking-wider mb-1">{k}</p>
                <p className="text-white font-semibold">{v}</p>
              </div>
            ))}
          </div>

          <div className="bg-white/5 rounded-xl p-5 border border-white/10">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-white/60 font-semibold">Risk Score</span>
              <span className={`text-2xl font-bold tabular-nums ${riskColor}`}>
                {result.risk_score.toFixed(0)}/100
              </span>
            </div>
            <div className="h-2.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ${
                  result.risk_score < 25 ? "bg-green-400" : result.risk_score < 60 ? "bg-yellow-400" : "bg-red-400"
                }`}
                style={{ width: `${result.risk_score}%` }}
              />
            </div>
          </div>

          {result.rule_flags && result.rule_flags.length > 0 && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 space-y-2">
              {result.rule_flags.map((f, i) => (
                <p key={i} className="text-sm text-red-400 flex items-start gap-2 font-medium">
                  <AlertTriangle size={16} className="flex-shrink-0 mt-0.5" />{f}
                </p>
              ))}
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button onClick={() => navigate(`/invoices/${result.id}`)} className="btn-primary flex-1">
              View Full Analysis
            </button>
            <button onClick={reset} className="btn-secondary">Upload Another</button>
          </div>
        </div>
      )}

      {/* Error */}
      {state === "error" && (
        <div className="card p-6 border-red-500/30">
          <div className="flex items-center gap-2.5 mb-3">
            <AlertTriangle size={18} className="text-red-400" />
            <span className="text-base font-bold text-red-400">Upload Failed</span>
          </div>
          <p className="text-sm text-white/60 mb-4">{error}</p>
          <button onClick={reset} className="btn-secondary text-sm">Try Again</button>
        </div>
      )}

      {/* Tips */}
      <div className="card p-6">
        <p className="text-xs font-bold text-white/40 uppercase tracking-wider mb-3">Demo Tips</p>
        <ul className="text-sm text-white/60 space-y-2 list-disc list-inside">
          <li>Run "Load Demo Data" on Dashboard first to populate POs and vendors</li>
          <li>Upload any real invoice PDF — Claude extracts fields automatically</li>
          <li>For demo: create a simple PDF with vendor name "ShadowBay Trading LLC" to trigger fraud flags</li>
        </ul>
      </div>
    </div>
  );
}
