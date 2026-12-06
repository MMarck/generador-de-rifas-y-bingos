import { Pool } from 'pg';
import type {
  AuthUser,
  BingoConfig,
  ProjectType,
  RaffleConfig,
  SavedTemplate,
  SheetSettings,
} from '../types/index.ts';

export interface DbUserRecord {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

export interface CreateTemplateInput {
  userId: number;
  name: string;
  description?: string;
  category: ProjectType;
  raffleConfig?: RaffleConfig;
  bingoConfig?: BingoConfig;
  sheetSettings: SheetSettings;
}

export interface UpdateTemplateInput {
  id: number;
  userId: number;
  name: string;
  description?: string;
  category: ProjectType;
  raffleConfig?: RaffleConfig;
  bingoConfig?: BingoConfig;
  sheetSettings: SheetSettings;
}

interface TemplatePayload {
  raffleConfig?: RaffleConfig;
  bingoConfig?: BingoConfig;
  sheetSettings: SheetSettings;
}

let pool: Pool | null = null;
let schemaInitialized = false;
let useMemoryFallback = false;

// In-memory store used transparently when no local PostgreSQL instance is running
let memoryUserSeq = 1;
let memoryTemplateSeq = 1;
const memoryUsersById = new Map<number, DbUserRecord>();
const memoryUsersByEmail = new Map<string, DbUserRecord>();
const memoryTemplates = new Map<number, SavedTemplate & { userId: number }>();

function getPool(): Pool {
  if (!pool) {
    const portNum = Number(process.env.PGPORT || '5432');
    pool = new Pool({
      host: process.env.PGHOST || 'localhost',
      port: Number.isFinite(portNum) ? portNum : 5432,
      database: process.env.PGDATABASE || 'rifaprint_db',
      user: process.env.PGUSER || 'postgres',
      password: process.env.PGPASSWORD || undefined,
      connectionTimeoutMillis: 1500,
      idleTimeoutMillis: 30000,
      max: 10,
    });
  }
  return pool;
}

function isPgUnavailableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as { code?: unknown; message?: unknown; errors?: unknown[] };
  const code = typeof record.code === 'string' ? record.code : '';
  if (
    code === 'ECONNREFUSED' ||
    code === 'ENOTFOUND' ||
    code === 'ETIMEDOUT' ||
    code === 'ECONNRESET' ||
    code === 'EHOSTUNREACH' ||
    code === '28P01' ||
    code === '28000' ||
    code === '3D000'
  ) {
    return true;
  }
  if (Array.isArray(record.errors)) {
    return record.errors.some((inner) => isPgUnavailableError(inner));
  }
  const msg = typeof record.message === 'string' ? record.message : '';
  return (
    msg.includes('ECONNREFUSED') ||
    msg.includes('password authentication failed') ||
    msg.includes('does not exist') ||
    msg.includes('Connection terminated')
  );
}

