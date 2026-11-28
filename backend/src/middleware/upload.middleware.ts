import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { STORAGE_CONFIG } from '../config/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Absolute path to product uploads directory
const UPLOADS_DIR = STORAGE_CONFIG.uploadsDir
    ? path.resolve(STORAGE_CONFIG.uploadsDir, 'products')
    : path.resolve(__dirname, '..', '..', '..', 'uploads', 'products');

// Ensure the directory exists at startup (sync so multer never hits a missing dir)
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const productStorage = multer.diskStorage({
    destination: (_req, _file, cb) => {
        cb(null, UPLOADS_DIR);
    },
    filename: (_req, file, cb) => {
        const uniqueSuffix = crypto.randomBytes(6).toString('hex');
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, `product_${Date.now()}_${uniqueSuffix}${ext}`);
    }
});

const allowedImageMimeTypes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

const imageFileFilter = (_req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    if (allowedImageMimeTypes.has(file.mimetype.toLowerCase())) {
        cb(null, true);
    } else {
        cb(new Error('INVALID_FILE_TYPE'));
    }
};

export const uploadProductImage = multer({
    storage: productStorage,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB
    },
    fileFilter: imageFileFilter
});

/**
 * Memory-buffered multer uploader for UPI payment screenshots.
 * Never trusts client filenames or writes unvalidated bytes to disk.
 */
export const uploadPaymentProof = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: STORAGE_CONFIG.maxFileSizeBytes,
        files: 1,
    },
    fileFilter: imageFileFilter,
});

export type ValidatedImageFormat = {
    mime: 'image/jpeg' | 'image/png' | 'image/webp';
    ext: '.jpg' | '.png' | '.webp';
};

/**
 * Verifies actual file magic bytes so disguised executables/scripts cannot bypass MIME checks.
 */
export function detectValidatedImageFormat(buffer: Buffer, declaredMime?: string): ValidatedImageFormat | null {
    if (!buffer || buffer.length < 12) {
        return null;
    }

    let detected: ValidatedImageFormat | null = null;

    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        detected = { mime: 'image/jpeg', ext: '.jpg' };
    }
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    else if (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
    ) {
        detected = { mime: 'image/png', ext: '.png' };
    }
    // WEBP: "RIFF" .... "WEBP"
    else if (
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
        detected = { mime: 'image/webp', ext: '.webp' };
    }

    if (!detected) return null;

    if (declaredMime) {
        const normalized = declaredMime.toLowerCase() === 'image/jpg' ? 'image/jpeg' : declaredMime.toLowerCase();
        if (normalized !== detected.mime) {
            return null;
        }
    }

    return detected;
}

export { UPLOADS_DIR };
