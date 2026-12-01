import { Request, Response } from 'express';
import { db, PurchaseOrder, PurchaseItem } from '../db/database.js';
import { GeminiService } from '../services/geminiService.js';
import { OcrService } from '../services/ocrService.js';

export class PurchaseController {
  public static async parseOcr(req: Request, res: Response) {
    try {
      const storeId = req.body.store_id;
      const imageBuffer = req.file ? req.file.buffer : null;
      if (!imageBuffer) return res.status(400).json({ error: 'Thiếu file ảnh hóa đơn' });

      // Ảnh → văn bản (Tesseract.js), sau đó AI chỉ đọc và cấu trúc hóa văn bản đã OCR.
      const ocrText = await OcrService.imageToText(imageBuffer);

      const storeProducts = db.data.products.filter(p => p.store_id === storeId && p.is_active);
      const draft = await GeminiService.parsePurchaseInvoice(ocrText, storeProducts);

      return res.json({ draft });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async createPurchase(req: Request, res: Response) {
    try {
      const {
        store_id,
        supplier_name,
        doc_no,
        doc_date,
        total_amount,
        source,
        items,
        update_product_costs // Array of { product_id, new_cost, cost_price_is_manual }
      } = req.body;

      if (!store_id || total_amount === undefined) {
        return res.status(400).json({ error: 'Missing required purchase fields' });
      }

      const purchaseId = `po_${Date.now()}`;
      const now = new Date().toISOString();

      const purchaseItems: PurchaseItem[] = [];

      if (items && Array.isArray(items)) {
        for (const it of items) {
          const item: PurchaseItem = {
            id: `pitem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            purchase_id: purchaseId,
            product_id: it.product_id,
            name_raw: it.name || it.name_raw || 'Hàng hóa',
            qty: Number(it.qty) || 1,
            unit_price: Number(it.unit_price) || 0,
            amount: Number(it.amount) || ((Number(it.qty) || 1) * (Number(it.unit_price) || 0))
          };
          purchaseItems.push(item);
          db.data.purchase_items.push(item);
        }
      }

      const purchase: PurchaseOrder = {
        id: purchaseId,
        store_id,
        supplier_name_raw: supplier_name || 'Đại lý phân phối',
        doc_no: doc_no || `PN${Date.now().toString().slice(-6)}`,
        doc_date: doc_date || now.split('T')[0],
        total_amount: Number(total_amount),
        source: source || 'manual',
        created_at: now,
        updated_at: now,
        items: purchaseItems
      };

      db.data.purchase_orders.push(purchase);

      // Handle cost updates if approved by user
      if (update_product_costs && Array.isArray(update_product_costs)) {
        for (const upd of update_product_costs) {
          const prod = db.data.products.find(p => p.id === upd.product_id);
          if (prod) {
            prod.cost_price = Number(upd.new_cost);
            prod.cost_price_is_manual = upd.cost_price_is_manual ?? false;
            prod.cost_price_updated_at = now;
          }
        }
      }

      db.save();

      return res.status(201).json({ purchase, success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async getPurchases(req: Request, res: Response) {
    try {
      const storeId = req.query.store_id as string;
      if (!storeId) return res.status(400).json({ error: 'store_id is required' });

      let purchases = db.data.purchase_orders.filter(p => p.store_id === storeId && !p.deleted_at);

      purchases = purchases.map(p => {
        const items = db.data.purchase_items.filter(i => i.purchase_id === p.id);
        return { ...p, items };
      });

      purchases.sort((a, b) => b.created_at.localeCompare(a.created_at));

      return res.json({ purchases });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }
}

