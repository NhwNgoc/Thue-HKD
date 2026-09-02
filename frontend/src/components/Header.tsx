import React from 'react';
import { Store as StoreIcon, ShieldCheck, BookOpen, Package, ShoppingCart } from 'lucide-react';
import { Store } from '../types';

interface HeaderProps {
  store: Store | null;
  onOpenGuide: () => void;
  onOpenProducts: () => void;
  onOpenPurchases: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  store,
  onOpenGuide,
  onOpenProducts,
  onOpenPurchases
}) => {
  return (
    <header className="bg-white border-b border-slate-200/80 px-4 py-2.5 flex items-center justify-between shadow-xs sticky top-0 z-30">
      <div className="flex items-center space-x-2.5 truncate">
        <div className="w-8 h-8 rounded-xl bg-zalo-light text-zalo-blue flex items-center justify-center font-bold text-sm shadow-inner shrink-0">
          {store?.sector_code === 'FNB' ? '🍜' : '🏪'}
        </div>
        <div className="truncate">
          <h1 className="font-extrabold text-slate-800 text-sm truncate leading-tight">
            {store?.name || 'Sổ Bán Hàng HKD'}
          </h1>
          <div className="flex items-center space-x-1 text-[10px] text-emerald-600 font-semibold">
            <ShieldCheck className="w-3 h-3 text-emerald-500" />
            <span>≤ 1 Tỷ / Miễn thuế</span>
          </div>
        </div>
      </div>

      <div className="flex items-center space-x-1.5 shrink-0">
        <button
          onClick={onOpenProducts}
          title="Danh mục sản phẩm"
          className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 active:scale-95 transition"
        >
          <Package className="w-4 h-4" />
        </button>
        <button
          onClick={onOpenPurchases}
          title="Nhập hàng & Hóa đơn"
          className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 active:scale-95 transition"
        >
          <ShoppingCart className="w-4 h-4" />
        </button>
        <button
          onClick={onOpenGuide}
          title="Cẩm nang thuế 2026"
          className="p-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 active:scale-95 transition"
        >
          <BookOpen className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};

