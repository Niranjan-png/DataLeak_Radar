import {
  githubCallbackQuerySchema,
  githubConnectSchema,
  githubRepositorySelectionSchema,
} from '@dataleak/shared';
import { z } from 'zod';

export const githubConnectValidator = {
  body: githubConnectSchema.default({ redirectPath: '/sources' }),
};

export const githubCallbackValidator = {
  query: githubCallbackQuerySchema,
};

export const githubRepoListValidator = {
  query: z.object({
    page: z.coerce.number().int().min(1).max(100).default(1),
    perPage: z.coerce.number().int().min(1).max(100).default(30),
    search: z.string().trim().max(120).optional(),
  }),
};

export const githubRepoSelectValidator = {
  body: githubRepositorySelectionSchema,
};
