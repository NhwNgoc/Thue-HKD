import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import path from 'path';
import { fileURLToPath } from 'url';
import { db, Store } from '../db/database.js';
import { TaxEngine } from './taxEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Arial supports Vietnamese diacritics (the standard PDFKit fonts do not),
// needed to render the real text of Mẫu 01/TKN-CNKD.
const FONT_DIR = path.resolve(__dirname, '../../assets/fonts');
const FONT_REGULAR = path.join(FONT_DIR, 'Arial.ttf');
const FONT_BOLD = path.join(FONT_DIR, 'Arial-Bold.ttf');
const FONT_ITALIC = path.join(FONT_DIR, 'Arial-Italic.ttf');

function registerVietnameseFonts(doc: PDFKit.PDFDocument) {
  doc.registerFont('VN', FONT_REGULAR);
  doc.registerFont('VN-Bold', FONT_BOLD);
  doc.registerFont('VN-Italic', FONT_ITALIC);
}

/** Draws a checkbox glyph (☐/☒) followed by a label; returns the y position after the label. */
function drawCheckbox(doc: PDFKit.PDFDocument, x: number, y: number, checked: boolean, label: string, width: number, fontSize = 9): number {
  const boxSize = 8;
  doc.rect(x, y + 1.5, boxSize, boxSize).lineWidth(0.7).stroke();
  if (checked) {
    doc.font('VN-Bold').fontSize(8).text('X', x + 1.5, y + 2.2);
  }
  doc.font('VN').fontSize(fontSize);
  const textWidth = width - boxSize - 6;
  const h = doc.heightOfString(label, { width: textWidth });
  doc.text(label, x + boxSize + 6, y, { width: textWidth });
  return y + Math.max(boxSize + 5, h + 3);
}

interface TableCol {
  header: string;
  width: number;
  align?: 'left' | 'center' | 'right';
}

/** Draws one bordered table row, wrapping text and returning the y position after the row (handles page breaks). */
function drawTableRow(doc: PDFKit.PDFDocument, x: number, y: number, cols: TableCol[], cells: string[], opts: { bold?: boolean; fontSize?: number; shade?: boolean } = {}): number {
  const fontSize = opts.fontSize || 7.5;
  const paddingX = 3;
  const paddingY = 3;
  const bottomLimit = doc.page.height - doc.page.margins.bottom;

  doc.font(opts.bold ? 'VN-Bold' : 'VN').fontSize(fontSize);
  let rowHeight = 14;
  cells.forEach((c, i) => {
    const h = doc.heightOfString(c || '', { width: cols[i].width - paddingX * 2 });
    rowHeight = Math.max(rowHeight, h + paddingY * 2);
  });

  if (y + rowHeight > bottomLimit) {
    doc.addPage();
    y = doc.page.margins.top;
  }

  if (opts.shade) {
    doc.rect(x, y, cols.reduce((a, c) => a + c.width, 0), rowHeight).fill('#eeeeee');
  }

  let cx = x;
  cells.forEach((c, i) => {
    doc.rect(cx, y, cols[i].width, rowHeight).lineWidth(0.6).strokeColor('#888888').stroke();
    doc.fillColor('black').font(opts.bold ? 'VN-Bold' : 'VN').fontSize(fontSize)
      .text(c || '', cx + paddingX, y + paddingY, { width: cols[i].width - paddingX * 2, align: cols[i].align || 'left' });
    cx += cols[i].width;
  });

  return y + rowHeight;
}

function fmtMoney(n: number): string {
  return n.toLocaleString('vi-VN');
}

