import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public message: string,
    public code: string = 'APP_ERROR',
    public details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
    Error.captureStackTrace(this, this.constructor);
  }
}

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction // eslint-disable-line @typescript-eslint/no-unused-vars
): void {
  const requestId = (req as { requestId?: string }).requestId;

  // Structured error logging
  logger.error('Request error', {
    requestId,
    method: req.method,
    path: req.path,
    errorName: err.name,
    errorMessage: err.message,
    stack: err.stack,
  });

  // Known application errors
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {}),
      requestId,
    });
    return;
  }

  // Knex/PostgreSQL errors
  if ((err as { code?: string }).code === '23505') {
    // Unique constraint violation
    res.status(409).json({
      success: false,
      error: 'A record with this information already exists.',
      code: 'DUPLICATE_ENTRY',
      requestId,
    });
    return;
  }

  if ((err as { code?: string }).code === '23503') {
    // Foreign key violation
    res.status(409).json({
      success: false,
      error: 'Referenced resource does not exist.',
      code: 'FOREIGN_KEY_VIOLATION',
      requestId,
    });
    return;
  }

  // CORS errors
  if (err.message?.includes('CORS')) {
    res.status(403).json({
      success: false,
      error: 'CORS policy violation',
      code: 'CORS_ERROR',
      requestId,
    });
    return;
  }

  // Default server error (don't expose internals in production)
  const message = process.env.NODE_ENV === 'production'
    ? 'An unexpected error occurred. Please try again.'
    : err.message;

  res.status(500).json({
    success: false,
    error: message,
    code: 'INTERNAL_SERVER_ERROR',
    requestId,
  });
}

export function notFound(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    error: `Route ${req.method} ${req.path} not found`,
    code: 'NOT_FOUND',
  });
}
