/**
 * Lớp trừu tượng Speech-to-Text (STT) cho VoiceMicModal.
 *
 * Hiện dùng Web Speech API có sẵn trong trình duyệt (miễn phí, không cần API key,
 * chạy hoàn toàn ở client — không cần đổi backend).
 *
 * Để sau này đổi sang ElevenLabs (https://elevenlabs.io/docs/capabilities/speech-to-text,
 * hỗ trợ tiếng Việt rất tốt, ~150ms latency ở chế độ streaming): viết thêm một hàm
 * `createElevenLabsRecognizer(callbacks): SttController` trong file này — thu âm bằng
 * MediaRecorder, gửi lên 1 endpoint backend mới (vd POST /api/orders/voice/stream) gọi
 * ElevenLabs `POST https://api.elevenlabs.io/v1/speech-to-text` (header `xi-api-key`,
 * `model_id=scribe_v2`, `language_code=vi`), rồi gọi `onFinal(text)` với kết quả trả về.
 * VoiceMicModal.tsx chỉ cần đổi 1 dòng gọi hàm tạo recognizer, không cần sửa gì khác vì
 * nó chỉ phụ thuộc vào interface SttController/SttCallbacks bên dưới.
 */

export interface SttController {
  start(): void;
  stop(): void;
}

export interface SttCallbacks {
  /** Gọi liên tục trong lúc đang nói, để hiển thị preview theo thời gian thực. */
  onInterim: (text: string) => void;
  /** Gọi khi có kết quả cuối cùng cho 1 đoạn nói (hoặc khi stop()). */
  onFinal: (text: string) => void;
  /** Gọi khi có lỗi (từ chối quyền mic, không có mạng, không nghe thấy gì...). */
  onError: (message: string) => void;
}

function getSpeechRecognitionCtor(): (new () => any) | null {
  if (typeof window === 'undefined') return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

function mapErrorMessage(errorCode: string): string {
  switch (errorCode) {
    case 'not-allowed':
    case 'permission-denied':
      return 'Bạn chưa cấp quyền micro cho trình duyệt/app. Vui lòng cấp quyền rồi thử lại.';
    case 'no-speech':
      return 'Không nghe thấy giọng nói. Vui lòng nói to và rõ hơn.';
    case 'audio-capture':
      return 'Không tìm thấy micro trên thiết bị này.';
    case 'network':
      return 'Lỗi kết nối mạng khi nhận diện giọng nói.';
    case 'service-not-allowed':
      return 'Trình duyệt/app này không cho phép dùng dịch vụ nhận diện giọng nói.';
    default:
      return 'Không nhận diện được giọng nói, vui lòng thử lại.';
  }
}

export function createBrowserSpeechRecognizer(callbacks: SttCallbacks): SttController {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    return {
      start: () => callbacks.onError('Trình duyệt/app này không hỗ trợ nhận diện giọng nói trực tiếp.'),
      stop: () => {}
    };
  }

  const recognition = new Ctor();
  recognition.lang = 'vi-VN';
  recognition.continuous = true;
  recognition.interimResults = true;

  let finalText = '';
  let stoppedManually = false;

  recognition.onresult = (event: any) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      const text = result[0]?.transcript || '';
      if (result.isFinal) {
        finalText = `${finalText} ${text}`.trim();
      } else {
        interim += text;
      }
    }
    callbacks.onInterim(`${finalText} ${interim}`.trim());
  };

  recognition.onerror = (event: any) => {
    // 'no-speech' thường tự bắn ra khi im lặng quá lâu dù người dùng chưa bấm dừng — bỏ qua nếu đã có nội dung.
    if (event.error === 'no-speech' && finalText) return;
    callbacks.onError(mapErrorMessage(event.error));
  };

  recognition.onend = () => {
    if (stoppedManually || finalText) {
      callbacks.onFinal(finalText.trim());
    }
  };

  return {
    start: () => {
      finalText = '';
      stoppedManually = false;
      try {
        recognition.start();
      } catch (err) {
        callbacks.onError('Không thể bắt đầu ghi âm. Vui lòng thử lại.');
      }
    },
    stop: () => {
      stoppedManually = true;
      recognition.stop();
    }
  };
}
