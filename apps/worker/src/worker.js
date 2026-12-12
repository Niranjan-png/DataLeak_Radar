import mongoose from 'mongoose';
import { workerEnv } from './config/env.js';
import { logger } from './config/logger.js';
import { startScanWorker } from './jobs/scan.worker.js';

async function bootstrapWorker() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(workerEnv.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 10,
  });
  logger.info('Worker connected to MongoDB');

  const runtime = startScanWorker();
  logger.info({ concurrency: workerEnv.WORKER_CONCURRENCY }, 'DataLeak Radar worker listening');

  let stopping = false;
  const shutdown = async (signal) => {
    if (stopping) return;
    stopping = true;
    logger.info({ signal }, 'Shutting down worker');
    await runtime.close();
    await mongoose.disconnect();
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

bootstrapWorker().catch((err) => {
  logger.fatal({ err }, 'Fatal error in worker startup');
  process.exit(1);
});
