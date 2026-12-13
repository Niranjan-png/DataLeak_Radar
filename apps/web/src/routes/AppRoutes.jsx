import { Suspense, lazy } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { RadarMark } from '../components/brand/RadarMark.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { AppLayout } from '../layouts/AppLayout.jsx';
import { LoginPage } from '../pages/auth/LoginPage.jsx';
import { RegisterPage } from '../pages/auth/RegisterPage.jsx';

// Console pages are split per route; the landing page carries WebGL and is split on its own.
const named = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })));
const LandingPage = lazy(() => import('../pages/LandingPage.jsx'));
const OverviewPage = named(() => import('../pages/OverviewPage.jsx'), 'OverviewPage');
const DataSourcesPage = named(() => import('../pages/DataSourcesPage.jsx'), 'DataSourcesPage');
const ScanCenterPage = named(() => import('../pages/ScanCenterPage.jsx'), 'ScanCenterPage');
const FindingsPage = named(() => import('../pages/FindingsPage.jsx'), 'FindingsPage');
const FindingDetailPage = named(() => import('../pages/FindingDetailPage.jsx'), 'FindingDetailPage');
const IncidentCenterPage = named(
  () => import('../pages/IncidentCenterPage.jsx'),
  'IncidentCenterPage',
);
const IncidentDetailPage = named(
  () => import('../pages/IncidentDetailPage.jsx'),
  'IncidentDetailPage',
);
const AnalyticsPage = named(() => import('../pages/AnalyticsPage.jsx'), 'AnalyticsPage');
const AuditLogsPage = named(() => import('../pages/AuditLogsPage.jsx'), 'AuditLogsPage');
const TeamPage = named(() => import('../pages/TeamPage.jsx'), 'TeamPage');
const SettingsPage = named(() => import('../pages/SettingsPage.jsx'), 'SettingsPage');

export function FullScreenLoader({ label = 'Verifying security session' }) {
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas"
      role="status"
    >
      <span className="relative flex h-12 w-12 items-center justify-center text-accent-primary">
        <span className="absolute inset-0 animate-ping-soft rounded-full border border-accent-primary/50" />
        <RadarMark className="h-8 w-8" />
      </span>
      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">
        {label}…
      </span>
    </div>
  );
}

function ProtectedRoute() {
  const { status, isAuthenticated } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <FullScreenLoader />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

function PublicOnlyRoute() {
  const { status, isAuthenticated } = useAuth();

  if (status === 'loading') {
    return <FullScreenLoader />;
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

      <Route
        path="/"
        element={
          <Suspense fallback={<FullScreenLoader label="Loading" />}>
            <LandingPage />
          </Suspense>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
