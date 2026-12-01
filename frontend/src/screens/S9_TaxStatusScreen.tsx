import React, { useState, useEffect } from 'react';
import { Store, TaxStatusResult } from '../types';
import { api } from '../services/api';
import { ShieldCheck, AlertTriangle, FileSpreadsheet, FileText, Send, HelpCircle, ArrowRight, Info, CheckCircle2, X } from 'lucide-react';

interface TaxStatusScreenProps {
  store: Store;
  onOpenGuide: () => void;
}

export const TaxStatusScreen: React.FC<TaxStatusScreenProps> = ({ store, onOpenGuide }) => {
  const [tax, setTax] = useState<TaxStatusResult | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [showFormulaModal, setShowFormulaModal] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  useEffect(() => {
    loadTax();
  }, [store.id]);

  const loadTax = async () => {
    setIsLoading(true);
    try {
      const res = await api.getTaxStatus(store.id);
      setTax(res);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleExportLedger = async () => {
    setIsExporting(true);
    try {
      const res = await api.exportLedger(store.id, tax?.year || 2026, true);
      alert(res.message || '✅ Đã gửi file Sổ S1a-HKD vào chat Zalo!');
    } catch (err: any) {
      alert(err.message || 'Lỗi xuất sổ');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportOrderList = async () => {
    setIsExporting(true);
    try {
      const res = await api.exportOrderList(store.id);
      // Navigate to the real download URL (server sends Content-Disposition: attachment)
      // instead of a blob+anchor trick, which Zalo Mini App WebViews often block.
      window.open(res.file_url, '_blank');
      alert(
        res.sent_to_bot
          ? '✅ File đang tải về máy. Link tải file cũng đã được gửi vào chat Zalo Bot của bạn!'
          : '✅ File đang tải về máy. (Chưa liên kết Bot Zalo nên không gửi được vào chat)'
      );
    } catch (err: any) {
      alert(err.message || 'Lỗi xuất danh sách đơn hàng');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportDeclaration = async () => {
    setIsExporting(true);
    try {
      const res = await api.exportDeclaration(store.id, tax?.year || 2026, true);
      alert(res.message || '✅ Đã gửi file Tờ khai 01/TKN-CNKD vào chat Zalo!');
    } catch (err: any) {
      alert(err.message || 'Lỗi xuất tờ khai');
    } finally {
      setIsExporting(false);
    }
  };

  if (isLoading || !tax) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-140px)] text-slate-400">
        <div className="w-8 h-8 border-3 border-zalo-blue border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs font-semibold">Đang tính toán nghĩa vụ thuế...</p>
      </div>
    );
  }

  const isExempt = tax.is_exempt;

  return (
    <div className="flex flex-col flex-1 pb-20 p-3 sm:p-4 space-y-3 overflow-y-auto min-h-0">
      {/* 1. Tax Status Hero Card */}
      <div
        className={`rounded-3xl p-5 border shadow-sm transition shrink-0 ${
          isExempt
            ? 'bg-gradient-to-br from-emerald-600 to-teal-700 text-white border-emerald-500'
            : 'bg-gradient-to-br from-rose-600 to-amber-700 text-white border-rose-500'
        }`}
      >
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold uppercase tracking-wider opacity-90">Năm {tax.year}</span>
          <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-white/20">
            Luật thuế mới 2026
          </span>
        </div>

        <div className="flex items-center space-x-2 my-2">
          {isExempt ? (
            <CheckCircle2 className="w-7 h-7 text-emerald-200 shrink-0" />
          ) : (
            <AlertTriangle className="w-7 h-7 text-rose-200 shrink-0" />
          )}
          <h2 className="text-lg font-black tracking-tight leading-snug">
            {isExempt ? 'BẠN KHÔNG PHẢI NỘP THUẾ GTGT & TNCN' : 'BẠN ĐÃ VƯỢT NGƯỠNG 1 TỶ ĐỒNG'}
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-white/20 text-xs">
          <div>
            <span className="opacity-80 text-[11px]">Doanh thu lũy kế:</span>
            <div className="font-extrabold text-sm">{tax.revenue_ytd.toLocaleString('vi-VN')} đ</div>
          </div>
          <div>
            <span className="opacity-80 text-[11px]">Ngưỡng miễn thuế:</span>
            <div className="font-extrabold text-sm">1.000.000.000 đ</div>
          </div>
        </div>
      </div>

      {/* 2. Mandatory Obligations Card ("Bạn VẪN CẦN") */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-4 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">Nghĩa vụ pháp lý bạn VẪN CẦN:</span>
          <button
            onClick={() => setShowFormulaModal(true)}
            className="text-[11px] text-zalo-blue font-bold flex items-center space-x-1 hover:underline"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Xem cách tính</span>
          </button>
        </div>

        <div className="space-y-3">
          {/* Obligation 1: Declaration 01/TKN-CNKD */}
          <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 flex flex-col space-y-2">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-extrabold text-xs text-slate-800">
                  📋 1. Nộp Tờ khai {tax.obligations.declaration_form}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Hạn nộp: <strong>{tax.obligations.declaration_deadline}</strong> (Nộp 1 lần/năm)
                </div>
              </div>
            </div>
            <button
              onClick={handleExportDeclaration}
              disabled={isExporting}
              className="w-full py-2 bg-zalo-blue hover:bg-zalo-dark active:scale-95 text-white font-bold text-xs rounded-xl flex items-center justify-center space-x-1.5 shadow-xs transition"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Xuất Tờ khai PDF gửi qua Bot Zalo</span>
            </button>
          </div>

          {/* Obligation 2: Ledger S1a-HKD */}
          <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 flex flex-col space-y-2">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-extrabold text-xs text-slate-800">
                  📒 2. Lưu giữ {tax.obligations.ledger_form}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Theo TT 152/2025/TT-BTC — Cần có để đối chiếu khi thuế kiểm tra
                </div>
              </div>
            </div>
            <button
              onClick={handleExportLedger}
              disabled={isExporting}
              className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs rounded-xl flex items-center justify-center space-x-1.5 shadow-xs transition"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Xuất Sổ Excel S1a-HKD qua Bot Zalo</span>
            </button>
          </div>

          {/* Obligation 3: Full order list */}
          <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 flex flex-col space-y-2">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-extrabold text-xs text-slate-800">
                  📦 3. Danh sách toàn bộ đơn hàng
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  STT, tên sản phẩm, giá tiền, ngày tạo đơn — tải về máy hoặc gửi qua Zalo Bot
                </div>
              </div>
            </div>
            <button
              onClick={handleExportOrderList}
              disabled={isExporting}
              className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-bold text-xs rounded-xl flex items-center justify-center space-x-1.5 shadow-xs transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Xuất Excel Danh Sách Đơn Hàng</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Hypothetical / Actual Estimated Tax Breakdown */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-4 shadow-xs">
        <div className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
          {isExempt ? 'ℹ️ Nếu doanh thu vượt 1 tỷ, thuế ước tính sẽ là:' : '⚠️ Thuế ước tính phải nộp:'}
        </div>

        <div className="space-y-2 text-xs">
          {tax.breakdown.map((item, idx) => (
            <div key={idx} className="bg-slate-50 rounded-xl p-2.5 border border-slate-100 flex items-center justify-between">
              <div>
                <div className="font-bold text-slate-700">{item.sector_label}</div>
                <div className="text-[10px] text-slate-400">
                  GTGT {(item.vat_rate * 100).toFixed(1)}% + TNCN {(item.pit_rate * 100).toFixed(1)}% = {( (item.vat_rate + item.pit_rate) * 100).toFixed(1)}%
                </div>
              </div>
              <div className="text-right font-black text-slate-800">
                {isExempt ? item.total_tax.toLocaleString('vi-VN') : item.total_tax.toLocaleString('vi-VN')} đ
              </div>
            </div>
          ))}
        </div>

        <p className="text-[10px] text-slate-400 mt-3 italic text-center">
          * Số liệu chỉ mang tính chất ước tính tham khảo, không tự động gửi cho cơ quan thuế.
        </p>
      </div>

      {/* Formula Modal */}
      {showFormulaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-5 max-w-md w-full shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
              <h3 className="font-black text-sm text-slate-800">Căn cứ pháp lý & Cách tính thuế</h3>
              <button onClick={() => setShowFormulaModal(false)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600">
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3">
                <p className="font-bold text-blue-900 mb-1">Quy định áp dụng:</p>
                <ul className="list-disc pl-4 space-y-1 text-[11px] text-blue-800">
                  <li>Nghị định 141/2026/NĐ-CP: Ngưỡng miễn thuế 1 tỷ VNĐ/năm.</li>
                  <li>Thông tư 152/2025/TT-BTC: Mẫu sổ S1a-HKD (3 cột).</li>
                  <li>Thông tư 50/2026/TT-BTC: Tờ khai 01/TKN-CNKD nộp trước 31/01.</li>
                </ul>
              </div>

              <div>
                <p className="font-bold text-slate-800 mb-1">Công thức tính tỷ lệ:</p>
                <p className="text-[11px] leading-relaxed">
                  Thuế GTGT = Doanh thu × Tỷ lệ GTGT ngành<br />
                  Thuế TNCN = Doanh thu × Tỷ lệ TNCN ngành<br />
                  <em>(Hộ kinh doanh ≤ 1 tỷ/năm được miễn toàn bộ 2 khoản thuế này)</em>
                </p>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 text-[11px] text-amber-800">
                ⚠️ <strong>Disclaimer:</strong> App HKD là công cụ ghi chép nội bộ của hộ kinh doanh. Số liệu thuế là ước tính. Hộ kinh doanh tự chịu trách nhiệm kê khai chính thức.
              </div>

              <button
                onClick={() => setShowFormulaModal(false)}
                className="w-full py-2.5 bg-zalo-blue text-white font-bold text-xs rounded-xl"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

