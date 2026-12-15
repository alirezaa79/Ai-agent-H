import type { BotProjectConfig } from '../types/studio';

export function renderWranglerJsonc(config: BotProjectConfig): string {
  const aiBlock = config.phases.phase3Multimodal
    ? `  "ai": {\n    "binding": "AI"\n  },\n`
    : '';

  const imageLimitVar = config.phases.phase3Multimodal
    ? `,\n    "FREE_DAILY_IMAGE_LIMIT": "${config.freeDailyImageLimit}"`
    : '';

  return `{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "${config.workerName}",
  "main": "src/index.ts",
  "compatibility_date": "2025-03-01",
  "observability": {
    "enabled": true
  },
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "${config.d1DatabaseName}",
      "database_id": "REPLACE_WITH_YOUR_D1_DATABASE_ID"
    }
  ],
${aiBlock}  "vars": {
    "BOT_NAME": "${config.botDisplayName}",
    "DEFAULT_MODEL": "${config.defaultModel}",
    "FREE_DAILY_LIMIT": "${config.freeDailyLimit}"${imageLimitVar}
  }
}
`;
}

export function renderWorkerPackageJson(config: BotProjectConfig): string {
  return JSON.stringify(
    {
      name: config.workerName,
      version: '1.0.0',
      private: true,
      type: 'module',
      description: `${config.botDisplayName} - Zero-dependency Cloudflare Workers Telegram AI Agent`,
      scripts: {
        dev: 'wrangler dev',
        deploy: 'wrangler deploy',
        typecheck: 'tsc --noEmit',
        'db:init': `wrangler d1 execute ${config.d1DatabaseName} --remote --file=./schema.sql`,
        'db:local': `wrangler d1 execute ${config.d1DatabaseName} --local --file=./schema.sql`,
      },
      devDependencies: {
        '@cloudflare/workers-types': '^4.20250301.0',
        typescript: '^5.8.2',
        wrangler: '^4.0.0',
      },
    },
    null,
    2
  ) + '\n';
}

export function renderWorkerTsconfig(): string {
  return `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2022"],
    "types": ["@cloudflare/workers-types"],
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "isolatedModules": true
  },
  "include": ["src/**/*.ts"]
}
`;
}

