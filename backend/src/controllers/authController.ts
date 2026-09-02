import { Request, Response } from 'express';
import { db, User, Store } from '../db/database.js';
import { TEMPLATES_RETAIL, TEMPLATES_FNB } from '../config/templates.js';

export class AuthController {
  public static async getSession(req: Request, res: Response) {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.replace('Bearer ', '').trim();

      // Mock or extract Zalo user id
      let zaloUserId = token || 'zalo_user_demo_01';
      let userName = 'Chủ Hộ Kinh Doanh';
      let userAvatar = 'https://picsum.photos/200';

      let user = db.data.users.find(u => u.zalo_user_id === zaloUserId);
      if (!user) {
        user = {
          id: `usr_${Date.now()}`,
          zalo_user_id: zaloUserId,
          name: userName,
          avatar: userAvatar,
          created_at: new Date().toISOString()
        };
        db.data.users.push(user);
        db.save();
      }

      let store = db.data.stores.find(s => s.owner_id === user!.id);

      return res.json({
        user,
        store: store || null,
        needs_onboarding: !store
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async completeOnboarding(req: Request, res: Response) {
    try {
      const { user_id, store_name, sector_code, tax_code, address } = req.body;
      if (!user_id || !store_name || !sector_code) {
        return res.status(400).json({ error: 'Missing required onboarding fields' });
      }

      const user = db.data.users.find(u => u.id === user_id);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      let store = db.data.stores.find(s => s.owner_id === user.id);
      const today = new Date().toISOString().split('T')[0];

      if (!store) {
        store = {
          id: `str_${Date.now()}`,
          owner_id: user.id,
          name: store_name,
          sector_code: sector_code, // 'RETAIL' | 'FNB'
          tax_code: tax_code || '',
          address: address || '',
          activation_date: today,
          established_date: today,
          created_at: new Date().toISOString()
        };
        db.data.stores.push(store);

        // Seed initial products from template
        const templates = sector_code === 'FNB' ? TEMPLATES_FNB : TEMPLATES_RETAIL;
        templates.forEach((tpl, idx) => {
          db.data.products.push({
            id: `prd_${Date.now()}_${idx}`,
            store_id: store!.id,
            name: tpl.name,
            unit: tpl.unit,
            sale_price: tpl.sale_price,
            cost_price: tpl.cost_price,
            cost_price_is_manual: true,
            cost_price_updated_at: new Date().toISOString(),
            category: tpl.category,
            emoji: tpl.emoji,
            tax_sector_code: tpl.tax_sector_code,
            is_active: true,
            sort_order: idx
          });
        });

        // Initialize default notification setting
        db.data.notification_settings.push({
          store_id: store.id,
          type: 'daily_recap',
          enabled: true,
          send_at_hour: 21
        });

        db.save();
      }

      return res.json({ store, success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async updateStore(req: Request, res: Response) {
    try {
      const { store_id, name, sector_code, tax_code, address, tax_office, established_date } = req.body;
      const store = db.data.stores.find(s => s.id === store_id);
      if (!store) {
        return res.status(404).json({ error: 'Store not found' });
      }

      if (name !== undefined) store.name = name;
      if (sector_code !== undefined) store.sector_code = sector_code;
      if (tax_code !== undefined) store.tax_code = tax_code;
      if (address !== undefined) store.address = address;
      if (tax_office !== undefined) store.tax_office = tax_office;
      if (established_date !== undefined) store.established_date = established_date;

      db.save();
      return res.json({ store, success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }
}

