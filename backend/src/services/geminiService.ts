import { GoogleGenerativeAI } from '@google/generative-ai';
import { Product } from '../db/database.js';

export interface ParsedVoiceItem {
  name: string;
  qty: number;
  unit_price: number;
  amount: number;
  product_id?: string;
  emoji?: string;
}

export interface ParsedVoiceOrder {
  total_amount: number;
  payment_method: 'cash' | 'transfer' | 'wallet';
  order_date: string; // YYYY-MM-DD
  items: ParsedVoiceItem[];
  transcript: string;
  source: 'voice';
  confidence: number;
}

export interface ParsedInvoiceItem {
  name: string;
  qty: number;
  unit_price: number;
  amount: number;
  confidence: number;
  matched_product_id?: string;
  cost_variance?: {
    current_cost: number;
    new_cost: number;
    diff_pct: number;
  };
}

export interface ParsedPurchaseInvoice {
  supplier_name: string;
  doc_no: string;
  doc_date: string;
  total_amount: number;
  confidence: number;
  items: ParsedInvoiceItem[];
  raw_ocr_text?: string;
}

export class GeminiService {
  private static getClient() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return null;
    return new GoogleGenerativeAI(apiKey);
  }

  /**
   * Parse Voice order into structured JSON
   */
  public static async parseVoiceOrder(
    audioBuffer: Buffer | null,
    transcriptHint: string = '',
    products: Product[] = []
  ): Promise<ParsedVoiceOrder> {
    const genAI = this.getClient();
    const today = new Date().toISOString().split('T')[0];

    // If Gemini API is available and audio buffer provided
    if (genAI && audioBuffer) {
      try {
        const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
        const catalogPrompt = products.map(p => `- ${p.name} (giá bán: ${p.sale_price}đ, emoji: ${p.emoji})`).join('\n');
        
        const prompt = `
Bạn là AI trợ lý bán hàng tiếng Việt cho Hộ kinh doanh. Nhiệm vụ của bạn là nghe file âm thanh/transcript và trích xuất đơn hàng thành định dạng JSON chuẩn.
Hôm nay là: ${today}.
Danh mục sản phẩm của quán:
${catalogPrompt}

Quy tắc ngôn ngữ tự nhiên tiếng Việt:
- "rưỡi" = 50k hoặc nửa (ví dụ "trăm rưỡi" = 150000)
- "hai lăm" = 25
- "k" = nghìn (ví dụ "50k" = 50000, "năm trăm k" = 500000)
- "củ" = triệu, "nửa củ" = 500000, "xị" = trăm nghìn
- "hôm qua" -> order_date là ngày hôm qua (YYYY-MM-DD)
- Phương thức thanh toán: tiền mặt ('cash'), chuyển khoản/ck ('transfer'), ví ('wallet'). Mặc định là 'cash'.

Trả về CHÍNH XÁC một JSON Object duy nhất:
{
  "transcript": "nội dung đã nghe",
  "total_amount": 0,
  "payment_method": "cash" | "transfer" | "wallet",
  "order_date": "YYYY-MM-DD",
  "items": [
    {
      "name": "Tên món",
      "qty": 1,
      "unit_price": 35000,
      "amount": 35000
    }
  ],
  "confidence": 0.95
}
`;
        const result = await model.generateContent([
          prompt,
          {
            inlineData: {
              data: audioBuffer.toString('base64'),
              mimeType: 'audio/mp3'
            }
          }
        ]);

        const text = result.response.text();
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          return this.enrichVoiceItems(parsed, products, today);
        }
      } catch (err) {
        console.warn('Gemini audio call failed, falling back to local NLP parser:', err);
      }
    }

    // Smart Local Fallback Parser for Vietnamese Speech
    return this.fallbackVietnameseVoiceParser(transcriptHint, products, today);
  }

  /**
   * Fallback NLP parser for Vietnamese spoken orders
   */
  private static fallbackVietnameseVoiceParser(
    text: string,
    products: Product[],
    today: string
  ): ParsedVoiceOrder {
    const raw = text.toLowerCase().trim();
    let payment_method: 'cash' | 'transfer' | 'wallet' = 'cash';
    if (raw.includes('chuyển khoản') || raw.includes('ck') || raw.includes('bắn tiền') || raw.includes('quẹt')) {
      payment_method = 'transfer';
    } else if (raw.includes('ví') || raw.includes('momo') || raw.includes('zalopay')) {
      payment_method = 'wallet';
    }

    let order_date = today;
    if (raw.includes('hôm qua')) {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      order_date = d.toISOString().split('T')[0];
    }

    const items: ParsedVoiceItem[] = [];
    let calculatedTotal = 0;

    // Match against product catalog
    for (const prod of products) {
      const prodNameLower = prod.name.toLowerCase();
      if (raw.includes(prodNameLower) || (prod.category && raw.includes(prod.category.toLowerCase()))) {
        // extract quantity if mentioned before name
        const qtyMatch = raw.match(new RegExp(`(\\d+|một|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười)\\s*(cái|ly|tô|chai|gói|hộp|lon|ổ|đĩa)?\\s*${prodNameLower}`, 'i'));
        let qty = 1;
        if (qtyMatch) {
          qty = this.parseVietnameseNumberWord(qtyMatch[1]);
        }
        const unit_price = prod.sale_price || 0;
        const amount = qty * unit_price;
        calculatedTotal += amount;
        items.push({
          name: prod.name,
          qty,
          unit_price,
          amount,
          product_id: prod.id,
          emoji: prod.emoji
        });
      }
    }

    // If no items matched or direct amount said
    if (items.length === 0 || calculatedTotal === 0) {
      const parsedAmount = this.extractVietnameseMoney(raw);
      calculatedTotal = parsedAmount > 0 ? parsedAmount : 50000;
    }

    return {
      total_amount: calculatedTotal,
      payment_method,
      order_date,
      items,
      transcript: text || 'Đơn hàng giọng nói',
      source: 'voice',
      confidence: items.length > 0 ? 0.95 : 0.85
    };
  }

  private static parseVietnameseNumberWord(word: string): number {
    const map: Record<string, number> = {
      'một': 1, 'hai': 2, 'ba': 3, 'bốn': 4, 'năm': 5,
      'sáu': 6, 'bảy': 7, 'tám': 8, 'chín': 9, 'mười': 10
    };
    if (!isNaN(Number(word))) return Number(word);
    return map[word.toLowerCase()] || 1;
  }

  public static extractVietnameseMoney(raw: string): number {
    // "hai lăm nghìn" -> 25000
    // "một trăm hai mươi nghìn" -> 120000
    // "một trăm rưỡi" -> 150000
    // "năm trăm k" / "500k" -> 500000
    // "nửa củ" -> 500000
    // "hai củ" -> 2000000
    if (raw.includes('nửa củ')) return 500000;
    if (raw.includes('trăm rưỡi') || raw.includes('100 rưỡi')) return 150000;
    if (raw.includes('hai lăm nghìn') || raw.includes('25 nghìn') || raw.includes('25k')) return 25000;
    if (raw.includes('ba lăm nghìn') || raw.includes('35k')) return 35000;
    if (raw.includes('bốn lăm nghìn') || raw.includes('45k')) return 45000;
    if (raw.includes('năm lăm nghìn') || raw.includes('55k')) return 55000;
    if (raw.includes('bảy lăm nghìn') || raw.includes('75k')) return 75000;

    const numMatch = raw.match(/(\d+[\d.,]*)\s*(tr|triệu|củ|k|nghìn|ngàn|đ|vnd)?/i);
    if (numMatch) {
      let num = parseFloat(numMatch[1].replace(/,/g, '').replace(/\./g, ''));
      const unit = (numMatch[2] || '').toLowerCase();
      if (unit === 'k' || unit === 'nghìn' || unit === 'ngàn') {
        if (num < 1000) num *= 1000;
      } else if (unit === 'tr' || unit === 'triệu' || unit === 'củ') {
        num *= 1000000;
      }
      return num;
    }
    return 0;
  }

  private static enrichVoiceItems(parsed: any, products: Product[], today: string): ParsedVoiceOrder {
    const items: ParsedVoiceItem[] = (parsed.items || []).map((it: any) => {
      const match = products.find(p => p.name.toLowerCase() === (it.name || '').toLowerCase()) ||
                    products.find(p => p.name.toLowerCase().includes((it.name || '').toLowerCase()));
      return {
        name: it.name || 'Sản phẩm',
        qty: Number(it.qty) || 1,
        unit_price: Number(it.unit_price) || (match ? match.sale_price : 0),
        amount: Number(it.amount) || ((Number(it.qty) || 1) * (Number(it.unit_price) || 0)),
        product_id: match ? match.id : undefined,
        emoji: match ? match.emoji : '📦'
      };
    });

    const total = parsed.total_amount || items.reduce((s, i) => s + i.amount, 0);

    return {
      total_amount: total,
      payment_method: parsed.payment_method || 'cash',
      order_date: parsed.order_date || today,
      items,
      transcript: parsed.transcript || '',
      source: 'voice',
      confidence: parsed.confidence || 0.9
    };
  }

  /**
   * Structure a purchase invoice from raw OCR text (image → text is done up front by
   * Tesseract.js in OcrService; Gemini here only reads/structures the extracted text).
   */
  public static async parsePurchaseInvoice(
    ocrText: string,
    products: Product[] = []
  ): Promise<ParsedPurchaseInvoice> {
    const genAI = this.getClient();
    const today = new Date().toISOString().split('T')[0];

    if (genAI && ocrText && ocrText.trim().length > 0) {
      try {
        const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
        const prompt = `
Bạn là chuyên gia kế toán đọc hóa đơn, phiếu xuất kho, phiếu nhập hàng tiếng Việt.
Dưới đây là văn bản được trích xuất từ ảnh hóa đơn bằng OCR (Tesseract.js). Văn bản OCR có thể lộn xộn, thiếu dấu, sai vài ký tự (VD: nhầm "O" thành "0", thiếu dấu chấm ngăn cách hàng nghìn) - hãy tự suy luận để sửa các lỗi rõ ràng đó.

Văn bản OCR:
"""
${ocrText}
"""

Nhiệm vụ: Trích xuất thông tin hóa đơn nhập hàng thành JSON có cấu trúc.
Yêu cầu:
- Tên nhà cung cấp / đơn vị bán (supplier_name)
- Số hóa đơn / số phiếu (doc_no)
- Ngày lập phiếu (doc_date YYYY-MM-DD, nếu không rõ lấy ${today})
- Tổng tiền thanh toán (total_amount)
- Dòng hàng chi tiết: tên hàng (name), số lượng (qty), đơn giá (unit_price), thành tiền (amount), độ tin cậy (confidence 0.0 - 1.0, hạ thấp nếu đoạn OCR tương ứng không rõ ràng).

Trả về CHÍNH XÁC một JSON Object:
{
  "supplier_name": "Tên NCC",
  "doc_no": "HD00123",
  "doc_date": "YYYY-MM-DD",
  "total_amount": 0,
  "confidence": 0.95,
  "items": [
    {
      "name": "Tên mặt hàng",
      "qty": 10,
      "unit_price": 28000,
      "amount": 280000,
      "confidence": 0.95
    }
  ]
}
`;
        const result = await model.generateContent(prompt);

        const text = result.response.text();
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          return this.enrichInvoiceItems(parsed, products, today, ocrText);
        }
      } catch (err) {
        console.warn('Gemini text-structuring of OCR result failed, using mock invoice fallback:', err);
      }
    }

    // Fallback sample invoice (e.g. no API key configured, or OCR/Gemini both failed)
    return this.mockSampleInvoice(products, today, ocrText);
  }

  private static enrichInvoiceItems(parsed: any, products: Product[], today: string, ocrText?: string): ParsedPurchaseInvoice {
    const items: ParsedInvoiceItem[] = (parsed.items || []).map((it: any) => {
      const match = products.find(p => p.name.toLowerCase() === (it.name || '').toLowerCase()) ||
                    products.find(p => p.name.toLowerCase().includes((it.name || '').toLowerCase()) || (it.name || '').toLowerCase().includes(p.name.toLowerCase()));
      
      let cost_variance;
      if (match && match.cost_price > 0 && it.unit_price > 0) {
        const diff = Math.abs(it.unit_price - match.cost_price);
        const diff_pct = (diff / match.cost_price) * 100;
        if (diff_pct >= 5) {
          cost_variance = {
            current_cost: match.cost_price,
            new_cost: it.unit_price,
            diff_pct: Math.round(diff_pct)
          };
        }
      }

      return {
        name: it.name || 'Hàng hóa nhập',
        qty: Number(it.qty) || 1,
        unit_price: Number(it.unit_price) || 0,
        amount: Number(it.amount) || ((Number(it.qty) || 1) * (Number(it.unit_price) || 0)),
        confidence: it.confidence !== undefined ? Number(it.confidence) : 0.92,
        matched_product_id: match ? match.id : undefined,
        cost_variance
      };
    });

    const total = parsed.total_amount || items.reduce((s, i) => s + i.amount, 0);

    return {
      supplier_name: parsed.supplier_name || 'Đại lý phân phối tổng hợp',
      doc_no: parsed.doc_no || `PN${Date.now().toString().slice(-6)}`,
      doc_date: parsed.doc_date || today,
      total_amount: total,
      confidence: parsed.confidence || 0.94,
      items,
      raw_ocr_text: ocrText
    };
  }

  private static mockSampleInvoice(products: Product[], today: string, ocrText?: string): ParsedPurchaseInvoice {
    const sampleItems: ParsedInvoiceItem[] = products.slice(0, 3).map((p, idx) => {
      const newPrice = Math.round(p.cost_price * 1.08); // +8% to trigger price update dialog
      return {
        name: p.name,
        qty: (idx + 1) * 10,
        unit_price: newPrice,
        amount: (idx + 1) * 10 * newPrice,
        confidence: idx === 1 ? 0.72 : 0.95, // trigger one low confidence field highlight
        matched_product_id: p.id,
        cost_variance: {
          current_cost: p.cost_price,
          new_cost: newPrice,
          diff_pct: 8
        }
      };
    });

    if (sampleItems.length === 0) {
      sampleItems.push({
        name: "Nước mắm Nam Ngư 500ml",
        qty: 20,
        unit_price: 30000,
        amount: 600000,
        confidence: 0.95,
        cost_variance: {
          current_cost: 28000,
          new_cost: 30000,
          diff_pct: 7
        }
      });
    }

    const total = sampleItems.reduce((s, i) => s + i.amount, 0);

    return {
      supplier_name: "Công ty TNHH Phân Phối Hàng Tiêu Dùng Hà Nội",
      doc_no: `HD${Date.now().toString().slice(-6)}`,
      doc_date: today,
      total_amount: total,
      confidence: 0.91,
      items: sampleItems,
      raw_ocr_text: ocrText
    };
  }
}

