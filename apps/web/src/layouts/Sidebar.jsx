import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { RadarMark } from '../components/brand/RadarMark.jsx';
import { useSystemHealth } from '../hooks/useSystemHealth.js';
import { cn } from '../utils/cn.js';
import { NAV_GROUPS } from '../utils/navigation.js';

function SidebarNavContent({ collapsed, onNavigate }) {
  const { data: health, isError } = useSystemHealth();
  const isHealthy = health?.status === 'healthy';

  return (
    <div className="flex h-full flex-col">
      <Link
        to="/"
        aria-label="DataLeak Radar home"
        className={cn(
          'flex h-16 items-center border-b border-border-subtle px-3.5',
          collapsed ? 'justify-center' : 'gap-3',
        )}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-accent-primary text-accent-ink">
          <RadarMark className="h-5 w-5" />
        </span>
        {!collapsed ? (
          <span className="min-w-0">
            <span className="block truncate font-display text-[15px] font-extrabold tracking-[-0.03em] text-ink-primary">
              DataLeak Radar
            </span>
            <span className="mt-0.5 block truncate font-mono text-[9.5px] uppercase tracking-[0.16em] text-ink-muted">
              Exposure console
            </span>
          </span>
        ) : null}
      </Link>

      <nav aria-label="Primary navigation" className="flex-1 space-y-6 overflow-y-auto px-2.5 py-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!collapsed ? (
              <p className="mb-2 px-2.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.16em] text-ink-muted">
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
                          'relative flex items-center rounded-sm px-2.5 py-2 text-[13px] font-medium transition-colors duration-150',
                          collapsed ? 'justify-center' : 'gap-3',
                          isActive
                            ? 'bg-elevated text-ink-primary before:absolute before:inset-y-1.5 before:left-0 before:w-[2px] before:bg-accent-primary'
                            : 'text-ink-secondary hover:bg-surface hover:text-ink-primary',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon
                            className={cn(
                              'h-4 w-4 shrink-0',
                              isActive ? 'text-accent-primary' : 'text-ink-muted',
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
          <div className="rounded-sm border border-border-subtle bg-canvas px-3 py-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                Platform API
              </span>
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
          'sticky top-0 hidden h-screen shrink-0 border-r border-border-subtle bg-sidebar transition-[width] duration-200 lg:flex lg:flex-col',
          collapsed ? 'w-16' : 'w-64',
        )}
      >
        <SidebarNavContent collapsed={collapsed} />
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute -right-3 top-[52px] z-10 flex h-6 w-6 items-center justify-center rounded-full border border-border-strong bg-surface text-ink-secondary transition-colors hover:border-accent-primary hover:text-accent-primary"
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
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            className="relative z-10 flex w-72 max-w-[85vw] animate-[rise-in_0.25s_ease-out] flex-col border-r border-border-subtle bg-sidebar"
            aria-label="Navigation menu"
          >
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="absolute right-3 top-5 z-10 rounded-sm p-1 text-ink-secondary hover:bg-elevated hover:text-ink-primary"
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
