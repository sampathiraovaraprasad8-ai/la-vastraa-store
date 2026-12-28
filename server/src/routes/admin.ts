import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  persistUploadedFiles,
  uploadProductImages,
} from '../middleware/upload.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const adminRouter = Router();

// Enforce server-side ADMIN authorization on every admin endpoint
adminRouter.use(requireAdmin);

const safeImageUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine(
    (val) =>
      val.startsWith('/') ||
      val.startsWith('https://') ||
      val.startsWith('http://'),
    'Image URL must be a relative path (/) or http(s) URL.',
  );

const optionalImageUrlSchema = z
  .union([safeImageUrlSchema, z.literal('')])
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null));

const productImageInputSchema = z.object({
  url: safeImageUrlSchema,
  altText: z.string().trim().max(200).optional().default('La Vastraa Saree'),
});

const sizeChartRowSchema = z.object({
  size: z.string().trim().min(1).max(30),
  bust: z.string().trim().max(30).optional().default(''),
  waist: z.string().trim().max(30).optional().default(''),
  hip: z.string().trim().max(30).optional().default(''),
  length: z.string().trim().max(30).optional().default(''),
});

const sizeChartSchema = z.object({
  unit: z.enum(['IN', 'CM']).default('IN'),
  rows: z.array(sizeChartRowSchema).max(12),
  note: z.string().trim().max(240).optional().default(''),
});

const createProductSchema = z.object({
  title: z.string().trim().min(2).max(140),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(140)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, and hyphens.'),
  subtitle: z.string().trim().min(2).max(80).default('HANDWOVEN SILK'),
  badge: z
    .string()
    .trim()
    .max(40)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  description: z.string().trim().min(5).max(2000),
  descriptionTe: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  fabric: z.string().trim().min(2).max(120),
  weave: z.string().trim().min(2).max(120),
  careInstructions: z.string().trim().min(2).max(300),
  blouseDetails: z.string().trim().min(2).max(200),
  colorName: z.string().trim().min(2).max(60),
  colorHex: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Color hex must be #RRGGBB.'),
  garmentType: z
    .enum(['saree', 'salwar', 'kurta', 'lehenga', 'fusion', 'addon'])
    .optional()
    .default('saree'),
  subCategory: z
    .string()
    .trim()
    .max(100)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  shaderPreset: z.enum(['silk', 'organza', 'cotton']).optional().default('silk'),
  bodyTextureUrl: optionalImageUrlSchema,
  borderTextureUrl: optionalImageUrlSchema,
  palluTextureUrl: optionalImageUrlSchema,
  sizeChartJson: sizeChartSchema.optional().nullable(),
  occasionTags: z.array(z.string().trim().min(1).max(40)).max(8).optional().default([]),
  priceInr: z.coerce.number().int().min(500).max(5000000),
  stockCount: z.coerce.number().int().min(0).max(10000),
  isPublished: z.boolean().optional().default(true),
  isFeatured: z.boolean().optional().default(false),
  isBestseller: z.boolean().optional().default(false),
  isNewArrival: z.boolean().optional().default(false),
  categoryId: z.string().min(1),
  images: z.array(productImageInputSchema).min(1).max(8),
});

const updateProductSchema = createProductSchema.partial();

const categorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9-]+$/),
  description: z.string().trim().max(500).optional().nullable(),
  imageUrl: z
    .union([safeImageUrlSchema, z.literal('')])
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  sortOrder: z.coerce.number().int().min(0).max(999).optional().default(0),
});

const updateOrderSchema = z.object({
  status: z
    .enum([
      'PLACED',
      'CONFIRMED',
      'PROCESSING',
      'DISPATCHED',
      'DELIVERED',
      'CANCELLED',
    ])
    .optional(),
  paymentStatus: z
    .enum([
      'PENDING_COD',
      'AWAITING_VERIFICATION',
      'VERIFIED',
      'REJECTED',
      'PAID',
    ])
    .optional(),
  paymentNotes: z.string().trim().max(500).optional().nullable(),
  trackingCarrier: z.string().trim().max(80).optional().nullable(),
  trackingNumber: z.string().trim().max(120).optional().nullable(),
  estimatedDelivery: z.string().trim().max(120).optional().nullable(),
});

const updateCustomerSchema = z.object({
  isActive: z.boolean().optional(),
  role: z.enum(['CUSTOMER', 'ADMIN']).optional(),
});

