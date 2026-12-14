import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Hero3DSequence } from '../components/hero/Hero3DSequence';
import { ProductCard } from '../components/product/ProductCard';
import { ScrollReveal } from '../components/ui/ScrollReveal';
import { apiFetch } from '../lib/api';
import { Product } from '../types/store';

const FEATURED_COLLECTIONS = [
  {
    title: 'The Heirloom Edit',
    image: '/images/saree-ivory-sitara.png',
    slug: 'heirloom-edit',
  },
  {
    title: 'Silks of the South',
    image: '/images/saree-emerald-madhavi.png',
    slug: 'silks-of-the-south',
  },
  {
    title: 'The Occasion Edit',
    image: '/images/saree-rose-gulabi.png',
    slug: 'occasion-edit',
  },
];

export function HomePage() {
  const [bestsellers, setBestsellers] = useState<Product[]>([]);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<string | null>(null);
  const [newsletterError, setNewsletterError] = useState<string | null>(null);
  const [submittingNewsletter, setSubmittingNewsletter] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<{ products: Product[] }>('/api/products?bestseller=true&limit=4')
      .then((res) => {
        if (active) setBestsellers(res.products);
      })
      .catch(() => {
        // Silent fallback if backend not running
      });
    return () => {
      active = false;
    };
  }, []);

  const scrollToHero = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsletterStatus(null);
    setNewsletterError(null);
    if (!newsletterEmail.trim()) return;

    setSubmittingNewsletter(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: newsletterEmail.trim() }),
      });
      setNewsletterStatus(res.message);
      setNewsletterEmail('');
    } catch (err: unknown) {
      setNewsletterError(
        err instanceof Error ? err.message : 'Unable to subscribe right now.',
      );
    } finally {
      setSubmittingNewsletter(false);
    }
  };

  return (
    <main>
      {/* 1. Pinned 240-Frame 360° Scroll-Controlled Hero + Synchronized Zoom */}
      <Hero3DSequence />

      {/* 2. Service Promises Strip */}
      <section
        aria-label="La Vastraa service promises"
        className="border-y border-hairline/70 bg-beige-surface py-7"
      >
        <ScrollReveal>
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-center gap-x-8 gap-y-2 px-6 text-center text-[10px] font-medium tracking-[0.2em] text-muted uppercase">
            <span>HANDCRAFTED WITH CARE</span>
            <span aria-hidden="true" className="text-gold">
              ·
            </span>
            <span>COMPLIMENTARY SHIPPING ABOVE ₹15,000</span>
            <span aria-hidden="true" className="text-gold">
              ·
            </span>
            <span>SECURE CHECKOUT</span>
          </div>
        </ScrollReveal>
      </section>

      {/* 3. Featured Collections */}
      <section className="bg-ivory py-14 md:py-20">
        <div className="mx-auto max-w-[1440px] px-6 md:px-[72px]">
          <ScrollReveal>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="vasanthi-eyebrow">CURATED FOR YOU</p>
                <h2 className="mt-2 font-serif text-[36px] font-normal leading-tight text-ink md:text-[48px]">
                  The collections
                </h2>
              </div>
              <Link
                to="/collections"
                className="text-[11px] font-semibold tracking-[0.16em] text-maroon uppercase transition-opacity hover:opacity-75"
              >
                VIEW ALL COLLECTIONS &nbsp;↗
              </Link>
            </div>
          </ScrollReveal>

          <div className="mt-9 grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURED_COLLECTIONS.map((col, idx) => (
              <ScrollReveal key={col.slug} delayMs={idx * 90}>
                <Link
                  to={`/collections?category=${col.slug}`}
                  className="group block"
                >
                  <div className="aspect-[414/350] w-full overflow-hidden bg-beige-surface">
                    <img
                      src={col.image}
                      alt={col.title}
                      width={414}
                      height={350}
                      loading="lazy"
                      className="vasanthi-scroll-media size-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                    />
                  </div>
                  <h3 className="mt-4 font-serif text-[25px] font-normal text-ink transition-colors duration-300 group-hover:text-maroon md:text-[27px]">
                    {col.title}
                  </h3>
                  <p className="mt-1.5 inline-block border-b border-transparent pb-0.5 text-[10px] font-semibold tracking-[0.18em] text-maroon uppercase transition-all duration-300 group-hover:border-gold">
                    EXPLORE &nbsp;→
                  </p>
                </Link>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Saree in Motion — Craftsmanship Callout */}
      <section id="saree-in-motion" className="bg-beige-surface">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center lg:grid-cols-2">
          <div className="aspect-[3/2] w-full overflow-hidden">
            <img
              src="/images/saree-maroon-kumud.png"
              alt="Kumud Maroon Silk Saree gold zari drape detail"
              width={720}
              height={480}
              loading="lazy"
              className="vasanthi-scroll-media size-full object-cover object-top"
            />
          </div>
          <ScrollReveal className="px-6 py-12 md:px-14 lg:px-20">
            <p className="vasanthi-eyebrow">A CLOSER LOOK</p>
            <h2 className="mt-3 font-serif text-[36px] font-normal leading-tight text-ink md:text-[52px]">
              The art of the drape
            </h2>
            <p className="mt-4 max-w-[460px] text-[15px] leading-relaxed text-muted">
              Discover the texture, movement and meticulous detail of a saree
              made to be treasured.
            </p>
            <div className="mt-8">
              <button
                type="button"
                onClick={scrollToHero}
                className="vasanthi-btn-primary cursor-pointer"
              >
                EXPLORE IN 3D
              </button>
            </div>
            <p className="mt-5 text-[9px] font-medium tracking-[0.2em] text-gold uppercase">
              240-FRAME 360° SCROLL EXPERIENCE
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* 5. Bestsellers — Treasured Favourites (Live from PostgreSQL) */}
      <section className="bg-ivory py-14 md:py-20">
        <div className="mx-auto max-w-[1440px] px-6 md:px-[72px]">
          <ScrollReveal>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="vasanthi-eyebrow">MOST LOVED</p>
                <h2 className="mt-2 font-serif text-[36px] font-normal leading-tight text-ink md:text-[48px]">
                  Treasured favourites
                </h2>
              </div>
              <Link
                to="/collections"
                className="text-[11px] font-semibold tracking-[0.16em] text-maroon uppercase transition-opacity hover:opacity-75"
              >
                VIEW ALL &nbsp;↗
              </Link>
            </div>
          </ScrollReveal>

          <div className="mt-9 grid grid-cols-2 gap-5 md:gap-8 lg:grid-cols-4">
            {bestsellers.map((product, idx) => (
              <ScrollReveal key={product.id} delayMs={idx * 75}>
                <ProductCard product={product} />
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 6. New Arrivals Editorial Banner */}
      <section className="bg-beige">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center lg:grid-cols-2">
          <ScrollReveal className="order-2 px-6 py-12 md:px-14 lg:order-1 lg:px-[72px]">
            <p className="vasanthi-eyebrow">NEW ARRIVALS</p>
            <h2 className="mt-3 font-serif text-[38px] font-normal leading-[1.08] text-ink md:text-[52px]">
              A new chapter
              <br />
              in silk
            </h2>
            <p className="mt-4 max-w-[440px] text-[15px] leading-relaxed text-muted">
              Freshly woven pieces, rooted in tradition and reimagined for
              today.
            </p>
            <div className="mt-8">
              <Link to="/collections?sort=newest" className="vasanthi-btn-primary">
                DISCOVER NEW ARRIVALS
              </Link>
            </div>
          </ScrollReveal>
          <div className="order-1 aspect-[700/475] w-full overflow-hidden lg:order-2">
            <img
              src="/images/saree-rose-gulabi.png"
              alt="Gulabi Silk Saree from the New Arrivals collection"
              width={700}
              height={475}
              loading="lazy"
              className="vasanthi-scroll-media size-full object-cover object-top"
            />
          </div>
        </div>
      </section>

      {/* 7. Brand Story */}
      <section id="brand-story" className="bg-ivory py-14 md:py-20">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-10 px-6 md:px-[72px] lg:grid-cols-2 lg:gap-16">
          <div className="aspect-[610/380] w-full overflow-hidden bg-beige-surface">
            <img
              src="/images/craft-handloom-story.png"
              alt="Master artisan weaving silk zari saree on a traditional handloom"
              width={610}
              height={380}
              loading="lazy"
              className="vasanthi-scroll-media size-full object-cover"
            />
          </div>
          <ScrollReveal delayMs={100}>
            <p className="vasanthi-eyebrow">OUR STORY</p>
            <h2 className="mt-3 font-serif text-[36px] font-normal leading-[1.1] text-ink md:text-[48px]">
              Made by hand.
              <br />
              Kept for generations.
            </h2>
            <p className="mt-5 max-w-[480px] text-[15px] leading-relaxed text-muted">
              From the rhythm of the loom to the quiet beauty of the finished
              drape, every La Vastraa saree honours the hands and heritage behind
              it.
            </p>
            <div className="mt-8">
              <Link to="/collections" className="vasanthi-btn-outline">
                OUR CRAFT
              </Link>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* 8. Newsletter (Wired to PostgreSQL) */}
      <section className="bg-beige-surface py-16 text-center md:py-20">
        <ScrollReveal className="mx-auto max-w-[640px] px-6">
          <p className="vasanthi-eyebrow">LETTERS FROM LA VASTRAA</p>
          <h2 className="mt-3 font-serif text-[34px] font-normal leading-tight text-ink md:text-[44px]">
            A little more beauty in your inbox
          </h2>
          <p className="mt-3 text-[14px] text-muted">
            Stories of craft, new collections and thoughtful notes, delivered
            occasionally.
          </p>
          <form
            onSubmit={handleNewsletterSubmit}
            className="mt-8 flex flex-col items-stretch justify-center gap-0 sm:flex-row"
          >
            <label htmlFor="newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="newsletter-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your email address"
              className="h-[52px] flex-1 border border-hairline bg-white px-4 text-[12px] text-ink placeholder:text-muted focus:border-maroon focus:outline-none"
            />
            <button
              type="submit"
              disabled={submittingNewsletter}
              className="vasanthi-btn-primary cursor-pointer disabled:opacity-50"
            >
              {submittingNewsletter ? 'SUBSCRIBING…' : 'SUBSCRIBE'}
            </button>
          </form>
          {newsletterStatus && (
            <p role="status" className="mt-3 text-[12px] text-sage">
              {newsletterStatus}
            </p>
          )}
          {newsletterError && (
            <p role="alert" className="mt-3 text-[12px] text-maroon">
              {newsletterError}
            </p>
          )}
          <p className="mt-4 text-[10px] text-muted">
            By subscribing, you agree to receive occasional editorial updates
            from La Vastraa.
          </p>
        </ScrollReveal>
      </section>
    </main>
  );
}
