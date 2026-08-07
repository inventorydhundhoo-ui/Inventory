import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import ProductCategories from "./pages/ProductCategories";
import TradingPartners from "./pages/TradingPartners";
import Purchase from "./pages/Purchase";
import Sales from "./pages/Sales";
import ManualSale from "./pages/ManualSale";
import Inventory from "./pages/Inventory";
import SalesBatchDetail from "./pages/SalesBatchDetail";
import BatchDetail from "./pages/BatchDetail";
import AddStock from "./pages/AddStock";
import PurchaseReturn from "./pages/PurchaseReturn";
import SalesReturn from "./pages/SalesReturn";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/product-categories" element={<ProtectedRoute><ProductCategories /></ProtectedRoute>} />
          <Route path="/trading-partners" element={<ProtectedRoute><TradingPartners /></ProtectedRoute>} />
          <Route path="/purchase" element={<ProtectedRoute><Purchase /></ProtectedRoute>} />
          <Route path="/sales" element={<ProtectedRoute><Sales /></ProtectedRoute>} />
          <Route path="/inventory" element={<ProtectedRoute><Inventory /></ProtectedRoute>} />
          <Route path="/purchase/batch/:batchId" element={<ProtectedRoute><BatchDetail /></ProtectedRoute>} />
          <Route path="/sales/batch/:batchId" element={<ProtectedRoute><SalesBatchDetail /></ProtectedRoute>} />
          <Route path="/add-stock" element={<ProtectedRoute><AddStock /></ProtectedRoute>} />
          <Route path="/manual-sale" element={<ProtectedRoute><ManualSale /></ProtectedRoute>} />
          <Route path="/purchase-return" element={<ProtectedRoute><PurchaseReturn /></ProtectedRoute>} />
          <Route path="/sales-return" element={<ProtectedRoute><SalesReturn /></ProtectedRoute>} />
          <Route path="/reports" element={<ProtectedRoute><Reports /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;