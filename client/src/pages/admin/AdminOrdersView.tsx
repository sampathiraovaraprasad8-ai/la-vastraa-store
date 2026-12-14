import { useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api';
import {
  formatInr,
  formatOrderDate,
  ORDER_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
} from '../../lib/format';
import { OrderStatus, PaymentStatus } from '../../types/store';
import { AdminOrder } from './adminTypes';

interface AdminOrdersViewProps {
  initialPaymentFilter?: string;
  searchQuery?: string;
  onMutated: () => void;
}

const ORDER_STATUSES: OrderStatus[] = [
  'PLACED',
  'CONFIRMED',
  'PROCESSING',
  'DISPATCHED',
  'DELIVERED',
  'CANCELLED',
];

const PAYMENT_STATUSES: PaymentStatus[] = [
  'PENDING_COD',
  'AWAITING_VERIFICATION',
  'VERIFIED',
  'REJECTED',
  'PAID',
];

export function AdminOrdersView({
  initialPaymentFilter = '',
  searchQuery = '',
  onMutated,
}: AdminOrdersViewProps) {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [paymentFilter, setPaymentFilter] = useState(initialPaymentFilter);
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Drawer editable fields
  const [editStatus, setEditStatus] = useState<OrderStatus>('PLACED');
  const [editPaymentStatus, setEditPaymentStatus] =
    useState<PaymentStatus>('PENDING_COD');
  const [editPaymentNotes, setEditPaymentNotes] = useState('');
  const [editCarrier, setEditCarrier] = useState('');
  const [editTracking, setEditTracking] = useState('');
  const [editEta, setEditEta] = useState('');

  useEffect(() => {
    setPaymentFilter(initialPaymentFilter);
  }, [initialPaymentFilter]);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set('status', statusFilter);
      if (paymentFilter) qs.set('paymentStatus', paymentFilter);
      if (searchQuery.trim()) qs.set('search', searchQuery.trim());
      const res = await apiFetch<{ orders: AdminOrder[] }>(
        `/api/admin/orders?${qs.toString()}`,
      );
      setOrders(res.orders);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to load orders.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOrders();
  }, [statusFilter, paymentFilter, searchQuery]);

  const openEditor = (ord: AdminOrder) => {
    setSelectedOrder(ord);
    setEditStatus(ord.status);
    setEditPaymentStatus(ord.paymentStatus);
    setEditPaymentNotes(ord.paymentNotes ?? '');
    setEditCarrier(ord.trackingCarrier ?? '');
    setEditTracking(ord.trackingNumber ?? '');
    setEditEta(ord.estimatedDelivery ?? '');
    setMessage(null);
    setError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await apiFetch<{ order: AdminOrder }>(
        `/api/admin/orders/${selectedOrder.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: editStatus,
            paymentStatus: editPaymentStatus,
            paymentNotes: editPaymentNotes.trim() || null,
            trackingCarrier: editCarrier.trim() || null,
            trackingNumber: editTracking.trim() || null,
            estimatedDelivery: editEta.trim() || null,
          }),
        },
      );
      setSelectedOrder(res.order);
      setMessage(`Order #${res.order.orderNumber} updated.`);
      await loadOrders();
      onMutated();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to update order.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-[34px] font-normal text-ink">
            Orders &amp; Payment Verification
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            Verify Bank/UPI references, update dispatch tracking, and manage
            fulfillment.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <select
            aria-label="Filter by payment status"
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="h-10 border border-hairline bg-white px-3 text-[11px] font-semibold tracking-[0.1em] text-ink uppercase"
          >
            <option value="">All Payment Statuses</option>
            <option value="AWAITING_VERIFICATION">Awaiting Verification</option>
            <option value="PENDING_COD">Pending COD</option>
            <option value="VERIFIED">Verified</option>
            <option value="PAID">Paid</option>
            <option value="REJECTED">Rejected</option>
          </select>

          <select
            aria-label="Filter by order status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 border border-hairline bg-white px-3 text-[11px] font-semibold tracking-[0.1em] text-ink uppercase"
          >
            <option value="">All Order Statuses</option>
            {ORDER_STATUSES.map((st) => (
              <option key={st} value={st}>
                {ORDER_STATUS_LABEL[st]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {message && (
        <div
          role="status"
          className="border border-sage/40 bg-white px-4 py-3 text-[12px] text-sage"
        >
          {message}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="border border-maroon/40 bg-white px-4 py-3 text-[12px] text-maroon"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_420px]">
        {/* Orders List */}
        <div className="bg-white p-6">
          {loading ? (
            <p className="py-8 text-center text-[12px] text-muted">
              Loading orders…
            </p>
          ) : orders.length === 0 ? (
            <p className="py-8 text-center text-[12px] text-muted">
              No orders match the current filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-[12px]">
                <thead>
                  <tr className="border-b border-hairline text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
                    <th className="py-3 pr-3">ORDER</th>
                    <th className="py-3 pr-3">CUSTOMER</th>
                    <th className="py-3 pr-3">METHOD / REF</th>
                    <th className="py-3 pr-3">TOTAL</th>
                    <th className="py-3 pr-3">STATUS</th>
                    <th className="py-3 text-right">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {orders.map((ord) => (
                    <tr
                      key={ord.id}
                      className={
                        selectedOrder?.id === ord.id ? 'bg-admin-canvas' : ''
                      }
                    >
                      <td className="py-3.5 pr-3">
                        <p className="font-semibold text-ink">
                          #{ord.orderNumber}
                        </p>
                        <p className="text-[10px] text-muted">
                          {formatOrderDate(ord.createdAt)}
                        </p>
                      </td>
                      <td className="py-3.5 pr-3">
                        <p className="font-medium text-ink">
                          {ord.user?.name ?? ord.contactEmail}
                        </p>
                        <p className="text-[11px] text-muted">
                          {ord.contactEmail}
                        </p>
                      </td>
                      <td className="py-3.5 pr-3">
                        <p className="text-[11px] text-ink">
                          {PAYMENT_METHOD_LABEL[ord.paymentMethod]}
                        </p>
                        <p className="text-[10px] font-semibold text-maroon uppercase">
                          {PAYMENT_STATUS_LABEL[ord.paymentStatus]}
                        </p>
                        {ord.paymentReference && (
                          <p className="font-mono text-[10px] text-muted">
                            UTR: {ord.paymentReference}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 pr-3 font-medium text-ink">
                        {formatInr(ord.totalInr)}
                      </td>
                      <td className="py-3.5 pr-3 text-[10px] font-semibold tracking-[0.1em] text-sage uppercase">
                        {ORDER_STATUS_LABEL[ord.status]}
                      </td>
                      <td className="py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openEditor(ord)}
                          className="cursor-pointer border border-maroon px-3 py-1.5 text-[10px] font-semibold tracking-[0.12em] text-maroon uppercase hover:bg-maroon hover:text-ivory"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Selected Order Management Drawer */}
        <div className="bg-white p-6">
          {!selectedOrder ? (
            <div className="py-12 text-center text-[13px] text-muted">
              Select an order to verify payment, update status, or add shipping
              tracking.
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-5">
              <div className="border-b border-hairline pb-4">
                <p className="text-[10px] font-semibold tracking-[0.16em] text-gold uppercase">
                  MANAGE ORDER
                </p>
                <h2 className="mt-1 font-serif text-[28px] text-ink">
                  #{selectedOrder.orderNumber}
                </h2>
                <p className="text-[12px] text-muted">
                  {selectedOrder.shippingAddressJson.fullName} ·{' '}
                  {selectedOrder.shippingAddressJson.city},{' '}
                  {selectedOrder.shippingAddressJson.state}{' '}
                  {selectedOrder.shippingAddressJson.postalCode}
                </p>
              </div>

              {selectedOrder.paymentReference && (
                <div className="bg-admin-canvas p-3.5 text-[12px]">
                  <p className="text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
                    CUSTOMER PAYMENT REFERENCE
                  </p>
                  <p className="mt-1 font-mono text-[13px] font-semibold text-maroon">
                    {selectedOrder.paymentReference}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditPaymentStatus('VERIFIED');
                        if (editStatus === 'PLACED') setEditStatus('CONFIRMED');
                      }}
                      className="cursor-pointer bg-sage px-3 py-1 text-[10px] font-semibold tracking-[0.12em] text-white uppercase"
                    >
                      Approve Payment
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditPaymentStatus('REJECTED')}
                      className="cursor-pointer border border-maroon px-3 py-1 text-[10px] font-semibold tracking-[0.12em] text-maroon uppercase"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-order-status"
                  className="block text-[10px] font-semibold tracking-[0.14em] text-ink uppercase"
                >
                  ORDER STATUS
                </label>
                <select
                  id="admin-order-status"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as OrderStatus)}
                  className="mt-1.5 h-11 w-full border border-hairline bg-white px-3 text-[12px]"
                >
                  {ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {ORDER_STATUS_LABEL[st]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="admin-payment-status"
                  className="block text-[10px] font-semibold tracking-[0.14em] text-ink uppercase"
                >
                  PAYMENT VERIFICATION STATUS
                </label>
                <select
                  id="admin-payment-status"
                  value={editPaymentStatus}
                  onChange={(e) =>
                    setEditPaymentStatus(e.target.value as PaymentStatus)
                  }
                  className="mt-1.5 h-11 w-full border border-hairline bg-white px-3 text-[12px]"
                >
                  {PAYMENT_STATUSES.map((ps) => (
                    <option key={ps} value={ps}>
                      {PAYMENT_STATUS_LABEL[ps]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="admin-payment-notes"
                  className="block text-[10px] font-semibold tracking-[0.14em] text-ink uppercase"
                >
                  PAYMENT / ADMIN NOTES
                </label>
                <input
                  id="admin-payment-notes"
                  type="text"
                  value={editPaymentNotes}
                  onChange={(e) => setEditPaymentNotes(e.target.value)}
                  placeholder="e.g. Verified against ICICI statement"
                  className="mt-1.5 h-11 w-full border border-hairline bg-white px-3 text-[12px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="admin-carrier"
                    className="block text-[10px] font-semibold tracking-[0.14em] text-ink uppercase"
                  >
                    CARRIER
                  </label>
                  <input
                    id="admin-carrier"
                    type="text"
                    value={editCarrier}
                    onChange={(e) => setEditCarrier(e.target.value)}
                    placeholder="BlueDart"
                    className="mt-1.5 h-11 w-full border border-hairline bg-white px-3 text-[12px]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-tracking"
                    className="block text-[10px] font-semibold tracking-[0.14em] text-ink uppercase"
                  >
                    TRACKING #
                  </label>
                  <input
                    id="admin-tracking"
                    type="text"
                    value={editTracking}
                    onChange={(e) => setEditTracking(e.target.value)}
                    placeholder="BD99482716"
                    className="mt-1.5 h-11 w-full border border-hairline bg-white px-3 text-[12px]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-eta"
                  className="block text-[10px] font-semibold tracking-[0.14em] text-ink uppercase"
                >
                  ESTIMATED DELIVERY
                </label>
                <input
                  id="admin-eta"
                  type="text"
                  value={editEta}
                  onChange={(e) => setEditEta(e.target.value)}
                  placeholder="3–5 business days"
                  className="mt-1.5 h-11 w-full border border-hairline bg-white px-3 text-[12px]"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="vasanthi-btn-primary w-full cursor-pointer disabled:opacity-50"
              >
                {saving ? 'SAVING…' : 'SAVE ORDER UPDATE'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
