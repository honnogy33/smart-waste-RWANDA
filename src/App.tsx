import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Report from "./pages/Report";
import Schedule from "./pages/Schedule";
import Dashboard from "./pages/Dashboard";
import Admin from "@/pages/Admin";
import AdminVoiceReports from "@/pages/AdminVoiceReports";
import Rewards from "@/pages/RewardsEnhanced";
import Community from "@/pages/Community";
import Company from "@/pages/Company";
import Ussd from "./pages/Ussd";
import NotFound from "./pages/NotFound.tsx";
import { AuthBootstrap, RequireAuth } from "./components/AuthGate";
import { ThemeBootstrap } from "./components/ThemeProvider";
import { ErrorBoundary } from "./components/ErrorBoundary";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <ThemeBootstrap />
      <Toaster />
      <Sonner position="top-right" richColors />
      <BrowserRouter>
        <AuthBootstrap />
        <ErrorBoundary>
          <Routes>
            <Route path="/" element={<ErrorBoundary><Home /></ErrorBoundary>} />
            <Route path="/login" element={<ErrorBoundary><Login /></ErrorBoundary>} />
            <Route path="/ussd" element={<ErrorBoundary><Ussd /></ErrorBoundary>} />
            <Route path="/report" element={<ErrorBoundary><RequireAuth><Report /></RequireAuth></ErrorBoundary>} />
            <Route path="/schedule" element={<ErrorBoundary><RequireAuth><Schedule /></RequireAuth></ErrorBoundary>} />
            <Route path="/dashboard" element={<ErrorBoundary><RequireAuth><Dashboard /></RequireAuth></ErrorBoundary>} />
            <Route path="/admin" element={<ErrorBoundary><RequireAuth><Admin /></RequireAuth></ErrorBoundary>} />
            <Route path="/admin/voice-reports" element={<ErrorBoundary><RequireAuth><AdminVoiceReports /></RequireAuth></ErrorBoundary>} />
            <Route path="/company" element={<ErrorBoundary><RequireAuth><Company /></RequireAuth></ErrorBoundary>} />
            <Route path="/rewards" element={<ErrorBoundary><RequireAuth><Rewards /></RequireAuth></ErrorBoundary>} />
            <Route path="/community" element={<ErrorBoundary><RequireAuth><Community /></RequireAuth></ErrorBoundary>} />
            <Route path="*" element={<ErrorBoundary><NotFound /></ErrorBoundary>} />
          </Routes>
        </ErrorBoundary>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
