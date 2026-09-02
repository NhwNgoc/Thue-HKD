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
  sector_code: 'RETAIL' | 'FNB';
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
  emoji?: string;
}

export interface SalesOrder {
  id: string;
  store_id: string;
  client_uuid: string;
  order_date: string;
  order_time: string;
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

export interface PurchaseItem {
  id: string;
  purchase_id: string;
  product_id?: string;
  name_raw: string;
  qty: number;
  unit_price: number;
  amount: number;
  confidence?: number;
  cost_variance?: {
    current_cost: number;
    new_cost: number;
    diff_pct: number;
  };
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
  ocr_confidence?: number;
  created_at: string;
  updated_at: string;
  items?: PurchaseItem[];
}

export interface TaxStatusResult {
  year: number;
  revenue_ytd: number;
  threshold: number;
  pct_of_threshold: number;
  status: 'under' | 'near' | 'warn' | 'over' | 'out_of_scope';
  status_label: string;
  is_exempt: boolean;
  estimated_vat: number;
  estimated_pit: number;
  estimated_total_tax: number;
  hypothetical_vat: number;
  hypothetical_pit: number;
  hypothetical_total: number;
  projected_annual_revenue: number;
  projected_status: string;
  breakdown: Array<{
    sector_code: string;
    sector_label: string;
    revenue: number;
    vat_rate: number;
    pit_rate: number;
    vat_amount: number;
    pit_amount: number;
    total_tax: number;
  }>;
  obligations: {
    declaration_needed: boolean;
    declaration_form: string;
    declaration_deadline: string;
    ledger_form: string;
    filing_frequency: 'annual' | 'quarterly';
    e_invoice_required: boolean;
    notes: string[];
  };
  rule_version: string;
}

export interface ReportSummary {
  today: {
    revenue: number;
    order_count: number;
    profit: number;
    detailed_order_count: number;
    vs_yesterday_pct: number;
  };
  month: {
    month_number: number;
    revenue: number;
  };
  quarter: {
    quarter_number: number;
    revenue: number;
  };
  tax: TaxStatusResult;
}

