import React, { useState } from 'react';
import { Store, Utensils, ArrowRight, CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';
import { api } from '../services/api';

interface OnboardingScreenProps {
  userId: string;
  onCompleted: (store: any) => void;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ userId, onCompleted }) => {
  const [sector, setSector] = useState<'RETAIL' | 'FNB'>('RETAIL');
  const [storeName, setStoreName] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeName.trim() || isLoading) return;

    setIsLoading(true);
    try {
      const res = await api.completeOnboarding({
        user_id: userId,
        store_name: storeName.trim(),
        sector_code: sector
      });
      onCompleted(res.store);
    } catch (err: any) {
      alert(err.message || 'Lỗi khởi tạo');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-blue-50/50 flex flex-col justify-center p-4 max-w-md mx-auto">
      <div className="bg-white rounded-3xl shadow-xl border border-slate-100 p-6">
        {/* Badge & Title */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center space-x-1 px-3 py-1 bg-blue-50 text-zalo-blue rounded-full text-xs font-bold mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Khởi tạo trong 60 giây</span>
          </div>
          <h2 className="text-2xl font-black text-slate-800 tracking-tight">Sổ Bán Hàng HKD</h2>
          <p className="text-xs text-slate-500 mt-1">Ghi đơn siêu nhanh · Theo dõi ngưỡng thuế 1 tỷ</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Step 1: Sector selection */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              1. Bạn đang kinh doanh ngành gì?
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSector('RETAIL')}
                className={`p-4 rounded-2xl border-2 text-left transition flex flex-col items-start ${
                  sector === 'RETAIL'
                    ? 'border-zalo-blue bg-blue-50/60 shadow-xs'
                    : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                }`}
              >
                <div className="text-2xl mb-1">🏪</div>
                <div className="font-extrabold text-sm text-slate-800">Tạp hóa, Bán lẻ</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Thuế suất 1,5% (nếu vượt 1 tỷ)</div>
              </button>

              <button
                type="button"
                onClick={() => setSector('FNB')}
                className={`p-4 rounded-2xl border-2 text-left transition flex flex-col items-start ${
                  sector === 'FNB'
                    ? 'border-zalo-blue bg-blue-50/60 shadow-xs'
                    : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                }`}
              >
                <div className="text-2xl mb-1">🍜</div>
                <div className="font-extrabold text-sm text-slate-800">Quán ăn, Cafe</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Thuế suất 4,5% (nếu vượt 1 tỷ)</div>
              </button>
            </div>
          </div>

          {/* Step 2: Store name */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              2. Tên cửa hàng / quán của bạn:
            </label>
            <input
              type="text"
              required
              placeholder={sector === 'RETAIL' ? 'Ví dụ: Tạp hóa Cô Lan' : 'Ví dụ: Phở Bò Gia Truyền'}
              value={storeName}
              onChange={e => setStoreName(e.target.value)}
              className="w-full px-4 py-3.5 rounded-2xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-zalo-blue bg-slate-50 focus:bg-white transition"
            />
          </div>

          {/* Value highlight */}
          <div className="bg-emerald-50 border border-emerald-200/80 rounded-2xl p-3 text-xs text-emerald-800 flex items-start space-x-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Chính sách thuế mới 2026:</p>
              <p className="text-[11px] text-emerald-700 mt-0.5">
                Doanh thu dưới 1 tỷ/năm được <strong>miễn 100% thuế GTGT & TNCN</strong>. App sẽ tự động cài danh mục hàng mẫu để bạn ghi đơn ngay!
              </p>
            </div>
          </div>

          {/* Submit button */}
          <button
            type="submit"
            disabled={!storeName.trim() || isLoading}
            className={`w-full py-4 rounded-2xl font-extrabold text-sm flex items-center justify-center space-x-2 shadow-md transition active:scale-[0.98] ${
              storeName.trim() && !isLoading
                ? 'bg-zalo-blue hover:bg-zalo-dark text-white'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            {isLoading ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <span>Vào màn hình ghi đơn</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

