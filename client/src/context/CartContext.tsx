import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { trackEvent } from '../lib/analytics';
import { apiFetch } from '../lib/api';
import { CartLineItem, CartSummary, Product, WishlistEntry } from '../types/store';
import { useAuth } from './AuthContext';

const GUEST_CART_KEY = 'vasanthi_guest_bag_v1';
const FREE_SHIPPING_THRESHOLD = 15000;
const STANDARD_SHIPPING = 450;

interface CartResponse {
  items: CartLineItem[];
  summary: CartSummary;
}

interface CartContextValue {
  items: CartLineItem[];
  summary: CartSummary;
  wishlistIds: Set<string>;
  loadingCart: boolean;
  addToCart: (
    product: Product,
    quantity?: number,
    blouseOption?: string,
  ) => Promise<void>;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  toggleWishlist: (productId: string) => Promise<boolean | null>;
  refreshCart: () => Promise<void>;
  refreshWishlist: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);

function readGuestCart(): CartLineItem[] {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CartLineItem[]) : [];
  } catch {
    return [];
  }
}

function writeGuestCart(items: CartLineItem[]) {
  try {
    if (items.length === 0) {
      localStorage.removeItem(GUEST_CART_KEY);
    } else {
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignore storage quota issues
  }
}

function summarizeCart(items: CartLineItem[]): CartSummary {
  const subtotalInr = items.reduce(
    (sum, item) => sum + item.product.priceInr * item.quantity,
    0,
  );
  const shippingInr =
    items.length === 0 || subtotalInr >= FREE_SHIPPING_THRESHOLD
      ? 0
      : STANDARD_SHIPPING;

  return {
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotalInr,
    shippingInr,
    totalInr: subtotalInr + shippingInr,
    freeShippingThresholdInr: FREE_SHIPPING_THRESHOLD,
  };
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<CartLineItem[]>(() => readGuestCart());
  const [summary, setSummary] = useState<CartSummary>(() =>
    summarizeCart(readGuestCart()),
  );
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());
  const [loadingCart, setLoadingCart] = useState(false);
  const mergedForUserRef = useRef<string | null>(null);

  const refreshCart = useCallback(async () => {
    if (!user) {
      const guest = readGuestCart();
      setItems(guest);
      setSummary(summarizeCart(guest));
      return;
    }

    setLoadingCart(true);
    try {
      const data = await apiFetch<CartResponse>('/api/cart');
      setItems(data.items);
      setSummary(data.summary);
    } finally {
      setLoadingCart(false);
    }
  }, [user]);

  const refreshWishlist = useCallback(async () => {
    if (!user) {
      setWishlistIds(new Set());
      return;
    }

    try {
      const data = await apiFetch<{ items: WishlistEntry[] }>('/api/wishlist');
      setWishlistIds(new Set(data.items.map((entry) => entry.productId)));
    } catch {
      setWishlistIds(new Set());
    }
  }, [user]);

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      mergedForUserRef.current = null;
      void refreshCart();
      setWishlistIds(new Set());
      return;
    }

    const syncAfterLogin = async () => {
      const guestItems = readGuestCart();
      if (guestItems.length > 0 && mergedForUserRef.current !== user.id) {
        mergedForUserRef.current = user.id;
        try {
          const merged = await apiFetch<CartResponse>('/api/cart/merge', {
            method: 'POST',
            body: JSON.stringify({
              items: guestItems.map((g) => ({
                productId: g.productId,
                quantity: g.quantity,
                blouseOption: g.blouseOption,
              })),
            }),
          });
          writeGuestCart([]);
          setItems(merged.items);
          setSummary(merged.summary);
        } catch {
          await refreshCart();
        }
      } else {
        await refreshCart();
      }
      await refreshWishlist();
    };

    void syncAfterLogin();
  }, [user, authLoading, refreshCart, refreshWishlist]);

  const addToCart = useCallback(
    async (
      product: Product,
      quantity = 1,
      blouseOption = 'Unstitched Blouse Piece',
    ) => {
      if (user) {
        const res = await apiFetch<CartResponse>('/api/cart/items', {
          method: 'POST',
          body: JSON.stringify({
            productId: product.id,
            quantity,
            blouseOption,
          }),
        });
        setItems(res.items);
        setSummary(res.summary);
        trackEvent({
          eventType: 'add_to_cart',
          productId: product.id,
          metadata: { quantity, blouseOption, priceInr: product.priceInr },
        });
        return;
      }

      const current = readGuestCart();
      const idx = current.findIndex(
        (i) => i.productId === product.id && i.blouseOption === blouseOption,
      );
      const nextQty = (idx >= 0 ? current[idx].quantity : 0) + quantity;
      if (nextQty > product.stockCount) {
        throw new Error(
          `Only ${product.stockCount} available in stock for ${product.title}.`,
        );
      }

      const updatedItem: CartLineItem = {
        id:
          idx >= 0
            ? current[idx].id
            : `guest_${product.id}_${blouseOption.replace(/\s+/g, '_')}`,
        productId: product.id,
        quantity: nextQty,
        blouseOption,
        product: {
          id: product.id,
          title: product.title,
          slug: product.slug,
          subtitle: product.subtitle,
          colorName: product.colorName,
          colorHex: product.colorHex,
          priceInr: product.priceInr,
          stockCount: product.stockCount,
          isPublished: product.isPublished,
          imageUrl:
            product.images[0]?.url ?? '/images/saree-maroon-kumud.png',
        },
      };

      const next =
        idx >= 0
          ? current.map((c, i) => (i === idx ? updatedItem : c))
          : [...current, updatedItem];

      writeGuestCart(next);
      setItems(next);
      setSummary(summarizeCart(next));
      trackEvent({
        eventType: 'add_to_cart',
        productId: product.id,
        metadata: { quantity, blouseOption, priceInr: product.priceInr, guest: true },
      });
    },
    [user],
  );

  const updateQuantity = useCallback(
    async (itemId: string, quantity: number) => {
      if (user) {
        const res = await apiFetch<CartResponse>(`/api/cart/items/${itemId}`, {
          method: 'PATCH',
          body: JSON.stringify({ quantity }),
        });
        setItems(res.items);
        setSummary(res.summary);
        return;
      }

      const current = readGuestCart();
      const next = current.map((item) => {
        if (item.id !== itemId) return item;
        const clamped = Math.max(
          1,
          Math.min(quantity, item.product.stockCount || quantity),
        );
        return { ...item, quantity: clamped };
      });
      writeGuestCart(next);
      setItems(next);
      setSummary(summarizeCart(next));
    },
    [user],
  );

  const removeItem = useCallback(
    async (itemId: string) => {
      if (user) {
        const res = await apiFetch<CartResponse>(`/api/cart/items/${itemId}`, {
          method: 'DELETE',
        });
        setItems(res.items);
        setSummary(res.summary);
        return;
      }

      const next = readGuestCart().filter((item) => item.id !== itemId);
      writeGuestCart(next);
      setItems(next);
      setSummary(summarizeCart(next));
    },
    [user],
  );

  const toggleWishlist = useCallback(
    async (productId: string): Promise<boolean | null> => {
      if (!user) {
        return null;
      }
      const res = await apiFetch<{ saved: boolean; productId: string }>(
        `/api/wishlist/${productId}`,
        { method: 'POST' },
      );
      setWishlistIds((prev) => {
        const next = new Set(prev);
        if (res.saved) next.add(productId);
        else next.delete(productId);
        return next;
      });
      return res.saved;
    },
    [user],
  );

  return (
    <CartContext.Provider
      value={{
        items,
        summary,
        wishlistIds,
        loadingCart,
        addToCart,
        updateQuantity,
        removeItem,
        toggleWishlist,
        refreshCart,
        refreshWishlist,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used inside CartProvider');
  }
  return ctx;
}
