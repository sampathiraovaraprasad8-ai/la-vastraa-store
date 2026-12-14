import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const newsletterRouter = Router();

const newsletterLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many subscription attempts. Please try again shortly.' },
});

const subscribeSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(255),
});

newsletterRouter.post(
  '/',
  newsletterLimiter,
  asyncHandler(async (req, res) => {
    const { email } = subscribeSchema.parse(req.body);
    const normalized = email.toLowerCase();

    await prisma.newsletterSubscriber.upsert({
      where: { email: normalized },
      update: {},
      create: { email: normalized },
    });

    res.status(201).json({
      message: 'Thank you for subscribing to Letters from La Vastraa.',
      email: normalized,
    });
  }),
);
