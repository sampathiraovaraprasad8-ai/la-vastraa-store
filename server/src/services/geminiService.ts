import { GoogleGenAI, Type } from '@google/genai';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';

export function isGeminiConfigured(): boolean {
  return Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 0);
}

function getGeminiClient(): GoogleGenAI {
  if (!isGeminiConfigured()) {
    throw new AppError(
      503,
      'Gemini AI is not configured yet. Add GEMINI_API_KEY to your server .env (or Render Environment Variables) to enable Admin AI features.',
    );
  }
  return new GoogleGenAI({ apiKey: env.GEMINI_API_KEY.trim() });
}

function getModelFallbackChain(): string[] {
  const candidates = [
    env.GEMINI_MODEL,
    'gemini-3.6-flash',
    'gemini-3.8-flash',
    'gemini-3.5-flash-lite',
  ];
  return Array.from(new Set(candidates.map((m) => m.trim()).filter(Boolean)));
}

function isRetryableGeminiError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return (
    raw.includes('"code":503') ||
    raw.includes('"code":429') ||
    raw.includes('"code":404') ||
    raw.includes('UNAVAILABLE') ||
    raw.includes('high demand') ||
    raw.includes('RESOURCE_EXHAUSTED')
  );
}

function formatGeminiError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as {
      error?: { code?: number; message?: string };
    };
    const msg = parsed?.error?.message;
    const code = parsed?.error?.code;
    if (msg) {
      return new AppError(
        code && code >= 400 && code < 600 ? code : 502,
        `Gemini API (${code ?? 'error'}): ${msg}`,
      );
    }
  } catch {
    // Non-JSON error text
  }
  return new AppError(502, `Gemini AI error: ${raw}`);
}

async function generateStructuredJson<T>(options: {
  contents: Parameters<GoogleGenAI['models']['generateContent']>[0]['contents'];
  responseJsonSchema: Record<string, unknown>;
  systemInstruction?: string;
}): Promise<T> {
  const ai = getGeminiClient();
  const models = getModelFallbackChain();
  let lastError: unknown;

  for (let i = 0; i < models.length; i += 1) {
    const model = models[i];
    try {
      const response = await ai.models.generateContent({
        model,
        contents: options.contents,
        config: {
          ...(options.systemInstruction
            ? { systemInstruction: options.systemInstruction }
            : {}),
          responseMimeType: 'application/json',
          responseJsonSchema: options.responseJsonSchema,
        },
      });

      const text = response.text?.trim();
      if (!text) {
        throw new AppError(502, 'Gemini AI returned an empty response. Please try again.');
      }
      return JSON.parse(text) as T;
    } catch (err) {
      lastError = err;
      if (isRetryableGeminiError(err) && i < models.length - 1) {
        await new Promise((r) => setTimeout(r, 450));
        continue;
      }
      throw formatGeminiError(err);
    }
  }

  throw formatGeminiError(lastError);
}

export type GarmentTypeId =
  | 'saree'
  | 'salwar'
  | 'kurta'
  | 'lehenga'
  | 'fusion'
  | 'addon';

export interface AnalyzedSareeDraft {
  garmentType: GarmentTypeId;
  subCategory: string;
  subtitle: string;
  title: string;
  fabric: string;
  weave: string;
  stylingDetails: string;
  colorName: string;
  colorHex: string;
  careInstructions: string;
  occasionTags: string[];
  description: string;
  descriptionTe: string;
  shaderPreset: 'silk' | 'organza' | 'cotton';
  badge: string;
}

const VALID_GARMENT_TYPES: GarmentTypeId[] = [
  'saree',
  'salwar',
  'kurta',
  'lehenga',
  'fusion',
  'addon',
];

