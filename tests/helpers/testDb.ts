/**
 * Creates a fresh SQLite database for a test file by applying the real Prisma migrations,
 * and loads the real config/game.yml.
 */
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { parseGameConfig, setGameConfig, type GameConfig } from '../../src/config/game.js';
import { createPrisma, setDb, type Db } from '../../src/db/prisma.js';

export function setupTestDb(overrides: (cfg: GameConfig) => void = () => {}) {
  const dir = mkdtempSync(join(tmpdir(), 'cardbot-test-'));
  const file = join(dir, 'test.db');
  const raw = new Database(file);
  const migrationsDir = join(process.cwd(), 'prisma', 'migrations');
  for (const m of readdirSync(migrationsDir).filter((d) => /^\d/.test(d)).sort()) {
    raw.exec(readFileSync(join(migrationsDir, m, 'migration.sql'), 'utf8'));
  }
  raw.close();

  const cfg = parseGameConfig(readFileSync(join(process.cwd(), 'config', 'game.yml'), 'utf8'));
  overrides(cfg);
  setGameConfig(cfg);

  const prisma: Db = createPrisma(`file:${file}`);
  setDb(prisma);
  return {
    prisma,
    cfg,
    async cleanup() {
      await prisma.$disconnect();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

export const member = (id: string, name = `user${id}`) => ({ id, username: name, displayName: name });
