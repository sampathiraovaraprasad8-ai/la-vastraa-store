import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const UPLOADS_DIR = env.UPLOADS_DIR
  ? path.resolve(env.UPLOADS_DIR)
  : path.resolve(__dirname, '../../uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = MIME_TO_EXT[file.mimetype] ?? '.jpg';
    cb(null, `saree-${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`);
  },
});

export const uploadProductImages = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 5,
  },
  fileFilter: (_req, file, cb) => {
    if (!MIME_TO_EXT[file.mimetype]) {
      cb(
        new AppError(
          400,
          'Only JPEG, PNG, and WebP product images are supported.',
        ),
      );
      return;
    }
    cb(null, true);
  },
});

/**
 * Persist uploaded images to PostgreSQL so they survive Render Free tier
 * container restarts, sleep spin-downs, and redeployments.
 */
export async function persistUploadedFiles(
  files: Express.Multer.File[],
): Promise<string[]> {
  await Promise.all(
    files.map(async (file) => {
      const bytes = await fsp.readFile(file.path);
      const mimeType = file.mimetype || 'image/jpeg';
      await prisma.mediaAsset.upsert({
        where: { filename: file.filename },
        update: { mimeType, data: bytes },
        create: { filename: file.filename, mimeType, data: bytes },
      });
    }),
  );
  return files.map((file) => `/uploads/${file.filename}`);
}
