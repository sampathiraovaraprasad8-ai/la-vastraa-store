import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatInr } from '../../lib/format';
import { Product } from '../../types/store';

interface WheelSaree {
  id: string;
  slug: string;
  title: string;
  categoryName: string;
  badge?: string | null;
  fabric: string;
  description: string;
  priceInr: number;
  image: string;
  alt: string;
}

const FALLBACK_SAREE_WHEEL: WheelSaree[] = [
  {
    id: 'fan-fallback-1',
    slug: 'kumud-silk-saree',
    title: 'Kumud Silk Saree',
    categoryName: 'The Heirloom Edit',
    badge: 'SIGNATURE DRAPE',
    fabric: '100% Pure Mulberry Silk',
    description:
      'A rich royal maroon silk drape woven with antique-gold floral motifs and paired with an heirloom lotus embroidery blouse.',
    priceInr: 24800,
    image: '/images/saree-maroon-kumud.png',
    alt: 'Kumud Silk Saree in Royal Maroon',
  },
  {
    id: 'fan-fallback-2',
    slug: 'sitara-tissue-silk',
    title: 'Sitara Tissue Silk',
    categoryName: 'The Heirloom Edit',
    badge: 'TISSUE ORGANZA',
    fabric: '100% Tissue Mulberry Silk',
    description:
      'Luminous champagne ivory tissue silk illuminated with fine antique gold zari borders for understated daytime elegance.',
    priceInr: 21500,
    image: '/images/saree-ivory-sitara.png',
    alt: 'Sitara Tissue Silk Saree in Champagne Ivory',
  },
  {
    id: 'fan-fallback-3',
    slug: 'madhavi-kanjivaram',
    title: 'Madhavi Kanjivaram',
    categoryName: 'Silks of the South',
    badge: 'BESTSELLER',
    fabric: '100% Kanjivaram Mulberry Silk',
    description:
      'Regal emerald Kanjivaram silk woven by master artisans with traditional temple motifs and a broad gold-dipped pallu.',
    priceInr: 32000,
    image: '/images/saree-emerald-madhavi.png',
    alt: 'Madhavi Kanjivaram Silk Saree in Emerald',
  },
  {
    id: 'fan-fallback-4',
    slug: 'gulabi-silk-saree',
    title: 'Gulabi Silk Saree',
    categoryName: 'The Occasion Edit',
    badge: 'NEW ARRIVAL',
    fabric: '100% Pure Katan Silk',
    description:
      'Soft rosewood pink handwoven silk adorned with delicate gold floral buttis and a shimmering heirloom pallu.',
    priceInr: 19800,
    image: '/images/saree-rose-gulabi.png',
    alt: 'Gulabi Silk Saree in Rosewood Pink',
  },
  {
    id: 'fan-fallback-5',
    slug: 'chandrika-silk-saree',
    title: 'Chandrika Silk Saree',
    categoryName: 'The Heirloom Edit',
    badge: 'NEW ARRIVAL',
    fabric: '100% Pure Mulberry Silk',
    description:
      'Warm ivory and antique-gold woven silk saree crafted with subtle geometric borders for intimate wedding rituals.',
    priceInr: 26500,
    image: '/images/hero-couture-lotus-back.jpg',
    alt: 'Chandrika Silk Saree lotus blouse detail',
  },
  {
    id: 'fan-fallback-6',
    slug: 'vana-heritage-silk',
    title: 'Vana Heritage Silk',
    categoryName: 'Kanjivaram Classics',
    badge: 'NEW ARRIVAL',
    fabric: '100% Kanjivaram Silk',
    description:
      'Deep forest emerald silk paired with richly detailed zari border motifs inspired by classical South Indian temples.',
    priceInr: 28900,
    image: '/images/hero-couture-silhouette.jpg',
    alt: 'Vana Heritage Silk Saree editorial drape',
  },
];

const MAX_WHEEL_SAREES = 8;
const WHEEL_SLOT_OFFSETS = [-4, -3, -2, -1, 0, 1, 2, 3, 4] as const;

