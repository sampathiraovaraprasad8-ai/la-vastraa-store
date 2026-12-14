import {
  formatInr,
  formatOrderDate,
  ORDER_STATUS_LABEL,
  PAYMENT_STATUS_LABEL,
} from '../../lib/format';
import { AdminOverviewResponse } from './adminTypes';

interface AdminOverviewViewProps {
  data: AdminOverviewResponse | null;
  adminName: string;
  onNavigateTab: (
    tab: 'orders' | 'inventory' | 'products',
    filter?: string,
  ) => void;
}

export function AdminOverviewView({
  data,
  adminName,
  onNavigateTab,
}: AdminOverviewViewProps) {
  const metrics = data?.metrics;
  const maxBarRevenue = Math.max(
    1,
    ...(data?.salesSeries ?? []).map((b) => b.revenueInr),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-[36px] font-normal text-ink md:text-[42px]">
            Good day, {adminName.split(' ')[0]}
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            Here is what is happening with your store today.
          </p>
        </div>
        <span className="text-[10px] font-semibold tracking-[0.16em] text-maroon uppercase">
          LAST 30 DAYS
        </span>
      </div>

      {(metrics?.awaitingVerificationCount ?? 0) > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-gold/60 bg-ivory px-5 py-3.5 text-[12px]">
          <p className="text-ink">
            <strong>{metrics?.awaitingVerificationCount}</strong> Bank / UPI
            transfer order(s) awaiting payment verification.
          </p>
          <button
            type="button"
            onClick={() => onNavigateTab('orders', 'AWAITING_VERIFICATION')}
            className="cursor-pointer text-[10px] font-semibold tracking-[0.14em] text-maroon uppercase underline"
          >
            REVIEW PAYMENTS →
          </button>
        </div>
      )}

      {/* 4 KPI Cards (Figma 08 Admin dashboard) */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4 xl:gap-5">
        <div className="bg-white p-5">
          <p className="text-[10px] font-semibold tracking-[0.16em] text-muted uppercase">
            TOTAL SALES
          </p>
          <p className="mt-3 text-[22px] font-semibold text-ink md:text-[25px]">
            {formatInr(metrics?.totalRevenueInr ?? 0)}
          </p>
          <p className="mt-2 text-[10px] font-medium text-sage">
            Active revenue
          </p>
        </div>
        <div className="bg-white p-5">
          <p className="text-[10px] font-semibold tracking-[0.16em] text-muted uppercase">
            ORDERS
          </p>
          <p className="mt-3 text-[22px] font-semibold text-ink md:text-[25px]">
            {metrics?.totalOrders ?? 0}
          </p>
          <p className="mt-2 text-[10px] font-medium text-sage">
            {metrics?.awaitingVerificationCount ?? 0} awaiting verification
          </p>
        </div>
        <div className="bg-white p-5">
          <p className="text-[10px] font-semibold tracking-[0.16em] text-muted uppercase">
            AVERAGE ORDER
          </p>
          <p className="mt-3 text-[22px] font-semibold text-ink md:text-[25px]">
            {formatInr(metrics?.averageOrderInr ?? 0)}
          </p>
          <p className="mt-2 text-[10px] font-medium text-muted">
            {metrics?.totalProducts ?? 0} sarees in catalog
          </p>
        </div>
        <div className="bg-white p-5">
          <p className="text-[10px] font-semibold tracking-[0.16em] text-muted uppercase">
            CUSTOMERS
          </p>
          <p className="mt-3 text-[22px] font-semibold text-ink md:text-[25px]">
            {metrics?.totalCustomers ?? 0}
          </p>
          <p className="mt-2 text-[10px] font-medium text-sage">
            Registered accounts
          </p>
        </div>
      </div>

      {/* Sales Overview + Inventory Snapshot */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.8fr_1fr]">
        <div className="bg-white p-6">
          <h2 className="text-[15px] font-semibold text-ink">Sales overview</h2>
          <p className="mt-1 text-[11px] text-muted">
            Revenue over the last 30 days
          </p>

          <div className="relative mt-6 flex h-[210px] items-end justify-between gap-2 border-b border-hairline px-2 pt-6 pb-2">
            {/* Subtle background gridlines matching Figma */}
            <div className="pointer-events-none absolute inset-x-0 top-8 h-px bg-hairline/70" />
            <div className="pointer-events-none absolute inset-x-0 top-20 h-px bg-hairline/70" />
            <div className="pointer-events-none absolute inset-x-0 top-32 h-px bg-hairline/70" />

            {(data?.salesSeries ?? []).map((bar, idx, arr) => {
              const heightPct =
                bar.revenueInr === 0
                  ? 8
                  : Math.max(12, Math.round((bar.revenueInr / maxBarRevenue) * 100));
              const isLatest = idx === arr.length - 1;
              return (
                <div
                  key={bar.label}
                  className="group relative z-10 flex h-full flex-1 flex-col items-center justify-end"
                  title={`${bar.label}: ${formatInr(bar.revenueInr)}`}
                >
                  <div
                    className={`w-full max-w-[22px] transition-all ${
                      isLatest ? 'bg-maroon' : 'bg-beige group-hover:bg-gold'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
              );
            })}
          </div>

          <div className="mt-2 flex justify-between text-[9px] tracking-[0.1em] text-muted uppercase">
            {(data?.salesSeries ?? [])
              .filter((_, idx) => idx % 2 === 0 || idx === 11)
              .map((bar) => (
                <span key={bar.label}>{bar.label}</span>
              ))}
          </div>
        </div>

        <div className="flex flex-col justify-between bg-white p-6">
          <div>
            <h2 className="text-[15px] font-semibold text-ink">
              Inventory snapshot
            </h2>
            <p className="mt-1 text-[11px] text-muted">
              Products needing attention
            </p>
            <div className="mt-4 divide-y divide-hairline border-t border-hairline">
              {(data?.lowStockProducts ?? []).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between py-3.5 text-[11px]"
                >
                  <span className="font-medium text-ink">{item.title}</span>
                  <span
                    className={`font-semibold tracking-[0.1em] uppercase ${
                      item.stockCount <= 5 ? 'text-maroon' : 'text-muted'
                    }`}
                  >
                    {item.stockCount} LEFT
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('inventory')}
            className="mt-6 cursor-pointer text-left text-[10px] font-semibold tracking-[0.16em] text-maroon uppercase hover:opacity-75"
          >
            MANAGE INVENTORY &nbsp;→
          </button>
        </div>
      </div>

      {/* Recent Orders Table */}
      <div className="bg-white p-6">
        <div className="flex items-center justify-between border-b border-hairline pb-4">
          <h2 className="text-[15px] font-semibold text-ink">Recent orders</h2>
          <button
            type="button"
            onClick={() => onNavigateTab('orders')}
            className="cursor-pointer text-[10px] font-semibold tracking-[0.16em] text-maroon uppercase hover:opacity-75"
          >
            VIEW ALL ORDERS &nbsp;→
          </button>
        </div>

        {(data?.recentOrders ?? []).length === 0 ? (
          <p className="py-8 text-center text-[12px] text-muted">
            No customer orders recorded yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-hairline text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
                  <th className="py-3 pr-4">ORDER</th>
                  <th className="py-3 pr-4">CUSTOMER</th>
                  <th className="py-3 pr-4">DATE</th>
                  <th className="py-3 pr-4">ITEMS</th>
                  <th className="py-3 pr-4">TOTAL</th>
                  <th className="py-3 pr-4">PAYMENT</th>
                  <th className="py-3">STATUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {data?.recentOrders.map((ord) => (
                  <tr key={ord.id}>
                    <td className="py-3.5 pr-4 font-semibold text-ink">
                      #{ord.orderNumber}
                    </td>
                    <td className="py-3.5 pr-4 text-ink">
                      {ord.user?.name ?? ord.contactEmail}
                    </td>
                    <td className="py-3.5 pr-4 text-muted">
                      {formatOrderDate(ord.createdAt)}
                    </td>
                    <td className="py-3.5 pr-4 text-ink">
                      {ord._count?.items ?? 1} item(s)
                    </td>
                    <td className="py-3.5 pr-4 font-medium text-ink">
                      {formatInr(ord.totalInr)}
                    </td>
                    <td className="py-3.5 pr-4 text-[10px] font-semibold uppercase text-maroon">
                      {PAYMENT_STATUS_LABEL[ord.paymentStatus]}
                    </td>
                    <td className="py-3.5 text-[10px] font-semibold tracking-[0.1em] text-sage uppercase">
                      {ORDER_STATUS_LABEL[ord.status]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
