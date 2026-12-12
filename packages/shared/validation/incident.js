import { z } from 'zod';
import { INCIDENT_STATUSES, SEVERITY_LEVELS } from '../constants/security.js';
import { objectIdSchema, paginationQuerySchema } from './common.js';

export const INCIDENT_NOTE_TYPES = ['INVESTIGATION', 'REMEDIATION'];

export const incidentIdParamSchema = z.object({
  id: objectIdSchema,
});

export const listIncidentsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(INCIDENT_STATUSES).optional(),
  severity: z.enum(SEVERITY_LEVELS).optional(),
  assignedToUserId: objectIdSchema.optional(),
  search: z.string().trim().max(120).optional(),
});

export const createIncidentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters')
    .max(200, 'Title must be at most 200 characters'),
  description: z
    .string()
    .trim()
    .min(5, 'Description must be at least 5 characters')
    .max(3000, 'Description must be at most 3000 characters'),
  severity: z.enum(SEVERITY_LEVELS),
  findingIds: z
    .array(objectIdSchema)
    .max(100)
    .transform((ids) => [...new Set(ids)])
    .optional(),
  assignedToUserId: objectIdSchema.nullable().optional(),
});

export const updateIncidentSchema = z
  .object({
    title: z.string().trim().min(3).max(200).optional(),
    description: z.string().trim().min(5).max(3000).optional(),
    severity: z.enum(SEVERITY_LEVELS).optional(),
    status: z.enum(INCIDENT_STATUSES).optional(),
    assignedToUserId: objectIdSchema.nullable().optional(),
    remediationSummary: z.string().trim().max(2000).nullable().optional(),
    addFindingIds: z
      .array(objectIdSchema)
      .max(100)
      .transform((ids) => [...new Set(ids)])
      .optional(),
    removeFindingIds: z
      .array(objectIdSchema)
      .max(100)
      .transform((ids) => [...new Set(ids)])
      .optional(),
    note: z.string().trim().max(1000).optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.description !== undefined ||
      data.severity !== undefined ||
      data.status !== undefined ||
      data.assignedToUserId !== undefined ||
      data.remediationSummary !== undefined ||
      (data.addFindingIds?.length ?? 0) > 0 ||
      (data.removeFindingIds?.length ?? 0) > 0,
    { message: 'At least one incident update field must be provided' },
  );

export const addIncidentNoteSchema = z.object({
  noteType: z.enum(INCIDENT_NOTE_TYPES).default('INVESTIGATION'),
  content: z
    .string()
    .trim()
    .min(2, 'Note content must be at least 2 characters')
    .max(2000, 'Note content must be at most 2000 characters'),
});
