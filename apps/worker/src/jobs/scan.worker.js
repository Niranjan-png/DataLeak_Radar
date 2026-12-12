import { SCAN_QUEUE_NAME } from '@dataleak/shared';
import { Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { workerEnv } from '../config/env.js';
import { logger } from '../config/logger.js';
import { processScanJob } from '../processors/scan.processor.js';
import { createScanEventPublisher } from '../services/scan-events.service.js';

export function buildWorkerRedisConnection(redisUrl = workerEnv.REDIS_URL) {
  const parsed = new URL(redisUrl);
  const useTls = parsed.protocol === 'rediss:';
  return new Redis(redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    ...(useTls ? { tls: { rejectUnauthorized: true } } : {}),
  });
}

export function startScanWorker() {
  const workerConnection = buildWorkerRedisConnection();
  const publisherConnection = buildWorkerRedisConnection();
  const publishEvent = createScanEventPublisher(publisherConnection);

  const worker = new Worker(
    SCAN_QUEUE_NAME,
    async (job) => {
      logger.info(
        { jobId: job.id, scanId: job.data?.scanId, organizationId: job.data?.organizationId },
        'Processing scan job',
      );
      await processScanJob(job.data, {
        publishEvent,
        onProgress: (progress) => job.updateProgress(progress),
      });
    },
    {
      connection: workerConnection,
      concurrency: workerEnv.WORKER_CONCURRENCY,
    },
  );

  worker.on('completed', (job) => {
    logger.info({ jobId: job.id, scanId: job.data?.scanId }, 'Scan job completed');
  });

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, scanId: job?.data?.scanId, err }, 'Scan job failed');
  });

  return {
    worker,
    close: async () => {
      await worker.close();
      await Promise.allSettled([workerConnection.quit(), publisherConnection.quit()]);
    },
  };
}
