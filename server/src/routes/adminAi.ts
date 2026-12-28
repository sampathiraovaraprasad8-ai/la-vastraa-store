import fs from 'node:fs/promises';
import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { requireAdmin } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  persistUploadedFiles,
  uploadProductImages,
} from '../middleware/upload.js';
import { buildCopilotFactsBundle } from '../services/copilotQueries.js';
import {
  analyzeSareePhotos,
  generateWhatsappVipPromo,
  isGeminiConfigured,
  runBusinessCopilot,
} from '../services/geminiService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const adminAiRouter = Router();

// Strictly enforce server-side ADMIN role on every AI endpoint
adminAiRouter.use(requireAdmin);

const copilotQuestionSchema = z.object({
  question: z.string().trim().min(3, 'Please enter a question for the AI Copilot.').max(600),
});

const whatsappPromoSchema = z.object({
  productId: z.string().min(1),
  occasionNote: z.string().trim().max(200).optional(),
});

const proposalPayloadSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('UPDATE_PRODUCT_BADGE'),
    productId: z.string().min(1),
    badge: z.string().trim().min(2).max(36),
  }),
  z.object({
    type: z.literal('UPDATE_PRODUCT_DESCRIPTION'),
    productId: z.string().min(1),
    description: z.string().trim().min(10).max(2000),
    descriptionTe: z.string().trim().max(2000).optional(),
  }),
  z.object({
    type: z.literal('CREATE_PROMO_CODE'),
    promoCode: z
      .string()
      .trim()
      .min(4)
      .max(16)
      .regex(/^[A-Za-z0-9]+$/),
    discountPercent: z.coerce.number().int().min(5).max(40),
    minOrderInr: z.coerce.number().int().min(1000).max(500000),
  }),
]);

const createProposalSchema = z.object({
  title: z.string().trim().min(3).max(160),
  summary: z.string().trim().min(5).max(1000),
  payload: proposalPayloadSchema,
});

// 1. Admin AI Configuration Status
adminAiRouter.get('/status', (_req, res) => {
  res.json({
    aiConfigured: isGeminiConfigured(),
    model: env.GEMINI_MODEL,
  });
});

// 2. Direct Verified Facts Snapshot (always works even without GEMINI_API_KEY)
adminAiRouter.get(
  '/metrics',
  asyncHandler(async (_req, res) => {
    const metrics = await buildCopilotFactsBundle();
    res.json({ metrics });
  }),
);

// 3. Photo-to-Catalog AI (1-3 womenswear garment photos -> structured bilingual catalog draft)
adminAiRouter.post(
  ['/analyze-saree', '/analyze-garment'],
  uploadProductImages.array('images', 3),
  asyncHandler(async (req, res) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (files.length === 0) {
      throw new AppError(400, 'Please upload 1 to 3 garment photos to analyze.');
    }

    const hint = typeof req.body?.hint === 'string' ? req.body.hint.trim().slice(0, 300) : undefined;

    try {
      const encodedImages = await Promise.all(
        files.map(async (file) => ({
          base64: (await fs.readFile(file.path)).toString('base64'),
          mimeType: file.mimetype || 'image/jpeg',
        })),
      );

      const draft = await analyzeSareePhotos(encodedImages, hint);
      const uploadedUrls = await persistUploadedFiles(files);
      res.json({ draft, uploadedUrls });
    } catch (err) {
      // Remove freshly uploaded files if AI analysis failed so uploads/ doesn't accumulate orphaned photos
      await Promise.all(files.map((f) => fs.unlink(f.path).catch(() => undefined)));
      throw err;
    }
  }),
);

// 4. Admin AI Business Copilot ("Exact Facts First, Suggestion Second" + Pending Proposals)
adminAiRouter.post(
  '/copilot',
  asyncHandler(async (req, res) => {
    const { question } = copilotQuestionSchema.parse(req.body);
    const factsBundle = await buildCopilotFactsBundle();
    const aiResult = await runBusinessCopilot(question, factsBundle);

    const createdProposals = [];
    for (const candidate of (aiResult.proposals ?? []).slice(0, 2)) {
      let validatedPayload: z.infer<typeof proposalPayloadSchema> | null = null;

      if (candidate.type === 'UPDATE_PRODUCT_BADGE' && candidate.productId && candidate.badge) {
        const exists = await prisma.product.findUnique({
          where: { id: candidate.productId },
          select: { id: true },
        });
        if (exists) {
          const check = proposalPayloadSchema.safeParse({
            type: 'UPDATE_PRODUCT_BADGE',
            productId: candidate.productId,
            badge: candidate.badge.toUpperCase().slice(0, 36),
          });
          if (check.success) validatedPayload = check.data;
        }
      } else if (
        candidate.type === 'UPDATE_PRODUCT_DESCRIPTION' &&
        candidate.productId &&
        candidate.description
      ) {
        const exists = await prisma.product.findUnique({
          where: { id: candidate.productId },
          select: { id: true },
        });
        if (exists) {
          const check = proposalPayloadSchema.safeParse({
            type: 'UPDATE_PRODUCT_DESCRIPTION',
            productId: candidate.productId,
            description: candidate.description,
          });
          if (check.success) validatedPayload = check.data;
        }
      } else if (candidate.type === 'CREATE_PROMO_CODE' && candidate.promoCode) {
        const check = proposalPayloadSchema.safeParse({
          type: 'CREATE_PROMO_CODE',
          promoCode: candidate.promoCode.toUpperCase().replace(/[^A-Z0-9]/g, ''),
          discountPercent: candidate.discountPercent ?? 10,
          minOrderInr: candidate.minOrderInr ?? 15000,
        });
        if (check.success) validatedPayload = check.data;
      }

      if (validatedPayload) {
        const saved = await prisma.aiProposal.create({
          data: {
            type: validatedPayload.type,
            title: candidate.title.slice(0, 160),
            summary: candidate.summary.slice(0, 1000),
            payloadJson: validatedPayload as Prisma.InputJsonValue,
            status: 'PENDING',
            createdByAdminId: req.user!.id,
          },
        });
        createdProposals.push(saved);
      }
    }

    res.json({
      facts: aiResult.facts,
      suggestion: aiResult.suggestion,
      createdProposals,
      metricsSnapshot: factsBundle,
    });
  }),
);