async function ensureSchema(dbPool: Pool): Promise<void> {
  if (schemaInitialized) return;
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await dbPool.query(`
    CREATE TABLE IF NOT EXISTS saved_templates (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL CHECK (category IN ('raffle', 'bingo')),
      payload JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await dbPool.query(`
    CREATE INDEX IF NOT EXISTS idx_saved_templates_user_id
    ON saved_templates(user_id, updated_at DESC);
  `);
  schemaInitialized = true;
}

async function withDb<T>(
  pgFn: (dbPool: Pool) => Promise<T>,
  memoryFn: () => T
): Promise<T> {
  if (useMemoryFallback) {
    return memoryFn();
  }
  try {
    const dbPool = getPool();
    await ensureSchema(dbPool);
    return await pgFn(dbPool);
  } catch (err) {
    if (isPgUnavailableError(err)) {
      useMemoryFallback = true;
      return memoryFn();
    }
    throw err;
  }
}

function mapTemplateRow(row: {
  id: number;
  name: string;
  description: string | null;
  category: string;
  payload: TemplatePayload;
  created_at: Date | string;
  updated_at: Date | string;
}): SavedTemplate {
  const payload = row.payload || ({} as TemplatePayload);
  return {
    id: String(row.id),
    name: row.name,
    description: row.description ?? '',
    category: row.category === 'bingo' ? 'bingo' : 'raffle',
    raffleConfig: payload.raffleConfig,
    bingoConfig: payload.bingoConfig,
    sheetSettings: payload.sheetSettings,
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    updatedAt:
      row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
  };
}

export function toPublicUser(user: DbUserRecord): AuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
  };
}

export async function findUserByEmail(email: string): Promise<DbUserRecord | null> {
  const normalized = email.trim().toLowerCase();
  return withDb(
    async (dbPool) => {
      const res = await dbPool.query(
        `SELECT id, name, email, password_hash, created_at FROM users WHERE email = $1 LIMIT 1`,
        [normalized]
      );
      if (res.rows.length === 0) return null;
      const row = res.rows[0];
      return {
        id: Number(row.id),
        name: String(row.name),
        email: String(row.email),
        passwordHash: String(row.password_hash),
        createdAt:
          row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
      };
    },
    () => memoryUsersByEmail.get(normalized) ?? null
  );
}

export async function findUserById(id: number): Promise<DbUserRecord | null> {
  return withDb(
    async (dbPool) => {
      const res = await dbPool.query(
        `SELECT id, name, email, password_hash, created_at FROM users WHERE id = $1 LIMIT 1`,
        [id]
      );
      if (res.rows.length === 0) return null;
      const row = res.rows[0];
      return {
        id: Number(row.id),
        name: String(row.name),
        email: String(row.email),
        passwordHash: String(row.password_hash),
        createdAt:
          row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
      };
    },
    () => memoryUsersById.get(id) ?? null
  );
}

export async function createUser(input: {
  name: string;
  email: string;
  passwordHash: string;
}): Promise<DbUserRecord> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const cleanName = input.name.trim();
  return withDb(
    async (dbPool) => {
      const res = await dbPool.query(
        `INSERT INTO users (name, email, password_hash)
         VALUES ($1, $2, $3)
         RETURNING id, name, email, password_hash, created_at`,
        [cleanName, normalizedEmail, input.passwordHash]
      );
      const row = res.rows[0];
      return {
        id: Number(row.id),
        name: String(row.name),
        email: String(row.email),
        passwordHash: String(row.password_hash),
        createdAt:
          row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
      };
    },
    () => {
      if (memoryUsersByEmail.has(normalizedEmail)) {
        const err = new Error('Duplicate email') as Error & { code?: string };
        err.code = '23505';
        throw err;
      }
      const record: DbUserRecord = {
        id: memoryUserSeq++,
        name: cleanName,
        email: normalizedEmail,
        passwordHash: input.passwordHash,
        createdAt: new Date().toISOString(),
      };
      memoryUsersById.set(record.id, record);
      memoryUsersByEmail.set(normalizedEmail, record);
      return record;
    }
  );
}

export async function listTemplatesByUser(userId: number): Promise<SavedTemplate[]> {
  return withDb(
    async (dbPool) => {
      const res = await dbPool.query(
        `SELECT id, name, description, category, payload, created_at, updated_at
         FROM saved_templates
         WHERE user_id = $1
         ORDER BY updated_at DESC, id DESC`,
        [userId]
      );
      return res.rows.map(mapTemplateRow);
    },
    () => {
      return Array.from(memoryTemplates.values())
        .filter((t) => t.userId === userId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map(({ userId: _uid, ...tpl }) => tpl);
    }
  );
}

export async function createTemplate(input: CreateTemplateInput): Promise<SavedTemplate> {
  const payload: TemplatePayload = {
    raffleConfig: input.raffleConfig,
    bingoConfig: input.bingoConfig,
    sheetSettings: input.sheetSettings,
  };
  const cleanName = input.name.trim();
  const cleanDesc = (input.description || '').trim();

  return withDb(
    async (dbPool) => {
      const res = await dbPool.query(
        `INSERT INTO saved_templates (user_id, name, description, category, payload)
         VALUES ($1, $2, $3, $4, $5::jsonb)
         RETURNING id, name, description, category, payload, created_at, updated_at`,
        [input.userId, cleanName, cleanDesc, input.category, JSON.stringify(payload)]
      );
      return mapTemplateRow(res.rows[0]);
    },
    () => {
      const idNum = memoryTemplateSeq++;
      const now = new Date().toISOString();
      const record: SavedTemplate & { userId: number } = {
        id: String(idNum),
        userId: input.userId,
        name: cleanName,
        description: cleanDesc,
        category: input.category,
        raffleConfig: input.raffleConfig,
        bingoConfig: input.bingoConfig,
        sheetSettings: input.sheetSettings,
        createdAt: now,
        updatedAt: now,
      };
      memoryTemplates.set(idNum, record);
      const { userId: _uid, ...publicTpl } = record;
      return publicTpl;
    }
  );
}

export async function updateTemplate(input: UpdateTemplateInput): Promise<SavedTemplate | null> {
  const payload: TemplatePayload = {
    raffleConfig: input.raffleConfig,
    bingoConfig: input.bingoConfig,
    sheetSettings: input.sheetSettings,
  };
  const cleanName = input.name.trim();
  const cleanDesc = (input.description || '').trim();

  return withDb(
    async (dbPool) => {
      const res = await dbPool.query(
        `UPDATE saved_templates
         SET name = $1, description = $2, category = $3, payload = $4::jsonb, updated_at = NOW()
         WHERE id = $5 AND user_id = $6
         RETURNING id, name, description, category, payload, created_at, updated_at`,
        [cleanName, cleanDesc, input.category, JSON.stringify(payload), input.id, input.userId]
      );
      if (res.rows.length === 0) return null;
      return mapTemplateRow(res.rows[0]);
    },
    () => {
      const existing = memoryTemplates.get(input.id);
      if (!existing || existing.userId !== input.userId) return null;
      const updated: SavedTemplate & { userId: number } = {
        ...existing,
        name: cleanName,
        description: cleanDesc,
        category: input.category,
        raffleConfig: input.raffleConfig,
        bingoConfig: input.bingoConfig,
        sheetSettings: input.sheetSettings,
        updatedAt: new Date().toISOString(),
      };
      memoryTemplates.set(input.id, updated);
      const { userId: _uid, ...publicTpl } = updated;
      return publicTpl;
    }
  );
}

export async function deleteTemplate(id: number, userId: number): Promise<boolean> {
  return withDb(
    async (dbPool) => {
      const res = await dbPool.query(
        `DELETE FROM saved_templates WHERE id = $1 AND user_id = $2`,
        [id, userId]
      );
      return (res.rowCount ?? 0) > 0;
    },
    () => {
      const existing = memoryTemplates.get(id);
      if (!existing || existing.userId !== userId) return false;
      return memoryTemplates.delete(id);
    }
  );
}