export async function analyzeSareePhotos(
  images: { base64: string; mimeType: string }[],
  hint?: string,
): Promise<AnalyzedSareeDraft> {
  const prompt = [
    'You are the master textile archivist and womenswear merchandiser for LA VASTRAA (Lakshmi Vastraa), an Indian luxury boutique.',
    'Analyze the uploaded garment images and identify the exact outfit type and craft details.',
    hint ? `Admin note: ${hint}` : '',
    'Supported garmentType values (choose exact lowercase key):',
    '- "saree": Sarees & Drapes (Silk, Cotton/Handloom, Party, Pre-draped, Pant-style, Half-sarees)',
    '- "salwar": Salwar Kameez & Suit Sets (Straight-cut, Anarkali, Patiala, Palazzo, Sharara, Gharara, Churidar, Pakistani long suits, Unstitched suit materials)',
    '- "kurta": Kurtas & Kurtis (Straight, A-line, Flared/Frock, Short, Asymmetric/High-low, Kaftan, Front/Side-slit, Co-ord sets)',
    '- "lehenga": Lehengas & Skirts (Bridal lehengas, Festive/Party lehengas, Chaniya Choli, Crop top & skirt sets, Ethnic maxi skirts)',
    '- "fusion": Indo-Western & Fusion Wear (Ethnic evening gowns, Cape sets, Jacket & shrug sets, Dhoti pant sets, Ethnic jumpsuits, Embroidered maxi/midi dresses)',
    '- "addon": Blouses, Bottoms & Add-Ons (Readymade blouses, Unstitched blouse pieces, Palazzos/Shararas/Leggings, Dupattas & stoles, Petticoats/shapewear)',
    'Rules:',
    '- Pick the matching garmentType and a concise subCategory name (e.g. "Anarkali Suit", "Bridal Zardozi Lehenga", "Kanjivaram Silk Saree", "Cape Set", "Readymade Blouse").',
    '- Return a short uppercase subtitle (e.g., "ANARKALI SUIT SET", "HANDWOVEN SILK", "BRIDAL LEHENGA", "CO-ORD KURTA SET").',
    '- Return stylingDetails describing included pieces/fit (e.g., for saree: blouse piece length; for salwar/lehenga: bottom & dupatta details; for kurta/fusion: sleeve, cut & fit details).',
    '- Return a refined English title and a rich 2-3 sentence English catalog description tailored to that exact garment.',
    '- Return descriptionTe written naturally in Telugu script summarizing the garment silhouette, craft, and occasion appeal.',
    '- Pick shaderPreset strictly from: "silk", "organza", or "cotton" based on fabric luster and sheerness.',
    '- Pick a crisp 1-3 word uppercase badge (e.g., "BRIDAL HEIRLOOM", "FESTIVE EDIT", "NEW ARRIVAL").',
    '- Pick an accurate hex color (#RRGGBB) representing the primary outfit body tone.',
  ]
    .filter(Boolean)
    .join('\n');

  const parsed = await generateStructuredJson<AnalyzedSareeDraft>({
    contents: [
      {
        role: 'user',
        parts: [
          { text: prompt },
          ...images.map((img) => ({
            inlineData: {
              mimeType: img.mimeType,
              data: img.base64,
            },
          })),
        ],
      },
    ],
    responseJsonSchema: {
      type: Type.OBJECT,
      properties: {
        garmentType: { type: Type.STRING },
        subCategory: { type: Type.STRING },
        subtitle: { type: Type.STRING },
        title: { type: Type.STRING },
        fabric: { type: Type.STRING },
        weave: { type: Type.STRING },
        stylingDetails: { type: Type.STRING },
        colorName: { type: Type.STRING },
        colorHex: { type: Type.STRING },
        careInstructions: { type: Type.STRING },
        occasionTags: { type: Type.ARRAY, items: { type: Type.STRING } },
        description: { type: Type.STRING },
        descriptionTe: { type: Type.STRING },
        shaderPreset: { type: Type.STRING },
        badge: { type: Type.STRING },
      },
      required: [
        'garmentType',
        'subCategory',
        'subtitle',
        'title',
        'fabric',
        'weave',
        'stylingDetails',
        'colorName',
        'colorHex',
        'careInstructions',
        'occasionTags',
        'description',
        'descriptionTe',
        'shaderPreset',
        'badge',
      ],
    },
  });

  const normalizedType = VALID_GARMENT_TYPES.includes(
    parsed.garmentType as GarmentTypeId,
  )
    ? (parsed.garmentType as GarmentTypeId)
    : 'saree';
  const preset =
    parsed.shaderPreset === 'organza' || parsed.shaderPreset === 'cotton'
      ? parsed.shaderPreset
      : 'silk';
  const safeHex = /^#[0-9A-Fa-f]{6}$/.test(parsed.colorHex ?? '')
    ? parsed.colorHex.toUpperCase()
    : '#4A1420';

  return {
    garmentType: normalizedType,
    subCategory: parsed.subCategory?.trim() || 'Couture Edit',
    subtitle: (parsed.subtitle?.trim() || 'HANDCRAFTED COUTURE').toUpperCase().slice(0, 60),
    title: parsed.title?.trim() || 'Artisan Heritage Ensemble',
    fabric: parsed.fabric?.trim() || '100% Pure Mulberry Silk',
    weave: parsed.weave?.trim() || 'Handcrafted Zari & Embroidery',
    stylingDetails:
      parsed.stylingDetails?.trim() || 'Tailored boutique finish with matching accent detailing',
    colorName: parsed.colorName?.trim() || 'Royal Maroon',
    colorHex: safeHex,
    careInstructions:
      parsed.careInstructions?.trim() || 'Dry clean only. Store wrapped in muslin.',
    occasionTags: Array.isArray(parsed.occasionTags)
      ? parsed.occasionTags
          .slice(0, 6)
          .map((t) => String(t).trim())
          .filter(Boolean)
      : ['Wedding', 'Festive'],
    description:
      parsed.description?.trim() || 'Handcrafted Indian couture garment designed for celebratory occasions.',
    descriptionTe: parsed.descriptionTe?.trim() || '',
    shaderPreset: preset,
    badge: (parsed.badge?.trim() || 'ARTISAN PICK').toUpperCase().slice(0, 32),
  };
}

