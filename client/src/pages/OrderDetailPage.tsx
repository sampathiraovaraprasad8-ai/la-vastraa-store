import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../lib/api';
import {
  formatInr,
  formatOrderDate,
  ORDER_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
} from '../lib/format';
import { OrderRecord, OrderStatus } from '../types/store';

const TRACKING_STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'PLACED', label: 'ORDER PLACED' },
  { key: 'CONFIRMED', label: 'CONFIRMED' },
  { key: 'DISPATCHED', label: 'DISPATCHED' },
  { key: 'DELIVERED', label: 'DELIVERED' },
];

function getStepIndex(status: OrderStatus): number {
  if (status === 'PLACED') return 0;
  if (status === 'CONFIRMED' || status === 'PROCESSING') return 1;
  if (status === 'DISPATCHED') return 2;
  if (status === 'DELIVERED') return 3;
  return -1;
}

export function OrderDetailPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const [searchParams] = useSearchParams();
  const justPlaced = searchParams.get('placed') === '1';

  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderNumber) return;
    let active = true;
    apiFetch<{ order: OrderRecord }>(
      `/api/orders/${encodeURIComponent(orderNumber)}`,
    )
      .then((res) => {
        if (active) setOrder(res.order);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to load order.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderNumber]);

  if (loading) {
    return (
      <main className="bg-ivory-page py-20">
        <div className="mx-auto max-w-[900px] px-6 text-center">
          <p className="font-serif text-[28px] text-ink">
            Loading order details…
          </p>
        </div>
      </main>
    );
  }

  if (error || !order) {
    return (
      <main className="bg-ivory-page py-20">
        <div className="mx-auto max-w-[600px] border border-hairline bg-ivory px-8 py-14 text-center">
          <p className="vasanthi-eyebrow">ORDER NOT FOUND</p>
          <h1 className="mt-3 font-serif text-[36px] text-ink">
            {error ?? 'We could not find that order.'}
          </h1>
          <Link to="/account" className="vasanthi-btn-primary mt-8">
            RETURN TO MY ACCOUNT
          </Link>
        </div>
      </main>
    );
  }

  const activeStep = getStepIndex(order.status);
  const progressWidth =
    activeStep < 0 ? '0%' : `${Math.round(((activeStep + 1) / 4) * 100)}%`;

  return (
    <main className="bg-ivory-page py-10 md:py-14">
      <div className="mx-auto max-w-[1040px] px-6">
        <p className="text-[10px] tracking-[0.18em] text-muted uppercase">
          <Link to="/account" className="hover:text-maroon">
            MY ACCOUNT
          </Link>{' '}
          &nbsp;/&nbsp; ORDER #{order.orderNumber}
        </p>

        {justPlaced && (
          <div className="mt-6 border border-sage/40 bg-beige-surface px-6 py-5">
            <p className="vasanthi-eyebrow text-sage">ORDER CONFIRMED</p>
            <h2 className="mt-1 font-serif text-[28px] text-ink">
              Thank you for your La Vastraa order
            </h2>
            <p className="mt-1 text-[13px] text-muted">
              {order.paymentMethod === 'BANK_UPI_TRANSFER'
                ? 'Your payment reference has been recorded and is awaiting admin verification.'
                : 'Your Cash on Delivery order has been placed and reserved in our atelier.'}
            </p>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
          <div>
            <h1 className="font-serif text-[38px] font-normal text-ink md:text-[46px]">
              Order #{order.orderNumber}
            </h1>
            <p className="mt-1 text-[12px] text-muted">
              Placed on {formatOrderDate(order.createdAt)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[12px] font-semibold tracking-[0.14em] text-sage uppercase">
              {ORDER_STATUS_LABEL[order.status]}
            </p>
            <p className="mt-1 text-[18px] font-semibold text-maroon">
              {formatInr(order.totalInr)}
            </p>
          </div>
        </div>

        {/* 4-Step Order Progress (Figma 07 Customer account) */}
        <section className="mt-8 bg-ivory p-6 md:p-8">
          <p className="text-[10px] font-semibold tracking-[0.16em] text-ink uppercase">
            ORDER TRACKING
          </p>
          {order.status === 'CANCELLED' ? (
            <p className="mt-3 text-[13px] text-maroon">
              This order was cancelled.
            </p>
          ) : (
            <>
              <div className="mt-5 h-[3px] w-full bg-hairline">
                <div
                  className="h-full bg-gold transition-all"
                  style={{ width: progressWidth }}
                />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 text-[10px] font-medium tracking-[0.12em] uppercase sm:grid-cols-4">
                {TRACKING_STEPS.map((step, idx) => {
                  const done = idx <= activeStep;
                  return (
                    <span
                      key={step.key}
                      className={done ? 'text-ink' : 'text-muted'}
                    >
                      {done ? '●' : '○'} &nbsp;{step.label}
                    </span>
                  );
                })}
              </div>
              {order.trackingNumber && (
                <p className="mt-4 text-[12px] text-ink">
                  Courier: <strong>{order.trackingCarrier ?? 'Courier'}</strong>{' '}
                  · Tracking #: <code className="font-mono">{order.trackingNumber}</code>
                </p>
              )}
              {order.estimatedDelivery && (
                <p className="mt-2 text-[12px] text-muted">
                  Estimated delivery: {order.estimatedDelivery}
                </p>
              )}
            </>
          )}
        </section>

        {/* Payment & Shipping Info */}
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="bg-beige-surface p-6 text-[13px]">
            <p className="text-[10px] font-semibold tracking-[0.16em] text-muted uppercase">
              PAYMENT DETAILS
            </p>
            <p className="mt-3 font-medium text-ink">
              {PAYMENT_METHOD_LABEL[order.paymentMethod]}
            </p>
            <p className="mt-1 text-[12px] text-maroon">
              Status: {PAYMENT_STATUS_LABEL[order.paymentStatus]}
            </p>
            {order.paymentReference && (
              <p className="mt-2 text-[12px] text-ink">
                UTR / Reference:{' '}
                <code className="font-mono">{order.paymentReference}</code>
              </p>
            )}
            {order.paymentNotes && (
              <p className="mt-2 text-[12px] text-muted">
                Admin note: {order.paymentNotes}
              </p>
            )}
          </div>

          <div className="bg-beige-surface p-6 text-[13px]">
            <p className="text-[10px] font-semibold tracking-[0.16em] text-muted uppercase">
              DELIVERY ADDRESS
            </p>
            <div className="mt-3 space-y-1 text-ink">
              <p className="font-medium">
                {order.shippingAddressJson.fullName}
              </p>
              <p>{order.shippingAddressJson.line1}</p>
              {order.shippingAddressJson.line2 && (
                <p>{order.shippingAddressJson.line2}</p>
              )}
              <p>
                {order.shippingAddressJson.city},{' '}
                {order.shippingAddressJson.state}{' '}
                {order.shippingAddressJson.postalCode}
              </p>
              <p className="text-muted">{order.shippingAddressJson.phone}</p>
            </div>
          </div>
        </div>

        {/* Ordered Items */}
        <section className="mt-6 bg-ivory p-6 md:p-8">
          <p className="text-[10px] font-semibold tracking-[0.16em] text-muted uppercase">
            ITEMS IN THIS ORDER
          </p>
          <div className="mt-4 divide-y divide-hairline">
            {order.items.map((item) => (
              <div key={item.id} className="flex items-center gap-5 py-4">
                <img
                  src={item.imageSnapshot}
                  alt={item.titleSnapshot}
                  className="h-24 w-20 object-cover object-top bg-beige-surface"
                />
                <div className="flex-1">
                  <p className="font-serif text-[22px] text-ink">
                    {item.titleSnapshot}
                  </p>
                  <p className="text-[11px] text-muted">
                    {item.colorSnapshot} · {item.blouseOption} · Qty{' '}
                    {item.quantity}
                  </p>
                </div>
                <p className="text-[14px] font-medium text-ink">
                  {formatInr(item.unitPriceInr * item.quantity)}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-6 border-t border-hairline pt-4 text-[13px] space-y-2">
            <div className="flex justify-between">
              <span className="text-muted">Subtotal</span>
              <span>{formatInr(order.subtotalInr)}</span>
            </div>
            {order.discountInr > 0 && (
              <div className="flex justify-between text-sage">
                <span>Discount ({order.promoCode})</span>
                <span>− {formatInr(order.discountInr)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted">Shipping</span>
              <span>
                {order.shippingInr === 0
                  ? 'Complimentary'
                  : formatInr(order.shippingInr)}
              </span>
            </div>
            <div className="flex justify-between pt-2 text-[15px] font-semibold text-maroon">
              <span>Total</span>
              <span>{formatInr(order.totalInr)}</span>
            </div>
          </div>
        </section>

        <div className="mt-8 flex flex-wrap gap-4">
          <Link to="/account?tab=orders" className="vasanthi-btn-primary">
            VIEW ALL ORDERS
          </Link>
          <Link to="/collections" className="vasanthi-btn-outline">
            CONTINUE SHOPPING
          </Link>
        </div>
      </div>
    </main>
  );
}
