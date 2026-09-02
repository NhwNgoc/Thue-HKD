import cron from 'node-cron';
import { db } from '../db/database.js';
import { TaxEngine } from '../services/taxEngine.js';
import { BotService } from '../services/botService.js';

export function startCronJobs() {
  console.log('⏰ Starting background cron scheduler...');

  // Run everyday at 21:00 (0 21 * * *)
  cron.schedule('0 21 * * *', async () => {
    console.log('[Cron] Running 21:00 Daily Recap job...');
    const today = new Date().toISOString().split('T')[0];
    const year = new Date().getFullYear();

    for (const store of db.data.stores) {
      const setting = db.data.notification_settings.find(s => s.store_id === store.id && s.type === 'daily_recap');
      if (setting && setting.enabled === false) continue;

      const user = db.data.users.find(u => u.id === store.owner_id);
      if (!user || !user.bot_chat_id) continue;

      const orders = db.data.sales_orders.filter(o => o.store_id === store.id && o.order_date === today && !o.deleted_at);
      const total = orders.reduce((s, o) => s + o.total_amount, 0);
      const cost = orders.reduce((s, o) => s + (o.cost_amount || 0), 0);
      const profit = total - cost;

      const tax = TaxEngine.calculateStatus(store.id, year);

      const msg = `🏪 **${store.name}** — ${today}\n\n💰 Doanh thu: **${total.toLocaleString('vi-VN')} đ**\n🧾 Số đơn: **${orders.length}**\n💵 Lãi gộp ước tính: **~${profit.toLocaleString('vi-VN')} đ**\n\n📊 Doanh thu năm ${year}: **${tax.revenue_ytd.toLocaleString('vi-VN')} đ** (${tax.pct_of_threshold}% ngưỡng 1 tỷ)\nTrạng thái: **${tax.status_label}**\n\n(Số liệu tham khảo, không thay thế kê khai chính thức)`;

      await BotService.sendMessage(user.bot_chat_id, msg);

      db.data.notification_logs.push({
        id: `notif_${Date.now()}`,
        store_id: store.id,
        type: 'daily_recap',
        payload: { date: today, revenue: total },
        scheduled_at: new Date().toISOString(),
        sent_at: new Date().toISOString(),
        status: 'sent'
      });
    }

    db.save();
  });
}

