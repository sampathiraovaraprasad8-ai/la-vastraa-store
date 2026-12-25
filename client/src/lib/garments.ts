import type { SizeChartData } from '../types/store';
import type { SareeZone } from './analytics';

export type GarmentType =
  | 'saree'
  | 'salwar'
  | 'kurta'
  | 'lehenga'
  | 'fusion'
  | 'addon';

export interface SwatchZoneMeta {
  code: string;
  label: string;
  placementText: string;
  tipText: string;
}

export interface GarmentTypeDefinition {
  id: GarmentType;
  label: string;
  categorySlug: string;
  singularNoun: string;
  defaultSubtitle: string;
  subCategories: string[];
  detailFieldLabel: string;
  detailDefaultValue: string;
  optionHeading: string;
  storefrontOptions: string[];
  sizeColumns: {
    sizeLabel: string;
    bust: string;
    waist: string;
    hip: string;
    length: string;
  };
  studioTitle: string;
  contrastHeading: string;
  activeSwatchKeys: ('body' | 'border' | 'pallu')[];
  activeZones: SareeZone[];
  zones: Record<SareeZone, { title: string; detail: string; buttonLabel: string }>;
  swatches: {
    body: SwatchZoneMeta;
    border: SwatchZoneMeta;
    pallu: SwatchZoneMeta;
  };
}

export const GARMENT_TYPES: GarmentType[] = [
  'saree',
  'salwar',
  'kurta',
  'lehenga',
  'fusion',
  'addon',
];

