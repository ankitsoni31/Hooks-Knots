import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundHandler } from './middleware/notFoundHandler.js';
import { CORS_ORIGIN, IS_PRODUCTION, PORT, STORAGE_CONFIG } from './config/config.js';
import { pool } from './config/db.js';
import path from 'path';
import { fileURLToPath } from 'url';
import { initEmailService } from './services/emailService.js';
import { ensureContactTable } from './services/contactService.js';
import { ensureAnnouncementsTable } from './services/announcementService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load env FIRST before importing anything that reads env
dotenv.config();

const app = express();
app.set('trust proxy', 1);

const devOriginPattern = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/;

app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (server-to-server, curl, Playwright API tests)
        if (!origin) return callback(null, true);
        if (CORS_ORIGIN.includes('*') || CORS_ORIGIN.includes(origin)) {
            return callback(null, true);
        }
        if (!IS_PRODUCTION && devOriginPattern.test(origin)) {
            return callback(null, true);
        }
        return callback(new Error(`Not allowed by CORS: ${origin}`));
    },
    credentials: true,
}));
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cookieParser());

// General JSON parsing for API routes
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Public product uploads directory ONLY (payment proofs are NEVER exposed statically)
const publicUploadsRoot = STORAGE_CONFIG.uploadsDir
    ? path.resolve(STORAGE_CONFIG.uploadsDir)
    : path.resolve(__dirname, '..', '..', 'uploads');
app.use('/uploads', express.static(publicUploadsRoot));

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: IS_PRODUCTION ? 300 : 2000,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.path === '/health',
});

app.use('/api', limiter);

app.get('/api/health', async (_req, res) => {
    try {
        await pool.query('SELECT 1');
        res.json({
            success: true,
            status: 'ok',
            message: 'Hooks-Knots API is running',
            database: 'connected',
            storageProvider: STORAGE_CONFIG.provider,
            timestamp: new Date().toISOString(),
        });
    } catch {
        res.status(503).json({
            success: false,
            status: 'degraded',
            message: 'Database connection unavailable',
            database: 'disconnected',
            timestamp: new Date().toISOString(),
        });
    }
});

app.get('/api/sitemap.xml', async (req, res) => {
    try {
        const protocol = req.protocol || 'https';
        const host = req.get('host') || 'localhost:5173';
        const siteBase = (process.env.SITE_URL || process.env.CORS_ORIGIN?.split(',')[0] || `${protocol}://${host}`).replace(/\/+$/, '');

        const [categories] = await pool.query<any[]>(
            "SELECT slug, updated_at FROM categories WHERE status = 'active' ORDER BY id ASC"
        );
        const [products] = await pool.query<any[]>(
            "SELECT slug, updated_at FROM products WHERE status = 'active' ORDER BY id ASC"
        );

        const staticPaths = [
            { path: '/', priority: '1.0', changefreq: 'weekly' },
            { path: '/categories', priority: '0.8', changefreq: 'weekly' },
            { path: '/shop', priority: '0.9', changefreq: 'weekly' },
            { path: '/about', priority: '0.7', changefreq: 'monthly' },
            { path: '/custom-orders', priority: '0.8', changefreq: 'monthly' },
            { path: '/contact', priority: '0.6', changefreq: 'monthly' },
            { path: '/faq', priority: '0.6', changefreq: 'monthly' },
            { path: '/track-order', priority: '0.5', changefreq: 'monthly' },
            { path: '/shipping-policy', priority: '0.4', changefreq: 'yearly' },
            { path: '/refund-policy', priority: '0.4', changefreq: 'yearly' },
            { path: '/privacy-policy', priority: '0.4', changefreq: 'yearly' },
            { path: '/terms-and-conditions', priority: '0.4', changefreq: 'yearly' },
        ];

        const escapeXml = (str: string) =>
            str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

        const urlEntries = [
            ...staticPaths.map(
                (item) =>
                    `<url><loc>${escapeXml(`${siteBase}${item.path}`)}</loc><changefreq>${item.changefreq}</changefreq><priority>${item.priority}</priority></url>`
            ),
            ...categories.map(
                (c) =>
                    `<url><loc>${escapeXml(`${siteBase}/shop/${c.slug}`)}</loc><lastmod>${new Date(c.updated_at || Date.now()).toISOString().split('T')[0]}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>`
            ),
            ...products.map(
                (p) =>
                    `<url><loc>${escapeXml(`${siteBase}/product/${p.slug}`)}</loc><lastmod>${new Date(p.updated_at || Date.now()).toISOString().split('T')[0]}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>`
            ),
        ].join('');

        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urlEntries}</urlset>`);
    } catch {
        res.status(500).type('text/plain').send('Failed to generate sitemap');
    }
});

// Import routes AFTER dotenv.config() and after middleware setup
const { default: apiRoutes } = await import('./routes/index.js');

initEmailService();
ensureContactTable().catch((err: any) => console.error('Failed to ensure contact_messages table:', err));
ensureAnnouncementsTable().catch((err: any) => console.error('Failed to ensure announcements table:', err));

app.use('/api', apiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(PORT, () => {
    console.log(`Hooks-Knots backend running on http://localhost:${PORT}`);
});
