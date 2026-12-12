import { PERMISSIONS } from '@dataleak/shared';
import { Router } from 'express';
import {
  connectGitHubController,
  disconnectGitHubController,
  getGitHubStatusController,
  githubCallbackController,
  githubWebhookController,
  listGitHubReposController,
  selectGitHubReposController,
} from '../controllers/github.controller.js';
import {
  deleteSourceController,
  getSourceController,
  getSourceScansController,
  listSourcesController,
  uploadSourceController,
} from '../controllers/source.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireOrganization, requirePermissions } from '../middleware/rbac.js';
import { uploadSingleDocumentMiddleware } from '../middleware/upload.js';
import { validateRequest } from '../middleware/validate.js';
import {
  githubCallbackValidator,
  githubConnectValidator,
  githubRepoListValidator,
  githubRepoSelectValidator,
} from '../validators/github.validator.js';
import { listSourcesValidator, sourceByIdValidator } from '../validators/source.validator.js';

export function createSourceRouter() {
  const router = Router();

  // Signed OAuth callback (state validated in DB) and HMAC-verified GitHub webhook do not use Bearer JWT.
  router.get(
    '/github/callback',
    validateRequest(githubCallbackValidator),
    githubCallbackController,
  );
  router.post('/github/webhook', githubWebhookController);

  router.use(requireAuth, requireOrganization());

  router.get(
    '/github/status',
    requirePermissions(PERMISSIONS.SOURCES_READ),
    getGitHubStatusController,
  );

  router.post(
    '/github/connect',
    requirePermissions(PERMISSIONS.SOURCES_WRITE),
    validateRequest(githubConnectValidator),
    connectGitHubController,
  );

  router.get(
    '/github/repositories',
    requirePermissions(PERMISSIONS.SOURCES_READ),
    validateRequest(githubRepoListValidator),
    listGitHubReposController,
  );

  router.post(
    '/github/repositories',
    requirePermissions(PERMISSIONS.SOURCES_WRITE),
    validateRequest(githubRepoSelectValidator),
    selectGitHubReposController,
  );

  router.delete(
    '/github/disconnect',
    requirePermissions(PERMISSIONS.SOURCES_DELETE),
    disconnectGitHubController,
  );

  router.get(
    '/',
    requirePermissions(PERMISSIONS.SOURCES_READ),
    validateRequest(listSourcesValidator),
    listSourcesController,
  );

  router.post(
    '/upload',
    requirePermissions(PERMISSIONS.SOURCES_WRITE),
    uploadSingleDocumentMiddleware,
    uploadSourceController,
  );

  router.get(
    '/:id/scans',
    requirePermissions(PERMISSIONS.SOURCES_READ),
    validateRequest(sourceByIdValidator),
    getSourceScansController,
  );

  router.get(
    '/:id',
    requirePermissions(PERMISSIONS.SOURCES_READ),
    validateRequest(sourceByIdValidator),
    getSourceController,
  );

  router.delete(
    '/:id',
    requirePermissions(PERMISSIONS.SOURCES_DELETE),
    validateRequest(sourceByIdValidator),
    deleteSourceController,
  );

  return router;
}
