import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
import fsPromises from 'fs/promises';
import { fileURLToPath } from 'url';
import { STORAGE_CONFIG } from '../config/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Absolute path to product uploads directory
const UPLOADS_DIR = STORAGE_CONFIG.uploadsDir
    ? path.resolve(STORAGE_CONFIG.uploadsDir, 'products')
    : path.resolve(__dirname, '..', '..', '..', 'uploads', 'products');

// Absolute path to category uploads directory
const CATEGORY_UPLOADS_DIR = STORAGE_CONFIG.uploadsDir
    ? path.resolve(STORAGE_CONFIG.uploadsDir, 'categories')
    : path.resolve(__dirname, '..', '..', '..', 'uploads', 'categories');

// Absolute path to Instagram gallery uploads directory
const INSTAGRAM_UPLOADS_DIR = STORAGE_CONFIG.uploadsDir
    ? path.resolve(STORAGE_CONFIG.uploadsDir, 'instagram')
    : path.resolve(__dirname, '..', '..', '..', 'uploads', 'instagram');

// Absolute path to UPI merchant QR image uploads directory
const UPI_UPLOADS_DIR = STORAGE_CONFIG.uploadsDir
    ? path.resolve(STORAGE_CONFIG.uploadsDir, 'upi')
    : path.resolve(__dirname, '..', '..', '..', 'uploads', 'upi');

// Ensure the directories exist at startup (sync so multer never hits a missing dir)
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(CATEGORY_UPLOADS_DIR, { recursive: true });
fs.mkdirSync(INSTAGRAM_UPLOADS_DIR, { recursive: true });
fs.mkdirSync(UPI_UPLOADS_DIR, { recursive: true });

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

function createMemoryImageUpload(fileSizeBytes = 5 * 1024 * 1024) {
    return multer({
        storage: multer.memoryStorage(),
        limits: {
            fileSize: fileSizeBytes,
            files: 1,
        },
        fileFilter: imageFileFilter,
    });
}

/**
 * Memory-buffered multer uploader for category images (validated via magic bytes before disk write).
 */
export const uploadCategoryImage = createMemoryImageUpload();

/**
 * Memory-buffered multer uploader for Instagram gallery images (validated via magic bytes before disk write).
 */
export const uploadInstagramImage = createMemoryImageUpload();

/**
 * Memory-buffered multer uploader for admin merchant UPI QR images (validated via magic bytes).
 */
export const uploadUpiQrImage = createMemoryImageUpload();

/**
 * Memory-buffered multer uploader for UPI payment screenshots.
 * Never trusts client filenames or writes unvalidated bytes to disk.
 */
export const uploadPaymentProof = createMemoryImageUpload(STORAGE_CONFIG.maxFileSizeBytes);

/**
 * Saves a validated image buffer under a public uploads directory and returns its relative URL path.
 */
export async function savePublicUploadFile(
    targetDir: string,
    urlPrefix: string,
    filePrefix: string,
    buffer: Buffer,
    ext: '.jpg' | '.png' | '.webp'
): Promise<string> {
    await fsPromises.mkdir(targetDir, { recursive: true });
    const filename = `${filePrefix}_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
    const targetPath = path.join(targetDir, filename);
    await fsPromises.writeFile(targetPath, buffer);
    return `${urlPrefix}${filename}`;
}

/**
 * Safely deletes a previously uploaded file inside targetDir if it is not in protectedFilenames.
 */
export async function removePublicUploadFile(
    targetDir: string,
    urlPrefix: string,
    fileUrl?: string | null,
    protectedFilenames?: Set<string>
): Promise<void> {
    if (!fileUrl || !fileUrl.startsWith(urlPrefix)) return;
    const filename = path.basename(fileUrl);
    if (!filename || protectedFilenames?.has(filename)) return;
    const targetPath = path.resolve(targetDir, filename);
    const root = path.resolve(targetDir);
    if (!targetPath.startsWith(root + path.sep)) return;
    try {
        await fsPromises.unlink(targetPath);
    } catch {
        /* ignore missing file */
    }
}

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

export { UPLOADS_DIR, CATEGORY_UPLOADS_DIR, INSTAGRAM_UPLOADS_DIR, UPI_UPLOADS_DIR };
