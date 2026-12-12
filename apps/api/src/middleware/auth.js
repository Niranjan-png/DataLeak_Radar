import { SessionModel, UserModel } from '../models/index.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { verifyAccessToken } from '../utils/crypto.js';

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const authHeader = req.header('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw AppError.unauthorized('Missing or invalid authorization header');
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    throw AppError.unauthorized('Missing bearer token');
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw AppError.unauthorized('Invalid or expired access token');
  }

  const [session, user] = await Promise.all([
    SessionModel.findOne({
      _id: payload.sid,
      userId: payload.sub,
      status: 'ACTIVE',
      expiresAt: { $gt: new Date() },
    }).lean(),
    UserModel.findOne({
      _id: payload.sub,
      status: 'ACTIVE',
    }).lean(),
  ]);

  if (!session || !user) {
    throw AppError.unauthorized('Session is invalid or has expired');
  }

  req.auth = {
    userId: user._id.toString(),
    sessionId: session._id.toString(),
    activeOrganizationId: session.activeOrganizationId
      ? session.activeOrganizationId.toString()
      : null,
    email: user.email,
    name: user.name,
  };

  next();
});
