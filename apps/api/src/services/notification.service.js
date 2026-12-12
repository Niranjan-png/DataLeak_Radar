import mongoose from 'mongoose';
import { emitNotificationEvent } from '../config/socket.js';
import { logger } from '../config/logger.js';
import { NotificationModel } from '../models/index.js';
import { AppError } from '../utils/app-error.js';

export function toNotificationDto(doc, viewerUserId) {
  const viewerIdStr = viewerUserId ? viewerUserId.toString() : null;
  const readBy = (doc.readByUserIds ?? []).map((id) => id.toString());
  return {
    id: doc._id.toString(),
    organizationId: doc.organizationId.toString(),
    recipientUserId: doc.recipientUserId ? doc.recipientUserId.toString() : null,
    type: doc.type,
    severity: doc.severity ?? 'INFO',
    title: doc.title,
    message: doc.message,
    entityType: doc.entityType ?? null,
    entityId: doc.entityId ?? null,
    isRead: viewerIdStr ? readBy.includes(viewerIdStr) : false,
    createdAt: doc.createdAt.toISOString(),
  };
}

/**
 * Persists a tenant-scoped notification and emits it to authorized Socket.IO rooms.
 */
export async function createNotification({
  organizationId,
  recipientUserId = null,
  type,
  severity = 'INFO',
  title,
  message,
  entityType = null,
  entityId = null,
}) {
  try {
    const notification = await NotificationModel.create({
      organizationId: new mongoose.Types.ObjectId(organizationId),
      recipientUserId: recipientUserId ? new mongoose.Types.ObjectId(recipientUserId) : null,
      type,
      severity,
      title: String(title).slice(0, 160),
      message: String(message).slice(0, 500),
      entityType,
      entityId: entityId ? String(entityId) : null,
    });

    const dto = toNotificationDto(notification, null);
    emitNotificationEvent({
      event: 'notification:created',
      organizationId: organizationId.toString(),
      notification: dto,
    });
    return dto;
  } catch (err) {
    logger.warn({ err, type, organizationId }, 'Failed to create notification record');
    return null;
  }
}

export async function listUserNotifications({ organizationId, userId, query }) {
  const orgObjectId = new mongoose.Types.ObjectId(organizationId);
  const userObjectId = new mongoose.Types.ObjectId(userId);

  const visibilityFilter = {
    organizationId: orgObjectId,
    $or: [{ recipientUserId: null }, { recipientUserId: userObjectId }],
  };

  const listFilter = query.unreadOnly
    ? { ...visibilityFilter, readByUserIds: { $ne: userObjectId } }
    : visibilityFilter;

  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const skip = (page - 1) * limit;

  const [notifications, total, unreadCount] = await Promise.all([
    NotificationModel.find(listFilter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    NotificationModel.countDocuments(listFilter),
    NotificationModel.countDocuments({
      ...visibilityFilter,
      readByUserIds: { $ne: userObjectId },
    }),
  ]);

  return {
    notifications: notifications.map((doc) => toNotificationDto(doc, userId)),
    unreadCount,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function markNotificationRead({ organizationId, userId, notificationId }) {
  const orgObjectId = new mongoose.Types.ObjectId(organizationId);
  const userObjectId = new mongoose.Types.ObjectId(userId);

  const updated = await NotificationModel.findOneAndUpdate(
    {
      _id: notificationId,
      organizationId: orgObjectId,
      $or: [{ recipientUserId: null }, { recipientUserId: userObjectId }],
    },
    {
      $addToSet: { readByUserIds: userObjectId },
    },
    { new: true },
  ).lean();

  if (!updated) {
    throw AppError.notFound('Notification not found');
  }

  const unreadCount = await NotificationModel.countDocuments({
    organizationId: orgObjectId,
    $or: [{ recipientUserId: null }, { recipientUserId: userObjectId }],
    readByUserIds: { $ne: userObjectId },
  });

  return {
    notification: toNotificationDto(updated, userId),
    unreadCount,
  };
}

export async function markAllNotificationsRead({ organizationId, userId }) {
  const orgObjectId = new mongoose.Types.ObjectId(organizationId);
  const userObjectId = new mongoose.Types.ObjectId(userId);

  const result = await NotificationModel.updateMany(
    {
      organizationId: orgObjectId,
      $or: [{ recipientUserId: null }, { recipientUserId: userObjectId }],
      readByUserIds: { $ne: userObjectId },
    },
    {
      $addToSet: { readByUserIds: userObjectId },
    },
  );

  return {
    markedCount: result.modifiedCount ?? 0,
    unreadCount: 0,
  };
}
