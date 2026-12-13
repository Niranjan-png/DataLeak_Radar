import { PERMISSIONS } from '@dataleak/shared';
import {
  Bell,
  Building2,
  Check,
  CheckCheck,
  ChevronsUpDown,
  KeyRound,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  User,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationRealtime,
  useNotifications,
} from '../hooks/useAnalyticsAndNotifications.js';
import { useSystemHealth } from '../hooks/useSystemHealth.js';
import { cn } from '../utils/cn.js';
import { ALL_NAV_ITEMS } from '../utils/navigation.js';

function useClickOutside(ref, onOutside) {
  useEffect(() => {
    const handler = (event) => {
      if (ref.current && !ref.current.contains(event.target)) {
        onOutside();
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [ref, onOutside]);
}

export function TopNavbar({ onOpenMobileMenu, onOpenCreateOrg, onOpenAcceptInvite }) {
  const navigate = useNavigate();
  const {
    user,
    organizations,
    activeOrganization,
    activeOrganizationId,
    activeRole,
    can,
    switchOrganization,
    logout,
  } = useAuth();
  const { pushToast } = useToast();
  const { data: health } = useSystemHealth();
  const canReadNotifications = can(PERMISSIONS.NOTIFICATIONS_READ);

  useNotificationRealtime(activeOrganizationId, canReadNotifications);
  const notificationsQuery = useNotifications(
    activeOrganizationId,
    { limit: 15 },
    canReadNotifications,
  );
  const markReadMutation = useMarkNotificationRead(activeOrganizationId);
  const markAllReadMutation = useMarkAllNotificationsRead(activeOrganizationId);

  const notifications = notificationsQuery.data?.notifications ?? [];
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;

  const [orgMenuOpen, setOrgMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [switchingOrgId, setSwitchingOrgId] = useState(null);

  const orgRef = useRef(null);
  const notifRef = useRef(null);
  const userRef = useRef(null);
  const searchRef = useRef(null);

  useClickOutside(orgRef, () => setOrgMenuOpen(false));
  useClickOutside(notifRef, () => setNotifOpen(false));
  useClickOutside(userRef, () => setUserMenuOpen(false));
  useClickOutside(searchRef, () => setSearchOpen(false));

  const filteredNavItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return ALL_NAV_ITEMS;
    }
    return ALL_NAV_ITEMS.filter(
      (item) => item.label.toLowerCase().includes(q) || item.keywords.some((kw) => kw.includes(q)),
    );
  }, [searchQuery]);

  const handleSelectOrg = async (orgId) => {
    if (orgId === activeOrganization?.organizationId) {
      setOrgMenuOpen(false);
      return;
    }
    setSwitchingOrgId(orgId);
    try {
      const bundle = await switchOrganization(orgId);
      const nextOrg = bundle.organizations.find((o) => o.organizationId === orgId);
      pushToast({
        variant: 'success',
        title: 'Organization switched',
        description: nextOrg ? `Active tenant: ${nextOrg.organizationName}` : undefined,
      });
      setOrgMenuOpen(false);
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Unable to switch organization',
        description: err.message,
      });
    } finally {
      setSwitchingOrgId(null);
    }
  };

  const handleSignOut = async () => {
    setUserMenuOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border-subtle bg-canvas/85 px-4 backdrop-blur-md lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded-md border border-border-subtle bg-surface p-1.5 text-ink-secondary hover:bg-elevated hover:text-ink-primary lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        {/* Organization Switcher */}
        <div ref={orgRef} className="relative">
          <button
            type="button"
            onClick={() => setOrgMenuOpen((prev) => !prev)}
            className="flex h-9 items-center gap-2 rounded-md border border-border-subtle bg-surface px-2.5 text-left text-xs hover:bg-elevated"
            aria-expanded={orgMenuOpen}
            aria-label="Switch organization"
          >
            <Building2 className="h-3.5 w-3.5 shrink-0 text-accent-primary" />
            <span className="max-w-[140px] truncate font-medium text-ink-primary sm:max-w-[200px]">
              {activeOrganization ? activeOrganization.organizationName : 'No Organization'}
            </span>
            {activeRole ? <Badge value={activeRole} className="hidden sm:inline-flex" /> : null}
            <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-ink-secondary" />
          </button>

          {orgMenuOpen ? (
            <div className="absolute left-0 mt-1.5 w-72 rounded-md border border-border-strong bg-surface py-1.5 shadow-2xl shadow-black/60 animate-rise-in">
              <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Organizations ({organizations.length})
              </div>
              {organizations.length === 0 ? (
                <p className="px-3 py-2 text-xs text-ink-secondary">
                  You do not belong to an organization yet.
                </p>
              ) : (
                <ul className="max-h-56 overflow-y-auto py-1">
                  {organizations.map((org) => {
                    const isSelected = org.organizationId === activeOrganization?.organizationId;
                    return (
                      <li key={org.organizationId}>
                        <button
                          type="button"
                          disabled={switchingOrgId === org.organizationId}
                          onClick={() => handleSelectOrg(org.organizationId)}
                          className={cn(
                            'flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors',
                            isSelected
                              ? 'bg-elevated text-ink-primary'
                              : 'text-ink-secondary hover:bg-elevated/60 hover:text-ink-primary',
                          )}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-ink-primary">
                              {org.organizationName}
                            </p>
                            <p className="truncate font-mono text-[11px] text-ink-muted">
                              {org.organizationSlug}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <Badge value={org.role} />
                            {isSelected ? (
                              <Check className="h-3.5 w-3.5 text-accent-primary" />
                            ) : null}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="mt-1 border-t border-border-subtle pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setOrgMenuOpen(false);
                    onOpenCreateOrg();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-xs font-medium text-ink-primary hover:bg-elevated"
                >
                  <Plus className="h-3.5 w-3.5 text-accent-primary" />
                  Create Organization
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOrgMenuOpen(false);
                    onOpenAcceptInvite();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-xs font-medium text-ink-secondary hover:bg-elevated hover:text-ink-primary"
                >
                  <KeyRound className="h-3.5 w-3.5 text-accent-secondary" />
                  Accept Invitation Token
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Right-hand controls */}
      <div className="flex items-center gap-2">
        {/* Global Search */}
        <div ref={searchRef} className="relative hidden md:block">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Jump to module..."
              aria-label="Search modules"
              className="h-8 w-52 rounded-md border border-border-subtle bg-canvas pl-8 pr-3 text-xs text-ink-primary placeholder:text-ink-muted transition-[width,border-color] focus:w-64 focus:border-accent-primary focus:outline-none"
            />
          </div>

          {searchOpen ? (
            <div className="absolute right-0 mt-1.5 w-64 rounded-md border border-border-strong bg-surface py-1.5 shadow-2xl shadow-black/60 animate-rise-in">
              <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                Console Navigation
              </p>
              {filteredNavItems.length === 0 ? (
                <p className="px-3 py-2 text-xs text-ink-secondary">No matching modules</p>
              ) : (
                <ul className="max-h-64 overflow-y-auto">
                  {filteredNavItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li key={item.to}>
                        <button
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchQuery('');
                            navigate(item.to);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-ink-secondary hover:bg-elevated hover:text-ink-primary"
                        >
                          <Icon className="h-3.5 w-3.5 text-accent-primary" />
                          <span>{item.label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : null}
        </div>

        {/* Notification Center */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notification center"
            className="relative flex h-8 w-8 items-center justify-center rounded-md border border-border-subtle bg-surface text-ink-secondary hover:bg-elevated hover:text-ink-primary"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 ? (
              <span
                aria-label={`${unreadCount} unread notifications`}
                className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent-primary px-1 text-[10px] font-bold tabular-nums text-accent-ink"
              >
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            ) : null}
          </button>

          {notifOpen ? (
            <div className="absolute right-0 mt-1.5 w-96 rounded-md border border-border-strong bg-surface p-3.5 shadow-2xl shadow-black/60 animate-rise-in">
              <div className="flex items-center justify-between border-b border-border-subtle pb-2.5">
                <div className="flex items-center gap-2">
                  <p className="text-xs font-semibold text-ink-primary">Notification Center</p>
                  <Badge tone={unreadCount > 0 ? 'accent' : 'neutral'}>{unreadCount} Unread</Badge>
                </div>
                {unreadCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => void markAllReadMutation.mutateAsync()}
                    disabled={markAllReadMutation.isPending}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-accent-primary hover:underline"
                  >
                    <CheckCheck className="h-3 w-3" />
                    Mark all read
                  </button>
                ) : null}
              </div>

              {notifications.length === 0 ? (
                <div className="py-5 text-center">
                  <p className="text-xs font-medium text-ink-primary">No security alerts yet</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">
                    Real-time alerts for scans, critical findings, incident assignments, and
                    remediation appear here.
                  </p>
                </div>
              ) : (
                <ul className="max-h-72 divide-y divide-border-subtle overflow-y-auto">
                  {notifications.map((notif) => (
                    <li
                      key={notif.id}
                      className={cn(
                        'flex flex-col gap-1 py-2.5 text-xs',
                        notif.isRead ? 'opacity-70' : 'opacity-100',
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {!notif.isRead ? (
                              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent-primary" />
                            ) : null}
                            <p className="truncate font-medium text-ink-primary">{notif.title}</p>
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-ink-secondary">
                            {notif.message}
                          </p>
                        </div>
                        <Badge value={notif.severity} />
                      </div>
                      <div className="flex items-center justify-between pt-0.5 text-[10px] text-ink-muted">
                        <span>{new Date(notif.createdAt).toLocaleString()}</span>
                        <div className="flex items-center gap-2">
                          {notif.entityType === 'Incident' && notif.entityId ? (
                            <button
                              type="button"
                              onClick={() => {
                                setNotifOpen(false);
                                navigate(`/incidents/${notif.entityId}`);
                              }}
                              className="text-accent-primary hover:underline"
                            >
                              View Incident
                            </button>
                          ) : notif.entityType === 'Finding' && notif.entityId ? (
                            <button
                              type="button"
                              onClick={() => {
                                setNotifOpen(false);
                                navigate(`/findings/${notif.entityId}`);
                              }}
                              className="text-accent-primary hover:underline"
                            >
                              View Finding
                            </button>
                          ) : notif.entityType === 'ScanJob' ? (
                            <button
                              type="button"
                              onClick={() => {
                                setNotifOpen(false);
                                navigate('/scans');
                              }}
                              className="text-accent-primary hover:underline"
                            >
                              View Scan
                            </button>
                          ) : null}
                          {!notif.isRead ? (
                            <button
                              type="button"
                              onClick={() => void markReadMutation.mutateAsync(notif.id)}
                              className="font-medium text-ink-secondary hover:text-ink-primary"
                            >
                              Mark read
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {health ? (
                <div className="border-t border-border-subtle pt-2.5 text-[11px] text-ink-secondary">
                  MongoDB:{' '}
                  <span className="text-ink-primary">{health.dependencies?.mongodb?.status}</span>{' '}
                  &bull; Redis:{' '}
                  <span className="text-ink-primary">{health.dependencies?.redis?.status}</span>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* User Profile Menu */}
        <div ref={userRef} className="relative">
          <button
            type="button"
            onClick={() => setUserMenuOpen((prev) => !prev)}
            aria-label="User profile menu"
            className="flex h-8 items-center gap-2 rounded-md border border-border-subtle bg-surface px-2.5 text-xs text-ink-primary hover:bg-elevated"
          >
            <User className="h-3.5 w-3.5 text-accent-secondary" />
            <span className="hidden max-w-[120px] truncate font-medium sm:inline">
              {user?.name ?? 'Account'}
            </span>
          </button>

          {userMenuOpen ? (
            <div className="absolute right-0 mt-1.5 w-60 rounded-md border border-border-strong bg-surface py-1.5 shadow-2xl shadow-black/60 animate-rise-in">
              <div className="border-b border-border-subtle px-3 py-2">
                <p className="truncate text-xs font-semibold text-ink-primary">{user?.name}</p>
                <p className="truncate text-[11px] text-ink-secondary">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  navigate('/settings');
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-xs text-ink-secondary hover:bg-elevated hover:text-ink-primary"
              >
                <Settings className="h-3.5 w-3.5" />
                Workspace Settings
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="flex w-full items-center gap-2 px-3 py-2 text-xs text-severity-critical hover:bg-elevated"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
