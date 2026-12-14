import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const rootEnv = path.resolve(__dirname, '../../.env');
const serverEnv = path.resolve(__dirname, '../.env');

if (fs.existsSync(rootEnv)) {
  dotenv.config({ path: rootEnv });
} else if (fs.existsSync(serverEnv)) {
  dotenv.config({ path: serverEnv });
}

const args = process.argv.slice(2);
const prismaEntry = path.resolve(
  __dirname,
  '../../node_modules/prisma/build/index.js',
);

const result = spawnSync(process.execPath, [prismaEntry, ...args], {
  stdio: 'inherit',
  env: process.env,
});

process.exit(result.status ?? 1);