export function renderSchemaSql(config: BotProjectConfig): string {
  const { phases } = config;
  const userExtraCols: string[] = [];
  if (phases.phase3Multimodal) {
    userExtraCols.push(
      '  daily_image_count INTEGER NOT NULL DEFAULT 0,',
      '  last_image_date TEXT NOT NULL DEFAULT \'\','
    );
  }
  if (phases.enablePersonas) {
    userExtraCols.push(`  persona TEXT NOT NULL DEFAULT '${config.defaultPersona}',`);
  }
  if (phases.enableRateLimiter) {
    userExtraCols.push('  last_request_ms INTEGER NOT NULL DEFAULT 0,');
  }
  if (phases.phase5MiniApp) {
    userExtraCols.push('  is_banned INTEGER NOT NULL DEFAULT 0,');
  }

  let sql = `-- Unified Cloudflare D1 Schema for ${config.botDisplayName}
-- Execute with: npx wrangler d1 execute ${config.d1DatabaseName} --remote --file=./schema.sql

CREATE TABLE IF NOT EXISTS users (
  chat_id INTEGER PRIMARY KEY,
  username TEXT,
  first_name TEXT,
  encrypted_api_key TEXT,
  key_mask TEXT,
  selected_model TEXT,
  daily_count INTEGER NOT NULL DEFAULT 0,
  last_usage_date TEXT NOT NULL DEFAULT '',
${userExtraCols.join('\n')}
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_users_last_usage_date ON users(last_usage_date);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id INTEGER NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_messages_chat_id_id ON messages(chat_id, id DESC);
`;

  if (phases.phase2WebApps) {
    sql += `
-- Phase 2: Interactive Web Apps & Mini Games
CREATE TABLE IF NOT EXISTS apps (
  id TEXT PRIMARY KEY,
  chat_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  html TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_apps_chat_id_created ON apps(chat_id, created_at DESC);
`;
  }

  if (phases.phase4MemoryWeb) {
    sql += `
-- Phase 4: Persistent Long-Term Memory
CREATE TABLE IF NOT EXISTS memories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id INTEGER NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_memories_chat_id_id ON memories(chat_id, id DESC);
`;
  }

  if (phases.phase5MiniApp) {
    sql += `
-- Phase 5: Dynamic Admin Settings (override Worker env vars without redeploy)
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;
  }

  return sql;
}

export function renderIncrementalMigrations(config: BotProjectConfig): string {
  return `-- Incremental Phase Migrations (use only if upgrading an existing Phase 1 database)

-- [Phase 2] Add Interactive Web Apps table
CREATE TABLE IF NOT EXISTS apps (
  id TEXT PRIMARY KEY,
  chat_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  html TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_apps_chat_id_created ON apps(chat_id, created_at DESC);

-- [Phase 3] Add Image Quota tracking columns to users
ALTER TABLE users ADD COLUMN daily_image_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN last_image_date TEXT NOT NULL DEFAULT '';

-- [Phase 4] Add Long-Term Memory table
CREATE TABLE IF NOT EXISTS memories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id INTEGER NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_memories_chat_id_id ON memories(chat_id, id DESC);

-- [Phase 5] Add Dynamic Admin Settings table & User Ban flag
ALTER TABLE users ADD COLUMN is_banned INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- [Upgrades] Persona & Rate Limit columns
ALTER TABLE users ADD COLUMN persona TEXT NOT NULL DEFAULT '${config.defaultPersona}';
ALTER TABLE users ADD COLUMN last_request_ms INTEGER NOT NULL DEFAULT 0;
`;
}

export function renderTypesTs(config: BotProjectConfig): string {
  const aiEnv = config.phases.phase3Multimodal
    ? `  AI: {\n    run(model: string, input: Record<string, unknown>): Promise<unknown>;\n  };\n  FREE_DAILY_IMAGE_LIMIT?: string;\n`
    : '';
  const tavilyEnv =
    config.phases.phase4MemoryWeb && config.phases.enableTavilySearch
      ? `  TAVILY_API_KEY?: string;\n`
      : '';

  return `export interface Env {
  DB: D1Database;
${aiEnv}  BOT_TOKEN: string;
  BOT_SECRET: string;
  DEFAULT_OPENROUTER_KEY: string;
  ENCRYPTION_SECRET: string;
  ADMIN_ID: string;
  BOT_NAME?: string;
  DEFAULT_MODEL?: string;
  FREE_DAILY_LIMIT?: string;
${tavilyEnv}}

export type PersonaKey = 'assistant' | 'developer' | 'tutor' | 'creator';

export interface UserRecord {
  chat_id: number;
  username: string | null;
  first_name: string | null;
  encrypted_api_key: string | null;
  key_mask: string | null;
  selected_model: string | null;
  daily_count: number;
  last_usage_date: string;
  daily_image_count?: number;
  last_image_date?: string;
  persona?: PersonaKey;
  last_request_ms?: number;
  is_banned?: number;
  created_at: string;
  updated_at: string;
}

export interface StoredMessage {
  id: number;
  chat_id: number;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface WebAppRecord {
  id: string;
  chat_id: number;
  title: string;
  html: string;
  created_at: string;
}

export interface MemoryRecord {
  id: number;
  chat_id: number;
  content: string;
  created_at: string;
}

export interface TelegramUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
}

export interface TelegramPhotoSize {
  file_id: string;
  width: number;
  height: number;
  file_size?: number;
}

export interface TelegramVoice {
  file_id: string;
  duration: number;
  mime_type?: string;
  file_size?: number;
}

export interface TelegramMessage {
  message_id: number;
  from?: TelegramUser;
  chat: { id: number; type: string };
  text?: string;
  caption?: string;
  photo?: TelegramPhotoSize[];
  voice?: TelegramVoice;
  audio?: TelegramVoice;
}

export interface TelegramCallbackQuery {
  id: string;
  from: TelegramUser;
  message?: TelegramMessage;
  data?: string;
}

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

export interface InlineKeyboardButton {
  text: string;
  callback_data?: string;
  url?: string;
  web_app?: { url: string };
}

export interface OpenRouterTextPart {
  type: 'text';
  text: string;
}

export interface OpenRouterImagePart {
  type: 'image_url';
  image_url: { url: string };
}

export type OpenRouterContent = string | Array<OpenRouterTextPart | OpenRouterImagePart>;

export interface OpenRouterMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: OpenRouterContent | null;
  tool_call_id?: string;
  name?: string;
  tool_calls?: OpenRouterToolCall[];
}

export interface OpenRouterToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

export interface ToolExecutionContext {
  env: Env;
  chatId: number;
  workerOrigin: string;
  isAdmin: boolean;
  isByok: boolean;
  pendingButtons: InlineKeyboardButton[][];
}
`;
}

export function renderCryptoTs(config: BotProjectConfig): string {
  const initDataVerifier = config.phases.phase5MiniApp
    ? `
/**
 * Official Telegram Mini App initData HMAC-SHA256 verification.
 * Returns parsed Telegram user info if valid and within 24 hours, otherwise null.
 */
export async function verifyTelegramInitData(
  initData: string,
  botToken: string
): Promise<{ id: number; username?: string; first_name?: string } | null> {
  if (!initData || !botToken) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;

  const authDate = Number(params.get('auth_date') || '0');
  const nowSec = Math.floor(Date.now() / 1000);
  if (!authDate || Math.abs(nowSec - authDate) > 86400) {
    return null;
  }

  params.delete('hash');
  const dataCheckString = Array.from(params.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => \`\${k}=\${v}\`)
    .join('\\n');

  const encoder = new TextEncoder();
  const webAppKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode('WebAppData'),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const secretKeyBytes = await crypto.subtle.sign('HMAC', webAppKey, encoder.encode(botToken));
  const secretKey = await crypto.subtle.importKey(
    'raw',
    secretKeyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', secretKey, encoder.encode(dataCheckString));
  const computedHex = Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  if (!timingSafeEqual(computedHex, hash.toLowerCase())) {
    return null;
  }

  const rawUser = params.get('user');
  if (!rawUser) return null;
  try {
    const parsed = JSON.parse(rawUser) as { id?: number; username?: string; first_name?: string };
    if (typeof parsed.id !== 'number') return null;
    return { id: parsed.id, username: parsed.username, first_name: parsed.first_name };
  } catch {
    return null;
  }
}
`
    : '';

  return `const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(secret: string): Promise<CryptoKey> {
  const hash = await crypto.subtle.digest('SHA-256', textEncoder.encode(secret));
  return crypto.subtle.importKey('raw', hash, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function encryptApiKey(plainKey: string, secret: string): Promise<string> {
  const key = await deriveAesKey(secret);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    textEncoder.encode(plainKey)
  );
  return \`\${toBase64(iv)}.\${toBase64(new Uint8Array(encrypted))}\`;
}

export async function decryptApiKey(payload: string, secret: string): Promise<string> {
  const [ivB64, cipherB64] = payload.split('.');
  if (!ivB64 || !cipherB64) {
    throw new Error('Malformed encrypted payload');
  }
  const key = await deriveAesKey(secret);
  const plainBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(ivB64) },
    key,
    fromBase64(cipherB64)
  );
  return textDecoder.decode(plainBuffer);
}

export function maskApiKey(key: string): string {
  if (key.length <= 12) return 'sk-or-...****';
  return \`\${key.slice(0, 8)}...\${key.slice(-4)}\`;
}

export function timingSafeEqual(a: string, b: string): boolean {
  const aBytes = textEncoder.encode(a);
  const bBytes = textEncoder.encode(b);
  const len = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < len; i++) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0;
}

export function generateShortId(length = 8): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  let id = '';
  for (let i = 0; i < length; i++) {
    id += alphabet[bytes[i] % alphabet.length];
  }
  return id;
}
${initDataVerifier}`;
}

export function renderDbTs(config: BotProjectConfig): string {
  const { phases } = config;
  return `import type { Env, MemoryRecord, PersonaKey, StoredMessage, UserRecord, WebAppRecord } from './types';

export function getUtcDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function upsertUser(
  db: D1Database,
  chatId: number,
  username?: string,
  firstName?: string
): Promise<UserRecord> {
  await db
    .prepare(
      \`INSERT INTO users (chat_id, username, first_name)
       VALUES (?1, ?2, ?3)
       ON CONFLICT(chat_id) DO UPDATE SET
         username = COALESCE(?2, username),
         first_name = COALESCE(?3, first_name),
         updated_at = datetime('now')\`
    )
    .bind(chatId, username ?? null, firstName ?? null)
    .run();

  const row = await db
    .prepare('SELECT * FROM users WHERE chat_id = ?1')
    .bind(chatId)
    .first<UserRecord>();

  if (!row) {
    throw new Error('Failed to load user record');
  }
  return row;
}

export async function getEffectiveSettings(env: Env): Promise<{
  freeDailyLimit: number;
  freeDailyImageLimit: number;
  defaultModel: string;
}> {
  let freeDailyLimit = Number(env.FREE_DAILY_LIMIT || '${config.freeDailyLimit}');
  let freeDailyImageLimit = Number(env.FREE_DAILY_IMAGE_LIMIT || '${config.freeDailyImageLimit}');
  let defaultModel = env.DEFAULT_MODEL || '${config.defaultModel}';
${
  phases.phase5MiniApp
    ? `
  try {
    const rows = await env.DB.prepare('SELECT key, value FROM settings').all<{ key: string; value: string }>();
    for (const row of rows.results) {
      if (row.key === 'FREE_DAILY_LIMIT' && Number(row.value) > 0) {
        freeDailyLimit = Number(row.value);
      } else if (row.key === 'FREE_DAILY_IMAGE_LIMIT' && Number(row.value) > 0) {
        freeDailyImageLimit = Number(row.value);
      } else if (row.key === 'DEFAULT_MODEL' && row.value.trim()) {
        defaultModel = row.value.trim();
      }
    }
  } catch {
    // Fallback cleanly to wrangler.jsonc vars if settings table has not been migrated yet
  }`
    : ''
}
  return { freeDailyLimit, freeDailyImageLimit, defaultModel };
}

export async function checkAndIncrementDailyQuota(
  db: D1Database,
  user: UserRecord,
  limit: number
): Promise<{ allowed: boolean; used: number; remaining: number }> {
  const today = getUtcDateKey();
  const currentCount = user.last_usage_date === today ? user.daily_count : 0;

  if (currentCount >= limit) {
    return { allowed: false, used: currentCount, remaining: 0 };
  }

  const nextCount = currentCount + 1;
  await db
    .prepare(
      \`UPDATE users
       SET daily_count = ?1, last_usage_date = ?2, updated_at = datetime('now')
       WHERE chat_id = ?3\`
    )
    .bind(nextCount, today, user.chat_id)
    .run();

  return { allowed: true, used: nextCount, remaining: Math.max(0, limit - nextCount) };
}

export async function touchUserActivity(db: D1Database, chatId: number): Promise<void> {
  const today = getUtcDateKey();
  await db
    .prepare(
      \`UPDATE users
       SET last_usage_date = ?1, updated_at = datetime('now')
       WHERE chat_id = ?2\`
    )
    .bind(today, chatId)
    .run();
}

export async function saveUserApiKey(
  db: D1Database,
  chatId: number,
  encryptedKey: string,
  mask: string
): Promise<void> {
  await db
    .prepare(
      \`UPDATE users
       SET encrypted_api_key = ?1, key_mask = ?2, updated_at = datetime('now')
       WHERE chat_id = ?3\`
    )
    .bind(encryptedKey, mask, chatId)
    .run();
}

export async function deleteUserApiKey(db: D1Database, chatId: number): Promise<void> {
  await db
    .prepare(
      \`UPDATE users
       SET encrypted_api_key = NULL, key_mask = NULL, selected_model = NULL, updated_at = datetime('now')
       WHERE chat_id = ?1\`
    )
    .bind(chatId)
    .run();
}

export async function setUserModel(db: D1Database, chatId: number, model: string): Promise<void> {
  await db
    .prepare(
      \`UPDATE users SET selected_model = ?1, updated_at = datetime('now') WHERE chat_id = ?2\`
    )
    .bind(model, chatId)
    .run();
}
${
  phases.enablePersonas
    ? `
export async function setUserPersona(db: D1Database, chatId: number, persona: PersonaKey): Promise<void> {
  await db
    .prepare(\`UPDATE users SET persona = ?1, updated_at = datetime('now') WHERE chat_id = ?2\`)
    .bind(persona, chatId)
    .run();
}
`
    : ''
}${
    phases.enableRateLimiter
      ? `
export async function checkRateLimit(
  db: D1Database,
  user: UserRecord,
  cooldownMs: number
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const now = Date.now();
  const last = user.last_request_ms ?? 0;
  if (now - last < cooldownMs) {
    return { allowed: false, retryAfterSec: Math.ceil((cooldownMs - (now - last)) / 1000) };
  }
  await db
    .prepare('UPDATE users SET last_request_ms = ?1 WHERE chat_id = ?2')
    .bind(now, user.chat_id)
    .run();
  return { allowed: true, retryAfterSec: 0 };
}
`
      : ''
  }
export async function saveMessage(
  db: D1Database,
  chatId: number,
  role: 'user' | 'assistant',
  content: string
): Promise<void> {
  await db
    .prepare('INSERT INTO messages (chat_id, role, content) VALUES (?1, ?2, ?3)')
    .bind(chatId, role, content.slice(0, 12000))
    .run();

  // Keep only the latest ${config.memoryWindow * 2} records in D1 to keep storage tidy
  await db
    .prepare(
      \`DELETE FROM messages
       WHERE chat_id = ?1 AND id NOT IN (
         SELECT id FROM messages WHERE chat_id = ?1 ORDER BY id DESC LIMIT ${config.memoryWindow * 2}
       )\`
    )
    .bind(chatId)
    .run();
}

export async function getRecentMessages(
  db: D1Database,
  chatId: number,
  limit = ${config.memoryWindow}
): Promise<StoredMessage[]> {
  const rows = await db
    .prepare('SELECT * FROM messages WHERE chat_id = ?1 ORDER BY id DESC LIMIT ?2')
    .bind(chatId, limit)
    .all<StoredMessage>();
  return rows.results.reverse();
}

export async function clearMessages(db: D1Database, chatId: number): Promise<void> {
  await db.prepare('DELETE FROM messages WHERE chat_id = ?1').bind(chatId).run();
}

export async function getAdminStats(db: D1Database): Promise<{
  totalUsers: number;
  activeToday: number;
  byokUsers: number;
  totalApps: number;
}> {
  const today = getUtcDateKey();
  const usersRow = await db
    .prepare(
      \`SELECT
         COUNT(*) AS total_users,
         SUM(CASE WHEN last_usage_date = ?1 THEN 1 ELSE 0 END) AS active_today,
         SUM(CASE WHEN encrypted_api_key IS NOT NULL THEN 1 ELSE 0 END) AS byok_users
       FROM users\`
    )
    .bind(today)
    .first<{ total_users: number; active_today: number; byok_users: number }>();

  let totalApps = 0;
${
  phases.phase2WebApps
    ? `  const appsRow = await db.prepare('SELECT COUNT(*) AS count FROM apps').first<{ count: number }>();
  totalApps = appsRow?.count ?? 0;`
    : ''
}
  return {
    totalUsers: usersRow?.total_users ?? 0,
    activeToday: usersRow?.active_today ?? 0,
    byokUsers: usersRow?.byok_users ?? 0,
    totalApps,
  };
}
${
  phases.phase2WebApps
    ? `
export async function saveWebApp(
  db: D1Database,
  id: string,
  chatId: number,
  title: string,
  html: string
): Promise<void> {
  await db
    .prepare('INSERT INTO apps (id, chat_id, title, html) VALUES (?1, ?2, ?3, ?4)')
    .bind(id, chatId, title.slice(0, 120), html)
    .run();
}

export async function getWebAppById(db: D1Database, id: string): Promise<WebAppRecord | null> {
  return db.prepare('SELECT * FROM apps WHERE id = ?1').bind(id).first<WebAppRecord>();
}

export async function listUserApps(db: D1Database, chatId: number, limit = 10): Promise<WebAppRecord[]> {
  const rows = await db
    .prepare('SELECT id, chat_id, title, created_at FROM apps WHERE chat_id = ?1 ORDER BY created_at DESC LIMIT ?2')
    .bind(chatId, limit)
    .all<WebAppRecord>();
  return rows.results;
}

export async function deleteUserApp(db: D1Database, chatId: number, appId: string): Promise<boolean> {
  const res = await db
    .prepare('DELETE FROM apps WHERE id = ?1 AND chat_id = ?2')
    .bind(appId, chatId)
    .run();
  return (res.meta.changes ?? 0) > 0;
}
`
    : ''
}${
    phases.phase3Multimodal
      ? `
export async function checkAndIncrementImageQuota(
  db: D1Database,
  chatId: number,
  limit: number,
  unlimited: boolean
): Promise<{ allowed: boolean; used: number; remaining: number }> {
  if (unlimited) {
    return { allowed: true, used: 0, remaining: 999 };
  }
  const today = getUtcDateKey();
  const row = await db
    .prepare('SELECT daily_image_count, last_image_date FROM users WHERE chat_id = ?1')
    .bind(chatId)
    .first<{ daily_image_count: number; last_image_date: string }>();

  const current = row?.last_image_date === today ? row.daily_image_count : 0;
  if (current >= limit) {
    return { allowed: false, used: current, remaining: 0 };
  }
  const next = current + 1;
  await db
    .prepare('UPDATE users SET daily_image_count = ?1, last_image_date = ?2 WHERE chat_id = ?3')
    .bind(next, today, chatId)
    .run();
  return { allowed: true, used: next, remaining: Math.max(0, limit - next) };
}
`
      : ''
  }${
    phases.phase4MemoryWeb
      ? `
export async function listMemories(
  db: D1Database,
  chatId: number,
  limit = ${config.maxLongTermMemories}
): Promise<MemoryRecord[]> {
  const rows = await db
    .prepare('SELECT * FROM memories WHERE chat_id = ?1 ORDER BY id DESC LIMIT ?2')
    .bind(chatId, limit)
    .all<MemoryRecord>();
  return rows.results;
}

export async function addMemory(db: D1Database, chatId: number, fact: string): Promise<number> {
  const res = await db
    .prepare('INSERT INTO memories (chat_id, content) VALUES (?1, ?2)')
    .bind(chatId, fact.trim().slice(0, 500))
    .run();
  return Number(res.meta.last_row_id ?? 0);
}

export async function deleteMemory(db: D1Database, chatId: number, memoryId: number): Promise<boolean> {
  const res = await db
    .prepare('DELETE FROM memories WHERE id = ?1 AND chat_id = ?2')
    .bind(memoryId, chatId)
    .run();
  return (res.meta.changes ?? 0) > 0;
}

export async function clearAllMemories(db: D1Database, chatId: number): Promise<void> {
  await db.prepare('DELETE FROM memories WHERE chat_id = ?1').bind(chatId).run();
}
`
      : ''
  }${
    phases.phase5MiniApp
      ? `
export async function updateDynamicSetting(db: D1Database, key: string, value: string): Promise<void> {
  await db
    .prepare(
      \`INSERT INTO settings (key, value, updated_at)
       VALUES (?1, ?2, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = ?2, updated_at = datetime('now')\`
    )
    .bind(key, value)
    .run();
}

export async function setUserBanStatus(db: D1Database, targetChatId: number, banned: boolean): Promise<boolean> {
  const res = await db
    .prepare('UPDATE users SET is_banned = ?1, updated_at = datetime(\\'now\\') WHERE chat_id = ?2')
    .bind(banned ? 1 : 0, targetChatId)
    .run();
  return (res.meta.changes ?? 0) > 0;
}
`
      : ''
  }`;
}

export function renderTelegramTs(config: BotProjectConfig): string {
  const multimodalHelpers = config.phases.phase3Multimodal
    ? `
export async function downloadTelegramFile(
  token: string,
  fileId: string,
  maxBytes = 4 * 1024 * 1024
): Promise<{ bytes: Uint8Array; filePath: string }> {
  const infoRes = await fetch(\`https://api.telegram.org/bot\${token}/getFile?file_id=\${encodeURIComponent(fileId)}\`);
  const info = (await infoRes.json()) as {
    ok: boolean;
    result?: { file_path?: string; file_size?: number };
  };
  if (!info.ok || !info.result?.file_path) {
    throw new Error('Could not resolve Telegram file path');
  }
  if (info.result.file_size && info.result.file_size > maxBytes) {
    throw new Error('File exceeds maximum allowed size');
  }
  const fileRes = await fetch(\`https://api.telegram.org/file/bot\${token}/\${info.result.file_path}\`);
  if (!fileRes.ok) {
    throw new Error(\`Failed downloading Telegram file: \${fileRes.status}\`);
  }
  const buffer = await fileRes.arrayBuffer();
  if (buffer.byteLength > maxBytes) {
    throw new Error('Downloaded file exceeds size limit');
  }
  return { bytes: new Uint8Array(buffer), filePath: info.result.file_path };
}

export async function sendPhoto(
  token: string,
  chatId: number,
  imageBytes: Uint8Array,
  caption?: string,
  mimeType = 'image/png'
): Promise<void> {
  const form = new FormData();
  form.append('chat_id', String(chatId));
  if (caption) {
    form.append('caption', caption.slice(0, 1024));
  }
  const blob = new Blob([imageBytes], { type: mimeType });
  form.append('photo', blob, 'generated.png');

  await fetch(\`https://api.telegram.org/bot\${token}/sendPhoto\`, {
    method: 'POST',
    body: form,
  });
}
`
    : '';

  return `import type { InlineKeyboardButton } from './types';

const MAX_TELEGRAM_LEN = 4000;

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function splitMessage(text: string, maxLen = MAX_TELEGRAM_LEN): string[] {
  if (text.length <= maxLen) return [text];
  const chunks: string[] = [];
  let remaining = text;

  while (remaining.length > maxLen) {
    let cut = remaining.lastIndexOf('\\n\\n', maxLen);
    if (cut < maxLen * 0.4) cut = remaining.lastIndexOf('\\n', maxLen);
    if (cut < maxLen * 0.4) cut = remaining.lastIndexOf(' ', maxLen);
    if (cut < maxLen * 0.3) cut = maxLen;
    chunks.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }
  if (remaining.length > 0) chunks.push(remaining);
  return chunks;
}

export async function sendMessage(
  token: string,
  chatId: number,
  text: string,
  options?: {
    parseMode?: 'HTML';
    inlineKeyboard?: InlineKeyboardButton[][];
  }
): Promise<void> {
  const chunks = splitMessage(text);
  const url = \`https://api.telegram.org/bot\${token}/sendMessage\`;

  for (let i = 0; i < chunks.length; i++) {
    const isLast = i === chunks.length - 1;
    const payload: Record<string, unknown> = {
      chat_id: chatId,
      text: chunks[i],
    };

    if (options?.parseMode) {
      payload.parse_mode = options.parseMode;
    }
    if (isLast && options?.inlineKeyboard && options.inlineKeyboard.length > 0) {
      payload.reply_markup = { inline_keyboard: options.inlineKeyboard };
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    // Graceful plain-text fallback if HTML parsing fails on Telegram side
    if (!res.ok && options?.parseMode) {
      delete payload.parse_mode;
      payload.text = chunks[i].replace(/<[^>]+>/g, '');
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    }
  }
}

export async function deleteMessage(token: string, chatId: number, messageId: number): Promise<void> {
  await fetch(\`https://api.telegram.org/bot\${token}/deleteMessage\`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, message_id: messageId }),
  });
}

export async function sendChatAction(
  token: string,
  chatId: number,
  action: 'typing' | 'upload_photo' = 'typing'
): Promise<void> {
  await fetch(\`https://api.telegram.org/bot\${token}/sendChatAction\`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, action }),
  });
}

export async function answerCallbackQuery(
  token: string,
  callbackQueryId: string,
  text?: string,
  showAlert = false
): Promise<void> {
  await fetch(\`https://api.telegram.org/bot\${token}/answerCallbackQuery\`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      callback_query_id: callbackQueryId,
      text,
      show_alert: showAlert,
    }),
  });
}
${multimodalHelpers}`;
}
