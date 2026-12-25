import { createApp } from './app.js';
import { prisma } from './config/db.js';
import { env } from './config/env.js';
import { ensureCoreCategories, seedCatalogData } from './config/seedCatalog.js';

async function bootstrapCatalogIfEmpty() {
  try {
    await ensureCoreCategories(prisma);
    const productCount = await prisma.product.count();
    if (productCount === 0) {
      console.log('Empty catalog detected — seeding initial La Vastraa collection...');
      await seedCatalogData(prisma);
      console.log('Initial La Vastraa catalog seeded.');
    }
  } catch (err) {
    console.error('Initial catalog bootstrap check failed:', err);
  }
}

async function start() {
  await bootstrapCatalogIfEmpty();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(
      `LA VASTRAA API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`,
    );
  });

  async function shutdown(signal: string) {
    console.log(`Received ${signal}, shutting down cleanly...`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  }

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void start();
