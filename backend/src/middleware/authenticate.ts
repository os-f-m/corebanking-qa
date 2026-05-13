import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { isTokenBlocked } from '../database/redis';
import { AppError } from './errorHandler';

export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  jti: string;
  type: 'access' | 'refresh';
  exp?: number;
  iat?: number;
}

export interface AuthRequest extends Request {
  user?: JwtPayload;
  requestId?: string;
}

export function authenticate(req: AuthRequest, res: Response, next: NextFunction): void {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        success: false,
        error: 'Authorization header missing or malformed',
        code: 'MISSING_TOKEN',
      });
      return;
    }

    const token = authHeader.split(' ')[1];

    let decoded: JwtPayload;
    try {
      decoded = jwt.verify(token, config.jwt.secret) as JwtPayload;
    } catch (err) {
      if (err instanceof jwt.TokenExpiredError) {
        res.status(401).json({ success: false, error: 'Token expired', code: 'TOKEN_EXPIRED' });
        return;
      }
      res.status(401).json({ success: false, error: 'Invalid token', code: 'INVALID_TOKEN' });
      return;
    }

    if (decoded.type !== 'access') {
      res.status(401).json({ success: false, error: 'Invalid token type', code: 'INVALID_TOKEN_TYPE' });
      return;
    }

    // Async blocklist check (fire-and-forget with fallback)
    isTokenBlocked(decoded.jti).then((blocked) => {
      if (blocked) {
        res.status(401).json({ success: false, error: 'Token has been revoked', code: 'TOKEN_REVOKED' });
        return;
      }
      req.user = decoded;
      next();
    }).catch(() => {
      // Redis unavailable — allow request but log warning
      req.user = decoded;
      next();
    });
  } catch (error) {
    next(error);
  }
}

// ─── Role-based authorization ─────────────────────────────────────────────

export function authorize(...roles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, error: 'Not authenticated', code: 'NOT_AUTHENTICATED' });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: `Access denied. Required role: ${roles.join(' or ')}`,
        code: 'FORBIDDEN',
        requiredRoles: roles,
        yourRole: req.user.role,
      });
      return;
    }

    next();
  };
}

// ─── Optional auth (doesn't fail if no token) ─────────────────────────────

export function optionalAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, config.jwt.secret) as JwtPayload;
    req.user = decoded;
  } catch {
    // Silently ignore invalid tokens for optional auth
  }

  next();
}