// 1. Overview & Sales Analytics
adminRouter.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [
      totalProducts,
      totalOrders,
      totalCustomers,
      awaitingVerificationCount,
      revenueAggregate,
      recentOrdersForChart,
      lowStockProducts,
      recentOrders,
    ] = await Promise.all([
      prisma.product.count(),
      prisma.order.count(),
      prisma.user.count({ where: { role: 'CUSTOMER' } }),
      prisma.order.count({
        where: { paymentStatus: 'AWAITING_VERIFICATION' },
      }),
      prisma.order.aggregate({
        where: { status: { not: 'CANCELLED' } },
        _sum: { totalInr: true },
      }),
      prisma.order.findMany({
        where: {
          createdAt: { gte: thirtyDaysAgo },
          status: { not: 'CANCELLED' },
        },
        select: { createdAt: true, totalInr: true },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.product.findMany({
        orderBy: { stockCount: 'asc' },
        take: 4,
        select: { id: true, title: true, slug: true, stockCount: true },
      }),
      prisma.order.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: {
          user: { select: { name: true, email: true } },
          _count: { select: { items: true } },
        },
      }),
    ]);

    // Bucket last 30 days into 12 bars matching Figma Sales overview chart
    const bucketCount = 12;
    const bucketSpanMs = (30 * 24 * 60 * 60 * 1000) / bucketCount;
    const salesSeries = Array.from({ length: bucketCount }, (_, idx) => {
      const start = new Date(thirtyDaysAgo.getTime() + idx * bucketSpanMs);
      const label = start.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
      });
      return { label, revenueInr: 0 };
    });

    for (const ord of recentOrdersForChart) {
      const offsetMs = ord.createdAt.getTime() - thirtyDaysAgo.getTime();
      const idx = Math.min(
        bucketCount - 1,
        Math.max(0, Math.floor(offsetMs / bucketSpanMs)),
      );
      salesSeries[idx].revenueInr += ord.totalInr;
    }

    const totalRevenueInr = revenueAggregate._sum.totalInr ?? 0;

    res.json({
      metrics: {
        totalProducts,
        totalOrders,
        totalCustomers,
        totalRevenueInr,
        averageOrderInr:
          totalOrders > 0 ? Math.round(totalRevenueInr / totalOrders) : 0,
        awaitingVerificationCount,
      },
      salesSeries,
      lowStockProducts,
      recentOrders,
    });
  }),
);

// 2. Product Image Upload
adminRouter.post(
  '/upload',
  uploadProductImages.array('images', 5),
  asyncHandler(async (req, res) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (files.length === 0) {
      throw new AppError(400, 'Please select at least one image to upload.');
    }

    const urls = await persistUploadedFiles(files);
    res.status(201).json({ urls });
  }),
);

// 3. Products CRUD
adminRouter.get(
  '/products',
  asyncHandler(async (req, res) => {
    const search =
      typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const where: Prisma.ProductWhereInput = search
      ? {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { slug: { contains: search, mode: 'insensitive' } },
            { colorName: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};

    const products = await prisma.product.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }],
      include: {
        category: { select: { id: true, name: true, slug: true } },
        images: { orderBy: { sortOrder: 'asc' } },
      },
    });

    res.json({ products });
  }),
);

adminRouter.post(
  '/products',
  asyncHandler(async (req, res) => {
    const data = createProductSchema.parse(req.body);

    const category = await prisma.category.findUnique({
      where: { id: data.categoryId },
    });
    if (!category) {
      throw new AppError(400, 'Selected category does not exist.');
    }

    const product = await prisma.product.create({
      data: {
        title: data.title,
        slug: data.slug,
        subtitle: data.subtitle,
        badge: data.badge ?? null,
        description: data.description,
        descriptionTe: data.descriptionTe ?? null,
        fabric: data.fabric,
        weave: data.weave,
        careInstructions: data.careInstructions,
        blouseDetails: data.blouseDetails,
        colorName: data.colorName,
        colorHex: data.colorHex,
        garmentType: data.garmentType,
        subCategory: data.subCategory ?? null,
        shaderPreset: data.shaderPreset,
        bodyTextureUrl: data.bodyTextureUrl ?? null,
        borderTextureUrl: data.borderTextureUrl ?? null,
        palluTextureUrl: data.palluTextureUrl ?? null,
        sizeChartJson: data.sizeChartJson
          ? (data.sizeChartJson as Prisma.InputJsonValue)
          : Prisma.DbNull,
        occasionTags: data.occasionTags,
        priceInr: data.priceInr,
        stockCount: data.stockCount,
        isPublished: data.isPublished,
        isFeatured: data.isFeatured,
        isBestseller: data.isBestseller,
        isNewArrival: data.isNewArrival,
        categoryId: data.categoryId,
        images: {
          create: data.images.map((img, idx) => ({
            url: img.url,
            altText: img.altText || data.title,
            sortOrder: idx + 1,
          })),
        },
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        images: { orderBy: { sortOrder: 'asc' } },
      },
    });

    res.status(201).json({ product });
  }),
);