export class ExportService {
  /**
   * Export S1a-HKD (TT 152/2025/TT-BTC) Excel
   */
  public static async generateS1aLedger(storeId: string, year: number): Promise<Buffer> {
    const store = db.data.stores.find(s => s.id === storeId);
    if (!store) throw new Error('Store not found');

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'App HKD';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet(`S1a-HKD_${year}`);

    // Headers & Metadata (A1:B1 and C1:C3 without overlapping)
    sheet.mergeCells('A1:B1');
    sheet.getCell('A1').value = `Hộ kinh doanh: ${store.name}`;
    sheet.getCell('A1').font = { bold: true, size: 11 };

    sheet.mergeCells('A2:B2');
    sheet.getCell('A2').value = `Mã số thuế: ${store.tax_code || 'Chưa cập nhật'}`;

    sheet.mergeCells('A3:B3');
    sheet.getCell('A3').value = `Địa chỉ: ${store.address || 'Chưa cập nhật'}`;

    sheet.mergeCells('C1:C3');
    sheet.getCell('C1').value = `Mẫu số S1a-HKD\n(Ban hành kèm theo TT 152/2025/TT-BTC\nngày 31/12/2025 của Bộ Tài chính)`;
    sheet.getCell('C1').alignment = { wrapText: true, horizontal: 'right' };
    sheet.getCell('C1').font = { italic: true, size: 9 };

    // Title
    sheet.mergeCells('A5:C5');
    sheet.getCell('A5').value = `SỔ DOANH THU BÁN HÀNG HÓA, DỊCH VỤ`;
    sheet.getCell('A5').font = { bold: true, size: 14 };
    sheet.getCell('A5').alignment = { horizontal: 'center' };

    sheet.mergeCells('A6:C6');
    sheet.getCell('A6').value = `Năm: ${year}`;
    sheet.getCell('A6').font = { italic: true, size: 11 };
    sheet.getCell('A6').alignment = { horizontal: 'center' };

    // Table Headers
    const headerRow = sheet.getRow(8);
    headerRow.values = ['Ngày, tháng ghi sổ', 'Diễn giải nội dung doanh thu bán hàng hóa, dịch vụ', 'Số tiền (VNĐ)'];
    headerRow.font = { bold: true };
    headerRow.alignment = { horizontal: 'center', vertical: 'middle' };

    const colCodeRow = sheet.getRow(9);
    colCodeRow.values = ['A', 'B', '1'];
    colCodeRow.font = { italic: true };
    colCodeRow.alignment = { horizontal: 'center' };

    sheet.columns = [
      { width: 22 },
      { width: 45 },
      { width: 25 }
    ];

    // Filter sales orders for store and group by date
    const startDate = `${year}-01-01`;
    const endDate = `${year}-12-31`;
    const orders = db.data.sales_orders.filter(o =>
      o.store_id === storeId &&
      !o.deleted_at &&
      o.order_date >= startDate &&
      o.order_date <= endDate
    );

    // Group daily
    const dailyMap: Record<string, { count: number; total: number }> = {};
    for (const ord of orders) {
      if (!dailyMap[ord.order_date]) {
        dailyMap[ord.order_date] = { count: 0, total: 0 };
      }
      dailyMap[ord.order_date].count += 1;
      dailyMap[ord.order_date].total += ord.total_amount;
    }

    const sortedDates = Object.keys(dailyMap).sort();
    let rowIndex = 10;
    let grandTotal = 0;

    for (const d of sortedDates) {
      const data = dailyMap[d];
      grandTotal += data.total;

      const [y, m, day] = d.split('-');
      const formattedDate = `${day}/${m}/${y}`;

      const row = sheet.getRow(rowIndex++);
      row.values = [
        formattedDate,
        `Doanh thu bán hàng ngày ${formattedDate} (${data.count} đơn)`,
        data.total
      ];
      row.getCell(3).numFmt = '#,##0';
    }

    // Total Row
    const totalRow = sheet.getRow(rowIndex++);
    totalRow.values = ['TỔNG CỘNG', '', grandTotal];
    totalRow.font = { bold: true };
    totalRow.getCell(3).numFmt = '#,##0';

    // Signatures
    rowIndex += 2;
    sheet.getCell(`C${rowIndex}`).value = `Ngày ..... tháng ..... năm ${year + 1}`;
    sheet.getCell(`C${rowIndex}`).alignment = { horizontal: 'center' };
    sheet.getCell(`C${rowIndex}`).font = { italic: true };

    rowIndex++;
    sheet.getCell(`A${rowIndex}`).value = 'NGƯỜI GHI SỔ';
    sheet.getCell(`A${rowIndex}`).font = { bold: true };
    sheet.getCell(`A${rowIndex}`).alignment = { horizontal: 'center' };

    sheet.getCell(`C${rowIndex}`).value = 'CHỦ HỘ KINH DOANH';
    sheet.getCell(`C${rowIndex}`).font = { bold: true };
    sheet.getCell(`C${rowIndex}`).alignment = { horizontal: 'center' };

    rowIndex++;
    sheet.getCell(`A${rowIndex}`).value = '(Ký, ghi rõ họ tên)';
    sheet.getCell(`A${rowIndex}`).font = { italic: true, size: 9 };
    sheet.getCell(`A${rowIndex}`).alignment = { horizontal: 'center' };

    sheet.getCell(`C${rowIndex}`).value = '(Ký, ghi rõ họ tên)';
    sheet.getCell(`C${rowIndex}`).font = { italic: true, size: 9 };
    sheet.getCell(`C${rowIndex}`).alignment = { horizontal: 'center' };

    return (await workbook.xlsx.writeBuffer()) as unknown as Buffer;
  }

