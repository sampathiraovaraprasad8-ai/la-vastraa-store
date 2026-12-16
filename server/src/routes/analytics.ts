import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const analyticsRouter = Router();

const ANALYTICS_EVENT_TYPES = [
  'product_view',
  'viewer_3d_engagement',
  'viewer_3d_zone_focus',
  'viewer_3d_swatch_click',
  'viewer_3d_lighting_toggle',
  'add_to_cart',
  'checkout_started',
  'checkout_abandoned',
  'whatsapp_click',
] as const;

const ZONES = ['body', 'border', 'pallu', 'blouse'] as const;

const searchEventSchema = z.object({
  eventType: z.literal('search'),
  sessionId: z.string().trim().min(4).max(80),
  query: z.string().trim().max(200),
  resultsCount: z.coerce.number().int().min(0).max(10000),
  filters: z.record(z.string(), z.unknown()).optional(),
});

const interactionEventSchema = z.object({
  eventType: z.enum(ANALYTICS_EVENT_TYPES),
  sessionId: z.string().trim().min(4).max(80),
  productId: z.string().trim().min(1).max(80).optional().nullable(),
  zone: z.enum(ZONES).optional().nullable(),
  durationMs: z.coerce.number().int().min(0).max(3600000).optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

const analyticsPayloadSchema = z.discriminatedUnion('eventType', [
  searchEventSchema,
  interactionEventSchema,
]);

analyticsRouter.post(
  '/event',
  asyncHandler(async (req, res) => {
    const parsed = analyticsPayloadSchema.parse(req.body);

    if (parsed.eventType === 'search') {
      const normalizedQuery = parsed.query.trim();
      if (!normalizedQuery) {
        res.status(202).json({ recorded: false, reason: 'empty_query' });
        return;
      }

      const log = await prisma.searchLog.create({
        data: {
          sessionId: parsed.sessionId,
          query: normalizedQuery,
          resultsCount: parsed.resultsCount,
          filtersJson: parsed.filters
            ? (parsed.filters as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        },
      });

      res.status(201).json({ recorded: true, id: log.id, kind: 'search_log' });
      return;
    }

    let validProductId: string | null = null;
    if (parsed.productId) {
      const exists = await prisma.product.findUnique({
        where: { id: parsed.productId },
        select: { id: true },
      });
      validProductId = exists ? exists.id : null;
    }

    const event = await prisma.interactionEvent.create({
      data: {
        sessionId: parsed.sessionId,
        productId: validProductId,
        eventType: parsed.eventType,
        zone: parsed.zone ?? null,
        durationMs: parsed.durationMs ?? null,
        metadataJson: parsed.metadata
          ? (parsed.metadata as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
    });

    res.status(201).json({
      recorded: true,
      id: event.id,
      kind: 'interaction_event',
    });
  }),
);
