import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const cartRouter = Router();

cartRouter.use(requireAuth);

const FREE_SHIPPING_THRESHOLD_INR = 15000;
const STANDARD_SHIPPING_INR = 450;

const addCartSchema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().int().min(1).max(10).default(1),
  blouseOption: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .default('Unstitched Blouse Piece'),
});

const mergeCartSchema = z.object({
  items: z.array(addCartSchema).max(30),
});

const updateQtySchema = z.object({
  quantity: z.coerce.number().int().min(1).max(10),
});

async function buildCartResponse(userId: string) {
  const rows = await prisma.cartItem.findMany({
    where: { userId },
    orderBy: { createdAt: 'asc' },
    include: {
      product: {
        include: {
          images: { orderBy: { sortOrder: 'asc' }, take: 1 },
        },
      },
    },
  });

  const items = rows.map((row) => ({
    id: row.id,
    productId: row.productId,
    quantity: row.quantity,
    blouseOption: row.blouseOption,
    product: {
      id: row.product.id,
      title: row.product.title,
      slug: row.product.slug,
      subtitle: row.product.subtitle,
      colorName: row.product.colorName,
      colorHex: row.product.colorHex,
      priceInr: row.product.priceInr,
      stockCount: row.product.stockCount,
      isPublished: row.product.isPublished,
      imageUrl: row.product.images[0]?.url ?? '/images/saree-maroon-kumud.png',
    },
  }));

  const subtotalInr = items.reduce(
    (sum, item) => sum + item.product.priceInr * item.quantity,
    0,
  );
  const shippingInr =
    items.length === 0 || subtotalInr >= FREE_SHIPPING_THRESHOLD_INR
      ? 0
      : STANDARD_SHIPPING_INR;

  return {
    items,
    summary: {
      itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
      subtotalInr,
      shippingInr,
      totalInr: subtotalInr + shippingInr,
      freeShippingThresholdInr: FREE_SHIPPING_THRESHOLD_INR,
    },
  };
}

cartRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const cart = await buildCartResponse(req.user!.id);
    res.json(cart);
  }),
);

cartRouter.post(
  '/items',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { productId, quantity, blouseOption } = addCartSchema.parse(req.body);

    const product = await prisma.product.findFirst({
      where: { id: productId, isPublished: true },
    });
    if (!product) {
      throw new AppError(404, 'Saree not found or unavailable.');
    }
    if (product.stockCount < 1) {
      throw new AppError(409, 'This saree is currently out of stock.');
    }

    const existing = await prisma.cartItem.findUnique({
      where: {
        userId_productId_blouseOption: { userId, productId, blouseOption },
      },
    });

    const nextQuantity = (existing?.quantity ?? 0) + quantity;
    if (nextQuantity > product.stockCount) {
      throw new AppError(
        409,
        `Only ${product.stockCount} available in stock for ${product.title}.`,
      );
    }

    if (existing) {
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: nextQuantity },
      });
    } else {
      await prisma.cartItem.create({
        data: { userId, productId, quantity: nextQuantity, blouseOption },
      });
    }

    const cart = await buildCartResponse(userId);
    res.status(201).json(cart);
  }),
);

cartRouter.post(
  '/merge',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { items } = mergeCartSchema.parse(req.body);

    for (const incoming of items) {
      const product = await prisma.product.findFirst({
        where: { id: incoming.productId, isPublished: true },
      });
      if (!product || product.stockCount < 1) continue;

      const existing = await prisma.cartItem.findUnique({
        where: {
          userId_productId_blouseOption: {
            userId,
            productId: incoming.productId,
            blouseOption: incoming.blouseOption,
          },
        },
      });

      const mergedQty = Math.min(
        product.stockCount,
        (existing?.quantity ?? 0) + incoming.quantity,
      );

      if (existing) {
        await prisma.cartItem.update({
          where: { id: existing.id },
          data: { quantity: mergedQty },
        });
      } else {
        await prisma.cartItem.create({
          data: {
            userId,
            productId: incoming.productId,
            quantity: mergedQty,
            blouseOption: incoming.blouseOption,
          },
        });
      }
    }

    const cart = await buildCartResponse(userId);
    res.json(cart);
  }),
);

cartRouter.patch(
  '/items/:id',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    const { quantity } = updateQtySchema.parse(req.body);

    const existing = await prisma.cartItem.findFirst({
      where: { id, userId },
      include: { product: true },
    });
    if (!existing) {
      throw new AppError(404, 'Cart item not found.');
    }

    if (quantity > existing.product.stockCount) {
      throw new AppError(
        409,
        `Only ${existing.product.stockCount} available in stock.`,
      );
    }

    await prisma.cartItem.update({
      where: { id: existing.id },
      data: { quantity },
    });

    const cart = await buildCartResponse(userId);
    res.json(cart);
  }),
);

cartRouter.delete(
  '/items/:id',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);

    const deleted = await prisma.cartItem.deleteMany({
      where: { id, userId },
    });
    if (deleted.count === 0) {
      throw new AppError(404, 'Cart item not found.');
    }

    const cart = await buildCartResponse(userId);
    res.json(cart);
  }),
);
