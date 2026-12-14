import { OrderStatus, PaymentMethod, PaymentStatus } from '../types/store';

export function formatInr(amount: number): string {
  return `₹ ${amount.toLocaleString('en-IN')}`;
}

export function formatOrderDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PLACED: 'Order Placed',
  CONFIRMED: 'Confirmed',
  PROCESSING: 'Processing',
  DISPATCHED: 'Dispatched',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  COD: 'Cash on Delivery',
  BANK_UPI_TRANSFER: 'Bank / UPI Transfer',
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  PENDING_COD: 'Cash on Delivery (Due on Delivery)',
  AWAITING_VERIFICATION: 'Awaiting Admin Verification',
  VERIFIED: 'Payment Verified',
  REJECTED: 'Verification Rejected',
  PAID: 'Paid',
};
