import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { DEFAULT_TAX_RULES, TaxRuleConfig } from '../config/taxRules.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '../../data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_FILE = path.join(DATA_DIR, 'app_hkd.json');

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

const initialData: DatabaseSchema = {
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
};

class JsonDB {
  public data: DatabaseSchema;

  constructor() {
    this.data = initialData;
    this.load();
  }

  public load() {
    if (fs.existsSync(DB_FILE)) {
      try {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        this.data = { ...initialData, ...JSON.parse(raw) };
      } catch (err) {
        console.error('Error loading DB file, initializing fresh:', err);
        this.data = initialData;
        this.save();
      }
    } else {
      this.data = initialData;
      this.save();
    }
  }

  public save() {
    const tempFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tempFile, JSON.stringify(this.data, null, 2), 'utf-8');
    fs.renameSync(tempFile, DB_FILE);
  }
}

export const db = new JsonDB();

export function initDatabase() {
  db.load();
  if (!db.data.tax_rule_configs[DEFAULT_TAX_RULES.version]) {
    db.data.tax_rule_configs[DEFAULT_TAX_RULES.version] = DEFAULT_TAX_RULES;
    db.save();
  }
  console.log('✅ Database initialized successfully.');
}

