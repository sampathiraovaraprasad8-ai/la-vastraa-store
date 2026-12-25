import type { PrismaClient } from '@prisma/client';

const SEED_CATEGORIES = [
  {
    name: 'Sarees & Drapes',
    slug: 'sarees-drapes',
    description:
      'Silk, handloom cotton, party, pre-draped, pant-style, and traditional half-sarees.',
    imageUrl: '/images/saree-maroon-kumud.png',
    sortOrder: 1,
  },
  {
    name: 'Salwar Kameez & Suit Sets',
    slug: 'salwar-suit-sets',
    description:
      'Straight-cut, Anarkali, Patiala, Palazzo, Sharara, Gharara, Churidar, Pakistani suits & dress materials.',
    imageUrl: '/images/saree-ivory-sitara.png',
    sortOrder: 2,
  },
  {
    name: 'Kurtas & Kurtis',
    slug: 'kurtas-kurtis',
    description:
      'Straight, A-line, flared frock, short, asymmetric, kaftan, front-slit kurtas & co-ord sets.',
    imageUrl: '/images/saree-rose-gulabi.png',
    sortOrder: 3,
  },
  {
    name: 'Lehengas & Skirts',
    slug: 'lehengas-skirts',
    description:
      'Bridal zardozi lehengas, festive skirts, Chaniya Choli, crop top sets & ethnic maxi skirts.',
    imageUrl: '/images/saree-emerald-madhavi.png',
    sortOrder: 4,
  },
  {
    name: 'Indo-Western & Fusion Wear',
    slug: 'indo-western-fusion',
    description:
      'Ethnic evening gowns, cape sets, jacket & shrug sets, dhoti pant sets, jumpsuits & embroidered dresses.',
    imageUrl: '/images/hero-couture-silhouette.jpg',
    sortOrder: 5,
  },
  {
    name: 'Blouses, Bottoms & Add-Ons',
    slug: 'blouses-bottoms-addons',
    description:
      'Readymade bridal blouses, unstitched blouse pieces, palazzos, shararas, dupattas, stoles & shapewear.',
    imageUrl: '/images/hero-couture-lotus-back.jpg',
    sortOrder: 6,
  },
  {
    name: 'The Heirloom Edit',
    slug: 'heirloom-edit',
    description:
      'Timeless handwoven pure silk weaves crafted to pass from one generation to the next.',
    imageUrl: '/images/saree-ivory-sitara.png',
    sortOrder: 7,
  },
  {
    name: 'Silks of the South',
    slug: 'silks-of-the-south',
    description:
      'Lustrous Kanjivaram and temple-border weaves rich with antique gold zari.',
    imageUrl: '/images/saree-emerald-madhavi.png',
    sortOrder: 8,
  },
  {
    name: 'The Occasion Edit',
    slug: 'occasion-edit',
    description:
      'Luminous couture silhouettes curated for weddings, festive evenings, and milestone celebrations.',
    imageUrl: '/images/saree-rose-gulabi.png',
    sortOrder: 9,
  },
  {
    name: 'Kanjivaram Classics',
    slug: 'kanjivaram-classics',
    description:
      'Traditional pure mulberry silk weaves finished with heritage korvai borders.',
    imageUrl: '/images/saree-maroon-kumud.png',
    sortOrder: 10,
  },
];

