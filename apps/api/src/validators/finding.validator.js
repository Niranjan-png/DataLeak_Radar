import {
  findingIdParamSchema,
  listFindingsQuerySchema,
  markFalsePositiveSchema,
  updateFindingStatusSchema,
} from '@dataleak/shared';

export const listFindingsValidator = {
  query: listFindingsQuerySchema,
};

export const findingByIdValidator = {
  params: findingIdParamSchema,
};

export const updateFindingStatusValidator = {
  params: findingIdParamSchema,
  body: updateFindingStatusSchema,
};

export const markFalsePositiveValidator = {
  params: findingIdParamSchema,
  body: markFalsePositiveSchema,
};
