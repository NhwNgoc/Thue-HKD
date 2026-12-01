import pg from 'pg';
import dotenv from 'dotenv';
import { DEFAULT_TAX_RULES, TaxRuleConfig } from '../config/taxRules.js';

// Load backend/.env here too (not just in server.ts): ESM hoists all
// `import` statements before any other top-level code runs, so by the time
// server.ts's own `dotenv.config()` call executes, this module may already
// have been evaluated. Calling it again here is harmless (dotenv won't
// override already-set variables) and guarantees DATABASE_URL is available
// no matter which file imports database.ts first.
dotenv.config();

const { Pool } = pg;

// ---------------------------------------------------------------------------
// Connection
// ---------------------------------------------------------------------------
// Railway injects DATABASE_URL automatically when a Postgres plugin is
// attached to the service. For local development, set DATABASE_URL in
// backend/.env (e.g. postgres://user:pass@localhost:5432/app_hkd).
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    'DATABASE_URL is not set. Add it to backend/.env (Railway injects it automatically ' +
    'in production when a Postgres plugin is attached to the service).'
  );
}

// Railway (and most managed Postgres providers) require TLS but use
// certificates that Node will not validate against its default CA bundle.
// A local/self-hosted Postgres usually runs without TLS at all.
const isLocal = /localhost|127\.0\.0\.1/.test(connectionString);
export const pool = new Pool({
  connectionString,
  ssl: isLocal ? undefined : { rejectUnauthorized: false }
});

// ---------------------------------------------------------------------------
// Domain types (unchanged from the previous JSON-file implementation, so
// every controller/service importing these keeps working as-is)
// ---------------------------------------------------------------------------
export interface User {
  id: string;
  zalo_user_id: string;
  name: string;
  avatar?: string;
  phone?: string;
  bot_chat_id?: string;
  bot_linked_at?: string;
  created_at: string;
}

export interface Store {
  id: string;
  owner_id: string;
  name: string;
  sector_code: string; // 'RETAIL' | 'FNB'
  tax_code?: string;
  address?: string;
  tax_office?: string;
  established_date?: string;
  activation_date: string;
  created_at: string;
}

export interface Product {
  id: string;
  store_id: string;
  name: string;
  unit: string;
  sale_price: number;
  cost_price: number;
  cost_price_is_manual: boolean;
  cost_price_updated_at?: string;
  category: string;
  emoji: string;
  tax_sector_code: string;
  is_active: boolean;
  sort_order: number;
  skip_cost_update?: boolean;
}

export interface Supplier {
  id: string;
  store_id: string;
  name: string;
  phone?: string;
}

export interface PurchaseItem {
  id: string;
  purchase_id: string;
  product_id?: string;
  name_raw: string;
  qty: number;
  unit_price: number;
  amount: number;
}

export interface PurchaseOrder {
  id: string;
  store_id: string;
  supplier_id?: string;
  supplier_name_raw?: string;
  doc_no?: string;
  doc_date: string;
  total_amount: number;
  source: 'ocr' | 'manual';
  image_path?: string;
  ocr_json?: any;
  ocr_confidence?: number;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
  items?: PurchaseItem[];
}

export interface SalesItem {
  id: string;
  order_id: string;
  product_id?: string;
  name_raw: string;
  qty: number;
  unit_price: number;
  amount: number;
  cost_price: number;
  tax_sector_code: string;
}

export interface SalesOrder {
  id: string;
  store_id: string;
  client_uuid: string;
  order_date: string; // YYYY-MM-DD
  order_time: string; // HH:mm:ss
  total_amount: number;
  cost_amount: number;
  payment_method: 'cash' | 'transfer' | 'wallet';
  source: 'quick' | 'detail' | 'voice';
  voice_transcript?: string;
  note?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
  items?: SalesItem[];
}

export interface TaxSnapshot {
  id: string;
  store_id: string;
  year: number;
  revenue_ytd: number;
  revenue_by_sector_json: any;
  threshold: number;
  status: 'under' | 'near' | 'warn' | 'over' | 'out_of_scope';
  estimated_vat: number;
  estimated_pit: number;
  rule_version: string;
  computed_at: string;
}

