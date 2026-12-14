import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const accountRouter = Router();

accountRouter.use(requireAuth);

const profileUpdateSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short.').max(100),
  phone: z
    .string()
    .trim()
    .max(20)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

const addressSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(8).max(20),
  line1: z.string().trim().min(4).max(200),
  line2: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().min(4).max(12),
  isDefault: z.boolean().optional().default(false),
});

accountRouter.get(
  '/me',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const [
      profile,
      orderCount,
      wishlistCount,
      addressCount,
      recentOrder,
      defaultAddress,
      wishlistPreview,
    ] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          name: true,
          phone: true,
          avatarUrl: true,
          role: true,
          createdAt: true,
        },
      }),
      prisma.order.count({ where: { userId } }),
      prisma.wishlistItem.count({ where: { userId } }),
      prisma.address.count({ where: { userId } }),
      prisma.order.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        include: { items: true },
      }),
      prisma.address.findFirst({
        where: { userId },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.wishlistItem.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 2,
        include: {
          product: {
            include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } },
          },
        },
      }),
    ]);

    res.json({
      profile,
      counts: { orderCount, wishlistCount, addressCount },
      recentOrder,
      defaultAddress,
      wishlistPreview,
    });
  }),
);

accountRouter.patch(
  '/profile',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const data = profileUpdateSchema.parse(req.body);

    const profile = await prisma.user.update({
      where: { id: userId },
      data: {
        name: data.name,
        phone: data.phone,
      },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        avatarUrl: true,
        role: true,
      },
    });

    res.json({ profile });
  }),
);

accountRouter.get(
  '/addresses',
  asyncHandler(async (req, res) => {
    const addresses = await prisma.address.findMany({
      where: { userId: req.user!.id },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
    res.json({ addresses });
  }),
);

accountRouter.post(
  '/addresses',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const data = addressSchema.parse(req.body);

    const address = await prisma.$transaction(async (tx) => {
      const existingCount = await tx.address.count({ where: { userId } });
      const shouldBeDefault = data.isDefault || existingCount === 0;

      if (shouldBeDefault) {
        await tx.address.updateMany({
          where: { userId },
          data: { isDefault: false },
        });
      }

      return tx.address.create({
        data: {
          ...data,
          userId,
          isDefault: shouldBeDefault,
        },
      });
    });

    res.status(201).json({ address });
  }),
);

accountRouter.patch(
  '/addresses/:id',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    const data = addressSchema.parse(req.body);

    const existing = await prisma.address.findFirst({ where: { id, userId } });
    if (!existing) {
      throw new AppError(404, 'Address not found.');
    }

    const address = await prisma.$transaction(async (tx) => {
      if (data.isDefault) {
        await tx.address.updateMany({
          where: { userId },
          data: { isDefault: false },
        });
      }
      return tx.address.update({
        where: { id },
        data,
      });
    });

    res.json({ address });
  }),
);

accountRouter.delete(
  '/addresses/:id',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);

    const deleted = await prisma.address.deleteMany({
      where: { id, userId },
    });
    if (deleted.count === 0) {
      throw new AppError(404, 'Address not found.');
    }

    res.json({ deleted: true });
  }),
);
