import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createOrganizationInvitation,
  getOrganizationDetails,
  listOrganizationInvitations,
  listOrganizationMembers,
  removeOrganizationMember,
  revokeOrganizationInvitation,
  updateOrganizationDetails,
  updateOrganizationMemberRole,
} from '../services/organization.service.js';

export function useOrganizationDetails(organizationId, enabled = true) {
  return useQuery({
    queryKey: ['organization', organizationId],
    queryFn: () => getOrganizationDetails(organizationId),
    enabled: Boolean(organizationId) && enabled,
  });
}

export function useOrganizationMembers(organizationId, enabled = true) {
  return useQuery({
    queryKey: ['organization-members', organizationId],
    queryFn: () => listOrganizationMembers(organizationId),
    enabled: Boolean(organizationId) && enabled,
  });
}

export function useOrganizationInvitations(organizationId, enabled = true) {
  return useQuery({
    queryKey: ['organization-invitations', organizationId],
    queryFn: () => listOrganizationInvitations(organizationId),
    enabled: Boolean(organizationId) && enabled,
  });
}

export function useUpdateOrganization(organizationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => updateOrganizationDetails(organizationId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['organization', organizationId] });
    },
  });
}

export function useCreateInvitation(organizationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => createOrganizationInvitation(organizationId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['organization-invitations', organizationId],
      });
    },
  });
}

export function useRevokeInvitation(organizationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (invitationId) => revokeOrganizationInvitation(organizationId, invitationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['organization-invitations', organizationId],
      });
    },
  });
}

export function useUpdateMemberRole(organizationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, role }) =>
      updateOrganizationMemberRole(organizationId, memberId, role),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['organization-members', organizationId] });
    },
  });
}

export function useRemoveMember(organizationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (memberId) => removeOrganizationMember(organizationId, memberId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['organization-members', organizationId] });
    },
  });
}
