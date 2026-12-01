import express from 'express';
import cors from 'cors';
import multer from 'multer';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import { initDatabase } from './db/database.js';
import { AuthController } from './controllers/authController.js';
import { ProductController } from './controllers/productController.js';
import { OrderController } from './controllers/orderController.js';
import { PurchaseController } from './controllers/purchaseController.js';
import { ReportController } from './controllers/reportController.js';
import { TaxController } from './controllers/taxController.js';
import { BotController } from './controllers/botController.js';
import { ContentController } from './controllers/contentController.js';
import { FileController } from './controllers/fileController.js';
import { startCronJobs } from './cron/scheduler.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Behind the ngrok tunnel, trust X-Forwarded-* so req.protocol/host resolve to the public URL
app.set('trust proxy', true);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

app.use(cors());
app.use(express.json());

// Initialize DB and background jobs
await initDatabase();
startCronJobs();

// API Health Check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString(), version: '0.5.0' });
});

// Auth & Store
app.post('/api/auth/session', AuthController.getSession);
app.post('/api/auth/onboarding', AuthController.completeOnboarding);
app.patch('/api/store', AuthController.updateStore);

// Products
app.get('/api/products', ProductController.getProducts);
app.post('/api/products', ProductController.createProduct);
app.patch('/api/products/:id', ProductController.updateProduct);
app.delete('/api/products/:id', ProductController.deleteProduct);
app.get('/api/products/templates', ProductController.getTemplates);

// Sales Orders
app.post('/api/orders', OrderController.createOrder);
app.get('/api/orders', OrderController.getOrders);
app.patch('/api/orders/:id', OrderController.updateOrder);
app.delete('/api/orders/:id', OrderController.deleteOrder);
app.post('/api/orders/voice', upload.single('audio'), OrderController.parseVoiceOrder);

// Purchases & OCR
app.post('/api/purchases', PurchaseController.createPurchase);
app.get('/api/purchases', PurchaseController.getPurchases);
app.post('/api/purchases/ocr', upload.single('image'), PurchaseController.parseOcr);

// Reports & Analytics
app.get('/api/reports/summary', ReportController.getSummary);
app.get('/api/reports/chart', ReportController.getCharts);

// Tax & Legal
app.get('/api/tax/status', TaxController.getStatus);
app.get('/api/tax/rules', TaxController.getRules);
app.post('/api/export/ledger', TaxController.exportLedger);
app.post('/api/export/orders', TaxController.exportOrderList);
app.post('/api/export/sales', TaxController.exportSales);
app.post('/api/export/declaration', TaxController.exportDeclaration);

// Zalo Bot
app.post('/api/bot/pair', BotController.generatePairCode);
app.get('/api/bot/status', BotController.getBotStatus);
app.all('/api/bot/webhook', BotController.handleWebhook);
app.all('/bot/webhook', BotController.handleWebhook);
app.all('/webhook', BotController.handleWebhook);
app.patch('/api/notifications', BotController.updateNotificationSettings);
app.delete('/api/account', BotController.wipeAccountData);

// Content / Guides
app.get('/api/content/guide', ContentController.getGuide);

// Exported files (public download links, e.g. shared via Zalo Bot)
app.get('/api/files/:token', FileController.download);

app.listen(PORT, () => {
  console.log(`🚀 App HKD Backend running on http://localhost:${PORT}`);
});