export const GARMENT_CONFIG: Record<GarmentType, GarmentTypeDefinition> = {
  saree: {
    id: 'saree',
    label: 'Sarees & Drapes',
    categorySlug: 'sarees-drapes',
    singularNoun: 'Saree',
    defaultSubtitle: 'HANDWOVEN SILK',
    subCategories: [
      'Silk Saree (Kanjivaram / Banarasi / Patola / Tussar)',
      'Cotton & Handloom Saree (Chanderi / Maheshwari / Pochampally / Mangalagiri / Tant)',
      'Designer & Party Saree (Georgette / Chiffon / Organza / Net / Tissue)',
      'Pre-Draped / Ready-to-Wear Saree',
      'Pant-Style Saree / Saree Gown',
      'Half-Saree (Langa Voni / Pavadai Daavani)',
    ],
    detailFieldLabel: 'BLOUSE DETAILS *',
    detailDefaultValue: 'Includes 0.9m unstitched matching silk blouse piece',
    optionHeading: 'BLOUSE OPTION',
    storefrontOptions: [
      'Unstitched Blouse Piece',
      'Custom Tailored Blouse (Complimentary)',
    ],
    sizeColumns: {
      sizeLabel: 'Size / Variant',
      bust: 'Blouse Chest',
      waist: 'Blouse Waist',
      hip: 'Saree Width',
      length: 'Drape / Blouse Len',
    },
    studioTitle: '3D Drape Studio',
    contrastHeading: 'BLOUSE CONTRAST SWATCHES',
    activeSwatchKeys: ['body', 'border', 'pallu'],
    activeZones: ['body', 'border', 'pallu', 'blouse'],
    zones: {
      body: {
        title: 'Body Drape & Pleats',
        detail: 'Continuous handwoven silk pleats with fabric sheen mapping.',
        buttonLabel: 'Body',
      },
      border: {
        title: 'Zari Border',
        detail: 'Metallic antique-gold selvedge running along hem and pallu.',
        buttonLabel: 'Border',
      },
      pallu: {
        title: 'Sculpted Pallu',
        detail: 'Gracefully draped shoulder fall catching ambient light.',
        buttonLabel: 'Pallu',
      },
      blouse: {
        title: 'Tailored Blouse Zone',
        detail: 'Custom-tintable blouse material for instant contrast styling.',
        buttonLabel: 'Blouse',
      },
    },
    swatches: {
      body: {
        code: '01',
        label: 'Body Fabric Swatch',
        placementText: 'Maps to: Pleated Skirt Body',
        tipText: 'Upload a flat close-up square of the main saree cloth weave.',
      },
      border: {
        code: '02',
        label: 'Zari Border Strip',
        placementText: 'Maps to: Skirt Hem, Waistband, Sleeve Cuffs & Pallu Tip',
        tipText: 'Upload a clean horizontal strip of the zari border embroidery.',
      },
      pallu: {
        code: '03',
        label: 'Pallu Motif Swatch',
        placementText: 'Maps to: Diagonal Chest Wrap & Back Shoulder Fall',
        tipText: 'Optional ornate pallu weave. Falls back to Body Swatch if empty.',
      },
    },
  },
  salwar: {
    id: 'salwar',
    label: 'Salwar Kameez & Suit Sets',
    categorySlug: 'salwar-suit-sets',
    singularNoun: 'Suit Set',
    defaultSubtitle: 'ARTISAN SUIT SET',
    subCategories: [
      'Straight-Cut Suit Set',
      'Anarkali Suit (Floor-Length / Calf-Length / Layered)',
      'Patiala Suit',
      'Palazzo Suit Set',
      'Sharara Set (Flared from Waist)',
      'Gharara Set (Fitted Knee, Flared Below)',
      'Churidar Suit',
      'Pakistani-Style Long Suit',
      'Unstitched Dress Material (Fabric Set)',
    ],
    detailFieldLabel: 'BOTTOM & DUPATTA DETAILS *',
    detailDefaultValue: 'Includes tailored bottom & matching woven dupatta',
    optionHeading: 'SIZE / STITCHING OPTION',
    storefrontOptions: [
      'XS (34)',
      'S (36)',
      'M (38)',
      'L (40)',
      'XL (42)',
      'Custom Tailored',
      'Unstitched Fabric Set',
    ],
    sizeColumns: {
      sizeLabel: 'Size',
      bust: 'Kameez Bust',
      waist: 'Waist',
      hip: 'Hip',
      length: 'Kameez Length',
    },
    studioTitle: '3D Suit Studio',
    contrastHeading: 'BOTTOM / SALWAR CONTRAST',
    activeSwatchKeys: ['body', 'border', 'pallu'],
    activeZones: ['body', 'border', 'pallu', 'blouse'],
    zones: {
      body: {
        title: 'Kameez / Kurta Body',
        detail: 'Main embroidered tunic silhouette with natural fabric fall.',
        buttonLabel: 'Kameez',
      },
      border: {
        title: 'Neckline & Hem Trim',
        detail: 'Intricate zari, gota, or lace border along hem and cuffs.',
        buttonLabel: 'Trim',
      },
      pallu: {
        title: 'Draped Dupatta',
        detail: 'Graceful shoulder dupatta panel catching ambient light.',
        buttonLabel: 'Dupatta',
      },
      blouse: {
        title: 'Bottom / Salwar Zone',
        detail: 'Preview palazzo, sharara, churidar, or salwar contrast tones.',
        buttonLabel: 'Bottom',
      },
    },
    swatches: {
      body: {
        code: '01',
        label: 'Kameez / Kurta Swatch',
        placementText: 'Maps to: Tunic / Anarkali Body & Sleeves',
        tipText: 'Upload a flat close-up of the kameez embroidery or fabric weave.',
      },
      border: {
        code: '02',
        label: 'Gota / Hem Border Strip',
        placementText: 'Maps to: Kameez Hem, Neckline & Dupatta Edge',
        tipText: 'Upload a strip of the neckline, sleeve, or hemline border work.',
      },
      pallu: {
        code: '03',
        label: 'Dupatta Fabric Swatch',
        placementText: 'Maps to: Draped Shoulder Dupatta',
        tipText: 'Upload the dupatta print/weave. Falls back to Kameez Swatch if empty.',
      },
    },
  },
  kurta: {
    id: 'kurta',
    label: 'Kurtas & Kurtis',
    categorySlug: 'kurtas-kurtis',
    singularNoun: 'Kurta / Kurti',
    defaultSubtitle: 'CRAFTED KURTI',
    subCategories: [
      'Straight Kurta',
      'A-Line Kurti',
      'Flared / Frock-Style Kurti',
      'Short Kurti (Paired with Jeans / Trousers)',
      'Asymmetric / High-Low Kurti',
      'Kaftan Kurti',
      'Front-Slit & Side-Slit Kurta',
      'Co-Ord Set (Matching Tunic & Bottom)',
    ],
    detailFieldLabel: 'CUT, SLEEVE & FIT DETAILS *',
    detailDefaultValue: 'Side-slit silhouette with 3/4th sleeves and breathable lining',
    optionHeading: 'SELECT SIZE',
    storefrontOptions: ['XS (34)', 'S (36)', 'M (38)', 'L (40)', 'XL (42)', 'XXL (44)'],
    sizeColumns: {
      sizeLabel: 'Size',
      bust: 'Bust / Chest',
      waist: 'Waist',
      hip: 'Hip',
      length: 'Kurta Length',
    },
    studioTitle: '3D Kurti Studio',
    contrastHeading: 'CONTRAST TRIM',
    activeSwatchKeys: ['body', 'border'],
    activeZones: ['body', 'border'],
    zones: {
      body: {
        title: 'Kurta / Tunic Body',
        detail: 'Tailored tunic drape highlighting weave and print motifs.',
        buttonLabel: 'Kurta Top',
      },
      border: {
        title: 'Neckline Yoke & Cuffs',
        detail: 'Front yoke embroidery, neckline piping, and sleeve cuff work.',
        buttonLabel: 'Embroidery',
      },
      pallu: {
        title: 'Accent Panel',
        detail: 'Secondary trim detail.',
        buttonLabel: 'Accent',
      },
      blouse: {
        title: 'Inner Lining Tone',
        detail: 'Subtle inner lining finish.',
        buttonLabel: 'Lining',
      },
    },
    swatches: {
      body: {
        code: '01',
        label: 'Kurta Fabric Swatch',
        placementText: 'Maps to: Kurti Tunic Body & Sleeves',
        tipText: 'Upload a flat close-up of the main kurta textile or print.',
      },
      border: {
        code: '02',
        label: 'Neckline Yoke & Cuff Work',
        placementText: 'Maps to: Embroidered Front Yoke, Sleeve Cuffs & Hem',
        tipText: 'Upload a close-up of the front embroidery, neckline, or cuff trim.',
      },
      pallu: {
        code: '03',
        label: 'Accent Panel',
        placementText: 'Unused on standalone kurti',
        tipText: 'Not required for standalone kurtas & kurtis.',
      },
    },
  },
  lehenga: {
    id: 'lehenga',
    label: 'Lehengas & Skirts',
    categorySlug: 'lehengas-skirts',
    singularNoun: 'Lehenga',
    defaultSubtitle: 'COUTURE LEHENGA',
    subCategories: [
      'Bridal Lehenga (Heavy Zardozi / Velvet / Raw Silk)',
      'Festive / Party Lehenga (Georgette / Net / Organza)',
      'Chaniya Choli (Navratri / Folk Style)',
      'Crop Top & Skirt Set',
      'Ethnic Maxi Skirt',
    ],
    detailFieldLabel: 'CHOLI & DUPATTA DETAILS *',
    detailDefaultValue: 'Includes embroidered choli blouse & matching net dupatta',
    optionHeading: 'SIZE / FIT OPTION',
    storefrontOptions: [
      'Semi-Stitched (Free Size)',
      'S (36)',
      'M (38)',
      'L (40)',
      'XL (42)',
      'Custom Bridal Fit',
    ],
    sizeColumns: {
      sizeLabel: 'Size',
      bust: 'Choli Bust',
      waist: 'Skirt Waist',
      hip: 'Skirt Hip',
      length: 'Skirt Length',
    },
    studioTitle: '3D Lehenga Studio',
    contrastHeading: 'CHOLI CONTRAST SWATCHES',
    activeSwatchKeys: ['body', 'border', 'pallu'],
    activeZones: ['body', 'border', 'pallu', 'blouse'],
    zones: {
      body: {
        title: 'Flared Ghaghra Skirt',
        detail: 'Voluminous panelled lehenga skirt with rich bridal flare.',
        buttonLabel: 'Ghaghra',
      },
      border: {
        title: 'Bridal Hem & Waistband',
        detail: 'Ornate zardozi border running along the circular hem and belt.',
        buttonLabel: 'Border',
      },
      pallu: {
        title: 'Draped Dupatta',
        detail: 'Sheer or embroidered bridal dupatta cascaded across shoulder.',
        buttonLabel: 'Dupatta',
      },
      blouse: {
        title: 'Embroidered Choli',
        detail: 'Preview custom contrast choli shades live on the 3D bodice.',
        buttonLabel: 'Choli',
      },
    },
    swatches: {
      body: {
        code: '01',
        label: 'Ghaghra / Skirt Swatch',
        placementText: 'Maps to: Flared Lehenga Skirt Panels',
        tipText: 'Upload a flat close-up of the lehenga skirt fabric or embroidery.',
      },
      border: {
        code: '02',
        label: 'Hem & Waistband Border',
        placementText: 'Maps to: Wide Lehenga Hem, Waist Belt & Choli Cuffs',
        tipText: 'Upload a close-up strip of the heavy border / latkan embroidery.',
      },
      pallu: {
        code: '03',
        label: 'Dupatta Swatch',
        placementText: 'Maps to: Draped Bridal / Festive Dupatta',
        tipText: 'Upload the dupatta net/silk weave. Falls back to Skirt Swatch if empty.',
      },
    },
  },
  fusion: {
    id: 'fusion',
    label: 'Indo-Western & Fusion Wear',
    categorySlug: 'indo-western-fusion',
    singularNoun: 'Fusion Ensemble',
    defaultSubtitle: 'INDO-WESTERN COUTURE',
    subCategories: [
      'Ethnic Gown (Indo-Western Evening Gown)',
      'Cape Set (Crop Top, Pants/Skirt & Long Cape)',
      'Jacket & Shrug Set',
      'Dhoti Pant Set (with Peplum Top / Short Kurti)',
      'Ethnic Jumpsuit',
      'Tunic Dress / Embroidered Maxi & Midi Dress',
    ],
    detailFieldLabel: 'SILHOUETTE & CAPE DETAILS *',
    detailDefaultValue: 'Tailored fusion silhouette with embroidered belt & fluid drape',
    optionHeading: 'SELECT SIZE',
    storefrontOptions: ['XS (34)', 'S (36)', 'M (38)', 'L (40)', 'XL (42)'],
    sizeColumns: {
      sizeLabel: 'Size',
      bust: 'Bust',
      waist: 'Waist',
      hip: 'Hip',
      length: 'Full Length',
    },
    studioTitle: '3D Fusion Studio',
    contrastHeading: 'BODICE / INNER LAYER TONE',
    activeSwatchKeys: ['body', 'border', 'pallu'],
    activeZones: ['body', 'border', 'pallu', 'blouse'],
    zones: {
      body: {
        title: 'Gown / Lower Silhouette',
        detail: 'Fluid evening silhouette engineered for movement and drape.',
        buttonLabel: 'Gown',
      },
      border: {
        title: 'Waist Belt & Trim',
        detail: 'Structured metallic belt, hem piping, and cuff highlights.',
        buttonLabel: 'Belt / Trim',
      },
      pallu: {
        title: 'Cape / Shrug Overlay',
        detail: 'Flowing back cape or tailored ethnic jacket drape.',
        buttonLabel: 'Cape / Shrug',
      },
      blouse: {
        title: 'Bodice / Crop Top',
        detail: 'Test inner crop top or bodice contrast tones cleanly.',
        buttonLabel: 'Bodice',
      },
    },
    swatches: {
      body: {
        code: '01',
        label: 'Main Gown / Drape Swatch',
        placementText: 'Maps to: Gown Skirt, Dhoti Pant, or Dress Body',
        tipText: 'Upload a flat close-up of the primary gown or lower-garment fabric.',
      },
      border: {
        code: '02',
        label: 'Belt & Trim Embroidery',
        placementText: 'Maps to: Waistband, Neckline & Hem Accents',
        tipText: 'Upload a close-up of belt beadwork or border detailing.',
      },
      pallu: {
        code: '03',
        label: 'Cape / Jacket Swatch',
        placementText: 'Maps to: Flowing Cape or Shrug Overlay',
        tipText: 'Upload the sheer/embroidered cape fabric. Falls back to Body if empty.',
      },
    },
  },
  addon: {
    id: 'addon',
    label: 'Blouses, Bottoms & Add-Ons',
    categorySlug: 'blouses-bottoms-addons',
    singularNoun: 'Add-On / Separate',
    defaultSubtitle: 'BESPOKE SEPARATES',
    subCategories: [
      'Readymade Saree Blouse (Padded / Sleeveless / Boat-Neck / Bridal)',
      'Unstitched Blouse Piece',
      'Bottom (Leggings / Cigarette Pants / Palazzos / Shararas / Salwars)',
      'Dupatta & Stole (Phulkari / Banarasi / Bandhani / Net / Chiffon)',
      'Petticoat / Saree Shapewear',
    ],
    detailFieldLabel: 'FIT, LINING & FINISH DETAILS *',
    detailDefaultValue: 'Pure cotton lining with adjustable hooks & finished zari edges',
    optionHeading: 'SIZE / VARIANT',
    storefrontOptions: [
      'Free Size / Unstitched',
      'S (34)',
      'M (36)',
      'L (38)',
      'XL (40)',
      'XXL (42)',
    ],
    sizeColumns: {
      sizeLabel: 'Size / Variant',
      bust: 'Chest / Waist',
      waist: 'Underbust / Rise',
      hip: 'Hip / Width',
      length: 'Length',
    },
    studioTitle: '3D Separate Studio',
    contrastHeading: 'COLOR / LINING PREVIEW',
    activeSwatchKeys: ['body', 'border'],
    activeZones: ['body', 'border'],
    zones: {
      body: {
        title: 'Primary Fabric',
        detail: 'Main silhouette weave for blouse, bottom, or dupatta.',
        buttonLabel: 'Fabric',
      },
      border: {
        title: 'Selvedge & Cuff Trim',
        detail: 'Hand-finished sleeve cuffs, neckline piping, or dupatta border.',
        buttonLabel: 'Trim',
      },
      pallu: {
        title: 'Accent / Stole Panel',
        detail: 'Secondary panel or back embroidery showcase.',
        buttonLabel: 'Accent',
      },
      blouse: {
        title: 'Tailored Fit Zone',
        detail: 'Preview custom color variations live.',
        buttonLabel: 'Fit Tone',
      },
    },
    swatches: {
      body: {
        code: '01',
        label: 'Primary Textile Swatch',
        placementText: 'Maps to: Main Garment / Separate Body',
        tipText: 'Upload a flat close-up of the blouse, bottom, or dupatta cloth.',
      },
      border: {
        code: '02',
        label: 'Sleeve / Hem Border',
        placementText: 'Maps to: Cuff Trim, Waistband & Edge Piping',
        tipText: 'Upload a strip of the sleeve embroidery or decorative border.',
      },
      pallu: {
        code: '03',
        label: 'Back Motif / Stole Detail',
        placementText: 'Maps to: Back Embroidery / Secondary Drape',
        tipText: 'Optional back design or contrast dupatta/lining swatch.',
      },
    },
  },
};

