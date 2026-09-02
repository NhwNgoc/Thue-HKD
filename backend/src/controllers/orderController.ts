import { Request, Response } from 'express';
import { db, SalesOrder, SalesItem } from '../db/database.js';
import { GeminiService } from '../services/geminiService.js';

export class OrderController {
  public static async createOrder(req: Request, res: Response) {
    try {
      const {
        store_id,
        client_uuid,
        order_date,
        total_amount,
        payment_method,
        source,
        items,
        voice_transcript,
        note
      } = req.body;

      if (!store_id || !client_uuid || total_amount === undefined) {
        return res.status(400).json({ error: 'Missing required order fields' });
      }

      // 1. Idempotency Check: if client_uuid already exists for this store, return existing order
      const existing = db.data.sales_orders.find(
        o => o.store_id === store_id && o.client_uuid === client_uuid
      );
      if (existing) {
        return res.status(200).json({ order: existing, duplicate: true });
      }

      const store = db.data.stores.find(s => s.id === store_id);
      if (!store) return res.status(404).json({ error: 'Store not found' });

      const now = new Date();
      const todayStr = now.toISOString().split('T')[0];
      const timeStr = now.toTimeString().split(' ')[0];

      // Validate date (cannot be older than 7 days)
      const targetDate = order_date || todayStr;
      const minDate = new Date();
      minDate.setDate(minDate.getDate() - 7);
      const minDateStr = minDate.toISOString().split('T')[0];

      if (targetDate < minDateStr) {
        return res.status(400).json({ error: 'Không thể ghi đơn quá 7 ngày trước' });
      }

      const orderId = `ord_${Date.now()}`;
      let costAmount = 0;

      const orderItems: SalesItem[] = [];

      if (items && Array.isArray(items) && items.length > 0) {
        for (const it of items) {
          const prod = it.product_id ? db.data.products.find(p => p.id === it.product_id) : null;
          const unitCost = prod ? prod.cost_price : (it.cost_price || 0);
          const itemCost = unitCost * Number(it.qty || 1);
          costAmount += itemCost;

          const item: SalesItem = {
            id: `sitem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            order_id: orderId,
            product_id: it.product_id,
            name_raw: it.name || (prod ? prod.name : 'Mặt hàng'),
            qty: Number(it.qty) || 1,
            unit_price: Number(it.unit_price) || (prod ? prod.sale_price : 0),
            amount: Number(it.amount) || ((Number(it.qty) || 1) * (Number(it.unit_price) || 0)),
            cost_price: unitCost,
            tax_sector_code: it.tax_sector_code || (prod ? prod.tax_sector_code : store.sector_code)
          };
          orderItems.push(item);
          db.data.sales_items.push(item);
        }
      }

      const order: SalesOrder = {
        id: orderId,
        store_id,
        client_uuid,
        order_date: targetDate,
        order_time: timeStr,
        total_amount: Number(total_amount),
        cost_amount: costAmount,
        payment_method: payment_method || 'cash',
        source: source || 'quick',
        voice_transcript,
        note,
        created_at: now.toISOString(),
        updated_at: now.toISOString(),
        items: orderItems
      };

      db.data.sales_orders.push(order);

      // Audit log
      db.data.audit_logs.push({
        id: `aud_${Date.now()}`,
        store_id,
        entity: 'SalesOrder',
        entity_id: orderId,
        action: 'CREATE',
        new_value: order,
        created_at: now.toISOString()
      });

      db.save();

      return res.status(201).json({ order, success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async getOrders(req: Request, res: Response) {
    try {
      const storeId = req.query.store_id as string;
      const fromDate = req.query.from as string;
      const toDate = req.query.to as string;

      if (!storeId) return res.status(400).json({ error: 'store_id is required' });

      let orders = db.data.sales_orders.filter(o => o.store_id === storeId && !o.deleted_at);

      if (fromDate) orders = orders.filter(o => o.order_date >= fromDate);
      if (toDate) orders = orders.filter(o => o.order_date <= toDate);

      // Attach items
      orders = orders.map(o => {
        const items = db.data.sales_items.filter(i => i.order_id === o.id);
        return { ...o, items };
      });

      // Sort newest first
      orders.sort((a, b) => b.created_at.localeCompare(a.created_at));

      return res.json({ orders });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async deleteOrder(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const order = db.data.sales_orders.find(o => o.id === id);
      if (!order) return res.status(404).json({ error: 'Order not found' });

      const now = new Date().toISOString();
      order.deleted_at = now;
      order.updated_at = now;

      // Audit log
      db.data.audit_logs.push({
        id: `aud_${Date.now()}`,
        store_id: order.store_id,
        entity: 'SalesOrder',
        entity_id: id,
        action: 'DELETE',
        old_value: order,
        created_at: now
      });

      db.save();

      return res.json({ success: true, message: 'Đơn hàng đã được xóa/hoàn tác' });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async updateOrder(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const order = db.data.sales_orders.find(o => o.id === id);
      if (!order) return res.status(404).json({ error: 'Order not found' });

      const { total_amount, payment_method, order_date, note } = req.body;
      const oldVal = { ...order };

      if (total_amount !== undefined) order.total_amount = Number(total_amount);
      if (payment_method !== undefined) order.payment_method = payment_method;
      if (order_date !== undefined) order.order_date = order_date;
      if (note !== undefined) order.note = note;

      order.updated_at = new Date().toISOString();

      db.data.audit_logs.push({
        id: `aud_${Date.now()}`,
        store_id: order.store_id,
        entity: 'SalesOrder',
        entity_id: id,
        action: 'UPDATE',
        old_value: oldVal,
        new_value: order,
        created_at: new Date().toISOString()
      });

      db.save();

      return res.json({ order, success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  /**
   * Parse voice recording into Order Draft
   */
  public static async parseVoiceOrder(req: Request, res: Response) {
    try {
      const storeId = req.body.store_id;
      const transcriptHint = req.body.transcript || '';
      const audioBuffer = req.file ? req.file.buffer : null;

      const storeProducts = db.data.products.filter(p => p.store_id === storeId && p.is_active);

      const draft = await GeminiService.parseVoiceOrder(audioBuffer, transcriptHint, storeProducts);

      return res.json({ draft });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }
}

