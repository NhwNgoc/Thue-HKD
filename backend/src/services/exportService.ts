import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { db, Store } from '../db/database.js';
import { TaxEngine } from './taxEngine.js';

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

  /**
   * Export Tax Declaration 01/TKN-CNKD (TT 50/2026/TT-BTC) in PDF
   */
  public static async generateDeclarationPdf(storeId: string, year: number): Promise<Buffer> {
    const store = db.data.stores.find(s => s.id === storeId);
    if (!store) throw new Error('Store not found');

    const taxStatus = TaxEngine.calculateStatus(storeId, year);

    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({ size: 'A4', margin: 40 });
        const buffers: Buffer[] = [];

        doc.on('data', buffers.push.bind(buffers));
        doc.on('end', () => {
          resolve(Buffer.concat(buffers));
        });

        // Header
        doc.fontSize(10).text('CONG HOA XA HOI CHU NGHIA VIET NAM', { align: 'center' });
        doc.fontSize(9).text('Doc lap - Tu do - Hanh phuc', { align: 'center' });
        doc.moveDown(0.5);

        doc.fontSize(8).text('Mau so: 01/TKN-CNKD\n(Ban hanh kem theo Thong tu so 50/2026/TT-BTC\nngay 13/05/2026 cua Bo Tai chinh)', { align: 'right' });
        doc.moveDown(1);

        doc.fontSize(14).font('Helvetica-Bold').text('TO KHAI THONG BAO DOANH THU KINH DOANH', { align: 'center' });
        doc.fontSize(10).font('Helvetica').text(`Ky tinh thue: Nam ${year}`, { align: 'center' });
        doc.moveDown(1);

        // Store info
        doc.fontSize(10).font('Helvetica-Bold').text('I. THONG TIN CHUNG CUA HO KINH DOANH:');
        doc.font('Helvetica');
        doc.text(`1. Ten ho kinh doanh: ${store.name}`);
        doc.text(`2. Ma so thue: ${store.tax_code || '...........................................'}`);
        doc.text(`3. Dia chi kinh doanh: ${store.address || '...........................................'}`);
        doc.text(`4. Co quan thue quan ly: ${store.tax_office || '...........................................'}`);
        doc.text(`5. Nganh nghe chinh: ${store.sector_code === 'FNB' ? 'Dich vu an uong' : 'Ban le, tap hoa'}`);
        doc.moveDown(1);

        // Section A
        doc.font('Helvetica-Bold').text('II. XAC DINH DOANH THU & NGHIA VU THUE (PHAN A):');
        doc.font('Helvetica');
        doc.text(`- Tong doanh thu phat sinh trong nam: ${taxStatus.revenue_ytd.toLocaleString('vi-VN')} VND`);
        doc.text(`- Nguong doanh thu mien thue theo quy dinh: 1.000.000.000 VND`);
        doc.text(`- Trang thai nghia vu thue: ${taxStatus.is_exempt ? 'DUOC MIEN THUE GTGT & TNCN (<= 1 TY)' : 'PHAI NOP THUE'}`);
        
        doc.moveDown(0.5);
        doc.text('Chi tiet doanh thu theo nganh nghe:');
        for (const item of taxStatus.breakdown) {
          doc.text(`  - ${item.sector_label}: ${item.revenue.toLocaleString('vi-VN')} d (Thue suat GTGT: ${(item.vat_rate * 100).toFixed(1)}%, TNCN: ${(item.pit_rate * 100).toFixed(1)}%)`);
        }
        
        doc.moveDown(0.5);
        doc.text(`- Thue GTGT uoc tinh phai nop: ${taxStatus.estimated_vat.toLocaleString('vi-VN')} VND`);
        doc.text(`- Thue TNCN uoc tinh phai nop: ${taxStatus.estimated_pit.toLocaleString('vi-VN')} VND`);
        doc.text(`- Tong thue uoc tinh: ${taxStatus.estimated_total_tax.toLocaleString('vi-VN')} VND`);

        doc.moveDown(1);
        doc.font('Helvetica-Bold').text('III. CANH BAO & LUU Y BAT BUOC:');
        doc.font('Helvetica-Oblique').fontSize(9);
        doc.text(`[!] 1. So lieu trong to khai nay duoc ghi nhan tu ngay kich hoat: ${store.activation_date || 'ngay cai dat'}. Neu ban co doanh thu truoc ngay nay trong nam ${year}, vui long tu cong them truoc khi nop.`);
        if (store.sector_code === 'FNB') {
          doc.text(`[!] 2. Neu quan co ban qua ung dung giao hang (GrabFood, ShopeeFood...), vui long tu doi soat va cong them phan doanh thu nay khi nop cho co quan thue.`);
        }
        doc.text(`[!] 3. To khai nay duoc tao tu dong boi App HKD de ho tro tham khao. Ho kinh doanh tu chiu trach nhiem ve tinh chinh xac va day du khi ke khai nop thue.`);

        doc.moveDown(2);
        doc.font('Helvetica').fontSize(10);
        doc.text(`Ngay ..... thang ..... nam ${year + 1}`, { align: 'right' });
        doc.text('NGUOI NOP THUE HOAC DAI DIEN HOP PHAP', { align: 'right' });
        doc.fontSize(8).text('(Ky, ghi ro ho ten)', { align: 'right' });

        doc.end();
      } catch (err) {
        reject(err);
      }
    });
  }
}