export function normalizeGarmentType(raw?: string | null): GarmentType {
  if (
    raw === 'saree' ||
    raw === 'salwar' ||
    raw === 'kurta' ||
    raw === 'lehenga' ||
    raw === 'fusion' ||
    raw === 'addon'
  ) {
    return raw;
  }
  return 'saree';
}

export function inferGarmentTypeFromCategorySlug(slug?: string | null): GarmentType {
  switch (slug) {
    case 'salwar-suit-sets':
      return 'salwar';
    case 'kurtas-kurtis':
      return 'kurta';
    case 'lehengas-skirts':
      return 'lehenga';
    case 'indo-western-fusion':
      return 'fusion';
    case 'blouses-bottoms-addons':
      return 'addon';
    default:
      return 'saree';
  }
}

export function inferGarmentTypeFromProduct(product: {
  garmentType?: string | null;
  title?: string;
  category?: { slug?: string | null } | null;
}): GarmentType {
  if (product.garmentType && product.garmentType !== 'saree') {
    return normalizeGarmentType(product.garmentType);
  }
  const fromCategory = inferGarmentTypeFromCategorySlug(product.category?.slug);
  if (fromCategory !== 'saree') return fromCategory;

  const titleLower = (product.title ?? '').toLowerCase();
  if (/\b(kurti|kurta|kaftan|tunic)\b/.test(titleLower)) return 'kurta';
  if (/\b(salwar|kameez|anarkali|sharara|gharara|patiala|churidar|suit)\b/.test(titleLower)) {
    return 'salwar';
  }
  if (/\b(lehenga|chaniya|ghaghra)\b/.test(titleLower)) return 'lehenga';
  if (/\b(gown|cape|jumpsuit|dhoti|fusion)\b/.test(titleLower)) return 'fusion';
  if (/\b(blouse|dupatta|stole|palazzo|petticoat|shapewear)\b/.test(titleLower)) {
    return 'addon';
  }
  return normalizeGarmentType(product.garmentType);
}

