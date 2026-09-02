import { Request, Response } from 'express';
import { db } from '../db/database.js';
import { BotService } from '../services/botService.js';

export class BotController {
  public static async generatePairCode(req: Request, res: Response) {
    try {
      const { user_id } = req.body;
      if (!user_id) return res.status(400).json({ error: 'user_id is required' });

      const pairing = BotService.generatePairingCode(user_id);
      return res.json(pairing);
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async getBotStatus(req: Request, res: Response) {
    try {
      const userId = req.query.user_id as string;
      if (!userId) return res.status(400).json({ error: 'user_id is required' });

      const user = db.data.users.find(u => u.id === userId);
      return res.json({
        linked: !!(user && user.bot_chat_id),
        bot_chat_id: user?.bot_chat_id || null,
        bot_linked_at: user?.bot_linked_at || null
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async handleWebhook(req: Request, res: Response) {
    try {
      const body = req.body || {};
      
      // Support various Zalo Bot & OA payload structures
      const incomingText = 
        body.text ||
        body.message?.text ||
        body.content ||
        '';

      const chatId = 
        body.chat_id ||
        body.sender?.id ||
        body.message?.chat?.id ||
        body.message?.chat_id ||
        body.from?.id ||
        body.user_id_by_app ||
        '';

      if (!incomingText || !chatId) {
        return res.json({ status: 'ok', message: 'No text or chat_id found in payload', payload: body });
      }

      const result = await BotService.handleWebhookMessage(String(chatId), incomingText);

      // Also dispatch direct reply via API if token is configured
      if (result.reply) {
        await BotService.sendMessage(String(chatId), result.reply);
      }

      return res.json({ status: 'ok', reply: result.reply });
    } catch (err: any) {
      console.error('Webhook processing error:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  public static async updateNotificationSettings(req: Request, res: Response) {
    try {
      const { store_id, type, enabled, send_at_hour } = req.body;
      if (!store_id || !type) return res.status(400).json({ error: 'Missing parameters' });

      let setting = db.data.notification_settings.find(n => n.store_id === store_id && n.type === type);
      if (!setting) {
        setting = {
          store_id,
          type,
          enabled: enabled !== undefined ? enabled : true,
          send_at_hour: send_at_hour || 21
        };
        db.data.notification_settings.push(setting);
      } else {
        if (enabled !== undefined) setting.enabled = enabled;
        if (send_at_hour !== undefined) setting.send_at_hour = send_at_hour;
      }

      db.save();
      return res.json({ success: true, setting });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async wipeAccountData(req: Request, res: Response) {
    try {
      const { user_id } = req.body;
      const user = db.data.users.find(u => u.id === user_id);
      if (!user) return res.status(404).json({ error: 'User not found' });

      const store = db.data.stores.find(s => s.owner_id === user.id);
      if (store) {
        // Delete store data
        db.data.sales_orders = db.data.sales_orders.filter(o => o.store_id !== store.id);
        db.data.sales_items = db.data.sales_items.filter(i => {
          const ord = db.data.sales_orders.find(o => o.id === i.order_id);
          return !!ord;
        });
        db.data.purchase_orders = db.data.purchase_orders.filter(p => p.store_id !== store.id);
        db.data.products = db.data.products.filter(p => p.store_id !== store.id);
        db.data.notification_settings = db.data.notification_settings.filter(n => n.store_id !== store.id);
        db.data.stores = db.data.stores.filter(s => s.id !== store.id);
      }

      db.data.users = db.data.users.filter(u => u.id !== user_id);
      db.save();

      return res.json({ success: true, message: 'Đã xóa toàn bộ dữ liệu tài khoản' });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }
}

