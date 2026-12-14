import { NextFunction, Request, Response } from 'express';
import { prisma } from '../config/db.js';
import { AppError } from './errorHandler.js';

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.isAuthenticated() || !req.user || !req.user.isActive) {
    next(new AppError(401, 'Authentication required. Please sign in.'));
    return;
  }
  next();
}

export async function requireAdmin(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  try {
    if (!req.isAuthenticated() || !req.user) {
      next(new AppError(401, 'Authentication required. Please sign in.'));
      return;
    }

    // Re-verify ADMIN role directly from PostgreSQL on every admin request
    const dbUser = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { role: true, isActive: true },
    });

    if (!dbUser || !dbUser.isActive) {
      next(new AppError(401, 'Session is invalid or account is disabled.'));
      return;
    }

    if (dbUser.role !== 'ADMIN') {
      next(new AppError(403, 'Administrator access required.'));
      return;
    }

    next();
  } catch (err) {
    next(err);
  }
}
