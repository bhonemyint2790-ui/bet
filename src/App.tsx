import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { BetslipProvider } from "./context/BetslipContext";
import { AuthProvider } from "./context/AuthContext";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Layout from "@/components/site/Layout";
import ProtectedRoute from "@/components/ProtectedRoute";
import Home from "./pages/Home";
import Live from "./pages/Live";
import Sports from "./pages/Sports";
import Casino from "./pages/Casino";
import LiveCasino from "./pages/LiveCasino";
import BetHistory from "./pages/BetHistory";
import AdminPanel from "./pages/AdminPanel";
import ResetPassword from "./pages/ResetPassword";
import NotFound from "./pages/NotFound.tsx";
import ErrorBoundary from "@/components/ErrorBoundary";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 10_000,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <SpeedInsights />
      <ErrorBoundary fallback={<div className="p-8 text-center text-red-500">Something went wrong. Please refresh.</div>}>
        {/* FIX: BrowserRouter wraps AuthProvider so useNavigate/useLocation work inside it */}
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <AuthProvider>
            <BetslipProvider>
              <Routes>
                {/* Public auth pages */}
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />

                {/* Main app layout */}
                <Route element={<Layout />}>
                  <Route path="/" element={<Home />} />
                  <Route path="/live" element={<Live />} />
                  <Route path="/sports" element={<Sports />} />
                  <Route path="/league/:id" element={<Sports />} />
                  <Route path="/casino" element={<Casino />} />
                  <Route path="/live-casino" element={<LiveCasino />} />

                  {/* Protected: requires login */}
                  <Route element={<ProtectedRoute />}>
                    <Route path="/bet-history" element={<BetHistory />} />
                    <Route path="/admin" element={<AdminPanel />} />
                  </Route>

                  <Route path="/index" element={<Navigate to="/" replace />} />
                </Route>

                <Route path="*" element={<NotFound />} />
              </Routes>
            </BetslipProvider>
          </AuthProvider>
        </BrowserRouter>
      </ErrorBoundary>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
