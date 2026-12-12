import { ChevronLeft, ChevronRight, Shield, X } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useSystemHealth } from '../hooks/useSystemHealth.js';
import { cn } from '../utils/cn.js';
import { NAV_GROUPS } from '../utils/navigation.js';

function SidebarNavContent({ collapsed, onNavigate }) {
  const { data: health, isError } = useSystemHealth();
  const isHealthy = health?.status === 'healthy';

  return (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          'flex h-14 items-center border-b border-border-subtle px-3.5',
          collapsed ? 'justify-center' : 'gap-2.5',
        )}
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border-subtle bg-surface text-accent-primary">
          <Shield className="h-4 w-4" aria-hidden="true" />
        </div>
        {!collapsed ? (
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink-primary">DataLeak Radar</p>
            <p className="truncate text-[11px] text-ink-muted">Exposure Console</p>
          </div>
        ) : null}
      </div>

      <nav aria-label="Primary navigation" className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!collapsed ? (
              <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                {group.label}
              </p>
            ) : null}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      onClick={onNavigate}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center rounded-md border px-2.5 py-2 text-xs font-medium transition-colors',
                          collapsed ? 'justify-center' : 'gap-2.5',
                          isActive
                            ? 'border-border-subtle bg-elevated text-ink-primary'
                            : 'border-transparent text-ink-secondary hover:bg-surface hover:text-ink-primary',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon
                            className={cn(
                              'h-4 w-4 shrink-0',
                              isActive ? 'text-accent-primary' : 'text-ink-secondary',
                            )}
                            aria-hidden="true"
                          />
                          {!collapsed ? <span className="truncate">{item.label}</span> : null}
                        </>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-border-subtle p-3">
        {!collapsed ? (
          <div className="rounded-md border border-border-subtle bg-surface px-3 py-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-ink-secondary">Platform API</span>
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 font-medium',
                  isError
                    ? 'text-severity-critical'
                    : isHealthy
                      ? 'text-severity-low'
                      : 'text-severity-high',
                )}
              >
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    isError
                      ? 'bg-severity-critical'
                      : isHealthy
                        ? 'bg-severity-low'
                        : 'bg-severity-high',
                  )}
                />
                {isError ? 'Offline' : health?.status === 'healthy' ? 'Healthy' : 'Degraded'}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex justify-center" title="Platform API status">
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                isError
                  ? 'bg-severity-critical'
                  : isHealthy
                    ? 'bg-severity-low'
                    : 'bg-severity-high',
              )}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'relative hidden shrink-0 border-r border-border-subtle bg-sidebar transition-[width] duration-150 lg:flex lg:flex-col',
          collapsed ? 'w-16' : 'w-60',
        )}
      >
        <SidebarNavContent collapsed={collapsed} />
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute -right-3 top-16 flex h-6 w-6 items-center justify-center rounded-full border border-border-subtle bg-surface text-ink-secondary hover:bg-elevated hover:text-ink-primary"
        >
          {collapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" />
          )}
        </button>
      </aside>

      {/* Mobile & Tablet Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={onCloseMobile} aria-hidden="true" />
          <aside className="relative z-10 flex w-64 flex-col border-r border-border-subtle bg-sidebar">
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="absolute right-3 top-3.5 rounded p-1 text-ink-secondary hover:bg-elevated hover:text-ink-primary"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarNavContent collapsed={false} onNavigate={onCloseMobile} />
          </aside>
        </div>
      ) : null}
    </>
  );
}
