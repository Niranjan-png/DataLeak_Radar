import { SCAN_EVENTS_CHANNEL, SCAN_QUEUE_NAME } from '@dataleak/shared';
import { Queue } from 'bullmq';
import { logger } from './logger.js';
import { createRedisConnection } from './redis.js';

let scanQueue = null;
let queueRedis = null;
let customQueueAdapter = null;

/**
 * Allows test suites to inject a deterministic queue adapter when Redis is offline.
 * Pass null to restore the default BullMQ Redis queue.
 * @param {object | null} adapter
 */
export function setScanQueueAdapter(adapter) {
  customQueueAdapter = adapter;
}

function getScanQueue() {
  if (!scanQueue) {
    queueRedis = createRedisConnection();
    scanQueue = new Queue(SCAN_QUEUE_NAME, {
      connection: queueRedis,
      defaultJobOptions: {
        attempts: 1,
        removeOnComplete: 200,
        removeOnFail: 200,
      },
    });
    scanQueue.on('error', (err) => {
      logger.warn({ err }, 'BullMQ scan queue error');
    });
  }
  return scanQueue;
}

export async function enqueueScanJob(payload) {
  if (customQueueAdapter) {
    return customQueueAdapter.enqueue(payload);
  }

  const queue = getScanQueue();
  if (queueRedis?.status === 'wait') {
    await queueRedis.connect();
  }

  const job = await queue.add('scan-sources', payload, {
    jobId: `scan-${payload.scanId}`,
  });

  return { jobId: String(job.id) };
}

export async function cancelQueuedBullJob(bullJobId) {
  if (!bullJobId) {
    return false;
  }
  if (customQueueAdapter) {
    return customQueueAdapter.cancel(bullJobId);
  }

  try {
    const queue = getScanQueue();
    if (queueRedis?.status === 'wait') {
      await queueRedis.connect();
    }
    const job = await queue.getJob(bullJobId);
    if (!job) {
      return false;
    }
    const state = await job.getState();
    if (state === 'waiting' || state === 'delayed' || state === 'paused') {
      await job.remove();
      return true;
    }
    return false;
  } catch (err) {
    logger.warn({ err, bullJobId }, 'Unable to remove queued BullMQ job');
    return false;
  }
}

export async function closeScanQueue() {
  if (scanQueue) {
    await scanQueue.close();
    scanQueue = null;
  }
  if (queueRedis) {
    if (queueRedis.status === 'ready' || queueRedis.status === 'connecting') {
      await queueRedis.quit();
    } else {
      queueRedis.disconnect();
    }
    queueRedis = null;
  }
}

export { SCAN_EVENTS_CHANNEL };