adminRouter.patch(
  '/products/:id',
  asyncHandler(async (req, res) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    const data = updateProductSchema.parse(req.body);

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'Product not found.');
    }

    const product = await prisma.$transaction(async (tx) => {
      if (data.images && data.images.length > 0) {
        await tx.productImage.deleteMany({ where: { productId: id } });
      }

      return tx.product.update({
        where: { id },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.slug !== undefined ? { slug: data.slug } : {}),
          ...(data.subtitle !== undefined ? { subtitle: data.subtitle } : {}),
          ...(data.badge !== undefined ? { badge: data.badge } : {}),
          ...(data.description !== undefined
            ? { description: data.description }
            : {}),
          ...(data.descriptionTe !== undefined
            ? { descriptionTe: data.descriptionTe }
            : {}),
          ...(data.fabric !== undefined ? { fabric: data.fabric } : {}),
          ...(data.weave !== undefined ? { weave: data.weave } : {}),
          ...(data.careInstructions !== undefined
            ? { careInstructions: data.careInstructions }
            : {}),
          ...(data.blouseDetails !== undefined
            ? { blouseDetails: data.blouseDetails }
            : {}),
          ...(data.colorName !== undefined
            ? { colorName: data.colorName }
            : {}),
          ...(data.colorHex !== undefined ? { colorHex: data.colorHex } : {}),
          ...(data.garmentType !== undefined
            ? { garmentType: data.garmentType }
            : {}),
          ...(data.subCategory !== undefined
            ? { subCategory: data.subCategory }
            : {}),
          ...(data.shaderPreset !== undefined
            ? { shaderPreset: data.shaderPreset }
            : {}),
          ...(data.bodyTextureUrl !== undefined
            ? { bodyTextureUrl: data.bodyTextureUrl }
            : {}),
          ...(data.borderTextureUrl !== undefined
            ? { borderTextureUrl: data.borderTextureUrl }
            : {}),
          ...(data.palluTextureUrl !== undefined
            ? { palluTextureUrl: data.palluTextureUrl }
            : {}),
          ...(data.sizeChartJson !== undefined
            ? {
                sizeChartJson: data.sizeChartJson
                  ? (data.sizeChartJson as Prisma.InputJsonValue)
                  : Prisma.DbNull,
              }
            : {}),
          ...(data.occasionTags !== undefined
            ? { occasionTags: data.occasionTags }
            : {}),
          ...(data.priceInr !== undefined ? { priceInr: data.priceInr } : {}),
          ...(data.stockCount !== undefined
            ? { stockCount: data.stockCount }
            : {}),
          ...(data.isPublished !== undefined
            ? { isPublished: data.isPublished }
            : {}),
          ...(data.isFeatured !== undefined
            ? { isFeatured: data.isFeatured }
            : {}),
          ...(data.isBestseller !== undefined
            ? { isBestseller: data.isBestseller }
            : {}),
          ...(data.isNewArrival !== undefined
            ? { isNewArrival: data.isNewArrival }
            : {}),
          ...(data.categoryId !== undefined
            ? { categoryId: data.categoryId }
            : {}),
          ...(data.images && data.images.length > 0
            ? {
                images: {
                  create: data.images.map((img, idx) => ({
                    url: img.url,
                    altText: img.altText || data.title || existing.title,
                    sortOrder: idx + 1,
                  })),
                },
              }
            : {}),
        },
        include: {
          category: { select: { id: true, name: true, slug: true } },
          images: { orderBy: { sortOrder: 'asc' } },
        },
      });
    });

    res.json({ product });
  }),
);

adminRouter.delete(
  '/products/:id',
  asyncHandler(async (req, res) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);

    const orderItemCount = await prisma.orderItem.count({
      where: { productId: id },
    });
    if (orderItemCount > 0) {
      throw new AppError(
        409,
        'This saree appears in existing customer orders. Unpublish it instead of deleting.',
      );
    }

    await prisma.product.delete({ where: { id } });
    res.json({ deleted: true });
  }),
);

// 4. Categories CRUD
adminRouter.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const categories = await prisma.category.findMany({
      orderBy: { sortOrder: 'asc' },
      include: { _count: { select: { products: true } } },
    });
    res.json({ categories });
  }),
);

adminRouter.post(
  '/categories',
  asyncHandler(async (req, res) => {
    const data = categorySchema.parse(req.body);
    const category = await prisma.category.create({
      data: {
        name: data.name,
        slug: data.slug,
        description: data.description ?? null,
        imageUrl: data.imageUrl ?? null,
        sortOrder: data.sortOrder,
      },
    });
    res.status(201).json({ category });
  }),
);

adminRouter.patch(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    const data = categorySchema.partial().parse(req.body);
    const category = await prisma.category.update({
      where: { id },
      data,
    });
    res.json({ category });
  }),
);

