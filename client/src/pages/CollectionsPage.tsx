import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X } from 'lucide-react';
import { ProductCard } from '../components/product/ProductCard';
import { ScrollReveal } from '../components/ui/ScrollReveal';
import { trackEvent } from '../lib/analytics';
import { apiFetch } from '../lib/api';
import { formatInr } from '../lib/format';
import { Category, Product } from '../types/store';

interface ProductsResponse {
  products: Product[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface FilterMetaResponse {
  colors: { name: string; hex: string }[];
  fabrics: string[];
  priceRange: { min: number; max: number };
}

const PRICE_BUCKETS = [
  { label: 'All prices', min: '', max: '' },
  { label: 'Under ₹22,000', min: '', max: '22000' },
  { label: '₹22,000 – ₹28,000', min: '22000', max: '28000' },
  { label: 'Above ₹28,000', min: '28000', max: '' },
];

export function CollectionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState<Category[]>([]);
  const [meta, setMeta] = useState<FilterMetaResponse>({
    colors: [],
    fabrics: [],
    priceRange: { min: 0, max: 0 },
  });
  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const search = searchParams.get('search') ?? '';
  const category = searchParams.get('category') ?? 'all';
  const color = searchParams.get('color') ?? '';
  const fabric = searchParams.get('fabric') ?? '';
  const minPrice = searchParams.get('minPrice') ?? '';
  const maxPrice = searchParams.get('maxPrice') ?? '';
  const inStock = searchParams.get('inStock') === 'true';
  const sort = searchParams.get('sort') ?? 'featured';

  const [searchInput, setSearchInput] = useState(search);

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<{ categories: Category[] }>('/api/categories'),
      apiFetch<FilterMetaResponse>('/api/products/filters/meta'),
    ])
      .then(([catRes, metaRes]) => {
        if (!active) return;
        setCategories(catRes.categories);
        setMeta(metaRes);
      })
      .catch(() => {
        // Handled cleanly via empty fallback
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchProducts = async (targetPage: number, append: boolean) => {
    if (append) setLoadingMore(true);
    else setLoading(true);

    try {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (category && category !== 'all') qs.set('category', category);
      if (color) qs.set('color', color);
      if (fabric) qs.set('fabric', fabric);
      if (minPrice) qs.set('minPrice', minPrice);
      if (maxPrice) qs.set('maxPrice', maxPrice);
      if (inStock) qs.set('inStock', 'true');
      if (sort) qs.set('sort', sort);
      qs.set('page', String(targetPage));
      qs.set('limit', '6');

      const res = await apiFetch<ProductsResponse>(
        `/api/products?${qs.toString()}`,
      );
      setProducts((prev) =>
        append ? [...prev, ...res.products] : res.products,
      );
      setTotal(res.pagination.total);
      setTotalPages(res.pagination.totalPages);
      setPage(res.pagination.page);
      if (!append && search.trim()) {
        trackEvent({
          eventType: 'search',
          query: search.trim(),
          resultsCount: res.pagination.total,
          filters: {
            ...(category !== 'all' ? { category } : {}),
            ...(color ? { color } : {}),
            ...(fabric ? { fabric } : {}),
            ...(minPrice ? { minPrice } : {}),
            ...(maxPrice ? { maxPrice } : {}),
            ...(inStock ? { inStock: true } : {}),
            sort,
          },
        });
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    void fetchProducts(1, false);
  }, [search, category, color, fabric, minPrice, maxPrice, inStock, sort]);

  const updateFilter = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (!value || value === 'all') next.delete(key);
      else next.set(key, value);
    }
    setSearchParams(next);
  };

  const clearFilters = () => {
    setSearchInput('');
    setSearchParams(new URLSearchParams());
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateFilter({ search: searchInput.trim() || null });
  };

  const FilterPanel = (
    <div className="space-y-7 text-[12px]">
      <div className="flex items-center justify-between border-b border-hairline pb-3">
        <span className="text-[11px] font-semibold tracking-[0.16em] text-ink uppercase">
          FILTER BY
        </span>
        {(category !== 'all' ||
          color ||
          fabric ||
          minPrice ||
          maxPrice ||
          inStock ||
          search) && (
          <button
            type="button"
            onClick={clearFilters}
            className="cursor-pointer text-[10px] font-semibold tracking-[0.12em] text-maroon uppercase hover:underline"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Category Filter */}
      <div className="border-b border-hairline pb-6">
        <p className="mb-3 text-[10px] font-semibold tracking-[0.16em] text-ink uppercase">
          CATEGORY
        </p>
        <div className="space-y-2.5">
          <label className="flex cursor-pointer items-center gap-2.5 text-ink">
            <input
              type="radio"
              name="filter-category"
              checked={category === 'all'}
              onChange={() => updateFilter({ category: null })}
              className="accent-maroon"
            />
            <span>All collections</span>
          </label>
          {categories.map((cat) => (
            <label
              key={cat.id}
              className="flex cursor-pointer items-center justify-between gap-2 text-ink"
            >
              <span className="flex items-center gap-2.5">
                <input
                  type="radio"
                  name="filter-category"
                  checked={category === cat.slug}
                  onChange={() => updateFilter({ category: cat.slug })}
                  className="accent-maroon"
                />
                <span>{cat.name}</span>
              </span>
              {typeof cat.productCount === 'number' && (
                <span className="text-[10px] text-muted">
                  ({cat.productCount})
                </span>
              )}
            </label>
          ))}
        </div>
      </div>

      {/* Price Filter */}
      <div className="border-b border-hairline pb-6">
        <p className="mb-3 text-[10px] font-semibold tracking-[0.16em] text-ink uppercase">
          PRICE
        </p>
        {meta.priceRange.max > 0 && (
          <p className="mb-3 text-[11px] text-muted">
            {formatInr(meta.priceRange.min)} – {formatInr(meta.priceRange.max)}
          </p>
        )}
        <div className="space-y-2">
          {PRICE_BUCKETS.map((bucket) => {
            const active = minPrice === bucket.min && maxPrice === bucket.max;
            return (
              <label
                key={bucket.label}
                className="flex cursor-pointer items-center gap-2.5 text-ink"
              >
                <input
                  type="radio"
                  name="filter-price"
                  checked={active}
                  onChange={() =>
                    updateFilter({
                      minPrice: bucket.min || null,
                      maxPrice: bucket.max || null,
                    })
                  }
                  className="accent-maroon"
                />
                <span>{bucket.label}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Color Filter */}
      <div className="border-b border-hairline pb-6">
        <p className="mb-3 text-[10px] font-semibold tracking-[0.16em] text-ink uppercase">
          COLOUR
        </p>
        <div className="flex flex-wrap gap-2.5">
          {meta.colors.map((c) => {
            const active = color.toLowerCase() === c.name.toLowerCase();
            return (
              <button
                key={c.name}
                type="button"
                title={c.name}
                aria-label={`Filter by ${c.name}`}
                aria-pressed={active}
                onClick={() =>
                  updateFilter({ color: active ? null : c.name })
                }
                className={`size-6 cursor-pointer rounded-full border transition-transform ${
                  active
                    ? 'scale-110 border-2 border-maroon ring-2 ring-gold/50'
                    : 'border-hairline hover:scale-105'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            );
          })}
        </div>
      </div>

      {/* Fabric Filter */}
      <div className="border-b border-hairline pb-6">
        <p className="mb-3 text-[10px] font-semibold tracking-[0.16em] text-ink uppercase">
          FABRIC
        </p>
        <div className="space-y-2">
          {meta.fabrics.map((f) => {
            const active = fabric === f;
            return (
              <label
                key={f}
                className="flex cursor-pointer items-center gap-2.5 text-ink"
              >
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() =>
                    updateFilter({ fabric: active ? null : f })
                  }
                  className="accent-maroon"
                />
                <span>{f}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Availability */}
      <div>
        <p className="mb-3 text-[10px] font-semibold tracking-[0.16em] text-ink uppercase">
          AVAILABILITY
        </p>
        <label className="flex cursor-pointer items-center gap-2.5 text-ink">
          <input
            type="checkbox"
            checked={inStock}
            onChange={() =>
              updateFilter({ inStock: inStock ? null : 'true' })
            }
            className="accent-maroon"
          />
          <span>In stock only</span>
        </label>
      </div>
    </div>
  );

  return (
    <main className="bg-ivory-page py-8 md:py-12">
      <div className="mx-auto max-w-[1440px] px-6 md:px-[72px]">
        <p className="text-[10px] tracking-[0.18em] text-muted uppercase">
          <Link to="/" className="hover:text-maroon">
            HOME
          </Link>{' '}
          &nbsp;/&nbsp; SHOP
        </p>
        <h1 className="mt-3 font-serif text-[40px] font-normal leading-tight text-ink md:text-[54px]">
          Women&apos;s Couture Collection
        </h1>
        <p className="mt-2 max-w-[660px] text-[14px] text-muted">
          Explore sarees, salwar suit sets, kurtis, bridal lehengas, Indo-Western
          gowns, and bespoke separates.
        </p>

        <div className="mt-7 border-t border-hairline pt-7">
          {/* Mobile Filter & Sort Bar */}
          <div className="mb-6 flex items-center justify-between gap-3 border border-hairline bg-ivory px-4 py-3 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.14em] text-ink uppercase"
            >
              <SlidersHorizontal size={15} />
              <span>Filters</span>
            </button>
            <select
              aria-label="Sort sarees"
              value={sort}
              onChange={(e) => updateFilter({ sort: e.target.value })}
              className="bg-transparent text-[11px] font-semibold tracking-[0.12em] text-maroon uppercase focus:outline-none"
            >
              <option value="featured">Sort: Featured</option>
              <option value="newest">Sort: Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>

          {mobileFiltersOpen && (
            <div className="mb-8 border border-hairline bg-ivory p-5 lg:hidden">
              <div className="mb-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  aria-label="Close filters"
                  className="text-maroon"
                >
                  <X size={18} />
                </button>
              </div>
              {FilterPanel}
            </div>
          )}

          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[240px_1fr]">
            {/* Desktop Sidebar */}
            <aside className="hidden lg:block">{FilterPanel}</aside>

            {/* Right Catalog Area */}
            <div>
              <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[11px] font-medium tracking-[0.16em] text-muted uppercase">
                  {total} {total === 1 ? 'PIECE' : 'PIECES'}
                </p>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <search>
                    <form onSubmit={handleSearchSubmit} className="flex">
                      <label htmlFor="catalog-search" className="sr-only">
                        Search collection
                      </label>
                      <input
                        id="catalog-search"
                        name="search"
                        type="search"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Search sarees, kurtis, suits..."
                        className="h-[42px] w-full border border-hairline bg-white px-3.5 text-[12px] text-ink placeholder:text-muted focus:border-maroon focus:outline-none sm:w-[240px]"
                      />
                      <button
                        type="submit"
                        className="h-[42px] cursor-pointer border border-l-0 border-hairline bg-ivory px-4 text-[10px] font-semibold tracking-[0.14em] text-maroon uppercase hover:bg-maroon hover:text-ivory"
                      >
                        Go
                      </button>
                    </form>
                  </search>

                  <select
                    aria-label="Sort sarees"
                    value={sort}
                    onChange={(e) => updateFilter({ sort: e.target.value })}
                    className="hidden h-[42px] border border-hairline bg-white px-3 text-[11px] font-semibold tracking-[0.12em] text-ink uppercase focus:border-maroon focus:outline-none lg:block"
                  >
                    <option value="featured">SORT BY: FEATURED</option>
                    <option value="newest">SORT BY: NEWEST</option>
                    <option value="price_asc">PRICE: LOW TO HIGH</option>
                    <option value="price_desc">PRICE: HIGH TO LOW</option>
                  </select>
                </div>
              </div>

              {loading ? (
                <div className="grid grid-cols-2 gap-6 lg:grid-cols-3">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div key={idx} className="animate-pulse">
                      <div className="aspect-[280/335] bg-beige-surface" />
                      <div className="mt-3 h-4 w-2/3 bg-beige-surface" />
                      <div className="mt-2 h-3 w-1/3 bg-beige-surface" />
                    </div>
                  ))}
                </div>
              ) : products.length === 0 ? (
                <div className="border border-hairline bg-ivory px-8 py-14 text-center">
                  <p className="font-serif text-[28px] text-ink">
                    No sarees match your current filters
                  </p>
                  <p className="mt-2 text-[13px] text-muted">
                    Try clearing one of your colour, fabric, or price filters.
                  </p>
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="vasanthi-btn-outline mt-6 cursor-pointer"
                  >
                    RESET FILTERS
                  </button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-5 md:gap-8 lg:grid-cols-3">
                    {products.map((product, idx) => (
                      <ScrollReveal key={product.id} delayMs={(idx % 6) * 60}>
                        <ProductCard product={product} />
                      </ScrollReveal>
                    ))}
                  </div>

                  {page < totalPages && (
                    <div className="mt-12 text-center">
                      <button
                        type="button"
                        disabled={loadingMore}
                        onClick={() => void fetchProducts(page + 1, true)}
                        className="vasanthi-btn-outline cursor-pointer disabled:opacity-50"
                      >
                        {loadingMore ? 'LOADING…' : 'LOAD MORE'}
                      </button>
                    </div>
                  )}
                </>
              )}

              {/* The Vasanthi Promise Callout (Figma 02 Shop collection) */}
              <div className="mt-16 bg-beige-surface px-8 py-12 md:px-12">
                <p className="vasanthi-eyebrow">THE LA VASTRAA PROMISE</p>
                <h2 className="mt-3 font-serif text-[32px] font-normal text-ink md:text-[42px]">
                  Woven with intention, worn with joy.
                </h2>
                <p className="mt-3 max-w-[600px] text-[14px] leading-relaxed text-muted">
                  Each saree is selected for its craft, character and enduring
                  beauty. Find the piece that feels like you.
                </p>
                <div className="mt-7">
                  <Link to="/#brand-story" className="vasanthi-btn-outline">
                    OUR CRAFT
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
