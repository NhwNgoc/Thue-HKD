import React, { useState } from 'react';
import { Product, Store } from '../types';
import { api } from '../services/api';
import { ArrowLeft, Plus, Edit2, Trash2, Search, Package, Sparkles } from 'lucide-react';

interface ProductCatalogScreenProps {
  store: Store;
  products: Product[];
  onBack: () => void;
  onRefresh: () => void;
}

export const ProductCatalogScreen: React.FC<ProductCatalogScreenProps> = ({
  store,
  products,
  onBack,
  onRefresh
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);

  // Form state
  const [name, setName] = useState<string>('');
  const [unit, setUnit] = useState<string>('cái');
  const [salePrice, setSalePrice] = useState<string>('');
  const [costPrice, setCostPrice] = useState<string>('');
  const [category, setCategory] = useState<string>('Chung');
  const [emoji, setEmoji] = useState<string>('📦');

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (p.category && p.category.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleOpenAdd = () => {
    setEditingProduct(null);
    setName('');
    setUnit(store.sector_code === 'FNB' ? 'suất' : 'cái');
    setSalePrice('');
    setCostPrice('');
    setCategory('Chung');
    setEmoji(store.sector_code === 'FNB' ? '🍜' : '📦');
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (p: Product) => {
    setEditingProduct(p);
    setName(p.name);
    setUnit(p.unit);
    setSalePrice(p.sale_price ? p.sale_price.toString() : '');
    setCostPrice(p.cost_price ? p.cost_price.toString() : '');
    setCategory(p.category || 'Chung');
    setEmoji(p.emoji || '📦');
    setIsAddModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      if (editingProduct) {
        await api.updateProduct(editingProduct.id, {
          name: name.trim(),
          unit,
          sale_price: Number(salePrice) || 0,
          cost_price: Number(costPrice) || 0,
          cost_price_is_manual: true,
          category,
          emoji
        });
      } else {
        await api.createProduct({
          store_id: store.id,
          name: name.trim(),
          unit,
          sale_price: Number(salePrice) || 0,
          cost_price: Number(costPrice) || 0,
          cost_price_is_manual: true,
          category,
          emoji,
          tax_sector_code: store.sector_code
        });
      }
      setIsAddModalOpen(false);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Lỗi lưu sản phẩm');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Xóa sản phẩm này khỏi danh mục?')) return;
    try {
      await api.deleteProduct(id);
      onRefresh();
    } catch (err) {
      alert('Lỗi xóa sản phẩm');
    }
  };

  const emojiList = ['📦', '🍾', '🫗', '🍜', '🍚', '🥚', '🥛', '🥤', '🍺', '🧼', '🧴', '🧻', '🧂', '🍪', '🍲', '🥣', '🍛', '🥖', '☕', '🍹', '🍳', '🥩', '🧊'];

  return (
    <div className="flex flex-col h-[calc(100vh-60px)] pb-14 bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between shadow-xs shrink-0">
        <button onClick={onBack} className="p-1 rounded-xl text-slate-600 hover:bg-slate-100 flex items-center space-x-1 font-bold text-xs">
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại</span>
        </button>
        <h2 className="font-extrabold text-sm text-slate-800">Danh mục sản phẩm ({products.length})</h2>
        <button
          onClick={handleOpenAdd}
          className="bg-zalo-blue hover:bg-zalo-dark active:scale-95 text-white px-2.5 py-1.5 rounded-xl font-bold text-xs flex items-center space-x-1 shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Thêm</span>
        </button>
      </div>

      {/* Search */}
      <div className="p-3 shrink-0">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Tìm theo tên sản phẩm / danh mục..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-2xl bg-white border border-slate-200 focus:outline-none focus:ring-1 focus:ring-zalo-blue shadow-xs"
          />
        </div>
      </div>

      {/* Product List */}
      <div className="flex-1 overflow-y-auto px-3 space-y-2">
        {filteredProducts.length === 0 ? (
          <div className="text-center py-12 text-slate-400 text-xs">
            Chưa có sản phẩm nào. Bấm 'Thêm' để tạo mới.
          </div>
        ) : (
          filteredProducts.map(p => (
            <div
              key={p.id}
              className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-xs flex items-center justify-between"
            >
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-slate-100 flex items-center justify-center text-xl shrink-0">
                  {p.emoji || '📦'}
                </div>
                <div>
                  <div className="font-bold text-xs text-slate-800">{p.name}</div>
                  <div className="text-[10px] text-slate-400 flex items-center space-x-2 mt-0.5">
                    <span>Giá bán: <strong className="text-slate-700">{p.sale_price.toLocaleString('vi-VN')} đ</strong>/{p.unit}</span>
                    <span>•</span>
                    <span>Vốn: <strong className="text-slate-500">{p.cost_price.toLocaleString('vi-VN')} đ</strong></span>
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-1">
                <button
                  onClick={() => handleOpenEdit(p)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleDelete(p.id)}
                  className="p-1.5 text-rose-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add / Edit Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 animate-fade-in">
          <div className="w-full max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl">
            <h3 className="font-bold text-slate-800 text-sm mb-3">
              {editingProduct ? 'Sửa thông tin sản phẩm' : 'Thêm sản phẩm mới'}
            </h3>

            <form onSubmit={handleSave} className="space-y-3">
              {/* Emoji Picker */}
              <div>
                <label className="text-[11px] text-slate-500 font-bold block mb-1">Chọn Emoji:</label>
                <div className="flex space-x-1 overflow-x-auto py-1">
                  {emojiList.map(em => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setEmoji(em)}
                      className={`w-8 h-8 rounded-xl flex items-center justify-center text-base shrink-0 transition ${
                        emoji === em ? 'bg-zalo-light border-2 border-zalo-blue scale-110' : 'bg-slate-50 hover:bg-slate-100'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] text-slate-500 font-bold block mb-1">Tên sản phẩm / món:</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border rounded-xl font-semibold"
                  placeholder="Ví dụ: Nước mắm Nam Ngư 500ml"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-slate-500 font-bold block mb-1">Giá bán (VNĐ):</label>
                  <input
                    type="number"
                    value={salePrice}
                    onChange={e => setSalePrice(e.target.value)}
                    className="w-full px-3 py-2 text-xs border rounded-xl font-bold"
                    placeholder="35000"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500 font-bold block mb-1">Giá vốn (VNĐ):</label>
                  <input
                    type="number"
                    value={costPrice}
                    onChange={e => setCostPrice(e.target.value)}
                    className="w-full px-3 py-2 text-xs border rounded-xl font-bold"
                    placeholder="28000"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-slate-500 font-bold block mb-1">Đơn vị tính:</label>
                  <input
                    type="text"
                    value={unit}
                    onChange={e => setUnit(e.target.value)}
                    className="w-full px-3 py-2 text-xs border rounded-xl"
                    placeholder="chai, gói, tô..."
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500 font-bold block mb-1">Danh mục nhóm:</label>
                  <input
                    type="text"
                    value={category}
                    onChange={e => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-xs border rounded-xl"
                    placeholder="Gia vị, Đồ uống..."
                  />
                </div>
              </div>

              <div className="flex space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-zalo-blue hover:bg-zalo-dark text-white text-xs font-extrabold shadow-md"
                >
                  {editingProduct ? 'Cập nhật' : 'Thêm sản phẩm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

