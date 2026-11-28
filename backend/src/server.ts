import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundHandler } from './middleware/notFoundHandler.js';
import { CORS_ORIGIN, PORT, STORAGE_CONFIG } from './config/config.js';
import { pool } from './config/db.js';
import path from 'path';
import { fileURLToPath } from 'url';
import { initEmailService } from './services/emailService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load env FIRST before importing anything that reads env
dotenv.config();

const app = express();
app.set('trust proxy', 1);

app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (server-to-server, curl, Playwright API tests)
        if (!origin) return callback(null, true);
        if (CORS_ORIGIN.includes('*') || CORS_ORIGIN.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
}));
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cookieParser());

// General JSON parsing for API routes
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
});

app.use(limiter);

// Public product uploads directory ONLY (payment proofs are NEVER exposed statically)
const publicUploadsRoot = STORAGE_CONFIG.uploadsDir
    ? path.resolve(STORAGE_CONFIG.uploadsDir)
    : path.resolve(__dirname, '..', '..', 'uploads');
app.use('/uploads', express.static(publicUploadsRoot));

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

// Import routes AFTER dotenv.config() and after middleware setup
const { default: apiRoutes } = await import('./routes/index.js');

initEmailService();

app.use('/api', apiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(PORT, () => {
    console.log(`Hooks-Knots backend running on http://localhost:${PORT}`);
});
