import { BrowserRouter, Routes, Route } from "react-router-dom";
import Sidebar from "./components/Sidebar";
import Dashboard from "./pages/Dashboard";
import Upload from "./pages/Upload";
import InvoiceList from "./pages/InvoiceList";
import InvoiceDetail from "./pages/InvoiceDetail";
import PODatabase from "./pages/PODatabase";

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex min-h-screen bg-navy-950">
        <Sidebar />
        <main className="flex-1 ml-60 p-7 overflow-auto">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/upload" element={<Upload />} />
            <Route path="/invoices" element={<InvoiceList />} />
            <Route path="/invoices/:id" element={<InvoiceDetail />} />
            <Route path="/purchase-orders" element={<PODatabase />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
