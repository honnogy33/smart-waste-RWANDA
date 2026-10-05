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
import AnalyticsOverview from "@/pages/AnalyticsOverview";
import MeasurementCapturePage from "@/pages/MeasurementCapture";
import Ussd from "./pages/Ussd";
import About from "./pages/About";
import Contact from "./pages/Contact";
import NotFound from "./pages/NotFound.tsx";
import { AuthBootstrap, RequireAdmin, RequireAuth, RequireCitizen } from "./components/AuthGate";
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
            <Route path="/about" element={<ErrorBoundary><About /></ErrorBoundary>} />
            <Route path="/contact" element={<ErrorBoundary><Contact /></ErrorBoundary>} />
            <Route path="/login" element={<ErrorBoundary><Login /></ErrorBoundary>} />
            <Route path="/ussd" element={<ErrorBoundary><Ussd /></ErrorBoundary>} />
            <Route path="/report" element={<ErrorBoundary><RequireCitizen><Report /></RequireCitizen></ErrorBoundary>} />
            <Route path="/schedule" element={<ErrorBoundary><RequireCitizen><Schedule /></RequireCitizen></ErrorBoundary>} />
            <Route path="/dashboard" element={<ErrorBoundary><RequireCitizen><Dashboard /></RequireCitizen></ErrorBoundary>} />
            <Route path="/admin" element={<ErrorBoundary><RequireAdmin><Admin /></RequireAdmin></ErrorBoundary>} />
            <Route path="/admin/voice-reports" element={<ErrorBoundary><RequireAdmin><AdminVoiceReports /></RequireAdmin></ErrorBoundary>} />
            <Route path="/admin/waste-measurements/new" element={<ErrorBoundary><RequireAdmin><MeasurementCapturePage /></RequireAdmin></ErrorBoundary>} />
            <Route path="/company" element={<ErrorBoundary><RequireAuth><Company /></RequireAuth></ErrorBoundary>} />
            <Route path="/analytics" element={<ErrorBoundary><RequireAdmin><AnalyticsOverview /></RequireAdmin></ErrorBoundary>} />
            <Route path="/rewards" element={<ErrorBoundary><RequireCitizen><Rewards /></RequireCitizen></ErrorBoundary>} />
            <Route path="/community" element={<ErrorBoundary><RequireCitizen><Community /></RequireCitizen></ErrorBoundary>} />
            <Route path="*" element={<ErrorBoundary><NotFound /></ErrorBoundary>} />
          </Routes>
        </ErrorBoundary>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
