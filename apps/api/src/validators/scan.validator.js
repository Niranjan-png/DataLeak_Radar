import { createScanSchema, listScansQuerySchema, scanIdParamSchema } from '@dataleak/shared';

export const createScanValidator = {
  body: createScanSchema,
};

export const scanByIdValidator = {
  params: scanIdParamSchema,
};

export const listScansValidator = {
  query: listScansQuerySchema,
};
