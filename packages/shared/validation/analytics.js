import { z } from 'zod';
import { paginationQuerySchema } from './common.js';

export const analyticsTrendsQuerySchema = z.object({
  days: z.coerce.number().int().min(7).max(90).default(14),
});

export const listNotificationsQuerySchema = paginationQuerySchema.extend({
  unreadOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

export const listAuditLogsQuerySchema = paginationQuerySchema.extend({
  action: z.string().trim().max(100).optional(),
  outcome: z.enum(['SUCCESS', 'FAILURE', 'DENIED']).optional(),
  targetType: z.string().trim().max(80).optional(),
  search: z.string().trim().max(120).optional(),
});
