import { hasPermission } from '@dataleak/shared';
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { configureApiAuth, hasCsrfSessionCookie } from '../services/api.js';
import {
  fetchCurrentUser,
  loginAccount,
  logoutAccount,
  refreshAuthSession,
  registerAccount,
  switchActiveOrganization,
} from '../services/auth.service.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('loading');
  const [accessToken, setAccessToken] = useState(null);
  const [user, setUser] = useState(null);
  const [organizations, setOrganizations] = useState([]);
  const [activeOrganizationId, setActiveOrganizationId] = useState(null);

  const tokenRef = useRef(accessToken);
  const activeOrgIdRef = useRef(activeOrganizationId);
  tokenRef.current = accessToken;
  activeOrgIdRef.current = activeOrganizationId;

  const applySessionBundle = useCallback((bundle) => {
    tokenRef.current = bundle.accessToken;
    activeOrgIdRef.current = bundle.activeOrganizationId ?? null;
    setAccessToken(bundle.accessToken);
    setUser(bundle.user);
    setOrganizations(bundle.organizations ?? []);
    setActiveOrganizationId(bundle.activeOrganizationId ?? null);
    setStatus('authenticated');
  }, []);

  const clearSessionState = useCallback(() => {
    tokenRef.current = null;
    activeOrgIdRef.current = null;
    setAccessToken(null);
    setUser(null);
    setOrganizations([]);
    setActiveOrganizationId(null);
    setStatus('unauthenticated');
    queryClient.clear();
  }, [queryClient]);

  const tryRefreshSession = useCallback(async () => {
    try {
      const bundle = await refreshAuthSession();
      applySessionBundle(bundle);
      return bundle.accessToken;
    } catch {
      clearSessionState();
      return null;
    }
  }, [applySessionBundle, clearSessionState]);

  useEffect(() => {
    configureApiAuth({
      getToken: () => tokenRef.current,
      getOrgId: () => activeOrgIdRef.current,
      onRefresh: tryRefreshSession,
    });
  }, [tryRefreshSession]);

  useEffect(() => {
    let active = true;

    async function bootstrapSession() {
      if (!hasCsrfSessionCookie()) {
        if (active) {
          setStatus('unauthenticated');
        }
        return;
      }

      try {
        const bundle = await refreshAuthSession();
        if (active) {
          applySessionBundle(bundle);
        }
      } catch {
        if (active) {
          clearSessionState();
        }
      }
    }

    void bootstrapSession();

    return () => {
      active = false;
    };
  }, [applySessionBundle, clearSessionState]);

  const login = useCallback(
    async (credentials) => {
      const bundle = await loginAccount(credentials);
      queryClient.clear();
      applySessionBundle(bundle);
      return bundle;
    },
    [applySessionBundle, queryClient],
  );

  const register = useCallback(
    async (payload) => {
      const bundle = await registerAccount(payload);
      queryClient.clear();
      applySessionBundle(bundle);
      return bundle;
    },
    [applySessionBundle, queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await logoutAccount();
    } catch {
      // Clear client state even if session already expired server-side
    } finally {
      clearSessionState();
    }
  }, [clearSessionState]);

  const switchOrganization = useCallback(
    async (organizationId) => {
      const bundle = await switchActiveOrganization(organizationId);
      queryClient.clear();
      applySessionBundle(bundle);
      return bundle;
    },
    [applySessionBundle, queryClient],
  );

  const reloadProfile = useCallback(async () => {
    const profile = await fetchCurrentUser();
    setUser(profile.user);
    setOrganizations(profile.organizations ?? []);
    setActiveOrganizationId(profile.activeOrganizationId ?? null);
    activeOrgIdRef.current = profile.activeOrganizationId ?? null;
    return profile;
  }, []);

  const activeOrganization = useMemo(() => {
    if (!activeOrganizationId) {
      return null;
    }
    return organizations.find((org) => org.organizationId === activeOrganizationId) ?? null;
  }, [organizations, activeOrganizationId]);

  const activeRole = activeOrganization?.role ?? null;

  const can = useCallback(
    (permission) => (activeRole ? hasPermission(activeRole, permission) : false),
    [activeRole],
  );

  const value = useMemo(
    () => ({
      status,
      isAuthenticated: status === 'authenticated',
      user,
      accessToken,
      organizations,
      activeOrganizationId,
      activeOrganization,
      activeRole,
      can,
      login,
      register,
      logout,
      switchOrganization,
      reloadProfile,
    }),
    [
      status,
      user,
      accessToken,
      organizations,
      activeOrganizationId,
      activeOrganization,
      activeRole,
      can,
      login,
      register,
      logout,
      switchOrganization,
      reloadProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
