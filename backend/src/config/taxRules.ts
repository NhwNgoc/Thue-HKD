export interface SectorRate {
  code: string;
  label: string;
  vat: number;
  pit: number;
  total: number;
  verified: boolean;
}

export interface TaxRuleConfig {
  version: string;
  effective_from: string;
  effective_to: string | null;
  legal_basis: string[];
  thresholds: {
    tax_exempt_annual_revenue: number;
    unsupported_above_revenue: number;
  };
  warning_levels: number[];
  sector_rates: SectorRate[];
  forms: {
    annual_declaration: {
      code: string;
      circular: string;
      deadline: string;
      applies_when: string;
    };
    revenue_ledger: {
      code: string;
      circular: string;
    };
  };
}

export const DEFAULT_TAX_RULES: TaxRuleConfig = {
  version: "2026.02",
  effective_from: "2026-05-13",
  effective_to: null,
  legal_basis: [
    "NQ 68-NQ/TW (Bỏ thuế khoán)",
    "NQ 198/2025/QH15 (Bỏ lệ phí môn bài)",
    "NĐ 141/2026/NĐ-CP (Ngưỡng doanh thu miễn thuế 1 tỷ đ/năm)",
    "TT 152/2025/TT-BTC (Chế độ kế toán HKD - Sổ S1a-HKD)",
    "TT 50/2026/TT-BTC (Tờ khai thông báo doanh thu 01/TKN-CNKD)",
    "NĐ 68/2026/NĐ-CP (Tỷ lệ thuế theo ngành)"
  ],
  thresholds: {
    tax_exempt_annual_revenue: 1_000_000_000,
    unsupported_above_revenue: 3_000_000_000
  },
  warning_levels: [0.7, 0.9, 1.0],
  sector_rates: [
    { code: "RETAIL", label: "Bán lẻ, tạp hóa", vat: 0.010, pit: 0.005, total: 0.015, verified: true },
    { code: "FNB", label: "Dịch vụ ăn uống", vat: 0.030, pit: 0.015, total: 0.045, verified: false },
    { code: "SERVICE", label: "Dịch vụ khác", vat: 0.050, pit: 0.020, total: 0.070, verified: true },
    { code: "OTHER", label: "Hoạt động khác", vat: 0.020, pit: 0.010, total: 0.030, verified: true }
  ],
  forms: {
    annual_declaration: {
      code: "01/TKN-CNKD",
      circular: "50/2026/TT-BTC",
      deadline: "01-31",
      applies_when: "annual_revenue <= 1000000000"
    },
    revenue_ledger: {
      code: "S1a-HKD",
      circular: "152/2025/TT-BTC"
    }
  }
};

