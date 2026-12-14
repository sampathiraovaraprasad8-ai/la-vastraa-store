import { OrderRecord } from '../../types/store';

export interface AdminOverviewResponse {
  metrics: {
    totalProducts: number;
    totalOrders: number;
    totalCustomers: number;
    totalRevenueInr: number;
    averageOrderInr: number;
    awaitingVerificationCount: number;
  };
  salesSeries: {
    label: string;
    revenueInr: number;
  }[];
  lowStockProducts: {
    id: string;
    title: string;
    slug: string;
    stockCount: number;
  }[];
  recentOrders: (OrderRecord & {
    user: { name: string; email: string };
    _count: { items: number };
  })[];
}

export interface AdminOrder extends OrderRecord {
  user: { id: string; name: string; email: string };
  verifiedByAdmin?: { name: string; email: string } | null;
}

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  sortOrder: number;
  _count?: { products: number };
}

export interface AdminCustomer {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: 'CUSTOMER' | 'ADMIN';
  isActive: boolean;
  createdAt: string;
  orderCount: number;
  totalSpentInr: number;
}
