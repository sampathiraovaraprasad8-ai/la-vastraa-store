import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Loader2, Search, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatInr } from '../../lib/format';
import { Product } from '../../types/store';

interface ProductSearchBoxProps {
  value: string;
  onChange: (value: string) => void;
  onSubmitSearch: (query: string) => void;
  onSelectProduct?: (product: Product) => void;
  onClear?: () => void;
  placeholder?: string;
  inputId?: string;
  autoFocus?: boolean;
  variant?: 'inline' | 'navbar';
  className?: string;
}

function renderHighlighted(text: string, query: string) {
  const terms = query
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 4);
  if (terms.length === 0) return text;

  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);

  return parts.map((part, idx) => {
    const isMatch = terms.some((t) => part.toLowerCase() === t.toLowerCase());
    return isMatch ? (
      <mark key={idx} className="bg-transparent font-semibold text-maroon">
        {part}
      </mark>
    ) : (
      <span key={idx}>{part}</span>
    );
  });
}

export function ProductSearchBox({
  value,
  onChange,
  onSubmitSearch,
  onSelectProduct,
  onClear,
  placeholder = 'Search sarees, kurtis, suits, fabric...',
  inputId,
  autoFocus = false,
  variant = 'inline',
  className = '',
}: ProductSearchBoxProps) {
  const navigate = useNavigate();
  const generatedId = useId();
  const resolvedInputId = inputId ?? `search-input-${generatedId}`;
  const listboxId = `search-listbox-${generatedId}`;

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasFetched, setHasFetched] = useState(false);
  const [suggestions, setSuggestions] = useState<Product[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);

  const trimmed = value.trim();
  const showDropdown = isOpen && trimmed.length >= 1;

  // Fetch live matching items from the PostgreSQL catalog as each character is typed
  useEffect(() => {
    if (!isOpen || trimmed.length === 0) {
      setLoading(false);
      if (trimmed.length === 0) {
        setSuggestions([]);
        setHasFetched(false);
      }
      return;
    }

    const controller = new AbortController();
    setLoading(true);

    const timer = window.setTimeout(async () => {
      try {
        const res = await apiFetch<{ products: Product[] }>(
          `/api/products?search=${encodeURIComponent(trimmed)}&limit=6`,
          { signal: controller.signal },
        );
        if (!controller.signal.aborted) {
          setSuggestions(res.products ?? []);
          setHasFetched(true);
          setActiveIndex(-1);
        }
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          setSuggestions([]);
          setHasFetched(true);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 150);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, isOpen]);

  // Close suggestion dropdown when clicking outside
  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  useEffect(() => {
    if (autoFocus) {
      inputRef.current?.focus();
    }
  }, [autoFocus]);

  const selectSuggestion = (product: Product) => {
    setIsOpen(false);
    setActiveIndex(-1);
    onSelectProduct?.(product);
    navigate(`/product/${product.slug}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeIndex >= 0 && suggestions[activeIndex]) {
      selectSuggestion(suggestions[activeIndex]);
      return;
    }
    setIsOpen(false);
    setActiveIndex(-1);
    onSubmitSearch(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown) return;

    if (e.key === 'ArrowDown') {
      if (suggestions.length === 0) return;
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      if (suggestions.length === 0) return;
      e.preventDefault();
      setActiveIndex((prev) =>
        prev <= 0 ? suggestions.length - 1 : prev - 1,
      );
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  const inputHeightClass = variant === 'navbar' ? 'h-[44px]' : 'h-[42px]';
  const inputWidthClass =
    variant === 'navbar' ? 'w-full' : 'w-full sm:w-[250px] md:w-[280px]';

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <search>
        <form onSubmit={handleSubmit} className="flex items-stretch">
          <label htmlFor={resolvedInputId} className="sr-only">
            Search catalog
          </label>
          <div className={`relative flex-1 ${inputWidthClass}`}>
            {variant === 'navbar' && (
              <Search
                size={15}
                strokeWidth={1.6}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
              />
            )}
            <input
              ref={inputRef}
              id={resolvedInputId}
              name="search"
              type="text"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={showDropdown}
              aria-controls={showDropdown ? listboxId : undefined}
              aria-activedescendant={
                activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined
              }
              autoComplete="off"
              value={value}
              onFocus={() => setIsOpen(true)}
              onChange={(e) => {
                onChange(e.target.value);
                setIsOpen(true);
              }}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              className={`${inputHeightClass} w-full border border-hairline bg-white text-[12px] text-ink placeholder:text-muted focus:border-maroon focus:outline-none ${
                variant === 'navbar' ? 'pl-10 pr-8' : 'pl-3.5 pr-8'
              }`}
            />
            {value.length > 0 && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  onChange('');
                  setSuggestions([]);
                  setHasFetched(false);
                  setActiveIndex(-1);
                  onClear?.();
                  inputRef.current?.focus();
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-muted transition-colors hover:bg-beige-surface hover:text-maroon"
              >
                <X size={13} strokeWidth={1.8} />
              </button>
            )}
          </div>
          <button
            type="submit"
            className={`${inputHeightClass} shrink-0 cursor-pointer border border-l-0 border-hairline bg-ivory px-4 text-[10px] font-semibold tracking-[0.14em] text-maroon uppercase transition-colors hover:bg-maroon hover:text-ivory`}
          >
            {variant === 'navbar' ? 'Search' : 'Go'}
          </button>
        </form>
      </search>

      {showDropdown && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Product search suggestions"
          className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden border border-hairline bg-ivory shadow-[0_20px_44px_rgba(46,34,32,0.16)]"
        >
          <div className="flex items-center justify-between border-b border-hairline/70 bg-ivory-soft px-3.5 py-2">
            <span className="text-[9px] font-semibold tracking-[0.18em] text-gold uppercase">
              {loading ? 'Searching catalog…' : 'Catalog suggestions'}
            </span>
            {loading && (
              <Loader2 size={12} className="animate-spin text-maroon" />
            )}
          </div>

          {suggestions.length > 0 ? (
            <ul className="max-h-[340px] divide-y divide-hairline/60 overflow-y-auto">
              {suggestions.map((product, index) => {
                const isActive = index === activeIndex;
                const thumb = product.images[0]?.url;
                return (
                  <li
                    key={product.id}
                    id={`${listboxId}-option-${index}`}
                    role="option"
                    aria-selected={isActive}
                  >
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => selectSuggestion(product)}
                      className={`flex w-full cursor-pointer items-center gap-3 px-3.5 py-2.5 text-left transition-colors ${
                        isActive
                          ? 'bg-beige-surface'
                          : 'bg-ivory hover:bg-beige-surface/70'
                      }`}
                    >
                      <div className="h-12 w-10 shrink-0 overflow-hidden border border-hairline bg-beige-surface">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={product.title}
                            className="h-full w-full object-cover object-top"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[8px] font-semibold text-muted uppercase">
                            LV
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate font-serif text-[15px] leading-snug text-ink">
                          {renderHighlighted(product.title, value)}
                        </p>
                        <p className="mt-0.5 truncate text-[10px] tracking-[0.08em] text-muted uppercase">
                          {product.subCategory || product.category?.name}
                          {product.fabric ? ` · ${product.fabric}` : ''}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-[12px] font-medium text-maroon">
                          {formatInr(product.priceInr)}
                        </p>
                        {product.stockCount <= 0 && (
                          <span className="text-[9px] tracking-[0.08em] text-muted uppercase">
                            Sold out
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : !loading && hasFetched ? (
            <div className="px-4 py-5 text-center">
              <p className="text-[12px] text-ink">
                No pieces matching <span className="font-medium">“{trimmed}”</span>.
              </p>
              <p className="mt-1 text-[11px] text-muted">
                Try a fabric, weave, or style like silk, cotton, kurta, or maroon.
              </p>
            </div>
          ) : null}

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setIsOpen(false);
              setActiveIndex(-1);
              onSubmitSearch(trimmed);
            }}
            className="flex w-full cursor-pointer items-center justify-between border-t border-hairline bg-ivory-soft px-3.5 py-2.5 text-[10px] font-semibold tracking-[0.14em] text-maroon uppercase transition-colors hover:bg-maroon hover:text-ivory"
          >
            <span className="truncate">View all results for “{trimmed}”</span>
            <ArrowRight size={13} strokeWidth={1.6} className="shrink-0" />
          </button>
        </div>
      )}
    </div>
  );
}
