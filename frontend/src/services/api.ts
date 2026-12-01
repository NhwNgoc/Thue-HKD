import { User, Store, Product, SalesOrder, PurchaseOrder, TaxStatusResult, ReportSummary } from '../types';

const API_BASE = '/api';

export const api = {
  // Session & Onboarding
  async getSession(token?: string): Promise<{ user: User; store: Store | null; needs_onboarding: boolean }> {
    const res = await fetch(`${API_BASE}/auth/session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token || 'zalo_user_demo_01'}`
      }
    });
    if (!res.ok) throw new Error('Không thể kết nối máy chủ');
    return res.json();
  },

  async completeOnboarding(data: {
    user_id: string;
    store_name: string;
    sector_code: string;
    tax_code?: string;
    address?: string;
  }): Promise<{ store: Store }> {
    const res = await fetch(`${API_BASE}/auth/onboarding`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('Lỗi hoàn tất khởi tạo');
    return res.json();
  },

  async updateStore(data: Partial<Store> & { store_id: string }): Promise<{ store: Store }> {
    const res = await fetch(`${API_BASE}/store`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('Lỗi cập nhật thông tin cửa hàng');
    return res.json();
  },

  // Products
  async getProducts(storeId: string): Promise<Product[]> {
    const res = await fetch(`${API_BASE}/products?store_id=${storeId}`);
    if (!res.ok) throw new Error('Lỗi tải danh mục sản phẩm');
    const data = await res.json();
    return data.products;
  },

  async createProduct(product: Partial<Product> & { store_id: string }): Promise<Product> {
    const res = await fetch(`${API_BASE}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(product)
    });
    if (!res.ok) throw new Error('Lỗi tạo sản phẩm');
    const data = await res.json();
    return data.product;
  },

  async updateProduct(id: string, partial: Partial<Product>): Promise<Product> {
    const res = await fetch(`${API_BASE}/products/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(partial)
    });
    if (!res.ok) throw new Error('Lỗi cập nhật sản phẩm');
    const data = await res.json();
    return data.product;
  },

  async deleteProduct(id: string): Promise<boolean> {
    const res = await fetch(`${API_BASE}/products/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Lỗi xóa sản phẩm');
    return true;
  },

  // Sales Orders
  async createOrder(order: {
    store_id: string;
    client_uuid: string;
    order_date?: string;
    total_amount: number;
    payment_method: string;
    source: 'quick' | 'detail' | 'voice';
    items?: any[];
    voice_transcript?: string;
    note?: string;
  }): Promise<{ order: SalesOrder; duplicate?: boolean }> {
    const res = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Lỗi lưu đơn hàng');
    }
    return res.json();
  },

  async getOrders(storeId: string, from?: string, to?: string): Promise<SalesOrder[]> {
    let url = `${API_BASE}/orders?store_id=${storeId}`;
    if (from) url += `&from=${from}`;
    if (to) url += `&to=${to}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Lỗi tải danh sách đơn');
    const data = await res.json();
    return data.orders;
  },

  async deleteOrder(id: string): Promise<boolean> {
    const res = await fetch(`${API_BASE}/orders/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Lỗi xóa/hoàn tác đơn');
    return true;
  },

  async parseVoice(storeId: string, audioBlob?: Blob, transcript?: string): Promise<any> {
    const formData = new FormData();
    formData.append('store_id', storeId);
    if (transcript) formData.append('transcript', transcript);
    if (audioBlob) formData.append('audio', audioBlob, 'record.mp3');

    const res = await fetch(`${API_BASE}/orders/voice`, {
      method: 'POST',
      body: formData
    });
    if (!res.ok) throw new Error('Lỗi nhận diện giọng nói');
    const data = await res.json();
    return data.draft;
  },

  // Purchases & OCR
  async parseInvoiceOcr(storeId: string, imageBlob: Blob): Promise<any> {
    const formData = new FormData();
    formData.append('store_id', storeId);
    formData.append('image', imageBlob, 'invoice.jpg');

    const res = await fetch(`${API_BASE}/purchases/ocr`, {
      method: 'POST',
      body: formData
    });
    if (!res.ok) throw new Error('Lỗi phân tích hóa đơn');
    const data = await res.json();
    return data.draft;
  },

  async createPurchase(purchaseData: any): Promise<PurchaseOrder> {
    const res = await fetch(`${API_BASE}/purchases`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(purchaseData)
    });
    if (!res.ok) throw new Error('Lỗi lưu phiếu nhập hàng');
    const data = await res.json();
    return data.purchase;
  },

  async getPurchases(storeId: string): Promise<PurchaseOrder[]> {
    const res = await fetch(`${API_BASE}/purchases?store_id=${storeId}`);
    if (!res.ok) throw new Error('Lỗi tải lịch sử nhập hàng');
    const data = await res.json();
    return data.purchases;
  },

  // Reports & Tax
  async getSummary(storeId: string): Promise<ReportSummary> {
    const res = await fetch(`${API_BASE}/reports/summary?store_id=${storeId}`);
    if (!res.ok) throw new Error('Lỗi tải báo cáo tổng quan');
    return res.json();
  },

  async getCharts(storeId: string): Promise<any> {
    const res = await fetch(`${API_BASE}/reports/chart?store_id=${storeId}`);
    if (!res.ok) throw new Error('Lỗi tải biểu đồ');
    return res.json();
  },

  async getTaxStatus(storeId: string, year?: number): Promise<TaxStatusResult> {
    const yr = year || new Date().getFullYear();
    const res = await fetch(`${API_BASE}/tax/status?store_id=${storeId}&year=${yr}`);
    if (!res.ok) throw new Error('Lỗi tải trạng thái thuế');
    const data = await res.json();
    return data.tax;
  },

  async exportLedger(storeId: string, year: number, sendViaBot: boolean): Promise<any> {
    const res = await fetch(`${API_BASE}/export/ledger`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ store_id: storeId, year, send_via_bot: sendViaBot })
    });
    if (!res.ok) throw new Error('Lỗi xuất sổ doanh thu');
    if (sendViaBot) return res.json();
    return res.blob();
  },

  async exportOrderList(storeId: string): Promise<{ file_url: string; file_name: string; sent_to_bot: boolean }> {
    const res = await fetch(`${API_BASE}/export/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ store_id: storeId })
    });
    if (!res.ok) throw new Error('Lỗi xuất danh sách đơn hàng');
    return res.json();
  },

  async exportDeclaration(storeId: string, year: number, sendViaBot: boolean): Promise<any> {
    const res = await fetch(`${API_BASE}/export/declaration`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ store_id: storeId, year, send_via_bot: sendViaBot })
    });
    if (!res.ok) throw new Error('Lỗi xuất tờ khai thuế');
    if (sendViaBot) return res.json();
    return res.blob();
  },

  async exportSales(storeId: string, from: string, to: string, sendViaBot: boolean): Promise<any> {
    const res = await fetch(`${API_BASE}/export/sales`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ store_id: storeId, from_date: from, to_date: to, send_via_bot: sendViaBot })
    });
    if (!res.ok) throw new Error('Lỗi xuất chi tiết bán hàng');
    if (sendViaBot) return res.json();
    return res.blob();
  },

  // Zalo Bot
  async pairBot(userId: string): Promise<{ code: string; expires_at: string }> {
    const res = await fetch(`${API_BASE}/bot/pair`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: userId })
    });
    if (!res.ok) throw new Error('Lỗi tạo mã ghép bot');
    return res.json();
  },

  async getBotStatus(userId: string): Promise<{ linked: boolean; bot_chat_id: string | null }> {
    const res = await fetch(`${API_BASE}/bot/status?user_id=${userId}`);
    if (!res.ok) throw new Error('Lỗi kiểm tra trạng thái bot');
    return res.json();
  },

  async updateNotification(storeId: string, type: string, enabled: boolean, sendAtHour?: number): Promise<any> {
    const res = await fetch(`${API_BASE}/notifications`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ store_id: storeId, type, enabled, send_at_hour: sendAtHour })
    });
    if (!res.ok) throw new Error('Lỗi cập nhật thông báo');
    return res.json();
  },

  // Guides
  async getGuideArticles(): Promise<any[]> {
    const res = await fetch(`${API_BASE}/content/guide`);
    if (!res.ok) throw new Error('Lỗi tải cẩm nang');
    const data = await res.json();
    return data.articles;
  },

  // Account Wipe
  async wipeAccount(userId: string): Promise<boolean> {
    const res = await fetch(`${API_BASE}/account`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: userId })
    });
    if (!res.ok) throw new Error('Lỗi xóa tài khoản');
    return true;
  }
};

