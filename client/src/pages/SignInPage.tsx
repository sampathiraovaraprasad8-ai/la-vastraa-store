import { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { formatInr } from '../lib/format';
import { Product } from '../types/store';

interface ShowcaseCard {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  priceInr: number;
  image: string;
}

const FALLBACK_SHOWCASE_SAREES: ShowcaseCard[] = [
  {
    id: 'signin-saree-1',
    slug: 'kumud-silk-saree',
    title: 'Kumud Silk Saree',
    subtitle: 'Royal Maroon Zari',
    priceInr: 24800,
    image: '/images/saree-maroon-kumud.png',
  },
  {
    id: 'signin-saree-2',
    slug: 'sitara-tissue-silk',
    title: 'Sitara Tissue Silk',
    subtitle: 'Champagne Gold',
    priceInr: 21500,
    image: '/images/saree-ivory-sitara.png',
  },
  {
    id: 'signin-saree-3',
    slug: 'madhavi-kanjivaram',
    title: 'Madhavi Kanjivaram',
    subtitle: 'Regal Emerald Silk',
    priceInr: 32000,
    image: '/images/saree-emerald-madhavi.png',
  },
  {
    id: 'signin-saree-4',
    slug: 'gulabi-silk-saree',
    title: 'Gulabi Silk Saree',
    subtitle: 'Rosewood Blush Silk',
    priceInr: 19800,
    image: '/images/saree-rose-gulabi.png',
  },
  {
    id: 'signin-saree-5',
    slug: 'kumud-silk-saree',
    title: 'Lotus Blouse Craft',
    subtitle: 'Hand-Embroidered Back',
    priceInr: 24800,
    image: '/images/hero-couture-lotus-back.jpg',
  },
  {
    id: 'signin-saree-6',
    slug: 'madhavi-kanjivaram',
    title: 'Heirloom Zari Weave',
    subtitle: 'Pure Mulberry Couture',
    priceInr: 32000,
    image: '/images/hero-couture-zari-macro.jpg',
  },
];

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
  const [showcaseSarees, setShowcaseSarees] = useState<ShowcaseCard[]>(
    FALLBACK_SHOWCASE_SAREES,
  );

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

    apiFetch<{ products: Product[] }>('/api/products?sort=newest&limit=8')
      .then((res) => {
        if (!active || !res.products || res.products.length < 4) return;
        const mapped: ShowcaseCard[] = res.products.map((p) => ({
          id: p.id,
          slug: p.slug,
          title: p.title,
          subtitle: p.category?.name ?? p.fabric,
          priceInr: p.priceInr,
          image: p.images[0]?.url ?? '/images/saree-maroon-kumud.png',
        }));
        setShowcaseSarees(mapped);
      })
      .catch(() => {
        // Keep curated fallback showcase cards
      });

    return () => {
      active = false;
    };
  }, []);

  const leftColumnCards = showcaseSarees.filter((_, idx) => idx % 2 === 0);
  const rightColumnCards = showcaseSarees.filter((_, idx) => idx % 2 === 1);

  if (!loading && user) {
    return <Navigate to={safeNext} replace />;
  }

  const googleAuthHref = `/api/auth/google?next=${encodeURIComponent(safeNext)}`;
  const errorText = errorCode ? ERROR_MESSAGES[errorCode] : null;

  return (
    <main className="bg-ivory">
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 lg:grid-cols-[650px_1fr]">
        {/* Left Warm Champagne & Ivory Animated Saree Collection Runway */}
        <div
          className="group/runway relative hidden h-[780px] overflow-hidden border-r border-hairline/70 bg-beige-surface lg:block"
          style={{
            background:
              'radial-gradient(circle at 28% 20%, rgba(251,248,241,0.98) 0%, rgba(242,235,223,0.96) 52%, rgba(232,221,203,0.98) 100%)',
          }}
        >
          {/* Subtle antique-gold & champagne ambient glows */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -left-20 size-80 rounded-full bg-gold/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -bottom-16 size-96 rounded-full bg-maroon/10 blur-3xl"
          />

          {/* Dual counter-scrolling vertical saree columns */}
          <div className="relative z-10 grid h-full grid-cols-2 gap-5 px-7">
            {[
              {
                key: 'l',
                cards: leftColumnCards,
                trackClass: 'la-runway-up',
                offsetClass: '',
              },
              {
                key: 'r',
                cards: rightColumnCards,
                trackClass: 'la-runway-down',
                offsetClass: 'pt-10',
              },
            ].map((col) => (
              <div key={col.key} className={`overflow-hidden ${col.offsetClass}`}>
                <div
                  className={`${col.trackClass} flex flex-col gap-5 pb-5 group-hover/runway:[animation-play-state:paused]`}
                >
                  {[...col.cards, ...col.cards].map((item, idx) => (
                    <Link
                      key={`col-${col.key}-${item.id}-${idx}`}
                      to={`/product/${item.slug}`}
                      className="group relative block aspect-[3/4] w-full shrink-0 overflow-hidden rounded-2xl border border-hairline bg-ivory shadow-[0_18px_38px_rgba(46,34,32,0.14)]"
                    >
                      <img
                        src={item.image}
                        alt={item.title}
                        loading={idx < 3 ? 'eager' : 'lazy'}
                        className="size-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-ink/85 via-ink/35 to-transparent"
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3.5 text-ivory">
                        <p className="text-[9px] font-medium tracking-[0.18em] text-gold uppercase">
                          {item.subtitle}
                        </p>
                        <div className="mt-0.5 flex items-baseline justify-between gap-2">
                          <p className="truncate font-serif text-[17px]">
                            {item.title}
                          </p>
                          <span className="shrink-0 text-[11px] font-medium text-ivory/90">
                            {formatInr(item.priceInr)}
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Warm ivory-champagne edge fades matching storefront background */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-20 h-20 bg-gradient-to-b from-[#f6f1e7] via-[#f6f1e7]/70 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-24 bg-gradient-to-t from-[#eae0cf] via-[#eae0cf]/75 to-transparent"
          />

          {/* Floating frosted brand crest badge */}
          <div className="pointer-events-none absolute inset-x-0 bottom-5 z-30 flex justify-center">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-hairline bg-ivory/90 px-4 py-2 shadow-[0_10px_28px_rgba(46,34,32,0.12)] backdrop-blur-md">
              <img
                src="/images/la-vastraa-logo.png"
                alt=""
                width={26}
                height={25}
                className="size-6 object-contain"
              />
              <span className="font-serif text-[15px] tracking-[0.12em] text-maroon">
                La Vastraa
              </span>
              <span className="text-[9px] font-semibold tracking-[0.18em] text-gold uppercase">
                · Silk Archive
              </span>
            </div>
          </div>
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
