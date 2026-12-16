import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { trackEvent } from '../lib/analytics';
import { apiFetch } from '../lib/api';
import { formatInr } from '../lib/format';
import { CustomerAddress, OrderRecord, PaymentMethod } from '../types/store';

export function CheckoutPage() {
  const { user } = useAuth();
  const { items, summary, refreshCart } = useCart();
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [contactEmail, setContactEmail] = useState(user?.email ?? '');
  const [fullName, setFullName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [saveAddress, setSaveAddress] = useState(true);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [paymentReference, setPaymentReference] = useState('');
  const [promoCode] = useState(
    () => sessionStorage.getItem('vasanthi_promo_code') ?? '',
  );
  const [promoDiscountInr, setPromoDiscountInr] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const placedRef = useRef(false);
  const stepRef = useRef<'shipping' | 'payment'>('shipping');

  useEffect(() => {
    stepRef.current =
      paymentMethod === 'BANK_UPI_TRANSFER' || paymentReference.trim().length > 0
        ? 'payment'
        : 'shipping';
  }, [paymentMethod, paymentReference]);

  useEffect(() => {
    if (items.length === 0) return;
    trackEvent({
      eventType: 'checkout_started',
      metadata: {
        itemCount: summary.itemCount,
        subtotalInr: summary.subtotalInr,
      },
    });

    const handleAbandon = () => {
      if (!placedRef.current) {
        trackEvent({
          eventType: 'checkout_abandoned',
          metadata: {
            step: stepRef.current,
            paymentMethod,
            subtotalInr: summary.subtotalInr,
          },
        });
      }
    };

    window.addEventListener('pagehide', handleAbandon);
    return () => {
      window.removeEventListener('pagehide', handleAbandon);
      handleAbandon();
    };
    // Track lifecycle once per checkout session entry
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!user) return;
    setContactEmail((prev) => prev || user.email);
    setFullName((prev) => prev || user.name);
    setPhone((prev) => prev || user.phone || '');

    apiFetch<{ addresses: CustomerAddress[] }>('/api/account/addresses')
      .then((res) => {
        setAddresses(res.addresses);
        const def = res.addresses.find((a) => a.isDefault) ?? res.addresses[0];
        if (def) {
          setFullName(def.fullName);
          setPhone(def.phone);
          setLine1(def.line1);
          setLine2(def.line2 ?? '');
          setCity(def.city);
          setStateName(def.state);
          setPostalCode(def.postalCode);
          setSaveAddress(false);
        }
      })
      .catch(() => {
        // Ignore address prefill errors
      });
  }, [user]);

  useEffect(() => {
    if (!promoCode || summary.subtotalInr === 0) {
      setPromoDiscountInr(0);
      return;
    }
    apiFetch<{ discountInr: number }>('/api/promos/validate', {
      method: 'POST',
      body: JSON.stringify({
        code: promoCode,
        subtotalInr: summary.subtotalInr,
      }),
    })
      .then((res) => setPromoDiscountInr(res.discountInr))
      .catch(() => setPromoDiscountInr(0));
  }, [promoCode, summary.subtotalInr]);

  const applySavedAddress = (addr: CustomerAddress) => {
    setFullName(addr.fullName);
    setPhone(addr.phone);
    setLine1(addr.line1);
    setLine2(addr.line2 ?? '');
    setCity(addr.city);
    setStateName(addr.state);
    setPostalCode(addr.postalCode);
    setSaveAddress(false);
  };

  const discountedSubtotal = Math.max(0, summary.subtotalInr - promoDiscountInr);
  const shippingInr =
    items.length === 0 ||
    discountedSubtotal >= summary.freeShippingThresholdInr
      ? 0
      : 450;
  const totalInr = discountedSubtotal + shippingInr;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await apiFetch<{ order: OrderRecord }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          contactEmail,
          shippingAddress: {
            fullName,
            phone,
            line1,
            line2,
            city,
            state: stateName,
            postalCode,
          },
          paymentMethod,
          paymentReference:
            paymentMethod === 'BANK_UPI_TRANSFER'
              ? paymentReference.trim()
              : undefined,
          promoCode: promoDiscountInr > 0 ? promoCode : undefined,
          saveAddress,
        }),
      });

      placedRef.current = true;
      sessionStorage.removeItem('vasanthi_promo_code');
      await refreshCart();
      navigate(`/orders/${res.order.orderNumber}?placed=1`);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to place your order. Please verify your details.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <main className="bg-ivory-page py-20">
        <div className="mx-auto max-w-[600px] border border-hairline bg-ivory px-8 py-14 text-center">
          <p className="vasanthi-eyebrow">CHECKOUT</p>
          <h1 className="mt-3 font-serif text-[36px] text-ink">
            Your shopping bag is empty
          </h1>
          <Link to="/collections" className="vasanthi-btn-primary mt-8">
            BROWSE SAREES
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="bg-ivory-page py-8 md:py-12">
      <div className="mx-auto max-w-[1440px] px-6 md:px-[72px]">
        <p className="text-[10px] tracking-[0.18em] text-muted uppercase">
          <Link to="/cart" className="hover:text-maroon">
            BAG
          </Link>{' '}
          &nbsp;/&nbsp; INFORMATION &nbsp;/&nbsp; PAYMENT
        </p>
        <h1 className="mt-3 font-serif text-[40px] font-normal text-ink md:text-[54px]">
          Checkout
        </h1>

        {error && (
          <div
            role="alert"
            className="mt-6 border border-maroon/40 bg-beige-surface px-4 py-3 text-[12px] text-maroon"
          >
            {error}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_438px]"
        >
          <div className="space-y-8">
            {/* Contact Information */}
            <section>
              <h2 className="font-serif text-[28px] font-normal text-ink">
                Contact information
              </h2>
              <div className="mt-4">
                <label
                  htmlFor="checkout-email"
                  className="block text-[10px] font-semibold tracking-[0.16em] text-ink uppercase"
                >
                  EMAIL ADDRESS *
                </label>
                <input
                  id="checkout-email"
                  name="contactEmail"
                  type="email"
                  required
                  autoComplete="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="mt-2 h-[52px] w-full border border-hairline bg-white px-4 text-[13px] text-ink focus:border-maroon focus:outline-none"
                />
              </div>
            </section>

            {/* Delivery Details */}
            <section>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-[28px] font-normal text-ink">
                  Delivery details
                </h2>
                {addresses.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {addresses.map((addr) => (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => applySavedAddress(addr)}
                        className="cursor-pointer border border-hairline bg-ivory px-3 py-1 text-[10px] font-medium text-maroon hover:border-maroon"
                      >
                        Use {addr.city} ({addr.postalCode})
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="checkout-name"
                    className="block text-[10px] font-semibold tracking-[0.16em] text-ink uppercase"
                  >
                    FULL NAME *
                  </label>
                  <input
                    id="checkout-name"
                    name="fullName"
                    type="text"
                    required
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-2 h-[52px] w-full border border-hairline bg-white px-4 text-[13px] text-ink focus:border-maroon focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="checkout-phone"
                    className="block text-[10px] font-semibold tracking-[0.16em] text-ink uppercase"
                  >
                    PHONE *
                  </label>
                  <input
                    id="checkout-phone"
                    name="phone"
                    type="tel"
                    required
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="mt-2 h-[52px] w-full border border-hairline bg-white px-4 text-[13px] text-ink focus:border-maroon focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-4">
                <label
                  htmlFor="checkout-line1"
                  className="block text-[10px] font-semibold tracking-[0.16em] text-ink uppercase"
                >
                  STREET ADDRESS &amp; HOUSE NUMBER *
                </label>
                <input
                  id="checkout-line1"
                  name="line1"
                  type="text"
                  required
                  autoComplete="address-line1"
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  className="mt-2 h-[52px] w-full border border-hairline bg-white px-4 text-[13px] text-ink focus:border-maroon focus:outline-none"
                />
              </div>

              <div className="mt-4">
                <label
                  htmlFor="checkout-line2"
                  className="block text-[10px] font-semibold tracking-[0.16em] text-ink uppercase"
                >
                  APARTMENT / LANDMARK (OPTIONAL)
                </label>
                <input
                  id="checkout-line2"
                  name="line2"
                  type="text"
                  autoComplete="address-line2"
                  value={line2}
                  onChange={(e) => setLine2(e.target.value)}
                  className="mt-2 h-[52px] w-full border border-hairline bg-white px-4 text-[13px] text-ink focus:border-maroon focus:outline-none"
                />
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="checkout-city"
                    className="block text-[10px] font-semibold tracking-[0.16em] text-ink uppercase"
                  >
                    CITY *
                  </label>
                  <input
                    id="checkout-city"
                    name="city"
                    type="text"
                    required
                    autoComplete="address-level2"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="mt-2 h-[52px] w-full border border-hairline bg-white px-4 text-[13px] text-ink focus:border-maroon focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="checkout-state"
                    className="block text-[10px] font-semibold tracking-[0.16em] text-ink uppercase"
                  >
                    STATE *
                  </label>
                  <input
                    id="checkout-state"
                    name="state"
                    type="text"
                    required
                    autoComplete="address-level1"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="mt-2 h-[52px] w-full border border-hairline bg-white px-4 text-[13px] text-ink focus:border-maroon focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="checkout-pin"
                    className="block text-[10px] font-semibold tracking-[0.16em] text-ink uppercase"
                  >
                    PIN CODE *
                  </label>
                  <input
                    id="checkout-pin"
                    name="postalCode"
                    type="text"
                    inputMode="numeric"
                    required
                    autoComplete="postal-code"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    className="mt-2 h-[52px] w-full border border-hairline bg-white px-4 text-[13px] text-ink focus:border-maroon focus:outline-none"
                  />
                </div>
              </div>

              <label className="mt-4 inline-flex cursor-pointer items-center gap-2.5 text-[12px] text-ink">
                <input
                  type="checkbox"
                  checked={saveAddress}
                  onChange={(e) => setSaveAddress(e.target.checked)}
                  className="accent-maroon"
                />
                <span>Save this delivery address to my account</span>
              </label>
            </section>

            {/* Option A Payment Method */}
            <section>
              <h2 className="font-serif text-[28px] font-normal text-ink">
                Payment
              </h2>
              <p className="mt-1 text-[13px] text-muted">
                Choose Cash on Delivery or submit a verified Bank / UPI transfer
                reference.
              </p>

              <fieldset className="mt-4 space-y-4 border border-hairline bg-white p-5">
                <legend className="sr-only">Payment method</legend>

                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'COD'}
                    onChange={() => setPaymentMethod('COD')}
                    className="mt-1 accent-maroon"
                  />
                  <div>
                    <p className="text-[13px] font-medium text-ink">
                      Cash on Delivery (COD)
                    </p>
                    <p className="mt-0.5 text-[12px] text-muted">
                      Pay in cash or UPI when your heirloom saree arrives.
                    </p>
                  </div>
                </label>

                <div className="h-px bg-hairline" />

                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'BANK_UPI_TRANSFER'}
                    onChange={() => setPaymentMethod('BANK_UPI_TRANSFER')}
                    className="mt-1 accent-maroon"
                  />
                  <div className="flex-1">
                    <p className="text-[13px] font-medium text-ink">
                      Bank / UPI Transfer (Admin Verified)
                    </p>
                    <p className="mt-0.5 text-[12px] text-muted">
                      Transfer {formatInr(totalInr)} to UPI ID{' '}
                      <code className="font-mono text-maroon">
                        lavastraa.couture@okicici
                      </code>{' '}
                      (A/C: La Vastraa Handlooms) and enter your UTR / Transaction
                      Reference below.
                    </p>

                    {paymentMethod === 'BANK_UPI_TRANSFER' && (
                      <div className="mt-4">
                        <label
                          htmlFor="payment-reference"
                          className="block text-[10px] font-semibold tracking-[0.16em] text-ink uppercase"
                        >
                          UTR / PAYMENT REFERENCE NUMBER *
                        </label>
                        <input
                          id="payment-reference"
                          name="paymentReference"
                          type="text"
                          required
                          minLength={6}
                          value={paymentReference}
                          onChange={(e) => setPaymentReference(e.target.value)}
                          placeholder="e.g. UTR412098765432"
                          className="mt-2 h-[48px] w-full border border-hairline bg-ivory-page px-4 text-[13px] text-ink focus:border-maroon focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                </label>
              </fieldset>
            </section>
          </div>

          {/* Right Order Summary */}
          <aside className="space-y-4">
            <div className="bg-beige-surface p-7">
              <h2 className="font-serif text-[30px] font-normal text-ink">
                Order summary
              </h2>

              <div className="mt-5 space-y-3 border-b border-hairline pb-4 text-[12px]">
                {items.map((item) => (
                  <div key={item.id} className="flex justify-between gap-3">
                    <span className="text-ink">
                      {item.product.title} × {item.quantity}
                    </span>
                    <span className="shrink-0 font-medium text-ink">
                      {formatInr(item.product.priceInr * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 space-y-2.5 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-muted">Subtotal</span>
                  <span>{formatInr(summary.subtotalInr)}</span>
                </div>
                {promoDiscountInr > 0 && (
                  <div className="flex justify-between text-sage">
                    <span>Promo ({promoCode})</span>
                    <span>− {formatInr(promoDiscountInr)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted">Shipping</span>
                  <span>
                    {shippingInr === 0 ? 'Complimentary' : formatInr(shippingInr)}
                  </span>
                </div>
              </div>

              <div className="my-5 h-px bg-hairline" />

              <div className="flex items-baseline justify-between">
                <span className="text-[11px] font-semibold tracking-[0.16em] text-ink uppercase">
                  TOTAL
                </span>
                <span className="text-[20px] font-semibold text-maroon">
                  {formatInr(totalInr)}
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="vasanthi-btn-primary mt-6 w-full cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'PLACING ORDER…' : 'PLACE ORDER'}
              </button>
              <p className="mt-3 text-center text-[10px] tracking-[0.14em] text-muted uppercase">
                ✦ SECURE POSTGRESQL TRANSACTION
              </p>
            </div>
            <p className="text-[11px] text-muted">
              By placing your order, you agree to our Terms of Service and
              Privacy Policy.
            </p>
          </aside>
        </form>
      </div>
    </main>
  );
}
