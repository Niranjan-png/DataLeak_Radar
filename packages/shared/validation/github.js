import { z } from 'zod';

export const githubConnectSchema = z.object({
  redirectPath: z
    .string()
    .trim()
    .refine(
      (val) => val.startsWith('/') && !val.startsWith('//'),
      'redirectPath must be a local path',
    )
    .default('/sources'),
});

export const githubCallbackQuerySchema = z.object({
  code: z.string().trim().min(1, 'OAuth code is required').max(512),
  state: z.string().trim().min(16, 'OAuth state is required').max(256),
});

export const githubRepositorySelectionSchema = z.object({
  repositories: z
    .array(
      z.object({
        repoId: z.coerce.number().int().positive(),
        owner: z.string().trim().min(1).max(120),
        repo: z.string().trim().min(1).max(120),
        fullName: z.string().trim().min(3).max(245),
        defaultBranch: z.string().trim().min(1).max(120).default('main'),
        private: z.boolean().default(true),
        htmlUrl: z.string().trim().max(500).optional(),
      }),
    )
    .min(1, 'Select at least one repository')
    .max(20, 'Select at most 20 repositories per request'),
});
