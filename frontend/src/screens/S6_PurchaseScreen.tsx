import React, { useState, useEffect } from 'react';
import { PurchaseOrder, Store, Product } from '../types';
import { api } from '../services/api';
import { ArrowLeft, Camera, Plus, FileText, Check, AlertTriangle, Sparkles, RefreshCw, X } from 'lucide-react';

interface PurchaseScreenProps {
  store: Store;
  products: Product[];
  onBack: () => void;
  onRefreshProducts: () => void;
}

export const PurchaseScreen: React.FC<PurchaseScreenProps> = ({
  store,
  products,
  onBack,
  onRefreshProducts
}) => {
  const [purchases, setPurchases] = useState<PurchaseOrder[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isOcrProcessing, setIsOcrProcessing] = useState<boolean>(false);

  // Review OCR Modal state (S7)
  const [ocrDraft, setOcrDraft] = useState<any | null>(null);
  const [costUpdates, setCostUpdates] = useState<any[]>([]);

  useEffect(() => {
    loadPurchases();
  }, [store.id]);

  const loadPurchases = async () => {
    setIsLoading(true);
    try {
      const res = await api.getPurchases(store.id);
      setPurchases(res);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCaptureImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsOcrProcessing(true);
    try {
      const draft = await api.parseInvoiceOcr(store.id, file);
      setOcrDraft(draft);

      // Collect price variances > 5%
      const variances: any[] = [];
      for (const item of draft.items || []) {
        if (item.cost_variance && item.matched_product_id) {
          variances.push({
            product_id: item.matched_product_id,
            name: item.name,
            current_cost: item.cost_variance.current_cost,
            new_cost: item.cost_variance.new_cost,
            diff_pct: item.cost_variance.diff_pct,
            approved: true
          });
        }
      }
      setCostUpdates(variances);
    } catch (err: any) {
      alert('Lỗi đọc hóa đơn bằng AI: ' + err.message);
    } finally {
      setIsOcrProcessing(false);
    }
  };

  const handleSavePurchase = async () => {
    if (!ocrDraft) return;

    try {
      const approvedUpdates = costUpdates
        .filter(u => u.approved)
        .map(u => ({ product_id: u.product_id, new_cost: u.new_cost }));

      await api.createPurchase({
        store_id: store.id,
        supplier_name: ocrDraft.supplier_name,
        doc_no: ocrDraft.doc_no,
        doc_date: ocrDraft.doc_date,
        total_amount: ocrDraft.total_amount,
        source: 'ocr',
        items: ocrDraft.items,
        update_product_costs: approvedUpdates
      });

      setOcrDraft(null);
      setCostUpdates([]);
      loadPurchases();
      onRefreshProducts();
      alert('✅ Đã lưu phiếu nhập hàng và cập nhật giá vốn!');
    } catch (err: any) {
      alert('Lỗi lưu phiếu nhập: ' + err.message);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-60px)] pb-14 bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between shadow-xs shrink-0">
        <button onClick={onBack} className="p-1 rounded-xl text-slate-600 hover:bg-slate-100 flex items-center space-x-1 font-bold text-xs">
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại</span>
        </button>
        <h2 className="font-extrabold text-sm text-slate-800">Sổ nhập hàng & Giá vốn</h2>
        
        {/* Camera Upload Button */}
        <label className="bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white px-2.5 py-1.5 rounded-xl font-bold text-xs flex items-center space-x-1 shadow-xs cursor-pointer">
          <Camera className="w-3.5 h-3.5" />
          <span>Chụp HĐ</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleCaptureImage}
          />
        </label>
      </div>

      {/* OCR Processing Indicator */}
      {isOcrProcessing && (
        <div className="bg-amber-50 border border-amber-200 p-4 m-3 rounded-2xl flex items-center space-x-3 text-amber-800 text-xs font-bold animate-pulse">
          <RefreshCw className="w-5 h-5 text-amber-600 animate-spin" />
          <span>Đang nhận dạng chữ (Tesseract.js) & phân tích hóa đơn bằng AI...</span>
        </div>
      )}

      {/* Purchase List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {purchases.length === 0 ? (
          <div className="text-center py-12 text-slate-400 text-xs">
            Chưa có phiếu nhập nào. Bấm 'Chụp HĐ' để quét hóa đơn bán buôn bằng AI!
          </div>
        ) : (
          purchases.map(p => (
            <div key={p.id} className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-xs">
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-bold text-xs text-slate-800">{p.supplier_name_raw || 'Đại lý phân phối'}</span>
                <span className="font-black text-sm text-slate-900">{p.total_amount.toLocaleString('vi-VN')} đ</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Số HĐ: {p.doc_no || 'PN-001'} · Ngày: {p.doc_date}</span>
                <span className="text-emerald-600 font-semibold bg-emerald-50 px-2 py-0.5 rounded-md">
                  {p.items?.length || 0} dòng hàng
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* S7 Review OCR Modal */}
      {ocrDraft && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 animate-fade-in">
          <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl flex flex-col max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
              <div className="flex items-center space-x-2">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <h3 className="font-black text-sm text-slate-800">Review Hóa Đơn Nhập (S7)</h3>
              </div>
              <button onClick={() => setOcrDraft(null)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Supplier & Total */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 mb-3 space-y-2 text-xs">
              <div>
                <label className="text-[10px] text-slate-400 font-bold block">Nhà cung cấp:</label>
                <input
                  type="text"
                  value={ocrDraft.supplier_name}
                  onChange={e => setOcrDraft({ ...ocrDraft, supplier_name: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-white border rounded-lg font-bold text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 font-bold block">Số hóa đơn / Phiếu:</label>
                  <input
                    type="text"
                    value={ocrDraft.doc_no}
                    onChange={e => setOcrDraft({ ...ocrDraft, doc_no: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-white border rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 font-bold block">Ngày nhập:</label>
                  <input
                    type="date"
                    value={ocrDraft.doc_date}
                    onChange={e => setOcrDraft({ ...ocrDraft, doc_date: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-white border rounded-lg text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] text-slate-400 font-bold block">Tổng tiền thanh toán (đ):</label>
                <input
                  type="number"
                  value={ocrDraft.total_amount}
                  onChange={e => setOcrDraft({ ...ocrDraft, total_amount: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 bg-white border rounded-lg font-black text-sm text-slate-900"
                />
              </div>
            </div>

            {/* Raw OCR text (Tesseract.js) for transparency/debugging */}
            {ocrDraft.raw_ocr_text && (
              <details className="mb-3 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
                <summary className="text-[10px] font-bold text-slate-500 cursor-pointer select-none">
                  Xem văn bản OCR gốc (Tesseract.js)
                </summary>
                <pre className="mt-1.5 text-[10px] text-slate-500 whitespace-pre-wrap max-h-24 overflow-y-auto">
                  {ocrDraft.raw_ocr_text}
                </pre>
              </details>
            )}

            {/* Items Table */}
            <div className="mb-3">
              <div className="text-[11px] font-bold text-slate-600 uppercase mb-1.5">Dòng hàng chi tiết:</div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {ocrDraft.items?.map((it: any, idx: number) => {
                  const isLowConfidence = it.confidence < 0.85;
                  return (
                    <div
                      key={idx}
                      className={`p-2.5 rounded-xl border text-xs flex items-center justify-between ${
                        isLowConfidence ? 'bg-amber-50/80 border-amber-300' : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="truncate max-w-[150px]">
                        <div className="font-bold text-slate-800 truncate">{it.name}</div>
                        <div className="text-[10px] text-slate-400">
                          {it.qty} × {it.unit_price?.toLocaleString('vi-VN')} đ
                          {isLowConfidence && <span className="text-amber-700 font-bold ml-1">⚠️ Cần kiểm tra</span>}
                        </div>
                      </div>
                      <div className="font-black text-slate-800">
                        {it.amount?.toLocaleString('vi-VN')} đ
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cost Variance Prompts (> 5%) */}
            {costUpdates.length > 0 && (
              <div className="bg-amber-50 border border-amber-300/80 rounded-2xl p-3 mb-4">
                <div className="flex items-center space-x-1.5 text-xs font-bold text-amber-900 mb-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span>Cập nhật giá vốn tự động (&gt; 5%):</span>
                </div>
                <div className="space-y-2">
                  {costUpdates.map((u, i) => (
                    <label key={i} className="flex items-start space-x-2 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={u.approved}
                        onChange={e => {
                          const updated = [...costUpdates];
                          updated[i].approved = e.target.checked;
                          setCostUpdates(updated);
                        }}
                        className="mt-0.5 rounded text-zalo-blue focus:ring-zalo-blue"
                      />
                      <span>
                        Cập nhật giá vốn <strong>{u.name}</strong>: {u.current_cost.toLocaleString('vi-VN')} đ →{' '}
                        <strong className="text-emerald-700">{u.new_cost.toLocaleString('vi-VN')} đ</strong> (+{u.diff_pct}%)
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setOcrDraft(null)}
                className="py-3 rounded-xl border border-slate-300 font-bold text-xs hover:bg-slate-50"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleSavePurchase}
                className="py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md flex items-center justify-center space-x-1"
              >
                <Check className="w-4 h-4" />
                <span>Lưu phiếu nhập</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

