import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const ordersRouter = Router();

ordersRouter.use(requireAuth);

const FREE_SHIPPING_THRESHOLD_INR = 15000;
const STANDARD_SHIPPING_INR = 450;

const createOrderSchema = z
  .object({
    contactEmail: z.string().trim().email().max(255),
    shippingAddress: z.object({
      fullName: z.string().trim().min(2).max(100),
      phone: z.string().trim().min(8).max(20),
      line1: z.string().trim().min(4).max(200),
      line2: z.string().trim().max(200).optional().default(''),
      city: z.string().trim().min(2).max(80),
      state: z.string().trim().min(2).max(80),
      postalCode: z.string().trim().min(4).max(12),
    }),
    paymentMethod: z.enum(['COD', 'BANK_UPI_TRANSFER']),
    paymentReference: z.string().trim().max(100).optional(),
    promoCode: z.string().trim().max(32).optional(),
    saveAddress: z.boolean().optional().default(false),
  })
  .superRefine((val, ctx) => {
    if (
      val.paymentMethod === 'BANK_UPI_TRANSFER' &&
      (!val.paymentReference || val.paymentReference.trim().length < 6)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['paymentReference'],
        message:
          'Please enter a valid UTR / Bank or UPI transaction reference (at least 6 characters).',
      });
    }
  });

function generateOrderNumber(): string {
  const num = crypto.randomInt(10300, 99999);
  const suffix = crypto.randomBytes(1).toString('hex').toUpperCase();
  return `VS${num}${suffix}`;
}

ordersRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const orders = await prisma.order.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      include: { items: true },
    });

    res.json({ orders });
  }),
);

ordersRouter.get(
  '/:orderNumber',
  asyncHandler(async (req, res) => {
    const { orderNumber } = z
      .object({ orderNumber: z.string().trim().min(3).max(32) })
      .parse(req.params);

    const order = await prisma.order.findFirst({
      where: {
        orderNumber: orderNumber.replace(/^#/, '').toUpperCase(),
        userId: req.user!.id,
      },
      include: { items: true },
    });

    if (!order) {
      throw new AppError(404, 'Order not found.');
    }

    res.json({ order });
  }),
);

ordersRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const input = createOrderSchema.parse(req.body);

    const createdOrder = await prisma.$transaction(async (tx) => {
      const cartItems = await tx.cartItem.findMany({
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

      if (cartItems.length === 0) {
        throw new AppError(400, 'Your shopping bag is empty.');
      }

      // Atomic stock check and deduction per item
      let subtotalInr = 0;
      const orderItemsPayload: {
        productId: string;
        titleSnapshot: string;
        colorSnapshot: string;
        imageSnapshot: string;
        unitPriceInr: number;
        quantity: number;
        blouseOption: string;
      }[] = [];

      for (const item of cartItems) {
        const updated = await tx.product.updateMany({
          where: {
            id: item.productId,
            isPublished: true,
            stockCount: { gte: item.quantity },
          },
          data: {
            stockCount: { decrement: item.quantity },
          },
        });

        if (updated.count !== 1) {
          throw new AppError(
            409,
            `Insufficient stock for ${item.product.title}. Please adjust your bag quantity.`,
          );
        }

        subtotalInr += item.product.priceInr * item.quantity;
        orderItemsPayload.push({
          productId: item.productId,
          titleSnapshot: item.product.title,
          colorSnapshot: item.product.colorName,
          imageSnapshot:
            item.product.images[0]?.url ?? '/images/saree-maroon-kumud.png',
          unitPriceInr: item.product.priceInr,
          quantity: item.quantity,
          blouseOption: item.blouseOption,
        });
      }

      // Server-side promo validation
      let discountInr = 0;
      let appliedPromo: string | null = null;
      if (input.promoCode) {
        const code = input.promoCode.toUpperCase();
        const promo = await tx.promoCode.findFirst({
          where: { code, isActive: true },
        });
        if (!promo) {
          throw new AppError(400, 'Promo code is invalid or expired.');
        }
        if (subtotalInr < promo.minOrderInr) {
          throw new AppError(
            400,
            `Promo ${promo.code} requires a minimum subtotal of ₹${promo.minOrderInr.toLocaleString('en-IN')}.`,
          );
        }
        discountInr = Math.round((subtotalInr * promo.discountPercent) / 100);
        appliedPromo = promo.code;
      }

      const discountedSubtotal = Math.max(0, subtotalInr - discountInr);
      const shippingInr =
        discountedSubtotal >= FREE_SHIPPING_THRESHOLD_INR
          ? 0
          : STANDARD_SHIPPING_INR;
      const totalInr = discountedSubtotal + shippingInr;

      const paymentStatus =
        input.paymentMethod === 'COD'
          ? 'PENDING_COD'
          : 'AWAITING_VERIFICATION';

      const order = await tx.order.create({
        data: {
          orderNumber: generateOrderNumber(),
          userId,
          contactEmail: input.contactEmail.toLowerCase(),
          status: 'PLACED',
          paymentMethod: input.paymentMethod,
          paymentStatus,
          paymentReference:
            input.paymentMethod === 'BANK_UPI_TRANSFER'
              ? input.paymentReference?.trim() ?? null
              : null,
          subtotalInr,
          discountInr,
          shippingInr,
          taxInr: 0,
          totalInr,
          promoCode: appliedPromo,
          shippingAddressJson: input.shippingAddress,
          estimatedDelivery: '5–7 business days across India',
          items: {
            create: orderItemsPayload,
          },
        },
        include: { items: true },
      });

      // Clear customer cart after successful order creation
      await tx.cartItem.deleteMany({ where: { userId } });

      // Optionally save delivery address
      if (input.saveAddress) {
        const count = await tx.address.count({ where: { userId } });
        await tx.address.create({
          data: {
            userId,
            fullName: input.shippingAddress.fullName,
            phone: input.shippingAddress.phone,
            line1: input.shippingAddress.line1,
            line2: input.shippingAddress.line2 || null,
            city: input.shippingAddress.city,
            state: input.shippingAddress.state,
            postalCode: input.shippingAddress.postalCode,
            isDefault: count === 0,
          },
        });
      }

      return order;
    });

    res.status(201).json({ order: createdOrder });
  }),
);
