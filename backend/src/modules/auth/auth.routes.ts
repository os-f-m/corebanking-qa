// ─────────────────────────────────────────────────────────────────────────────
// Auth Module
// Handles: Login, Logout, Token Refresh, Password Reset
// ─────────────────────────────────────────────────────────────────────────────

import { Router, Request, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import rateLimit from 'express-rate-limit';

import { db, TABLES } from '../../database/connection';
import { blockToken, isTokenBlocked, cacheSet, cacheGet, cacheDel } from '../../database/redis';
import { config } from '../../config';
import { logger } from '../../utils/logger';
import { AppError } from '../../middleware/errorHandler';
import { authenticate, AuthRequest } from '../../middleware/authenticate';
import { createAuditLog } from '../audit/audit.service';

const router = Router();

// Stricter rate limit on auth endpoints
const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  message: { success: false, error: 'Too many auth attempts. Try again in 15 minutes.', code: 'AUTH_RATE_LIMIT' },
  standardHeaders: true,
  legacyHeaders: false,
});

// ─── Validation Schemas ───────────────────────────────────────────────────────

const loginValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
];

const passwordResetRequestValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
];

const passwordResetValidation = [
  body('token').notEmpty().withMessage('Reset token is required'),
  body('password')
    .isLength({ min: 8 })
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must be 8+ chars with uppercase, lowercase, number, and special char'),
];

// ─── Token Helpers ─────────────────────────────────────────────────────────

interface TokenPayload {
  sub: string;      // user id
  email: string;
  role: string;
  jti: string;      // JWT ID for revocation
  type: 'access' | 'refresh';
}

function signAccessToken(user: { id: string; email: string; role: string }): string {
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    jti: uuidv4(),
    type: 'access',
  };
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
    algorithm: config.jwt.algorithm,
  } as jwt.SignOptions);
}

function signRefreshToken(user: { id: string; email: string; role: string }): {
  token: string;
  jti: string;
  expiresAt: Date;
} {
  const jti = uuidv4();
  const expiresInSeconds = 7 * 24 * 3600; // 7 days
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    jti,
    type: 'refresh',
  };
  const token = jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.refreshExpiresIn,
    algorithm: config.jwt.algorithm,
  } as jwt.SignOptions);

  return {
    token,
    jti,
    expiresAt: new Date(Date.now() + expiresInSeconds * 1000),
  };
}

// ─── POST /auth/login ──────────────────────────────────────────────────────

