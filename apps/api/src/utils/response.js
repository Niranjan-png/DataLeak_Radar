export function sendSuccess(req, res, data, statusCode = 200, meta) {
  const payload = {
    success: true,
    data,
    ...(meta ? { meta } : {}),
    ...(req.requestId ? { requestId: req.requestId } : {}),
  };

  res.status(statusCode).json(payload);
}

export function sendError(req, res, statusCode, error) {
  const payload = {
    success: false,
    error,
    ...(req.requestId ? { requestId: req.requestId } : {}),
  };

  res.status(statusCode).json(payload);
}
