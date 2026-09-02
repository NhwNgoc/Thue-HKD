import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, RotateCcw, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  message?: string;
  undoableOrderId?: string;
  onUndo?: (orderId: string) => void;
  onRetry?: () => void;
  duration?: number;
}

interface ToastProps {
  toast: ToastMessage | null;
  onClose: () => void;
}

export const Toast: React.FC<ToastProps> = ({ toast, onClose }) => {
  const [countdown, setCountdown] = useState<number>(10);

  useEffect(() => {
    if (!toast) return;
    if (toast.undoableOrderId && toast.onUndo) {
      setCountdown(10);
      const interval = setInterval(() => {
        setCountdown(prev => {
          if (prev <= 1) {
            clearInterval(interval);
            onClose();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(interval);
    } else {
      const timer = setTimeout(() => {
        onClose();
      }, toast.duration || 4000);
      return () => clearTimeout(timer);
    }
  }, [toast, onClose]);

  if (!toast) return null;

  return (
    <div className="fixed top-12 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-sm">
      <div
        className={`rounded-2xl shadow-xl p-3.5 flex items-center justify-between text-white transition-all transform animate-bounce-in ${
          toast.type === 'success'
            ? 'bg-emerald-600 border border-emerald-500'
            : toast.type === 'error'
            ? 'bg-rose-600 border border-rose-500'
            : 'bg-slate-800 border border-slate-700'
        }`}
      >
        <div className="flex items-center space-x-3 flex-1 min-w-0">
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-200 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-200 shrink-0" />
          )}
          <div className="truncate">
            <p className="font-bold text-sm leading-tight">{toast.title}</p>
            {toast.message && <p className="text-xs opacity-90 truncate">{toast.message}</p>}
          </div>
        </div>

        <div className="flex items-center space-x-2 pl-2 shrink-0">
          {toast.undoableOrderId && toast.onUndo && (
            <button
              onClick={() => {
                toast.onUndo!(toast.undoableOrderId!);
                onClose();
              }}
              className="bg-white/20 hover:bg-white/30 active:scale-95 px-2.5 py-1 rounded-lg text-xs font-bold flex items-center space-x-1 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Hoàn tác ({countdown}s)</span>
            </button>
          )}

          {toast.onRetry && (
            <button
              onClick={() => {
                toast.onRetry!();
                onClose();
              }}
              className="bg-white/25 hover:bg-white/35 active:scale-95 px-2.5 py-1 rounded-lg text-xs font-bold flex items-center space-x-1 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Thử lại</span>
            </button>
          )}

          <button onClick={onClose} className="opacity-70 hover:opacity-100 p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