router.post('/login', authRateLimit, loginValidation, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        code: 'VALIDATION_ERROR',
        details: errors.array(),
      });
    }

    const { email, password } = req.body;
    const ipAddress = req.ip || req.socket.remoteAddress || 'unknown';

    // Find user
    const user = await db(TABLES.USERS)
      .where({ email: email.toLowerCase() })
      .first();

    if (!user) {
      // Timing-safe: compare dummy hash to prevent user enumeration
      await bcrypt.compare(password, '$2b$12$invalidhashfortimingreasonsonlyXXXXXXXXXXXXXXXXXXXXXXXXX');
      return res.status(401).json({
        success: false,
        error: 'Invalid credentials',
        code: 'INVALID_CREDENTIALS',
      });
    }

    // Check account status
    if (user.status === 'locked') {
      if (user.locked_until && new Date(user.locked_until) > new Date()) {
        return res.status(423).json({
          success: false,
          error: 'Account is locked. Try again later.',
          code: 'ACCOUNT_LOCKED',
          lockedUntil: user.locked_until,
        });
      }
      // Unlock if time has passed
      await db(TABLES.USERS).where({ id: user.id }).update({ status: 'active', failed_login_attempts: 0, locked_until: null });
    }

    if (user.status === 'inactive') {
      return res.status(403).json({
        success: false,
        error: 'Account is inactive. Contact support.',
        code: 'ACCOUNT_INACTIVE',
      });
    }

    // Verify password
    const passwordMatch = await bcrypt.compare(password, user.password_hash);

    if (!passwordMatch) {
      const attempts = user.failed_login_attempts + 1;
      const update: Record<string, unknown> = { failed_login_attempts: attempts };

      if (attempts >= 5) {
        update.status = 'locked';
        update.locked_until = new Date(Date.now() + 30 * 60 * 1000); // 30 min
      }

      await db(TABLES.USERS).where({ id: user.id }).update(update);

      await createAuditLog({
        action: 'LOGIN_FAILED',
        resourceType: 'user',
        resourceId: user.id,
        ipAddress,
        severity: attempts >= 3 ? 'high' : 'medium',
        description: `Failed login attempt ${attempts} for ${email}`,
      });

      return res.status(401).json({
        success: false,
        error: 'Invalid credentials',
        code: 'INVALID_CREDENTIALS',
      });
    }

    // Reset failed attempts
    await db(TABLES.USERS).where({ id: user.id }).update({
      failed_login_attempts: 0,
      last_login_at: new Date(),
      locked_until: null,
    });

    // Issue tokens
    const accessToken = signAccessToken(user);
    const refreshTokenData = signRefreshToken(user);

    // Store refresh token hash
    await db(TABLES.REFRESH_TOKENS).insert({
      user_id: user.id,
      token_hash: crypto.createHash('sha256').update(refreshTokenData.token).digest('hex'),
      jti: refreshTokenData.jti,
      expires_at: refreshTokenData.expiresAt,
      ip_address: ipAddress,
      user_agent: req.headers['user-agent'] || null,
    });

    await createAuditLog({
      userId: user.id,
      action: 'LOGIN_SUCCESS',
      resourceType: 'user',
      resourceId: user.id,
      ipAddress,
      severity: 'low',
      description: `User ${email} logged in`,
    });

    res.status(200).json({
      success: true,
      data: {
        accessToken,
        refreshToken: refreshTokenData.token,
        expiresIn: config.jwt.expiresIn,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          role: user.role,
          status: user.status,
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

// ─── POST /auth/refresh ────────────────────────────────────────────────────

router.post('/refresh', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        error: 'Refresh token is required',
        code: 'MISSING_REFRESH_TOKEN',
      });
    }

    let decoded: TokenPayload;
    try {
      decoded = jwt.verify(refreshToken, config.jwt.secret) as TokenPayload;
    } catch {
      return res.status(401).json({
        success: false,
        error: 'Invalid or expired refresh token',
        code: 'INVALID_REFRESH_TOKEN',
      });
    }

    if (decoded.type !== 'refresh') {
      return res.status(401).json({ success: false, error: 'Invalid token type', code: 'INVALID_TOKEN_TYPE' });
    }

    // Check blocklist
    if (await isTokenBlocked(decoded.jti)) {
      return res.status(401).json({ success: false, error: 'Token has been revoked', code: 'TOKEN_REVOKED' });
    }

    // Validate stored refresh token
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    const storedToken = await db(TABLES.REFRESH_TOKENS)
      .where({ jti: decoded.jti, token_hash: tokenHash, is_revoked: false })
      .first();

    if (!storedToken || new Date(storedToken.expires_at) < new Date()) {
      return res.status(401).json({ success: false, error: 'Refresh token invalid or expired', code: 'INVALID_REFRESH_TOKEN' });
    }

    // Get user
    const user = await db(TABLES.USERS).where({ id: decoded.sub, status: 'active' }).first();
    if (!user) {
      return res.status(401).json({ success: false, error: 'User not found or inactive', code: 'USER_NOT_FOUND' });
    }

    // Rotate tokens (revoke old, issue new)
    await db(TABLES.REFRESH_TOKENS).where({ id: storedToken.id }).update({ is_revoked: true });
    await blockToken(decoded.jti, 60 * 60 * 24 * 7);

    const accessToken = signAccessToken(user);
    const newRefreshTokenData = signRefreshToken(user);

    await db(TABLES.REFRESH_TOKENS).insert({
      user_id: user.id,
      token_hash: crypto.createHash('sha256').update(newRefreshTokenData.token).digest('hex'),
      jti: newRefreshTokenData.jti,
      expires_at: newRefreshTokenData.expiresAt,
    });

    res.status(200).json({
      success: true,
      data: { accessToken, refreshToken: newRefreshTokenData.token, expiresIn: config.jwt.expiresIn },
    });
  } catch (error) {
    next(error);
  }
});

