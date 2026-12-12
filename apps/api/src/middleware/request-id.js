import crypto from 'node:crypto';

const SAFE_REQUEST_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function requestIdMiddleware(req, res, next) {
  const incoming = req.header('x-request-id');
  const requestId =
    incoming && SAFE_REQUEST_ID_REGEX.test(incoming) ? incoming : crypto.randomUUID();

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}
