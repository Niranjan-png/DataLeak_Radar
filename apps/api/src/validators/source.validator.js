import { listSourcesQuerySchema, sourceIdParamSchema } from '@dataleak/shared';

export const listSourcesValidator = {
  query: listSourcesQuerySchema,
};

export const sourceByIdValidator = {
  params: sourceIdParamSchema,
};
