import { useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api';
import { formatInr, formatOrderDate, ORDER_STATUS_LABEL } from '../../lib/format';
import { OrderRecord } from '../../types/store';
import { AdminCustomer } from './adminTypes';

interface AdminCustomersViewProps {
  searchQuery?: string;
}

interface CustomerDetailResponse {
  customer: {
    id: string;
    email: string;
    name: string;
    phone: string | null;
    role: 'CUSTOMER' | 'ADMIN';
    isActive: boolean;
    createdAt: string;
    orders: OrderRecord[];
  };
}

export function AdminCustomersView({
  searchQuery = '',
}: AdminCustomersViewProps) {
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [selected, setSelected] = useState<CustomerDetailResponse['customer'] | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  const loadCustomers = async () => {
    const qs = searchQuery.trim()
      ? `?search=${encodeURIComponent(searchQuery.trim())}`
      : '';
    const res = await apiFetch<{ customers: AdminCustomer[] }>(
      `/api/admin/customers${qs}`,
    );
    setCustomers(res.customers);
  };

  useEffect(() => {
    void loadCustomers();
  }, [searchQuery]);

  const inspectCustomer = async (id: string) => {
    setError(null);
    const res = await apiFetch<CustomerDetailResponse>(
      `/api/admin/customers/${id}`,
    );
    setSelected(res.customer);
  };

  const toggleActive = async (c: AdminCustomer) => {
    setError(null);
    try {
      await apiFetch(`/api/admin/customers/${c.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !c.isActive }),
      });
      await loadCustomers();
      if (selected?.id === c.id) {
        await inspectCustomer(c.id);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to update account.',
      );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-[34px] font-normal text-ink">
          Customers
        </h1>
        <p className="mt-1 text-[13px] text-muted">
          View registered customers, order history, and account access.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="border border-maroon/40 bg-white px-4 py-3 text-[12px] text-maroon"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="bg-white p-6">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-hairline text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
                  <th className="py-3 pr-3">CUSTOMER</th>
                  <th className="py-3 pr-3">ROLE</th>
                  <th className="py-3 pr-3">ORDERS</th>
                  <th className="py-3 pr-3">SPENT</th>
                  <th className="py-3 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3.5 pr-3">
                      <p className="font-medium text-ink">{c.name}</p>
                      <p className="text-[11px] text-muted">{c.email}</p>
                    </td>
                    <td className="py-3.5 pr-3 text-[10px] font-semibold uppercase text-maroon">
                      {c.role} {!c.isActive && '(DISABLED)'}
                    </td>
                    <td className="py-3.5 pr-3 text-ink">{c.orderCount}</td>
                    <td className="py-3.5 pr-3 font-medium text-ink">
                      {formatInr(c.totalSpentInr)}
                    </td>
                    <td className="py-3.5 text-right space-x-3">
                      <button
                        type="button"
                        onClick={() => void inspectCustomer(c.id)}
                        className="cursor-pointer text-[10px] font-semibold tracking-[0.12em] text-maroon uppercase hover:underline"
                      >
                        Inspect
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleActive(c)}
                        className="cursor-pointer text-[10px] font-semibold tracking-[0.12em] text-muted uppercase hover:text-maroon"
                      >
                        {c.isActive ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white p-6">
          {!selected ? (
            <p className="py-10 text-center text-[12px] text-muted">
              Select a customer to view profile details and order history.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="border-b border-hairline pb-4">
                <p className="text-[10px] font-semibold tracking-[0.14em] text-gold uppercase">
                  {selected.role} · {selected.isActive ? 'ACTIVE' : 'DISABLED'}
                </p>
                <h2 className="mt-1 font-serif text-[26px] text-ink">
                  {selected.name}
                </h2>
                <p className="text-[12px] text-muted">{selected.email}</p>
                {selected.phone && (
                  <p className="text-[12px] text-muted">{selected.phone}</p>
                )}
              </div>

              <p className="text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
                ORDER HISTORY ({selected.orders.length})
              </p>

              {selected.orders.length === 0 ? (
                <p className="text-[12px] text-muted">No orders yet.</p>
              ) : (
                <div className="divide-y divide-hairline">
                  {selected.orders.map((ord) => (
                    <div
                      key={ord.id}
                      className="flex items-center justify-between py-3 text-[12px]"
                    >
                      <div>
                        <p className="font-semibold text-ink">
                          #{ord.orderNumber}
                        </p>
                        <p className="text-[11px] text-muted">
                          {formatOrderDate(ord.createdAt)} ·{' '}
                          {ORDER_STATUS_LABEL[ord.status]}
                        </p>
                      </div>
                      <p className="font-medium text-maroon">
                        {formatInr(ord.totalInr)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
