import { config } from 'dotenv';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';

export function loadEnv(): void {
  const repoRoot = resolve(__dirname, '../../..');
  const candidates = [
    resolve(repoRoot, '.env.local'),
    resolve(repoRoot, '.env'),
    resolve(repoRoot, 'apps/api/.env.local'),
    resolve(repoRoot, 'apps/api/.env'),
  ];

  for (const path of candidates) {
    if (existsSync(path)) {
      config({ path, override: false });
      console.log(`Loaded env from ${path}`);
      return;
    }
  }
  console.warn('No .env file found. Set AI keys manually.');
}
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';