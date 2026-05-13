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
    <aside className="fixed left-0 top-0 h-screen w-60 bg-navy-900 border-r border-navy-600 flex flex-col z-50">
      {/* Logo */}
      <div className="px-6 py-5 border-b border-navy-600">
        <div className="flex items-center gap-2">
          <Shield className="text-accent" size={22} />
          <span className="text-white font-semibold text-lg tracking-tight">
            Invoice<span className="text-accent">Guard</span>
          </span>
        </div>
        <p className="text-xs text-slate-500 mt-1">AP Fraud Detection</p>
      </div>

      {/* Nav links */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {links.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-all duration-150 ${
                isActive
                  ? "text-white bg-accent/10 border-l-2 border-accent pl-[10px]"
                  : "text-slate-400 hover:text-slate-200 hover:bg-navy-700 border-l-2 border-transparent"
              }`
            }
          >
            <Icon size={16} />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="px-5 py-4 border-t border-navy-600">
        <p className="text-xs text-slate-600">Powered by Claude AI</p>
        <p className="text-xs text-slate-700 mt-0.5">v1.0 · Hackathon Edition</p>
      </div>
    </aside>
  );
}
