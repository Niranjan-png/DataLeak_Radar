import { loginSchema, registerSchema, switchOrganizationSchema } from '@dataleak/shared';

export const registerValidator = { body: registerSchema };
export const loginValidator = { body: loginSchema };
export const switchOrganizationValidator = { body: switchOrganizationSchema };
