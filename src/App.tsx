import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/useAuth";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AdminRoute } from "@/components/AdminRoute";
import { MobilizationListener } from "@/components/MobilizationListener";
import { PrayerSupportListener } from "@/components/PrayerSupportListener";
import { PartnerNudgeListener } from "@/components/PartnerNudgeListener";
import { MobileTabBar } from "@/components/MobileTabBar";
import { ScrollToTop } from "@/components/ScrollToTop";
import { InstallAppBanner } from "@/components/InstallAppBanner";
import { Footer } from "@/components/Footer";
import { AuroraBackground } from "@/components/AuroraBackground";
import { RadioPlayer } from "@/components/RadioPlayer";
import { RadioProvider } from "@/lib/radio/use-radio";
import { useSlotDuration } from "@/lib/prayer-settings";

import Admin from "./pages/Admin.tsx";
import AdminMembros from "./pages/AdminMembros.tsx";
import AdminGeral from "./pages/AdminGeral.tsx";
import AdminDocumentos from "./pages/AdminDocumentos.tsx";
import AdminLembretes from "./pages/AdminLembretes.tsx";
import NotFound from "./pages/NotFound.tsx";
import Torre from "./pages/Torre.tsx";
import Dashboard from "./pages/Dashboard.tsx";
import Pedidos from "./pages/Pedidos.tsx";
import Login from "./pages/Login.tsx";
import Perfil from "./pages/Perfil.tsx";
import Comunidade from "./pages/Comunidade.tsx";
import Checkin from "./pages/Checkin.tsx";
import Biblia from "./pages/Biblia.tsx";
import Avisos from "./pages/Avisos.tsx";
import Conquistas from "./pages/Conquistas.tsx";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    },
  },
});

const SettingsBootstrap = () => {
  useSlotDuration();
  return null;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuroraBackground />
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <ScrollToTop />
        <AuthProvider>
          <RadioProvider>
            <SettingsBootstrap />
            <MobilizationListener />
            <PrayerSupportListener />
            <PartnerNudgeListener />
            <Routes>
              <Route path="/" element={<Navigate to="/torre" replace />} />
              <Route path="/login" element={<Login />} />
              <Route path="/torre" element={<Torre />} />
              <Route path="/pedidos" element={<Pedidos />} />
              <Route path="/comunidade" element={<Comunidade />} />
              <Route path="/biblia" element={<Biblia />} />
              <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/checkin" element={<ProtectedRoute><Checkin /></ProtectedRoute>} />
              <Route path="/conquistas" element={<ProtectedRoute><Conquistas /></ProtectedRoute>} />
              <Route path="/avisos" element={<ProtectedRoute><Avisos /></ProtectedRoute>} />
              <Route path="/perfil" element={<ProtectedRoute><Perfil /></ProtectedRoute>} />
              <Route path="/admin" element={<AdminRoute><Admin /></AdminRoute>} />
              <Route path="/admin/membros" element={<AdminRoute><AdminMembros /></AdminRoute>} />
              <Route path="/admin/geral" element={<AdminRoute><AdminGeral /></AdminRoute>} />
              <Route path="/admin/documentos" element={<AdminRoute><AdminDocumentos /></AdminRoute>} />
              <Route path="/admin/lembretes" element={<AdminRoute><AdminLembretes /></AdminRoute>} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            <Footer />
            <MobileTabBar />
            <InstallAppBanner />
            <RadioPlayer />
          </RadioProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
