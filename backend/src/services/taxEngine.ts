import { db } from '../db/database.js';
import { DEFAULT_TAX_RULES, TaxRuleConfig } from '../config/taxRules.js';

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

export class TaxEngine {
  public static getRuleConfig(year: number = 2026): TaxRuleConfig {
    const configs = Object.values(db.data.tax_rule_configs);
    if (configs.length > 0) {
      // Sort by effective_from descending
      configs.sort((a, b) => b.effective_from.localeCompare(a.effective_from));
      return configs[0];
    }
    return DEFAULT_TAX_RULES;
  }

  public static calculateStatus(storeId: string, year: number = new Date().getFullYear()): TaxStatusResult {
    const rules = this.getRuleConfig(year);
    const store = db.data.stores.find(s => s.id === storeId);
    if (!store) {
      throw new Error('Store not found');
    }

    const startDate = `${year}-01-01`;
    const endDate = `${year}-12-31`;

    // Filter sales orders for store and year
    const orders = db.data.sales_orders.filter(o => 
      o.store_id === storeId &&
      !o.deleted_at &&
      o.order_date >= startDate &&
      o.order_date <= endDate
    );

    const totalRevenue = orders.reduce((sum, o) => sum + (o.total_amount || 0), 0);

    // Calculate sector breakdown
    const orderIds = new Set(orders.map(o => o.id));
    const items = db.data.sales_items.filter(i => orderIds.has(i.order_id));

    const sectorMap: Record<string, number> = {};
    const defaultSector = store.sector_code || 'RETAIL';

    let itemizedTotal = 0;
    for (const it of items) {
      const code = it.tax_sector_code || defaultSector;
      sectorMap[code] = (sectorMap[code] || 0) + Number(it.amount);
      itemizedTotal += Number(it.amount);
    }

    // Allocate unitemized (quick) orders to default store sector
    const unitemizedRevenue = Math.max(0, totalRevenue - itemizedTotal);
    if (unitemizedRevenue > 0 || Object.keys(sectorMap).length === 0) {
      sectorMap[defaultSector] = (sectorMap[defaultSector] || 0) + unitemizedRevenue;
    }

    const threshold = rules.thresholds.tax_exempt_annual_revenue; // 1,000,000,000
    const pct = totalRevenue / threshold;

    let status: 'under' | 'near' | 'warn' | 'over' | 'out_of_scope' = 'under';
    let statusLabel = 'Chưa phải nộp thuế (Dưới 1 tỷ)';

    if (totalRevenue > rules.thresholds.unsupported_above_revenue) {
      status = 'out_of_scope';
      statusLabel = 'Quy mô vượt 3 tỷ (Ngoài phạm vi hỗ trợ)';
    } else if (totalRevenue > threshold) {
      status = 'over';
      statusLabel = 'Đã vượt ngưỡng 1 tỷ (Phải nộp thuế)';
    } else if (pct >= 0.9) {
      status = 'warn';
      statusLabel = 'Sắp vượt ngưỡng (90 - 100%)';
    } else if (pct >= 0.7) {
      status = 'near';
      statusLabel = 'Cần theo dõi (70 - 90%)';
    } else {
      status = 'under';
      statusLabel = 'An toàn (< 70% ngưỡng)';
    }

    const isExempt = totalRevenue <= threshold;

    let hypotheticalVat = 0;
    let hypotheticalPit = 0;
    const breakdown = [];

    for (const [code, rev] of Object.entries(sectorMap)) {
      const rateConfig = rules.sector_rates.find(r => r.code === code) || rules.sector_rates[0];
      const vatAmount = rev * rateConfig.vat;
      const pitAmount = rev * rateConfig.pit;
      hypotheticalVat += vatAmount;
      hypotheticalPit += pitAmount;

      breakdown.push({
        sector_code: code,
        sector_label: rateConfig.label,
        revenue: rev,
        vat_rate: rateConfig.vat,
        pit_rate: rateConfig.pit,
        vat_amount: Math.round(vatAmount),
        pit_amount: Math.round(pitAmount),
        total_tax: Math.round(vatAmount + pitAmount)
      });
    }

    const estimatedVat = isExempt ? 0 : Math.round(hypotheticalVat);
    const estimatedPit = isExempt ? 0 : Math.round(hypotheticalPit);
    const estimatedTotalTax = estimatedVat + estimatedPit;

    // Projected annual revenue
    const now = new Date();
    const isCurrentYear = now.getFullYear() === year;
    let dayOfYear = 365;
    if (isCurrentYear) {
      const startOfYear = new Date(year, 0, 1);
      const diff = now.getTime() - startOfYear.getTime();
      dayOfYear = Math.max(1, Math.floor(diff / (1000 * 60 * 60 * 24)));
    }

    const projectedAnnualRevenue = Math.round((totalRevenue / dayOfYear) * 365);
    const projectedStatus = projectedAnnualRevenue > threshold ? 'Dự báo có thể vượt ngưỡng' : 'Dự báo cả năm an toàn';

    // Obligations
    const isEstablishedInYear = store.established_date && store.established_date.startsWith(year.toString());
    const deadlineYear = year + 1;
    const notes: string[] = [
      `Số liệu được ghi nhận từ ngày kích hoạt: ${store.activation_date || 'ngày cài đặt'}.`,
      'App là công cụ ghi chép và tham khảo, không tự động gửi dữ liệu cho cơ quan thuế.'
    ];

    if (store.sector_code === 'FNB') {
      notes.push('Nếu có bán qua GrabFood/ShopeeFood, vui lòng tự cộng thêm doanh thu các app này khi kê khai.');
    }

    return {
      year,
      revenue_ytd: totalRevenue,
      threshold,
      pct_of_threshold: Number((pct * 100).toFixed(1)),
      status,
      status_label: statusLabel,
      is_exempt: isExempt,
      estimated_vat: estimatedVat,
      estimated_pit: estimatedPit,
      estimated_total_tax: estimatedTotalTax,
      hypothetical_vat: Math.round(hypotheticalVat),
      hypothetical_pit: Math.round(hypotheticalPit),
      hypothetical_total: Math.round(hypotheticalVat + hypotheticalPit),
      projected_annual_revenue: projectedAnnualRevenue,
      projected_status: projectedStatus,
      breakdown,
      obligations: {
        declaration_needed: true,
        declaration_form: 'Mẫu 01/TKN-CNKD (TT 50/2026/TT-BTC)',
        declaration_deadline: isEstablishedInYear ? `31/07/${year} & 31/01/${deadlineYear}` : `31/01/${deadlineYear}`,
        ledger_form: 'Mẫu S1a-HKD (TT 152/2025/TT-BTC)',
        filing_frequency: isExempt ? 'annual' : 'quarterly',
        e_invoice_required: !isExempt,
        notes
      },
      rule_version: rules.version
    };
  }
}

