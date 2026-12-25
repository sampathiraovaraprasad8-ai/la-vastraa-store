import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { prisma } from './db.js';
import { env } from './env.js';

export function isGoogleOAuthEnabled(): boolean {
  return Boolean(
    env.GOOGLE_CLIENT_ID.trim() && env.GOOGLE_CLIENT_SECRET.trim(),
  );
}

export function configurePassport(): void {
  passport.serializeUser((user, done) => {
    done(null, user.id);
  });

  passport.deserializeUser(async (id: string, done) => {
    try {
      const user = await prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          email: true,
          name: true,
          phone: true,
          avatarUrl: true,
          role: true,
          isActive: true,
        },
      });

      if (!user || !user.isActive) {
        done(null, false);
        return;
      }

      done(null, user);
    } catch (err) {
      done(err);
    }
  });

  if (!isGoogleOAuthEnabled()) {
    return;
  }

  passport.use(
    new GoogleStrategy(
      {
        clientID: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        callbackURL: env.GOOGLE_CALLBACK_URL,
        state: true,
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const verifiedEmail =
            profile.emails?.find((e) => e.verified === true)?.value ??
            (profile._json?.email_verified === true
              ? profile._json.email
              : undefined);
          const email = verifiedEmail?.trim().toLowerCase();

          if (!email) {
            done(new Error('Google account did not return a verified email.'));
            return;
          }

          const isConfiguredAdmin = env.adminEmailList.includes(email);
          const displayName =
            profile.displayName?.trim() || email.split('@')[0] || 'Guest';
          const avatarUrl = profile.photos?.[0]?.value ?? null;

          const existing = await prisma.user.findFirst({
            where: {
              OR: [{ googleId: profile.id }, { email }],
            },
          });

          if (existing && !existing.isActive) {
            done(null, false, { message: 'account_disabled' });
            return;
          }

          const user = existing
            ? await prisma.user.update({
                where: { id: existing.id },
                data: {
                  googleId: existing.googleId ?? profile.id,
                  name: existing.name || displayName,
                  avatarUrl: avatarUrl ?? existing.avatarUrl,
                  role: isConfiguredAdmin ? 'ADMIN' : existing.role,
                },
                select: {
                  id: true,
                  email: true,
                  name: true,
                  phone: true,
                  avatarUrl: true,
                  role: true,
                  isActive: true,
                },
              })
            : await prisma.user.create({
                data: {
                  googleId: profile.id,
                  email,
                  name: displayName,
                  avatarUrl,
                  role: isConfiguredAdmin ? 'ADMIN' : 'CUSTOMER',
                },
                select: {
                  id: true,
                  email: true,
                  name: true,
                  phone: true,
                  avatarUrl: true,
                  role: true,
                  isActive: true,
                },
              });

          done(null, user);
        } catch (err) {
          done(err as Error);
        }
      },
    ),
  );
}
