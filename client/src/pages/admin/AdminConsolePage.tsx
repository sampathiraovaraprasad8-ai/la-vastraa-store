import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Boxes,
  FolderKanban,
  LayoutGrid,
  Menu,
  Package,
  Search,
  ShoppingBag,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';
import { AdminAiCopilotView } from './AdminAiCopilotView';
import { AdminCategoriesView } from './AdminCategoriesView';
import { AdminCustomersView } from './AdminCustomersView';
import { AdminInventoryView } from './AdminInventoryView';
import { AdminOrdersView } from './AdminOrdersView';
import { AdminOverviewView } from './AdminOverviewView';
import { AdminProductsView } from './AdminProductsView';
import { AdminOverviewResponse } from './adminTypes';

type AdminTab =
  | 'overview'
  | 'orders'
  | 'products'
  | 'inventory'
  | 'categories'
  | 'customers'
  | 'ai';

export function AdminConsolePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [orderPaymentFilter, setOrderPaymentFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [overviewData, setOverviewData] =
    useState<AdminOverviewResponse | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const loadOverview = () => {
    apiFetch<AdminOverviewResponse>('/api/admin/overview')
      .then((res) => setOverviewData(res))
      .catch(() => {
        // Protected route + API error handled cleanly
      });
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleNavigateTab = (tab: AdminTab, filter = '') => {
    setActiveTab(tab);
    if (tab === 'orders') {
      setOrderPaymentFilter(filter);
    }
    setMobileMenuOpen(false);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/sign-in');
  };

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutGrid }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'inventory', label: 'Inventory', icon: Boxes },
    { id: 'categories', label: 'Categories', icon: FolderKanban },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'ai', label: 'AI Copilot', icon: Sparkles },
  ];

  return (
    <div className="min-h-[calc(100vh-116px)] bg-admin-canvas">
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 lg:grid-cols-[250px_1fr]">
        {/* Desktop Sidebar (Figma 08 Admin dashboard) */}
        <aside className="hidden flex-col justify-between bg-maroon px-4 py-7 text-ivory lg:flex">
          <div>
            <div className="flex items-center gap-3 px-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ivory p-1 ring-1 ring-gold/50">
                <img
                  src="/images/la-vastraa-logo.png"
                  alt="La Vastraa"
                  className="h-full w-full object-contain"
                />
              </span>
              <div>
                <p className="font-serif text-[24px] leading-none tracking-[0.06em] text-ivory">
                  LA VASTRAA
                </p>
                <p className="mt-1.5 text-[8.5px] font-semibold tracking-[0.22em] text-gold uppercase">
                  LAKSHMI VASTRAA · ADMIN
                </p>
              </div>
            </div>

            <nav aria-label="Admin navigation" className="mt-9 space-y-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigateTab(item.id)}
                    className={`flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left text-[13px] font-medium transition-colors ${
                      active
                        ? 'bg-maroon-hover text-ivory'
                        : 'text-ivory/80 hover:bg-maroon-hover/50 hover:text-ivory'
                    }`}
                  >
                    <Icon size={15} strokeWidth={1.6} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="mt-10 space-y-3 border-t border-ivory/15 px-3 pt-5 text-[11px]">
            <Link to="/" className="block text-ivory/90 hover:text-gold">
              ↗ &nbsp;View storefront
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="block cursor-pointer text-ivory/75 hover:text-gold"
            >
              Sign out
            </button>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-col">
          {/* Admin Top Bar (Desktop & Mobile) */}
          <header className="flex h-[76px] items-center justify-between gap-4 border-b border-hairline/70 bg-white px-5 md:h-[88px] md:px-9">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label="Toggle admin menu"
                className="text-maroon lg:hidden"
              >
                {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
              <div className="flex items-center gap-2.5 text-muted">
                <Search size={15} />
                <input
                  type="search"
                  aria-label="Search orders, products, customers"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search orders, products, customers"
                  className="w-44 bg-transparent text-[12px] text-ink placeholder:text-muted focus:outline-none sm:w-72"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 text-[12px] font-medium text-ink">
              {user?.avatarUrl && (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="size-7 rounded-full border border-hairline object-cover"
                />
              )}
              <span className="hidden sm:inline">{user?.name}</span>
            </div>
          </header>

          {/* Mobile Admin Nav Drawer */}
          {mobileMenuOpen && (
            <nav
              aria-label="Mobile admin navigation"
              className="border-b border-hairline bg-maroon px-5 py-4 text-ivory lg:hidden"
            >
              <div className="grid grid-cols-2 gap-2">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigateTab(item.id)}
                    className={`px-3 py-2 text-left text-[12px] font-medium ${
                      activeTab === item.id ? 'bg-maroon-hover' : ''
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </nav>
          )}

          {/* Active Admin Workspace */}
          <main key={activeTab} className="vasanthi-panel-enter flex-1 p-5 md:p-9">
            {activeTab === 'overview' && (
              <AdminOverviewView
                data={overviewData}
                adminName={user?.name ?? 'Admin'}
                onNavigateTab={handleNavigateTab}
              />
            )}
            {activeTab === 'orders' && (
              <AdminOrdersView
                initialPaymentFilter={orderPaymentFilter}
                searchQuery={searchQuery}
                onMutated={loadOverview}
              />
            )}
            {activeTab === 'products' && (
              <AdminProductsView
                searchQuery={searchQuery}
                onMutated={loadOverview}
              />
            )}
            {activeTab === 'inventory' && (
              <AdminInventoryView onMutated={loadOverview} />
            )}
            {activeTab === 'categories' && <AdminCategoriesView />}
            {activeTab === 'customers' && (
              <AdminCustomersView searchQuery={searchQuery} />
            )}
            {activeTab === 'ai' && (
              <AdminAiCopilotView onMutated={loadOverview} />
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
