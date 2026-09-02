# App HKD — Sổ Bán Hàng Có Tính Thuế (Zalo Mini App)

Dự án **App HKD** là giải pháp phần mềm quản lý bán hàng và hỗ trợ kê khai thuế chuyên biệt cho các Hộ kinh doanh (HKD) cá thể tại Việt Nam, đặc biệt tối ưu cho nhóm có doanh thu **dưới 1 tỷ đồng/năm** (nhóm được miễn 100% thuế GTGT & TNCN theo chính sách mới năm 2026).

---

## 🌟 Tính năng nổi bật

1. **Ghi đơn siêu tốc (≤ 5 giây)**:
   - Bàn phím số cảm ứng tối ưu cho thao tác 1 tay trên điện thoại.
   - Ghi đơn bằng giọng nói thông minh (tích hợp **Gemini Flash AI**), hiểu các từ lóng số học tiếng Việt ("hai lăm", "rưỡi", "k", "củ", "xị", "hôm qua").
   - Cơ chế **Optimistic UI** + Hoàn tác trong 10 giây.
   - Chế độ ghi đơn chi tiết có gắn emoji, tính lãi gộp tức thời.

2. **Xử lý mạng Online-only tin cậy**:
   - Khóa chống ghi trùng `client_uuid` (Idempotency Key).
   - Khi mạng yếu hoặc mất mạng: **Giữ nguyên 100% dữ liệu đã nhập trên màn hình** và hiển thị nút "Thử lại".
   - Tự động cảnh báo banner mất mạng.

3. **Theo dõi ngưỡng thuế 1 tỷ năm 2026**:
   - Thanh tiến độ trực quan: 🟢 An toàn (< 70%) · 🟡 Cần theo dõi (70–90%) · 🟠 Sắp vượt (90–100%) · 🔴 Đã vượt ngưỡng (> 100%).
   - Cập nhật đúng biểu mẫu: **Sổ doanh thu S1a-HKD** (Thông tư 152/2025/TT-BTC) và **Tờ khai 01/TKN-CNKD** (Thông tư 50/2026/TT-BTC).
   - Tự động in cảnh báo bắt buộc về thời điểm ghi nhận và doanh thu app giao đồ ăn (GrabFood/ShopeeFood).

4. **Nhập hàng & OCR Hóa đơn AI**:
   - Quét hóa đơn bán buôn bằng **Gemini Vision OCR**.
   - Review dòng hàng (tô vàng các trường độ tin cậy thấp), so khớp với danh mục sản phẩm.
   - Cảnh báo và tự động đề xuất cập nhật giá vốn khi giá nhập lệch > 5%.

5. **Trợ lý Zalo Bot Platform**:
   - Ghép nối tài khoản với Bot qua mã 6 số.
   - Tự động gửi tin nhắn tổng kết doanh thu mỗi tối lúc **21:00**.
   - Giao file Excel sổ sách và PDF tờ khai trực tiếp vào khung chat Zalo.
   - Chat lệnh nhanh: `/homnay`, `/thang`, `/thue`, `/so`, `/tat`, `/mo`.

---

## 🛠️ Cấu trúc dự án

```text
/
├── backend/                   # Backend API & Zalo Bot Service (Node.js + TypeScript + Express)
│   ├── src/
│   │   ├── config/            # Cấu hình luật thuế 2026 & Danh mục mẫu
│   │   ├── controllers/       # Auth, Products, Orders, Purchases, Reports, Tax, Bot, Content
│   │   ├── cron/              # Cronjob tổng kết 21:00 & cảnh báo ngưỡng
│   │   ├── db/                # Database layer (Typed JSON DB & SQLite/Postgres ready)
│   │   ├── services/          # TaxEngine, GeminiService (Voice/OCR), BotService, ExportService
│   │   └── server.ts          # Express API server
│   └── package.json
│
├── frontend/                  # Zalo Mini App UI (React 18 + TypeScript + Vite + Tailwind CSS)
│   ├── src/
│   │   ├── components/        # Keypad, VoiceMicModal, BottomNav, Header, Toast, NetworkBanner
│   │   ├── screens/           # Onboarding, S1 Ghi đơn, S2 Dashboard, S3 Lịch sử, S5 Danh mục,
│   │   │                      # S6 Nhập hàng & OCR, S8 Báo cáo, S9 Thuế, S10 Cẩm nang, S11 Cài đặt
│   │   ├── services/          # API Client & Zalo SDK Bridge Simulator
│   │   ├── types/             # TypeScript definitions
│   │   └── App.tsx
│   └── package.json
│
├── SPEC-App-HKD.md            # Tài liệu đặc tả kỹ thuật chi tiết
├── USER-FLOW-App-HKD.md       # Sơ đồ luồng người dùng (User Flow Diagrams)
└── package.json               # Root monorepo script runner
```

---

## 🚀 Hướng dẫn chạy dự án

### 1. Cài đặt dependencies (đã cài sẵn):
```bash
# Tại thư mục gốc:
npm install --prefix backend
npm install --prefix frontend
```

### 2. Cấu hình biến môi trường (tùy chọn):
Tạo file `.env` trong thư mục `backend/`:
```env
PORT=5000
GEMINI_API_KEY=your_gemini_api_key_here
ZALO_BOT_TOKEN=your_zalo_bot_token_here
```
*(Nếu không có API key, hệ thống sẽ tự động chuyển sang chế độ giả lập thông minh để phục vụ thử nghiệm).*

### 3. Chạy môi trường phát triển (Dev Mode):
```bash
# Chạy đồng thời cả Backend (Port 5000) và Frontend (Port 3000):
npm run dev
```
- **Frontend URL**: `http://localhost:3000` (Giao diện mobile-first mô phỏng Zalo Mini App trên trình duyệt).
- **Backend API**: `http://localhost:5000/api/health`.

### 4. Build sản phẩm:
```bash
npm run build
```

---

## 📜 Căn cứ pháp lý
- **Nghị quyết 68-NQ/TW & NQ 198/2025/QH15**: Bãi bỏ thuế khoán và lệ phí môn bài từ 01/01/2026.
- **Nghị định 141/2026/NĐ-CP**: Nâng ngưỡng không chịu thuế của HKD lên 1 tỷ đồng/năm.
- **Thông tư 152/2025/TT-BTC**: Chế độ kế toán HKD và Mẫu số S1a-HKD.
- **Thông tư 50/2026/TT-BTC**: Tờ khai thông báo doanh thu Mẫu số 01/TKN-CNKD.

