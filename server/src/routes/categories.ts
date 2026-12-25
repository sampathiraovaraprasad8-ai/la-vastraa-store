import { Router } from 'express';
import { prisma } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const categoriesRouter = Router();

categoriesRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const categories = await prisma.category.findMany({
      orderBy: { sortOrder: 'asc' },
      include: {
        _count: {
          select: {
            products: { where: { isPublished: true } },
          },
        },
        products: {
          where: { isPublished: true },
          orderBy: [{ isNewArrival: 'desc' }, { createdAt: 'desc' }],
          take: 1,
          select: {
            images: {
              orderBy: { sortOrder: 'asc' },
              take: 1,
              select: { url: true },
            },
          },
        },
      },
    });

    res.json({
      categories: categories.map((cat) => {
        const latestProductImage = cat.products[0]?.images[0]?.url ?? null;
        return {
          id: cat.id,
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          imageUrl: latestProductImage ?? cat.imageUrl,
          latestProductImage,
          productCount: cat._count.products,
        };
      }),
    });
  }),
);
