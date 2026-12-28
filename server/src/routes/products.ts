import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import { AppError } from '../middleware/errorHandler.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const productsRouter = Router();

const listQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(),
  color: z.string().trim().max(60).optional(),
  fabric: z.string().trim().max(80).optional(),
  minPrice: z.coerce.number().int().nonnegative().optional(),
  maxPrice: z.coerce.number().int().positive().optional(),
  inStock: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === 'true' ? true : v === 'false' ? false : undefined)),
  featured: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === 'true' ? true : undefined)),
  bestseller: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === 'true' ? true : undefined)),
  newArrival: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === 'true' ? true : undefined)),
  sort: z
    .enum(['featured', 'newest', 'price_asc', 'price_desc'])
    .optional()
    .default('featured'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});

productsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const query = listQuerySchema.parse(req.query);

    const where: Prisma.ProductWhereInput = {
      isPublished: true,
    };

    if (query.search) {
      const terms = query.search.trim().split(/\s+/).filter(Boolean).slice(0, 5);
      if (terms.length > 0) {
        where.AND = terms.map((term) => ({
          OR: [
            { title: { contains: term, mode: 'insensitive' } },
            { subtitle: { contains: term, mode: 'insensitive' } },
            { description: { contains: term, mode: 'insensitive' } },
            { fabric: { contains: term, mode: 'insensitive' } },
            { weave: { contains: term, mode: 'insensitive' } },
            { colorName: { contains: term, mode: 'insensitive' } },
            { subCategory: { contains: term, mode: 'insensitive' } },
            { category: { is: { name: { contains: term, mode: 'insensitive' } } } },
          ],
        }));
      }
    }

    if (query.category && query.category !== 'all') {
      where.category = { slug: query.category };
    }

    if (query.color) {
      where.colorName = { contains: query.color, mode: 'insensitive' };
    }

    if (query.fabric) {
      where.fabric = { contains: query.fabric, mode: 'insensitive' };
    }

    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.priceInr = {
        ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
        ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
      };
    }

    if (query.inStock === true) {
      where.stockCount = { gt: 0 };
    }

    if (query.featured) {
      where.isFeatured = true;
    }

    if (query.bestseller) {
      where.isBestseller = true;
    }

    if (query.newArrival) {
      where.isNewArrival = true;
    }

    const orderBy: Prisma.ProductOrderByWithRelationInput[] =
      query.sort === 'price_asc'
        ? [{ priceInr: 'asc' }]
        : query.sort === 'price_desc'
          ? [{ priceInr: 'desc' }]
          : query.sort === 'newest'
            ? [{ isNewArrival: 'desc' }, { createdAt: 'desc' }]
            : [{ isBestseller: 'desc' }, { isFeatured: 'desc' }, { createdAt: 'desc' }];

    const skip = (query.page - 1) * query.limit;

    const [total, items] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        orderBy,
        skip,
        take: query.limit,
        include: {
          category: { select: { id: true, name: true, slug: true } },
          images: { orderBy: { sortOrder: 'asc' } },
        },
      }),
    ]);

    res.json({
      products: items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    });
  }),
);

productsRouter.get(
  '/filters/meta',
  asyncHandler(async (_req, res) => {
    const published = await prisma.product.findMany({
      where: { isPublished: true },
      select: {
        colorName: true,
        colorHex: true,
        fabric: true,
        priceInr: true,
      },
    });

    const colorsMap = new Map<string, string>();
    const fabricsSet = new Set<string>();
    let minPrice = Number.MAX_SAFE_INTEGER;
    let maxPrice = 0;

    for (const item of published) {
      colorsMap.set(item.colorName, item.colorHex);
      fabricsSet.add(item.fabric);
      if (item.priceInr < minPrice) minPrice = item.priceInr;
      if (item.priceInr > maxPrice) maxPrice = item.priceInr;
    }

    res.json({
      colors: Array.from(colorsMap.entries()).map(([name, hex]) => ({
        name,
        hex,
      })),
      fabrics: Array.from(fabricsSet),
      priceRange: {
        min: published.length > 0 ? minPrice : 0,
        max: published.length > 0 ? maxPrice : 0,
      },
    });
  }),
);

productsRouter.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const { slug } = z.object({ slug: z.string().min(1) }).parse(req.params);

    const product = await prisma.product.findFirst({
      where: { slug, isPublished: true },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        images: { orderBy: { sortOrder: 'asc' } },
      },
    });

    if (!product) {
      throw new AppError(404, 'Saree not found.');
    }

    const related = await prisma.product.findMany({
      where: {
        isPublished: true,
        id: { not: product.id },
      },
      orderBy: [{ isBestseller: 'desc' }, { createdAt: 'desc' }],
      take: 4,
      include: {
        category: { select: { id: true, name: true, slug: true } },
        images: { orderBy: { sortOrder: 'asc' } },
      },
    });

    res.json({ product, related });
  }),
);
