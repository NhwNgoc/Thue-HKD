import { Request, Response } from 'express';
import { TaxEngine } from '../services/taxEngine.js';
import { ExportService } from '../services/exportService.js';
import { BotService } from '../services/botService.js';
import { FileStore } from '../services/fileStore.js';
import { db } from '../db/database.js';

const XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function publicFileUrl(req: Request, fileName: string, buffer: Buffer, contentType: string): string {
  const token = FileStore.save(fileName, buffer, contentType);
  return `${req.protocol}://${req.get('host')}/api/files/${token}`;
}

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

      const fileName = `SoDoanhThu_S1a-HKD_${yr}.xlsx`;

      if (send_via_bot && user && user.bot_chat_id) {
        const fileUrl = publicFileUrl(req, fileName, buffer, XLSX_CONTENT_TYPE);
        await BotService.sendDocument(user.bot_chat_id, fileName, fileUrl);
        return res.json({ success: true, sent_to_bot: true, message: 'Đã gửi link tải file vào khung chat Zalo của bạn' });
      }

      res.setHeader('Content-Type', XLSX_CONTENT_TYPE);
      res.setHeader('Content-Disposition', `attachment; filename=${fileName}`);
      return res.send(buffer);
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async exportOrderList(req: Request, res: Response) {
    try {
      const { store_id } = req.body;
      if (!store_id) return res.status(400).json({ error: 'store_id is required' });

      const buffer = await ExportService.generateOrderList(store_id);

      const store = db.data.stores.find(s => s.id === store_id);
      const user = store ? db.data.users.find(u => u.id === store.owner_id) : null;
      const fileName = `DanhSachDonHang_${store ? store.name : store_id}.xlsx`;

      // Host the file so it has a real, clickable download URL: used both for the
      // browser's own download and as the link shared in the Zalo Bot message
      // (the Bot API's sendMessage cannot attach files, only text - see botService.sendDocument).
      const fileUrl = publicFileUrl(req, fileName, buffer, XLSX_CONTENT_TYPE);

      let sentToBot = false;
      if (user && user.bot_chat_id) {
        sentToBot = await BotService.sendDocument(user.bot_chat_id, fileName, fileUrl);
      }

      return res.json({ success: true, file_url: fileUrl, file_name: fileName, sent_to_bot: sentToBot });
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

      const fileName = `ChiTietBanHang_${from}_${to}.xlsx`;

      if (send_via_bot && user && user.bot_chat_id) {
        const fileUrl = publicFileUrl(req, fileName, buffer, XLSX_CONTENT_TYPE);
        await BotService.sendDocument(user.bot_chat_id, fileName, fileUrl);
        return res.json({ success: true, sent_to_bot: true, message: 'Đã gửi link tải file vào khung chat Zalo của bạn' });
      }

      res.setHeader('Content-Type', XLSX_CONTENT_TYPE);
      res.setHeader('Content-Disposition', `attachment; filename=${fileName}`);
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

      const fileName = `ToKhai_01-TKN-CNKD_${yr}.pdf`;

      if (send_via_bot && user && user.bot_chat_id) {
        const fileUrl = publicFileUrl(req, fileName, buffer, 'application/pdf');
        await BotService.sendDocument(user.bot_chat_id, fileName, fileUrl);
        return res.json({ success: true, sent_to_bot: true, message: 'Đã gửi link tải file vào khung chat Zalo của bạn' });
      }

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=${fileName}`);
      return res.send(buffer);
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }
}

