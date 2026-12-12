import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '../utils/cn.js';

const ToastContext = createContext(null);

const TONE_MAP = {
  success: {
    border: 'border-severity-low/40',
    icon: CheckCircle2,
    iconClass: 'text-severity-low',
  },
  error: {
    border: 'border-severity-critical/40',
    icon: AlertCircle,
    iconClass: 'text-severity-critical',
  },
  info: {
    border: 'border-accent-primary/40',
    icon: Info,
    iconClass: 'text-accent-primary',
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    ({ title, description, variant = 'info', durationMs = 4500 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      if (durationMs > 0) {
        setTimeout(() => {
          dismissToast(id);
        }, durationMs);
      }
      return id;
    },
    [dismissToast],
  );

  const value = useMemo(() => ({ pushToast, dismissToast }), [pushToast, dismissToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        {toasts.map((toast) => {
          const style = TONE_MAP[toast.variant] ?? TONE_MAP.info;
          const Icon = style.icon;
          return (
            <div
              key={toast.id}
              className={cn(
                'pointer-events-auto flex items-start justify-between gap-3 rounded-md border bg-elevated px-3.5 py-3 shadow-lg shadow-black/40',
                style.border,
              )}
            >
              <div className="flex items-start gap-2.5">
                <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', style.iconClass)} />
                <div>
                  <p className="text-xs font-medium text-ink-primary">{toast.title}</p>
                  {toast.description ? (
                    <p className="mt-0.5 text-xs text-ink-secondary">{toast.description}</p>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="rounded p-0.5 text-ink-secondary hover:bg-surface hover:text-ink-primary"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
