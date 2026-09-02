export interface ProductTemplate {
  name: string;
  unit: string;
  sale_price: number;
  cost_price: number;
  category: string;
  emoji: string;
  tax_sector_code: string;
}

export const TEMPLATES_RETAIL: ProductTemplate[] = [
  { name: "Nước mắm Nam Ngư 500ml", unit: "chai", sale_price: 35000, cost_price: 28000, category: "Gia vị", emoji: "🍾", tax_sector_code: "RETAIL" },
  { name: "Dầu ăn Simply 1L", unit: "chai", sale_price: 52000, cost_price: 43000, category: "Gia vị", emoji: "🫗", tax_sector_code: "RETAIL" },
  { name: "Mì Hảo Hảo tôm chua cay", unit: "gói", sale_price: 4500, cost_price: 3600, category: "Mì - Thực phẩm ăn liền", emoji: "🍜", tax_sector_code: "RETAIL" },
  { name: "Thùng mì Hảo Hảo (30 gói)", unit: "thùng", sale_price: 125000, cost_price: 108000, category: "Mì - Thực phẩm ăn liền", emoji: "📦", tax_sector_code: "RETAIL" },
  { name: "Gạo ST25 túi 5kg", unit: "túi", sale_price: 180000, cost_price: 155000, category: "Lương thực", emoji: "🍚", tax_sector_code: "RETAIL" },
  { name: "Trứng gà tươi (vỉ 10 quả)", unit: "vỉ", sale_price: 32000, cost_price: 26000, category: "Thực phẩm tươi", emoji: "🥚", tax_sector_code: "RETAIL" },
  { name: "Sữa tươi Vinamilk có đường 1L", unit: "hộp", sale_price: 36000, cost_price: 30000, category: "Sữa & Bánh kẹo", emoji: "🥛", tax_sector_code: "RETAIL" },
  { name: "Nước ngọt Coca Cola 330ml", unit: "lon", sale_price: 10000, cost_price: 7800, category: "Nước giải khát", emoji: "🥤", tax_sector_code: "RETAIL" },
  { name: "Bia Heineken lon 330ml", unit: "lon", sale_price: 22000, cost_price: 18500, category: "Nước giải khát", emoji: "🍺", tax_sector_code: "RETAIL" },
  { name: "Bột giặt OMO 3kg", unit: "túi", sale_price: 135000, cost_price: 115000, category: "Hóa phẩm", emoji: "🧼", tax_sector_code: "RETAIL" },
  { name: "Nước rửa chén Sunlight 750g", unit: "chai", sale_price: 28000, cost_price: 22500, category: "Hóa phẩm", emoji: "🧴", tax_sector_code: "RETAIL" },
  { name: "Khăn giấy Pulppy 3 lớp", unit: "gói", sale_price: 24000, cost_price: 19000, category: "Gia dụng", emoji: "🧻", tax_sector_code: "RETAIL" },
  { name: "Đường tinh luyện Biên Hòa 1kg", unit: "túi", sale_price: 27000, cost_price: 22000, category: "Gia vị", emoji: "🧂", tax_sector_code: "RETAIL" },
  { name: "Bột ngọt Ajinomoto 454g", unit: "gói", sale_price: 34000, cost_price: 28000, category: "Gia vị", emoji: "🧂", tax_sector_code: "RETAIL" },
  { name: "Bánh Chocopie hộp 12 cái", unit: "hộp", sale_price: 58000, cost_price: 48000, category: "Sữa & Bánh kẹo", emoji: "🍪", tax_sector_code: "RETAIL" }
];

export const TEMPLATES_FNB: ProductTemplate[] = [
  { name: "Bún bò đặc biệt", unit: "tô", sale_price: 55000, cost_price: 26000, category: "Món chính", emoji: "🍲", tax_sector_code: "FNB" },
  { name: "Bún bò thường", unit: "tô", sale_price: 40000, cost_price: 18000, category: "Món chính", emoji: "🍜", tax_sector_code: "FNB" },
  { name: "Phở bò tái nạm", unit: "tô", sale_price: 45000, cost_price: 21000, category: "Món chính", emoji: "🥣", tax_sector_code: "FNB" },
  { name: "Cơm tấm sườn bì chả", unit: "đĩa", sale_price: 45000, cost_price: 20000, category: "Món chính", emoji: "🍛", tax_sector_code: "FNB" },
  { name: "Bánh mì pate thịt chả", unit: "ổ", sale_price: 25000, cost_price: 11000, category: "Món ăn nhanh", emoji: "🥖", tax_sector_code: "FNB" },
  { name: "Cà phê sữa đá", unit: "ly", sale_price: 22000, cost_price: 7000, category: "Đồ uống", emoji: "☕", tax_sector_code: "FNB" },
  { name: "Cà phê đen đá", unit: "ly", sale_price: 18000, cost_price: 5000, category: "Đồ uống", emoji: "☕", tax_sector_code: "FNB" },
  { name: "Trà đào cam sả", unit: "ly", sale_price: 30000, cost_price: 11000, category: "Đồ uống", emoji: "🍹", tax_sector_code: "FNB" },
  { name: "Nước ngọt lon", unit: "lon", sale_price: 15000, cost_price: 8500, category: "Đồ uống", emoji: "🥤", tax_sector_code: "FNB" },
  { name: "Trứng ốp la thêm", unit: "quả", sale_price: 8000, cost_price: 3200, category: "Gọi thêm", emoji: "🍳", tax_sector_code: "FNB" },
  { name: "Chả lụa / Sườn thêm", unit: "phần", sale_price: 15000, cost_price: 7000, category: "Gọi thêm", emoji: "🥩", tax_sector_code: "FNB" },
  { name: "Trà đá", unit: "ly", sale_price: 3000, cost_price: 500, category: "Đồ uống", emoji: "🧊", tax_sector_code: "FNB" }
];

