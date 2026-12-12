import { z } from 'zod';
import {
  EXPOSURE_CLASSIFICATIONS,
  FINDING_CATEGORIES,
  FINDING_STATUSES,
  SEVERITY_LEVELS,
} from '../constants/security.js';
import { objectIdSchema, paginationQuerySchema } from './common.js';

export const findingIdParamSchema = z.object({
  id: objectIdSchema,
});

export const listFindingsQuerySchema = paginationQuerySchema.extend({
  category: z.enum(FINDING_CATEGORIES).optional(),
  severity: z.enum(SEVERITY_LEVELS).optional(),
  status: z.enum(FINDING_STATUSES).optional(),
  exposureClassification: z.enum(EXPOSURE_CLASSIFICATIONS).optional(),
  sourceId: objectIdSchema.optional(),
  scanId: objectIdSchema.optional(),
  search: z.string().trim().max(120).optional(),
  sortBy: z
    .enum(['riskScore', 'severity', 'lastDetectedAt', 'firstDetectedAt'])
    .default('riskScore'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const updateFindingStatusSchema = z
  .object({
    status: z.enum(FINDING_STATUSES).optional(),
    exposureClassification: z.enum(EXPOSURE_CLASSIFICATIONS).optional(),
    assignedToUserId: objectIdSchema.nullable().optional(),
    note: z.string().trim().max(1000).optional(),
  })
  .refine(
    (data) =>
      data.status !== undefined ||
      data.exposureClassification !== undefined ||
      data.assignedToUserId !== undefined,
    { message: 'At least one finding update field must be provided' },
  );

export const markFalsePositiveSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, 'Provide a brief false-positive justification')
    .max(1000, 'Reason must be at most 1000 characters'),
});
