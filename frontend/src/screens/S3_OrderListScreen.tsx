import React, { useState } from 'react';
import { SalesOrder, Store } from '../types';
import { api } from '../services/api';
import { Calendar, Trash2, Edit2, ArrowLeft, Banknote, Landmark, Wallet, Mic, Zap, List } from 'lucide-react';

interface OrderListScreenProps {
  store: Store;
  orders: SalesOrder[];
  onBack: () => void;
  onOrderDeleted: (orderId: string) => void;
  onOrderUpdated: (order: SalesOrder) => void;
}

export const OrderListScreen: React.FC<OrderListScreenProps> = ({
  store,
  orders,
  onBack,
  onOrderDeleted,
  onOrderUpdated
}) => {
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [editingOrder, setEditingOrder] = useState<SalesOrder | null>(null);
  const [editAmount, setEditAmount] = useState<string>('');
  const [editNote, setEditNote] = useState<string>('');

  const filteredOrders = orders.filter(o => {
    if (startDate && o.order_date < startDate) return false;
    if (endDate && o.order_date > endDate) return false;
    return true;
  });

  // Group orders by date
  const groupedOrders: Record<string, SalesOrder[]> = {};
  for (const o of filteredOrders) {
    if (!groupedOrders[o.order_date]) {
      groupedOrders[o.order_date] = [];
    }
    groupedOrders[o.order_date].push(o);
  }

  const handleDelete = async (orderId: string) => {
    if (!confirm('Bạn có chắc muốn xóa đơn này?')) return;
    try {
      await api.deleteOrder(orderId);
      onOrderDeleted(orderId);
    } catch (err) {
      alert('Lỗi xóa đơn');
    }
  };

  const handleStartEdit = (order: SalesOrder) => {
    setEditingOrder(order);
    setEditAmount(order.total_amount.toString());
    setEditNote(order.note || '');
  };

  const handleSaveEdit = async () => {
    if (!editingOrder) return;
    try {
      const res = await api.createOrder({
        store_id: store.id,
        client_uuid: editingOrder.client_uuid,
        order_date: editingOrder.order_date,
        total_amount: Number(editAmount),
        payment_method: editingOrder.payment_method,
        source: editingOrder.source,
        note: editNote
      });
      // Update local state
      onOrderUpdated({ ...editingOrder, total_amount: Number(editAmount), note: editNote });
      setEditingOrder(null);
    } catch (err) {
      alert('Lỗi cập nhật đơn');
    }
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split('T')[0];

  const formatDateLabel = (dateStr: string) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    const date = new Date(y, (m || 1) - 1, d || 1);
    const weekdays = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
    const dd = String(date.getDate()).padStart(2, '0');
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    return `${weekdays[date.getDay()]}, ${dd}/${mm}/${date.getFullYear()}`;
  };

  return (
    <div className="flex flex-col h-[calc(100vh-60px)] pb-14 bg-slate-50">
      {/* Top Bar */}
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between shadow-xs shrink-0">
        <button onClick={onBack} className="p-1 rounded-xl text-slate-600 hover:bg-slate-100 flex items-center space-x-1 font-bold text-xs">
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại</span>
        </button>
        <h2 className="font-extrabold text-sm text-slate-800">Lịch sử bán hàng ({orders.length} đơn)</h2>
        <div className="w-8" />
      </div>

      {/* Date Range Filter */}
      <div className="p-3 shrink-0">
        <div className="flex items-center space-x-2">
          <div className="relative flex-1">
            <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              max={endDate || undefined}
              className="w-full pl-8 pr-2 py-2 text-xs rounded-2xl bg-white border border-slate-200 focus:outline-none focus:ring-1 focus:ring-zalo-blue shadow-xs"
            />
          </div>
          <span className="text-xs text-slate-400 font-bold shrink-0">-</span>
          <div className="relative flex-1">
            <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              min={startDate || undefined}
              className="w-full pl-8 pr-2 py-2 text-xs rounded-2xl bg-white border border-slate-200 focus:outline-none focus:ring-1 focus:ring-zalo-blue shadow-xs"
            />
          </div>
          {(startDate || endDate) && (
            <button
              onClick={() => { setStartDate(''); setEndDate(''); }}
              className="text-[10px] text-slate-400 font-bold px-1 shrink-0 hover:text-slate-600"
            >
              Xóa
            </button>
          )}
        </div>
      </div>

      {/* Orders List */}
      <div className="flex-1 overflow-y-auto px-3 space-y-4">
        {Object.keys(groupedOrders).length === 0 ? (
          <div className="text-center py-12 text-slate-400 text-xs">
            Chưa có đơn hàng nào được ghi nhận.
          </div>
        ) : (
          Object.keys(groupedOrders).sort((a, b) => b.localeCompare(a)).map(dateStr => {
            const dateOrders = groupedOrders[dateStr];
            const dateTotal = dateOrders.reduce((s, o) => s + o.total_amount, 0);
            const dateLabel = dateStr === todayStr ? 'Hôm nay' : (dateStr === yesterdayStr ? 'Hôm qua' : formatDateLabel(dateStr));

            return (
              <div key={dateStr} className="bg-white rounded-3xl border border-slate-200/80 p-3 shadow-xs">
                {/* Date Header */}
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                  <div className="flex items-center space-x-1.5 font-bold text-xs text-slate-700">
                    <Calendar className="w-3.5 h-3.5 text-zalo-blue" />
                    <span>{dateLabel} ({dateOrders.length} đơn)</span>
                  </div>
                  <span className="text-xs font-black text-slate-900">
                    {dateTotal.toLocaleString('vi-VN')} đ
                  </span>
                </div>

                {/* Date Orders */}
                <div className="divide-y divide-slate-100">
                  {dateOrders.map(order => (
                    <div key={order.id} className="py-2.5 flex items-center justify-between">
                      <div className="flex items-center space-x-2.5">
                        <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600 text-xs shrink-0">
                          {order.source === 'voice' ? (
                            <Mic className="w-4 h-4 text-amber-600" />
                          ) : order.source === 'detail' ? (
                            <List className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Zap className="w-4 h-4 text-zalo-blue" />
                          )}
                        </div>
                        <div>
                          <div className="text-xs font-black text-slate-800">
                            {order.total_amount.toLocaleString('vi-VN')} đ
                          </div>
                          <div className="text-[10px] text-slate-400 flex items-center space-x-1.5">
                            <span>{order.order_time || '00:00'}</span>
                            <span>•</span>
                            <span>{order.payment_method === 'transfer' ? 'CK' : (order.payment_method === 'wallet' ? 'Ví' : 'Tiền mặt')}</span>
                            {order.voice_transcript && (
                              <span className="italic text-amber-700 truncate max-w-[120px]">
                                "{order.voice_transcript}"
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-1">
                        <button
                          onClick={() => handleStartEdit(order)}
                          className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(order.id)}
                          className="p-1.5 text-rose-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Edit Order Modal */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-5 max-w-sm w-full shadow-2xl">
            <h3 className="font-bold text-slate-800 text-sm mb-3">Chỉnh sửa đơn hàng</h3>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-slate-500 font-bold block mb-1">Số tiền (VNĐ):</label>
                <input
                  type="number"
                  value={editAmount}
                  onChange={e => setEditAmount(e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl font-bold text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-slate-500 font-bold block mb-1">Ghi chú:</label>
                <input
                  type="text"
                  value={editNote}
                  onChange={e => setEditNote(e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl text-xs"
                />
              </div>
              <div className="flex space-x-2 pt-2">
                <button
                  onClick={() => setEditingOrder(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
                >
                  Hủy
                </button>
                <button
                  onClick={handleSaveEdit}
                  className="flex-1 py-2.5 rounded-xl bg-zalo-blue text-white text-xs font-bold shadow-md"
                >
                  Cập nhật
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

