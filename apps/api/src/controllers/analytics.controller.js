import {
  getAnalyticsByCategory,
  getAnalyticsBySeverity,
  getAnalyticsOverview,
  getAnalyticsTrends,
} from '../services/analytics.service.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { sendSuccess } from '../utils/response.js';

export const analyticsOverviewController = asyncHandler(async (req, res) => {
  if (!req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const overview = await getAnalyticsOverview({
    organizationId: req.orgContext.organizationId,
  });
  sendSuccess(req, res, { overview }, 200);
});

export const analyticsTrendsController = asyncHandler(async (req, res) => {
  if (!req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const trends = await getAnalyticsTrends({
    organizationId: req.orgContext.organizationId,
    days: req.query.days,
  });
  sendSuccess(req, res, trends, 200);
});

export const analyticsCategoriesController = asyncHandler(async (req, res) => {
  if (!req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const result = await getAnalyticsByCategory({
    organizationId: req.orgContext.organizationId,
  });
  sendSuccess(req, res, result, 200);
});

export const analyticsSeverityController = asyncHandler(async (req, res) => {
  if (!req.orgContext) {
    throw AppError.forbidden('Organization context required');
  }
  const result = await getAnalyticsBySeverity({
    organizationId: req.orgContext.organizationId,
  });
  sendSuccess(req, res, result, 200);
});
