import { Request, Response } from 'express';
import { db } from '../db/database.js';
import { TaxEngine } from '../services/taxEngine.js';

export class ReportController {
  public static async getSummary(req: Request, res: Response) {
    try {
      const storeId = req.query.store_id as string;
      if (!storeId) return res.status(400).json({ error: 'store_id is required' });

      const today = new Date().toISOString().split('T')[0];
      const yesterdayDate = new Date();
      yesterdayDate.setDate(yesterdayDate.getDate() - 1);
      const yesterday = yesterdayDate.toISOString().split('T')[0];

      const currentYear = new Date().getFullYear();
      const currentMonth = `${currentYear}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;

      // Today
      const todayOrders = db.data.sales_orders.filter(o => o.store_id === storeId && o.order_date === today && !o.deleted_at);
      const todayRevenue = todayOrders.reduce((s, o) => s + o.total_amount, 0);
      const todayCount = todayOrders.length;
      const todayDetailedOrders = todayOrders.filter(o => o.source === 'detail' || (o.cost_amount && o.cost_amount > 0));
      const todayCost = todayOrders.reduce((s, o) => s + (o.cost_amount || 0), 0);
      const todayProfit = todayRevenue - todayCost;

      // Yesterday
      const yesterdayOrders = db.data.sales_orders.filter(o => o.store_id === storeId && o.order_date === yesterday && !o.deleted_at);
      const yesterdayRevenue = yesterdayOrders.reduce((s, o) => s + o.total_amount, 0);

      let vsYesterdayPct = 0;
      if (yesterdayRevenue > 0) {
        vsYesterdayPct = Math.round(((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 100);
      }

      // Month
      const monthOrders = db.data.sales_orders.filter(o => o.store_id === storeId && o.order_date.startsWith(currentMonth) && !o.deleted_at);
      const monthRevenue = monthOrders.reduce((s, o) => s + o.total_amount, 0);

      // Quarter
      const currentQuarter = Math.floor(new Date().getMonth() / 3) + 1;
      const qMonths = [(currentQuarter - 1) * 3 + 1, (currentQuarter - 1) * 3 + 2, (currentQuarter - 1) * 3 + 3].map(m => `${currentYear}-${String(m).padStart(2, '0')}`);
      const quarterOrders = db.data.sales_orders.filter(o => o.store_id === storeId && qMonths.some(qm => o.order_date.startsWith(qm)) && !o.deleted_at);
      const quarterRevenue = quarterOrders.reduce((s, o) => s + o.total_amount, 0);

      // Tax & Threshold
      const taxStatus = TaxEngine.calculateStatus(storeId, currentYear);

      return res.json({
        today: {
          revenue: todayRevenue,
          order_count: todayCount,
          profit: todayProfit,
          detailed_order_count: todayDetailedOrders.length,
          vs_yesterday_pct: vsYesterdayPct
        },
        month: {
          month_number: new Date().getMonth() + 1,
          revenue: monthRevenue
        },
        quarter: {
          quarter_number: currentQuarter,
          revenue: quarterRevenue
        },
        tax: taxStatus
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async getCharts(req: Request, res: Response) {
    try {
      const storeId = req.query.store_id as string;
      if (!storeId) return res.status(400).json({ error: 'store_id is required' });

      // Last 7 days chart
      const last7Days: Array<{ date: string; label: string; revenue: number; orders: number }> = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];
        const dayLabel = `${d.getDate()}/${d.getMonth() + 1}`;

        const dayOrders = db.data.sales_orders.filter(o => o.store_id === storeId && o.order_date === dateStr && !o.deleted_at);
        const rev = dayOrders.reduce((s, o) => s + o.total_amount, 0);

        last7Days.push({
          date: dateStr,
          label: dayLabel,
          revenue: rev,
          orders: dayOrders.length
        });
      }

      // Payment mix (Cash, Transfer, Wallet)
      const allOrders = db.data.sales_orders.filter(o => o.store_id === storeId && !o.deleted_at);
      const paymentMix: Record<string, number> = { cash: 0, transfer: 0, wallet: 0 };
      for (const o of allOrders) {
        paymentMix[o.payment_method] = (paymentMix[o.payment_method] || 0) + o.total_amount;
      }

      // Top 10 products
      const productSalesMap: Record<string, { name: string; emoji: string; qty: number; revenue: number; profit: number }> = {};
      const orderIds = new Set(allOrders.map(o => o.id));
      const items = db.data.sales_items.filter(i => orderIds.has(i.order_id));

      for (const it of items) {
        const key = it.product_id || it.name_raw;
        if (!productSalesMap[key]) {
          const prod = it.product_id ? db.data.products.find(p => p.id === it.product_id) : null;
          productSalesMap[key] = {
            name: it.name_raw,
            emoji: prod ? prod.emoji : '📦',
            qty: 0,
            revenue: 0,
            profit: 0
          };
        }
        productSalesMap[key].qty += it.qty;
        productSalesMap[key].revenue += it.amount;
        productSalesMap[key].profit += (it.amount - (it.cost_price * it.qty));
      }

      const topProducts = Object.values(productSalesMap)
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 10);

      return res.json({
        last_7_days: last7Days,
        payment_mix: paymentMix,
        top_products: topProducts
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }
}

