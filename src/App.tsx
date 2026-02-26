import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { CartProvider } from "@/hooks/useCart";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import CustomerMenu from "./pages/CustomerMenu";
import Cart from "./pages/Cart";
import MyOrders from "./pages/MyOrders";
import ChefDashboard from "./pages/ChefDashboard";
import CashierDashboard from "./pages/CashierDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import OrderStatus from "./pages/OrderStatus";
import Profile from "./pages/Profile";
import NotFound from "./pages/NotFound";
import Analytics from "./pages/Analytics";

import Navbar from "@/components/Navbar";
import RoleProtectedRoute from "./components/RoleProtectedRoute";
import { DotGrid } from "@/components/DotGrid";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
            <CartProvider>
            <DotGrid />
            <div className="relative z-10 pb-24 md:pb-0">
              <Navbar />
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

              <Route
                path="/analytics"
                element={
                  <RoleProtectedRoute allowedRoles={["admin","chef","cashier"]}>
                    <Analytics />
                  </RoleProtectedRoute>
                }
              />

              <Route path="/order-status" element={<OrderStatus />} />
              <Route path="/cahsier" element={<Navigate to="/cashier" replace />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </div>
          </CartProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