const SEED_PRODUCTS = [
  {
    title: 'Kumud Silk Saree',
    slug: 'kumud-silk-saree',
    subtitle: 'HANDWOVEN SILK',
    badge: 'SIGNATURE DRAPE',
    shaderPreset: 'silk',
    occasionTags: ['Wedding', 'Reception', 'Bridal Trousseau'],
    description:
      'A rich maroon silk saree woven with antique-gold floral motifs and paired with an heirloom lotus cutwork blouse back. Created for celebrations and treasured moments.',
    fabric: '100% Pure Mulberry Silk',
    weave: 'Handwoven Antique Zari',
    careInstructions: 'Dry clean only. Store wrapped in unbleached muslin.',
    blouseDetails: 'Includes 0.9m unstitched matching silk blouse piece',
    colorName: 'Royal Maroon',
    colorHex: '#4A1420',
    priceInr: 24800,
    stockCount: 4,
    isPublished: true,
    isFeatured: true,
    isBestseller: true,
    isNewArrival: false,
    categorySlug: 'heirloom-edit',
    images: [
      {
        url: '/images/saree-maroon-kumud.png',
        altText: 'Kumud Silk Saree in Royal Maroon front editorial view',
        sortOrder: 1,
      },
      {
        url: '/images/hero-couture-lotus-back.jpg',
        altText: 'Kumud Silk Saree lotus embroidery blouse back detail',
        sortOrder: 2,
      },
      {
        url: '/images/craft-handloom-story.png',
        altText: 'Handwoven antique gold zari textile detail',
        sortOrder: 3,
      },
    ],
  },
  {
    title: 'Sitara Tissue Silk',
    slug: 'sitara-tissue-silk',
    subtitle: 'HANDWOVEN SILK',
    badge: 'TISSUE ORGANZA',
    shaderPreset: 'organza',
    occasionTags: ['Daytime Puja', 'Engagement', 'Festive'],
    description:
      'Luminous champagne ivory tissue silk illuminated with fine antique gold zari borders for understated daytime elegance.',
    fabric: '100% Tissue Mulberry Silk',
    weave: 'Handwoven Zari Jaal',
    careInstructions: 'Dry clean only. Avoid direct steam on zari.',
    blouseDetails: 'Includes 0.9m unstitched tissue gold blouse piece',
    colorName: 'Champagne Ivory',
    colorHex: '#E9DECD',
    priceInr: 21500,
    stockCount: 8,
    isPublished: true,
    isFeatured: true,
    isBestseller: true,
    isNewArrival: false,
    categorySlug: 'heirloom-edit',
    images: [
      {
        url: '/images/saree-ivory-sitara.png',
        altText: 'Sitara Tissue Silk Saree in Champagne Ivory',
        sortOrder: 1,
      },
      {
        url: '/images/craft-handloom-story.png',
        altText: 'Handloom weave detail',
        sortOrder: 2,
      },
    ],
  },
  {
    title: 'Madhavi Kanjivaram',
    slug: 'madhavi-kanjivaram',
    subtitle: 'HANDWOVEN SILK',
    description:
      'Regal emerald Kanjivaram silk woven by master artisans with traditional temple motifs and a broad gold-dipped pallu.',
    fabric: '100% Kanjivaram Mulberry Silk',
    weave: 'Korvai Temple Zari',
    careInstructions: 'Dry clean only. Refold every 3 months.',
    blouseDetails: 'Includes 0.9m unstitched emerald silk blouse piece',
    colorName: 'Emerald Green',
    colorHex: '#1D4D37',
    priceInr: 32000,
    stockCount: 6,
    isPublished: true,
    isFeatured: true,
    isBestseller: true,
    isNewArrival: false,
    categorySlug: 'silks-of-the-south',
    images: [
      {
        url: '/images/saree-emerald-madhavi.png',
        altText: 'Madhavi Kanjivaram Silk Saree in Emerald Green',
        sortOrder: 1,
      },
      {
        url: '/images/craft-handloom-story.png',
        altText: 'Artisan handloom weaving Kanjivaram silk',
        sortOrder: 2,
      },
    ],
  },
  {
    title: 'Gulabi Silk Saree',
    slug: 'gulabi-silk-saree',
    subtitle: 'HANDWOVEN SILK',
    description:
      'Soft rosewood pink handwoven silk adorned with delicate gold floral buttis and a shimmering heirloom pallu.',
    fabric: '100% Pure Katan Silk',
    weave: 'Handwoven Kadwa Zari',
    careInstructions: 'Dry clean only.',
    blouseDetails: 'Includes 0.9m unstitched rose silk blouse piece',
    colorName: 'Rosewood Pink',
    colorHex: '#B86B77',
    priceInr: 19800,
    stockCount: 10,
    isPublished: true,
    isFeatured: true,
    isBestseller: true,
    isNewArrival: true,
    categorySlug: 'occasion-edit',
    images: [
      {
        url: '/images/saree-rose-gulabi.png',
        altText: 'Gulabi Silk Saree in Rosewood Pink',
        sortOrder: 1,
      },
      {
        url: '/images/craft-handloom-story.png',
        altText: 'Handwoven silk texture detail',
        sortOrder: 2,
      },
    ],
  },
  {
    title: 'Chandrika Silk Saree',
    slug: 'chandrika-silk-saree',
    subtitle: 'HANDWOVEN SILK',
    description:
      'Warm ivory and antique-gold woven silk saree crafted with subtle geometric borders for intimate wedding rituals.',
    fabric: '100% Pure Mulberry Silk',
    weave: 'Handloom Gold Border',
    careInstructions: 'Dry clean only.',
    blouseDetails: 'Includes 0.9m unstitched silk blouse piece',
    colorName: 'Warm Ivory',
    colorHex: '#E6D5B8',
    priceInr: 26500,
    stockCount: 7,
    isPublished: true,
    isFeatured: false,
    isBestseller: false,
    isNewArrival: true,
    categorySlug: 'heirloom-edit',
    images: [
      {
        url: '/images/saree-ivory-sitara.png',
        altText: 'Chandrika Silk Saree in Warm Ivory',
        sortOrder: 1,
      },
    ],
  },
  {
    title: 'Vana Heritage Silk',
    slug: 'vana-heritage-silk',
    subtitle: 'HANDWOVEN SILK',
    description:
      'Deep forest emerald silk paired with richly detailed zari border motifs inspired by classical South Indian temple architecture.',
    fabric: '100% Kanjivaram Silk',
    weave: 'Traditional Handloom Zari',
    careInstructions: 'Dry clean only.',
    blouseDetails: 'Includes 0.9m unstitched silk blouse piece',
    colorName: 'Forest Emerald',
    colorHex: '#1A4331',
    priceInr: 28900,
    stockCount: 5,
    isPublished: true,
    isFeatured: false,
    isBestseller: false,
    isNewArrival: true,
    categorySlug: 'kanjivaram-classics',
    images: [
      {
        url: '/images/saree-emerald-madhavi.png',
        altText: 'Vana Heritage Silk Saree in Forest Emerald',
        sortOrder: 1,
      },
    ],
  },
];

