import axios from "axios";

const api = axios.create({ baseURL: "/api" });

export interface Invoice {
  id: number;
  filename: string;
  vendor_name: string;
  vendor_id?: string;
  invoice_number: string;
  invoice_date?: string;
  due_date?: string;
  subtotal?: number;
  tax?: number;
  total_amount?: number;
  currency: string;
  po_number?: string;
  line_items: LineItem[];
  status: string;
  risk_score: number;
  risk_level: string;
  recommendation?: string;
  confidence?: number;
  reasoning_steps: string[];
  anomalies: string[];
  rule_flags: string[];
  processing_time_ms?: number;
  ai_error?: boolean;
  ai_error_message?: string;
  po_id?: number;
  vendor_ref_id?: number;
  created_at?: string;
  updated_at?: string;
  po_data?: PurchaseOrder;
  audit_trail?: AuditLog[];
}

export interface LineItem {
  description: string;
  qty: number;
  unit_price: number;
  amount: number;
}

export interface PurchaseOrder {
  id: number;
  po_number: string;
  vendor_name: string;
  vendor_id?: number;
  approved_amount: number;
  spent_amount: number;
  category?: string;
  description?: string;
  status: string;
  issue_date?: string;
  expiry_date?: string;
  created_at?: string;
}

export interface AuditLog {
  id: number;
  action: string;
  actor: string;
  details?: string;
  previous_status?: string;
  new_status?: string;
  created_at?: string;
}

export interface DashboardStats {
  kpis: {
    total_this_month: number;
    fraud_caught: number;
    estimated_savings: number;
    avg_processing_ms: number;
    manual_benchmark_hrs: number;
  };
  status_distribution: { status: string; count: number }[];
  risk_distribution: { level: string; count: number }[];
  daily_volume: { date: string; count: number }[];
  total_invoices: number;
}

// Invoices
export const uploadInvoice = (file: File) => {
  const form = new FormData();
  form.append("file", file);
  return api.post<Invoice>("/invoices/upload", form);
};

export const listInvoices = (params?: {
  status?: string; vendor?: string; search?: string;
}) => api.get<{ total: number; invoices: Invoice[] }>("/invoices", { params });

export const getInvoice = (id: number) => api.get<Invoice>(`/invoices/${id}`);

export const patchInvoiceStatus = (id: number, status: string, reason?: string) =>
  api.patch<Invoice>(`/invoices/${id}/status`, { status, reason });

// Dashboard
export const getDashboardStats = () => api.get<DashboardStats>("/dashboard/stats");

// POs
export const listPOs = () => api.get<PurchaseOrder[]>("/purchase-orders");

export const createPO = (data: {
  po_number: string; vendor_name: string; approved_amount: number;
  category?: string; description?: string; expiry_date?: string;
}) => api.post<PurchaseOrder>("/purchase-orders", data);

// Vendors
export const listVendors = () => api.get("/vendors");

// Seed
export const runSeed = () => api.post("/seed");
