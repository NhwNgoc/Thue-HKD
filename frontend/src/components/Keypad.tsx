import React, { useState } from 'react';
import { Delete, Calendar, Mic, Check, Wallet, Landmark, Banknote } from 'lucide-react';

interface KeypadProps {
  onSave: (amount: number, paymentMethod: 'cash' | 'transfer' | 'wallet', orderDate: string) => void;
  onOpenMic: () => void;
  isLoading?: boolean;
  retryAmount?: number;
}

export const Keypad: React.FC<KeypadProps> = ({ onSave, onOpenMic, isLoading, retryAmount }) => {
  const [amountStr, setAmountStr] = useState<string>(retryAmount ? retryAmount.toString() : '');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'transfer' | 'wallet'>('cash');
  
  const todayStr = new Date().toISOString().split('T')[0];
  const [orderDate, setOrderDate] = useState<string>(todayStr);
  const [showDatePicker, setShowDatePicker] = useState<boolean>(false);

  const amount = parseInt(amountStr || '0', 10);

  const handleKeyPress = (val: string) => {
    if (val === 'DEL') {
      setAmountStr(prev => prev.slice(0, -1));
    } else if (val === '000') {
      if (amountStr && amountStr.length < 9) {
        setAmountStr(prev => prev + '000');
      }
    } else {
      if (amountStr.length < 10) {
        if (amountStr === '0') setAmountStr(val);
        else setAmountStr(prev => prev + val);
      }
    }
  };

  const handleSave = () => {
    if (amount <= 0 || isLoading) return;
    onSave(amount, paymentMethod, orderDate);
    setAmountStr('');
  };

  // 7 days backfill options
  const pastDates: Array<{ date: string; label: string }> = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const label = i === 0 ? 'Hôm nay' : (i === 1 ? 'Hôm qua' : `${d.getDate()}/${d.getMonth() + 1}`);
    pastDates.push({ date: dateStr, label });
  }

  return (
    <div className="flex flex-col bg-white rounded-3xl shadow-sm border border-slate-200/80 p-3 sm:p-4 space-y-2.5">
      {/* Date selector indicator & Quick Mic Button */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-1.5">
          <button
            onClick={() => setShowDatePicker(!showDatePicker)}
            className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center space-x-1 transition ${
              orderDate === todayStr ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-amber-100 text-amber-800'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>{orderDate === todayStr ? 'Hôm nay' : `Ghi bù: ${orderDate}`}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenMic}
          className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-300 hover:bg-amber-100 flex items-center space-x-1 active:scale-95 transition"
        >
          <Mic className="w-3.5 h-3.5 text-amber-600 animate-pulse" />
          <span>Ghi bằng Mic</span>
        </button>
      </div>

      {showDatePicker && (
        <div className="flex space-x-1 overflow-x-auto py-1">
          {pastDates.map(item => (
            <button
              key={item.date}
              onClick={() => {
                setOrderDate(item.date);
                setShowDatePicker(false);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold shrink-0 transition ${
                orderDate === item.date ? 'bg-zalo-blue text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {/* Amount Display */}
      <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-3 sm:p-4 text-right relative flex items-center justify-between">
        <div className="text-left">
          <div className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">Số tiền bán hàng</div>
          {amount > 0 && (
            <div className="text-[11px] text-emerald-600 font-bold">
              {paymentMethod === 'cash' ? '💵 Tiền mặt' : paymentMethod === 'transfer' ? '🏦 Chuyển khoản' : '📱 Ví điện tử'}
            </div>
          )}
        </div>
        <div className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight flex items-baseline justify-end">
          <span>{amount > 0 ? amount.toLocaleString('vi-VN') : '0'}</span>
          <span className="text-xl font-bold text-slate-400 ml-1">đ</span>
        </div>
      </div>

      {/* Payment Method Selector */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => setPaymentMethod('cash')}
          className={`py-2 px-1 rounded-xl text-xs font-bold flex items-center justify-center space-x-1 transition ${
            paymentMethod === 'cash'
              ? 'bg-emerald-50 text-emerald-700 border-2 border-emerald-500 shadow-xs'
              : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
          }`}
        >
          <Banknote className="w-3.5 h-3.5 text-emerald-600" />
          <span>Tiền mặt</span>
        </button>

        <button
          type="button"
          onClick={() => setPaymentMethod('transfer')}
          className={`py-2 px-1 rounded-xl text-xs font-bold flex items-center justify-center space-x-1 transition ${
            paymentMethod === 'transfer'
              ? 'bg-blue-50 text-blue-700 border-2 border-blue-500 shadow-xs'
              : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
          }`}
        >
          <Landmark className="w-3.5 h-3.5 text-blue-600" />
          <span>C.Khoản</span>
        </button>

        <button
          type="button"
          onClick={() => setPaymentMethod('wallet')}
          className={`py-2 px-1 rounded-xl text-xs font-bold flex items-center justify-center space-x-1 transition ${
            paymentMethod === 'wallet'
              ? 'bg-purple-50 text-purple-700 border-2 border-purple-500 shadow-xs'
              : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
          }`}
        >
          <Wallet className="w-3.5 h-3.5 text-purple-600" />
          <span>Ví đ.tử</span>
        </button>
      </div>

      {/* Number Keypad Grid */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(num => (
          <button
            key={num}
            type="button"
            onClick={() => handleKeyPress(num)}
            className="h-11 sm:h-13 text-xl sm:text-2xl font-bold bg-slate-50 active:bg-slate-200 active:scale-95 text-slate-800 rounded-xl sm:rounded-2xl border border-slate-200 flex items-center justify-center shadow-xs transition select-none"
          >
            {num}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleKeyPress('000')}
          className="h-11 sm:h-13 text-base sm:text-lg font-extrabold bg-slate-100 active:bg-slate-200 active:scale-95 text-slate-700 rounded-xl sm:rounded-2xl border border-slate-200 flex items-center justify-center shadow-xs transition select-none"
        >
          000
        </button>
        <button
          type="button"
          onClick={() => handleKeyPress('0')}
          className="h-11 sm:h-13 text-xl sm:text-2xl font-bold bg-slate-50 active:bg-slate-200 active:scale-95 text-slate-800 rounded-xl sm:rounded-2xl border border-slate-200 flex items-center justify-center shadow-xs transition select-none"
        >
          0
        </button>
        <button
          type="button"
          onClick={() => handleKeyPress('DEL')}
          className="h-11 sm:h-13 text-slate-700 bg-rose-50 active:bg-rose-100 active:scale-95 rounded-xl sm:rounded-2xl border border-rose-200 flex items-center justify-center shadow-xs transition select-none"
        >
          <Delete className="w-5 h-5 sm:w-6 sm:h-6 text-rose-600" />
        </button>
      </div>

      {/* Action Row (Mic & Save / Submit Button) */}
      <div className="flex items-center space-x-2 pt-1">
        <button
          type="button"
          onClick={onOpenMic}
          className="w-14 sm:w-16 h-12 sm:h-14 rounded-2xl bg-amber-50 active:bg-amber-100 hover:bg-amber-100 border-2 border-amber-400 text-amber-700 flex flex-col items-center justify-center shadow-sm shrink-0 active:scale-95 transition"
          title="Nói đơn hàng bằng Mic"
        >
          <Mic className="w-5 h-5 text-amber-600 animate-pulse" />
          <span className="text-[10px] font-black mt-0.5">NÓI</span>
        </button>

        <button
          type="button"
          onClick={handleSave}
          disabled={amount <= 0 || isLoading}
          className={`flex-1 h-12 sm:h-14 rounded-2xl font-black text-base sm:text-lg flex items-center justify-center space-x-2 shadow-md transition active:scale-[0.98] ${
            amount > 0 && !isLoading
              ? 'bg-zalo-blue hover:bg-zalo-dark text-white cursor-pointer'
              : 'bg-slate-200 text-slate-400 cursor-not-allowed opacity-80'
          }`}
        >
          {isLoading ? (
            <div className="w-5 h-5 border-3 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              <Check className="w-5 h-5 sm:w-6 sm:h-6 stroke-[3]" />
              <span>{amount > 0 ? `LƯU ĐƠN ${amount.toLocaleString('vi-VN')}đ` : 'NHẬP SỐ TIỀN & LƯU'}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

