import React, { useState, useEffect, useRef } from 'react';
import { Mic, X, Check, Volume2, Sparkles, RefreshCw, AlertCircle } from 'lucide-react';
import { api } from '../services/api';
import { createBrowserSpeechRecognizer, isSpeechRecognitionSupported, SttController } from '../services/speechToText';

interface VoiceMicModalProps {
  storeId: string;
  isOpen: boolean;
  onClose: () => void;
  onConfirmOrder: (orderData: any) => void;
}

export const VoiceMicModal: React.FC<VoiceMicModalProps> = ({
  storeId,
  isOpen,
  onClose,
  onConfirmOrder
}) => {
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [seconds, setSeconds] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [draft, setDraft] = useState<any | null>(null);
  const [liveTranscript, setLiveTranscript] = useState<string>('');

  const timerRef = useRef<any>(null);
  const sttRef = useRef<SttController | null>(null);
  const sttSupported = useRef<boolean>(isSpeechRecognitionSupported());

  useEffect(() => {
    if (isOpen) {
      setDraft(null);
      setLiveTranscript('');
      setSeconds(0);
      setIsRecording(false);
    }
    // Đóng modal (hoặc unmount) khi đang ghi -> dừng recognizer & timer, tránh rò rỉ mic đang mở
    return () => {
      sttRef.current?.stop();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isOpen]);

  const processTranscript = async (text: string) => {
    setIsProcessing(true);
    try {
      const res = await api.parseVoice(storeId, undefined, text);
      setDraft(res);
    } catch (err) {
      console.error(err);
      alert('Không phân tích được đơn hàng từ giọng nói, vui lòng thử lại.');
    } finally {
      setIsProcessing(false);
    }
  };

  const startRecording = () => {
    setLiveTranscript('');
    setIsRecording(true);
    setSeconds(0);

    sttRef.current = createBrowserSpeechRecognizer({
      onInterim: (text) => setLiveTranscript(text),
      onFinal: (text) => {
        setIsRecording(false);
        if (timerRef.current) clearInterval(timerRef.current);
        if (text) {
          processTranscript(text);
        } else {
          alert('Không nghe thấy nội dung nào, vui lòng thử lại hoặc chọn 1 câu mẫu bên dưới.');
        }
      },
      onError: (message) => {
        setIsRecording(false);
        if (timerRef.current) clearInterval(timerRef.current);
        alert(message);
      }
    });
    sttRef.current.start();

    timerRef.current = setInterval(() => {
      setSeconds(prev => {
        if (prev >= 14) {
          stopRecording();
          return 15;
        }
        return prev + 1;
      });
    }, 1000);
  };

  const stopRecording = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    // onend của recognizer sẽ tự gọi onFinal/xử lý transcript hiện có
    sttRef.current?.stop();
  };

  const handleSimulatePhrase = async (phrase: string) => {
    setLiveTranscript(phrase);
    await processTranscript(phrase);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4 animate-fade-in">
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl flex flex-col max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center text-amber-600">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 text-sm">Ghi đơn bằng giọng nói</h3>
              <p className="text-[11px] text-slate-400">Nhận diện giọng nói trực tiếp + AI phân tích đơn hàng</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        {!draft ? (
          <div className="py-6 flex flex-col items-center text-center">
            {isRecording ? (
              <div className="flex flex-col items-center w-full">
                <div className="relative mb-6">
                  <div className="w-24 h-24 rounded-full bg-rose-500/20 animate-ping absolute inset-0" />
                  <div className="w-24 h-24 rounded-full bg-rose-600 flex items-center justify-center text-white relative shadow-lg">
                    <Mic className="w-10 h-10 animate-pulse" />
                  </div>
                </div>

                <div className="text-xl font-black text-rose-600 mb-1">00:{String(seconds).padStart(2, '0')} / 00:15</div>
                <p className="text-xs text-slate-500 mb-4">Đang nghe... Thả nút hoặc bấm dừng để xử lý</p>

                {/* Animated Waveform */}
                <div className="flex items-center space-x-1 mb-4 h-8">
                  {[40, 70, 30, 90, 60, 100, 50, 80, 45, 95, 35].map((h, idx) => (
                    <div
                      key={idx}
                      className="w-1 bg-rose-500 rounded-full animate-pulse"
                      style={{ height: `${h}%`, animationDelay: `${idx * 80}ms` }}
                    />
                  ))}
                </div>

                {/* Live transcript preview */}
                {liveTranscript && (
                  <div className="w-full bg-white border border-rose-200 rounded-xl px-3 py-2 mb-4 text-xs text-slate-700 text-left max-h-16 overflow-y-auto">
                    "{liveTranscript}"
                  </div>
                )}

                <button
                  onClick={stopRecording}
                  className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-md active:scale-95 transition"
                >
                  Dừng & Phân tích
                </button>
              </div>
            ) : isProcessing ? (
              <div className="py-10 flex flex-col items-center">
                <RefreshCw className="w-10 h-10 text-amber-500 animate-spin mb-3" />
                <p className="font-bold text-slate-700 text-sm">AI đang phân tích câu nói...</p>
                <p className="text-xs text-slate-400 mt-1">Đang so khớp với danh mục hàng hóa của bạn</p>
              </div>
            ) : (
              <div className="w-full flex flex-col items-center">
                {sttSupported.current ? (
                  <>
                    <button
                      onClick={startRecording}
                      className="w-24 h-24 rounded-full bg-amber-500 hover:bg-amber-600 active:scale-95 text-white flex flex-col items-center justify-center shadow-lg transition mb-4"
                    >
                      <Mic className="w-10 h-10" />
                      <span className="text-[10px] font-bold mt-1">Bấm để nói</span>
                    </button>
                    <p className="text-xs text-slate-500 mb-5">Nhấn để bắt đầu nói đơn hàng (tối đa 15s)</p>
                  </>
                ) : (
                  <div className="w-full bg-amber-50 border border-amber-200 rounded-2xl p-3 mb-5 text-xs text-amber-800 flex items-start space-x-2 text-left">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>Trình duyệt/app này chưa hỗ trợ nhận diện giọng nói trực tiếp. Hãy chọn 1 câu mẫu bên dưới để thử tính năng.</span>
                  </div>
                )}

                {/* Sample Phrases */}
                <div className="w-full bg-slate-50 border border-slate-200/80 rounded-2xl p-3 text-left">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center space-x-1">
                    <Volume2 className="w-3.5 h-3.5 text-amber-500" />
                    <span>Mẫu câu thử nhanh:</span>
                  </div>
                  <div className="space-y-1.5">
                    {[
                      'Hai chai nước mắm Nam Ngư ba lăm nghìn một chai',
                      'Ba tô bún bò hai cà phê sữa đá chuyển khoản',
                      'Một trăm hai mươi nghìn tiền mặt',
                      'Hôm qua bán được năm trăm nghìn'
                    ].map((phrase, i) => (
                      <button
                        key={i}
                        onClick={() => handleSimulatePhrase(phrase)}
                        className="w-full text-left text-xs bg-white hover:bg-amber-50 active:bg-amber-100 border border-slate-200 px-3 py-2 rounded-xl text-slate-700 font-medium transition flex items-center justify-between"
                      >
                        <span>"{phrase}"</span>
                        <span className="text-[10px] text-amber-600 font-bold shrink-0 ml-2">Thử ⚡</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Draft Confirmation Sheet */
          <div className="py-3">
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 mb-4">
              <div className="text-[11px] font-bold text-amber-800 uppercase mb-1">Nội dung đã nghe:</div>
              <p className="text-xs font-semibold text-slate-700 italic">"{draft.transcript}"</p>
            </div>

            {/* Total Amount Card */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 mb-3 flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-500 font-medium">Tổng số tiền:</span>
                <div className="text-2xl font-black text-slate-900">
                  {draft.total_amount?.toLocaleString('vi-VN')} đ
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-500 font-medium">PTTT:</span>
                <div className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg mt-0.5">
                  {draft.payment_method === 'transfer' ? '🏦 Chuyển khoản' : (draft.payment_method === 'wallet' ? '📱 Ví điện tử' : '💵 Tiền mặt')}
                </div>
              </div>
            </div>

            {/* Items parsed if any */}
            {draft.items && draft.items.length > 0 && (
              <div className="mb-4">
                <div className="text-xs font-bold text-slate-700 mb-2">Chi tiết mặt hàng trích xuất:</div>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {draft.items.map((it: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs">
                      <div className="flex items-center space-x-2">
                        <span>{it.emoji || '📦'}</span>
                        <span className="font-semibold text-slate-800">{it.name}</span>
                        <span className="text-slate-400">×{it.qty}</span>
                      </div>
                      <span className="font-bold text-slate-700">{(it.amount || 0).toLocaleString('vi-VN')} đ</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-slate-100 rounded-xl p-2.5 text-[11px] text-slate-500 flex items-center space-x-2 mb-4">
              <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
              <span>Vui lòng kiểm tra lại trước khi xác nhận lưu vào sổ bán hàng.</span>
            </div>

            {/* Actions */}
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setDraft(null)}
                className="py-3 px-4 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50 active:scale-95 transition"
              >
                Nói lại
              </button>
              <button
                onClick={() => {
                  onConfirmOrder(draft);
                  onClose();
                }}
                className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md active:scale-95 transition flex items-center justify-center space-x-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Xác nhận lưu</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
