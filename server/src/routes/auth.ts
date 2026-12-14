import { NextFunction, Request, Response, Router } from 'express';
import rateLimit from 'express-rate-limit';
import passport from 'passport';
import { env } from '../config/env.js';
import { isGoogleOAuthEnabled } from '../config/passport.js';

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication requests. Please wait a moment.' },
});

function sanitizeNextPath(raw: unknown): string {
  if (typeof raw !== 'string') return '/account';
  const trimmed = raw.trim();
  if (
    trimmed.startsWith('/') &&
    !trimmed.startsWith('//') &&
    !trimmed.includes('\\')
  ) {
    return trimmed;
  }
  return '/account';
}

authRouter.get('/status', (_req, res) => {
  res.json({
    googleOAuthConfigured: isGoogleOAuthEnabled(),
  });
});

authRouter.get('/me', (req, res) => {
  if (!req.isAuthenticated() || !req.user || !req.user.isActive) {
    res.json({ user: null });
    return;
  }

  res.json({
    user: {
      id: req.user.id,
      email: req.user.email,
      name: req.user.name,
      phone: req.user.phone,
      avatarUrl: req.user.avatarUrl,
      role: req.user.role,
    },
  });
});

authRouter.get(
  '/google',
  authLimiter,
  (req: Request, res: Response, next: NextFunction) => {
    if (!isGoogleOAuthEnabled()) {
      res.redirect(`${env.CLIENT_URL}/sign-in?error=oauth_not_configured`);
      return;
    }

    req.session.oauthNext = sanitizeNextPath(req.query.next);
    passport.authenticate('google', {
      scope: ['profile', 'email'],
      prompt: 'select_account',
    })(req, res, next);
  },
);

authRouter.get(
  '/google/callback',
  authLimiter,
  (req: Request, res: Response, next: NextFunction) => {
    if (!isGoogleOAuthEnabled()) {
      res.redirect(`${env.CLIENT_URL}/sign-in?error=oauth_not_configured`);
      return;
    }

    const nextPath = sanitizeNextPath(req.session.oauthNext);

    passport.authenticate(
      'google',
      (
        err: unknown,
        user: Express.User | false | undefined,
        info?: { message?: string },
      ) => {
        if (err) {
          console.error('Google OAuth callback error:', err);
          res.redirect(`${env.CLIENT_URL}/sign-in?error=oauth_failed`);
          return;
        }

        if (!user) {
          const code =
            info?.message === 'account_disabled'
              ? 'account_disabled'
              : 'oauth_failed';
          res.redirect(`${env.CLIENT_URL}/sign-in?error=${code}`);
          return;
        }

        req.session.regenerate((regenErr) => {
          if (regenErr) {
            console.error('Session regenerate error:', regenErr);
            res.redirect(`${env.CLIENT_URL}/sign-in?error=oauth_failed`);
            return;
          }

          req.logIn(user, (loginErr) => {
            if (loginErr) {
              console.error('Session login error:', loginErr);
              res.redirect(`${env.CLIENT_URL}/sign-in?error=oauth_failed`);
              return;
            }

            req.session.save((saveErr) => {
              if (saveErr) {
                console.error('Session save error:', saveErr);
              }
              res.redirect(`${env.CLIENT_URL}${nextPath}`);
            });
          });
        });
      },
    )(req, res, next);
  },
);

authRouter.post('/logout', (req, res, next) => {
  req.logout((logoutErr) => {
    if (logoutErr) {
      next(logoutErr);
      return;
    }
    req.session.destroy((destroyErr) => {
      if (destroyErr) {
        next(destroyErr);
        return;
      }
      res.clearCookie('vasanthi.sid', {
        httpOnly: true,
        sameSite: 'lax',
        secure: env.NODE_ENV === 'production',
      });
      res.json({ message: 'Signed out successfully.' });
    });
  });
});
