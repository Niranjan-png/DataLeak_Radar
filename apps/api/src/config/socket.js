import { OBJECT_ID_REGEX, SCAN_EVENTS_CHANNEL } from '@dataleak/shared';
import { Server as SocketIOServer } from 'socket.io';
import { MembershipModel, SessionModel, UserModel } from '../models/index.js';
import { ScanJobModel } from '../models/scan-job.model.js';
import { verifyAccessToken } from '../utils/crypto.js';
import { env } from './env.js';
import { logger } from './logger.js';
import { createRedisConnection } from './redis.js';

let ioInstance = null;
let subscriberRedis = null;

function extractSocketToken(socket) {
  const authToken = socket.handshake.auth?.token;
  if (typeof authToken === 'string' && authToken.trim()) {
    return authToken.trim();
  }
  const authHeader = socket.handshake.headers?.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice('Bearer '.length).trim();
  }
  return null;
}

export function emitScanEventToRooms(event) {
  if (!ioInstance || !event?.organizationId) {
    return;
  }
  if (event.event === 'notification:created') {
    emitNotificationEvent(event);
    return;
  }
  const eventName = event.event ?? 'scan:progress';
  ioInstance.to(`org:${event.organizationId}`).emit(eventName, event);
  if (event.scanId) {
    ioInstance.to(`scan:${event.scanId}`).emit(eventName, event);
  }
}

export function emitNotificationEvent(payload) {
  if (!ioInstance || !payload?.organizationId) {
    return;
  }
  const recipientUserId = payload.notification?.recipientUserId;
  if (recipientUserId) {
    ioInstance
      .to(`orguser:${payload.organizationId}:${recipientUserId}`)
      .emit('notification:created', payload);
    return;
  }
  ioInstance.to(`org:${payload.organizationId}`).emit('notification:created', payload);
}

export async function initializeSocketServer(httpServer, options = {}) {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.CORS_ORIGINS,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  io.use(async (socket, next) => {
    try {
      const token = extractSocketToken(socket);
      if (!token) {
        next(new Error('UNAUTHORIZED'));
        return;
      }

      const payload = verifyAccessToken(token);
      const [session, user] = await Promise.all([
        SessionModel.findOne({
          _id: payload.sid,
          userId: payload.sub,
          status: 'ACTIVE',
          expiresAt: { $gt: new Date() },
        }).lean(),
        UserModel.findOne({ _id: payload.sub, status: 'ACTIVE' }).lean(),
      ]);

      if (!session || !user) {
        next(new Error('UNAUTHORIZED'));
        return;
      }

      socket.data.auth = {
        userId: user._id.toString(),
        sessionId: session._id.toString(),
        activeOrganizationId: session.activeOrganizationId
          ? session.activeOrganizationId.toString()
          : null,
      };
      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', async (socket) => {
    const auth = socket.data.auth;

    if (auth?.activeOrganizationId) {
      const membership = await MembershipModel.exists({
        organizationId: auth.activeOrganizationId,
        userId: auth.userId,
        status: 'ACTIVE',
      });
      if (membership) {
        await socket.join(`org:${auth.activeOrganizationId}`);
        await socket.join(`orguser:${auth.activeOrganizationId}:${auth.userId}`);
      }
    }

    socket.on('subscribe:organization', async (payload, callback) => {
      const organizationId = payload?.organizationId;
      if (typeof organizationId !== 'string' || !OBJECT_ID_REGEX.test(organizationId)) {
        callback?.({ ok: false, error: 'INVALID_ORGANIZATION_ID' });
        return;
      }

      const isMember = await MembershipModel.exists({
        organizationId,
        userId: auth.userId,
        status: 'ACTIVE',
      });

      if (!isMember) {
        callback?.({ ok: false, error: 'FORBIDDEN' });
        return;
      }

      await socket.join(`org:${organizationId}`);
      await socket.join(`orguser:${organizationId}:${auth.userId}`);
      callback?.({ ok: true, room: `org:${organizationId}` });
    });

    socket.on('subscribe:scan', async (payload, callback) => {
      const organizationId = payload?.organizationId;
      const scanId = payload?.scanId;
      if (
        typeof organizationId !== 'string' ||
        !OBJECT_ID_REGEX.test(organizationId) ||
        typeof scanId !== 'string' ||
        !OBJECT_ID_REGEX.test(scanId)
      ) {
        callback?.({ ok: false, error: 'VALIDATION_ERROR' });
        return;
      }

      const [isMember, scanExists] = await Promise.all([
        MembershipModel.exists({
          organizationId,
          userId: auth.userId,
          status: 'ACTIVE',
        }),
        ScanJobModel.exists({
          _id: scanId,
          organizationId,
        }),
      ]);

      if (!isMember || !scanExists) {
        callback?.({ ok: false, error: 'FORBIDDEN' });
        return;
      }

      await socket.join(`scan:${scanId}`);
      callback?.({ ok: true, room: `scan:${scanId}` });
    });
  });

  if (options.enableRedisSubscriber !== false) {
    try {
      subscriberRedis = createRedisConnection();
      await subscriberRedis.connect();
      await subscriberRedis.subscribe(SCAN_EVENTS_CHANNEL);
      subscriberRedis.on('message', (channel, message) => {
        if (channel !== SCAN_EVENTS_CHANNEL) return;
        try {
          const parsed = JSON.parse(message);
          emitScanEventToRooms(parsed);
        } catch (err) {
          logger.warn({ err }, 'Malformed scan event received on Redis pub/sub');
        }
      });
    } catch (err) {
      logger.warn({ err }, 'Socket.IO Redis scan-events subscriber unavailable');
    }
  }

  ioInstance = io;
  return io;
}

export async function closeSocketServer() {
  if (subscriberRedis) {
    if (subscriberRedis.status === 'ready' || subscriberRedis.status === 'connecting') {
      await subscriberRedis.quit();
    } else {
      subscriberRedis.disconnect();
    }
    subscriberRedis = null;
  }

  if (ioInstance) {
    await new Promise((resolve) => {
      ioInstance.close(() => resolve());
    });
    ioInstance = null;
  }
}