export interface TaxDeclaration {
  id: string;
  store_id: string;
  year: number;
  period: 'full_year' | 'h1' | 'h2';
  form_code: string;
  revenue_by_sector_json: any;
  file_path?: string;
  created_at: string;
}

export interface BotPairing {
  id: string;
  user_id: string;
  code: string;
  expires_at: string;
  used_at?: string;
}

export interface NotificationSetting {
  store_id: string;
  type: 'daily_recap' | 'monthly_recap' | 'quarterly_recap' | 'threshold_warn' | 'deadline_remind';
  enabled: boolean;
  send_at_hour: number;
}

export interface NotificationLog {
  id: string;
  store_id: string;
  type: string;
  payload?: any;
  scheduled_at: string;
  sent_at?: string;
  status: 'pending' | 'sent' | 'failed';
  error?: string;
}

export interface AuditLog {
  id: string;
  store_id: string;
  entity: string;
  entity_id: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'RESTORE';
  old_value?: any;
  new_value?: any;
  created_at: string;
}

export interface DatabaseSchema {
  users: User[];
  stores: Store[];
  products: Product[];
  suppliers: Supplier[];
  purchase_orders: PurchaseOrder[];
  purchase_items: PurchaseItem[];
  sales_orders: SalesOrder[];
  sales_items: SalesItem[];
  tax_snapshots: TaxSnapshot[];
  tax_declarations: TaxDeclaration[];
  tax_rule_configs: Record<string, TaxRuleConfig>;
  bot_pairings: BotPairing[];
  notification_settings: NotificationSetting[];
  notification_logs: NotificationLog[];
  audit_logs: AuditLog[];
}

const emptyData = (): DatabaseSchema => ({
  users: [],
  stores: [],
  products: [],
  suppliers: [],
  purchase_orders: [],
  purchase_items: [],
  sales_orders: [],
  sales_items: [],
  tax_snapshots: [],
  tax_declarations: [],
  tax_rule_configs: {
    [DEFAULT_TAX_RULES.version]: DEFAULT_TAX_RULES
  },
  bot_pairings: [],
  notification_settings: [],
  notification_logs: [],
  audit_logs: []
});

// ---------------------------------------------------------------------------
// Schema (migrations) — idempotent, safe to run on every boot
// ---------------------------------------------------------------------------
const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id              TEXT PRIMARY KEY,
  zalo_user_id    TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL,
  avatar          TEXT,
  phone           TEXT,
  bot_chat_id     TEXT,
  bot_linked_at   TEXT,
  created_at      TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS stores (
  id                TEXT PRIMARY KEY,
  owner_id          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name              TEXT NOT NULL,
  sector_code       TEXT NOT NULL,
  tax_code          TEXT,
  address           TEXT,
  tax_office        TEXT,
  established_date  TEXT,
  activation_date   TEXT NOT NULL,
  created_at        TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_stores_owner ON stores(owner_id);

CREATE TABLE IF NOT EXISTS products (
  id                      TEXT PRIMARY KEY,
  store_id                TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name                    TEXT NOT NULL,
  unit                    TEXT NOT NULL,
  sale_price              NUMERIC NOT NULL DEFAULT 0,
  cost_price              NUMERIC NOT NULL DEFAULT 0,
  cost_price_is_manual    BOOLEAN NOT NULL DEFAULT true,
  cost_price_updated_at   TEXT,
  category                TEXT,
  emoji                   TEXT,
  tax_sector_code         TEXT,
  is_active               BOOLEAN NOT NULL DEFAULT true,
  sort_order              INTEGER NOT NULL DEFAULT 0,
  skip_cost_update        BOOLEAN
);
CREATE INDEX IF NOT EXISTS idx_products_store ON products(store_id);

CREATE TABLE IF NOT EXISTS suppliers (
  id        TEXT PRIMARY KEY,
  store_id  TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name      TEXT NOT NULL,
  phone     TEXT
);
CREATE INDEX IF NOT EXISTS idx_suppliers_store ON suppliers(store_id);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id                  TEXT PRIMARY KEY,
  store_id            TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  supplier_id         TEXT,
  supplier_name_raw   TEXT,
  doc_no              TEXT,
  doc_date            TEXT NOT NULL,
  total_amount        NUMERIC NOT NULL DEFAULT 0,
  source              TEXT NOT NULL,
  image_path          TEXT,
  ocr_json            JSONB,
  ocr_confidence      NUMERIC,
  created_at          TEXT NOT NULL,
  updated_at          TEXT NOT NULL,
  deleted_at          TEXT
);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_store ON purchase_orders(store_id);

