import { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';

const ERROR_MESSAGES: Record<string, string> = {
  oauth_failed:
    'Google sign-in could not be completed. Please try again.',
  account_disabled:
    'This account has been deactivated. Please contact La Vastraa support.',
  oauth_not_configured:
    'Google OAuth credentials are not configured in .env yet (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).',
};

export function SignInPage() {
  const { user, loading } = useAuth();
  const [searchParams] = useSearchParams();
  const [oauthConfigured, setOauthConfigured] = useState<boolean | null>(null);

  const rawNext = searchParams.get('next') ?? '/account';
  const safeNext =
    rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/account';
  const errorCode = searchParams.get('error');

  useEffect(() => {
    let active = true;
    apiFetch<{ googleOAuthConfigured: boolean }>('/api/auth/status')
      .then((res) => {
        if (active) setOauthConfigured(res.googleOAuthConfigured);
      })
      .catch(() => {
        if (active) setOauthConfigured(null);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!loading && user) {
    return <Navigate to={safeNext} replace />;
  }

  const googleAuthHref = `/api/auth/google?next=${encodeURIComponent(safeNext)}`;
  const errorText = errorCode ? ERROR_MESSAGES[errorCode] : null;

  return (
    <main className="bg-ivory">
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 lg:grid-cols-[650px_1fr]">
        {/* Left Editorial Photo (Figma 06 Sign in) */}
        <div className="hidden min-h-[760px] bg-beige-surface lg:block">
          <img
            src="/images/saree-ivory-sitara.png"
            alt="Sitara Ivory Silk Saree editorial portrait"
            width={650}
            height={884}
            className="size-full object-cover object-top"
          />
        </div>

        {/* Right Sign-In Column */}
        <div className="flex flex-col justify-center px-6 py-14 sm:px-12 md:px-20 lg:px-24 lg:py-20">
          <div className="mx-auto w-full max-w-[480px]">
            <p className="vasanthi-eyebrow">WELCOME TO LA VASTRAA</p>
            <h1 className="mt-3 font-serif text-[38px] font-normal leading-[1.08] text-ink md:text-[50px]">
              A more personal
              <br />
              La Vastraa experience
            </h1>
            <p className="mt-4 text-[14px] leading-relaxed text-muted">
              Sign in to follow your orders, save your favourites and enjoy a
              more seamless experience.
            </p>

            {errorText && (
              <div
                role="alert"
                className="mt-6 border border-maroon/40 bg-beige-surface px-4 py-3 text-[12px] leading-relaxed text-maroon"
              >
                {errorText}
              </div>
            )}

            {oauthConfigured === false && !errorText && (
              <div
                role="status"
                className="mt-6 border border-gold/50 bg-beige-surface px-4 py-3 text-[12px] leading-relaxed text-ink"
              >
                Google OAuth is waiting for{' '}
                <code className="font-mono text-[11px]">GOOGLE_CLIENT_ID</code>{' '}
                and{' '}
                <code className="font-mono text-[11px]">
                  GOOGLE_CLIENT_SECRET
                </code>{' '}
                in your root <code className="font-mono text-[11px]">.env</code>.
              </div>
            )}

            {/* Primary Google OAuth 2.0 Trigger */}
            <a
              href={googleAuthHref}
              className="mt-8 flex h-[54px] w-full items-center justify-center gap-3 border border-hairline bg-white px-5 text-[11px] font-semibold tracking-[0.16em] text-ink uppercase transition-colors hover:border-maroon"
            >
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                className="shrink-0"
              >
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>CONTINUE WITH GOOGLE</span>
            </a>

            {/* OR Divider */}
            <div className="my-7 flex items-center gap-4">
              <div className="h-px flex-1 bg-hairline" />
              <span className="text-[10px] font-medium tracking-[0.18em] text-muted uppercase">
                OR
              </span>
              <div className="h-px flex-1 bg-hairline" />
            </div>

            {/* Email Sign-In UI (Preserved as future feature per roadmap — disabled) */}
            <form
              onSubmit={(e) => e.preventDefault()}
              aria-labelledby="email-coming-soon-heading"
              className="opacity-70"
            >
              <div className="flex items-center justify-between">
                <label
                  htmlFor="signin-email"
                  id="email-coming-soon-heading"
                  className="text-[10px] font-semibold tracking-[0.16em] text-ink uppercase"
                >
                  EMAIL ADDRESS
                </label>
                <span className="text-[9px] font-semibold tracking-[0.14em] text-gold uppercase">
                  COMING SOON
                </span>
              </div>
              <input
                id="signin-email"
                name="email"
                type="email"
                autoComplete="username"
                spellCheck={false}
                disabled
                placeholder="you@example.com"
                className="mt-2 h-[52px] w-full cursor-not-allowed border border-hairline bg-white px-4 text-[12px] text-ink placeholder:text-muted"
              />
              <button
                type="submit"
                disabled
                className="mt-4 flex h-[52px] w-full cursor-not-allowed items-center justify-center bg-maroon/55 text-[10px] font-semibold tracking-[0.18em] text-white uppercase"
              >
                CONTINUE WITH EMAIL · COMING SOON
              </button>
            </form>

            <p className="mt-6 text-[11px] leading-relaxed text-muted">
              By continuing, you agree to our Terms of Service and Privacy
              Policy. Email sign-in will be introduced in a future update; please
              use Google Sign-In above.
            </p>

            <div className="mt-8">
              <Link
                to="/collections"
                className="text-[10px] font-semibold tracking-[0.18em] text-maroon uppercase hover:opacity-75"
              >
                ← &nbsp;RETURN TO SHOP
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