export async function ensureCoreCategories(prisma: PrismaClient): Promise<void> {
  const coreSlugs = new Set([
    'sarees-drapes',
    'salwar-suit-sets',
    'kurtas-kurtis',
    'lehengas-skirts',
    'indo-western-fusion',
    'blouses-bottoms-addons',
  ]);
  for (const cat of SEED_CATEGORIES) {
    if (!coreSlugs.has(cat.slug)) continue;
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { sortOrder: cat.sortOrder },
      create: cat,
    });
  }
}

export async function seedCatalogData(prisma: PrismaClient): Promise<void> {
  const categoryMap = new Map<string, string>();
  for (const cat of SEED_CATEGORIES) {
    const record = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        imageUrl: cat.imageUrl,
        sortOrder: cat.sortOrder,
      },
      create: cat,
    });
    categoryMap.set(cat.slug, record.id);
  }

  for (const prod of SEED_PRODUCTS) {
    const categoryId = categoryMap.get(prod.categorySlug);
    if (!categoryId) continue;

    const existing = await prisma.product.findUnique({
      where: { slug: prod.slug },
    });

    if (existing) {
      await prisma.product.update({
        where: { id: existing.id },
        data: {
          title: prod.title,
          subtitle: prod.subtitle,
          badge: 'badge' in prod ? prod.badge ?? null : null,
          description: prod.description,
          fabric: prod.fabric,
          weave: prod.weave,
          careInstructions: prod.careInstructions,
          blouseDetails: prod.blouseDetails,
          colorName: prod.colorName,
          colorHex: prod.colorHex,
          shaderPreset: 'shaderPreset' in prod ? prod.shaderPreset : 'silk',
          occasionTags: 'occasionTags' in prod ? prod.occasionTags : [],
          priceInr: prod.priceInr,
          stockCount: prod.stockCount,
          isPublished: prod.isPublished,
          isFeatured: prod.isFeatured,
          isBestseller: prod.isBestseller,
          isNewArrival: prod.isNewArrival,
          categoryId,
        },
      });
    } else {
      await prisma.product.create({
        data: {
          title: prod.title,
          slug: prod.slug,
          subtitle: prod.subtitle,
          badge: 'badge' in prod ? prod.badge ?? null : null,
          description: prod.description,
          fabric: prod.fabric,
          weave: prod.weave,
          careInstructions: prod.careInstructions,
          blouseDetails: prod.blouseDetails,
          colorName: prod.colorName,
          colorHex: prod.colorHex,
          shaderPreset: 'shaderPreset' in prod ? prod.shaderPreset : 'silk',
          occasionTags: 'occasionTags' in prod ? prod.occasionTags : [],
          priceInr: prod.priceInr,
          stockCount: prod.stockCount,
          isPublished: prod.isPublished,
          isFeatured: prod.isFeatured,
          isBestseller: prod.isBestseller,
          isNewArrival: prod.isNewArrival,
          categoryId,
          images: {
            create: prod.images,
          },
        },
      });
    }
  }

  await prisma.promoCode.upsert({
    where: { code: 'VASANTHI10' },
    update: { discountPercent: 10, minOrderInr: 15000, isActive: true },
    create: {
      code: 'VASANTHI10',
      discountPercent: 10,
      minOrderInr: 15000,
      isActive: true,
    },
  });
}
