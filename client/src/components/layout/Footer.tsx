import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer id="footer" className="bg-maroon text-ivory">
      <div className="mx-auto max-w-[1440px] px-6 py-12 md:px-[72px] md:py-14">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Link to="/" className="inline-flex items-center gap-3.5">
              <span className="inline-flex size-[60px] shrink-0 items-center justify-center rounded-full bg-ivory p-1 shadow-sm ring-1 ring-gold/50">
                <img
                  src="/images/la-vastraa-logo.png"
                  alt="La Vastraa crest"
                  width={52}
                  height={50}
                  loading="lazy"
                  className="size-full object-contain"
                />
              </span>
              <div>
                <p className="font-serif text-[28px] font-normal leading-none tracking-[0.08em] md:text-[32px]">
                  LA VASTRAA
                </p>
                <p className="mt-1.5 text-[8.5px] font-medium tracking-[0.26em] text-gold uppercase">
                  LAKSHMI VASTRAA
                </p>
              </div>
            </Link>
            <p className="mt-5 max-w-[280px] text-[13px] leading-relaxed text-ivory/85">
              A celebration of heritage, made for the moments that matter.
            </p>
          </div>

          <div className="space-y-2.5 text-[12px]">
            <p className="mb-3 text-[10px] font-semibold tracking-[0.18em] text-ivory/75 uppercase">
              EXPLORE
            </p>
            <Link to="/collections" className="block text-ivory/90 hover:text-gold">
              Sarees
            </Link>
            <Link
              to="/collections?view=edits"
              className="block text-ivory/90 hover:text-gold"
            >
              Collections
            </Link>
            <Link
              to="/collections?sort=newest"
              className="block text-ivory/90 hover:text-gold"
            >
              New arrivals
            </Link>
          </div>

          <div className="space-y-2.5 text-[12px]">
            <p className="mb-3 text-[10px] font-semibold tracking-[0.18em] text-ivory/75 uppercase">
              CUSTOMER CARE
            </p>
            <Link to="/account" className="block text-ivory/90 hover:text-gold">
              My account
            </Link>
            <Link to="/cart" className="block text-ivory/90 hover:text-gold">
              Shipping &amp; returns
            </Link>
            <a href="#brand-story" className="block text-ivory/90 hover:text-gold">
              Care guide
            </a>
          </div>

          <div className="space-y-2.5 text-[12px]">
            <p className="mb-3 text-[10px] font-semibold tracking-[0.18em] text-ivory/75 uppercase">
              FOLLOW US
            </p>
            <a href="#footer" className="block text-ivory/90 hover:text-gold">
              Instagram
            </a>
            <a href="#footer" className="block text-ivory/90 hover:text-gold">
              Pinterest
            </a>
            <a href="#footer" className="block text-ivory/90 hover:text-gold">
              Facebook
            </a>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-hairline/30 pt-5 text-[10px] tracking-[0.14em] text-ivory/75 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} La Vastraa · Lakshmi Vastraa. All rights reserved.</p>
          <p className="uppercase">PRIVACY &nbsp;·&nbsp; TERMS</p>
        </div>
      </div>
    </footer>
  );
}
