import {
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notification.service.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { sendSuccess } from '../utils/response.js';

export const listNotificationsController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const result = await listUserNotifications({
    organizationId: req.orgContext.organizationId,
    userId: req.auth.userId,
    query: req.query,
  });
  sendSuccess(
    req,
    res,
    { notifications: result.notifications, unreadCount: result.unreadCount },
    200,
    result.meta,
  );
});

export const markNotificationReadController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const result = await markNotificationRead({
    organizationId: req.orgContext.organizationId,
    userId: req.auth.userId,
    notificationId: req.params.id,
  });
  sendSuccess(req, res, result, 200);
});

export const markAllNotificationsReadController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const result = await markAllNotificationsRead({
    organizationId: req.orgContext.organizationId,
    userId: req.auth.userId,
  });
  sendSuccess(req, res, result, 200);
});