export function HeroShowcase() {
  const navigate = useNavigate();
  const wheelStageRef = useRef<HTMLDivElement | null>(null);
  const wheelLockUntilRef = useRef<number>(0);
  const wheelDeltaAccumRef = useRef<number>(0);
  const touchStartXRef = useRef<number | null>(null);
  const openTimerRef = useRef<number | null>(null);

  const [sarees, setSarees] = useState<WheelSaree[]>(FALLBACK_SAREE_WHEEL);
  const [activeStep, setActiveStep] = useState(0);
  const [openingKey, setOpeningKey] = useState<string | null>(null);
  const [heroVisible, setHeroVisible] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false,
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );

  // Fetch newly added & new-arrival sarees live from PostgreSQL
  useEffect(() => {
    let active = true;
    apiFetch<{ products: Product[] }>(`/api/products?sort=newest&limit=${MAX_WHEEL_SAREES}`)
      .then((res) => {
        if (!active || !res.products || res.products.length === 0) return;
        const mapped: WheelSaree[] = res.products.slice(0, MAX_WHEEL_SAREES).map((p) => ({
          id: p.id,
          slug: p.slug,
          title: p.title,
          categoryName: p.category?.name ?? 'LA VASTRAA',
          badge: p.badge ?? (p.isNewArrival ? 'NEW ARRIVAL' : null),
          fabric: p.fabric,
          description: p.description,
          priceInr: p.priceInr,
          image: p.images[0]?.url ?? '/images/saree-maroon-kumud.png',
          alt: p.images[0]?.altText ?? p.title,
        }));
        setSarees(mapped);
        setActiveStep(0);
      })
      .catch(() => {
        // Retain fallback showcase sarees
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const id = requestAnimationFrame(() => setHeroVisible(true));
    return () => {
      cancelAnimationFrame(id);
      if (openTimerRef.current !== null) {
        window.clearTimeout(openTimerRef.current);
      }
    };
  }, []);

  const visibleSarees = sarees.slice(0, MAX_WHEEL_SAREES);
  const totalSarees = visibleSarees.length;
  const normalizedActive = ((activeStep % totalSarees) + totalSarees) % totalSarees;
  const current = visibleSarees[normalizedActive] ?? visibleSarees[0];

  const spinNext = useCallback(() => {
    if (openingKey) return;
    setActiveStep((prev) => prev + 1);
  }, [openingKey]);

  const spinPrev = useCallback(() => {
    if (openingKey) return;
    setActiveStep((prev) => prev - 1);
  }, [openingKey]);

  const openSareeWithAnimation = useCallback(
    (item: WheelSaree, slotKey: string) => {
      if (openingKey) return;
      if (prefersReducedMotion) {
        navigate(`/product/${item.slug}`);
        return;
      }
      setOpeningKey(slotKey);
      openTimerRef.current = window.setTimeout(() => {
        navigate(`/product/${item.slug}`);
      }, 390);
    },
    [navigate, openingKey, prefersReducedMotion],
  );

  // Non-passive wheel listener over the arc: seamless unlimited looping in both directions
  useEffect(() => {
    const el = wheelStageRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      if (totalSarees <= 1 || openingKey) return;
      const absY = Math.abs(e.deltaY);
      const absX = Math.abs(e.deltaX);
      const primaryDelta = absY >= absX ? e.deltaY : e.deltaX;
      if (Math.abs(primaryDelta) < 4) return;

      e.preventDefault();
      const now = Date.now();
      if (now < wheelLockUntilRef.current) return;

      wheelDeltaAccumRef.current += primaryDelta;
      if (Math.abs(wheelDeltaAccumRef.current) >= 24) {
        const direction = wheelDeltaAccumRef.current > 0 ? 1 : -1;
        wheelDeltaAccumRef.current = 0;
        wheelLockUntilRef.current = now + 155;
        if (direction > 0) spinNext();
        else spinPrev();
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [openingKey, spinNext, spinPrev, totalSarees]);

  return (
    <section
      aria-label="New Arrivals Saree Fan Wheel"
      className="hero-reveal-root relative w-full overflow-hidden border-b border-hairline bg-[#eae0cf] text-ink"
      data-visible={heroVisible ? 'true' : 'false'}
    >
      {/* Warm Champagne & Ivory Editorial Backdrop Matching Website Palette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <img
          src="/images/hero-couture-silhouette.jpg"
          alt=""
          className="size-full scale-105 object-cover object-center opacity-[0.14]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 34%, rgba(251,248,241,0.92) 0%, rgba(233,222,205,0.88) 56%, rgba(223,208,184,0.96) 100%)',
          }}
        />
      </div>

      {/* Expanding ivory transition veil when opening a clicked saree */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-50 bg-ivory transition-opacity duration-350 ${
          openingKey ? 'opacity-90' : 'opacity-0'
        }`}
      />

      <div
        className={`relative z-10 mx-auto flex max-w-[1440px] flex-col items-center px-4 pt-8 pb-11 transition-opacity duration-300 sm:px-8 md:pt-10 md:pb-12 ${
          openingKey ? 'opacity-20' : 'opacity-100'
        }`}
      >
        {/* Dynamic Centered Editorial Headline & Details for Each Active Saree */}
        <div
          key={current.id}
          className="vasanthi-panel-enter mx-auto max-w-[840px] text-center"
        >
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <p className="vasanthi-eyebrow text-maroon">
              {current.categoryName}
            </p>
            {current.badge && (
              <span className="border border-gold/60 bg-ivory px-2.5 py-0.5 text-[9px] font-semibold tracking-[0.16em] text-maroon uppercase">
                {current.badge}
              </span>
            )}
          </div>

          <h1 className="mt-2.5 line-clamp-2 font-serif text-[28px] font-normal leading-[1.1] tracking-[-0.01em] text-ink sm:text-[38px] md:text-[46px]">
            {current.title}
          </h1>

          <p className="mt-1.5 font-serif text-[18px] italic text-maroon sm:text-[21px]">
            {current.fabric} &nbsp;·&nbsp; {formatInr(current.priceInr)}
          </p>

          <p className="mx-auto mt-2.5 line-clamp-2 max-w-[560px] text-[13px] leading-relaxed text-muted md:text-[14px]">
            {current.description}
          </p>
        </div>

        {/* Wide Fanned Semi-Circular Saree Wheel Stage */}
        <div
          ref={wheelStageRef}
          onTouchStart={(e) => {
            touchStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            const startX = touchStartXRef.current;
            const endX = e.changedTouches[0]?.clientX ?? null;
            touchStartXRef.current = null;
            if (startX === null || endX === null) return;
            const diff = startX - endX;
            if (Math.abs(diff) > 35) {
              if (diff > 0) spinNext();
              else spinPrev();
            }
          }}
          className="relative mt-6 flex h-[340px] w-full items-start justify-center select-none sm:h-[385px] md:mt-8 md:h-[410px]"
        >
          {WHEEL_SLOT_OFFSETS.map((slotOffset) => {
            const slotStep = activeStep + slotOffset;
            const sareeIdx = ((slotStep % totalSarees) + totalSarees) % totalSarees;
            const item = visibleSarees[sareeIdx];
            if (!item) return null;

            const slotKey = String(slotStep);
            const absSlot = Math.abs(slotOffset);
            const isVisibleArc = absSlot <= (isMobile ? 2 : 3);
            const isCenter = slotOffset === 0;
            const isOpeningThis = openingKey === slotKey;

            // Fan geometry matching a wide gentle wheel arc
            const angleDeg = slotOffset * (isMobile ? 14 : 15.5);
            const angleRad = (angleDeg * Math.PI) / 180;
            const radius = isMobile ? 430 : 720;
            const tx = Math.sin(angleRad) * radius;
            const ty = (1 - Math.cos(angleRad)) * radius * (isMobile ? 0.9 : 0.85);
            const scale = isCenter
              ? 1
              : absSlot === 1
                ? 0.9
                : absSlot === 2
                  ? 0.82
                  : absSlot === 3
                    ? 0.74
                    : 0.66;
            const opacity = !isVisibleArc
              ? 0
              : isCenter
                ? 1
                : absSlot === 1
                  ? 0.96
                  : absSlot === 2
                    ? 0.88
                    : 0.72;
            const zIndex = isVisibleArc ? 30 - Math.round(absSlot * 6) : 0;

            return (
              <button
                key={slotKey}
                type="button"
                aria-hidden={!isVisibleArc}
                tabIndex={isVisibleArc ? 0 : -1}
                onClick={() => {
                  if (!isVisibleArc) return;
                  if (isCenter) {
                    openSareeWithAnimation(item, slotKey);
                  } else {
                    setActiveStep((prev) => prev + slotOffset);
                  }
                }}
                aria-label={
                  isCenter
                    ? `Open ${item.title}`
                    : `Bring ${item.title} to center`
                }
                className={`group absolute top-2 cursor-pointer overflow-hidden rounded-xl border bg-ivory text-left shadow-[0_22px_50px_rgba(46,34,32,0.18)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isCenter
                    ? 'h-[260px] w-[195px] border-maroon/40 ring-2 ring-gold/55 sm:h-[290px] sm:w-[220px] md:h-[315px] md:w-[240px]'
                    : 'h-[235px] w-[178px] border-hairline hover:border-gold sm:h-[265px] sm:w-[200px] md:h-[285px] md:w-[218px]'
                } ${!isVisibleArc ? 'pointer-events-none' : ''} ${
                  isOpeningThis ? 'la-wheel-card-opening z-50' : ''
                }`}
                style={{
                  zIndex: isOpeningThis ? 60 : zIndex,
                  opacity: openingKey && !isOpeningThis ? 0 : opacity,
                  transform: isOpeningThis
                    ? undefined
                    : `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${angleDeg}deg) scale(${scale})`,
                }}
              >
                <img
                  src={item.image}
                  alt={item.alt}
                  loading={absSlot <= 2 ? 'eager' : 'lazy'}
                  className={`size-full object-cover object-top transition-transform duration-700 ease-out ${
                    isCenter ? 'group-hover:scale-[1.06]' : ''
                  }`}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-ink/75 via-ink/25 to-transparent"
                />
                {isCenter && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 px-3.5 pb-3 text-center">
                    <p className="truncate font-serif text-[16px] text-ivory">
                      {item.title}
                    </p>
                    <p className="text-[10px] font-medium tracking-[0.12em] text-gold">
                      {formatInr(item.priceInr)}
                    </p>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Centered Pill CTA + Unlimited Wheel Controls matching Webpage Palette */}
        <div className="relative z-20 -mt-3 flex flex-col items-center gap-4 text-center md:-mt-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={spinPrev}
              aria-label="Spin wheel left"
              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-hairline bg-ivory/90 text-maroon transition-colors hover:border-maroon hover:bg-maroon hover:text-ivory"
            >
              <ChevronLeft size={16} strokeWidth={1.6} />
            </button>

            <button
              type="button"
              onClick={() => openSareeWithAnimation(current, String(activeStep))}
              className="cursor-pointer rounded-full border border-maroon bg-maroon px-8 py-2.5 text-[11px] font-medium tracking-[0.16em] text-ivory uppercase shadow-sm transition-all duration-300 hover:bg-maroon-hover"
            >
              Shop Now
            </button>

            <button
              type="button"
              onClick={spinNext}
              aria-label="Spin wheel right"
              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-hairline bg-ivory/90 text-maroon transition-colors hover:border-maroon hover:bg-maroon hover:text-ivory"
            >
              <ChevronRight size={16} strokeWidth={1.6} />
            </button>
          </div>

          <p className="text-[10px] font-medium tracking-[0.18em] text-muted uppercase">
            {String(normalizedActive + 1).padStart(2, '0')} /{' '}
            {String(totalSarees).padStart(2, '0')} &nbsp;·&nbsp; Scroll over
            cards to spin &nbsp;·&nbsp; Click saree to open
          </p>
        </div>
      </div>
    </section>
  );
}
