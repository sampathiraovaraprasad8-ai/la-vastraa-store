import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import connectPgSimple from 'connect-pg-simple';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import session from 'express-session';
import helmet from 'helmet';
import passport from 'passport';
import { prisma } from './config/db.js';
import { env } from './config/env.js';
import { configurePassport } from './config/passport.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { UPLOADS_DIR } from './middleware/upload.js';
import { asyncHandler } from './utils/asyncHandler.js';
import { accountRouter } from './routes/account.js';
import { adminRouter } from './routes/admin.js';
import { adminAiRouter } from './routes/adminAi.js';
import { analyticsRouter } from './routes/analytics.js';
import { authRouter } from './routes/auth.js';
import { cartRouter } from './routes/cart.js';
import { categoriesRouter } from './routes/categories.js';
import { healthRouter } from './routes/health.js';
import { newsletterRouter } from './routes/newsletter.js';
import { ordersRouter } from './routes/orders.js';
import { productsRouter } from './routes/products.js';
import { promosRouter } from './routes/promos.js';
import { wishlistRouter } from './routes/wishlist.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();
  const isProd = env.NODE_ENV === 'production';

  if (isProd) {
    app.set('trust proxy', 1);
  }

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(
    cors({
      origin: env.clientOrigins.length <= 1 ? env.CLIENT_URL : env.clientOrigins,
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  const PgSession = connectPgSimple(session);
  app.use(
    session({
      name: 'vasanthi.sid',
      secret: env.SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      store: new PgSession({
        conString: env.DATABASE_URL,
        tableName: 'session',
        createTableIfMissing: false,
      }),
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: isProd,
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      },
    }),
  );

  configurePassport();
  app.use(passport.initialize());
  app.use(passport.session());

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api', apiLimiter);

  // Serve admin-uploaded images from fast disk cache, falling back to PostgreSQL MediaAsset
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, { maxAge: '365d', immutable: true }),
  );
  app.get(
    '/uploads/:filename',
    asyncHandler(async (req, res) => {
      const filename = String(req.params.filename ?? '');
      if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
        res.status(400).end();
        return;
      }

      const asset = await prisma.mediaAsset.findUnique({
        where: { filename },
        select: { mimeType: true, data: true },
      });
      if (!asset) {
        res.status(404).end();
        return;
      }

      const buf = Buffer.from(asset.data);
      // Warm disk cache cleanly in background for subsequent hits
      fs.promises
        .mkdir(UPLOADS_DIR, { recursive: true })
        .then(() => fs.promises.writeFile(path.join(UPLOADS_DIR, filename), buf))
        .catch(() => undefined);

      res.setHeader('Content-Type', asset.mimeType);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(buf);
    }),
  );

  // Core API routes
  app.use('/api/health', healthRouter);
  app.use('/api/analytics', analyticsRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/account', accountRouter);
  app.use('/api/cart', cartRouter);
  app.use('/api/wishlist', wishlistRouter);
  app.use('/api/orders', ordersRouter);
  app.use('/api/admin/ai', adminAiRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/categories', categoriesRouter);
  app.use('/api/products', productsRouter);
  app.use('/api/promos', promosRouter);
  app.use('/api/newsletter', newsletterRouter);

  // Serve built Vite client in production
  const clientDistDir = [
    path.resolve(__dirname, '../../client/dist'),
    path.resolve(process.cwd(), 'client/dist'),
    path.resolve(process.cwd(), '../client/dist'),
  ].find((candidate) => fs.existsSync(candidate));

  if (isProd && clientDistDir) {
    app.use(
      express.static(clientDistDir, {
        maxAge: '7d',
        setHeaders(res, filePath) {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  app.use('/api/*', notFoundHandler);
  app.use(errorHandler);

  return app;
}
