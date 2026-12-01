import { createWorker, Worker } from 'tesseract.js';

/**
 * Ảnh → văn bản bằng Tesseract.js, chạy tại backend.
 * Worker được khởi tạo 1 lần và tái sử dụng cho các lần quét sau (đỡ tốn thời gian nạp lại ngôn ngữ).
 */
let workerPromise: Promise<Worker> | null = null;

function getWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = createWorker('vie+eng');
  }
  return workerPromise;
}

export class OcrService {
  public static async imageToText(imageBuffer: Buffer): Promise<string> {
    try {
      const worker = await getWorker();
      const { data } = await worker.recognize(imageBuffer);
      return (data.text || '').trim();
    } catch (err) {
      console.warn('[Tesseract.js] OCR failed:', err);
      return '';
    }
  }
}
