import { listNotificationsQuerySchema, objectIdSchema } from '@dataleak/shared';
import { z } from 'zod';

export const listNotificationsValidator = {
  query: listNotificationsQuerySchema,
};

export const notificationByIdValidator = {
  params: z.object({ id: objectIdSchema }),
};
