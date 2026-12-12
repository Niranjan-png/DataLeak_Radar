import { Router } from 'express';
import { getHealthController } from '../controllers/health.controller.js';

export function createHealthRouter() {
  const router = Router();
  router.get('/', getHealthController);
  return router;
}
