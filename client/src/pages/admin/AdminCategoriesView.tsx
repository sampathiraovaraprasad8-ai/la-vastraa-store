import { useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api';
import { AdminCategory } from './adminTypes';

export function AdminCategoriesView() {
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = async () => {
    const res = await apiFetch<{ categories: AdminCategory[] }>(
      '/api/admin/categories',
    );
    setCategories(res.categories);
  };

  useEffect(() => {
    void load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await apiFetch('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({
          name,
          slug:
            slug ||
            name
              .toLowerCase()
              .trim()
              .replace(/[^a-z0-9\s-]/g, '')
              .replace(/\s+/g, '-'),
          description,
          sortOrder: categories.length + 1,
        }),
      });
      setName('');
      setSlug('');
      setDescription('');
      setMessage('Collection created.');
      await load();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to create collection.',
      );
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/api/admin/categories/${id}`, { method: 'DELETE' });
      setMessage('Collection removed.');
      await load();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to delete collection.',
      );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-[34px] font-normal text-ink">
          Categories
        </h1>
        <p className="mt-1 text-[13px] text-muted">
          Organize sarees into curated editorial collections.
        </p>
      </div>

      {message && (
        <div className="border border-sage/40 bg-white px-4 py-3 text-[12px] text-sage">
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="bg-white p-6">
          <div className="divide-y divide-hairline">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-4 py-4"
              >
                <div>
                  <p className="font-medium text-ink">{cat.name}</p>
                  <p className="text-[11px] text-muted">
                    /{cat.slug} · {cat._count?.products ?? 0} saree(s)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDelete(cat.id)}
                  className="cursor-pointer text-[10px] font-semibold tracking-[0.12em] text-muted uppercase hover:text-maroon"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={handleCreate} className="space-y-4 bg-white p-6">
          <h2 className="font-serif text-[24px] text-ink">Add Collection</h2>
          <div>
            <label className="block text-[10px] font-semibold tracking-[0.14em] uppercase">
              COLLECTION NAME *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSlug(
                  e.target.value
                    .toLowerCase()
                    .trim()
                    .replace(/[^a-z0-9\s-]/g, '')
                    .replace(/\s+/g, '-'),
                );
              }}
              className="mt-1.5 h-11 w-full border border-hairline px-3 text-[12px]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold tracking-[0.14em] uppercase">
              SLUG *
            </label>
            <input
              type="text"
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="mt-1.5 h-11 w-full border border-hairline px-3 text-[12px]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold tracking-[0.14em] uppercase">
              DESCRIPTION
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5 w-full border border-hairline p-3 text-[12px]"
            />
          </div>
          <button
            type="submit"
            className="vasanthi-btn-primary w-full cursor-pointer"
          >
            CREATE COLLECTION
          </button>
        </form>
      </div>
    </div>
  );
}
