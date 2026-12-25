import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from workspace root or server directory if present
const rootEnvPath = path.resolve(__dirname, '../../../.env');
const serverEnvPath = path.resolve(__dirname, '../../.env');

if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
} else if (fs.existsSync(serverEnvPath)) {
  dotenv.config({ path: serverEnvPath });
} else {
  dotenv.config();
}

const renderExternalUrl = process.env.RENDER_EXTERNAL_URL?.trim();

const DEV_DEFAULT_SESSION_SECRET = 'dev-only-session-secret-change-in-prod';

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    CLIENT_URL: z
      .string()
      .min(1)
      .default(renderExternalUrl || 'http://localhost:5173'),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    SESSION_SECRET: z
      .string()
      .min(16, 'SESSION_SECRET must be at least 16 characters')
      .default(DEV_DEFAULT_SESSION_SECRET),
    GOOGLE_CLIENT_ID: z.string().optional().default(''),
    GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
    GOOGLE_CALLBACK_URL: z
      .string()
      .default(
        renderExternalUrl
          ? `${renderExternalUrl.replace(/\/+$/, '')}/api/auth/google/callback`
          : 'http://localhost:5000/api/auth/google/callback',
      ),
    ADMIN_EMAILS: z.string().optional().default(''),
    UPLOADS_DIR: z.string().optional().default(''),
    GEMINI_API_KEY: z.string().optional().default(''),
    GEMINI_MODEL: z.string().trim().min(1).default('gemini-3.5-flash-lite'),
  })
  .superRefine((val, ctx) => {
    if (
      val.NODE_ENV === 'production' &&
      (val.SESSION_SECRET === DEV_DEFAULT_SESSION_SECRET ||
        val.SESSION_SECRET.length < 32)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['SESSION_SECRET'],
        message:
          'Production requires a unique SESSION_SECRET of at least 32 characters.',
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    'Invalid environment configuration:',
    parsed.error.flatten().fieldErrors,
  );
  throw new Error(
    'Missing or invalid environment variables. Copy .env.example to .env and verify DATABASE_URL.',
  );
}

const clientOrigins = parsed.data.CLIENT_URL.split(',')
  .map((u) => u.trim().replace(/\/+$/, ''))
  .filter(Boolean);

export const env = {
  ...parsed.data,
  CLIENT_URL: clientOrigins[0] || 'http://localhost:5173',
  clientOrigins,
  adminEmailList: parsed.data.ADMIN_EMAILS.split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
};
