import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import { AppError } from '../middleware/errorHandler.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const promosRouter = Router();

const validatePromoSchema = z.object({
  code: z.string().trim().min(2).max(32),
  subtotalInr: z.coerce.number().int().nonnegative(),
});

promosRouter.post(
  '/validate',
  asyncHandler(async (req, res) => {
    const { code, subtotalInr } = validatePromoSchema.parse(req.body);
    const normalized = code.toUpperCase();

    const promo = await prisma.promoCode.findFirst({
      where: { code: normalized, isActive: true },
    });

    if (!promo) {
      throw new AppError(404, 'Promo code is invalid or expired.');
    }

    if (subtotalInr < promo.minOrderInr) {
      throw new AppError(
        400,
        `Minimum order of ₹${promo.minOrderInr.toLocaleString('en-IN')} required for ${promo.code}.`,
      );
    }

    const discountInr = Math.round((subtotalInr * promo.discountPercent) / 100);

    res.json({
      code: promo.code,
      discountPercent: promo.discountPercent,
      discountInr,
    });
  }),
);
