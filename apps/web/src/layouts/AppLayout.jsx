import { Building2, KeyRound } from 'lucide-react';
import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import {
  AcceptInvitationModal,
  CreateOrganizationModal,
} from '../components/organizations/OrganizationModals.jsx';
import { AlertBanner, Button } from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Sidebar } from './Sidebar.jsx';
import { TopNavbar } from './TopNavbar.jsx';

export function AppLayout() {
  const { activeOrganization } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const [acceptInviteOpen, setAcceptInviteOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-canvas text-ink-primary">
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

        <main className="flex-1 px-4 py-6 lg:px-8">
          <div className="mx-auto max-w-7xl">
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
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setAcceptInviteOpen(true)}
                    >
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

            <Outlet
              context={{
                openCreateOrganization: () => setCreateOrgOpen(true),
                openAcceptInvitation: () => setAcceptInviteOpen(true),
              }}
            />
          </div>
        </main>
      </div>

      <CreateOrganizationModal open={createOrgOpen} onClose={() => setCreateOrgOpen(false)} />
      <AcceptInvitationModal open={acceptInviteOpen} onClose={() => setAcceptInviteOpen(false)} />
    </div>
  );
}
