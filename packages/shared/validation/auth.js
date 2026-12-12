import { z } from 'zod';
import { PASSWORD_POLICY } from '../constants/security.js';
import { emailSchema, objectIdSchema } from './common.js';

export const passwordSchema = z
  .string()
  .min(
    PASSWORD_POLICY.MIN_LENGTH,
    `Password must be at least ${PASSWORD_POLICY.MIN_LENGTH} characters`,
  )
  .max(
    PASSWORD_POLICY.MAX_LENGTH,
    `Password must be at most ${PASSWORD_POLICY.MAX_LENGTH} characters`,
  )
  .refine((val) => val === val.trim(), 'Password must not start or end with whitespace')
  .refine((val) => /[A-Z]/.test(val), 'Password must contain at least one uppercase letter')
  .refine((val) => /[a-z]/.test(val), 'Password must contain at least one lowercase letter')
  .refine((val) => /[0-9]/.test(val), 'Password must contain at least one digit')
  .refine(
    (val) => /[^A-Za-z0-9]/.test(val),
    'Password must contain at least one special character',
  );

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must be at most 100 characters'),
  email: emailSchema,
  password: passwordSchema,
  organizationName: z
    .string()
    .trim()
    .min(2, 'Organization name must be at least 2 characters')
    .max(120, 'Organization name must be at most 120 characters')
    .optional(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, 'Password is required')
    .max(PASSWORD_POLICY.MAX_LENGTH, 'Invalid password length'),
  organizationId: objectIdSchema.optional(),
});

export const switchOrganizationSchema = z.object({
  organizationId: objectIdSchema,
});
