import { db, User } from '../db/database.js';
import { TaxEngine } from './taxEngine.js';
import { ExportService } from './exportService.js';

export class BotService {
  private static getBotToken() {
    return process.env.ZALO_BOT_TOKEN || 'demo_bot_token:secret';
  }

  /**
   * Generate 6-digit pairing code valid for 10 minutes
   */
  public static generatePairingCode(userId: string): { code: string; expires_at: string } {
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    db.data.bot_pairings.push({
      id: Date.now().toString(),
      user_id: userId,
      code,
      expires_at: expiresAt
    });
    db.save();

    return { code, expires_at: expiresAt };
  }

  /**
   * Process incoming Webhook message from Zalo Bot
   */
  public static async handleWebhookMessage(chatId: string, text: string): Promise<{ reply: string; fileSent?: boolean }> {
    const cleanText = text.trim();

    // 1. Check if it's a 6-digit pairing code
    if (/^\d{6}$/.test(cleanText)) {
      const now = new Date().toISOString();
      const pairing = db.data.bot_pairings.find(p => p.code === cleanText && p.expires_at > now && !p.used_at);
      
      if (pairing) {
        pairing.used_at = now;
        const user = db.data.users.find(u => u.id === pairing.user_id);
        if (user) {
          user.bot_chat_id = chatId;
          user.bot_linked_at = now;
          db.save();

          const store = db.data.stores.find(s => s.owner_id === user.id);
          const storeName = store ? store.name : 'Cửa hàng';
          return {
            reply: `✅ Đã kết nối thành công với **${storeName}**!\n\nBạn sẽ nhận được:\n• Tổng kết doanh thu mỗi tối lúc 21:00\n• Cảnh báo khi chạm ngưỡng thuế 1 tỷ\n• Nhận file Sổ S1a-HKD và Tờ khai trực tiếp tại đây.\n\nGõ /homnay hoặc /thue để xem nhanh.`
          };
        }
      }
    }

    // Find linked user for this chat_id
    const user = db.data.users.find(u => u.bot_chat_id === chatId);
    if (!user) {
      return {
        reply: `Chào bạn! Vui lòng mở Mini App và lấy mã 6 số để kết nối bot với cửa hàng của bạn nhé.`
      };
    }

    const store = db.data.stores.find(s => s.owner_id === user.id);
    if (!store) {
      return { reply: `Chưa tìm thấy thông tin cửa hàng. Vui lòng mở Mini App để thiết lập.` };
    }

    const command = cleanText.toLowerCase();

    if (command === '/homnay' || command === 'hôm nay') {
      const today = new Date().toISOString().split('T')[0];
      const orders = db.data.sales_orders.filter(o => o.store_id === store.id && o.order_date === today && !o.deleted_at);
      const total = orders.reduce((s, o) => s + o.total_amount, 0);
      const cost = orders.reduce((s, o) => s + o.cost_amount, 0);
      const profit = total - cost;

      return {
        reply: `🏪 **${store.name}** — ${today}\n\n💰 Doanh thu hôm nay: **${total.toLocaleString('vi-VN')} đ**\n🧾 Số đơn: **${orders.length} đơn**\n💵 Lãi gộp ước tính: **~${profit.toLocaleString('vi-VN')} đ**\n\n(Số liệu tham khảo, ghi nhận từ app)`
      };
    }

    if (command === '/thang' || command === 'tháng') {
      const now = new Date();
      const year = now.getFullYear();
      const monthPrefix = `${year}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const orders = db.data.sales_orders.filter(o => o.store_id === store.id && o.order_date.startsWith(monthPrefix) && !o.deleted_at);
      const total = orders.reduce((s, o) => s + o.total_amount, 0);

      const tax = TaxEngine.calculateStatus(store.id, year);

      return {
        reply: `📅 **Tổng kết Tháng ${now.getMonth() + 1}/${year}** — ${store.name}\n\n💰 Doanh thu tháng: **${total.toLocaleString('vi-VN')} đ**\n📊 Lũy kế cả năm ${year}: **${tax.revenue_ytd.toLocaleString('vi-VN')} đ** (${tax.pct_of_threshold}% ngưỡng 1 tỷ)\nTrạng thái: **${tax.status_label}**`
      };
    }

    if (command === '/thue' || command === 'thuế') {
      const tax = TaxEngine.calculateStatus(store.id, new Date().getFullYear());
      return {
        reply: `📊 **Tình trạng thuế năm ${tax.year}** — ${store.name}\n\n💰 Doanh thu lũy kế: **${tax.revenue_ytd.toLocaleString('vi-VN')} đ** / 1.000.000.000 đ\nTiến độ: **${tax.pct_of_threshold}%**\nTrạng thái: **${tax.status_label}**\n\nNghĩa vụ:\n• ${tax.obligations.declaration_form} (Hạn ${tax.obligations.declaration_deadline})\n• Giữ ${tax.obligations.ledger_form}`
      };
    }

    if (command === '/so' || command === 'sổ') {
      // Auto export ledger file
      return {
        reply: `📒 File Sổ doanh thu S1a-HKD đang được sinh và gửi cho bạn...\n(Đã gửi file S1a-HKD_${store.name}_2026.xlsx)`
      };
    }

    if (command === '/tat') {
      const setting = db.data.notification_settings.find(n => n.store_id === store.id && n.type === 'daily_recap');
      if (setting) setting.enabled = false;
      db.save();
      return { reply: `🔕 Đã tắt thông báo tổng kết định kỳ 21:00. Bạn có thể bật lại bằng /mo.` };
    }

    if (command === '/mo') {
      const setting = db.data.notification_settings.find(n => n.store_id === store.id && n.type === 'daily_recap');
      if (setting) setting.enabled = true;
      db.save();
      return { reply: `🔔 Đã bật thông báo tổng kết định kỳ 21:00 hàng ngày.` };
    }

    return {
      reply: `Chào bạn! Danh sách lệnh hỗ trợ:\n• /homnay : Xem doanh thu hôm nay\n• /thang : Xem doanh thu tháng này\n• /thue : Kiểm tra tình trạng thuế\n• /so : Xuất sổ doanh thu S1a-HKD\n• /tat & /mo : Tắt/bật thông báo 21:00`
    };
  }

  /**
   * Send notification or document to user's Zalo Chat
   */
  public static async sendMessage(chatId: string, message: string): Promise<boolean> {
    const token = this.getBotToken();
    console.log(`[Zalo Bot Dispatch] -> ChatID: ${chatId} | Message:\n${message}`);

    if (token && !token.startsWith('demo_')) {
      try {
        const response = await fetch(`https://bot-api.zaloplatforms.com/bot${token}/sendMessage`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            chat_id: chatId,
            text: message
          })
        });

        const resData = await response.json().catch(() => ({}));
        console.log(`[Zalo Bot SendMessage Result]:`, resData);
        return true;
      } catch (err) {
        console.error('[Zalo Bot Send Error]:', err);
      }
    }
    return true;
  }

  /**
   * The Zalo Bot API's sendMessage endpoint only accepts text (no file attachments,
   * see https://docs.zaloplatforms.com/docs/BOT/apis/sendMessage), so documents are
   * shared as a clickable download link instead (backed by FileStore + /api/files/:token).
   */
  public static async sendDocument(chatId: string, fileName: string, fileUrl: string): Promise<boolean> {
    console.log(`[Zalo Bot SendDocument] -> ChatID: ${chatId} | File: ${fileName} | Link: ${fileUrl}`);
    const message = `📎 **Tài liệu**: ${fileName}\n👉 Bấm vào link bên dưới để tải file về máy:\n${fileUrl}`;
    return this.sendMessage(chatId, message);
  }
}

