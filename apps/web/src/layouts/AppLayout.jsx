import { Building2, KeyRound } from 'lucide-react';
import { Suspense, useState } from 'react';
import { Outlet } from 'react-router-dom';
import {
  AcceptInvitationModal,
  CreateOrganizationModal,
} from '../components/organizations/OrganizationModals.jsx';
import { AlertBanner, Button } from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Sidebar } from './Sidebar.jsx';
import { TopNavbar } from './TopNavbar.jsx';

function PageLoader() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading page">
      <div className="h-3 w-40 animate-pulse bg-elevated" />
      <div className="h-9 w-72 animate-pulse bg-elevated" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-md bg-surface" />
        ))}
      </div>
    </div>
  );
}

export function AppLayout() {
  const { activeOrganization } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const [acceptInviteOpen, setAcceptInviteOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-canvas text-ink-primary">
      <a
        href="#console-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-sm focus:bg-accent-primary focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-ink"
      >
        Skip to content
      </a>
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopNavbar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenCreateOrg={() => setCreateOrgOpen(true)}
          onOpenAcceptInvite={() => setAcceptInviteOpen(true)}
        />

        <main id="console-main" className="flex-1 px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
          <div className="mx-auto max-w-[1440px]">
            {!activeOrganization ? (
              <AlertBanner
                variant="warning"
                title="No active organization workspace selected"
                className="mb-6"
                action={
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => setCreateOrgOpen(true)}>
                      <Building2 className="h-3.5 w-3.5" />
                      Create Organization
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setAcceptInviteOpen(true)}>
                      <KeyRound className="h-3.5 w-3.5" />
                      Accept Invite
                    </Button>
                  </div>
                }
              >
                Create a new organization or accept a pending team invitation token to enable
                tenant-scoped security modules.
              </AlertBanner>
            ) : null}

            <Suspense fallback={<PageLoader />}>
              <Outlet
                context={{
                  openCreateOrganization: () => setCreateOrgOpen(true),
                  openAcceptInvitation: () => setAcceptInviteOpen(true),
                }}
              />
            </Suspense>
          </div>
        </main>
      </div>

      <CreateOrganizationModal open={createOrgOpen} onClose={() => setCreateOrgOpen(false)} />
      <AcceptInvitationModal open={acceptInviteOpen} onClose={() => setAcceptInviteOpen(false)} />
    </div>
  );
}
