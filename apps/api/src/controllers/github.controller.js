import { env } from '../config/env.js';
import {
  disconnectGitHubIntegration,
  getGitHubStatus,
  handleGitHubCallback,
  initiateGitHubConnect,
  listAuthorizedRepositories,
  processGitHubWebhook,
  selectGitHubRepositories,
} from '../services/github.service.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { sendSuccess } from '../utils/response.js';

export const getGitHubStatusController = asyncHandler(async (req, res) => {
  if (!req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const status = await getGitHubStatus({
    organizationId: req.orgContext.organizationId,
  });
  sendSuccess(req, res, status, 200);
});

export const connectGitHubController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const result = await initiateGitHubConnect({
    organizationId: req.orgContext.organizationId,
    userId: req.auth.userId,
    redirectPath: req.body?.redirectPath,
  });
  sendSuccess(req, res, result, 200);
});

export const githubCallbackController = asyncHandler(async (req, res) => {
  const result = await handleGitHubCallback({
    code: req.query.code,
    state: req.query.state,
    req,
  });

  if (req.query.format === 'json' || req.headers.accept?.includes('application/json')) {
    sendSuccess(req, res, result, 200);
    return;
  }

  const redirectUrl = new URL(result.redirectPath || '/sources', env.APP_WEB_URL);
  redirectUrl.searchParams.set('github', 'connected');
  res.redirect(302, redirectUrl.toString());
});

export const listGitHubReposController = asyncHandler(async (req, res) => {
  if (!req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const result = await listAuthorizedRepositories({
    organizationId: req.orgContext.organizationId,
    page: req.query.page,
    perPage: req.query.perPage,
    search: req.query.search,
  });
  sendSuccess(req, res, result, 200);
});

export const selectGitHubReposController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const sources = await selectGitHubRepositories({
    organizationId: req.orgContext.organizationId,
    userId: req.auth.userId,
    role: req.orgContext.role,
    repositories: req.body.repositories,
    req,
  });
  sendSuccess(req, res, { sources }, 201);
});

export const disconnectGitHubController = asyncHandler(async (req, res) => {
  if (!req.auth || !req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const result = await disconnectGitHubIntegration({
    organizationId: req.orgContext.organizationId,
    userId: req.auth.userId,
    role: req.orgContext.role,
    req,
  });
  sendSuccess(req, res, result, 200);
});

export const githubWebhookController = asyncHandler(async (req, res) => {
  const result = await processGitHubWebhook({
    eventName: req.headers['x-github-event'],
    deliveryId: req.headers['x-github-delivery'],
    rawBody: req.rawBody,
    signatureHeader: req.headers['x-hub-signature-256'],
    payload: req.body,
    req,
  });
  sendSuccess(req, res, result, 202);
});