export interface CopilotProposalCandidate {
  type: 'UPDATE_PRODUCT_BADGE' | 'UPDATE_PRODUCT_DESCRIPTION' | 'CREATE_PROMO_CODE';
  title: string;
  summary: string;
  productId?: string;
  badge?: string;
  description?: string;
  promoCode?: string;
  discountPercent?: number;
  minOrderInr?: number;
}

export interface CopilotAiResponse {
  facts: string[];
  suggestion: string;
  proposals: CopilotProposalCandidate[];
}

export async function runBusinessCopilot(
  question: string,
  factsBundle: Record<string, unknown>,
): Promise<CopilotAiResponse> {
  const systemInstruction = [
    'You are the Executive Analytics Copilot for LA VASTRAA luxury Indian saree store.',
    'STRICT ACCURACY RULE: You are ONLY allowed to cite numbers and product IDs that appear inside the VERIFIED_FACTS JSON.',
    'NEVER invent, estimate, or hallucinate sales figures, search counts, or view counts.',
    'Format output strictly in "Exact Facts First, Suggestion Second":',
    '1) "facts": concise bullet points stating exact database counts & thresholds observed in VERIFIED_FACTS (explicitly state when metrics are below minimum thresholds such as < 20 views or < 3 zero-result searches).',
    '2) "suggestion": clear strategic recommendations strictly grounded in those facts.',
    '3) "proposals": 0 to 2 optional structured action proposals that require Admin [Approve] before running.',
    'Allowed proposal types:',
    '- UPDATE_PRODUCT_BADGE (requires valid productId from VERIFIED_FACTS + badge string)',
    '- UPDATE_PRODUCT_DESCRIPTION (requires valid productId from VERIFIED_FACTS + improved description string)',
    '- CREATE_PROMO_CODE (requires uppercase alphanumeric promoCode 4-16 chars, integer discountPercent 5-30, integer minOrderInr >= 5000)',
  ].join('\n');

  return generateStructuredJson<CopilotAiResponse>({
    systemInstruction,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `VERIFIED_FACTS:\n${JSON.stringify(factsBundle, null, 2)}\n\nADMIN_QUESTION:\n${question}`,
          },
        ],
      },
    ],
    responseJsonSchema: {
      type: Type.OBJECT,
      properties: {
        facts: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        suggestion: { type: Type.STRING },
        proposals: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING },
              title: { type: Type.STRING },
              summary: { type: Type.STRING },
              productId: { type: Type.STRING },
              badge: { type: Type.STRING },
              description: { type: Type.STRING },
              promoCode: { type: Type.STRING },
              discountPercent: { type: Type.INTEGER },
              minOrderInr: { type: Type.INTEGER },
            },
            required: ['type', 'title', 'summary'],
          },
        },
      },
      required: ['facts', 'suggestion', 'proposals'],
    },
  });
}

export interface WhatsappPromoDraft {
  englishMessage: string;
  teluguMessage: string;
  combinedMessage: string;
}

export async function generateWhatsappVipPromo(input: {
  sareeTitle: string;
  priceInr: number;
  fabric: string;
  weave: string;
  colorName: string;
  views3d: number;
  occasionNote?: string;
}): Promise<WhatsappPromoDraft> {
  return generateStructuredJson<WhatsappPromoDraft>({
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `Create a warm, refined VIP WhatsApp broadcast message for LA VASTRAA (Lakshmi Vastraa, Visakhapatnam) featuring this saree:\n${JSON.stringify(
              input,
              null,
              2,
            )}\nReturn short, high-taste luxury messaging without spammy emoji clutter: 1 English message, 1 Telugu script message, and 1 clean combined English + Telugu WhatsApp broadcast.`,
          },
        ],
      },
    ],
    responseJsonSchema: {
      type: Type.OBJECT,
      properties: {
        englishMessage: { type: Type.STRING },
        teluguMessage: { type: Type.STRING },
        combinedMessage: { type: Type.STRING },
      },
      required: ['englishMessage', 'teluguMessage', 'combinedMessage'],
    },
  });
}
