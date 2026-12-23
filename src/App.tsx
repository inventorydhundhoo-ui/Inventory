import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import Login from "./pages/Login";
const Dashboard = lazy(() => import("./pages/Dashboard"));
const ProductCategories = lazy(() => import("./pages/ProductCategories"));
const TradingPartners = lazy(() => import("./pages/TradingPartners"));
const Purchase = lazy(() => import("./pages/Purchase"));
const Sales = lazy(() => import("./pages/Sales"));
const Inventory = lazy(() => import("./pages/Inventory"));
const SalesBatchDetail = lazy(() => import("./pages/SalesBatchDetail"));
const BatchDetail = lazy(() => import("./pages/BatchDetail"));
const AddStock = lazy(() => import("./pages/AddStock"));
const ManualSale = lazy(() => import("./pages/ManualSale"));
const PurchaseReturn = lazy(() => import("./pages/PurchaseReturn"));
const SalesReturn = lazy(() => import("./pages/SalesReturn"));
const Reports = lazy(() => import("./pages/Reports"));
const Settings = lazy(() => import("./pages/Settings"));
const Adjustments = lazy(() => import("./pages/Adjustments"));
const NewAdjustment = lazy(() => import("./pages/NewAdjustment"));
const AdjustmentDetail = lazy(() => import("./pages/AdjustmentDetail"));
const DeviceDetails = lazy(() => import("./pages/DeviceDetails"));
const PartnerBatches = lazy(() => import("./pages/PartnerBatches"));
const PartnerBatchDetail = lazy(() => import("./pages/PartnerBatchDetail"));
const PlatformOrganizations = lazy(() => import("./pages/PlatformOrganizations"));
const PartnerChangePassword = lazy(() => import("./pages/PartnerChangePassword"));

// Preserves any query string (e.g. "/purchase-return?batchId=…") while sending old
// bookmarked/shared URLs to their new canonical route, without duplicating history entries.
function LegacyRedirect({ to }: { to: string }) {
  const location = useLocation();
  return <Navigate to={{ pathname: to, search: location.search }} replace />;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter
        future={{
          v7_startTransition: true,
          v7_relativeSplatPath: true,
        }}
      >
        <Suspense fallback={<div className="p-8 text-center" role="status">Loading page…</div>}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/platform/organizations" element={<ProtectedRoute role="PLATFORM_ADMIN"><PlatformOrganizations /></ProtectedRoute>} />
            <Route path="/partner" element={<ProtectedRoute role="TRADING_PARTNER"><PartnerBatches /></ProtectedRoute>} />
            <Route path="/partner/change-password" element={<ProtectedRoute role="TRADING_PARTNER"><PartnerChangePassword /></ProtectedRoute>} />
            <Route path="/partner/batches/:batchType/:batchId" element={<ProtectedRoute role="TRADING_PARTNER"><PartnerBatchDetail /></ProtectedRoute>} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/product-categories" element={<ProtectedRoute><ProductCategories /></ProtectedRoute>} />
            <Route path="/trading-partners" element={<ProtectedRoute><TradingPartners /></ProtectedRoute>} />
            <Route path="/purchase" element={<ProtectedRoute><Purchase /></ProtectedRoute>} />
            <Route path="/purchase/add-stock" element={<ProtectedRoute><AddStock /></ProtectedRoute>} />
            <Route path="/purchase/returns" element={<ProtectedRoute><PurchaseReturn /></ProtectedRoute>} />
            <Route path="/sales" element={<ProtectedRoute><Sales /></ProtectedRoute>} />
            <Route path="/sales/manual" element={<ProtectedRoute><ManualSale /></ProtectedRoute>} />
            <Route path="/sales/returns" element={<ProtectedRoute><SalesReturn /></ProtectedRoute>} />
            <Route path="/inventory" element={<ProtectedRoute><Inventory /></ProtectedRoute>} />
            <Route path="/inventory/categories/:categoryId" element={<ProtectedRoute><Inventory /></ProtectedRoute>} />
            <Route path="/inventory/categories/:categoryId/model" element={<ProtectedRoute><Inventory /></ProtectedRoute>} />
            <Route path="/devices/:deviceId" element={<ProtectedRoute><DeviceDetails /></ProtectedRoute>} />
            <Route path="/purchase/batch/:batchId" element={<ProtectedRoute><BatchDetail /></ProtectedRoute>} />
            <Route path="/sales/batch/:batchId" element={<ProtectedRoute><SalesBatchDetail /></ProtectedRoute>} />
            {/* Legacy standalone URLs — kept working for old bookmarks/links, redirect to canonical routes */}
            <Route path="/add-stock" element={<ProtectedRoute><LegacyRedirect to="/purchase/add-stock" /></ProtectedRoute>} />
            <Route path="/manual-sale" element={<ProtectedRoute><LegacyRedirect to="/sales/manual" /></ProtectedRoute>} />
            <Route path="/purchase-return" element={<ProtectedRoute><LegacyRedirect to="/purchase/returns" /></ProtectedRoute>} />
            <Route path="/sales-return" element={<ProtectedRoute><LegacyRedirect to="/sales/returns" /></ProtectedRoute>} />
            <Route path="/reports" element={<ProtectedRoute><Reports /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
            <Route path="/adjustments" element={<ProtectedRoute><Adjustments /></ProtectedRoute>} />
            <Route path="/adjustments/new" element={<ProtectedRoute><NewAdjustment /></ProtectedRoute>} />
            <Route path="/adjustments/:reference" element={<ProtectedRoute><AdjustmentDetail /></ProtectedRoute>} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
