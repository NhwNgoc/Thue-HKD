import { Request, Response } from 'express';

export class ContentController {
  public static async getGuide(req: Request, res: Response) {
    const guideArticles = [
      {
        id: 'legal_2026_overview',
        title: 'Quy định thuế Hộ kinh doanh mới nhất từ 01/01/2026',
        category: 'Chính sách thuế 2026',
        summary: 'Bỏ hoàn toàn thuế khoán, bãi bỏ lệ phí môn bài và nâng ngưỡng miễn thuế lên 1 tỷ đồng/năm.',
        content: `
### 1. Bỏ thuế khoán từ 01/01/2026 (NQ 68-NQ/TW)
Từ ngày 01/01/2026, cơ chế thuế khoán cố định hàng tháng chính thức được bãi bỏ. Mọi hộ kinh doanh chuyển sang cơ chế tự kê khai doanh thu thực tế phát sinh.

### 2. Bãi bỏ lệ phí môn bài (NQ 198/2025/QH15)
Hộ kinh doanh không còn phải nộp thuế môn bài hàng năm như trước đây.

### 3. Ngưỡng doanh thu miễn thuế 1 tỷ đồng/năm (NĐ 141/2026/NĐ-CP)
- Doanh thu từ **1 tỷ đồng/năm trở xuống**: Được **MIỄN 100% thuế GTGT và thuế TNCN**.
- Chỉ cần nộp Thông báo doanh thu năm theo **Mẫu 01/TKN-CNKD** trước ngày 31/01 năm sau.
- Lưu giữ **Sổ doanh thu S1a-HKD** (theo TT 152/2025/TT-BTC) để đối chiếu khi cơ quan thuế yêu cầu.

### 4. Nếu doanh thu vượt 1 tỷ đồng/năm
- Phải nộp thuế tính theo tỷ lệ % trên toàn bộ doanh thu (Bán lẻ: 1.5%, Ăn uống: 4.5%).
- Phải chuyển sang kê khai thuế theo **QUÝ** thay vì theo năm.
- Bắt buộc phải sử dụng **Hóa đơn điện tử khởi tạo từ máy tính tiền**.
        `,
        disclaimer: 'Nội dung chỉ mang tính chất tham khảo, không thay thế tư vấn pháp lý chính thức.'
      },
      {
        id: 'forms_and_deadlines',
        title: 'Hồ sơ và hạn nộp cho Hộ kinh doanh dưới 1 tỷ',
        category: 'Kê khai & Biểu mẫu',
        summary: 'Hướng dẫn chuẩn bị Mẫu 01/TKN-CNKD và Sổ doanh thu S1a-HKD.',
        content: `
### Các nghĩa vụ bắt buộc:
1. **Thông báo doanh thu năm (Mẫu 01/TKN-CNKD - TT 50/2026/TT-BTC)**:
   - Hạn nộp: Trước ngày **31/01 của năm tiếp theo**.
   - Đối với hộ mới thành lập trong năm: Nộp 2 lần (kỳ 1 trước 31/07 và kỳ 2 trước 31/01 năm sau).
   - Nộp trực tiếp tại Đội thuế xã/phường hoặc nộp online qua ứng dụng eTax Mobile.

2. **Lập và lưu trữ Sổ doanh thu bán hàng hóa, dịch vụ (Mẫu S1a-HKD - TT 152/2025/TT-BTC)**:
   - Ghi nhận doanh thu bán hàng theo từng ngày.
   - Lưu trữ tại cơ sở kinh doanh để xuất trình khi cơ quan chức năng kiểm tra.
        `,
        disclaimer: 'Nội dung chỉ mang tính chất tham khảo.'
      },
      {
        id: 'registration_hkd',
        title: 'Thủ tục đăng ký Hộ kinh doanh cá thể',
        category: 'Thành lập hộ',
        summary: 'Hồ sơ đăng ký HKD tại UBND cấp quận/huyện hoặc nộp trực tuyến.',
        content: `
### Hồ sơ đăng ký:
1. Giấy đề nghị đăng ký hộ kinh doanh.
2. Bản sao CCCD/Hộ chiếu của chủ hộ kinh doanh.
3. Hợp đồng thuê mặt bằng hoặc giấy tờ chứng minh quyền sử dụng địa điểm kinh doanh.
4. Biên bản họp thành viên hộ gia đình (nếu các thành viên cùng đăng ký).

Nộp tại Bộ phận một cửa của UBND cấp quận/huyện nơi đặt địa điểm kinh doanh.
        `,
        disclaimer: 'Nội dung chỉ mang tính chất tham khảo.'
      }
    ];

    return res.json({ articles: guideArticles });
  }
}

