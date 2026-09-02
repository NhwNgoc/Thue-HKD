import React, { useState, useEffect } from 'react';
import { Store, ReportSummary } from '../types';
import { api } from '../services/api';
import { TrendingUp, TrendingDown, ShieldCheck, AlertTriangle, Calendar, FileText, ArrowRight, DollarSign } from 'lucide-react';

interface DashboardScreenProps {
  store: Store;
  onNavigateTab: (tab: any) => void;
  onViewOrders: () => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  store,
  onNavigateTab,
  onViewOrders
}) => {
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [chartData, setChartData] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    loadData();
  }, [store.id]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [sumRes, chartRes] = await Promise.all([
        api.getSummary(store.id),
        api.getCharts(store.id)
      ]);
      setSummary(sumRes);
      setChartData(chartRes);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading || !summary) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-140px)] text-slate-400">
        <div className="w-8 h-8 border-3 border-zalo-blue border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs font-semibold">Đang cập nhật số liệu...</p>
      </div>
    );
  }

  const tax = summary.tax;
  const pct = Math.min(100, tax.pct_of_threshold);

  // Threshold bar color logic
  let barColor = 'bg-emerald-500';
  let badgeColor = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (tax.status === 'warn') {
    barColor = 'bg-amber-500';
    badgeColor = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (tax.status === 'over' || tax.status === 'out_of_scope') {
    barColor = 'bg-rose-500';
    badgeColor = 'bg-rose-50 text-rose-800 border-rose-200';
  } else if (tax.status === 'near') {
    barColor = 'bg-yellow-500';
    badgeColor = 'bg-yellow-50 text-yellow-800 border-yellow-200';
  }

  return (
    <div className="flex flex-col flex-1 pb-20 p-3 sm:p-4 space-y-3 overflow-y-auto min-h-0">
      {/* 1. Today Card */}
      <div className="bg-gradient-to-br from-blue-600 to-zalo-blue rounded-3xl p-4 sm:p-5 text-white shadow-md relative overflow-hidden shrink-0">
        <div className="absolute -right-4 -bottom-4 w-28 h-28 bg-white/10 rounded-full blur-xl pointer-events-none" />
        
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs font-bold text-blue-100 uppercase tracking-wider">Hôm nay</span>
          <button
            onClick={onViewOrders}
            className="text-xs font-bold text-white bg-white/20 hover:bg-white/30 px-3 py-1 rounded-full flex items-center space-x-1 transition active:scale-95 shadow-xs"
          >
            <span>Chi tiết đơn</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="text-3xl sm:text-4xl font-black tracking-tight my-2">
          {summary.today.revenue.toLocaleString('vi-VN')} <span className="text-xl font-bold">đ</span>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-white/20 text-xs">
          <div>
            <span className="text-blue-100 text-xs">Số đơn: </span>
            <span className="font-extrabold text-white text-xs">{summary.today.order_count} đơn</span>
            {summary.today.vs_yesterday_pct !== 0 && (
              <span className="ml-1.5 text-[10px] inline-flex items-center font-bold">
                {summary.today.vs_yesterday_pct > 0 ? (
                  <span className="text-emerald-200 flex items-center">
                    <TrendingUp className="w-3 h-3 mr-0.5" />+{summary.today.vs_yesterday_pct}%
                  </span>
                ) : (
                  <span className="text-rose-200 flex items-center">
                    <TrendingDown className="w-3 h-3 mr-0.5" />{summary.today.vs_yesterday_pct}%
                  </span>
                )}
              </span>
            )}
          </div>

          <div>
            <span className="text-blue-100 text-xs">Lãi gộp: </span>
            <span className="font-extrabold text-white text-xs">~{summary.today.profit.toLocaleString('vi-VN')} đ</span>
          </div>
        </div>

        {summary.today.detailed_order_count > 0 && (
          <div className="text-[10px] text-blue-100/90 mt-2 italic">
            * Lãi gộp tính trên {summary.today.detailed_order_count}/{summary.today.order_count} đơn chi tiết (chưa trừ mặt bằng, điện nước).
          </div>
        )}
      </div>

      {/* 2. Tax 1-Billion Threshold Progress Card */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-4 shadow-xs shrink-0">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-1.5">
            <ShieldCheck className="w-4 h-4 text-zalo-blue" />
            <span className="text-xs font-bold text-slate-800">Doanh thu năm {tax.year}</span>
          </div>
          <span className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${badgeColor}`}>
            {tax.status_label}
          </span>
        </div>

        <div className="flex items-baseline justify-between mb-1.5">
          <span className="text-sm font-black text-slate-800">
            {tax.revenue_ytd.toLocaleString('vi-VN')} đ
          </span>
          <span className="text-xs text-slate-400 font-semibold">
            / 1.000.000.000 đ ({tax.pct_of_threshold}%)
          </span>
        </div>

        {/* Progress bar */}
        <div className="w-full bg-slate-100 rounded-full h-3 mb-2 overflow-hidden">
          <div
            className={`h-full ${barColor} rounded-full transition-all duration-500`}
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
          <span>{tax.projected_status}</span>
          <button
            onClick={() => onNavigateTab('tax')}
            className="text-zalo-blue font-bold hover:underline flex items-center space-x-0.5"
          >
            <span>Xem chi tiết thuế</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* 3. Last 7 Days Revenue Bar Chart */}
      {chartData && chartData.last_7_days && (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-4 shadow-xs shrink-0">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-800">Doanh thu 7 ngày gần nhất</span>
            <span className="text-[10px] text-slate-400">Đơn vị: VNĐ</span>
          </div>

          <div className="flex items-end justify-between h-28 pt-2">
            {chartData.last_7_days.map((d: any, idx: number) => {
              const maxRev = Math.max(...chartData.last_7_days.map((item: any) => item.revenue), 100000);
              const heightPct = Math.max(8, Math.round((d.revenue / maxRev) * 100));
              const isToday = idx === chartData.last_7_days.length - 1;

              return (
                <div key={idx} className="flex flex-col items-center flex-1 space-y-1">
                  <div className="text-[9px] font-bold text-slate-600 truncate">
                    {d.revenue > 0 ? (d.revenue >= 1000000 ? `${(d.revenue / 1000000).toFixed(1)}tr` : `${Math.round(d.revenue / 1000)}k`) : '0'}
                  </div>
                  <div className="w-full max-w-[24px] bg-slate-100 rounded-t-lg h-20 flex items-end justify-center overflow-hidden">
                    <div
                      className={`w-full rounded-t-lg transition-all ${
                        isToday ? 'bg-zalo-blue' : 'bg-slate-300'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className={`text-[10px] ${isToday ? 'font-black text-zalo-blue' : 'text-slate-400 font-medium'}`}>
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. Month & Quarter Aggregate Cards */}
      <div className="grid grid-cols-2 gap-2.5 shrink-0">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-xs">
          <div className="text-slate-400 text-[11px] font-semibold mb-0.5">Tháng {summary.month.month_number}</div>
          <div className="text-base font-black text-slate-800">
            {summary.month.revenue.toLocaleString('vi-VN')} đ
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-xs">
          <div className="text-slate-400 text-[11px] font-semibold mb-0.5">Quý {summary.quarter.quarter_number}</div>
          <div className="text-base font-black text-slate-800">
            {summary.quarter.revenue.toLocaleString('vi-VN')} đ
          </div>
        </div>
      </div>
    </div>
  );
};