  /**
   * Export full order list: STT, product names, price, order date
   */
  public static async generateOrderList(storeId: string): Promise<Buffer> {
    const store = db.data.stores.find(s => s.id === storeId);
    if (!store) throw new Error('Store not found');

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'App HKD';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Danh Sách Đơn Hàng');

    sheet.mergeCells('A1:D1');
    sheet.getCell('A1').value = `DANH SÁCH ĐƠN HÀNG - ${store.name}`;
    sheet.getCell('A1').font = { bold: true, size: 14 };
    sheet.getCell('A1').alignment = { horizontal: 'center' };

    const header = sheet.getRow(3);
    header.values = ['STT', 'Tên sản phẩm', 'Giá tiền (đ)', 'Ngày tạo đơn'];
    header.font = { bold: true };
    header.alignment = { horizontal: 'center', vertical: 'middle' };

    sheet.columns = [
      { width: 8 },
      { width: 40 },
      { width: 20 },
      { width: 16 }
    ];

    const orders = db.data.sales_orders
      .filter(o => o.store_id === storeId && !o.deleted_at)
      .sort((a, b) => a.order_date.localeCompare(b.order_date) || a.created_at.localeCompare(b.created_at));

    let rowIndex = 4;
    let stt = 1;
    let grandTotal = 0;

    for (const o of orders) {
      const items = db.data.sales_items.filter(i => i.order_id === o.id);
      const productNames = items.map(i => i.name_raw).filter(Boolean).join(', ');
      const [y, m, d] = o.order_date.split('-');
      const formattedDate = `${d}/${m}/${y}`;

      const row = sheet.getRow(rowIndex++);
      row.values = [stt++, productNames || '(Đơn nhanh, không có chi tiết sản phẩm)', o.total_amount, formattedDate];
      row.getCell(3).numFmt = '#,##0';
      row.alignment = { vertical: 'middle', wrapText: true };
      grandTotal += o.total_amount;
    }

    const totalRow = sheet.getRow(rowIndex++);
    totalRow.values = ['', 'TỔNG CỘNG', grandTotal, ''];
    totalRow.font = { bold: true };
    totalRow.getCell(3).numFmt = '#,##0';

    return (await workbook.xlsx.writeBuffer()) as unknown as Buffer;
  }

  /**
   * Export Full Sales Details Excel
   */
  public static async generateSalesDetail(storeId: string, fromDate: string, toDate: string): Promise<Buffer> {
    const store = db.data.stores.find(s => s.id === storeId);
    if (!store) throw new Error('Store not found');

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Chi Tiết Bán Hàng');

    sheet.addRow([`BẢNG KÊ CHI TIẾT ĐƠN HÀNG - ${store.name}`]);
    sheet.addRow([`Kỳ: từ ${fromDate} đến ${toDate}`]);
    sheet.addRow([]);

    const header = sheet.addRow(['Mã đơn', 'Ngày', 'Giờ', 'PTTT', 'Nguồn', 'Doanh thu (đ)', 'Giá vốn (đ)', 'Lãi gộp (đ)', 'Ghi chú']);
    header.font = { bold: true };

    const orders = db.data.sales_orders.filter(o =>
      o.store_id === storeId &&
      !o.deleted_at &&
      o.order_date >= fromDate &&
      o.order_date <= toDate
    );

    let totalRev = 0;
    let totalCost = 0;

    for (const o of orders) {
      totalRev += o.total_amount;
      totalCost += o.cost_amount || 0;
      const profit = o.total_amount - (o.cost_amount || 0);
      const pMethod = o.payment_method === 'cash' ? 'Tiền mặt' : (o.payment_method === 'transfer' ? 'Chuyển khoản' : 'Ví điện tử');
      const pSource = o.source === 'voice' ? 'Giọng nói' : (o.source === 'detail' ? 'Chi tiết' : 'Nhanh');

      sheet.addRow([
        o.id.slice(0, 8),
        o.order_date,
        o.order_time,
        pMethod,
        pSource,
        o.total_amount,
        o.cost_amount || 0,
        profit,
        o.voice_transcript || o.note || ''
      ]);
    }

    const totalRow = sheet.addRow(['TỔNG CỘNG', '', '', '', '', totalRev, totalCost, totalRev - totalCost, '']);
    totalRow.font = { bold: true };

    sheet.columns = [
      { width: 12 }, { width: 14 }, { width: 10 }, { width: 14 }, { width: 12 },
      { width: 18 }, { width: 18 }, { width: 18 }, { width: 25 }
    ];

    return (await workbook.xlsx.writeBuffer()) as unknown as Buffer;
  }