adminRouter.delete(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    const count = await prisma.product.count({ where: { categoryId: id } });
    if (count > 0) {
      throw new AppError(
        409,
        'Cannot delete a category that still contains sarees.',
      );
    }
    await prisma.category.delete({ where: { id } });
    res.json({ deleted: true });
  }),
);

// 5. Orders & Payment Verification
adminRouter.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const status =
      typeof req.query.status === 'string' && req.query.status
        ? req.query.status
        : undefined;
    const paymentStatus =
      typeof req.query.paymentStatus === 'string' && req.query.paymentStatus
        ? req.query.paymentStatus
        : undefined;
    const search =
      typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const where: Prisma.OrderWhereInput = {
      ...(status ? { status: status as Prisma.EnumOrderStatusFilter } : {}),
      ...(paymentStatus
        ? { paymentStatus: paymentStatus as Prisma.EnumPaymentStatusFilter }
        : {}),
      ...(search
        ? {
            OR: [
              { orderNumber: { contains: search, mode: 'insensitive' } },
              { contactEmail: { contains: search, mode: 'insensitive' } },
              { paymentReference: { contains: search, mode: 'insensitive' } },
              {
                user: {
                  name: { contains: search, mode: 'insensitive' },
                },
              },
            ],
          }
        : {}),
    };

    const orders = await prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, email: true } },
        verifiedByAdmin: { select: { name: true, email: true } },
        items: true,
      },
    });

    res.json({ orders });
  }),
);

adminRouter.patch(
  '/orders/:id',
  asyncHandler(async (req, res) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    const data = updateOrderSchema.parse(req.body);

    const existing = await prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!existing) {
      throw new AppError(404, 'Order not found.');
    }
    if (
      existing.status === 'CANCELLED' &&
      data.status !== undefined &&
      data.status !== 'CANCELLED'
    ) {
      throw new AppError(
        409,
        'Cancelled orders cannot be reopened because stock has already been restored.',
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      // Restore inventory if cancelling an active order
      if (data.status === 'CANCELLED' && existing.status !== 'CANCELLED') {
        for (const item of existing.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stockCount: { increment: item.quantity } },
          });
        }
      }

      const isVerificationAction =
        data.paymentStatus === 'VERIFIED' ||
        data.paymentStatus === 'REJECTED' ||
        data.paymentStatus === 'PAID';

      return tx.order.update({
        where: { id },
        data: {
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(data.paymentStatus !== undefined
            ? { paymentStatus: data.paymentStatus }
            : {}),
          ...(data.paymentNotes !== undefined
            ? { paymentNotes: data.paymentNotes }
            : {}),
          ...(data.trackingCarrier !== undefined
            ? { trackingCarrier: data.trackingCarrier }
            : {}),
          ...(data.trackingNumber !== undefined
            ? { trackingNumber: data.trackingNumber }
            : {}),
          ...(data.estimatedDelivery !== undefined
            ? { estimatedDelivery: data.estimatedDelivery }
            : {}),
          ...(isVerificationAction
            ? {
                verifiedByAdminId: req.user!.id,
                verifiedAt: new Date(),
              }
            : {}),
        },
        include: {
          user: { select: { id: true, name: true, email: true } },
          verifiedByAdmin: { select: { name: true, email: true } },
          items: true,
        },
      });
    });

    res.json({ order: updated });
  }),
);

// 6. Customer Management
adminRouter.get(
  '/customers',
  asyncHandler(async (req, res) => {
    const search =
      typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const where: Prisma.UserWhereInput = search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};

    const users = await prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
        orders: {
          where: { status: { not: 'CANCELLED' } },
          select: { totalInr: true },
        },
        _count: { select: { orders: true } },
      },
    });

    res.json({
      customers: users.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        phone: u.phone,
        role: u.role,
        isActive: u.isActive,
        createdAt: u.createdAt,
        orderCount: u._count.orders,
        totalSpentInr: u.orders.reduce((s, o) => s + o.totalInr, 0),
      })),
    });
  }),
);

adminRouter.get(
  '/customers/:id',
  asyncHandler(async (req, res) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    const customer = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
        addresses: true,
        orders: {
          orderBy: { createdAt: 'desc' },
          include: { items: true },
        },
      },
    });
    if (!customer) {
      throw new AppError(404, 'Customer not found.');
    }
    res.json({ customer });
  }),
);

adminRouter.patch(
  '/customers/:id',
  asyncHandler(async (req, res) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    const data = updateCustomerSchema.parse(req.body);

    if (id === req.user!.id && (data.isActive === false || data.role === 'CUSTOMER')) {
      throw new AppError(
        400,
        'You cannot deactivate or remove admin privileges from your own account.',
      );
    }

    const customer = await prisma.user.update({
      where: { id },
      data,
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    res.json({ customer });
  }),
);
