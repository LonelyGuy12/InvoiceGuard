import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Upload, FileText, ShoppingCart, Shield,
} from "lucide-react";

const links = [
  { to: "/", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/upload", icon: Upload, label: "Upload Invoice" },
  { to: "/invoices", icon: FileText, label: "Invoice List" },
  { to: "/purchase-orders", icon: ShoppingCart, label: "PO Database" },
];

export default function Sidebar() {
  return (
    <aside className="fixed left-0 top-0 h-screen w-60 bg-black/50 backdrop-blur-xl border-r border-white/10 flex flex-col z-50">
      {/* Logo */}
      <div className="px-6 py-6 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-white to-white/70 flex items-center justify-center">
            <Shield className="text-black" size={16} strokeWidth={2.5} />
          </div>
          <span className="text-white font-bold text-base tracking-tight">
            InvoiceGuard
          </span>
        </div>
        <p className="text-xs text-white/40 mt-2 font-medium">AP Fraud Detection</p>
      </div>

      {/* Nav links */}
      <nav className="flex-1 px-4 py-6 space-y-1">
        {links.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                isActive
                  ? "text-white bg-white/10"
                  : "text-white/60 hover:text-white hover:bg-white/5"
              }`
            }
          >
            <Icon size={18} strokeWidth={2} />
            {label}
          </NavLink>
        ))}
      </nav>


    </aside>
  );
}