export interface DefaultSizeRow {
  size: string;
  bust: string;
  waist: string;
  hip: string;
  length: string;
}

export function getDefaultSizeChartForGarment(garmentType: GarmentType): {
  unit: 'IN' | 'CM';
  rows: DefaultSizeRow[];
  note: string;
} {
  switch (garmentType) {
    case 'saree':
      return {
        unit: 'IN',
        rows: [
          { size: 'Standard Drape', bust: 'Up to 44', waist: 'Free', hip: '45', length: '5.5 m (+0.9 m blouse)' },
          { size: 'S (Blouse 34)', bust: '34', waist: '28', hip: '-', length: '14.5' },
          { size: 'M (Blouse 36)', bust: '36', waist: '30', hip: '-', length: '15' },
          { size: 'L (Blouse 38)', bust: '38', waist: '32', hip: '-', length: '15' },
          { size: 'XL (Blouse 40)', bust: '40', waist: '34', hip: '-', length: '15.5' },
        ],
        note: 'Saree length is 5.5 metres with 45-inch width and unstitched blouse piece (unless tailored).',
      };
    case 'lehenga':
      return {
        unit: 'IN',
        rows: [
          { size: 'Semi-Stitched', bust: 'Up to 42', waist: 'Up to 38', hip: 'Free', length: '42' },
          { size: 'S (36)', bust: '36', waist: '29', hip: '39', length: '42' },
          { size: 'M (38)', bust: '38', waist: '31', hip: '41', length: '42' },
          { size: 'L (40)', bust: '40', waist: '33', hip: '43', length: '42.5' },
          { size: 'XL (42)', bust: '42', waist: '35', hip: '45', length: '42.5' },
        ],
        note: 'Garment measurements in inches. Skirt waist features adjustable drawstring/side zip and 1-inch margin.',
      };
    case 'salwar':
      return {
        unit: 'IN',
        rows: [
          { size: 'XS (34)', bust: '34', waist: '28', hip: '37', length: '44' },
          { size: 'S (36)', bust: '36', waist: '30', hip: '39', length: '44' },
          { size: 'M (38)', bust: '38', waist: '32', hip: '41', length: '45' },
          { size: 'L (40)', bust: '40', waist: '34', hip: '43', length: '45' },
          { size: 'XL (42)', bust: '42', waist: '36', hip: '45', length: '46' },
        ],
        note: 'Kameez length shown; standard bottom length is 39–40 in with elastic/drawstring waist.',
      };
    case 'kurta':
      return {
        unit: 'IN',
        rows: [
          { size: 'XS (34)', bust: '34', waist: '29', hip: '37', length: '42' },
          { size: 'S (36)', bust: '36', waist: '31', hip: '39', length: '42' },
          { size: 'M (38)', bust: '38', waist: '33', hip: '41', length: '43' },
          { size: 'L (40)', bust: '40', waist: '35', hip: '43', length: '43' },
          { size: 'XL (42)', bust: '42', waist: '37', hip: '45', length: '44' },
          { size: 'XXL (44)', bust: '44', waist: '39', hip: '47', length: '44' },
        ],
        note: 'Actual garment measurements in inches. Select one size up for a relaxed fit.',
      };
    case 'fusion':
      return {
        unit: 'IN',
        rows: [
          { size: 'XS (34)', bust: '33', waist: '27', hip: '36', length: '54' },
          { size: 'S (36)', bust: '35', waist: '29', hip: '38', length: '54' },
          { size: 'M (38)', bust: '37', waist: '31', hip: '40', length: '55' },
          { size: 'L (40)', bust: '39', waist: '33', hip: '42', length: '55' },
          { size: 'XL (42)', bust: '41', waist: '35', hip: '44', length: '56' },
        ],
        note: 'Measurements in inches. Custom hem length adjustments available on request.',
      };
    case 'addon':
    default:
      return {
        unit: 'IN',
        rows: [
          { size: 'S (34)', bust: '34', waist: '28', hip: '-', length: '14.5' },
          { size: 'M (36)', bust: '36', waist: '30', hip: '-', length: '15' },
          { size: 'L (38)', bust: '38', waist: '32', hip: '-', length: '15' },
          { size: 'XL (40)', bust: '40', waist: '34', hip: '-', length: '15.5' },
        ],
        note: 'Measurements in inches. Readymade blouses carry a 1.5-inch inner alteration margin.',
      };
  }
}

