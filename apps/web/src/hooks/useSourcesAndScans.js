import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../context/AuthContext.jsx';
import { cancelScan, listScans, retryScan, startScan } from '../services/scan.service.js';
import {
  connectGitHub,
  deleteDataSource,
  disconnectGitHub,
  getGitHubStatus,
  getSourceScanHistory,
  listDataSources,
  listGitHubRepositories,
  selectGitHubRepositories,
} from '../services/source.service.js';

export function useDataSources(organizationId, params = {}, enabled = true) {
  return useQuery({
    queryKey: ['sources', organizationId, params],
    queryFn: () => listDataSources(params),
    enabled: Boolean(organizationId) && enabled,
  });
}

export function useDeleteDataSource(organizationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sourceId) => deleteDataSource(sourceId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['sources', organizationId] });
    },
  });
}

export function useScans(organizationId, params = {}, enabled = true) {
  return useQuery({
    queryKey: ['scans', organizationId, params],
    queryFn: () => listScans(params),
    enabled: Boolean(organizationId) && enabled,
  });
}

export function useStartScan(organizationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sourceIds) => startScan(sourceIds),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['scans', organizationId] });
      void queryClient.invalidateQueries({ queryKey: ['sources', organizationId] });
    },
  });
}

export function useCancelScan(organizationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (scanId) => cancelScan(scanId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['scans', organizationId] });
      void queryClient.invalidateQueries({ queryKey: ['sources', organizationId] });
    },
  });
}

export function useRetryScan(organizationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (scanId) => retryScan(scanId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['scans', organizationId] });
      void queryClient.invalidateQueries({ queryKey: ['sources', organizationId] });
    },
  });
}

export function useScanRealtimeUpdates(organizationId) {
  const { accessToken, isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || !accessToken || !organizationId) {
      setConnected(false);
      return undefined;
    }

    const socket = io({
      auth: { token: accessToken },
      withCredentials: true,
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });

    const handleScanUpdate = () => {
      void queryClient.invalidateQueries({ queryKey: ['scans', organizationId] });
      void queryClient.invalidateQueries({ queryKey: ['sources', organizationId] });
      void queryClient.invalidateQueries({ queryKey: ['findings', organizationId] });
      void queryClient.invalidateQueries({ queryKey: ['findings-summary', organizationId] });
    };

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('subscribe:organization', { organizationId });
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('scan:queued', handleScanUpdate);
    socket.on('scan:progress', handleScanUpdate);
    socket.on('scan:completed', handleScanUpdate);
    socket.on('scan:failed', handleScanUpdate);
    socket.on('scan:cancelled', handleScanUpdate);

    return () => {
      socket.disconnect();
      setConnected(false);
    };
  }, [accessToken, isAuthenticated, organizationId, queryClient]);

  return { connected };
}

export function useGitHubStatus(organizationId, enabled = true) {
  return useQuery({
    queryKey: ['github-status', organizationId],
    queryFn: () => getGitHubStatus(),
    enabled: Boolean(organizationId) && enabled,
  });
}

export function useGitHubRepositories(organizationId, params = {}, enabled = false) {
  return useQuery({
    queryKey: ['github-repositories', organizationId, params],
    queryFn: () => listGitHubRepositories(params),
    enabled: Boolean(organizationId) && enabled,
  });
}

export function useConnectGitHub() {
  return useMutation({
    mutationFn: (redirectPath = '/sources') => connectGitHub(redirectPath),
  });
}

export function useSelectGitHubRepositories(organizationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (repositories) => selectGitHubRepositories(repositories),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['sources', organizationId] });
      void queryClient.invalidateQueries({ queryKey: ['github-status', organizationId] });
      void queryClient.invalidateQueries({ queryKey: ['github-repositories', organizationId] });
    },
  });
}

export function useDisconnectGitHub(organizationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => disconnectGitHub(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['sources', organizationId] });
      void queryClient.invalidateQueries({ queryKey: ['github-status', organizationId] });
      void queryClient.invalidateQueries({ queryKey: ['github-repositories', organizationId] });
    },
  });
}

export function useSourceScanHistory(organizationId, sourceId, enabled = false) {
  return useQuery({
    queryKey: ['source-scans', organizationId, sourceId],
    queryFn: () => getSourceScanHistory(sourceId),
    enabled: Boolean(organizationId && sourceId) && enabled,
  });
}
