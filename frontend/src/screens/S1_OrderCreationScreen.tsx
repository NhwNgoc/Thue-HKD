import React, { useState, useEffect } from 'react';
import { Keypad } from '../components/Keypad';
import { VoiceMicModal } from '../components/VoiceMicModal';
import { Product, Store, SalesOrder } from '../types';
import { api } from '../services/api';
import { ToastMessage } from '../components/Toast';
import { Search, Plus, Minus, Trash2, ShoppingBag, Check, Zap, ListPlus } from 'lucide-react';

interface OrderCreationScreenProps {
  store: Store;
  products: Product[];
  onOrderSaved: (order: SalesOrder) => void;
  onOrderDeleted: (orderId: string) => void;
  showToast: (toast: Omit<ToastMessage, 'id'>) => void;
  onRefreshProducts: () => void;
}

export const OrderCreationScreen: React.FC<OrderCreationScreenProps> = ({
  store,
  products,
  onOrderSaved,
  onOrderDeleted,
  showToast,
  onRefreshProducts
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'quick' | 'detail'>('quick');
  const [isMicOpen, setIsMicOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Detailed order state
  const [cart, setCart] = useState<Array<{ product: Product; qty: number; salePrice: number }>>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [detailPaymentMethod, setDetailPaymentMethod] = useState<'cash' | 'transfer' | 'wallet'>('cash');

  // Retry state for quick keypad
  const [retryAmount, setRetryAmount] = useState<number | undefined>(undefined);

  // Quick order handler with Optimistic UI & Idempotency
  const handleQuickSave = async (amount: number, paymentMethod: 'cash' | 'transfer' | 'wallet', orderDate: string) => {
    const clientUuid = `uuid_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setIsLoading(true);

    const tempOrder: SalesOrder = {
      id: `temp_${Date.now()}`,
      store_id: store.id,
      client_uuid: clientUuid,
      order_date: orderDate,
      order_time: new Date().toTimeString().split(' ')[0],
      total_amount: amount,
      cost_amount: 0,
      payment_method: paymentMethod,
      source: 'quick',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    // Optimistic UI: notify parent immediately
    onOrderSaved(tempOrder);

    try {
      const res = await api.createOrder({
        store_id: store.id,
        client_uuid: clientUuid,
        order_date: orderDate,
        total_amount: amount,
        payment_method: paymentMethod,
        source: 'quick'
      });

      // Show success toast with 10s undo
      showToast({
        type: 'success',
        title: 'Đã lưu đơn hàng ✅',
        message: `${amount.toLocaleString('vi-VN')} đ · ${paymentMethod === 'transfer' ? 'Chuyển khoản' : (paymentMethod === 'wallet' ? 'Ví điện tử' : 'Tiền mặt')}`,
        undoableOrderId: res.order.id,
        onUndo: async (orderId) => {
          try {
            await api.deleteOrder(orderId);
            onOrderDeleted(orderId);
            showToast({
              type: 'info',
              title: 'Đã hoàn tác đơn hàng',
              duration: 3000
            });
          } catch (err) {
            console.error('Lỗi hoàn tác:', err);
          }
        }
      });
      setRetryAmount(undefined);
    } catch (err: any) {
      // Rollback optimistic update
      onOrderDeleted(tempOrder.id);
      setRetryAmount(amount);

      showToast({
        type: 'error',
        title: 'Chưa lưu được đơn hàng!',
        message: 'Dữ liệu được giữ nguyên trên màn hình. Bấm thử lại để gửi lại.',
        onRetry: () => handleQuickSave(amount, paymentMethod, orderDate)
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Detailed cart operations
  const addToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        return prev.map(item =>
          item.product.id === product.id ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [...prev, { product, qty: 1, salePrice: product.sale_price }];
    });
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCart(prev =>
      prev
        .map(item => {
          if (item.product.id === productId) {
            const newQty = item.qty + delta;
            return newQty > 0 ? { ...item, qty: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as Array<{ product: Product; qty: number; salePrice: number }>
    );
  };

  const handleSaveDetailOrder = async () => {
    if (cart.length === 0 || isLoading) return;

    const totalAmount = cart.reduce((sum, it) => sum + it.qty * it.salePrice, 0);
    const totalCost = cart.reduce((sum, it) => sum + it.qty * it.product.cost_price, 0);
    const clientUuid = `uuid_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const todayStr = new Date().toISOString().split('T')[0];

    const items = cart.map(it => ({
      product_id: it.product.id,
      name: it.product.name,
      qty: it.qty,
      unit_price: it.salePrice,
      amount: it.qty * it.salePrice,
      cost_price: it.product.cost_price,
      tax_sector_code: it.product.tax_sector_code
    }));

    setIsLoading(true);

    try {
      const res = await api.createOrder({
        store_id: store.id,
        client_uuid: clientUuid,
        order_date: todayStr,
        total_amount: totalAmount,
        payment_method: detailPaymentMethod,
        source: 'detail',
        items
      });

      onOrderSaved(res.order);
      setCart([]);

      showToast({
        type: 'success',
        title: 'Đã lưu đơn chi tiết ✅',
        message: `${totalAmount.toLocaleString('vi-VN')} đ (Lãi gộp ước tính ~${(totalAmount - totalCost).toLocaleString('vi-VN')} đ)`,
        undoableOrderId: res.order.id,
        onUndo: async (orderId) => {
          await api.deleteOrder(orderId);
          onOrderDeleted(orderId);
        }
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Lỗi lưu đơn hàng',
        message: err.message
      });
    } finally {
      setIsLoading(false);
    }
  };

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (p.category && p.category.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const cartTotal = cart.reduce((s, it) => s + it.qty * it.salePrice, 0);
  const cartCost = cart.reduce((s, it) => s + it.qty * it.product.cost_price, 0);
  const cartProfit = cartTotal - cartCost;

  return (
    <div className="flex flex-col flex-1 pb-20 p-2 sm:p-3 min-h-0 overflow-y-auto">
      {/* Tab Switcher: Nhanh vs Chi tiết */}
      <div className="flex bg-slate-200/80 p-1 rounded-2xl mb-2 shrink-0">
        <button
          onClick={() => setActiveSubTab('quick')}
          className={`flex-1 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5 transition ${
            activeSubTab === 'quick'
              ? 'bg-white text-zalo-blue shadow-xs'
              : 'text-slate-600 hover:text-slate-800'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>Ghi nhanh (Bàn phím & Mic)</span>
        </button>
        <button
          onClick={() => setActiveSubTab('detail')}
          className={`flex-1 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5 transition ${
            activeSubTab === 'detail'
              ? 'bg-white text-zalo-blue shadow-xs'
              : 'text-slate-600 hover:text-slate-800'
          }`}
        >
          <ListPlus className="w-3.5 h-3.5" />
          <span>Chi tiết (Lãi gộp ⭐)</span>
        </button>
      </div>

      {/* Tab Content */}
      {activeSubTab === 'quick' ? (
        <div className="flex-1 flex flex-col min-h-0">
          <Keypad
            onSave={handleQuickSave}
            onOpenMic={() => setIsMicOpen(true)}
            isLoading={isLoading}
            retryAmount={retryAmount}
          />
        </div>
      ) : (
        /* Detailed Tab */
        <div className="flex-1 flex flex-col min-h-0 bg-white rounded-3xl border border-slate-200/80 p-3 shadow-xs">
          {/* Search bar */}
          <div className="relative mb-2.5 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Tìm sản phẩm / món ăn..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-1 focus:ring-zalo-blue"
            />
          </div>

          {/* Product Grid */}
          <div className="flex-1 overflow-y-auto grid grid-cols-2 gap-2 mb-3 min-h-[140px]">
            {filteredProducts.map(prod => {
              const inCart = cart.find(c => c.product.id === prod.id);
              return (
                <button
                  key={prod.id}
                  onClick={() => addToCart(prod)}
                  className={`p-2.5 rounded-2xl border text-left transition flex flex-col justify-between active:scale-95 ${
                    inCart
                      ? 'border-zalo-blue bg-blue-50/40 shadow-xs'
                      : 'border-slate-100 bg-slate-50 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <span className="text-xl">{prod.emoji || '📦'}</span>
                    {inCart && (
                      <span className="w-5 h-5 rounded-full bg-zalo-blue text-white text-[10px] font-extrabold flex items-center justify-center">
                        {inCart.qty}
                      </span>
                    )}
                  </div>
                  <div className="mt-1">
                    <div className="font-bold text-xs text-slate-800 line-clamp-1">{prod.name}</div>
                    <div className="text-[11px] font-extrabold text-slate-600 mt-0.5">
                      {prod.sale_price.toLocaleString('vi-VN')} đ
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Cart & Checkout Footer */}
          <div className="border-t border-slate-100 pt-2 shrink-0">
            {cart.length > 0 ? (
              <div>
                <div className="max-h-24 overflow-y-auto space-y-1 mb-2">
                  {cart.map(item => (
                    <div key={item.product.id} className="flex items-center justify-between text-xs py-0.5">
                      <span className="truncate max-w-[130px] font-semibold text-slate-700">{item.product.name}</span>
                      <div className="flex items-center space-x-1.5">
                        <button onClick={() => updateCartQty(item.product.id, -1)} className="p-0.5 rounded-md bg-slate-100 hover:bg-slate-200">
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="font-bold text-xs w-4 text-center">{item.qty}</span>
                        <button onClick={() => updateCartQty(item.product.id, 1)} className="p-0.5 rounded-md bg-slate-100 hover:bg-slate-200">
                          <Plus className="w-3 h-3" />
                        </button>
                        <span className="font-bold text-slate-800 ml-1">{(item.qty * item.salePrice).toLocaleString('vi-VN')}đ</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between mb-2">
                  <div className="text-xs">
                    <span className="text-slate-400">Tổng: </span>
                    <span className="font-black text-sm text-slate-900">{cartTotal.toLocaleString('vi-VN')} đ</span>
                    <span className="text-[10px] text-emerald-600 font-bold ml-1.5">(Lãi ~{cartProfit.toLocaleString('vi-VN')}đ)</span>
                  </div>
                  <div className="flex space-x-1">
                    {(['cash', 'transfer', 'wallet'] as const).map(p => (
                      <button
                        key={p}
                        onClick={() => setDetailPaymentMethod(p)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          detailPaymentMethod === p ? 'bg-zalo-blue text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {p === 'cash' ? 'Mặt' : (p === 'transfer' ? 'CK' : 'Ví')}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={handleSaveDetailOrder}
                  disabled={isLoading}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-black text-xs rounded-xl flex items-center justify-center space-x-1.5 shadow-md transition"
                >
                  <Check className="w-4 h-4" />
                  <span>LƯU ĐƠN CHI TIẾT ({cartTotal.toLocaleString('vi-VN')} đ)</span>
                </button>
              </div>
            ) : (
              <p className="text-center text-xs text-slate-400 py-2">Chạm sản phẩm ở trên để thêm vào đơn</p>
            )}
          </div>
        </div>
      )}

      {/* Voice Mic Modal */}
      <VoiceMicModal
        storeId={store.id}
        isOpen={isMicOpen}
        onClose={() => setIsMicOpen(false)}
        onConfirmOrder={async (draft) => {
          await handleQuickSave(draft.total_amount, draft.payment_method, draft.order_date);
        }}
      />
    </div>
  );
};

