import { Loader2, Shield } from 'lucide-react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { AppLayout } from '../layouts/AppLayout.jsx';
import { AnalyticsPage } from '../pages/AnalyticsPage.jsx';
import { AuditLogsPage } from '../pages/AuditLogsPage.jsx';
import { LoginPage } from '../pages/auth/LoginPage.jsx';
import { RegisterPage } from '../pages/auth/RegisterPage.jsx';
import { DataSourcesPage } from '../pages/DataSourcesPage.jsx';
import { FindingDetailPage } from '../pages/FindingDetailPage.jsx';
import { FindingsPage } from '../pages/FindingsPage.jsx';
import { IncidentCenterPage } from '../pages/IncidentCenterPage.jsx';
import { IncidentDetailPage } from '../pages/IncidentDetailPage.jsx';
import { OverviewPage } from '../pages/OverviewPage.jsx';
import { ScanCenterPage } from '../pages/ScanCenterPage.jsx';
import { SettingsPage } from '../pages/SettingsPage.jsx';
import { TeamPage } from '../pages/TeamPage.jsx';

function SessionLoaderScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas text-ink-secondary">
      <div className="flex items-center gap-2.5 text-sm font-medium text-ink-primary">
        <Shield className="h-5 w-5 text-accent-primary" />
        <span>DataLeak Radar</span>
      </div>
      <div className="mt-3 flex items-center gap-2 text-xs">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-primary" />
        <span>Verifying security session...</span>
      </div>
    </div>
  );
}

function ProtectedRoute() {
  const { status, isAuthenticated } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <SessionLoaderScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

function PublicOnlyRoute() {
  const { status, isAuthenticated } = useAuth();

  if (status === 'loading') {
    return <SessionLoaderScreen />;
  }

  if (isAuthenticated) {
    return <Navigate to="/overview" replace />;
  }

  return <Outlet />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/overview" element={<OverviewPage />} />
          <Route path="/sources" element={<DataSourcesPage />} />
          <Route path="/scans" element={<ScanCenterPage />} />
          <Route path="/findings" element={<FindingsPage />} />
          <Route path="/findings/:id" element={<FindingDetailPage />} />
          <Route path="/incidents" element={<IncidentCenterPage />} />
          <Route path="/incidents/:id" element={<IncidentDetailPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/audit-logs" element={<AuditLogsPage />} />
          <Route path="/team" element={<TeamPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>

      <Route path="/" element={<Navigate to="/overview" replace />} />
      <Route path="*" element={<Navigate to="/overview" replace />} />
    </Routes>
  );
}
