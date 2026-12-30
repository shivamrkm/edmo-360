import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider } from "@/components/ui/Toast";
import { Layout } from "@/components/layout/Layout";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { LoginPage } from "@/pages/LoginPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { BriefPage } from "@/pages/BriefPage";
import { RecommendationsPage } from "@/pages/RecommendationsPage";
import { DraftsPage } from "@/pages/DraftsPage";
import { LaunchPage } from "@/pages/LaunchPage";
import { AuditPage } from "@/pages/AuditPage";
import { useAuthStore } from "@/store/authStore";
import { useLocation as useLocationState } from "react-router-dom";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
});

function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { user } = useAuthStore();
  if (!user) return <Navigate to="/login" replace />;
  return (
    <Layout>
      {children}
      <ChatPanel />
    </Layout>
  );
}

function BriefPageWithPrefill() {
  const location = useLocationState();
  const prefill = (location.state as any)?.prefill;
  return <BriefPage prefill={prefill} />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/"
              element={<ProtectedLayout><DashboardPage /></ProtectedLayout>}
            />
            <Route
              path="/campaigns/new"
              element={<ProtectedLayout><BriefPageWithPrefill /></ProtectedLayout>}
            />
            <Route
              path="/campaigns/:id/recommendations"
              element={<ProtectedLayout><RecommendationsPage /></ProtectedLayout>}
            />
            <Route
              path="/campaigns/:id/drafts"
              element={<ProtectedLayout><DraftsPage /></ProtectedLayout>}
            />
            <Route
              path="/campaigns/:id/launch"
              element={<ProtectedLayout><LaunchPage /></ProtectedLayout>}
            />
            <Route
              path="/audit"
              element={<ProtectedLayout><AuditPage /></ProtectedLayout>}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}
