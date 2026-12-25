import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { apiFetch } from '../lib/api';
import {
  formatInr,
  formatOrderDate,
  ORDER_STATUS_LABEL,
  PAYMENT_STATUS_LABEL,
} from '../lib/format';
import {
  CustomerAddress,
  OrderRecord,
  OrderStatus,
  WishlistEntry,
} from '../types/store';

type AccountTab =
  | 'overview'
  | 'orders'
  | 'track'
  | 'wishlist'
  | 'addresses'
  | 'profile';

interface AccountMeFullResponse {
  profile: {
    id: string;
    email: string;
    name: string;
    phone: string | null;
    avatarUrl: string | null;
    role: 'CUSTOMER' | 'ADMIN';
  } | null;
  counts: {
    orderCount: number;
    wishlistCount: number;
    addressCount: number;
  };
  recentOrder: OrderRecord | null;
  defaultAddress: CustomerAddress | null;
  wishlistPreview: WishlistEntry[];
}

function getOrderStepPercent(status: OrderStatus): string {
  if (status === 'PLACED') return '25%';
  if (status === 'CONFIRMED' || status === 'PROCESSING') return '50%';
  if (status === 'DISPATCHED') return '75%';
  if (status === 'DELIVERED') return '100%';
  return '0%';
}

export function AccountPage() {
  const { user, refreshUser, logout } = useAuth();
  const { addToCart, toggleWishlist, refreshWishlist } = useCart();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const tabParam = (searchParams.get('tab') as AccountTab) || 'overview';
  const activeTab: AccountTab = [
    'overview',
    'orders',
    'track',
    'wishlist',
    'addresses',
    'profile',
  ].includes(tabParam)
    ? tabParam
    : 'overview';

  const [overview, setOverview] = useState<AccountMeFullResponse | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [wishlistItems, setWishlistItems] = useState<WishlistEntry[]>([]);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Track order lookup
  const [trackInput, setTrackInput] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<OrderRecord | null>(null);

  // Profile edit state
  const [profileName, setProfileName] = useState(user?.name ?? '');
  const [profilePhone, setProfilePhone] = useState(user?.phone ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  // New address form state
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrForm, setAddrForm] = useState({
    fullName: user?.name ?? '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postalCode: '',
    isDefault: false,
  });

  const loadAccountData = async () => {
    try {
      const [meRes, ordersRes, wishRes, addrRes] = await Promise.all([
        apiFetch<AccountMeFullResponse>('/api/account/me'),
        apiFetch<{ orders: OrderRecord[] }>('/api/orders'),
        apiFetch<{ items: WishlistEntry[] }>('/api/wishlist'),
        apiFetch<{ addresses: CustomerAddress[] }>('/api/account/addresses'),
      ]);
      setOverview(meRes);
      setOrders(ordersRes.orders);
      setWishlistItems(wishRes.items);
      setAddresses(addrRes.addresses);
      if (meRes.profile) {
        setProfileName(meRes.profile.name);
        setProfilePhone(meRes.profile.phone ?? '');
      }
      if (!trackedOrder && ordersRes.orders[0]) {
        setTrackedOrder(ordersRes.orders[0]);
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to load account data.',
      );
    }
  };

  useEffect(() => {
    void loadAccountData();
  }, []);

  const selectTab = (tab: AccountTab) => {
    setStatusMessage(null);
    setErrorMessage(null);
    setSearchParams(tab === 'overview' ? {} : { tab });
  };

  const handleTrackLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!trackInput.trim()) return;
    try {
      const res = await apiFetch<{ order: OrderRecord }>(
        `/api/orders/${encodeURIComponent(trackInput.trim())}`,
      );
      setTrackedOrder(res.order);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Order number not found.',
      );
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await apiFetch('/api/account/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name: profileName, phone: profilePhone }),
      });
      await refreshUser();
      await loadAccountData();
      setStatusMessage('Profile details updated.');
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save profile.',
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await apiFetch('/api/account/addresses', {
        method: 'POST',
        body: JSON.stringify(addrForm),
      });
      setAddrForm({
        fullName: user?.name ?? '',
        phone: '',
        line1: '',
        line2: '',
        city: '',
        state: '',
        postalCode: '',
        isDefault: false,
      });
      setShowAddrForm(false);
      await loadAccountData();
      setStatusMessage('Address saved.');
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save address.',
      );
    }
  };

  const handleDeleteAddress = async (id: string) => {
    await apiFetch(`/api/account/addresses/${id}`, { method: 'DELETE' });
    await loadAccountData();
  };

  const handleSetDefaultAddress = async (addr: CustomerAddress) => {
    await apiFetch(`/api/account/addresses/${addr.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        fullName: addr.fullName,
        phone: addr.phone,
        line1: addr.line1,
        line2: addr.line2 ?? '',
        city: addr.city,
        state: addr.state,
        postalCode: addr.postalCode,
        isDefault: true,
      }),
    });
    await loadAccountData();
  };

  const handleRemoveWishlist = async (productId: string) => {
    await toggleWishlist(productId);
    await refreshWishlist();
    await loadAccountData();
  };

  const handleMoveToBag = async (entry: WishlistEntry) => {
    await addToCart(entry.product, 1);
    setStatusMessage(`${entry.product.title} added to your shopping bag.`);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/sign-in');
  };

  const displayName = overview?.profile?.name ?? user?.name ?? 'Guest';
  const recentOrder = overview?.recentOrder;

  const navItems: { id: AccountTab; label: string }[] = [
    { id: 'overview', label: 'ACCOUNT OVERVIEW' },
    { id: 'orders', label: 'My orders' },
    { id: 'track', label: 'Track an order' },
    { id: 'wishlist', label: 'Wishlist' },
    { id: 'addresses', label: 'Saved addresses' },
    { id: 'profile', label: 'Profile details' },
  ];

  return (
    <main className="bg-ivory-page py-10 md:py-14">
      <div className="mx-auto max-w-[1440px] px-6 md:px-[72px]">
        <p className="text-[11px] font-medium tracking-[0.16em] text-muted uppercase">
          <Link to="/" className="hover:text-maroon">
            HOME
          </Link>{' '}
          &nbsp;/&nbsp; MY ACCOUNT
        </p>
        <h1 className="mt-3 font-serif text-[44px] font-normal text-ink md:text-[54px]">
          My account
        </h1>
        <p className="mt-1.5 text-[16px] text-ink/80">
          Welcome back, {displayName}.
        </p>

        {statusMessage && (
          <div
            role="status"
            className="mt-5 border border-sage/40 bg-beige-surface px-4 py-3 text-[14px] text-ink"
          >
            {statusMessage}
          </div>
        )}
        {errorMessage && (
          <div
            role="alert"
            className="mt-5 border border-maroon/40 bg-beige-surface px-4 py-3 text-[14px] text-maroon"
          >
            {errorMessage}
          </div>
        )}

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[270px_1fr]">
          {/* Sidebar Navigation (Figma 07 Customer account) */}
          <aside className="h-fit border border-hairline/70 bg-beige-surface p-5 md:p-6">
            <p className="mb-4 border-b border-hairline pb-3 text-[11px] font-semibold tracking-[0.18em] text-gold uppercase">
              Account Menu
            </p>
            <nav
              aria-label="Account navigation"
              className="flex flex-wrap gap-2 lg:flex-col lg:gap-1.5 text-[15px]"
            >
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`cursor-pointer border-l-2 px-3 py-2 text-left transition-colors ${
                    activeTab === item.id
                      ? 'border-maroon bg-ivory/80 font-semibold text-maroon'
                      : 'border-transparent text-ink hover:border-gold/60 hover:bg-ivory/40 hover:text-maroon'
                  }`}
                >
                  {item.label === 'ACCOUNT OVERVIEW' ? 'Account overview' : item.label}
                </button>
              ))}
              <div className="my-2 hidden border-t border-hairline lg:block" />
              {user?.role === 'ADMIN' && (
                <Link
                  to="/admin"
                  className="px-3 py-2 font-semibold text-maroon underline-offset-4 hover:underline"
                >
                  Open Admin Console →
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="cursor-pointer px-3 py-2 text-left font-medium text-maroon hover:opacity-75"
              >
                Sign out
              </button>
            </nav>
          </aside>

          {/* Active Tab Content */}
          <section key={activeTab} className="vasanthi-panel-enter border border-hairline/60 bg-ivory p-6 md:p-9">
            {activeTab === 'overview' && (
              <div className="space-y-10">
                {/* Recent Order */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-4">
                    <h2 className="font-serif text-[32px] font-normal text-ink md:text-[34px]">
                      Your recent order
                    </h2>
                    <button
                      type="button"
                      onClick={() => selectTab('orders')}
                      className="cursor-pointer text-[12px] font-semibold tracking-[0.14em] text-maroon uppercase hover:underline"
                    >
                      VIEW ALL ORDERS &nbsp;→
                    </button>
                  </div>

                  {recentOrder ? (
                    <div className="mt-6">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="flex items-start gap-5">
                          <img
                            src={
                              recentOrder.items[0]?.imageSnapshot ??
                              '/images/saree-maroon-kumud.png'
                            }
                            alt={
                              recentOrder.items[0]?.titleSnapshot ??
                              'Ordered saree'
                            }
                            className="h-36 w-28 object-cover object-top bg-beige-surface"
                          />
                          <div className="text-[15px] leading-relaxed">
                            <p className="text-[14px] font-semibold tracking-[0.08em] text-ink uppercase">
                              ORDER #{recentOrder.orderNumber}
                            </p>
                            <p className="mt-1.5 font-medium text-ink">
                              {recentOrder.items[0]?.titleSnapshot}
                              {recentOrder.items.length > 1
                                ? ` + ${recentOrder.items.length - 1} more`
                                : ''}
                            </p>
                            <p className="text-[14px] text-muted">
                              {recentOrder.items[0]?.colorSnapshot} · Qty{' '}
                              {recentOrder.items.reduce(
                                (s, i) => s + i.quantity,
                                0,
                              )}
                            </p>
                            <Link
                              to={`/orders/${recentOrder.orderNumber}`}
                              className="mt-3 inline-block text-[12px] font-semibold tracking-[0.14em] text-maroon uppercase hover:underline"
                            >
                              VIEW DETAILS →
                            </Link>
                          </div>
                        </div>

                        <div className="text-right">
                          <p className="text-[12px] font-semibold tracking-[0.14em] text-sage uppercase">
                            {ORDER_STATUS_LABEL[recentOrder.status]}
                          </p>
                          <p className="mt-2 text-[17px] font-semibold text-ink">
                            {formatInr(recentOrder.totalInr)}
                          </p>
                          <p className="mt-1 text-[12px] text-muted">
                            {PAYMENT_STATUS_LABEL[recentOrder.paymentStatus]}
                          </p>
                        </div>
                      </div>

                      {recentOrder.status !== 'CANCELLED' && (
                        <div className="mt-7">
                          <p className="text-[12px] font-semibold tracking-[0.14em] text-ink uppercase">
                            ORDER PROGRESS
                          </p>
                          <div className="mt-3 h-[4px] w-full bg-hairline">
                            <div
                              className="h-full bg-gold"
                              style={{
                                width: getOrderStepPercent(recentOrder.status),
                              }}
                            />
                          </div>
                          <div className="mt-3 flex flex-wrap justify-between gap-2 text-[12px] font-medium tracking-[0.1em] text-muted uppercase">
                            <span>ORDER PLACED</span>
                            <span>CONFIRMED</span>
                            <span>DISPATCHED</span>
                            <span>DELIVERED</span>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-6 border border-hairline/70 bg-beige-surface p-6 text-[15px] text-ink/80">
                      You have not placed an order yet.{' '}
                      <Link
                        to="/collections"
                        className="font-semibold text-maroon underline underline-offset-4 hover:opacity-80"
                      >
                        Explore sarees
                      </Link>
                    </div>
                  )}
                </div>

                {/* Saved Address & Profile Summary */}
                <div className="border-t border-hairline pt-8">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-serif text-[32px] font-normal text-ink md:text-[34px]">
                      Saved addresses
                    </h2>
                    <button
                      type="button"
                      onClick={() => selectTab('addresses')}
                      className="cursor-pointer text-[12px] font-semibold tracking-[0.14em] text-maroon uppercase hover:underline"
                    >
                      MANAGE &nbsp;→
                    </button>
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
                    <div className="border border-hairline/70 bg-beige-surface p-6 text-[15px] leading-relaxed">
                      <p className="text-[12px] font-semibold tracking-[0.14em] text-maroon uppercase">
                        DEFAULT ADDRESS
                      </p>
                      {overview?.defaultAddress ? (
                        <div className="mt-3 text-ink">
                          <p className="font-semibold">
                            {overview.defaultAddress.fullName}
                          </p>
                          <p>{overview.defaultAddress.line1}</p>
                          <p>
                            {overview.defaultAddress.city},{' '}
                            {overview.defaultAddress.state}{' '}
                            {overview.defaultAddress.postalCode}
                          </p>
                        </div>
                      ) : (
                        <p className="mt-3 text-ink/75">No address saved yet.</p>
                      )}
                    </div>

                    <div className="border border-hairline/70 bg-beige-surface p-6 text-[15px] leading-relaxed">
                      <p className="text-[12px] font-semibold tracking-[0.14em] text-maroon uppercase">
                        PROFILE DETAILS
                      </p>
                      <div className="mt-3 text-ink">
                        <p className="font-semibold">{displayName}</p>
                        <p className="mt-0.5 break-all">{user?.email}</p>
                        <p className="mt-0.5 text-ink/75">
                          {overview?.profile?.phone ?? 'No phone added'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Wishlist Preview */}
                <div className="border-t border-hairline pt-8">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-serif text-[32px] font-normal text-ink md:text-[34px]">
                      Your wishlist
                    </h2>
                    <button
                      type="button"
                      onClick={() => selectTab('wishlist')}
                      className="cursor-pointer text-[12px] font-semibold tracking-[0.14em] text-maroon uppercase hover:underline"
                    >
                      VIEW WISHLIST &nbsp;→
                    </button>
                  </div>

                  {wishlistItems.length > 0 ? (
                    <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                      {wishlistItems.slice(0, 2).map((entry) => (
                        <Link
                          key={entry.id}
                          to={`/product/${entry.product.slug}`}
                          className="flex items-center gap-4 border border-hairline/70 bg-beige-surface p-4 transition-colors hover:border-maroon"
                        >
                          <img
                            src={
                              entry.product.images[0]?.url ??
                              '/images/saree-rose-gulabi.png'
                            }
                            alt={entry.product.title}
                            className="h-28 w-20 object-cover object-top"
                          />
                          <div>
                            <p className="font-serif text-[23px] text-ink">
                              {entry.product.title}
                            </p>
                            <p className="mt-1 text-[14px] font-semibold text-maroon">
                              {formatInr(entry.product.priceInr)}
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-4 text-[15px] text-ink/75">
                      Save your favourite sarees while browsing to see them here.
                    </p>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'orders' && (
              <div>
                <h2 className="border-b border-hairline pb-4 font-serif text-[32px] font-normal text-ink md:text-[34px]">
                  My orders ({orders.length})
                </h2>
                {orders.length === 0 ? (
                  <p className="mt-6 text-[15px] text-ink/75">
                    No orders placed yet.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-hairline">
                    {orders.map((ord) => (
                      <div
                        key={ord.id}
                        className="flex flex-wrap items-center justify-between gap-4 py-5"
                      >
                        <div>
                          <Link
                            to={`/orders/${ord.orderNumber}`}
                            className="text-[16px] font-semibold text-maroon hover:underline"
                          >
                            Order #{ord.orderNumber}
                          </Link>
                          <p className="mt-1 text-[14px] text-muted">
                            {formatOrderDate(ord.createdAt)} ·{' '}
                            {ord.items.length} line item(s) ·{' '}
                            {PAYMENT_STATUS_LABEL[ord.paymentStatus]}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-[12px] font-semibold tracking-[0.14em] text-sage uppercase">
                            {ORDER_STATUS_LABEL[ord.status]}
                          </p>
                          <p className="mt-1 text-[16px] font-semibold text-ink">
                            {formatInr(ord.totalInr)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'track' && (
              <div>
                <h2 className="border-b border-hairline pb-4 font-serif text-[32px] font-normal text-ink md:text-[34px]">
                  Track an order
                </h2>
                <form
                  onSubmit={handleTrackLookup}
                  className="mt-6 flex flex-col gap-3 sm:flex-row"
                >
                  <label htmlFor="track-order-input" className="sr-only">
                    Order number
                  </label>
                  <input
                    id="track-order-input"
                    type="text"
                    value={trackInput}
                    onChange={(e) => setTrackInput(e.target.value)}
                    placeholder="Enter order number (e.g. VS10300A)"
                    className="h-[50px] flex-1 border border-hairline bg-white px-4 text-[15px] text-ink focus:border-maroon focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="vasanthi-btn-primary cursor-pointer"
                  >
                    TRACK ORDER
                  </button>
                </form>

                {trackedOrder && (
                  <div className="mt-8 border border-hairline/70 bg-beige-surface p-6">
                    <div className="flex flex-wrap justify-between gap-3">
                      <div>
                        <p className="text-[16px] font-semibold text-ink">
                          Order #{trackedOrder.orderNumber}
                        </p>
                        <p className="mt-0.5 text-[14px] text-muted">
                          {ORDER_STATUS_LABEL[trackedOrder.status]} ·{' '}
                          {PAYMENT_STATUS_LABEL[trackedOrder.paymentStatus]}
                        </p>
                      </div>
                      <Link
                        to={`/orders/${trackedOrder.orderNumber}`}
                        className="text-[12px] font-semibold tracking-[0.14em] text-maroon uppercase underline"
                      >
                        OPEN FULL RECEIPT →
                      </Link>
                    </div>
                    <div className="mt-5 h-[4px] w-full bg-hairline">
                      <div
                        className="h-full bg-gold"
                        style={{
                          width: getOrderStepPercent(trackedOrder.status),
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'wishlist' && (
              <div>
                <h2 className="border-b border-hairline pb-4 font-serif text-[32px] font-normal text-ink md:text-[34px]">
                  Wishlist ({wishlistItems.length})
                </h2>
                {wishlistItems.length === 0 ? (
                  <div className="mt-6">
                    <p className="text-[15px] text-ink/75">
                      Your wishlist is empty.
                    </p>
                    <Link to="/collections" className="vasanthi-btn-outline mt-5">
                      DISCOVER SAREES
                    </Link>
                  </div>
                ) : (
                  <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
                    {wishlistItems.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex gap-4 border border-hairline bg-white p-4"
                      >
                        <Link
                          to={`/product/${entry.product.slug}`}
                          className="h-32 w-24 shrink-0 overflow-hidden bg-beige-surface"
                        >
                          <img
                            src={
                              entry.product.images[0]?.url ??
                              '/images/saree-maroon-kumud.png'
                            }
                            alt={entry.product.title}
                            className="size-full object-cover object-top"
                          />
                        </Link>
                        <div className="flex flex-1 flex-col justify-between">
                          <div>
                            <Link
                              to={`/product/${entry.product.slug}`}
                              className="font-serif text-[22px] text-ink hover:text-maroon"
                            >
                              {entry.product.title}
                            </Link>
                            <p className="mt-1 text-[14px] font-semibold text-maroon">
                              {formatInr(entry.product.priceInr)}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-3 pt-2">
                            <button
                              type="button"
                              disabled={entry.product.stockCount < 1}
                              onClick={() => void handleMoveToBag(entry)}
                              className="cursor-pointer bg-maroon px-3.5 py-2 text-[11px] font-semibold tracking-[0.14em] text-white uppercase disabled:opacity-50"
                            >
                              ADD TO BAG
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleRemoveWishlist(entry.productId)
                              }
                              className="cursor-pointer text-[11px] font-semibold tracking-[0.14em] text-muted uppercase hover:text-maroon"
                            >
                              REMOVE
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'addresses' && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
                  <h2 className="font-serif text-[32px] font-normal text-ink md:text-[34px]">
                    Saved addresses
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowAddrForm((prev) => !prev)}
                    className="vasanthi-btn-outline cursor-pointer h-10 px-5"
                  >
                    {showAddrForm ? 'CANCEL' : '+ ADD ADDRESS'}
                  </button>
                </div>

                {showAddrForm && (
                  <form
                    onSubmit={handleCreateAddress}
                    className="mt-6 space-y-4 border border-hairline bg-beige-surface p-6"
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <input
                        type="text"
                        required
                        placeholder="Full name"
                        value={addrForm.fullName}
                        onChange={(e) =>
                          setAddrForm({ ...addrForm, fullName: e.target.value })
                        }
                        className="h-12 border border-hairline bg-white px-3.5 text-[15px]"
                      />
                      <input
                        type="tel"
                        required
                        placeholder="Phone number"
                        value={addrForm.phone}
                        onChange={(e) =>
                          setAddrForm({ ...addrForm, phone: e.target.value })
                        }
                        className="h-12 border border-hairline bg-white px-3.5 text-[15px]"
                      />
                    </div>
                    <input
                      type="text"
                      required
                      placeholder="Street address"
                      value={addrForm.line1}
                      onChange={(e) =>
                        setAddrForm({ ...addrForm, line1: e.target.value })
                      }
                      className="h-12 w-full border border-hairline bg-white px-3.5 text-[15px]"
                    />
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <input
                        type="text"
                        required
                        placeholder="City"
                        value={addrForm.city}
                        onChange={(e) =>
                          setAddrForm({ ...addrForm, city: e.target.value })
                        }
                        className="h-12 border border-hairline bg-white px-3.5 text-[15px]"
                      />
                      <input
                        type="text"
                        required
                        placeholder="State"
                        value={addrForm.state}
                        onChange={(e) =>
                          setAddrForm({ ...addrForm, state: e.target.value })
                        }
                        className="h-12 border border-hairline bg-white px-3.5 text-[15px]"
                      />
                      <input
                        type="text"
                        required
                        placeholder="PIN code"
                        value={addrForm.postalCode}
                        onChange={(e) =>
                          setAddrForm({
                            ...addrForm,
                            postalCode: e.target.value,
                          })
                        }
                        className="h-12 border border-hairline bg-white px-3.5 text-[15px]"
                      />
                    </div>
                    <label className="inline-flex items-center gap-2.5 text-[14px]">
                      <input
                        type="checkbox"
                        checked={addrForm.isDefault}
                        onChange={(e) =>
                          setAddrForm({
                            ...addrForm,
                            isDefault: e.target.checked,
                          })
                        }
                        className="accent-maroon"
                      />
                      <span>Set as default address</span>
                    </label>
                    <div>
                      <button
                        type="submit"
                        className="vasanthi-btn-primary cursor-pointer"
                      >
                        SAVE ADDRESS
                      </button>
                    </div>
                  </form>
                )}

                <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
                  {addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="flex flex-col justify-between border border-hairline/70 bg-beige-surface p-6 text-[15px] leading-relaxed"
                    >
                      <div>
                        {addr.isDefault && (
                          <p className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-maroon uppercase">
                            DEFAULT ADDRESS
                          </p>
                        )}
                        <p className="font-semibold text-ink">
                          {addr.fullName}
                        </p>
                        <p className="mt-1 text-ink">{addr.line1}</p>
                        <p className="text-ink">
                          {addr.city}, {addr.state} {addr.postalCode}
                        </p>
                        <p className="mt-1 text-muted">{addr.phone}</p>
                      </div>
                      <div className="mt-4 flex gap-4 text-[12px] font-semibold tracking-[0.14em] uppercase">
                        {!addr.isDefault && (
                          <button
                            type="button"
                            onClick={() => void handleSetDefaultAddress(addr)}
                            className="cursor-pointer text-maroon hover:underline"
                          >
                            SET DEFAULT
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDeleteAddress(addr.id)}
                          className="cursor-pointer text-muted hover:text-maroon"
                        >
                          DELETE
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'profile' && (
              <div className="max-w-[540px]">
                <h2 className="border-b border-hairline pb-4 font-serif text-[32px] font-normal text-ink md:text-[34px]">
                  Profile details
                </h2>
                <form onSubmit={handleSaveProfile} className="mt-6 space-y-5">
                  <div>
                    <label
                      htmlFor="profile-name"
                      className="block text-[12px] font-semibold tracking-[0.14em] text-ink uppercase"
                    >
                      FULL NAME *
                    </label>
                    <input
                      id="profile-name"
                      type="text"
                      required
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="mt-2 h-[52px] w-full border border-hairline bg-white px-4 text-[15px] text-ink focus:border-maroon focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="profile-email"
                      className="block text-[12px] font-semibold tracking-[0.14em] text-ink uppercase"
                    >
                      EMAIL ADDRESS (GOOGLE ACCOUNT)
                    </label>
                    <input
                      id="profile-email"
                      type="email"
                      disabled
                      value={user?.email ?? ''}
                      className="mt-2 h-[52px] w-full cursor-not-allowed border border-hairline bg-beige-surface px-4 text-[15px] text-muted"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="profile-phone"
                      className="block text-[12px] font-semibold tracking-[0.14em] text-ink uppercase"
                    >
                      PHONE NUMBER
                    </label>
                    <input
                      id="profile-phone"
                      type="tel"
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="mt-2 h-[52px] w-full border border-hairline bg-white px-4 text-[15px] text-ink focus:border-maroon focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="vasanthi-btn-primary cursor-pointer disabled:opacity-50"
                  >
                    {savingProfile ? 'SAVING…' : 'SAVE CHANGES'}
                  </button>
                </form>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
