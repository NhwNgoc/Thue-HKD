import { Request, Response } from 'express';
import { db, Product } from '../db/database.js';
import { TEMPLATES_RETAIL, TEMPLATES_FNB } from '../config/templates.js';

export class ProductController {
  public static async getProducts(req: Request, res: Response) {
    try {
      const storeId = req.query.store_id as string;
      if (!storeId) return res.status(400).json({ error: 'store_id is required' });

      const products = db.data.products.filter(p => p.store_id === storeId && p.is_active);
      return res.json({ products });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async createProduct(req: Request, res: Response) {
    try {
      const { store_id, name, unit, sale_price, cost_price, category, emoji, tax_sector_code } = req.body;
      if (!store_id || !name) {
        return res.status(400).json({ error: 'store_id and name are required' });
      }

      const store = db.data.stores.find(s => s.id === store_id);
      const sector = tax_sector_code || (store ? store.sector_code : 'RETAIL');

      const product: Product = {
        id: `prd_${Date.now()}`,
        store_id,
        name,
        unit: unit || 'cái',
        sale_price: Number(sale_price) || 0,
        cost_price: Number(cost_price) || 0,
        cost_price_is_manual: true,
        cost_price_updated_at: new Date().toISOString(),
        category: category || 'Chung',
        emoji: emoji || '📦',
        tax_sector_code: sector,
        is_active: true,
        sort_order: db.data.products.filter(p => p.store_id === store_id).length
      };

      db.data.products.push(product);
      db.save();

      return res.status(201).json({ product });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async updateProduct(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const product = db.data.products.find(p => p.id === id);
      if (!product) return res.status(404).json({ error: 'Product not found' });

      const { name, unit, sale_price, cost_price, category, emoji, tax_sector_code, is_active, skip_cost_update, cost_price_is_manual } = req.body;

      if (name !== undefined) product.name = name;
      if (unit !== undefined) product.unit = unit;
      if (sale_price !== undefined) product.sale_price = Number(sale_price);
      if (cost_price !== undefined) {
        product.cost_price = Number(cost_price);
        product.cost_price_updated_at = new Date().toISOString();
      }
      if (cost_price_is_manual !== undefined) product.cost_price_is_manual = cost_price_is_manual;
      if (category !== undefined) product.category = category;
      if (emoji !== undefined) product.emoji = emoji;
      if (tax_sector_code !== undefined) product.tax_sector_code = tax_sector_code;
      if (is_active !== undefined) product.is_active = is_active;
      if (skip_cost_update !== undefined) product.skip_cost_update = skip_cost_update;

      db.save();
      return res.json({ product });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async deleteProduct(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const product = db.data.products.find(p => p.id === id);
      if (!product) return res.status(404).json({ error: 'Product not found' });

      product.is_active = false;
      db.save();

      return res.json({ success: true, message: 'Product archived' });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async getTemplates(req: Request, res: Response) {
    const sector = req.query.sector as string;
    const templates = sector === 'FNB' ? TEMPLATES_FNB : TEMPLATES_RETAIL;
    return res.json({ templates });
  }
}

