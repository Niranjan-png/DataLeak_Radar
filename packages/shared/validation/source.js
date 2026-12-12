import { z } from 'zod';
import { DATA_SOURCE_STATUSES, DATA_SOURCE_TYPES } from '../constants/security.js';
import { objectIdSchema, paginationQuerySchema } from './common.js';

export const sourceIdParamSchema = z.object({
  id: objectIdSchema,
});

export const listSourcesQuerySchema = paginationQuerySchema.extend({
  type: z.enum(DATA_SOURCE_TYPES).optional(),
  status: z.enum(DATA_SOURCE_STATUSES).optional(),
  search: z.string().trim().max(120).optional(),
});