CREATE TABLE IF NOT EXISTS purchase_items (
  id            TEXT PRIMARY KEY,
  purchase_id   TEXT NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  product_id    TEXT,
  name_raw      TEXT,
  qty           NUMERIC NOT NULL DEFAULT 0,
  unit_price    NUMERIC NOT NULL DEFAULT 0,
  amount        NUMERIC NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_purchase_items_purchase ON purchase_items(purchase_id);

CREATE TABLE IF NOT EXISTS sales_orders (
  id                  TEXT PRIMARY KEY,
  store_id            TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  client_uuid         TEXT NOT NULL,
  order_date          TEXT NOT NULL,
  order_time          TEXT,
  total_amount        NUMERIC NOT NULL DEFAULT 0,
  cost_amount         NUMERIC NOT NULL DEFAULT 0,
  payment_method      TEXT NOT NULL,
  source              TEXT NOT NULL,
  voice_transcript    TEXT,
  note                TEXT,
  created_at          TEXT NOT NULL,
  updated_at          TEXT NOT NULL,
  deleted_at          TEXT,
  UNIQUE (store_id, client_uuid)
);
-- Matches SPEC section 9: "Index: SalesOrder(store_id, order_date) — mọi báo cáo đều query theo đây"
CREATE INDEX IF NOT EXISTS idx_sales_orders_store_date ON sales_orders(store_id, order_date);

CREATE TABLE IF NOT EXISTS sales_items (
  id                TEXT PRIMARY KEY,
  order_id          TEXT NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
  product_id        TEXT,
  name_raw          TEXT,
  qty               NUMERIC NOT NULL DEFAULT 0,
  unit_price        NUMERIC NOT NULL DEFAULT 0,
  amount            NUMERIC NOT NULL DEFAULT 0,
  cost_price        NUMERIC NOT NULL DEFAULT 0,
  tax_sector_code   TEXT
);
CREATE INDEX IF NOT EXISTS idx_sales_items_order ON sales_items(order_id);

CREATE TABLE IF NOT EXISTS tax_snapshots (
  id                        TEXT PRIMARY KEY,
  store_id                  TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  year                      INTEGER NOT NULL,
  revenue_ytd               NUMERIC NOT NULL DEFAULT 0,
  revenue_by_sector_json    JSONB,
  threshold                 NUMERIC NOT NULL DEFAULT 0,
  status                    TEXT NOT NULL,
  estimated_vat             NUMERIC,
  estimated_pit             NUMERIC,
  rule_version              TEXT,
  computed_at               TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tax_snapshots_store ON tax_snapshots(store_id, year);

CREATE TABLE IF NOT EXISTS tax_declarations (
  id                      TEXT PRIMARY KEY,
  store_id                TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  year                    INTEGER NOT NULL,
  period                  TEXT NOT NULL,
  form_code               TEXT,
  revenue_by_sector_json  JSONB,
  file_path               TEXT,
  created_at              TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tax_declarations_store ON tax_declarations(store_id, year);

CREATE TABLE IF NOT EXISTS tax_rule_configs (
  version   TEXT PRIMARY KEY,
  payload   JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS bot_pairings (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code        TEXT NOT NULL,
  expires_at  TEXT NOT NULL,
  used_at     TEXT
);
CREATE INDEX IF NOT EXISTS idx_bot_pairings_code ON bot_pairings(code);

CREATE TABLE IF NOT EXISTS notification_settings (
  store_id      TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  type          TEXT NOT NULL,
  enabled       BOOLEAN NOT NULL DEFAULT true,
  send_at_hour  INTEGER NOT NULL DEFAULT 21,
  PRIMARY KEY (store_id, type)
);

CREATE TABLE IF NOT EXISTS notification_logs (
  id            TEXT PRIMARY KEY,
  store_id      TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  type          TEXT NOT NULL,
  payload       JSONB,
  scheduled_at  TEXT NOT NULL,
  sent_at       TEXT,
  status        TEXT NOT NULL,
  error         TEXT
);
CREATE INDEX IF NOT EXISTS idx_notification_logs_store ON notification_logs(store_id);

CREATE TABLE IF NOT EXISTS audit_logs (
  id          TEXT PRIMARY KEY,
  store_id    TEXT NOT NULL,
  entity      TEXT NOT NULL,
  entity_id   TEXT NOT NULL,
  action      TEXT NOT NULL,
  old_value   JSONB,
  new_value   JSONB,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_store ON audit_logs(store_id);
`;

async function ensureSchema(): Promise<void> {
  await pool.query(SCHEMA_SQL);
}

// ---------------------------------------------------------------------------
// Generic row <-> array sync helpers
//
// Every table below is synced the same way on every db.save():
//   1. UPSERT every row currently held in memory (INSERT ... ON CONFLICT).
//   2. DELETE any row that exists in Postgres but no longer exists in memory
//      (covers the few places, e.g. wipeAccountData, that remove rows
//      outright instead of soft-deleting them).
//
// This mirrors the old JSON-file behaviour of "rewrite the whole file with
// whatever is currently in memory" — just against real tables instead of a
// single blob, so none of the 13 files that read/write `db.data.*` need to
// change.
// ---------------------------------------------------------------------------
const val = (v: unknown) => (v === undefined ? null : v);
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

interface TableSync<T> {
  table: string;
  pk: string[];
  columns: string[];
  toRow: (item: T) => Record<string, any>;
  fromRow: (row: any) => T;
}

async function upsertRows(
  client: pg.PoolClient,
  cfg: Pick<TableSync<any>, 'table' | 'pk' | 'columns'>,
  rows: Record<string, any>[]
): Promise<void> {
  if (rows.length === 0) return;
  const CHUNK = 400;
  const updateSet = cfg.columns
    .filter(c => !cfg.pk.includes(c))
    .map(c => `"${c}" = EXCLUDED."${c}"`)
    .join(', ');

  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK);
    const values: any[] = [];
    const tuples: string[] = [];
    chunk.forEach((row, rowIdx) => {
      const placeholders = cfg.columns.map((_, colIdx) => `$${rowIdx * cfg.columns.length + colIdx + 1}`);
      tuples.push(`(${placeholders.join(', ')})`);
      cfg.columns.forEach(c => values.push(val(row[c])));
    });

    const sql = `
      INSERT INTO "${cfg.table}" (${cfg.columns.map(c => `"${c}"`).join(', ')})
      VALUES ${tuples.join(', ')}
      ON CONFLICT (${cfg.pk.map(c => `"${c}"`).join(', ')})
      ${updateSet ? `DO UPDATE SET ${updateSet}` : 'DO NOTHING'}
    `;
    await client.query(sql, values);
  }
}

async function deleteMissing(
  client: pg.PoolClient,
  table: string,
  pk: string[],
  keepPkTuples: any[][]
): Promise<void> {
  if (keepPkTuples.length === 0) {
    await client.query(`DELETE FROM "${table}"`);
    return;
  }
  if (pk.length === 1) {
    const ids = keepPkTuples.map(t => t[0]);
    await client.query(`DELETE FROM "${table}" WHERE NOT ("${pk[0]}" = ANY($1))`, [ids]);
    return;
  }
  // Composite primary key (only notification_settings today: store_id + type)
  const values: any[] = [];
  const tuples: string[] = [];
  keepPkTuples.forEach((tuple, i) => {
    const placeholders = tuple.map((_, j) => `$${i * tuple.length + j + 1}`);
    tuples.push(`(${placeholders.join(', ')})`);
    values.push(...tuple);
  });
  const cols = pk.map(c => `"${c}"`).join(', ');
  await client.query(`DELETE FROM "${table}" WHERE (${cols}) NOT IN (VALUES ${tuples.join(', ')})`, values);
}

async function syncTable<T>(client: pg.PoolClient, cfg: TableSync<T>, items: T[]): Promise<void> {
  const rows = items.map(cfg.toRow);
  await upsertRows(client, cfg, rows);
  await deleteMissing(
    client,
    cfg.table,
    cfg.pk,
    rows.map(r => cfg.pk.map(c => r[c]))
  );
}

// ---------------------------------------------------------------------------
// Table configs
// ---------------------------------------------------------------------------
const usersSync: TableSync<User> = {
  table: 'users',
  pk: ['id'],
  columns: ['id', 'zalo_user_id', 'name', 'avatar', 'phone', 'bot_chat_id', 'bot_linked_at', 'created_at'],
  toRow: u => ({ ...u }),
  fromRow: r => ({
    id: r.id,
    zalo_user_id: r.zalo_user_id,
    name: r.name,
    avatar: r.avatar ?? undefined,
    phone: r.phone ?? undefined,
    bot_chat_id: r.bot_chat_id ?? undefined,
    bot_linked_at: r.bot_linked_at ?? undefined,
    created_at: r.created_at
  })
};

const storesSync: TableSync<Store> = {
  table: 'stores',
  pk: ['id'],
  columns: ['id', 'owner_id', 'name', 'sector_code', 'tax_code', 'address', 'tax_office', 'established_date', 'activation_date', 'created_at'],
  toRow: s => ({ ...s }),
  fromRow: r => ({
    id: r.id,
    owner_id: r.owner_id,
    name: r.name,
    sector_code: r.sector_code,
    tax_code: r.tax_code ?? undefined,
    address: r.address ?? undefined,
    tax_office: r.tax_office ?? undefined,
    established_date: r.established_date ?? undefined,
    activation_date: r.activation_date,
    created_at: r.created_at
  })
};

const productsSync: TableSync<Product> = {
  table: 'products',
  pk: ['id'],
  columns: ['id', 'store_id', 'name', 'unit', 'sale_price', 'cost_price', 'cost_price_is_manual', 'cost_price_updated_at', 'category', 'emoji', 'tax_sector_code', 'is_active', 'sort_order', 'skip_cost_update'],
  toRow: p => ({ ...p }),
  fromRow: r => ({
    id: r.id,
    store_id: r.store_id,
    name: r.name,
    unit: r.unit,
    sale_price: num(r.sale_price) ?? 0,
    cost_price: num(r.cost_price) ?? 0,
    cost_price_is_manual: r.cost_price_is_manual,
    cost_price_updated_at: r.cost_price_updated_at ?? undefined,
    category: r.category,
    emoji: r.emoji,
    tax_sector_code: r.tax_sector_code,
    is_active: r.is_active,
    sort_order: r.sort_order,
    skip_cost_update: r.skip_cost_update ?? undefined
  })
};

const suppliersSync: TableSync<Supplier> = {
  table: 'suppliers',
  pk: ['id'],
  columns: ['id', 'store_id', 'name', 'phone'],
  toRow: s => ({ ...s }),
  fromRow: r => ({ id: r.id, store_id: r.store_id, name: r.name, phone: r.phone ?? undefined })
};

const purchaseOrdersSync: TableSync<PurchaseOrder> = {
  table: 'purchase_orders',
  pk: ['id'],
  columns: ['id', 'store_id', 'supplier_id', 'supplier_name_raw', 'doc_no', 'doc_date', 'total_amount', 'source', 'image_path', 'ocr_json', 'ocr_confidence', 'created_at', 'updated_at', 'deleted_at'],
  // `items` is persisted separately in purchase_items; never store it on the row itself
  toRow: ({ items, ...rest }) => ({ ...rest }),
  fromRow: r => ({
    id: r.id,
    store_id: r.store_id,
    supplier_id: r.supplier_id ?? undefined,
    supplier_name_raw: r.supplier_name_raw ?? undefined,
    doc_no: r.doc_no ?? undefined,
    doc_date: r.doc_date,
    total_amount: num(r.total_amount) ?? 0,
    source: r.source,
    image_path: r.image_path ?? undefined,
    ocr_json: r.ocr_json ?? undefined,
    ocr_confidence: r.ocr_confidence === null || r.ocr_confidence === undefined ? undefined : Number(r.ocr_confidence),
    created_at: r.created_at,
    updated_at: r.updated_at,
    deleted_at: r.deleted_at ?? undefined
  })
};

const purchaseItemsSync: TableSync<PurchaseItem> = {
  table: 'purchase_items',
  pk: ['id'],
  columns: ['id', 'purchase_id', 'product_id', 'name_raw', 'qty', 'unit_price', 'amount'],
  toRow: pi => ({ ...pi }),
  fromRow: r => ({
    id: r.id,
    purchase_id: r.purchase_id,
    product_id: r.product_id ?? undefined,
    name_raw: r.name_raw,
    qty: num(r.qty) ?? 0,
    unit_price: num(r.unit_price) ?? 0,
    amount: num(r.amount) ?? 0
  })
};

const salesOrdersSync: TableSync<SalesOrder> = {
  table: 'sales_orders',
  pk: ['id'],
  columns: ['id', 'store_id', 'client_uuid', 'order_date', 'order_time', 'total_amount', 'cost_amount', 'payment_method', 'source', 'voice_transcript', 'note', 'created_at', 'updated_at', 'deleted_at'],
  // `items` is persisted separately in sales_items; never store it on the row itself
  toRow: ({ items, ...rest }) => ({ ...rest }),
  fromRow: r => ({
    id: r.id,
    store_id: r.store_id,
    client_uuid: r.client_uuid,
    order_date: r.order_date,
    order_time: r.order_time,
    total_amount: num(r.total_amount) ?? 0,
    cost_amount: num(r.cost_amount) ?? 0,
    payment_method: r.payment_method,
    source: r.source,
    voice_transcript: r.voice_transcript ?? undefined,
    note: r.note ?? undefined,
    created_at: r.created_at,
    updated_at: r.updated_at,
    deleted_at: r.deleted_at ?? undefined
  })
};

const salesItemsSync: TableSync<SalesItem> = {
  table: 'sales_items',
  pk: ['id'],
  columns: ['id', 'order_id', 'product_id', 'name_raw', 'qty', 'unit_price', 'amount', 'cost_price', 'tax_sector_code'],
  toRow: si => ({ ...si }),
  fromRow: r => ({
    id: r.id,
    order_id: r.order_id,
    product_id: r.product_id ?? undefined,
    name_raw: r.name_raw,
    qty: num(r.qty) ?? 0,
    unit_price: num(r.unit_price) ?? 0,
    amount: num(r.amount) ?? 0,
    cost_price: num(r.cost_price) ?? 0,
    tax_sector_code: r.tax_sector_code
  })
};

const taxSnapshotsSync: TableSync<TaxSnapshot> = {
  table: 'tax_snapshots',
  pk: ['id'],
  columns: ['id', 'store_id', 'year', 'revenue_ytd', 'revenue_by_sector_json', 'threshold', 'status', 'estimated_vat', 'estimated_pit', 'rule_version', 'computed_at'],
  toRow: t => ({ ...t }),
  fromRow: r => ({
    id: r.id,
    store_id: r.store_id,
    year: r.year,
    revenue_ytd: num(r.revenue_ytd) ?? 0,
    revenue_by_sector_json: r.revenue_by_sector_json ?? undefined,
    threshold: num(r.threshold) ?? 0,
    status: r.status,
    estimated_vat: num(r.estimated_vat) ?? 0,
    estimated_pit: num(r.estimated_pit) ?? 0,
    rule_version: r.rule_version,
    computed_at: r.computed_at
  })
};

const taxDeclarationsSync: TableSync<TaxDeclaration> = {
  table: 'tax_declarations',
  pk: ['id'],
  columns: ['id', 'store_id', 'year', 'period', 'form_code', 'revenue_by_sector_json', 'file_path', 'created_at'],
  toRow: t => ({ ...t }),
  fromRow: r => ({
    id: r.id,
    store_id: r.store_id,
    year: r.year,
    period: r.period,
    form_code: r.form_code,
    revenue_by_sector_json: r.revenue_by_sector_json ?? undefined,
    file_path: r.file_path ?? undefined,
    created_at: r.created_at
  })
};

const botPairingsSync: TableSync<BotPairing> = {
  table: 'bot_pairings',
  pk: ['id'],
  columns: ['id', 'user_id', 'code', 'expires_at', 'used_at'],
  toRow: b => ({ ...b }),
  fromRow: r => ({
    id: r.id,
    user_id: r.user_id,
    code: r.code,
    expires_at: r.expires_at,
    used_at: r.used_at ?? undefined
  })
};

const notificationSettingsSync: TableSync<NotificationSetting> = {
  table: 'notification_settings',
  pk: ['store_id', 'type'],
  columns: ['store_id', 'type', 'enabled', 'send_at_hour'],
  toRow: n => ({ ...n }),
  fromRow: r => ({
    store_id: r.store_id,
    type: r.type,
    enabled: r.enabled,
    send_at_hour: r.send_at_hour
  })
};

const notificationLogsSync: TableSync<NotificationLog> = {
  table: 'notification_logs',
  pk: ['id'],
  columns: ['id', 'store_id', 'type', 'payload', 'scheduled_at', 'sent_at', 'status', 'error'],
  toRow: n => ({ ...n }),
  fromRow: r => ({
    id: r.id,
    store_id: r.store_id,
    type: r.type,
    payload: r.payload ?? undefined,
    scheduled_at: r.scheduled_at,
    sent_at: r.sent_at ?? undefined,
    status: r.status,
    error: r.error ?? undefined
  })
};

const auditLogsSync: TableSync<AuditLog> = {
  table: 'audit_logs',
  pk: ['id'],
  columns: ['id', 'store_id', 'entity', 'entity_id', 'action', 'old_value', 'new_value', 'created_at'],
  toRow: a => ({ ...a }),
  fromRow: r => ({
    id: r.id,
    store_id: r.store_id,
    entity: r.entity,
    entity_id: r.entity_id,
    action: r.action,
    old_value: r.old_value ?? undefined,
    new_value: r.new_value ?? undefined,
    created_at: r.created_at
  })
};

// `tax_rule_configs` is a Record<version, TaxRuleConfig> rather than an
// array, so it gets its own tiny sync instead of using TableSync<T>.
async function syncTaxRuleConfigs(client: pg.PoolClient, configs: Record<string, TaxRuleConfig>): Promise<void> {
  const versions = Object.keys(configs);
  const rows = versions.map(v => ({ version: v, payload: configs[v] }));
  await upsertRows(client, { table: 'tax_rule_configs', pk: ['version'], columns: ['version', 'payload'] }, rows);
  await deleteMissing(client, 'tax_rule_configs', ['version'], versions.map(v => [v]));
}

// ---------------------------------------------------------------------------
// PgDB — same public shape as the old JsonDB (constructor + .data + .load() +
// .save()), backed by real Postgres tables instead of a single JSON file.
// ---------------------------------------------------------------------------
class PgDB {
  public data: DatabaseSchema;
  private savePromiseChain: Promise<void> = Promise.resolve();

  constructor() {
    this.data = emptyData();
  }

  /** Loads every table from Postgres into memory. Call once at startup, after ensureSchema(). */
  public async load(): Promise<void> {
    const [
      users, stores, products, suppliers,
      purchaseOrders, purchaseItems, salesOrders, salesItems,
      taxSnapshots, taxDeclarations, taxRuleConfigRows,
      botPairings, notificationSettings, notificationLogs, auditLogs
    ] = await Promise.all([
      pool.query('SELECT * FROM users'),
      pool.query('SELECT * FROM stores'),
      pool.query('SELECT * FROM products'),
      pool.query('SELECT * FROM suppliers'),
      pool.query('SELECT * FROM purchase_orders'),
      pool.query('SELECT * FROM purchase_items'),
      pool.query('SELECT * FROM sales_orders'),
      pool.query('SELECT * FROM sales_items'),
      pool.query('SELECT * FROM tax_snapshots'),
      pool.query('SELECT * FROM tax_declarations'),
      pool.query('SELECT * FROM tax_rule_configs'),
      pool.query('SELECT * FROM bot_pairings'),
      pool.query('SELECT * FROM notification_settings'),
      pool.query('SELECT * FROM notification_logs'),
      pool.query('SELECT * FROM audit_logs')
    ]);

    const taxRuleConfigs: Record<string, TaxRuleConfig> = {};
    for (const row of taxRuleConfigRows.rows) {
      taxRuleConfigs[row.version] = row.payload as TaxRuleConfig;
    }
    if (!taxRuleConfigs[DEFAULT_TAX_RULES.version]) {
      taxRuleConfigs[DEFAULT_TAX_RULES.version] = DEFAULT_TAX_RULES;
    }

    this.data = {
      users: users.rows.map(usersSync.fromRow),
      stores: stores.rows.map(storesSync.fromRow),
      products: products.rows.map(productsSync.fromRow),
      suppliers: suppliers.rows.map(suppliersSync.fromRow),
      purchase_orders: purchaseOrders.rows.map(purchaseOrdersSync.fromRow),
      purchase_items: purchaseItems.rows.map(purchaseItemsSync.fromRow),
      sales_orders: salesOrders.rows.map(salesOrdersSync.fromRow),
      sales_items: salesItems.rows.map(salesItemsSync.fromRow),
      tax_snapshots: taxSnapshots.rows.map(taxSnapshotsSync.fromRow),
      tax_declarations: taxDeclarations.rows.map(taxDeclarationsSync.fromRow),
      tax_rule_configs: taxRuleConfigs,
      bot_pairings: botPairings.rows.map(botPairingsSync.fromRow),
      notification_settings: notificationSettings.rows.map(notificationSettingsSync.fromRow),
      notification_logs: notificationLogs.rows.map(notificationLogsSync.fromRow),
      audit_logs: auditLogs.rows.map(auditLogsSync.fromRow)
    };
  }

  /**
   * Persists the current in-memory state back to Postgres.
   *
   * Kept synchronous-looking (`save(): void`) on purpose: every controller
   * calls `db.save()` right after mutating `db.data.*` without awaiting it,
   * exactly like the old `fs.writeFileSync` version. The actual write runs
   * in the background, queued so concurrent calls never race each other,
   * and failures are logged rather than thrown (an unawaited rejection
   * would otherwise crash the process).
   */
  public save(): void {
    this.savePromiseChain = this.savePromiseChain
      .then(() => this.saveNow())
      .catch(err => console.error('❌ Failed to persist to Postgres:', err));
  }

  /** Same as save(), but returns the promise so callers that need durability can await it. */
  public async saveNow(): Promise<void> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await syncTable(client, usersSync, this.data.users);
      await syncTable(client, storesSync, this.data.stores);
      await syncTable(client, productsSync, this.data.products);
      await syncTable(client, suppliersSync, this.data.suppliers);
      await syncTable(client, purchaseOrdersSync, this.data.purchase_orders);
      await syncTable(client, purchaseItemsSync, this.data.purchase_items);
      await syncTable(client, salesOrdersSync, this.data.sales_orders);
      await syncTable(client, salesItemsSync, this.data.sales_items);
      await syncTable(client, taxSnapshotsSync, this.data.tax_snapshots);
      await syncTable(client, taxDeclarationsSync, this.data.tax_declarations);
      await syncTaxRuleConfigs(client, this.data.tax_rule_configs);
      await syncTable(client, botPairingsSync, this.data.bot_pairings);
      await syncTable(client, notificationSettingsSync, this.data.notification_settings);
      await syncTable(client, notificationLogsSync, this.data.notification_logs);
      await syncTable(client, auditLogsSync, this.data.audit_logs);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}

export const db = new PgDB();

export async function initDatabase(): Promise<void> {
  await ensureSchema();
  await db.load();
  if (!db.data.tax_rule_configs[DEFAULT_TAX_RULES.version]) {
    db.data.tax_rule_configs[DEFAULT_TAX_RULES.version] = DEFAULT_TAX_RULES;
  }
  // Seed synchronously on first boot so the default tax rule config is
  // guaranteed to be durable before the server starts accepting requests.
  await db.saveNow();
  console.log('✅ Database initialized successfully (PostgreSQL).');
}
