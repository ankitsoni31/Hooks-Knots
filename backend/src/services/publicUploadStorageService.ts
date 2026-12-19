import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';
import { RowDataPacket } from 'mysql2';
import { pool } from '../config/db.js';
import { STORAGE_CONFIG } from '../config/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const PUBLIC_UPLOADS_ROOT = STORAGE_CONFIG.uploadsDir
    ? path.resolve(STORAGE_CONFIG.uploadsDir)
    : path.resolve(__dirname, '..', '..', '..', 'uploads');

export const REPO_PUBLIC_IMAGES_DIR = path.resolve(__dirname, '..', '..', '..', 'public', 'images');

const EXT_TO_MIME: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.avif': 'image/avif',
};

const REFERENCE_UPLOAD_QUERIES = [
    "SELECT file_path AS upload_path FROM product_images WHERE file_path LIKE '/uploads/%'",
    "SELECT image_url AS upload_path FROM categories WHERE image_url LIKE '/uploads/%'",
    "SELECT image_url AS upload_path FROM instagram_posts WHERE image_url LIKE '/uploads/%'",
    "SELECT photo_path AS upload_path FROM product_reviews WHERE photo_path LIKE '/uploads/%'",
    "SELECT upi_qr_image_url AS upload_path FROM store_settings WHERE upi_qr_image_url LIKE '/uploads/%'",
];

/**
 * Resolves a standard MIME type from a file extension, file path, or MIME string.
 */
export function resolvePublicUploadMime(extOrMimeOrPath: string): string {
    const trimmed = extOrMimeOrPath.trim().toLowerCase();
    if (trimmed.includes('/')) {
        return trimmed === 'image/jpg' ? 'image/jpeg' : trimmed;
    }
    const ext = trimmed.startsWith('.') ? trimmed : path.extname(trimmed);
    return EXT_TO_MIME[ext] || 'application/octet-stream';
}

/**
 * Validates and normalizes a `/uploads/...` URL path, rejecting traversal attempts.
 */
export function normalizePublicUploadPath(rawPath?: string | null): string | null {
    if (!rawPath || typeof rawPath !== 'string' || rawPath.includes('\0')) {
        return null;
    }
    const slashNormalized = rawPath.replace(/\\/g, '/').trim();
    if (!slashNormalized.startsWith('/uploads/') || slashNormalized.includes('..')) {
        return null;
    }
    const clean = path.posix.normalize(slashNormalized);
    if (!clean.startsWith('/uploads/') || clean.length <= '/uploads/'.length) {
        return null;
    }
    return clean;
}

/**
 * Resolves a normalized `/uploads/...` URL path safely inside a target root directory.
 */
export function resolveSafeSubpath(rootDir: string, relativeParts: string): string | null {
    if (!relativeParts || relativeParts.includes('\0') || relativeParts.includes('..')) {
        return null;
    }
    const resolvedRoot = path.resolve(rootDir);
    const resolvedTarget = path.resolve(resolvedRoot, relativeParts);
    if (!resolvedTarget.startsWith(resolvedRoot + path.sep)) {
        return null;
    }
    return resolvedTarget;
}

/**
 * Ensures the `public_upload_files` table exists and backfills referenced on-disk uploads.
 */
export async function ensurePublicUploadsTable(): Promise<void> {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS public_upload_files (
            file_path VARCHAR(255) PRIMARY KEY,
            mime_type VARCHAR(100) NOT NULL,
            file_size INT NOT NULL,
            file_data MEDIUMBLOB NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);

    const referencedPaths = new Set<string>();
    for (const query of REFERENCE_UPLOAD_QUERIES) {
        try {
            const [rows] = await pool.query<RowDataPacket[]>(query);
            for (const row of rows) {
                const normalized = normalizePublicUploadPath(row.upload_path);
                if (normalized) {
                    referencedPaths.add(normalized);
                }
            }
        } catch {
            // Optional columns or tables may be added later during startup migrations
        }
    }

    for (const uploadPath of referencedPaths) {
        const relativeSubpath = uploadPath.slice('/uploads/'.length);
        const diskPath = resolveSafeSubpath(PUBLIC_UPLOADS_ROOT, relativeSubpath);
        if (!diskPath) continue;

        try {
            const buffer = await fs.readFile(diskPath);
            if (buffer.length === 0) continue;
            const mimeType = resolvePublicUploadMime(diskPath);
            await pool.query(
                `INSERT IGNORE INTO public_upload_files (file_path, mime_type, file_size, file_data)
                 VALUES (?, ?, ?, ?)`,
                [uploadPath, mimeType, buffer.length, buffer]
            );
        } catch {
            // File may not exist locally (e.g., seeded asset falling back to public/images)
        }
    }
}

/**
 * Persists a public upload binary into MySQL so it survives ephemeral container restarts.
 */
export async function persistPublicUpload(
    rawFilePath: string,
    buffer: Buffer,
    extOrMime?: string
): Promise<void> {
    const filePath = normalizePublicUploadPath(rawFilePath);
    if (!filePath || !buffer || buffer.length === 0) return;

    const mimeType = resolvePublicUploadMime(extOrMime || filePath);
    await pool.query(
        `INSERT INTO public_upload_files (file_path, mime_type, file_size, file_data)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
            mime_type = VALUES(mime_type),
            file_size = VALUES(file_size),
            file_data = VALUES(file_data)`,
        [filePath, mimeType, buffer.length, buffer]
    );
}

/**
 * Removes a persisted public upload from MySQL when deleted by an admin.
 */
export async function deletePersistedPublicUpload(rawFilePath?: string | null): Promise<void> {
    const filePath = normalizePublicUploadPath(rawFilePath);
    if (!filePath) return;
    await pool.query('DELETE FROM public_upload_files WHERE file_path = ?', [filePath]);
}

/**
 * Retrieves a persisted public upload buffer and MIME type from MySQL.
 */
export async function getPersistedPublicUpload(
    rawFilePath: string
): Promise<{ buffer: Buffer; mime: string } | null> {
    const filePath = normalizePublicUploadPath(rawFilePath);
    if (!filePath) return null;

    const [rows] = await pool.query<RowDataPacket[]>(
        'SELECT file_data, mime_type FROM public_upload_files WHERE file_path = ? LIMIT 1',
        [filePath]
    );
    if (rows.length === 0 || !rows[0].file_data) {
        return null;
    }

    return {
        buffer: Buffer.isBuffer(rows[0].file_data) ? rows[0].file_data : Buffer.from(rows[0].file_data),
        mime: String(rows[0].mime_type || resolvePublicUploadMime(filePath)),
    };
}

/**
 * Resolves a missing on-disk `/uploads/...` asset from MySQL (`public_upload_files`) or bundled `public/images`.
 */
export async function findPersistedOrBundledUpload(
    rawFilePath: string
): Promise<{ buffer: Buffer; mime: string } | null> {
    const filePath = normalizePublicUploadPath(rawFilePath);
    if (!filePath) return null;

    const persisted = await getPersistedPublicUpload(filePath);
    if (persisted) return persisted;

    const basename = path.posix.basename(filePath);
    const bundledPath = resolveSafeSubpath(REPO_PUBLIC_IMAGES_DIR, basename);
    if (!bundledPath) return null;

    try {
        const buffer = await fs.readFile(bundledPath);
        if (buffer.length === 0) return null;
        return {
            buffer,
            mime: resolvePublicUploadMime(bundledPath),
        };
    } catch {
        return null;
    }
}
