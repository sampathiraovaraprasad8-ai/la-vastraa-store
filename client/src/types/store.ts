export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  productCount?: number;
}

export interface ProductImage {
  id: string;
  url: string;
  altText: string;
  sortOrder: number;
}

export interface SizeChartRow {
  size: string;
  bust: string;
  waist: string;
  hip: string;
  length: string;
}

export interface SizeChartData {
  unit: 'IN' | 'CM';
  rows: SizeChartRow[];
  note?: string;
}

export interface Product {
  id: string;
  title: string;
  slug: string;
  subtitle: string;
  badge?: string | null;
  description: string;
  descriptionTe?: string | null;
  fabric: string;
  weave: string;
  careInstructions: string;
  blouseDetails: string;
  colorName: string;
  colorHex: string;
  garmentType?: 'saree' | 'salwar' | 'kurta' | 'lehenga' | 'fusion' | 'addon' | string;
  subCategory?: string | null;
  sizeChartJson?: SizeChartData | null;
  shaderPreset?: 'silk' | 'organza' | 'cotton' | string;
  bodyTextureUrl?: string | null;
  borderTextureUrl?: string | null;
  palluTextureUrl?: string | null;
  occasionTags?: string[];
  priceInr: number;
  stockCount: number;
  isPublished: boolean;
  isFeatured: boolean;
  isBestseller: boolean;
  isNewArrival: boolean;
  categoryId: string;
  category: {
    id: string;
    name: string;
    slug: string;
  };
  images: ProductImage[];
}

export interface CartLineItem {
  id: string;
  productId: string;
  quantity: number;
  blouseOption: string;
  product: {
    id: string;
    title: string;
    slug: string;
    subtitle: string;
    colorName: string;
    colorHex: string;
    priceInr: number;
    stockCount: number;
    isPublished: boolean;
    imageUrl: string;
  };
}

export interface CartSummary {
  itemCount: number;
  subtotalInr: number;
  shippingInr: number;
  totalInr: number;
  freeShippingThresholdInr: number;
}

export interface CustomerAddress {
  id: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
  isDefault: boolean;
}

export type OrderStatus =
  | 'PLACED'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'DISPATCHED'
  | 'DELIVERED'
  | 'CANCELLED';

export type PaymentMethod = 'COD' | 'BANK_UPI_TRANSFER';

export type PaymentStatus =
  | 'PENDING_COD'
  | 'AWAITING_VERIFICATION'
  | 'VERIFIED'
  | 'REJECTED'
  | 'PAID';

export interface OrderItemSnapshot {
  id: string;
  productId: string;
  titleSnapshot: string;
  colorSnapshot: string;
  imageSnapshot: string;
  unitPriceInr: number;
  quantity: number;
  blouseOption: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string;
  contactEmail: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentReference: string | null;
  paymentNotes: string | null;
  subtotalInr: number;
  discountInr: number;
  shippingInr: number;
  taxInr: number;
  totalInr: number;
  promoCode: string | null;
  shippingAddressJson: {
    fullName: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
  };
  trackingCarrier: string | null;
  trackingNumber: string | null;
  estimatedDelivery: string | null;
  createdAt: string;
  items: OrderItemSnapshot[];
}

export interface WishlistEntry {
  id: string;
  productId: string;
  createdAt: string;
  product: Product;
}
