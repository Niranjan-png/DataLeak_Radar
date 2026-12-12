import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../context/AuthContext.jsx';
import {
  getAnalyticsCategories,
  getAnalyticsOverview,
  getAnalyticsSeverity,
  getAnalyticsTrends,
  listAuditLogs,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/analytics.service.js';

export function useAnalyticsOverview(organizationId, enabled = true) {
  return useQuery({
    queryKey: ['analytics-overview', organizationId],
    queryFn: () => getAnalyticsOverview(),
    enabled: Boolean(organizationId) && enabled,
  });
}

export function useAnalyticsTrends(organizationId, days = 14, enabled = true) {
  return useQuery({
    queryKey: ['analytics-trends', organizationId, days],
    queryFn: () => getAnalyticsTrends(days),
    enabled: Boolean(organizationId) && enabled,
  });
}

export function useAnalyticsCategories(organizationId, enabled = true) {
  return useQuery({
    queryKey: ['analytics-categories', organizationId],
    queryFn: () => getAnalyticsCategories(),
    enabled: Boolean(organizationId) && enabled,
  });
}

export function useAnalyticsSeverity(organizationId, enabled = true) {
  return useQuery({
    queryKey: ['analytics-severity', organizationId],
    queryFn: () => getAnalyticsSeverity(),
    enabled: Boolean(organizationId) && enabled,
  });
}

export function useAuditLogs(organizationId, params = {}, enabled = true) {
  return useQuery({
    queryKey: ['audit-logs', organizationId, params],
    queryFn: () => listAuditLogs(params),
    enabled: Boolean(organizationId) && enabled,
  });
}

export function useNotifications(organizationId, params = {}, enabled = true) {
  return useQuery({
    queryKey: ['notifications', organizationId, params],
    queryFn: () => listNotifications(params),
    enabled: Boolean(organizationId) && enabled,
  });
}

export function useMarkNotificationRead(organizationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => markNotificationRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications', organizationId] });
    },
  });
}

export function useMarkAllNotificationsRead(organizationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => markAllNotificationsRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications', organizationId] });
    },
  });
}

export function useNotificationRealtime(organizationId, enabled = true) {
  const { accessToken, isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled || !isAuthenticated || !accessToken || !organizationId) {
      return undefined;
    }

    const socket = io({
      auth: { token: accessToken },
      withCredentials: true,
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });

    const onCreated = () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications', organizationId] });
      void queryClient.invalidateQueries({ queryKey: ['analytics-overview', organizationId] });
    };

    socket.on('connect', () => {
      socket.emit('subscribe:organization', { organizationId });
    });

    socket.on('notification:created', onCreated);

    return () => {
      socket.disconnect();
    };
  }, [enabled, accessToken, isAuthenticated, organizationId, queryClient]);
}
