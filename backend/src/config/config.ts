import { z } from 'zod';
import dotenv from 'dotenv';
dotenv.config();

const envSchema = z.object({
    DB_HOST: z.string().default('127.0.0.1'),
    DB_PORT: z.string().default('3306'),
    DB_USER: z.string().default('root'),
    DB_PASSWORD: z.string().default(''),
    DB_NAME: z.string().default('hooks_knots'),
    DB_SSL: z.string().default('false'),
    DB_SSL_REJECT_UNAUTHORIZED: z.string().default('true'),
    PORT: z.string().default('5000'),
    JWT_SECRET: z.string().min(1, 'JWT_SECRET is required'),
    JWT_EXPIRES_IN: z.string().default('1d'),
    UPI_ID: z.string().default(''),
    UPI_BUSINESS_NAME: z.string().default('Hooks & Knots'),
    UPI_MERCHANT_CODE: z.string().default(''),
    UPI_QR_IMAGE_URL: z.string().default(''),
    ORDER_PAYMENT_EXPIRY_HOURS: z.coerce.number().positive().max(720).default(24),
    PAYMENT_PROOF_STORAGE_PROVIDER: z.enum(['local', 'database', 'cloudinary', 'mock']).default('local'),
    PAYMENT_PROOF_LOCAL_DIR: z.string().default(''),
    PAYMENT_PROOF_MAX_SIZE_MB: z.coerce.number().positive().max(20).default(5),
    CLOUDINARY_CLOUD_NAME: z.string().default(''),
    CLOUDINARY_API_KEY: z.string().default(''),
    CLOUDINARY_API_SECRET: z.string().default(''),
    CLOUDINARY_PAYMENT_PROOF_FOLDER: z.string().default('hooks-knots/payment-proofs'),
    UPLOADS_DIR: z.string().default(''),
    SHIPPING_CHARGE: z.coerce.number().nonnegative().default(0),
    SUPPORT_EMAIL: z.string().default(''),
    SUPPORT_PHONE: z.string().default(''),
    OWNER_ALERT_EMAIL: z.string().default(''),
    OWNER_WEBHOOK_URL: z.string().default(''),
    ADMIN_DASHBOARD_URL: z.string().default('http://localhost:5174'),
    EMAIL_MOCK_MODE: z.string().default('false'),
    BREVO_API_KEY: z.string().default(''),
    BREVO_SENDER_EMAIL: z.string().default(''),
    BREVO_SENDER_NAME: z.string().default(''),
    EMAIL_FROM: z.string().default(''),
    CORS_ORIGIN: z.string().default('http://localhost:5173,http://localhost:5174,http://127.0.0.1:5173,http://127.0.0.1:5174'),
    NODE_ENV: z.string().default('development'),
});

export const env = envSchema.parse(process.env);

export const PORT = Number(env.PORT);
export const JWT_SECRET = env.JWT_SECRET;
export const JWT_EXPIRES_IN = env.JWT_EXPIRES_IN;
export const DB_CONFIG = {
    host: env.DB_HOST,
    port: Number(env.DB_PORT),
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    ssl: env.DB_SSL === 'true',
    sslRejectUnauthorized: env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
};

export const UPI_CONFIG = {
    upiId: env.UPI_ID.trim(),
    businessName: env.UPI_BUSINESS_NAME.trim() || 'Hooks & Knots',
    merchantCode: env.UPI_MERCHANT_CODE.trim(),
    qrImageUrl: env.UPI_QR_IMAGE_URL.trim(),
};

export const STORAGE_CONFIG = {
    provider: env.PAYMENT_PROOF_STORAGE_PROVIDER,
    localDir: env.PAYMENT_PROOF_LOCAL_DIR.trim(),
    maxFileSizeMb: env.PAYMENT_PROOF_MAX_SIZE_MB,
    maxFileSizeBytes: env.PAYMENT_PROOF_MAX_SIZE_MB * 1024 * 1024,
    uploadsDir: env.UPLOADS_DIR.trim(),
    cloudinary: {
        cloudName: env.CLOUDINARY_CLOUD_NAME.trim(),
        apiKey: env.CLOUDINARY_API_KEY.trim(),
        apiSecret: env.CLOUDINARY_API_SECRET.trim(),
        folder: env.CLOUDINARY_PAYMENT_PROOF_FOLDER.trim() || 'hooks-knots/payment-proofs',
    },
};

export const CHECKOUT_CONFIG = {
    shippingCharge: env.SHIPPING_CHARGE,
    supportEmail: env.SUPPORT_EMAIL.trim(),
    supportPhone: env.SUPPORT_PHONE.trim(),
    orderPaymentExpiryHours: env.ORDER_PAYMENT_EXPIRY_HOURS,
};

export const NOTIFICATION_CONFIG = {
    ownerAlertEmail: env.OWNER_ALERT_EMAIL.trim(),
    ownerWebhookUrl: env.OWNER_WEBHOOK_URL.trim(),
    adminDashboardUrl: env.ADMIN_DASHBOARD_URL.trim() || 'http://localhost:5174',
};

export const EMAIL_MOCK_MODE = env.EMAIL_MOCK_MODE === 'true';
export const EMAIL_CONFIG = {
    brevoApiKey: env.BREVO_API_KEY.trim(),
    brevoSenderEmail: env.BREVO_SENDER_EMAIL.trim(),
    brevoSenderName: env.BREVO_SENDER_NAME.trim() || 'Hooks & Knots',
    emailFrom: env.EMAIL_FROM.trim(),
};

// Support comma-separated origins e.g. "http://localhost:5173,http://localhost:5174"
export const CORS_ORIGIN = env.CORS_ORIGIN.split(',').map(o => o.trim()).filter(Boolean);
export const IS_PRODUCTION = env.NODE_ENV === 'production';
