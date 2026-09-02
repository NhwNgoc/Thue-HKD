import React, { useState, useEffect } from 'react';
import { WifiOff, RotateCcw } from 'lucide-react';

interface NetworkBannerProps {
  onRetry?: () => void;
}

export const NetworkBanner: React.FC<NetworkBannerProps> = ({ onRetry }) => {
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="bg-amber-600 text-white px-3 py-2 text-xs font-semibold flex items-center justify-between shadow-md sticky top-0 z-50 animate-pulse">
      <div className="flex items-center space-x-2">
        <WifiOff className="w-4 h-4 shrink-0" />
        <span>⚠️ Mất kết nối internet — Dữ liệu đã nhập được giữ nguyên</span>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="bg-amber-800 hover:bg-amber-900 active:scale-95 text-white px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center space-x-1"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Thử lại</span>
        </button>
      )}
    </div>
  );
};

