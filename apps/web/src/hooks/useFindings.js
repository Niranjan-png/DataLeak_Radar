import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getFindingById,
  getFindingsSummary,
  listFindings,
  markFindingFalsePositive,
  updateFindingStatus,
} from '../services/finding.service.js';

export function useFindings(organizationId, params = {}, enabled = true) {
  return useQuery({
    queryKey: ['findings', organizationId, params],
    queryFn: () => listFindings(params),
    enabled: Boolean(organizationId) && enabled,
  });
}

export function useFindingsSummary(organizationId, enabled = true) {
  return useQuery({
    queryKey: ['findings-summary', organizationId],
    queryFn: () => getFindingsSummary(),
    enabled: Boolean(organizationId) && enabled,
  });
}

export function useFindingDetail(organizationId, findingId, enabled = true) {
  return useQuery({
    queryKey: ['finding', organizationId, findingId],
    queryFn: () => getFindingById(findingId),
    enabled: Boolean(organizationId) && Boolean(findingId) && enabled,
  });
}

export function useUpdateFindingStatus(organizationId, findingId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => updateFindingStatus(findingId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['finding', organizationId, findingId] });
      void queryClient.invalidateQueries({ queryKey: ['findings', organizationId] });
      void queryClient.invalidateQueries({ queryKey: ['findings-summary', organizationId] });
    },
  });
}

export function useMarkFalsePositive(organizationId, findingId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reason) => markFindingFalsePositive(findingId, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['finding', organizationId, findingId] });
      void queryClient.invalidateQueries({ queryKey: ['findings', organizationId] });
      void queryClient.invalidateQueries({ queryKey: ['findings-summary', organizationId] });
    },
  });
}
