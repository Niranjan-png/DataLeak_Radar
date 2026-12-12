import {
  addIncidentNoteSchema,
  createIncidentSchema,
  incidentIdParamSchema,
  listIncidentsQuerySchema,
  updateIncidentSchema,
} from '@dataleak/shared';

export const listIncidentsValidator = {
  query: listIncidentsQuerySchema,
};

export const incidentByIdValidator = {
  params: incidentIdParamSchema,
};

export const createIncidentValidator = {
  body: createIncidentSchema,
};

export const updateIncidentValidator = {
  params: incidentIdParamSchema,
  body: updateIncidentSchema,
};

export const addIncidentNoteValidator = {
  params: incidentIdParamSchema,
  body: addIncidentNoteSchema,
};
