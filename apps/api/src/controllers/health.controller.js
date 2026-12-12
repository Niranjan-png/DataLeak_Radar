import { getDatabaseHealth } from '../config/database.js';
import { getRedisHealth } from '../config/redis.js';
import { asyncHandler } from '../utils/async-handler.js';
import { sendSuccess } from '../utils/response.js';

export const getHealthController = asyncHandler(async (req, res) => {
  const [database, redis] = await Promise.all([getDatabaseHealth(), getRedisHealth()]);
  const overallStatus = database.status === 'up' && redis.status === 'up' ? 'healthy' : 'degraded';

  sendSuccess(req, res, {
    status: overallStatus,
    service: 'dataleak-radar-api',
    timestamp: new Date().toISOString(),
    dependencies: {
      mongodb: database,
      redis,
    },
  });
});