const CM_PER_INCH = 2.54;

function convertMeasurementCell(
  raw: string,
  fromUnit: 'IN' | 'CM',
  toUnit: 'IN' | 'CM',
): string {
  const trimmed = raw.trim();
  if (!trimmed || fromUnit === toUnit) return raw;
  // Preserve explicit metre-based saree lengths (e.g., "5.5 m (+0.9 m blouse)")
  if (/\b(m|metre|metres|meter|meters)\b/i.test(trimmed)) return raw;

  return raw.replace(/\d+(?:\.\d+)?/g, (match) => {
    const num = Number.parseFloat(match);
    if (!Number.isFinite(num)) return match;
    const converted = toUnit === 'CM' ? num * CM_PER_INCH : num / CM_PER_INCH;
    return String(Number(converted.toFixed(1)));
  });
}

export function convertSizeChartUnit(
  chart: SizeChartData,
  targetUnit: 'IN' | 'CM',
): SizeChartData {
  if (chart.unit === targetUnit) return chart;
  return {
    ...chart,
    unit: targetUnit,
    rows: chart.rows.map((row) => ({
      ...row,
      bust: convertMeasurementCell(row.bust, chart.unit, targetUnit),
      waist: convertMeasurementCell(row.waist, chart.unit, targetUnit),
      hip: convertMeasurementCell(row.hip, chart.unit, targetUnit),
      length: convertMeasurementCell(row.length, chart.unit, targetUnit),
    })),
  };
}
