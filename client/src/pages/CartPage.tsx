import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { apiFetch } from '../lib/api';
import { formatInr } from '../lib/format';

export function CartPage() {
  const { items, summary, updateQuantity, removeItem } = useCart();
  const navigate = useNavigate();

  const [promoInput, setPromoInput] = useState(
    () => sessionStorage.getItem('vasanthi_promo_code') ?? '',
  );
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    discountPercent: number;
    discountInr: number;
  } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [cartError, setCartError] = useState<string | null>(null);

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setPromoError(null);
    if (!promoInput.trim()) return;

    try {
      const res = await apiFetch<{
        code: string;
        discountPercent: number;
        discountInr: number;
      }>('/api/promos/validate', {
        method: 'POST',
        body: JSON.stringify({
          code: promoInput.trim(),
          subtotalInr: summary.subtotalInr,
        }),
      });
      setAppliedPromo(res);
      sessionStorage.setItem('vasanthi_promo_code', res.code);
    } catch (err: unknown) {
      setAppliedPromo(null);
      sessionStorage.removeItem('vasanthi_promo_code');
      setPromoError(
        err instanceof Error ? err.message : 'Unable to apply promo code.',
      );
    }
  };

  const handleQty = async (itemId: string, nextQty: number) => {
    setCartError(null);
    try {
      if (nextQty < 1) {
        await removeItem(itemId);
      } else {
        await updateQuantity(itemId, nextQty);
      }
    } catch (err: unknown) {
      setCartError(
        err instanceof Error ? err.message : 'Unable to update quantity.',
      );
    }
  };

  const discountInr = appliedPromo
    ? Math.round((summary.subtotalInr * appliedPromo.discountPercent) / 100)
    : 0;
  const discountedSubtotal = Math.max(0, summary.subtotalInr - discountInr);
  const shippingInr =
    items.length === 0 ||
    discountedSubtotal >= summary.freeShippingThresholdInr
      ? 0
      : 450;
  const finalTotal = discountedSubtotal + shippingInr;

  return (
    <main className="bg-ivory-page py-8 md:py-12">
      <div className="mx-auto max-w-[1440px] px-6 md:px-[72px]">
        <p className="text-[10px] tracking-[0.18em] text-muted uppercase">
          <Link to="/" className="hover:text-maroon">
            HOME
          </Link>{' '}
          &nbsp;/&nbsp; SHOPPING BAG
        </p>
        <h1 className="mt-3 font-serif text-[40px] font-normal text-ink md:text-[54px]">
          Your shopping bag
        </h1>
        <p className="mt-1 text-[11px] font-medium tracking-[0.14em] text-muted uppercase">
          {summary.itemCount} {summary.itemCount === 1 ? 'ITEM' : 'ITEMS'}
        </p>

        {cartError && (
          <div
            role="alert"
            className="mt-5 border border-maroon/40 bg-beige-surface px-4 py-3 text-[12px] text-maroon"
          >
            {cartError}
          </div>
        )}

        {items.length === 0 ? (
          <div className="mt-8 border border-hairline bg-ivory px-8 py-16 text-center">
            <p className="font-serif text-[30px] text-ink">
              Your shopping bag is currently empty
            </p>
            <p className="mt-2 text-[13px] text-muted">
              Explore our curated silk drapes to begin your heirloom collection.
            </p>
            <Link to="/collections" className="vasanthi-btn-primary mt-8">
              EXPLORE SAREES
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_438px]">
            {/* Cart Line Items */}
            <div>
              <div className="divide-y divide-hairline border-y border-hairline">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-5 py-7 sm:flex-row sm:items-start"
                  >
                    <Link
                      to={`/product/${item.product.slug}`}
                      className="aspect-[190/260] w-[140px] shrink-0 overflow-hidden bg-beige-surface sm:w-[170px]"
                    >
                      <img
                        src={item.product.imageUrl}
                        alt={item.product.title}
                        className="size-full object-cover object-top"
                      />
                    </Link>

                    <div className="flex flex-1 flex-col justify-between gap-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <Link
                            to={`/product/${item.product.slug}`}
                            className="font-serif text-[26px] font-normal text-ink hover:text-maroon"
                          >
                            {item.product.title}
                          </Link>
                          <p className="mt-1 text-[10px] font-medium tracking-[0.14em] text-muted uppercase">
                            {item.product.colorName} &nbsp;·&nbsp;{' '}
                            {item.blouseOption}
                          </p>
                        </div>
                        <p className="text-[15px] font-semibold text-ink">
                          {formatInr(item.product.priceInr * item.quantity)}
                        </p>
                      </div>

                      <div className="mt-2 flex items-center gap-6">
                        <div className="inline-flex h-10 items-center border border-hairline bg-white">
                          <button
                            type="button"
                            aria-label={`Decrease quantity for ${item.product.title}`}
                            onClick={() =>
                              void handleQty(item.id, item.quantity - 1)
                            }
                            className="px-3.5 text-sm text-ink hover:text-maroon"
                          >
                            −
                          </button>
                          <span className="px-2 text-[12px] font-medium text-ink">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase quantity for ${item.product.title}`}
                            disabled={item.quantity >= item.product.stockCount}
                            onClick={() =>
                              void handleQty(item.id, item.quantity + 1)
                            }
                            className="px-3.5 text-sm text-ink hover:text-maroon disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => void removeItem(item.id)}
                          className="cursor-pointer text-[10px] font-semibold tracking-[0.16em] text-muted uppercase hover:text-maroon"
                        >
                          REMOVE
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6">
                <Link
                  to="/collections"
                  className="text-[11px] font-semibold tracking-[0.16em] text-maroon uppercase hover:opacity-75"
                >
                  ← &nbsp;CONTINUE SHOPPING
                </Link>
              </div>
            </div>

            {/* Order Summary + Promo Code */}
            <div className="space-y-6">
              <div className="bg-beige-surface p-7">
                <h2 className="font-serif text-[30px] font-normal text-ink">
                  Order summary
                </h2>
                <div className="mt-6 space-y-3 text-[13px]">
                  <div className="flex justify-between">
                    <span className="text-muted">Subtotal</span>
                    <span className="font-medium text-ink">
                      {formatInr(summary.subtotalInr)}
                    </span>
                  </div>
                  {appliedPromo && (
                    <div className="flex justify-between text-sage">
                      <span>Promo ({appliedPromo.code})</span>
                      <span>− {formatInr(discountInr)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted">Shipping</span>
                    <span className="font-medium text-ink">
                      {shippingInr === 0
                        ? 'Complimentary'
                        : formatInr(shippingInr)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">Taxes</span>
                    <span className="text-muted">Included</span>
                  </div>
                </div>

                <div className="my-5 h-px bg-hairline" />

                <div className="flex items-baseline justify-between">
                  <span className="text-[11px] font-semibold tracking-[0.16em] text-ink uppercase">
                    TOTAL
                  </span>
                  <span className="text-[20px] font-semibold text-maroon">
                    {formatInr(finalTotal)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => navigate('/checkout')}
                  className="vasanthi-btn-primary mt-6 w-full cursor-pointer"
                >
                  PROCEED TO CHECKOUT
                </button>
                <p className="mt-3 text-center text-[10px] tracking-[0.14em] text-muted uppercase">
                  ✦ SECURE &amp; ENCRYPTED CHECKOUT
                </p>
              </div>

              <form onSubmit={handleApplyPromo}>
                <label
                  htmlFor="promo-code"
                  className="block text-[10px] font-semibold tracking-[0.16em] text-ink uppercase"
                >
                  HAVE A PROMO CODE?
                </label>
                <p className="mt-1 text-[11px] text-muted">
                  Try <code className="font-mono">VASANTHI10</code> on orders
                  above ₹15,000.
                </p>
                <div className="mt-3 flex gap-2.5">
                  <input
                    id="promo-code"
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Enter promo code"
                    className="h-[52px] flex-1 border border-hairline bg-white px-4 text-[12px] text-ink placeholder:text-muted focus:border-maroon focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="vasanthi-btn-outline cursor-pointer px-6"
                  >
                    APPLY
                  </button>
                </div>
                {promoError && (
                  <p role="alert" className="mt-2 text-[11px] text-maroon">
                    {promoError}
                  </p>
                )}
              </form>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
