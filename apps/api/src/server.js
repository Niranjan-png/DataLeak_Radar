import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { closeScanQueue } from './config/queue.js';
import { connectRedis, disconnectRedis } from './config/redis.js';
import { closeSocketServer, initializeSocketServer } from './config/socket.js';

async function bootstrap() {
  try {
    await connectDatabase(env.MONGODB_URI);
  } catch (err) {
    if (env.NODE_ENV === 'production') {
      throw err;
    }
    logger.warn(
      { err },
      'MongoDB is currently unavailable at startup; database-backed endpoints will fail until MongoDB is reachable',
    );
  }

  try {
    await connectRedis(env.REDIS_URL);
  } catch (err) {
    logger.warn(
      { err },
      'Redis is currently unavailable at startup; queued jobs and rate-store features remain degraded until Redis recovers',
    );
  }

  const app = createApp();
  const server = http.createServer(app);
  await initializeSocketServer(server);

  server.listen(env.PORT, () => {
    logger.info(
      { port: env.PORT, apiPrefix: env.API_PREFIX, env: env.NODE_ENV },
      `${env.APP_NAME} API server listening`,
    );
  });

  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    logger.info({ signal }, 'Graceful shutdown initiated');

    await new Promise((resolve) => {
      server.close(() => {
        resolve();
      });
    });

    await Promise.allSettled([
      closeSocketServer(),
      closeScanQueue(),
      disconnectDatabase(),
      disconnectRedis(),
    ]);
    logger.info('Shutdown complete');
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

bootstrap().catch((err) => {
  logger.fatal({ err }, 'Fatal error during API startup');
  process.exit(1);
});
