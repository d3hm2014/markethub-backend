// src/App.jsx
import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from './store';

// Pages
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardLayout from './pages/dashboard/DashboardLayout';
import DashboardOverview from './pages/dashboard/Overview';
import DashboardProducts from './pages/dashboard/Products';
import DashboardOrders from './pages/dashboard/Orders';
import DashboardCustomers from './pages/dashboard/Customers';
import DashboardCoupons from './pages/dashboard/Coupons';
import DashboardSettings from './pages/dashboard/Settings';
import StorefrontPage from './pages/storefront/StorefrontPage';
import CheckoutPage from './pages/storefront/CheckoutPage';
import OrderSuccessPage from './pages/storefront/OrderSuccessPage';
import TrackOrderPage from './pages/TrackOrderPage';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30000 } }
});

// Route guard
const PrivateRoute = ({ children }) => {
  const { isAuthenticated } = useAuthStore();
  return isAuthenticated() ? children : <Navigate to="/login" replace />;
};

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Toaster
          position="bottom-center"
          toastOptions={{
            style: { background: '#1c1c28', color: '#e8e8f0', border: '1px solid #2a2a3d', fontFamily: 'Tajawal, sans-serif', direction: 'rtl' },
            success: { iconTheme: { primary: '#43e97b', secondary: '#1c1c28' } },
            error: { iconTheme: { primary: '#ff6584', secondary: '#1c1c28' } },
          }}
        />
        <Routes>
          {/* Public */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/track" element={<TrackOrderPage />} />

          {/* Store */}
          <Route path="/store/:slug" element={<StorefrontPage />} />
          <Route path="/store/:slug/checkout" element={<CheckoutPage />} />
          <Route path="/store/:slug/order-success" element={<OrderSuccessPage />} />

          {/* Dashboard (protected) */}
          <Route path="/dashboard" element={<PrivateRoute><DashboardLayout /></PrivateRoute>}>
            <Route index element={<DashboardOverview />} />
            <Route path="products" element={<DashboardProducts />} />
            <Route path="orders" element={<DashboardOrders />} />
            <Route path="customers" element={<DashboardCustomers />} />
            <Route path="coupons" element={<DashboardCoupons />} />
            <Route path="settings" element={<DashboardSettings />} />
          </Route>

          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
