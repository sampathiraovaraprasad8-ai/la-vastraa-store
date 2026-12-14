import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const wishlistRouter = Router();

wishlistRouter.use(requireAuth);

wishlistRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const rows = await prisma.wishlistItem.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      include: {
        product: {
          include: {
            category: { select: { name: true, slug: true } },
            images: { orderBy: { sortOrder: 'asc' }, take: 1 },
          },
        },
      },
    });

    res.json({ items: rows });
  }),
);

wishlistRouter.post(
  '/:productId',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { productId } = z
      .object({ productId: z.string().min(1) })
      .parse(req.params);

    const product = await prisma.product.findFirst({
      where: { id: productId, isPublished: true },
    });
    if (!product) {
      throw new AppError(404, 'Saree not found.');
    }

    const existing = await prisma.wishlistItem.findUnique({
      where: { userId_productId: { userId, productId } },
    });

    let saved: boolean;
    if (existing) {
      await prisma.wishlistItem.delete({ where: { id: existing.id } });
      saved = false;
    } else {
      await prisma.wishlistItem.create({ data: { userId, productId } });
      saved = true;
    }

    res.json({ saved, productId });
  }),
);

wishlistRouter.delete(
  '/:productId',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { productId } = z
      .object({ productId: z.string().min(1) })
      .parse(req.params);

    await prisma.wishlistItem.deleteMany({
      where: { userId, productId },
    });

    res.json({ saved: false, productId });
  }),
);
