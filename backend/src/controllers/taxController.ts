import { Request, Response } from 'express';
import { TaxEngine } from '../services/taxEngine.js';
import { ExportService } from '../services/exportService.js';
import { BotService } from '../services/botService.js';
import { db } from '../db/database.js';

export class TaxController {
  public static async getStatus(req: Request, res: Response) {
    try {
      const storeId = req.query.store_id as string;
      const year = req.query.year ? parseInt(req.query.year as string, 10) : new Date().getFullYear();

      if (!storeId) return res.status(400).json({ error: 'store_id is required' });

      const status = TaxEngine.calculateStatus(storeId, year);
      return res.json({ tax: status });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async getRules(req: Request, res: Response) {
    try {
      const year = req.query.year ? parseInt(req.query.year as string, 10) : new Date().getFullYear();
      const rules = TaxEngine.getRuleConfig(year);
      return res.json({ rules });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async exportLedger(req: Request, res: Response) {
    try {
      const { store_id, year, send_via_bot } = req.body;
      if (!store_id) return res.status(400).json({ error: 'store_id is required' });

      const yr = year ? parseInt(year, 10) : new Date().getFullYear();
      const buffer = await ExportService.generateS1aLedger(store_id, yr);

      const store = db.data.stores.find(s => s.id === store_id);
      const user = store ? db.data.users.find(u => u.id === store.owner_id) : null;

      if (send_via_bot && user && user.bot_chat_id) {
        await BotService.sendDocument(user.bot_chat_id, `SoDoanhThu_S1a-HKD_${yr}.xlsx`, buffer);
        return res.json({ success: true, sent_to_bot: true, message: 'Đã gửi file vào khung chat Zalo của bạn' });
      }

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=SoDoanhThu_S1a-HKD_${yr}.xlsx`);
      return res.send(buffer);
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async exportSales(req: Request, res: Response) {
    try {
      const { store_id, from_date, to_date, send_via_bot } = req.body;
      if (!store_id) return res.status(400).json({ error: 'store_id is required' });

      const from = from_date || `${new Date().getFullYear()}-01-01`;
      const to = to_date || new Date().toISOString().split('T')[0];

      const buffer = await ExportService.generateSalesDetail(store_id, from, to);

      const store = db.data.stores.find(s => s.id === store_id);
      const user = store ? db.data.users.find(u => u.id === store.owner_id) : null;

      if (send_via_bot && user && user.bot_chat_id) {
        await BotService.sendDocument(user.bot_chat_id, `ChiTietBanHang_${from}_${to}.xlsx`, buffer);
        return res.json({ success: true, sent_to_bot: true, message: 'Đã gửi file vào khung chat Zalo của bạn' });
      }

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=ChiTietBanHang_${from}_${to}.xlsx`);
      return res.send(buffer);
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async exportDeclaration(req: Request, res: Response) {
    try {
      const { store_id, year, send_via_bot } = req.body;
      if (!store_id) return res.status(400).json({ error: 'store_id is required' });

      const yr = year ? parseInt(year, 10) : new Date().getFullYear();
      const buffer = await ExportService.generateDeclarationPdf(store_id, yr);

      const store = db.data.stores.find(s => s.id === store_id);
      const user = store ? db.data.users.find(u => u.id === store.owner_id) : null;

      if (send_via_bot && user && user.bot_chat_id) {
        await BotService.sendDocument(user.bot_chat_id, `ToKhai_01-TKN-CNKD_${yr}.pdf`, buffer);
        return res.json({ success: true, sent_to_bot: true, message: 'Đã gửi file vào khung chat Zalo của bạn' });
      }

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=ToKhai_01-TKN-CNKD_${yr}.pdf`);
      return res.send(buffer);
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }
}

