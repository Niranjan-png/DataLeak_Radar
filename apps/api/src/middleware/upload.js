import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';
import { getStagingDir } from '../utils/file-security.js';

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const stagingDir = getStagingDir();
    fs.mkdirSync(stagingDir, { recursive: true });
    cb(null, stagingDir);
  },
  filename: (_req, file, cb) => {
    const ext = path
      .extname(file.originalname || '')
      .toLowerCase()
      .replace(/[^a-z0-9.]/g, '');
    cb(null, `${crypto.randomUUID()}${ext.slice(0, 12)}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: env.MAX_UPLOAD_SIZE_MB * 1024 * 1024,
    files: 1,
    fields: 10,
  },
});

export function uploadSingleDocumentMiddleware(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (!err) {
      next();
      return;
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(
          new AppError({
            statusCode: 413,
            code: 'VALIDATION_ERROR',
            message: `File exceeds maximum allowed size of ${env.MAX_UPLOAD_SIZE_MB} MB`,
          }),
        );
        return;
      }
      next(AppError.badRequest(err.message));
      return;
    }

    next(err);
  });
}