// ─── POST /auth/logout ─────────────────────────────────────────────────────

router.post('/logout', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const { refreshToken } = req.body;

    // Revoke access token JTI
    if (user.jti) {
      const remaining = Math.max(0, user.exp! - Math.floor(Date.now() / 1000));
      await blockToken(user.jti, remaining + 60);
    }

    // Revoke refresh token if provided
    if (refreshToken) {
      const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
      await db(TABLES.REFRESH_TOKENS).where({ token_hash: tokenHash }).update({ is_revoked: true });
    }

    // Revoke ALL refresh tokens for this user (complete sign-out)
    if (req.body.allDevices) {
      await db(TABLES.REFRESH_TOKENS).where({ user_id: user.sub }).update({ is_revoked: true });
    }

    await createAuditLog({
      userId: user.sub,
      action: 'LOGOUT',
      resourceType: 'user',
      resourceId: user.sub,
      ipAddress: req.ip,
      severity: 'low',
      description: `User ${user.email} logged out`,
    });

    res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    next(error);
  }
});

// ─── GET /auth/me ──────────────────────────────────────────────────────────

router.get('/me', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const user = await db(TABLES.USERS)
      .select('id', 'email', 'first_name', 'last_name', 'phone', 'role', 'status', 'last_login_at', 'created_at')
      .where({ id: req.user!.sub })
      .first();

    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found', code: 'USER_NOT_FOUND' });
    }

    res.status(200).json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        phone: user.phone,
        role: user.role,
        status: user.status,
        lastLoginAt: user.last_login_at,
        memberSince: user.created_at,
      },
    });
  } catch (error) {
    next(error);
  }
});

// ─── POST /auth/password-reset-request ────────────────────────────────────

router.post('/password-reset-request', authRateLimit, passwordResetRequestValidation, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email } = req.body;
    const user = await db(TABLES.USERS).where({ email: email.toLowerCase() }).first();

    // Always return success to prevent user enumeration
    const successMsg = { success: true, message: 'If that email exists, a reset link has been sent.' };

    if (!user) return res.status(200).json(successMsg);

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await db(TABLES.USERS).where({ id: user.id }).update({
      password_reset_token: crypto.createHash('sha256').update(resetToken).digest('hex'),
      password_reset_expires: resetExpires,
    });

    // In test mode, expose the token for testing
    if (config.testing.enableTestEndpoints) {
      return res.status(200).json({ ...successMsg, _testToken: resetToken });
    }

    // TODO: Send email via email service
    logger.info('Password reset token generated', { userId: user.id });

    res.status(200).json(successMsg);
  } catch (error) {
    next(error);
  }
});

// ─── POST /auth/password-reset ─────────────────────────────────────────────

router.post('/password-reset', passwordResetValidation, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: 'Validation failed', details: errors.array() });
    }

    const { token, password } = req.body;
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const user = await db(TABLES.USERS)
      .where({ password_reset_token: tokenHash })
      .where('password_reset_expires', '>', new Date())
      .first();

    if (!user) {
      return res.status(400).json({ success: false, error: 'Invalid or expired reset token', code: 'INVALID_RESET_TOKEN' });
    }

    const passwordHash = await bcrypt.hash(password, config.security.bcryptRounds);

    await db(TABLES.USERS).where({ id: user.id }).update({
      password_hash: passwordHash,
      password_reset_token: null,
      password_reset_expires: null,
      password_reset_at: new Date(),
      failed_login_attempts: 0,
      status: 'active',
      locked_until: null,
    });

    // Revoke all refresh tokens
    await db(TABLES.REFRESH_TOKENS).where({ user_id: user.id }).update({ is_revoked: true });

    await createAuditLog({
      userId: user.id,
      action: 'PASSWORD_RESET',
      resourceType: 'user',
      resourceId: user.id,
      severity: 'high',
      description: 'Password was reset',
    });

    res.status(200).json({ success: true, message: 'Password reset successfully. Please log in.' });
  } catch (error) {
    next(error);
  }
});

export default router;
