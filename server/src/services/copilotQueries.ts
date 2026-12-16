import { prisma } from '../config/db.js';

export async function getZeroResultSearches(minQueries = 3) {
  const rows = await prisma.searchLog.findMany({
    where: { resultsCount: 0 },
    orderBy: { createdAt: 'desc' },
    take: 500,
    select: { query: true, createdAt: true },
  });

  const counts = new Map<string, { query: string; count: number }>();
  for (const row of rows) {
    const normalized = row.query.trim().toLowerCase();
    if (!normalized) continue;
    const prev = counts.get(normalized);
    if (prev) {
      prev.count += 1;
    } else {
      counts.set(normalized, { query: row.query.trim(), count: 1 });
    }
  }

  const allGrouped = Array.from(counts.values()).sort((a, b) => b.count - a.count);
  const qualifying = allGrouped.filter((item) => item.count >= minQueries);

  return {
    minQueryThreshold: minQueries,
    totalZeroResultLogs: rows.length,
    qualifyingSearches: qualifying.slice(0, 10),
    belowThresholdCount: allGrouped.length - qualifying.length,
    topObservedSample: allGrouped.slice(0, 5),
  };
}

export async function getHighInterestLowConversionSarees(minViews = 20) {
  const products = await prisma.product.findMany({
    where: { isPublished: true },
    select: {
      id: true,
      title: true,
      slug: true,
      badge: true,
      priceInr: true,
      stockCount: true,
      shaderPreset: true,
    },
  });

  const [eventGroups, orderGroups] = await Promise.all([
    prisma.interactionEvent.groupBy({
      by: ['productId', 'eventType'],
      where: { productId: { not: null } },
      _count: { _all: true },
    }),
    prisma.orderItem.groupBy({
      by: ['productId'],
      _sum: { quantity: true },
    }),
  ]);

  const metricsMap = new Map<
    string,
    {
      views: number;
      viewer3dEngagements: number;
      addToCart: number;
      whatsappClicks: number;
      unitsOrdered: number;
    }
  >();

  for (const p of products) {
    metricsMap.set(p.id, {
      views: 0,
      viewer3dEngagements: 0,
      addToCart: 0,
      whatsappClicks: 0,
      unitsOrdered: 0,
    });
  }

  for (const g of eventGroups) {
    if (!g.productId) continue;
    const entry = metricsMap.get(g.productId);
    if (!entry) continue;
    const cnt = g._count._all;
    if (g.eventType === 'product_view') entry.views += cnt;
    else if (g.eventType === 'viewer_3d_engagement') entry.viewer3dEngagements += cnt;
    else if (g.eventType === 'add_to_cart') entry.addToCart += cnt;
    else if (g.eventType === 'whatsapp_click') entry.whatsappClicks += cnt;
  }

  for (const o of orderGroups) {
    const entry = metricsMap.get(o.productId);
    if (entry) entry.unitsOrdered = o._sum.quantity ?? 0;
  }

  const enriched = products.map((p) => {
    const m = metricsMap.get(p.id)!;
    const totalInterest = m.views + m.viewer3dEngagements;
    const conversionRatePct =
      totalInterest > 0
        ? Number(((m.unitsOrdered / totalInterest) * 100).toFixed(1))
        : 0;
    return {
      ...p,
      ...m,
      totalInterest,
      conversionRatePct,
    };
  });

  const qualifying = enriched
    .filter((item) => item.totalInterest >= minViews)
    .sort((a, b) => a.conversionRatePct - b.conversionRatePct || b.totalInterest - a.totalInterest);

  const topInterestSample = [...enriched]
    .sort((a, b) => b.totalInterest - a.totalInterest)
    .slice(0, 5);

  return {
    minViewsThreshold: minViews,
    qualifyingSarees: qualifying.slice(0, 8),
    belowThresholdCount: enriched.length - qualifying.length,
    topInterestSample,
  };
}

