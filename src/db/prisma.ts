import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

export type Db = InstanceType<typeof PrismaClient>;
/** The client type inside $transaction(async (tx) => ...). */
export type Tx = Parameters<Parameters<Db['$transaction']>[0]>[0];

let client: Db | undefined;

/**
 * Builds a Prisma client for DATABASE_URL. `file:` URLs use SQLite (better-sqlite3),
 * `postgres://` / `postgresql://` URLs use PostgreSQL. Remember the schema `provider`
 * must match (docs/database.md).
 */
export function createPrisma(url: string): Db {
  if (url.startsWith('postgres://') || url.startsWith('postgresql://')) {
    return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  }
  const path = url.replace(/^file:/, '');
  if (path !== ':memory:') mkdirSync(dirname(resolve(path)), { recursive: true });
  return new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: path }) });
}

export function initDb(url: string): Db {
  client = createPrisma(url);
  return client;
}

export function db(): Db {
  if (!client) throw new Error('Database not initialised: call initDb() first');
  return client;
}

/** Tests inject their own client. */
export function setDb(c: Db): void {
  client = c;
}
