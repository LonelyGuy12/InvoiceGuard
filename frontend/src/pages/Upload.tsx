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
    ? result.risk_score < 25 ? "text-success"
      : result.risk_score < 60 ? "text-warning"
      : "text-danger"
    : "";

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="page-title">Upload Invoice</h1>
        <p className="page-subtitle">Drag and drop a PDF or image — AI extraction runs automatically</p>
      </div>

      {/* Dropzone */}
      {state === "idle" || state === "dragging" ? (
        <label
          className={`block border-2 border-dashed rounded-lg p-12 text-center cursor-pointer transition-all duration-150
            ${state === "dragging"
              ? "border-accent bg-accent/5"
              : "border-navy-600 hover:border-accent/50 hover:bg-navy-700/30"}`}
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
          <UploadIcon className="mx-auto text-slate-500 mb-4" size={40} />
          <p className="text-slate-300 font-medium">Drop your invoice here</p>
          <p className="text-slate-500 text-sm mt-1">Supports PDF, JPEG, PNG, WebP</p>
          <div className="mt-4">
            <span className="btn-primary inline-block">Browse Files</span>
          </div>
        </label>
      ) : null}

      {/* Uploading skeleton */}
      {state === "uploading" && (
        <div className="card p-6 space-y-4">
          <div className="flex items-center gap-3">
            <FileText size={20} className="text-accent flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-300 truncate">{file?.name}</p>
              <p className="text-xs text-slate-500">{((file?.size ?? 0) / 1024).toFixed(1)} KB</p>
            </div>
          </div>
          <div className="space-y-2">
            {["Sending to Claude AI...", "Extracting invoice fields...", "Running fraud checks...", "Computing risk score..."].map((s, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="skeleton w-3 h-3 rounded-full" />
                <div className="skeleton h-3 flex-1 rounded" style={{ animationDelay: `${i * 0.15}s` }} />
                <span className="text-xs text-slate-600">{s}</span>
              </div>
            ))}
          </div>
          <div className="h-1.5 bg-navy-700 rounded-full overflow-hidden">
            <div className="h-full bg-accent rounded-full animate-pulse" style={{ width: "70%" }} />
          </div>
        </div>
      )}

      {/* Success result */}
      {state === "success" && result && (
        <div className="card p-6 space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle size={18} className="text-success" />
              <span className="text-sm font-semibold text-success">Analysis Complete</span>
            </div>
            <button onClick={reset} className="text-slate-500 hover:text-slate-300">
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            {[
              ["Invoice #", result.invoice_number],
              ["Vendor", result.vendor_name],
              ["Amount", `$${(result.total_amount ?? 0).toLocaleString()}`],
              ["PO Number", result.po_number ?? "—"],
              ["Invoice Date", result.invoice_date ?? "—"],
              ["Status", result.status],
            ].map(([k, v]) => (
              <div key={k} className="bg-navy-900 rounded-md p-3">
                <p className="text-xs text-slate-500">{k}</p>
                <p className="text-slate-200 font-medium mt-0.5">{v}</p>
              </div>
            ))}
          </div>

          <div className="bg-navy-900 rounded-md p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500">Risk Score</span>
              <span className={`text-lg font-bold tabular-nums ${riskColor}`}>
                {result.risk_score.toFixed(0)}/100
              </span>
            </div>
            <div className="h-2 bg-navy-700 rounded-full mt-2 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ${
                  result.risk_score < 25 ? "bg-success" : result.risk_score < 60 ? "bg-warning" : "bg-danger"
                }`}
                style={{ width: `${result.risk_score}%` }}
              />
            </div>
          </div>

          {result.rule_flags && result.rule_flags.length > 0 && (
            <div className="bg-danger/5 border border-danger/20 rounded-md p-3 space-y-1">
              {result.rule_flags.map((f, i) => (
                <p key={i} className="text-xs text-danger flex items-start gap-1.5">
                  <AlertTriangle size={12} className="flex-shrink-0 mt-0.5" />{f}
                </p>
              ))}
            </div>
          )}

          <div className="flex gap-2">
            <button onClick={() => navigate(`/invoices/${result.id}`)} className="btn-primary flex-1">
              View Full Analysis
            </button>
            <button onClick={reset} className="btn-secondary">Upload Another</button>
          </div>
        </div>
      )}

      {/* Error */}
      {state === "error" && (
        <div className="card p-5 border-danger/30">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle size={16} className="text-danger" />
            <span className="text-sm font-semibold text-danger">Upload Failed</span>
          </div>
          <p className="text-xs text-slate-400">{error}</p>
          <button onClick={reset} className="btn-secondary mt-3 text-xs">Try Again</button>
        </div>
      )}

      {/* Tips */}
      <div className="card p-4">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Demo Tips</p>
        <ul className="text-xs text-slate-500 space-y-1 list-disc list-inside">
          <li>Run "Load Demo Data" on Dashboard first to populate POs and vendors</li>
          <li>Upload any real invoice PDF — Claude extracts fields automatically</li>
          <li>For demo: create a simple PDF with vendor name "ShadowBay Trading LLC" to trigger fraud flags</li>
        </ul>
      </div>
    </div>
  );
}
