import React, { useState, useEffect } from 'react';
import { Store } from '../types';
import { api } from '../services/api';
import { BarChart3, PieChart, Download, FileSpreadsheet, FileText, Send, Sparkles } from 'lucide-react';

interface ReportScreenProps {
  store: Store;
}

export const ReportScreen: React.FC<ReportScreenProps> = ({ store }) => {
  const [charts, setCharts] = useState<any | null>(null);
  const [summary, setSummary] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  useEffect(() => {
    loadData();
  }, [store.id]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [cRes, sRes] = await Promise.all([
        api.getCharts(store.id),
        api.getSummary(store.id)
      ]);
      setCharts(cRes);
      setSummary(sRes);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleExportSales = async () => {
    setIsExporting(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const res = await api.exportSales(store.id, `${new Date().getFullYear()}-01-01`, today, true);
      alert(res.message || '✅ Đã gửi file Chi tiết bán hàng vào chat Zalo của bạn!');
    } catch (err: any) {
      alert(err.message || 'Lỗi xuất file');
    } finally {
      setIsExporting(false);
    }
  };

  if (isLoading || !charts) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-140px)] text-slate-400">
        <div className="w-8 h-8 border-3 border-zalo-blue border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs font-semibold">Đang tổng hợp báo cáo...</p>
      </div>
    );
  }

  const paymentMix = charts.payment_mix || { cash: 0, transfer: 0, wallet: 0 };
  const totalPayment = (paymentMix.cash || 0) + (paymentMix.transfer || 0) + (paymentMix.wallet || 0);

  return (
    <div className="flex flex-col flex-1 pb-20 p-3 sm:p-4 space-y-3 overflow-y-auto min-h-0">
      {/* Top Header Card */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-4 shadow-xs shrink-0">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center space-x-2">
            <BarChart3 className="w-4 h-4 text-zalo-blue" />
            <h2 className="font-extrabold text-sm text-slate-800">Báo cáo & Phân tích kinh doanh</h2>
          </div>
          <button
            onClick={handleExportSales}
            disabled={isExporting}
            className="bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white px-3 py-1.5 rounded-xl font-bold text-xs flex items-center space-x-1 shadow-xs transition"
          >
            <Send className="w-3 h-3" />
            <span>Xuất Excel qua Bot</span>
          </button>
        </div>

        {/* Payment Structure Donut Simulation */}
        <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100 mb-3">
          <div className="text-[11px] font-bold text-slate-500 uppercase mb-2">Cơ cấu thanh toán</div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-white p-2 rounded-xl border border-slate-200">
              <div className="text-[10px] text-slate-400">💵 Tiền mặt</div>
              <div className="font-black text-xs text-slate-800">{(paymentMix.cash || 0).toLocaleString('vi-VN')} đ</div>
              <div className="text-[10px] text-emerald-600 font-bold">
                {totalPayment > 0 ? Math.round(((paymentMix.cash || 0) / totalPayment) * 100) : 0}%
              </div>
            </div>
            <div className="bg-white p-2 rounded-xl border border-slate-200">
              <div className="text-[10px] text-slate-400">🏦 C.Khoản</div>
              <div className="font-black text-xs text-slate-800">{(paymentMix.transfer || 0).toLocaleString('vi-VN')} đ</div>
              <div className="text-[10px] text-blue-600 font-bold">
                {totalPayment > 0 ? Math.round(((paymentMix.transfer || 0) / totalPayment) * 100) : 0}%
              </div>
            </div>
            <div className="bg-white p-2 rounded-xl border border-slate-200">
              <div className="text-[10px] text-slate-400">📱 Ví đ.tử</div>
              <div className="font-black text-xs text-slate-800">{(paymentMix.wallet || 0).toLocaleString('vi-VN')} đ</div>
              <div className="text-[10px] text-purple-600 font-bold">
                {totalPayment > 0 ? Math.round(((paymentMix.wallet || 0) / totalPayment) * 100) : 0}%
              </div>
            </div>
          </div>
        </div>

        {/* Top 10 Products Table */}
        <div>
          <div className="text-[11px] font-bold text-slate-500 uppercase mb-2">Top sản phẩm bán chạy</div>
          <div className="space-y-1.5">
            {charts.top_products?.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">Chưa có dữ liệu bán hàng chi tiết.</p>
            ) : (
              charts.top_products?.map((p: any, idx: number) => (
                <div key={idx} className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                  <div className="flex items-center space-x-2">
                    <span className="w-4 font-black text-slate-400 text-[10px]">#{idx + 1}</span>
                    <span className="text-sm">{p.emoji}</span>
                    <span className="font-bold text-slate-700 truncate max-w-[130px]">{p.name}</span>
                  </div>
                  <div className="text-right">
                    <div className="font-black text-slate-800">{p.revenue.toLocaleString('vi-VN')} đ</div>
                    <div className="text-[10px] text-slate-400">{p.qty} đã bán (Lãi ~{p.profit?.toLocaleString('vi-VN')}đ)</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