// 5. Human-in-the-Loop Proposal Management
adminAiRouter.get(
  '/proposals',
  asyncHandler(async (_req, res) => {
    const proposals = await prisma.aiProposal.findMany({
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      take: 40,
    });
    res.json({ proposals });
  }),
);

adminAiRouter.post(
  '/proposals',
  asyncHandler(async (req, res) => {
    const input = createProposalSchema.parse(req.body);
    if (
      input.payload.type === 'UPDATE_PRODUCT_BADGE' ||
      input.payload.type === 'UPDATE_PRODUCT_DESCRIPTION'
    ) {
      const exists = await prisma.product.findUnique({
        where: { id: input.payload.productId },
        select: { id: true },
      });
      if (!exists) {
        throw new AppError(404, 'Target saree does not exist.');
      }
    }

    const proposal = await prisma.aiProposal.create({
      data: {
        type: input.payload.type,
        title: input.title,
        summary: input.summary,
        payloadJson: input.payload as Prisma.InputJsonValue,
        status: 'PENDING',
        createdByAdminId: req.user!.id,
      },
    });
    res.status(201).json({ proposal });
  }),
);

adminAiRouter.post(
  '/proposals/:id/approve',
  asyncHandler(async (req, res) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);

    const existing = await prisma.aiProposal.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'AI proposal not found.');
    }
    if (existing.status !== 'PENDING') {
      throw new AppError(
        409,
        `Proposal has already been ${existing.status.toLowerCase()}.`,
      );
    }

    const payload = proposalPayloadSchema.parse(existing.payloadJson);

    const updated = await prisma.$transaction(async (tx) => {
      if (payload.type === 'UPDATE_PRODUCT_BADGE') {
        await tx.product.update({
          where: { id: payload.productId },
          data: { badge: payload.badge.toUpperCase() },
        });
      } else if (payload.type === 'UPDATE_PRODUCT_DESCRIPTION') {
        await tx.product.update({
          where: { id: payload.productId },
          data: {
            description: payload.description,
            ...(payload.descriptionTe ? { descriptionTe: payload.descriptionTe } : {}),
          },
        });
      } else if (payload.type === 'CREATE_PROMO_CODE') {
        const code = payload.promoCode.toUpperCase();
        await tx.promoCode.upsert({
          where: { code },
          update: {
            discountPercent: payload.discountPercent,
            minOrderInr: payload.minOrderInr,
            isActive: true,
          },
          create: {
            code,
            discountPercent: payload.discountPercent,
            minOrderInr: payload.minOrderInr,
            isActive: true,
          },
        });
      }

      return tx.aiProposal.update({
        where: { id },
        data: {
          status: 'APPROVED',
          resolvedByAdminId: req.user!.id,
          resolvedAt: new Date(),
        },
      });
    });

    res.json({ proposal: updated });
  }),
);

adminAiRouter.post(
  '/proposals/:id/dismiss',
  asyncHandler(async (req, res) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);

    const existing = await prisma.aiProposal.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'AI proposal not found.');
    }
    if (existing.status !== 'PENDING') {
      throw new AppError(
        409,
        `Proposal has already been ${existing.status.toLowerCase()}.`,
      );
    }

    const updated = await prisma.aiProposal.update({
      where: { id },
      data: {
        status: 'DISMISSED',
        resolvedByAdminId: req.user!.id,
        resolvedAt: new Date(),
      },
    });

    res.json({ proposal: updated });
  }),
);

// 6. One-Click WhatsApp VIP Promo Generator (English + Telugu)
adminAiRouter.post(
  '/whatsapp-promo',
  asyncHandler(async (req, res) => {
    const { productId, occasionNote } = whatsappPromoSchema.parse(req.body);
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        title: true,
        priceInr: true,
        fabric: true,
        weave: true,
        colorName: true,
      },
    });

    if (!product) {
      throw new AppError(404, 'Selected saree was not found.');
    }

    const views3d = await prisma.interactionEvent.count({
      where: { productId, eventType: 'viewer_3d_engagement' },
    });

    const promo = await generateWhatsappVipPromo({
      sareeTitle: product.title,
      priceInr: product.priceInr,
      fabric: product.fabric,
      weave: product.weave,
      colorName: product.colorName,
      views3d,
      occasionNote,
    });

    res.json({ promo, product: { ...product, views3d } });
  }),
);
