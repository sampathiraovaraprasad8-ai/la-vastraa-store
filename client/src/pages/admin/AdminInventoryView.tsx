import { useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api';
import { Product } from '../../types/store';

interface AdminInventoryViewProps {
  onMutated: () => void;
}

export function AdminInventoryView({ onMutated }: AdminInventoryViewProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [draftStock, setDraftStock] = useState<Record<string, number>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = async () => {
    const res = await apiFetch<{ products: Product[] }>('/api/admin/products');
    setProducts(res.products);
    const initial: Record<string, number> = {};
    for (const p of res.products) initial[p.id] = p.stockCount;
    setDraftStock(initial);
  };

  useEffect(() => {
    void load();
  }, []);

  const saveStock = async (p: Product) => {
    setSavingId(p.id);
    setMessage(null);
    try {
      await apiFetch(`/api/admin/products/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ stockCount: draftStock[p.id] ?? p.stockCount }),
      });
      setMessage(`Updated stock for ${p.title}.`);
      await load();
      onMutated();
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-[34px] font-normal text-ink">
          Inventory
        </h1>
        <p className="mt-1 text-[13px] text-muted">
          Adjust available stock counts across your saree atelier.
        </p>
      </div>

      {message && (
        <div
          role="status"
          className="border border-sage/40 bg-white px-4 py-3 text-[12px] text-sage"
        >
          {message}
        </div>
      )}

      <div className="bg-white p-6">
        <div className="divide-y divide-hairline">
          {products.map((p) => {
            const val = draftStock[p.id] ?? p.stockCount;
            return (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-4 py-4"
              >
                <div className="flex items-center gap-3.5">
                  <img
                    src={p.images[0]?.url ?? '/images/saree-maroon-kumud.png'}
                    alt={p.title}
                    className="h-12 w-10 object-cover object-top bg-beige-surface"
                  />
                  <div>
                    <p className="font-medium text-ink">{p.title}</p>
                    <p className="text-[11px] text-muted">
                      {p.stockCount <= 5 ? (
                        <span className="font-semibold text-maroon">
                          LOW STOCK ({p.stockCount} LEFT)
                        </span>
                      ) : (
                        `${p.stockCount} in stock`
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <input
                    type="number"
                    min={0}
                    aria-label={`Stock for ${p.title}`}
                    value={val}
                    onChange={(e) =>
                      setDraftStock((prev) => ({
                        ...prev,
                        [p.id]: Math.max(0, Number(e.target.value)),
                      }))
                    }
                    className="h-10 w-24 border border-hairline px-3 text-[12px]"
                  />
                  <button
                    type="button"
                    disabled={savingId === p.id}
                    onClick={() => void saveStock(p)}
                    className="h-10 cursor-pointer bg-maroon px-4 text-[10px] font-semibold tracking-[0.14em] text-ivory uppercase disabled:opacity-50"
                  >
                    {savingId === p.id ? 'SAVING' : 'UPDATE'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
