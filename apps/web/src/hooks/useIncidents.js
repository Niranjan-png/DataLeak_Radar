import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addIncidentNote,
  createIncident,
  getIncidentById,
  listIncidents,
  updateIncident,
} from '../services/incident.service.js';

export function useIncidents(organizationId, params = {}, enabled = true) {
  return useQuery({
    queryKey: ['incidents', organizationId, params],
    queryFn: () => listIncidents(params),
    enabled: Boolean(organizationId) && enabled,
  });
}

export function useIncidentDetail(organizationId, incidentId, enabled = true) {
  return useQuery({
    queryKey: ['incident', organizationId, incidentId],
    queryFn: () => getIncidentById(incidentId),
    enabled: Boolean(organizationId) && Boolean(incidentId) && enabled,
  });
}

export function useCreateIncident(organizationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => createIncident(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['incidents', organizationId] });
      void queryClient.invalidateQueries({ queryKey: ['findings', organizationId] });
      void queryClient.invalidateQueries({ queryKey: ['findings-summary', organizationId] });
    },
  });
}

export function useUpdateIncident(organizationId, incidentId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => updateIncident(incidentId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['incident', organizationId, incidentId] });
      void queryClient.invalidateQueries({ queryKey: ['incidents', organizationId] });
      void queryClient.invalidateQueries({ queryKey: ['findings', organizationId] });
    },
  });
}

export function useAddIncidentNote(organizationId, incidentId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => addIncidentNote(incidentId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['incident', organizationId, incidentId] });
      void queryClient.invalidateQueries({ queryKey: ['incidents', organizationId] });
    },
  });
}
