import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatInr } from '../../lib/format';
import { Product, SizeChartData } from '../../types/store';
import {
  GARMENT_CONFIG,
  GARMENT_TYPES,
  GarmentType,
  getDefaultSizeChartForGarment,
  inferGarmentTypeFromCategorySlug,
  inferGarmentTypeFromProduct,
  normalizeGarmentType,
} from '../../lib/garments';
import { SizeChartEditor } from '../../components/admin/SizeChartEditor';
import { AdminCategory } from './adminTypes';

interface AiCatalogDraft {
  garmentType?: GarmentType;
  subCategory?: string;
  subtitle?: string;
  title: string;
  fabric: string;
  weave: string;
  stylingDetails?: string;
  colorName: string;
  colorHex: string;
  careInstructions: string;
  occasionTags: string[];
  description: string;
  descriptionTe: string;
  shaderPreset: 'silk' | 'organza' | 'cotton';
  badge: string;
}

interface AdminProductsViewProps {
  searchQuery?: string;
  onMutated: () => void;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function AdminProductsView({
  searchQuery = '',
  onMutated,
}: AdminProductsViewProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [analyzingAi, setAnalyzingAi] = useState(false);
  const [aiHint, setAiHint] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: '',
    slug: '',
    subtitle: 'HANDWOVEN SILK',
    badge: '',
    description: '',
    descriptionTe: '',
    fabric: '100% Pure Mulberry Silk',
    weave: 'Handwoven Antique Zari',
    careInstructions: 'Dry clean only.',
    blouseDetails: 'Includes 0.9m unstitched silk blouse piece',
    colorName: 'Royal Maroon',
    colorHex: '#4A1420',
    garmentType: 'saree' as GarmentType,
    subCategory: '',
    sizeChartJson: getDefaultSizeChartForGarment('saree') as SizeChartData | null,
    occasionTagsInput: '',
    priceInr: 24800,
    stockCount: 5,
    categoryId: '',
    isPublished: true,
    isFeatured: false,
    isBestseller: false,
    isNewArrival: true,
    imageUrls: ['/images/saree-maroon-kumud.png'] as string[],
    newImageUrl: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const qs = searchQuery.trim()
        ? `?search=${encodeURIComponent(searchQuery.trim())}`
        : '';
      const [prodRes, catRes] = await Promise.all([
        apiFetch<{ products: Product[] }>(`/api/admin/products${qs}`),
        apiFetch<{ categories: AdminCategory[] }>('/api/admin/categories'),
      ]);
      setProducts(prodRes.products);
      setCategories(catRes.categories);
      if (!form.categoryId && catRes.categories[0]) {
        setForm((prev) => ({
          ...prev,
          categoryId: prev.categoryId || catRes.categories[0].id,
        }));
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to load products.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [searchQuery]);

  const openCreate = () => {
    setEditingId(null);
    setError(null);
    setMessage(null);
    setForm({
      title: '',
      slug: '',
      subtitle: 'HANDWOVEN SILK',
      badge: '',
      description: '',
      descriptionTe: '',
      fabric: '100% Pure Mulberry Silk',
      weave: 'Handwoven Antique Zari',
      careInstructions: 'Dry clean only.',
      blouseDetails: 'Includes 0.9m unstitched silk blouse piece',
      colorName: 'Royal Maroon',
      colorHex: '#4A1420',
      garmentType: 'saree',
      subCategory: '',
      sizeChartJson: getDefaultSizeChartForGarment('saree'),
      occasionTagsInput: '',
      priceInr: 24800,
      stockCount: 5,
      categoryId: categories[0]?.id ?? '',
      isPublished: true,
      isFeatured: false,
      isBestseller: false,
      isNewArrival: true,
      imageUrls: ['/images/saree-maroon-kumud.png'],
      newImageUrl: '',
    });
    setShowForm(true);
  };

  const openEdit = (p: Product) => {
    setEditingId(p.id);
    setError(null);
    setMessage(null);
    setForm({
      title: p.title,
      slug: p.slug,
      subtitle: p.subtitle,
      badge: p.badge ?? '',
      description: p.description,
      descriptionTe: p.descriptionTe ?? '',
      fabric: p.fabric,
      weave: p.weave,
      careInstructions: p.careInstructions,
      blouseDetails: p.blouseDetails,
      colorName: p.colorName,
      colorHex: p.colorHex,
      garmentType: inferGarmentTypeFromProduct(p),
      subCategory: p.subCategory ?? '',
      sizeChartJson: p.sizeChartJson ?? null,
      occasionTagsInput: (p.occasionTags ?? []).join(', '),
      priceInr: p.priceInr,
      stockCount: p.stockCount,
      categoryId: p.categoryId,
      isPublished: p.isPublished,
      isFeatured: p.isFeatured,
      isBestseller: p.isBestseller,
      isNewArrival: p.isNewArrival,
      imageUrls:
        p.images.length > 0
          ? p.images.map((i) => i.url)
          : ['/images/saree-maroon-kumud.png'],
      newImageUrl: '',
    });
    setShowForm(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      for (const file of Array.from(files)) {
        fd.append('images', file);
      }
      const res = await apiFetch<{ urls: string[] }>('/api/admin/upload', {
        method: 'POST',
        body: fd,
      });
      setForm((prev) => ({
        ...prev,
        imageUrls: [...prev.imageUrls, ...res.urls],
      }));
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to upload product image.',
      );
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAiPhotoAnalyze = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setAnalyzingAi(true);
    setError(null);
    setMessage(null);
    try {
      const fd = new FormData();
      for (const file of Array.from(files).slice(0, 3)) {
        fd.append('images', file);
      }
      if (aiHint.trim()) {
        fd.append('hint', aiHint.trim());
      }
      const res = await apiFetch<{
        draft: AiCatalogDraft;
        uploadedUrls: string[];
      }>('/api/admin/ai/analyze-saree', {
        method: 'POST',
        body: fd,
      });

      const d = res.draft;
      const detectedType = normalizeGarmentType(d.garmentType);
      const detectedCategory = categories.find(
        (c) => c.slug === GARMENT_CONFIG[detectedType].categorySlug,
      );
      setForm((prev) => ({
        ...prev,
        garmentType: detectedType,
        subCategory: d.subCategory || prev.subCategory,
        subtitle: d.subtitle || GARMENT_CONFIG[detectedType].defaultSubtitle,
        categoryId: detectedCategory?.id || prev.categoryId,
        title: d.title || prev.title,
        slug: editingId ? prev.slug : slugify(d.title || prev.title),
        badge: d.badge || prev.badge,
        fabric: d.fabric || prev.fabric,
        weave: d.weave || prev.weave,
        blouseDetails:
          d.stylingDetails ||
          (editingId
            ? prev.blouseDetails
            : GARMENT_CONFIG[detectedType].detailDefaultValue),
        colorName: d.colorName || prev.colorName,
        colorHex: d.colorHex || prev.colorHex,
        careInstructions: d.careInstructions || prev.careInstructions,
        description: d.description || prev.description,
        descriptionTe: d.descriptionTe || prev.descriptionTe,
        sizeChartJson:
          editingId || prev.sizeChartJson
            ? prev.sizeChartJson
            : getDefaultSizeChartForGarment(detectedType),
        occasionTagsInput: d.occasionTags.join(', '),
        imageUrls:
          res.uploadedUrls.length > 0
            ? res.uploadedUrls
            : prev.imageUrls,
      }));
      setMessage(
        `AI detected ${GARMENT_CONFIG[detectedType].label}${d.subCategory ? ` (${d.subCategory})` : ''} and auto-filled catalog details. Review before saving.`,
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to analyze saree photos.',
      );
    } finally {
      setAnalyzingAi(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      const parsedTags = form.occasionTagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8);

      const payload = {
        title: form.title,
        slug: form.slug || slugify(form.title),
        subtitle: form.subtitle,
        badge: form.badge.trim() || null,
        description: form.description,
        descriptionTe: form.descriptionTe.trim() || null,
        fabric: form.fabric,
        weave: form.weave,
        careInstructions: form.careInstructions,
        blouseDetails: form.blouseDetails,
        colorName: form.colorName,
        colorHex: form.colorHex,
        garmentType: form.garmentType,
        subCategory: form.subCategory.trim() || null,
        sizeChartJson: form.sizeChartJson
          ? {
              ...form.sizeChartJson,
              rows: form.sizeChartJson.rows.filter((r) => r.size.trim().length > 0),
            }
          : null,
        occasionTags: parsedTags,
        priceInr: Number(form.priceInr),
        stockCount: Number(form.stockCount),
        categoryId: form.categoryId,
        isPublished: form.isPublished,
        isFeatured: form.isFeatured,
        isBestseller: form.isBestseller,
        isNewArrival: form.isNewArrival,
        images: form.imageUrls.map((url) => ({
          url,
          altText: form.title,
        })),
      };

      if (editingId) {
        await apiFetch(`/api/admin/products/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setMessage(`${form.title} updated.`);
      } else {
        await apiFetch('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMessage(`${form.title} added to catalog.`);
      }

      setShowForm(false);
      await loadData();
      onMutated();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to save product.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (p: Product) => {
    await apiFetch(`/api/admin/products/${p.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isPublished: !p.isPublished }),
    });
    await loadData();
    onMutated();
  };

  const handleDelete = async (p: Product) => {
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/api/admin/products/${p.id}`, { method: 'DELETE' });
      setMessage(`${p.title} removed.`);
      await loadData();
      onMutated();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to delete saree.',
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-[34px] font-normal text-ink">
            Products
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            Add sarees, suits, kurtis, lehengas, fusion outfits &amp; add-ons,
            upload imagery, and manage pricing &amp; stock.
          </p>
        </div>
        <button
          type="button"
          onClick={() => (showForm ? setShowForm(false) : openCreate())}
          className="vasanthi-btn-primary cursor-pointer"
        >
          {showForm ? 'CLOSE FORM' : '+ ADD PRODUCT'}
        </button>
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

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-5 border border-hairline bg-white p-6"
        >
          <h2 className="font-serif text-[26px] text-ink">
            {editingId
              ? `Edit ${GARMENT_CONFIG[form.garmentType].singularNoun}`
              : `New ${GARMENT_CONFIG[form.garmentType].label}`}
          </h2>

          {/* Dynamic Garment Type & Sub-Style Selector */}
          <div className="grid grid-cols-1 gap-4 border border-hairline bg-beige-surface/65 p-4 md:grid-cols-2">
            <div>
              <label className="block text-[10px] font-semibold tracking-[0.14em] text-maroon uppercase">
                GARMENT TYPE (CONTROLS SIZE OPTIONS &amp; SIZE CHART) *
              </label>
              <select
                value={form.garmentType}
                onChange={(e) => {
                  const nextType = e.target.value as GarmentType;
                  const meta = GARMENT_CONFIG[nextType];
                  const matchingCategory = categories.find(
                    (c) => c.slug === meta.categorySlug,
                  );
                  setForm((prev) => ({
                    ...prev,
                    garmentType: nextType,
                    categoryId: matchingCategory?.id || prev.categoryId,
                    subtitle: editingId ? prev.subtitle : meta.defaultSubtitle,
                    blouseDetails: editingId
                      ? prev.blouseDetails
                      : meta.detailDefaultValue,
                    ...(editingId
                      ? {}
                      : { sizeChartJson: getDefaultSizeChartForGarment(nextType) }),
                  }));
                }}
                className="mt-1.5 h-11 w-full border border-hairline bg-white px-3 text-[12px] font-medium"
              >
                {GARMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {GARMENT_CONFIG[t].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-semibold tracking-[0.14em] uppercase">
                STYLE / SUB-CATEGORY
              </label>
              <input
                type="text"
                list="garment-substyle-options"
                value={form.subCategory}
                onChange={(e) =>
                  setForm({ ...form, subCategory: e.target.value })
                }
                placeholder={`e.g. ${GARMENT_CONFIG[form.garmentType].subCategories[0]}`}
                className="mt-1.5 h-11 w-full border border-hairline bg-white px-3 text-[12px]"
              />
              <datalist id="garment-substyle-options">
                {GARMENT_CONFIG[form.garmentType].subCategories.map((sub) => (
                  <option key={sub} value={sub} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Admin-Only Photo-to-Catalog AI Auto-Fill */}
          <div className="border border-gold/50 bg-ivory p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.16em] text-maroon uppercase">
                  <Sparkles size={13} className="text-gold" />
                  PHOTO-TO-CATALOG AI AUTO-FILL (ANY WOMENSWEAR)
                </p>
                <p className="mt-1 text-[11px] text-muted">
                  Upload 1–3 garment photos — AI detects whether it is a Saree,
                  Salwar Suit, Kurti, Lehenga, Fusion Gown, or Blouse, and fills
                  English + Telugu catalog descriptions and occasion tags for your review.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 border border-maroon bg-maroon px-4 py-2 text-[10px] font-semibold tracking-[0.14em] text-ivory uppercase transition-colors hover:bg-maroon-hover">
                <Sparkles size={12} />
                {analyzingAi ? 'ANALYZING PHOTOS…' : 'ANALYZE GARMENT PHOTOS'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={analyzingAi}
                  onChange={handleAiPhotoAnalyze}
                  className="sr-only"
                />
              </label>
            </div>
            <input
              type="text"
              value={aiHint}
              onChange={(e) => setAiHint(e.target.value)}
              placeholder="Optional curator note (e.g., Floor-length georgette Anarkali, Kanjivaram bridal saree)"
              className="mt-3 h-9 w-full border border-hairline bg-white px-3 text-[12px]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="block text-[10px] font-semibold tracking-[0.14em] uppercase">
                TITLE *
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => {
                  const title = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    title,
                    slug: editingId ? prev.slug : slugify(title),
                  }));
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
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                className="mt-1.5 h-11 w-full border border-hairline px-3 text-[12px]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold tracking-[0.14em] uppercase">
                COLLECTION *
              </label>
              <select
                required
                value={form.categoryId}
                onChange={(e) => {
                  const nextCatId = e.target.value;
                  const cat = categories.find((c) => c.id === nextCatId);
                  const inferred = cat
                    ? inferGarmentTypeFromCategorySlug(cat.slug)
                    : form.garmentType;
                  const isDedicatedCategory = Boolean(
                    cat &&
                      [
                        'sarees-drapes',
                        'salwar-suit-sets',
                        'kurtas-kurtis',
                        'lehengas-skirts',
                        'indo-western-fusion',
                        'blouses-bottoms-addons',
                      ].includes(cat.slug),
                  );
                  setForm((prev) => ({
                    ...prev,
                    categoryId: nextCatId,
                    ...(isDedicatedCategory
                      ? {
                          garmentType: inferred,
                          ...(editingId
                            ? {}
                            : {
                                sizeChartJson:
                                  getDefaultSizeChartForGarment(inferred),
                              }),
                        }
                      : {}),
                  }));
                }}
                className="mt-1.5 h-11 w-full border border-hairline bg-white px-3 text-[12px]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-semibold tracking-[0.14em] uppercase">
              DESCRIPTION (ENGLISH) *
            </label>
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              className="mt-1.5 w-full border border-hairline p-3 text-[12px]"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold tracking-[0.14em] uppercase">
              DESCRIPTION (TELUGU — తెలుగు వివరణ)
            </label>
            <textarea
              rows={2}
              value={form.descriptionTe}
              onChange={(e) =>
                setForm({ ...form, descriptionTe: e.target.value })
              }
              placeholder="Optional bilingual Telugu catalog summary (auto-filled by Photo AI)"
              className="mt-1.5 w-full border border-hairline p-3 text-[12px]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-[10px] font-semibold tracking-[0.14em] uppercase">
                EDITORIAL BADGE (OPTIONAL)
              </label>
              <input
                type="text"
                value={form.badge}
                onChange={(e) => setForm({ ...form, badge: e.target.value })}
                placeholder="e.g. SIGNATURE PIECE"
                className="mt-1.5 h-11 w-full border border-hairline px-3 text-[12px]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold tracking-[0.14em] uppercase">
                OCCASION TAGS (COMMA SEPARATED)
              </label>
              <input
                type="text"
                value={form.occasionTagsInput}
                onChange={(e) =>
                  setForm({ ...form, occasionTagsInput: e.target.value })
                }
                placeholder="Wedding, Reception, Festive"
                className="mt-1.5 h-11 w-full border border-hairline px-3 text-[12px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div>
              <label className="block text-[10px] font-semibold tracking-[0.14em] uppercase">
                PRICE (INR) *
              </label>
              <input
                type="number"
                min={500}
                required
                value={form.priceInr}
                onChange={(e) =>
                  setForm({ ...form, priceInr: Number(e.target.value) })
                }
                className="mt-1.5 h-11 w-full border border-hairline px-3 text-[12px]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold tracking-[0.14em] uppercase">
                STOCK *
              </label>
              <input
                type="number"
                min={0}
                required
                value={form.stockCount}
                onChange={(e) =>
                  setForm({ ...form, stockCount: Number(e.target.value) })
                }
                className="mt-1.5 h-11 w-full border border-hairline px-3 text-[12px]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold tracking-[0.14em] uppercase">
                COLOR NAME *
              </label>
              <input
                type="text"
                required
                value={form.colorName}
                onChange={(e) =>
                  setForm({ ...form, colorName: e.target.value })
                }
                className="mt-1.5 h-11 w-full border border-hairline px-3 text-[12px]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold tracking-[0.14em] uppercase">
                COLOR HEX (#RRGGBB) *
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  type="color"
                  value={form.colorHex}
                  onChange={(e) =>
                    setForm({ ...form, colorHex: e.target.value.toUpperCase() })
                  }
                  className="h-11 w-12 cursor-pointer border border-hairline bg-white p-1"
                />
                <input
                  type="text"
                  required
                  value={form.colorHex}
                  onChange={(e) =>
                    setForm({ ...form, colorHex: e.target.value })
                  }
                  className="h-11 flex-1 border border-hairline px-3 text-[12px]"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="block text-[10px] font-semibold tracking-[0.14em] uppercase">
                FABRIC *
              </label>
              <input
                type="text"
                required
                value={form.fabric}
                onChange={(e) => setForm({ ...form, fabric: e.target.value })}
                className="mt-1.5 h-11 w-full border border-hairline px-3 text-[12px]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold tracking-[0.14em] uppercase">
                WEAVE *
              </label>
              <input
                type="text"
                required
                value={form.weave}
                onChange={(e) => setForm({ ...form, weave: e.target.value })}
                className="mt-1.5 h-11 w-full border border-hairline px-3 text-[12px]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold tracking-[0.14em] uppercase">
                {GARMENT_CONFIG[form.garmentType].detailFieldLabel}
              </label>
              <input
                type="text"
                required
                value={form.blouseDetails}
                onChange={(e) =>
                  setForm({ ...form, blouseDetails: e.target.value })
                }
                className="mt-1.5 h-11 w-full border border-hairline px-3 text-[12px]"
              />
            </div>
          </div>

          {/* Product Images Upload & Strip */}
          <div>
            <p className="text-[10px] font-semibold tracking-[0.14em] uppercase">
              PRODUCT IMAGES (UPLOAD FILES OR ADD URL)
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <label className="cursor-pointer border border-maroon px-4 py-2 text-[10px] font-semibold tracking-[0.14em] text-maroon uppercase hover:bg-maroon hover:text-ivory">
                {uploading ? 'UPLOADING…' : 'UPLOAD IMAGES'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
              <input
                type="text"
                value={form.newImageUrl}
                onChange={(e) =>
                  setForm({ ...form, newImageUrl: e.target.value })
                }
                placeholder="/images/saree-ivory-sitara.png"
                className="h-9 flex-1 border border-hairline px-3 text-[12px]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!form.newImageUrl.trim()) return;
                  setForm((prev) => ({
                    ...prev,
                    imageUrls: [...prev.imageUrls, prev.newImageUrl.trim()],
                    newImageUrl: '',
                  }));
                }}
                className="h-9 cursor-pointer border border-hairline px-3 text-[10px] font-semibold uppercase"
              >
                ADD URL
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-3">
              {form.imageUrls.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  className="relative h-24 w-20 border border-hairline bg-beige-surface"
                >
                  <img
                    src={url}
                    alt={`Preview ${idx + 1}`}
                    className="size-full object-cover object-top"
                  />
                  {form.imageUrls.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          imageUrls: prev.imageUrls.filter((_, i) => i !== idx),
                        }))
                      }
                      aria-label="Remove image"
                      className="absolute top-1 right-1 cursor-pointer bg-ink/80 px-1.5 text-[10px] text-white"
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <SizeChartEditor
            garmentType={form.garmentType}
            value={form.sizeChartJson}
            onChange={(nextChart) =>
              setForm((prev) => ({ ...prev, sizeChartJson: nextChart }))
            }
          />

          <div className="flex flex-wrap gap-6 text-[12px]">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) =>
                  setForm({ ...form, isPublished: e.target.checked })
                }
                className="accent-maroon"
              />
              <span>Published in Storefront</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={form.isBestseller}
                onChange={(e) =>
                  setForm({ ...form, isBestseller: e.target.checked })
                }
                className="accent-maroon"
              />
              <span>Bestseller</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={form.isNewArrival}
                onChange={(e) =>
                  setForm({ ...form, isNewArrival: e.target.checked })
                }
                className="accent-maroon"
              />
              <span>New Arrival</span>
            </label>
          </div>

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={saving}
              className="vasanthi-btn-primary cursor-pointer disabled:opacity-50"
            >
              {saving ? 'SAVING…' : editingId ? 'UPDATE SAREE' : 'CREATE SAREE'}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="vasanthi-btn-outline cursor-pointer"
            >
              CANCEL
            </button>
          </div>
        </form>
      )}

      {/* Products Table */}
      <div className="bg-white p-6">
        {loading ? (
          <p className="py-8 text-center text-[12px] text-muted">
            Loading catalog…
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-hairline text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
                  <th className="py-3 pr-3">SAREE</th>
                  <th className="py-3 pr-3">CATEGORY</th>
                  <th className="py-3 pr-3">PRICE</th>
                  <th className="py-3 pr-3">STOCK</th>
                  <th className="py-3 pr-3">VISIBILITY</th>
                  <th className="py-3 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3.5 pr-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={
                            p.images[0]?.url ?? '/images/saree-maroon-kumud.png'
                          }
                          alt={p.title}
                          className="h-14 w-11 shrink-0 object-cover object-top bg-beige-surface"
                        />
                        <div>
                          <p className="font-medium text-ink">{p.title}</p>
                          <p className="text-[11px] text-muted">{p.colorName}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 pr-3 text-muted">
                      {p.category?.name}
                    </td>
                    <td className="py-3.5 pr-3 font-medium text-ink">
                      {formatInr(p.priceInr)}
                    </td>
                    <td className="py-3.5 pr-3">
                      <span
                        className={`text-[11px] font-semibold ${
                          p.stockCount <= 5 ? 'text-maroon' : 'text-ink'
                        }`}
                      >
                        {p.stockCount}
                      </span>
                    </td>
                    <td className="py-3.5 pr-3">
                      <button
                        type="button"
                        onClick={() => void handleTogglePublish(p)}
                        className={`cursor-pointer border px-2.5 py-1 text-[10px] font-semibold uppercase ${
                          p.isPublished
                            ? 'border-sage/40 text-sage'
                            : 'border-hairline text-muted'
                        }`}
                      >
                        {p.isPublished ? 'Published' : 'Hidden'}
                      </button>
                    </td>
                    <td className="py-3.5 text-right space-x-3">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="cursor-pointer text-[10px] font-semibold tracking-[0.12em] text-maroon uppercase hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(p)}
                        className="cursor-pointer text-[10px] font-semibold tracking-[0.12em] text-muted uppercase hover:text-maroon"
                      >
                        Delete
                      </button>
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
