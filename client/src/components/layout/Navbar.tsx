import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Heart,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { ProductSearchBox } from '../product/ProductSearchBox';

const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Shop', to: '/collections' },
  { label: 'Collections', to: '/collections?category=sarees-drapes' },
  { label: 'About Us', to: '/#brand-story' },
  { label: 'Contact', to: '/#footer' },
];

export function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [navSearchQuery, setNavSearchQuery] = useState('');
  const { user } = useAuth();
  const { summary } = useCart();
  const location = useLocation();
  const navigate = useNavigate();

  const drawerRef = useRef<HTMLDialogElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);

  const isActiveLink = (to: string) => {
    if (to === '/') return location.pathname === '/';
    if (to.startsWith('/#')) return false;
    if (to.includes('?')) {
      return `${location.pathname}${location.search}` === to;
    }
    return location.pathname === to && !location.search;
  };

  // Track vertical scroll for subtle mobile & desktop elevation animation
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 18);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const closeDrawer = useCallback(() => {
    const dialog = drawerRef.current;
    const scroller = scrollerRef.current;
    if (!dialog || !dialog.open || !scroller) {
      setMobileMenuOpen(false);
      return;
    }
    setMobileMenuOpen(false);
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
  }, []);

  const openDrawer = useCallback(async () => {
    const dialog = drawerRef.current;
    const scroller = scrollerRef.current;
    if (!dialog || !scroller) return;

    if (!dialog.open) {
      dialog.showModal();
    }

    if (
      typeof CSS !== 'undefined' &&
      !CSS.supports('scroll-initial-target', 'nearest')
    ) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' });
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
    }

    setMobileMenuOpen(true);
    scroller.scrollTo({ left: 0, behavior: 'auto' });
  }, []);

  // Sync IntersectionObserver state for both click dismissal and swipe dismissal
  useEffect(() => {
    const dialog = drawerRef.current;
    const scroller = scrollerRef.current;
    const sheet = sheetRef.current;
    if (!dialog || !scroller || !sheet) return;

    const visibleThreshold = 1 / Math.max(320, window.innerWidth);
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry) return;
        if (entry.intersectionRatio < visibleThreshold && dialog.open) {
          dialog.close();
          setMobileMenuOpen(false);
        } else if (entry.intersectionRatio >= 0.99 && dialog.open) {
          setMobileMenuOpen(true);
        }
      },
      { root: dialog, threshold: [visibleThreshold, 0.99] },
    );

    observer.observe(sheet);

    const handleScrollFallback = () => {
      if (
        typeof CSS !== 'undefined' &&
        !CSS.supports('animation-timeline: scroll()') &&
        sheet.offsetWidth > 0
      ) {
        const ratio = Math.max(
          0,
          Math.min(1, 1 - scroller.scrollLeft / sheet.offsetWidth),
        );
        dialog.style.setProperty('--drawer-backdrop', String(ratio));
      }
    };

    scroller.addEventListener('scroll', handleScrollFallback, { passive: true });
    return () => {
      observer.disconnect();
      scroller.removeEventListener('scroll', handleScrollFallback);
    };
  }, []);

  // Close drawer smoothly if the viewport expands to desktop lg breakpoint
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => {
      if (mq.matches && drawerRef.current?.open) {
        drawerRef.current.close();
        setMobileMenuOpen(false);
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Close drawer and search panel when route changes
  useEffect(() => {
    if (drawerRef.current?.open) {
      closeDrawer();
    }
    setSearchOpen(false);
  }, [location.pathname, location.search, closeDrawer]);

  return (
    <>
      <header
        className={`sticky top-0 z-40 w-full border-b transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          scrolled
            ? 'border-gold/30 bg-ivory/95 shadow-[0_10px_28px_rgba(46,34,32,0.08)] backdrop-blur-md'
            : 'border-hairline/80 bg-ivory'
        }`}
      >
        {/* Announcement Bar (Figma 30px Royal Maroon) */}
        <div
          className={`flex w-full items-center justify-center overflow-hidden bg-maroon px-4 text-center transition-all duration-300 ${
            scrolled ? 'h-[26px] lg:h-[30px]' : 'h-[30px]'
          }`}
        >
          <p className="truncate text-[9px] font-medium tracking-[0.2em] text-ivory uppercase">
            COMPLIMENTARY SHIPPING ON ORDERS ABOVE ₹15,000 &nbsp;·&nbsp; DISCOVER OUR NEW ARRIVALS
          </p>
        </div>

        {/* Main Navigation Bar (Figma 86px Desktop / 66px Mobile, gently compact on mobile scroll) */}
        <div
          className={`mx-auto flex max-w-[1440px] items-center justify-between px-4 transition-all duration-300 sm:px-5 md:px-10 lg:px-[64px] ${
            scrolled ? 'h-[58px] md:h-[78px]' : 'h-[66px] md:h-[86px]'
          }`}
        >
          {/* Animated Morphing Hamburger Button */}
          <button
            type="button"
            onClick={() => {
              if (mobileMenuOpen) {
                closeDrawer();
              } else {
                void openDrawer();
              }
            }}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            className="relative inline-flex size-10 cursor-pointer items-center justify-center rounded-full text-maroon transition-colors duration-200 hover:bg-beige-surface/70 active:scale-90 lg:hidden"
          >
            <span className="relative flex h-4 w-5 flex-col items-start justify-between">
              <span
                className={`la-hamburger-line block h-[1.5px] bg-maroon ${
                  mobileMenuOpen
                    ? 'w-5 translate-y-[7.25px] rotate-45'
                    : 'w-5 translate-y-0 rotate-0'
                }`}
              />
              <span
                className={`la-hamburger-line block h-[1.5px] bg-gold ${
                  mobileMenuOpen
                    ? 'w-0 translate-x-2 opacity-0'
                    : 'w-3.5 opacity-100'
                }`}
              />
              <span
                className={`la-hamburger-line block h-[1.5px] bg-maroon ${
                  mobileMenuOpen
                    ? 'w-5 -translate-y-[7.25px] -rotate-45'
                    : 'w-5 translate-y-0 rotate-0'
                }`}
              />
            </span>
          </button>

          {/* Brand Crest & Wordmark */}
          <Link
            to="/"
            className="group flex items-center gap-2.5 sm:gap-3"
            onClick={() => {
              if (drawerRef.current?.open) closeDrawer();
            }}
          >
            <img
              src="/images/la-vastraa-logo.png"
              alt="La Vastraa emblem"
              width={56}
              height={54}
              className={`w-auto shrink-0 object-contain transition-all duration-300 group-hover:scale-[1.04] ${
                scrolled ? 'h-[40px] md:h-[54px]' : 'h-[46px] md:h-[60px]'
              }`}
            />
            <div className="flex flex-col items-start">
              <span className="font-serif text-[20px] font-semibold leading-none tracking-[0.09em] text-maroon transition-all duration-300 sm:text-[22px] md:text-[29px]">
                LA VASTRAA
              </span>
              <span className="mt-1 hidden items-center gap-1.5 text-[7.5px] font-semibold tracking-[0.26em] text-gold uppercase sm:flex">
                <span className="inline-block h-px w-2.5 bg-gold/70 md:w-3" />
                <span>LAKSHMI VASTRAA</span>
                <span className="inline-block h-px w-2.5 bg-gold/70 md:w-3" />
              </span>
            </div>
          </Link>

          {/* Center Desktop Links */}
          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-8 lg:flex lg:gap-11"
          >
            {NAV_LINKS.map((item) => {
              const active = isActiveLink(item.to);
              const classes = `la-nav-link whitespace-nowrap py-1.5 text-[12px] font-medium tracking-[0.04em] transition-colors duration-200 ${
                active
                  ? 'text-maroon'
                  : 'text-ink hover:text-maroon'
              }`;

              return item.to.startsWith('/#') ? (
                <a
                  key={item.label}
                  href={item.to.slice(1)}
                  data-active={active ? 'true' : 'false'}
                  className={classes}
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.label}
                  to={item.to}
                  data-active={active ? 'true' : 'false'}
                  aria-current={active ? 'page' : undefined}
                  className={classes}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Action Icons */}
          <div className="flex items-center gap-3 text-maroon sm:gap-4 md:gap-5">
            {user?.role === 'ADMIN' && (
              <Link
                to="/admin"
                className="hidden items-center gap-1.5 border border-maroon/30 px-2.5 py-1 text-[10px] font-semibold tracking-[0.14em] text-maroon uppercase transition-colors hover:bg-maroon hover:text-ivory md:inline-flex"
              >
                <ShieldCheck size={13} strokeWidth={1.7} />
                <span>Admin</span>
              </Link>
            )}
            <button
              type="button"
              aria-label={searchOpen ? 'Close catalog search' : 'Search catalog'}
              aria-expanded={searchOpen}
              aria-controls="navbar-search-panel"
              onClick={() => {
                if (drawerRef.current?.open) closeDrawer();
                setSearchOpen((prev) => !prev);
              }}
              className={`inline-flex size-8 cursor-pointer items-center justify-center rounded-full transition-all duration-200 active:scale-90 ${
                searchOpen
                  ? 'bg-maroon text-ivory'
                  : 'hover:bg-beige-surface/70'
              }`}
            >
              {searchOpen ? (
                <X size={17} strokeWidth={1.6} />
              ) : (
                <Search size={18} strokeWidth={1.5} />
              )}
            </button>
            <Link
              to={user ? '/account?tab=wishlist' : '/sign-in?next=/account'}
              aria-label="Wishlist"
              className="hidden size-8 items-center justify-center rounded-full transition-all duration-200 hover:bg-beige-surface/70 active:scale-90 md:inline-flex"
            >
              <Heart size={18} strokeWidth={1.5} />
            </Link>
            <Link
              to={user ? '/account' : '/sign-in'}
              aria-label={user ? `My account (${user.name})` : 'Sign in'}
              className="inline-flex h-8 items-center gap-1.5 rounded-full px-1.5 transition-all duration-200 hover:bg-beige-surface/70 active:scale-90"
            >
              <User size={18} strokeWidth={1.5} />
              {user && (
                <span className="hidden max-w-[90px] truncate text-[11px] font-medium text-ink xl:inline">
                  {user.name.split(' ')[0]}
                </span>
              )}
            </Link>
            <Link
              to="/cart"
              aria-label={`Shopping bag (${summary.itemCount} items)`}
              className="relative inline-flex h-8 items-center rounded-full px-1.5 transition-all duration-200 hover:bg-beige-surface/70 active:scale-90"
            >
              <ShoppingBag size={18} strokeWidth={1.5} />
              {summary.itemCount > 0 && (
                <span
                  key={summary.itemCount}
                  className="la-badge-pop ml-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-maroon px-1 text-[10px] font-semibold leading-[18px] text-ivory"
                >
                  {summary.itemCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* Expandable Live Database Search Bar */}
        {searchOpen && (
          <div
            id="navbar-search-panel"
            className="la-search-slide border-t border-hairline/80 bg-ivory-soft/95 px-4 py-3.5 backdrop-blur-md sm:px-6 lg:px-[64px]"
          >
            <div className="mx-auto max-w-[680px]">
              <ProductSearchBox
                variant="navbar"
                autoFocus
                value={navSearchQuery}
                onChange={setNavSearchQuery}
                onSelectProduct={() => {
                  setSearchOpen(false);
                }}
                onSubmitSearch={(query) => {
                  setSearchOpen(false);
                  navigate(
                    query
                      ? `/collections?search=${encodeURIComponent(query)}`
                      : '/collections',
                  );
                }}
              />
            </div>
          </div>
        )}
      </header>

      {/* Top-Layer Swipeable Animated Mobile Navigation Drawer */}
      <dialog
        ref={drawerRef}
        id="mobile-nav-drawer"
        aria-label="Mobile navigation drawer"
        data-open={mobileMenuOpen ? 'true' : 'false'}
        className="la-drawer lg:hidden"
        onClick={(e) => {
          if (sheetRef.current && !sheetRef.current.contains(e.target as Node)) {
            closeDrawer();
          }
        }}
        onCancel={(e) => {
          if (e.cancelable) {
            e.preventDefault();
            closeDrawer();
          }
        }}
      >
        <div ref={scrollerRef} className="la-drawer-scroller">
          <nav
            ref={sheetRef}
            aria-label="Mobile navigation"
            className="la-drawer-sheet border-r border-gold/25 bg-ivory text-ink shadow-[24px_0_60px_rgba(46,34,32,0.22)]"
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-hairline px-6 py-5">
              <Link
                to="/"
                onClick={closeDrawer}
                className="flex items-center gap-2.5"
              >
                <img
                  src="/images/la-vastraa-logo.png"
                  alt="La Vastraa emblem"
                  width={42}
                  height={40}
                  className="h-10 w-auto object-contain"
                />
                <div>
                  <p className="font-serif text-[20px] font-semibold leading-none tracking-[0.08em] text-maroon">
                    LA VASTRAA
                  </p>
                  <p className="mt-1 text-[7px] font-semibold tracking-[0.24em] text-gold uppercase">
                    LAKSHMI VASTRAA
                  </p>
                </div>
              </Link>

              <button
                type="button"
                autoFocus
                onClick={closeDrawer}
                aria-label="Close navigation menu"
                className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-hairline text-maroon transition-all duration-200 hover:border-maroon hover:bg-maroon hover:text-ivory active:scale-90"
              >
                <X size={17} strokeWidth={1.6} />
              </button>
            </div>

            {/* Staggered Animated Navigation Links & Boutique Quick Actions */}
            <div className="flex flex-col justify-between px-6 py-7">
              <div>
                <p className="mb-4 text-[9px] font-semibold tracking-[0.22em] text-gold uppercase">
                  EXPLORE THE ATELIER
                </p>
                <ul className="divide-y divide-hairline/70">
                  {NAV_LINKS.map((item, idx) => {
                    const active = isActiveLink(item.to);
                    const delay = `${70 + idx * 55}ms`;
                    const rowClass = `group flex items-center justify-between py-3.5 text-[21px] font-serif transition-colors ${
                      active
                        ? 'font-medium text-maroon'
                        : 'text-ink hover:text-maroon'
                    }`;

                    return (
                      <li
                        key={item.label}
                        className="la-drawer-item"
                        style={{ transitionDelay: mobileMenuOpen ? delay : '0ms' }}
                      >
                        {item.to.startsWith('/#') ? (
                          <a
                            href={item.to.slice(1)}
                            onClick={closeDrawer}
                            className={rowClass}
                          >
                            <span>{item.label}</span>
                            <ArrowRight
                              size={15}
                              strokeWidth={1.5}
                              className="text-gold opacity-70 transition-transform duration-300 group-hover:translate-x-1 group-hover:opacity-100"
                            />
                          </a>
                        ) : (
                          <Link
                            to={item.to}
                            aria-current={active ? 'page' : undefined}
                            onClick={closeDrawer}
                            className={rowClass}
                          >
                            <span className="flex items-center gap-2.5">
                              {active && (
                                <span
                                  aria-hidden="true"
                                  className="inline-block h-1.5 w-1.5 rounded-full bg-gold"
                                />
                              )}
                              <span>{item.label}</span>
                            </span>
                            <ArrowRight
                              size={15}
                              strokeWidth={1.5}
                              className="text-gold opacity-70 transition-transform duration-300 group-hover:translate-x-1 group-hover:opacity-100"
                            />
                          </Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Account, Wishlist, Bag & Admin Quick Links */}
              <div
                className="la-drawer-item mt-8 space-y-2.5 border-t border-hairline pt-6"
                style={{ transitionDelay: mobileMenuOpen ? '360ms' : '0ms' }}
              >
                <Link
                  to={user ? '/account?tab=wishlist' : '/sign-in?next=/account'}
                  onClick={closeDrawer}
                  className="flex items-center justify-between border border-hairline bg-white/70 px-4 py-3 text-[11px] font-semibold tracking-[0.14em] text-ink uppercase transition-colors hover:border-maroon hover:text-maroon"
                >
                  <span className="flex items-center gap-2.5">
                    <Heart size={14} strokeWidth={1.6} className="text-maroon" />
                    Wishlist
                  </span>
                  <ArrowRight size={13} />
                </Link>

                <Link
                  to={user ? '/account' : '/sign-in'}
                  onClick={closeDrawer}
                  className="flex items-center justify-between border border-hairline bg-white/70 px-4 py-3 text-[11px] font-semibold tracking-[0.14em] text-ink uppercase transition-colors hover:border-maroon hover:text-maroon"
                >
                  <span className="flex items-center gap-2.5">
                    <User size={14} strokeWidth={1.6} className="text-maroon" />
                    {user ? `${user.name.split(' ')[0]} · My Account` : 'Sign In / Join'}
                  </span>
                  <ArrowRight size={13} />
                </Link>

                <Link
                  to="/cart"
                  onClick={closeDrawer}
                  className="flex items-center justify-between bg-maroon px-4 py-3 text-[11px] font-semibold tracking-[0.16em] text-ivory uppercase transition-colors hover:bg-maroon/90"
                >
                  <span className="flex items-center gap-2.5">
                    <ShoppingBag size={14} strokeWidth={1.6} />
                    Shopping Bag
                  </span>
                  <span className="rounded-full bg-gold/25 px-2 py-0.5 text-[10px]">
                    {summary.itemCount}
                  </span>
                </Link>

                {user?.role === 'ADMIN' && (
                  <Link
                    to="/admin"
                    onClick={closeDrawer}
                    className="flex items-center justify-between border border-maroon/40 bg-beige-surface px-4 py-3 text-[11px] font-semibold tracking-[0.14em] text-maroon uppercase transition-colors hover:bg-maroon hover:text-ivory"
                  >
                    <span className="flex items-center gap-2.5">
                      <ShieldCheck size={14} strokeWidth={1.7} />
                      Admin Console
                    </span>
                    <ArrowRight size={13} />
                  </Link>
                )}
              </div>
            </div>

            {/* Editorial Footer Tagline */}
            <div className="border-t border-hairline bg-beige-surface/60 px-6 py-4">
              <p className="text-[11px] leading-relaxed text-muted">
                A celebration of heritage, made for the moments that matter.
              </p>
            </div>
          </nav>
        </div>
      </dialog>
    </>
  );
}
