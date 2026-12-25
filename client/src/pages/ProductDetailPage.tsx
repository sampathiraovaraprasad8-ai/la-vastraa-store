import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Heart, MessageCircle, Ruler } from 'lucide-react';
import { ProductCard } from '../components/product/ProductCard';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { trackEvent } from '../lib/analytics';
import { apiFetch } from '../lib/api';
import { formatInr } from '../lib/format';
import {
  convertSizeChartUnit,
  GARMENT_CONFIG,
  inferGarmentTypeFromProduct,
} from '../lib/garments';
import { Product } from '../types/store';

interface ProductDetailResponse {
  product: Product;
  related: Product[];
}

const WHATSAPP_INQUIRY_REASONS = [
  'Styling & festive advice',
  'Custom tailoring & sizing',
  'Dispatch & availability',
];

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToCart, wishlistIds, toggleWishlist } = useCart();

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [showSizeChart, setShowSizeChart] = useState(false);
  const [sizeChartUnit, setSizeChartUnit] = useState<'IN' | 'CM'>('IN');
  const [whatsappReason, setWhatsappReason] = useState(
    WHATSAPP_INQUIRY_REASONS[0],
  );
  const [blouseOption, setBlouseOption] = useState('Standard');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setError(null);
    setActiveImageIdx(0);
    setFeedback(null);

    apiFetch<ProductDetailResponse>(`/api/products/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (!active) return;
        setProduct(res.product);
        setRelated(res.related);
        if (res.product.sizeChartJson?.unit) {
          setSizeChartUnit(res.product.sizeChartJson.unit);
        }
        const typeKey = inferGarmentTypeFromProduct(res.product);
        setBlouseOption(GARMENT_CONFIG[typeKey].storefrontOptions[0]);
        trackEvent({
          eventType: 'product_view',
          productId: res.product.id,
          metadata: { slug: res.product.slug },
        });
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to load saree.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <main className="bg-ivory-page py-16">
        <div className="mx-auto max-w-[1440px] px-6 md:px-[72px]">
          <div className="grid gap-10 lg:grid-cols-[760px_1fr]">
            <div className="aspect-[500/690] animate-pulse bg-beige-surface" />
            <div className="space-y-4">
              <div className="h-4 w-32 bg-beige-surface" />
              <div className="h-12 w-3/4 bg-beige-surface" />
              <div className="h-6 w-28 bg-beige-surface" />
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (error || !product) {
    return (
      <main className="bg-ivory-page py-20">
        <div className="mx-auto max-w-[600px] border border-hairline bg-ivory px-8 py-14 text-center">
          <p className="vasanthi-eyebrow">NOT FOUND</p>
          <h1 className="mt-3 font-serif text-[36px] text-ink">
            {error ?? 'Saree not found'}
          </h1>
          <Link to="/collections" className="vasanthi-btn-primary mt-8">
            EXPLORE COLLECTION
          </Link>
        </div>
      </main>
    );
  }

  const images =
    product.images.length > 0
      ? product.images
      : [
          {
            id: 'fallback',
            url: '/images/saree-maroon-kumud.png',
            altText: product.title,
            sortOrder: 1,
          },
        ];
  const primaryImage = images[activeImageIdx] ?? images[0];
  const secondaryImages = images.filter((_, idx) => idx !== activeImageIdx);
  const isSaved = wishlistIds.has(product.id);
  const inStock = product.stockCount > 0;

  const handleAddToCart = async (goToCart: boolean) => {
    setAdding(true);
    setFeedback(null);
    try {
      await addToCart(product, 1, blouseOption);
      if (goToCart) {
        navigate('/cart');
      } else {
        setFeedback('Added to your shopping bag.');
      }
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error ? err.message : 'Unable to add saree to bag.',
      );
    } finally {
      setAdding(false);
    }
  };

  const handleWishlist = async () => {
    if (!user) {
      navigate(`/sign-in?next=${encodeURIComponent(`/product/${product.slug}`)}`);
      return;
    }
    const saved = await toggleWishlist(product.id);
    if (saved !== null) {
      setFeedback(
        saved ? 'Saved to your wishlist.' : 'Removed from your wishlist.',
      );
    }
  };

  return (
    <main className="bg-ivory-page py-8 md:py-12">
      <div className="mx-auto max-w-[1440px] px-6 md:px-[72px]">
        <p className="text-[10px] tracking-[0.18em] text-muted uppercase">
          <Link to="/" className="hover:text-maroon">
            HOME
          </Link>{' '}
          &nbsp;/&nbsp;{' '}
          <Link to="/collections" className="hover:text-maroon">
            SHOP
          </Link>{' '}
          &nbsp;/&nbsp; {product.title.toUpperCase()}
        </p>

        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[1.25fr_0.9fr] lg:gap-14">
          {/* Asymmetric Studio Photo Gallery */}
          <div>
            <div className="mb-3 flex items-center justify-end">
              <span className="text-[10px] tracking-[0.16em] text-muted uppercase">
                {String(activeImageIdx + 1).padStart(2, '0')} /{' '}
                {String(images.length).padStart(2, '0')}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-[2fr_1fr]">
              <div className="aspect-[500/680] overflow-hidden bg-beige-surface">
                <img
                  key={primaryImage.id}
                  src={primaryImage.url}
                  alt={primaryImage.altText}
                  fetchPriority="high"
                  className="vasanthi-panel-enter size-full object-cover object-top"
                />
              </div>
              {secondaryImages.length > 0 && (
                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-1">
                  {secondaryImages.slice(0, 2).map((img) => {
                    const origIdx = images.findIndex((i) => i.id === img.id);
                    return (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => setActiveImageIdx(origIdx)}
                        className="aspect-[246/335] cursor-pointer overflow-hidden bg-beige-surface text-left transition-opacity hover:opacity-85"
                      >
                        <img
                          src={img.url}
                          alt={img.altText}
                          className="size-full object-cover object-top"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Product Details Column */}
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <p className="vasanthi-eyebrow">
                {product.category?.name ?? 'THE HEIRLOOM EDIT'}
              </p>
              {product.badge && (
                <span className="border border-gold/60 bg-beige-surface px-2.5 py-0.5 text-[9px] font-semibold tracking-[0.16em] text-maroon uppercase">
                  {product.badge}
                </span>
              )}
            </div>
            <h1 className="mt-2 font-serif text-[38px] font-normal leading-tight text-ink md:text-[48px]">
              {product.title}
            </h1>
            <p className="mt-3 text-[20px] font-medium text-maroon">
              {formatInr(product.priceInr)}
            </p>
            <p className="mt-1 text-[11px] text-muted">Inclusive of all taxes</p>

            <div className="my-6 h-px bg-hairline" />

            <p className="text-[14px] leading-relaxed text-ink/90">
              {product.description}
            </p>

            {/* Color Swatch */}
            <div className="mt-7">
              <p className="text-[10px] font-semibold tracking-[0.16em] text-ink uppercase">
                COLOUR: <span className="text-muted">{product.colorName}</span>
              </p>
              <div className="mt-2.5 flex items-center gap-3">
                <span
                  aria-label={product.colorName}
                  className="inline-block size-7 border-2 border-maroon ring-2 ring-gold/40"
                  style={{ backgroundColor: product.colorHex }}
                />
              </div>
              {product.occasionTags && product.occasionTags.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {product.occasionTags.map((tag) => (
                    <span
                      key={tag}
                      className="border border-hairline bg-white px-2.5 py-0.5 text-[10px] tracking-[0.08em] text-muted"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Dynamic Fit / Size Option + Size Chart */}
            <div className="mt-6">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-semibold tracking-[0.16em] text-ink uppercase">
                  {GARMENT_CONFIG[inferGarmentTypeFromProduct(product)].optionHeading}
                </p>
                {product.sizeChartJson && product.sizeChartJson.rows.length > 0 && (
                  <button
                    type="button"
                    aria-expanded={showSizeChart}
                    onClick={() => setShowSizeChart((prev) => !prev)}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] text-maroon uppercase underline underline-offset-4 hover:opacity-80"
                  >
                    <Ruler size={12} />
                    {showSizeChart ? 'Hide Size Chart' : 'Size Chart'}
                  </button>
                )}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2.5">
                {GARMENT_CONFIG[
                  inferGarmentTypeFromProduct(product)
                ].storefrontOptions.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setBlouseOption(opt)}
                    className={`cursor-pointer border px-3.5 py-2 text-[11px] transition-colors ${
                      blouseOption === opt
                        ? 'border-maroon bg-maroon text-ivory'
                        : 'border-hairline bg-white text-ink hover:border-maroon'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>

              {showSizeChart &&
                product.sizeChartJson &&
                product.sizeChartJson.rows.length > 0 && (() => {
                  const displayedChart = convertSizeChartUnit(
                    product.sizeChartJson,
                    sizeChartUnit,
                  );
                  const cols =
                    GARMENT_CONFIG[inferGarmentTypeFromProduct(product)]
                      .sizeColumns;
                  return (
                    <div className="mt-4 border border-hairline bg-white p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-2.5">
                        <p className="text-[10px] font-semibold tracking-[0.16em] text-maroon uppercase">
                          MEASUREMENT CHART ({displayedChart.unit})
                        </p>
                        <div className="inline-flex border border-hairline bg-ivory p-0.5">
                          {(['IN', 'CM'] as const).map((unit) => (
                            <button
                              key={unit}
                              type="button"
                              onClick={() => setSizeChartUnit(unit)}
                              className={`cursor-pointer px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
                                sizeChartUnit === unit
                                  ? 'bg-maroon text-ivory'
                                  : 'text-ink hover:text-maroon'
                              }`}
                            >
                              {unit}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="mt-2 overflow-x-auto">
                        <table className="w-full border-collapse text-left text-[12px]">
                          <thead>
                            <tr className="border-b border-hairline text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
                              <th className="py-2 pr-3">{cols.sizeLabel}</th>
                              <th className="px-3 py-2">
                                {cols.bust} ({displayedChart.unit})
                              </th>
                              <th className="px-3 py-2">
                                {cols.waist} ({displayedChart.unit})
                              </th>
                              <th className="px-3 py-2">
                                {cols.hip} ({displayedChart.unit})
                              </th>
                              <th className="py-2 pl-3">
                                {cols.length} ({displayedChart.unit})
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-hairline/60 text-ink">
                            {displayedChart.rows.map((row, idx) => (
                              <tr key={`${row.size}-${idx}`}>
                                <td className="py-2 pr-3 font-medium">
                                  {row.size}
                                </td>
                                <td className="px-3 py-2">
                                  {row.bust || '—'}
                                </td>
                                <td className="px-3 py-2">
                                  {row.waist || '—'}
                                </td>
                                <td className="px-3 py-2">
                                  {row.hip || '—'}
                                </td>
                                <td className="py-2 pl-3">
                                  {row.length || '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {displayedChart.note && (
                        <p className="mt-2.5 text-[11px] text-muted">
                          {displayedChart.note}
                        </p>
                      )}
                    </div>
                  );
                })()}
            </div>

            {/* Stock Availability */}
            <p className="mt-6 text-[10px] font-semibold tracking-[0.16em] uppercase">
              {inStock ? (
                <span className="text-sage">
                  ● &nbsp;IN STOCK · {product.stockCount} READY TO DISPATCH
                </span>
              ) : (
                <span className="text-maroon">● &nbsp;OUT OF STOCK</span>
              )}
            </p>

            {feedback && (
              <div
                role="status"
                aria-live="polite"
                className="mt-4 border border-gold/50 bg-beige-surface px-4 py-2.5 text-[12px] text-ink"
              >
                {feedback}
              </div>
            )}

            {/* Primary Actions */}
            <div className="mt-6 space-y-3">
              <button
                type="button"
                disabled={!inStock || adding}
                onClick={() => void handleAddToCart(false)}
                className="vasanthi-btn-primary w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                {adding ? 'ADDING…' : inStock ? 'ADD TO CART' : 'OUT OF STOCK'}
              </button>
              <div className="grid grid-cols-[1fr_auto] gap-3">
                <button
                  type="button"
                  disabled={!inStock || adding}
                  onClick={() => void handleAddToCart(true)}
                  className="vasanthi-btn-outline w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                >
                  BUY NOW
                </button>
                <button
                  type="button"
                  onClick={() => void handleWishlist()}
                  aria-label={isSaved ? 'Remove from wishlist' : 'Add to wishlist'}
                  aria-pressed={isSaved}
                  className={`inline-flex h-[52px] w-[52px] cursor-pointer items-center justify-center border transition-colors ${
                    isSaved
                      ? 'border-maroon bg-maroon text-ivory'
                      : 'border-maroon bg-ivory text-maroon hover:bg-maroon hover:text-ivory'
                  }`}
                >
                  <Heart
                    size={18}
                    strokeWidth={1.6}
                    className={isSaved ? 'fill-current' : ''}
                  />
                </button>
              </div>
            </div>

            <div className="mt-5 space-y-1 text-[12px] text-muted">
              <p>✦ Complimentary shipping above ₹15,000</p>
              <p>✦ Cash on Delivery &amp; verified Bank/UPI checkout</p>
            </div>

            {/* Pure-JS Vizag Boutique WhatsApp Concierge Inquiry */}
            <div className="mt-6 border border-hairline bg-white p-4">
              <p className="text-[10px] font-semibold tracking-[0.16em] text-ink uppercase">
                BOUTIQUE WHATSAPP STYLING
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {WHATSAPP_INQUIRY_REASONS.map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => setWhatsappReason(reason)}
                    className={`cursor-pointer border px-2.5 py-1 text-[10px] transition-colors ${
                      whatsappReason === reason
                        ? 'border-maroon bg-maroon/10 font-medium text-maroon'
                        : 'border-hairline text-muted hover:border-maroon/50'
                    }`}
                  >
                    {reason}
                  </button>
                ))}
              </div>
              <a
                href={`https://wa.me/${(
                  import.meta.env.VITE_WHATSAPP_NUMBER || '919848000000'
                ).replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                  `Namaskaram La Vastraa! I am interested in ${product.title} (${formatInr(product.priceInr)}). Topic: ${whatsappReason}.`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackEvent({
                    eventType: 'whatsapp_click',
                    productId: product.id,
                    metadata: { reason: whatsappReason },
                  })
                }
                className="mt-3 inline-flex w-full items-center justify-center gap-2 border border-sage/60 bg-sage/10 px-4 py-2.5 text-[11px] font-semibold tracking-[0.14em] text-sage uppercase transition-colors hover:bg-sage hover:text-ivory"
              >
                <MessageCircle size={15} strokeWidth={1.8} />
                Ask on WhatsApp
              </a>
            </div>

            <div className="my-7 h-px bg-hairline" />

            {/* Expandable Details */}
            <div className="divide-y divide-hairline border-y border-hairline text-[12px]">
              <details open className="py-3.5">
                <summary className="cursor-pointer font-semibold tracking-[0.14em] text-ink uppercase">
                  FABRIC &amp; DETAILS
                </summary>
                <p className="mt-2.5 leading-relaxed text-muted">
                  Fabric: {product.fabric}. Weave: {product.weave}.{' '}
                  {product.blouseDetails}.
                </p>
              </details>
              <details className="py-3.5">
                <summary className="cursor-pointer font-semibold tracking-[0.14em] text-ink uppercase">
                  CARE INSTRUCTIONS
                </summary>
                <p className="mt-2.5 leading-relaxed text-muted">
                  {product.careInstructions}
                </p>
              </details>
              <details className="py-3.5">
                <summary className="cursor-pointer font-semibold tracking-[0.14em] text-ink uppercase">
                  SHIPPING &amp; RETURNS
                </summary>
                <p className="mt-2.5 leading-relaxed text-muted">
                  Dispatched within 48 hours in archival cotton packaging.
                  Complimentary shipping across India on orders above ₹15,000.
                </p>
              </details>
            </div>
          </div>
        </div>

        {/* Crafted to be cherished Band (Figma 03 Product details) */}
        <section className="mt-16 bg-beige-surface px-8 py-12 md:px-14">
          <p className="vasanthi-eyebrow">THE FINER DETAILS</p>
          <h2 className="mt-2 font-serif text-[32px] font-normal text-ink md:text-[40px]">
            Crafted to be cherished
          </h2>
          <p className="mt-4 text-[13px] leading-relaxed text-ink/85">
            <span className="font-semibold text-muted">FABRIC</span>{' '}
            {product.fabric} &nbsp;·&nbsp;{' '}
            <span className="font-semibold text-muted">WEAVE</span>{' '}
            {product.weave} &nbsp;·&nbsp;{' '}
            <span className="font-semibold text-muted">CARE</span>{' '}
            {product.careInstructions} &nbsp;·&nbsp;{' '}
            <span className="font-semibold text-muted">INCLUDES</span>{' '}
            {product.blouseDetails}
          </p>
        </section>

        {/* Related Sarees */}
        {related.length > 0 && (
          <section className="mt-16">
            <p className="vasanthi-eyebrow">YOU MAY ALSO LOVE</p>
            <h2 className="mt-2 font-serif text-[34px] font-normal text-ink md:text-[42px]">
              More to discover
            </h2>
            <div className="mt-8 grid grid-cols-2 gap-5 md:gap-8 lg:grid-cols-4">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
