import { SCAN_EVENTS_CHANNEL } from '@dataleak/shared';
import { logger } from '../config/logger.js';

export function createScanEventPublisher(redisClient) {
  return async (eventPayload) => {
    if (!redisClient) return;
    try {
      await redisClient.publish(SCAN_EVENTS_CHANNEL, JSON.stringify(eventPayload));
    } catch (err) {
      logger.warn({ err, scanId: eventPayload.scanId }, 'Failed to publish scan event');
    }
  };
}