export async function getReturnReasonsSummary() {
  const [cancelledOrders, rejectedPayments, whatsappEvents] = await Promise.all([
    prisma.order.findMany({
      where: { status: 'CANCELLED' },
      select: { orderNumber: true, paymentNotes: true, createdAt: true },
      take: 25,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.order.findMany({
      where: { paymentStatus: 'REJECTED' },
      select: { orderNumber: true, paymentNotes: true },
      take: 25,
    }),
    prisma.interactionEvent.findMany({
      where: { eventType: 'whatsapp_click' },
      select: { metadataJson: true },
      take: 100,
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const inquiryReasons = new Map<string, number>();
  for (const ev of whatsappEvents) {
    const meta = ev.metadataJson as Record<string, unknown> | null;
    const reason =
      meta && typeof meta.reason === 'string' && meta.reason.trim()
        ? meta.reason.trim()
        : 'General inquiry';
    inquiryReasons.set(reason, (inquiryReasons.get(reason) ?? 0) + 1);
  }

  return {
    cancelledOrdersCount: cancelledOrders.length,
    rejectedPaymentsCount: rejectedPayments.length,
    sampleNotes: [...cancelledOrders, ...rejectedPayments]
      .map((o) => o.paymentNotes)
      .filter((n): n is string => Boolean(n && n.trim()))
      .slice(0, 10),
    whatsappInquiryBreakdown: Array.from(inquiryReasons.entries())
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count),
  };
}

export async function getSlowMovingStock() {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [products, recentOrderItems] = await Promise.all([
    prisma.product.findMany({
      where: { isPublished: true, stockCount: { gte: 3 } },
      select: {
        id: true,
        title: true,
        slug: true,
        badge: true,
        priceInr: true,
        stockCount: true,
        category: { select: { name: true } },
      },
      orderBy: { stockCount: 'desc' },
    }),
    prisma.orderItem.findMany({
      where: {
        order: {
          createdAt: { gte: thirtyDaysAgo },
          status: { not: 'CANCELLED' },
        },
      },
      select: { productId: true, quantity: true },
    }),
  ]);

  const sold30d = new Map<string, number>();
  for (const row of recentOrderItems) {
    sold30d.set(row.productId, (sold30d.get(row.productId) ?? 0) + row.quantity);
  }

  const slowMoving = products
    .map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      badge: p.badge,
      categoryName: p.category.name,
      priceInr: p.priceInr,
      stockCount: p.stockCount,
      unitsSoldLast30Days: sold30d.get(p.id) ?? 0,
    }))
    .filter((p) => p.unitsSoldLast30Days <= 1)
    .slice(0, 8);

  return {
    criteria: 'Published sarees with stockCount >= 3 and <= 1 unit sold in last 30 days',
    slowMovingCount: slowMoving.length,
    items: slowMoving,
  };
}

export async function getStoreMetricsSummary() {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [
    publishedProducts,
    totalOrders,
    awaitingVerificationOrders,
    revenueAgg,
    totalSearches,
    zeroResultSearches,
    totalProductViews,
    total3DEngagements,
    checkoutStartedCount,
    checkoutAbandonedCount,
    activePromos,
  ] = await Promise.all([
    prisma.product.count({ where: { isPublished: true } }),
    prisma.order.count(),
    prisma.order.count({ where: { paymentStatus: 'AWAITING_VERIFICATION' } }),
    prisma.order.aggregate({
      where: { createdAt: { gte: thirtyDaysAgo }, status: { not: 'CANCELLED' } },
      _sum: { totalInr: true },
    }),
    prisma.searchLog.count(),
    prisma.searchLog.count({ where: { resultsCount: 0 } }),
    prisma.interactionEvent.count({ where: { eventType: 'product_view' } }),
    prisma.interactionEvent.count({
      where: { eventType: 'viewer_3d_engagement' },
    }),
    prisma.interactionEvent.count({ where: { eventType: 'checkout_started' } }),
    prisma.interactionEvent.count({
      where: { eventType: 'checkout_abandoned' },
    }),
    prisma.promoCode.findMany({
      where: { isActive: true },
      select: { code: true, discountPercent: true, minOrderInr: true },
    }),
  ]);

  return {
    publishedProducts,
    totalOrders,
    awaitingVerificationOrders,
    revenueLast30DaysInr: revenueAgg._sum.totalInr ?? 0,
    totalSearches,
    zeroResultSearches,
    totalProductViews,
    total3DEngagements,
    checkoutStartedCount,
    checkoutAbandonedCount,
    activePromos,
  };
}

export async function buildCopilotFactsBundle() {
  const [
    storeSummary,
    zeroResultSearches,
    highInterestLowConversion,
    returnAndInquirySummary,
    slowMovingStock,
  ] = await Promise.all([
    getStoreMetricsSummary(),
    getZeroResultSearches(3),
    getHighInterestLowConversionSarees(20),
    getReturnReasonsSummary(),
    getSlowMovingStock(),
  ]);

  return {
    generatedAt: new Date().toISOString(),
    storeSummary,
    zeroResultSearches,
    highInterestLowConversion,
    returnAndInquirySummary,
    slowMovingStock,
  };
}
