import { initDatabase, db } from './db/database.js';
import { TaxEngine } from './services/taxEngine.js';
import { ExportService } from './services/exportService.js';
import { BotService } from './services/botService.js';

console.log('🧪 Running automated verification tests for App HKD...');

// 1. Init DB
await initDatabase();
console.log('✅ 1. Database initialized');

// 2. Create User & Store
const testUser = {
  id: 'usr_test_01',
  zalo_user_id: 'zalo_test_123',
  name: 'Chủ Quán Test',
  created_at: new Date().toISOString()
};
db.data.users.push(testUser);

const testStore = {
  id: 'str_test_01',
  owner_id: testUser.id,
  name: 'Tạp Hóa & Quán Ăn Test',
  sector_code: 'RETAIL' as const,
  tax_code: '800999888',
  address: '123 Đường Láng, Đống Đa, Hà Nội',
  activation_date: '2026-01-01',
  established_date: '2026-01-01',
  created_at: new Date().toISOString()
};
db.data.stores.push(testStore);
console.log('✅ 2. User & Store created');

// 3. Add Orders
db.data.sales_orders.push({
  id: 'ord_test_01',
  store_id: testStore.id,
  client_uuid: 'uuid_test_01',
  order_date: '2026-08-30',
  order_time: '14:30:00',
  total_amount: 500000,
  cost_amount: 320000,
  payment_method: 'cash',
  source: 'quick',
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString()
});

db.data.sales_orders.push({
  id: 'ord_test_02',
  store_id: testStore.id,
  client_uuid: 'uuid_test_02',
  order_date: '2026-08-30',
  order_time: '15:00:00',
  total_amount: 150000,
  cost_amount: 80000,
  payment_method: 'transfer',
  source: 'voice',
  voice_transcript: 'Trăm rưỡi chuyển khoản',
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString()
});
console.log('✅ 3. Sales orders created');

// 4. Test Tax Engine Calculation
const taxResult = TaxEngine.calculateStatus(testStore.id, 2026);
console.log('📊 Tax Engine Result:', {
  revenue_ytd: taxResult.revenue_ytd,
  threshold: taxResult.threshold,
  status: taxResult.status,
  is_exempt: taxResult.is_exempt,
  estimated_total_tax: taxResult.estimated_total_tax,
  hypothetical_total: taxResult.hypothetical_total
});

if (taxResult.revenue_ytd === 650000 && taxResult.is_exempt === true && taxResult.estimated_total_tax === 0) {
  console.log('✅ 4. Tax Engine verification PASSED (under 1B correctly exempt)');
} else {
  console.error('❌ 4. Tax Engine verification FAILED');
  process.exit(1);
}

// 5. Test Excel & PDF Generation
async function testExports() {
  const excelBuf = await ExportService.generateS1aLedger(testStore.id, 2026);
  console.log(`✅ 5a. Generated S1a-HKD Excel (${excelBuf.length} bytes)`);

  const pdfBuf = await ExportService.generateDeclarationPdf(testStore.id, 2026);
  console.log(`✅ 5b. Generated 01/TKN-CNKD PDF (${pdfBuf.length} bytes)`);
}

// 6. Test Bot Commands & Pairing
async function testBot() {
  const pairing = BotService.generatePairingCode(testUser.id);
  console.log(`✅ 6a. Generated Pairing Code: ${pairing.code}`);

  const pairReply = await BotService.handleWebhookMessage('test_chat_999', pairing.code);
  console.log(`✅ 6b. Bot Webhook Pair Reply: ${pairReply.reply.slice(0, 40)}...`);

  const homnayReply = await BotService.handleWebhookMessage('test_chat_999', '/homnay');
  console.log(`✅ 6c. Bot /homnay Reply: ${homnayReply.reply.slice(0, 40)}...`);
}

testExports().then(() => testBot()).then(() => {
  console.log('🎉 ALL VERIFICATION TESTS PASSED SUCCESSFULLY!');
});

