import { z } from 'zod';
import { SCAN_STATUSES } from '../constants/security.js';
import { objectIdSchema, paginationQuerySchema } from './common.js';

export const createScanSchema = z.object({
  sourceIds: z
    .array(objectIdSchema)
    .min(1, 'At least one data source ID is required')
    .max(50, 'Cannot scan more than 50 sources in a single job')
    .transform((ids) => [...new Set(ids)]),
});

export const scanIdParamSchema = z.object({
  id: objectIdSchema,
});

export const listScansQuerySchema = paginationQuerySchema.extend({
  status: z.enum(SCAN_STATUSES).optional(),
  sourceId: objectIdSchema.optional(),
});
