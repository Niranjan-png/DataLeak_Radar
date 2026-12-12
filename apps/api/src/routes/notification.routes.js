import { PERMISSIONS } from '@dataleak/shared';
import { Router } from 'express';
import {
  listNotificationsController,
  markAllNotificationsReadController,
  markNotificationReadController,
} from '../controllers/notification.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireOrganization, requirePermissions } from '../middleware/rbac.js';
import { validateRequest } from '../middleware/validate.js';
import {
  listNotificationsValidator,
  notificationByIdValidator,
} from '../validators/notification.validator.js';

export function createNotificationRouter() {
  const router = Router();

  router.use(
    requireAuth,
    requireOrganization(),
    requirePermissions(PERMISSIONS.NOTIFICATIONS_READ),
  );

  router.get('/', validateRequest(listNotificationsValidator), listNotificationsController);
  router.patch('/read-all', markAllNotificationsReadController);
  router.patch(
    '/:id/read',
    validateRequest(notificationByIdValidator),
    markNotificationReadController,
  );

  return router;
}