  /** Maps our internal sector code to the official Mẫu 01/TKN-CNKD Table A row (§1.x, mã [08x]). */
  private static mapSectorToFormRow(code: string): { stt: string; ma: string; label: string } {
    switch (code) {
      case 'RETAIL':
        return { stt: '1.1', ma: '[08a]', label: 'Phân phối, cung cấp hàng hóa' };
      case 'FNB':
        return { stt: '1.2', ma: '[08b]', label: 'Dịch vụ, xây dựng không bao thầu nguyên vật liệu (Dịch vụ ăn uống)' };
      case 'SERVICE':
        return { stt: '1.2', ma: '[08b]', label: 'Dịch vụ, xây dựng không bao thầu nguyên vật liệu' };
      default:
        return { stt: '1.6', ma: '[08g]', label: 'Hoạt động kinh doanh khác' };
    }
  }

  /**
   * Export Tax Declaration - Mẫu 01/TKN-CNKD (TT 50/2026/TT-BTC), reconstructed to match
   * the official form's structure, legal wording and field codes, filled with the store's data.
   */
  public static async generateDeclarationPdf(storeId: string, year: number): Promise<Buffer> {
    const store = db.data.stores.find(s => s.id === storeId);
    if (!store) throw new Error('Store not found');

    const taxStatus = TaxEngine.calculateStatus(storeId, year);
    const isExempt = taxStatus.is_exempt;

    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({ size: 'A4', margin: 40 });
        const buffers: Buffer[] = [];

        doc.on('data', buffers.push.bind(buffers));
        doc.on('end', () => resolve(Buffer.concat(buffers)));

        registerVietnameseFonts(doc);

        const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
        const left = doc.page.margins.left;

        // ---- Header: quốc hiệu (left) + mẫu số box (right) ----
        const headerTop = doc.y;
        doc.font('VN-Bold').fontSize(12).text('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', left, headerTop, { width: 300, align: 'center' });
        doc.font('VN-Bold').fontSize(11).text('Độc lập - Tự do - Hạnh phúc', left, doc.y + 2, { width: 300, align: 'center' });

        const boxX = left + 320;
        const boxW = contentWidth - 320;
        doc.rect(boxX, headerTop - 2, boxW, 54).lineWidth(0.7).stroke();
        doc.font('VN-Bold').fontSize(9).text('Mẫu số: 01/TKN-CNKD', boxX + 6, headerTop + 4, { width: boxW - 12, align: 'center' });
        doc.font('VN-Italic').fontSize(7.5).text('(Kèm theo Thông tư số 50/2026/TT-BTC ngày 13 tháng 5 năm 2026 của Bộ trưởng Bộ Tài chính)', boxX + 6, doc.y + 2, { width: boxW - 12, align: 'center' });

        doc.y = headerTop + 60;
        doc.x = left;

        // ---- Title ----
        doc.font('VN-Bold').fontSize(13).text('THÔNG BÁO DOANH THU/TỜ KHAI THUẾ NĂM', left, doc.y, { width: contentWidth, align: 'center' });
        doc.moveDown(0.3);
        doc.font('VN-Italic').fontSize(8).text(
          '(Áp dụng đối với hộ kinh doanh, cá nhân kinh doanh có doanh thu năm từ 01 tỷ đồng trở xuống; hộ kinh doanh, cá nhân kinh doanh nộp thuế TNCN theo phương pháp thuế suất nhân với doanh thu tính thuế đề nghị hoàn thuế; cá nhân trực tiếp ký hợp đồng làm đại lý xổ số, bảo hiểm, bán hàng đa cấp, hoạt động kinh doanh khác chưa khấu trừ, nộp thuế trong năm)',
          left, doc.y, { width: contentWidth, align: 'center' }
        );
        doc.moveDown(0.6);

        // ---- Checkboxes ----
        let cy = doc.y;
        cy = drawCheckbox(doc, left, cy, isExempt, 'Hộ kinh doanh, cá nhân kinh doanh có doanh thu năm từ 01 tỷ đồng trở xuống', contentWidth);
        cy = drawCheckbox(doc, left, cy, false, 'Hộ kinh doanh, cá nhân kinh doanh mới ra kinh doanh có doanh thu năm từ 01 tỷ đồng trở xuống', contentWidth);
        cy = drawCheckbox(doc, left, cy, false, 'Hộ kinh doanh, cá nhân kinh doanh nộp thuế TNCN theo phương pháp thuế suất nhân với doanh thu tính thuế đề nghị hoàn thuế', contentWidth);
        cy = drawCheckbox(doc, left, cy, false, 'Cá nhân trực tiếp ký hợp đồng làm đại lý xổ số, bảo hiểm, bán hàng đa cấp, hoạt động kinh doanh khác chưa khấu trừ, nộp thuế trong năm', contentWidth);
        cy = drawCheckbox(doc, left, cy, false, 'Cho phép điều chỉnh, bổ sung các tờ khai Mẫu số 01/CNKD đã kê khai theo Thông tư số 40/2021/TT-BTC, Thông tư số 18/2026/TT-BTC; tờ khai Mẫu số 02/TMĐT đã kê khai theo Nghị định số 117/2025/NĐ-CP', contentWidth);
        doc.y = cy + 4;
        doc.x = left;

        // ---- [01]-[07] Taxpayer info ----
        doc.font('VN-Bold').fontSize(9);
        doc.text(`[01] Kỳ tính thuế: [01a] Năm ${year}`, left, doc.y, { width: contentWidth });
        doc.moveDown(0.3);
        const line2Y = doc.y;
        doc.font('VN-Bold').fontSize(9).text('[02] Lần đầu:', left, line2Y, { width: 70 });
        drawCheckbox(doc, left + 72, line2Y, true, '', 20);
        doc.font('VN-Bold').fontSize(9).text('[03] Bổ sung lần thứ: ....', left + 180, line2Y, { width: 250 });
        doc.y = line2Y + 14;
        doc.x = left;

        doc.font('VN-Bold').fontSize(9).text(`[04] Người nộp thuế: `, left, doc.y, { continued: true }).font('VN').text(store.name);
        doc.font('VN').fontSize(9).text(`[05] Mã số thuế: ${store.tax_code || '(Chưa cập nhật)'}`, left, doc.y + 2);
        doc.moveDown(0.5);

        // ---- A. XÁC ĐỊNH NGHĨA VỤ THUẾ GTGT, TNCN ----
        doc.font('VN-Bold').fontSize(11).text('A. XÁC ĐỊNH NGHĨA VỤ THUẾ GTGT, TNCN', left, doc.y, { width: contentWidth });
        doc.font('VN-Italic').fontSize(8).text('Đơn vị tiền: Đồng Việt Nam', left, doc.y + 2, { width: contentWidth, align: 'right' });
        doc.moveDown(0.4);

        const cols: TableCol[] = [
          { header: 'STT', width: 22, align: 'center' },
          { header: 'Chỉ tiêu', width: 158 },
          { header: 'Mã chỉ tiêu', width: 40, align: 'center' },
          { header: 'Tổng doanh thu (đ)', width: 75, align: 'right' },
          { header: 'Thuế GTGT phải nộp (đ)', width: 75, align: 'right' },
          { header: 'Thuế TNCN phải nộp (đ)', width: 75, align: 'right' },
          { header: 'Tổng thuế phải nộp (đ)', width: 70, align: 'right' }
        ];

        let ty = doc.y;
        const tx = left;
        ty = drawTableRow(doc, tx, ty, cols, cols.map(c => c.header), { bold: true, fontSize: 7.5, shade: true });

        const dashIfExempt = (v: number) => (isExempt ? '-' : fmtMoney(v));

        // Parent row 1: fixed business location
        ty = drawTableRow(doc, tx, ty, cols, [
          '1', 'Hoạt động sản xuất, kinh doanh hàng hóa, cung cấp dịch vụ có địa điểm kinh doanh cố định', '[08]',
          fmtMoney(taxStatus.revenue_ytd), dashIfExempt(taxStatus.estimated_vat), dashIfExempt(taxStatus.estimated_pit), dashIfExempt(taxStatus.estimated_total_tax)
        ], { bold: true });

        // Sub-rows: one per revenue sector recorded in the app
        for (const item of taxStatus.breakdown) {
          const row = ExportService.mapSectorToFormRow(item.sector_code);
          ty = drawTableRow(doc, tx, ty, cols, [
            row.stt, row.label, row.ma,
            fmtMoney(item.revenue), dashIfExempt(item.vat_amount), dashIfExempt(item.pit_amount), dashIfExempt(item.vat_amount + item.pit_amount)
          ]);
        }

        ty = drawTableRow(doc, tx, ty, cols, ['4', 'Tổng cộng', '[11]', fmtMoney(taxStatus.revenue_ytd), dashIfExempt(taxStatus.estimated_vat), dashIfExempt(taxStatus.estimated_pit), dashIfExempt(taxStatus.estimated_total_tax)], { bold: true, shade: true });
        ty = drawTableRow(doc, tx, ty, cols, ['5', 'Số thuế được miễn', '[12]', '', isExempt ? fmtMoney(taxStatus.hypothetical_vat) : '0', isExempt ? fmtMoney(taxStatus.hypothetical_pit) : '0', isExempt ? fmtMoney(taxStatus.hypothetical_total) : '0']);
        ty = drawTableRow(doc, tx, ty, cols, ['6', 'Số thuế còn phải nộp', '[13]', '', fmtMoney(taxStatus.estimated_vat), fmtMoney(taxStatus.estimated_pit), fmtMoney(taxStatus.estimated_total_tax)], { bold: true });

        doc.y = ty + 4;
        doc.x = left;
        doc.font('VN-Italic').fontSize(7.5).text(
          'Ghi chú: Đối với trường hợp hộ kinh doanh, cá nhân kinh doanh có doanh thu năm từ 01 tỷ đồng trở xuống thì chỉ thực hiện thông báo doanh thu; không thực hiện khai số thuế GTGT, thuế TNCN phải nộp.',
          left, doc.y, { width: contentWidth }
        );
        doc.moveDown(0.8);

        // ---- Warnings / app disclaimer ----
        doc.font('VN-Bold').fontSize(10).text('LƯU Ý QUAN TRỌNG:', left, doc.y, { width: contentWidth });
        doc.font('VN-Italic').fontSize(8.5);
        doc.text(`[!] Số liệu trong tờ khai này được ghi nhận từ ngày kích hoạt: ${store.activation_date || 'ngày cài đặt'}. Nếu bạn có doanh thu trước ngày này trong năm ${year}, vui lòng tự cộng thêm trước khi nộp.`, left, doc.y + 2, { width: contentWidth });
        if (store.sector_code === 'FNB') {
          doc.text('[!] Nếu quán có bán qua ứng dụng giao hàng (GrabFood, ShopeeFood...), vui lòng tự đối soát và cộng thêm phần doanh thu này khi nộp cho cơ quan thuế.', left, doc.y + 2, { width: contentWidth });
        }
        doc.text('[!] Tờ khai này được App HKD tạo tự động dựa trên Mẫu số 01/TKN-CNKD (TT 50/2026/TT-BTC) để hỗ trợ tham khảo. Hộ kinh doanh tự chịu trách nhiệm về tính chính xác, đầy đủ khi kê khai chính thức với cơ quan thuế.', left, doc.y + 2, { width: contentWidth });

        // ---- Signature ----
        doc.moveDown(1.5);
        doc.font('VN').fontSize(10).text(`....., ngày ..... tháng ..... năm ${year + 1}`, left, doc.y, { width: contentWidth, align: 'right' });
        doc.font('VN-Bold').text('NGƯỜI NỘP THUẾ hoặc', left, doc.y + 2, { width: contentWidth, align: 'right' });
        doc.font('VN-Bold').text('ĐẠI DIỆN HỢP PHÁP CỦA NGƯỜI NỘP THUẾ', left, doc.y, { width: contentWidth, align: 'right' });
        doc.font('VN-Italic').fontSize(8).text('(Ký, ghi rõ họ tên/ Ký điện tử)', left, doc.y + 2, { width: contentWidth, align: 'right' });

        doc.end();
      } catch (err) {
        reject(err);
      }
    });
  }
}

