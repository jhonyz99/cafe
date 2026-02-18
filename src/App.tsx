import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { CartProvider } from "@/hooks/useCart";
import { Suspense, lazy } from "react";
const Index = lazy(() => import("./pages/Index"));
const Auth = lazy(() => import("./pages/Auth"));
const CustomerMenu = lazy(() => import("./pages/CustomerMenu"));
const Cart = lazy(() => import("./pages/Cart"));
const MyOrders = lazy(() => import("./pages/MyOrders"));
const ChefDashboard = lazy(() => import("./pages/ChefDashboard"));
const CashierDashboard = lazy(() => import("./pages/CashierDashboard"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const OrderStatus = lazy(() => import("./pages/OrderStatus"));
const Profile = lazy(() => import("./pages/Profile"));
const NotFound = lazy(() => import("./pages/NotFound"));

import Navbar from "@/components/Navbar";
import RoleProtectedRoute from "./components/RoleProtectedRoute";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <CartProvider>
            <Navbar />
            <Suspense fallback={
              <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
              </div>
            }>
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/menu" element={<CustomerMenu />} />
                <Route path="/cart" element={<Cart />} />
                <Route path="/my-orders" element={<MyOrders />} />
                <Route path="/profile" element={<Profile />} />

                <Route
                  path="/chef"
                  element={
                    <RoleProtectedRoute allowedRoles={["chef"]}>
                      <ChefDashboard />
                    </RoleProtectedRoute>
                  }
                />
                <Route
                  path="/cashier"
                  element={
                    <RoleProtectedRoute allowedRoles={["cashier"]}>
                      <CashierDashboard />
                    </RoleProtectedRoute>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <RoleProtectedRoute allowedRoles={["admin"]}>
                      <AdminDashboard />
                    </RoleProtectedRoute>
                  }
                />

                <Route path="/order-status" element={<OrderStatus />} />
                <Route path="/cahsier" element={<Navigate to="/cashier" replace />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </CartProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
