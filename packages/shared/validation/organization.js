import { z } from 'zod';
import { ORG_ROLES } from '../constants/roles.js';
import { emailSchema, objectIdSchema } from './common.js';

export const createOrganizationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Organization name must be at least 2 characters')
    .max(120, 'Organization name must be at most 120 characters'),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'Slug may only contain lowercase letters, numbers, and hyphens',
    )
    .min(2, 'Slug must be at least 2 characters')
    .max(64, 'Slug must be at most 64 characters')
    .optional(),
  description: z.string().trim().max(500, 'Description must be at most 500 characters').optional(),
});

export const updateOrganizationSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Organization name must be at least 2 characters')
      .max(120, 'Organization name must be at most 120 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .max(500, 'Description must be at most 500 characters')
      .nullable()
      .optional(),
  })
  .refine((data) => data.name !== undefined || data.description !== undefined, {
    message: 'At least one field must be provided for update',
  });

export const createInvitationSchema = z.object({
  email: emailSchema,
  role: z.enum(ORG_ROLES),
});

export const acceptInvitationSchema = z.object({
  token: z.string().trim().min(16, 'Invalid invitation token').max(256, 'Invalid invitation token'),
});

export const updateMemberRoleSchema = z.object({
  role: z.enum(ORG_ROLES),
});

export const organizationIdParamSchema = z.object({
  id: objectIdSchema,
});

export const organizationMemberParamsSchema = z.object({
  id: objectIdSchema,
  memberId: objectIdSchema,
});

export const organizationInvitationParamsSchema = z.object({
  id: objectIdSchema,
  invitationId: objectIdSchema,
});
