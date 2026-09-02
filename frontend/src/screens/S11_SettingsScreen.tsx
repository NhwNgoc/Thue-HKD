import React, { useState, useEffect } from 'react';
import { Store, User } from '../types';
import { api } from '../services/api';
import { zaloBridge } from '../services/zaloSdk';
import { Settings, Bell, MessageSquare, Shield, Trash2, Download, CheckCircle2, Copy, Send, ExternalLink } from 'lucide-react';

interface SettingsScreenProps {
  user: User;
  store: Store;
  onStoreUpdated: (store: Store) => void;
  onResetAccount: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  user,
  store,
  onStoreUpdated,
  onResetAccount
}) => {
  // Store form
  const [storeName, setStoreName] = useState<string>(store.name);
  const [taxCode, setTaxCode] = useState<string>(store.tax_code || '');
  const [address, setAddress] = useState<string>(store.address || '');
  const [taxOffice, setTaxOffice] = useState<string>(store.tax_office || '');

  // Bot pairing state
  const [botLinked, setBotLinked] = useState<boolean>(!!user.bot_chat_id);
  const [pairCode, setPairCode] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number>(600); // 10 mins
  const [isPairingLoading, setIsPairingLoading] = useState<boolean>(false);

  // Notification toggle
  const [dailyRecapEnabled, setDailyRecapEnabled] = useState<boolean>(true);

  useEffect(() => {
    checkBotStatus();
  }, [user.id]);

  const checkBotStatus = async () => {
    try {
      const res = await api.getBotStatus(user.id);
      setBotLinked(res.linked);
    } catch (err) {
      console.error(err);
    }
  };

  const handleGeneratePairCode = async () => {
    setIsPairingLoading(true);
    try {
      const res = await api.pairBot(user.id);
      setPairCode(res.code);
      setCountdown(600);
    } catch (err) {
      alert('Lỗi tạo mã kết nối bot');
    } finally {
      setIsPairingLoading(false);
    }
  };

  const handleOpenBotChat = () => {
    zaloBridge.openChat('AppHKD_Bot');
  };

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.updateStore({
        store_id: store.id,
        name: storeName.trim(),
        tax_code: taxCode.trim(),
        address: address.trim(),
        tax_office: taxOffice.trim()
      });
      onStoreUpdated(res.store);
      alert('✅ Đã cập nhật thông tin hộ kinh doanh!');
    } catch (err: any) {
      alert(err.message || 'Lỗi cập nhật');
    }
  };

  const handleWipeData = async () => {
    const confirmation = prompt('Gõ "XOA" để xác nhận xóa toàn bộ dữ liệu cửa hàng:');
    if (confirmation === 'XOA') {
      try {
        await api.wipeAccount(user.id);
        alert('Đã xóa toàn bộ dữ liệu.');
        onResetAccount();
      } catch (err) {
        alert('Lỗi xóa tài khoản');
      }
    }
  };

  return (
    <div className="flex flex-col flex-1 pb-20 p-3 sm:p-4 space-y-3 overflow-y-auto min-h-0">
      {/* 1. Zalo Bot Connection Section */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-4 shadow-xs shrink-0">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center space-x-2">
            <MessageSquare className="w-4 h-4 text-zalo-blue" />
            <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider">
              Kết nối Zalo Bot nhận thông báo & File
            </h3>
          </div>
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${botLinked ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
            {botLinked ? 'Đã kết nối ✅' : 'Chưa kết nối'}
          </span>
        </div>

        <p className="text-xs text-slate-500 mb-3 leading-relaxed">
          Kết nối bot để nhận tổng kết <strong>21:00 mỗi tối</strong>, nhận cảnh báo ngưỡng 1 tỷ, và nhận các file <strong>Sổ S1a-HKD / Tờ khai PDF</strong> trực tiếp vào Zalo.
        </p>

        {pairCode ? (
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 text-center mb-3">
            <span className="text-[11px] text-blue-700 font-bold block mb-1">Mã ghép nối (hết hạn sau 10 phút):</span>
            <div className="text-3xl font-black text-zalo-blue tracking-widest my-2 select-all">
              {pairCode}
            </div>
            <p className="text-[11px] text-slate-600 mb-3">
              Bấm nút bên dưới để mở khung chat và gửi mã <strong>{pairCode}</strong> cho Bot.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(pairCode);
                  alert('Đã copy mã!');
                }}
                className="py-2.5 rounded-xl border border-blue-300 bg-white font-bold text-xs text-blue-700 flex items-center justify-center space-x-1"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy mã</span>
              </button>
              <button
                onClick={handleOpenBotChat}
                className="py-2.5 rounded-xl bg-zalo-blue hover:bg-zalo-dark text-white font-bold text-xs flex items-center justify-center space-x-1 shadow-md"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Mở Chat Bot</span>
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={handleGeneratePairCode}
            disabled={isPairingLoading}
            className="w-full py-3 bg-zalo-blue hover:bg-zalo-dark active:scale-95 text-white font-bold text-xs rounded-xl flex items-center justify-center space-x-1.5 shadow-md transition"
          >
            <Send className="w-4 h-4" />
            <span>{botLinked ? 'Lấy mã kết nối lại Bot' : 'Bật thông báo & Ghép nối Bot Zalo'}</span>
          </button>
        )}
      </div>

      {/* 2. Store Profile Form */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-4 shadow-xs">
        <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider mb-3">
          Thông tin Hộ Kinh Doanh (In trên sổ sách & tờ khai)
        </h3>

        <form onSubmit={handleSaveStore} className="space-y-3">
          <div>
            <label className="text-[11px] text-slate-500 font-bold block mb-1">Tên Hộ kinh doanh / Quán:</label>
            <input
              type="text"
              required
              value={storeName}
              onChange={e => setStoreName(e.target.value)}
              className="w-full px-3 py-2 text-xs border rounded-xl font-bold text-slate-800"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] text-slate-500 font-bold block mb-1">Mã số thuế (MST):</label>
              <input
                type="text"
                placeholder="Ví dụ: 8001234567"
                value={taxCode}
                onChange={e => setTaxCode(e.target.value)}
                className="w-full px-3 py-2 text-xs border rounded-xl font-semibold"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-500 font-bold block mb-1">Ngành kinh doanh:</label>
              <input
                type="text"
                disabled
                value={store.sector_code === 'FNB' ? 'Dịch vụ ăn uống' : 'Bán lẻ, tạp hóa'}
                className="w-full px-3 py-2 text-xs border rounded-xl bg-slate-100 font-semibold text-slate-500"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] text-slate-500 font-bold block mb-1">Địa chỉ kinh doanh:</label>
            <input
              type="text"
              placeholder="Ví dụ: 123 Phố Huế, P. Hàng Bài, Hoàn Kiếm, HN"
              value={address}
              onChange={e => setAddress(e.target.value)}
              className="w-full px-3 py-2 text-xs border rounded-xl font-medium"
            />
          </div>

          <div>
            <label className="text-[11px] text-slate-500 font-bold block mb-1">Cơ quan thuế quản lý:</label>
            <input
              type="text"
              placeholder="Ví dụ: Chi cục Thuế Quận Hoàn Kiếm"
              value={taxOffice}
              onChange={e => setTaxOffice(e.target.value)}
              className="w-full px-3 py-2 text-xs border rounded-xl font-medium"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 bg-slate-800 hover:bg-slate-900 active:scale-95 text-white font-bold text-xs rounded-xl transition"
          >
            Lưu thay đổi
          </button>
        </form>
      </div>

      {/* 3. Account Actions & Privacy */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-4 shadow-xs space-y-3">
        <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider">
          Dữ liệu & Quyền riêng tư
        </h3>

        <div className="bg-slate-50 rounded-2xl p-3 text-[11px] text-slate-600 space-y-1 border border-slate-100">
          <p className="font-bold text-slate-700">🔒 Cam kết bảo mật dữ liệu:</p>
          <p>Dữ liệu chỉ phục vụ việc lập sổ sách cá nhân của hộ kinh doanh. App không bao giờ tự động chia sẻ hay nộp dữ liệu cho bất kỳ bên thứ ba nào.</p>
        </div>

        <button
          onClick={handleWipeData}
          className="w-full py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs rounded-xl border border-rose-200 flex items-center justify-center space-x-1.5 transition"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Xóa toàn bộ dữ liệu tài khoản</span>
        </button>
      </div>
    </div>
  );
};

