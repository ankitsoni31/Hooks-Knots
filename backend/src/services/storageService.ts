import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { STORAGE_CONFIG } from '../config/config.js';
import { pool } from '../config/db.js';
import { RowDataPacket } from 'mysql2';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_PRIVATE_PROOFS_DIR = path.resolve(__dirname, '..', '..', '..', 'private_storage', 'payment-proofs');

function getLocalProofsDir(): string {
    return STORAGE_CONFIG.localDir
        ? path.resolve(STORAGE_CONFIG.localDir)
        : DEFAULT_PRIVATE_PROOFS_DIR;
}

const SAFE_KEY_REGEX = /^[a-f0-9-]{36}\.(jpg|png|webp)$/;

// In-memory store used only when PAYMENT_PROOF_STORAGE_PROVIDER=mock
const mockStorage = new Map<string, { buffer: Buffer; mime: string }>();

export interface StoredProofResult {
    storageRef: string;
    mime: string;
    size: number;
}

function getMimeFromExt(ext: string): string {
    if (ext === '.png') return 'image/png';
    if (ext === '.webp') return 'image/webp';
    return 'image/jpeg';
}

function resolveSafeLocalPath(filename: string): string {
    if (!SAFE_KEY_REGEX.test(filename)) {
        throw new Error('INVALID_STORAGE_REFERENCE');
    }
    const baseDir = getLocalProofsDir();
    const resolved = path.resolve(baseDir, filename);
    if (!resolved.startsWith(baseDir + path.sep)) {
        throw new Error('PATH_TRAVERSAL_BLOCKED');
    }
    return resolved;
}

async function uploadToCloudinary(buffer: Buffer, mime: string, publicId: string): Promise<string> {
    const { cloudName, apiKey, apiSecret, folder } = STORAGE_CONFIG.cloudinary;
    if (!cloudName || !apiKey || !apiSecret) {
        throw new Error('CLOUDINARY_CONFIG_MISSING');
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const fullPublicId = `${folder}/${publicId}`;
    // Parameters sorted alphabetically for Cloudinary signature
    const toSign = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}&type=authenticated${apiSecret}`;
    const signature = crypto.createHash('sha1').update(toSign).digest('hex');

    const formData = new FormData();
    formData.append('file', new Blob([new Uint8Array(buffer)], { type: mime }), `${publicId}.bin`);
    formData.append('api_key', apiKey);
    formData.append('timestamp', String(timestamp));
    formData.append('folder', folder);
    formData.append('public_id', publicId);
    formData.append('type', 'authenticated');
    formData.append('signature', signature);

    const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
        method: 'POST',
        body: formData,
    });

    if (!response.ok) {
        const text = await response.text();
        throw new Error(`CLOUDINARY_UPLOAD_FAILED:${text}`);
    }

    return `cloudinary:${fullPublicId}:${mime}`;
}

async function fetchFromCloudinary(publicId: string, mime: string): Promise<{ buffer: Buffer; mime: string } | null> {
    const { cloudName, apiKey, apiSecret } = STORAGE_CONFIG.cloudinary;
    if (!cloudName || !apiKey || !apiSecret) {
        throw new Error('CLOUDINARY_CONFIG_MISSING');
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const toSign = `public_id=${publicId}&timestamp=${timestamp}&type=authenticated${apiSecret}`;
    const signature = crypto.createHash('sha1').update(toSign).digest('hex');

    const url = new URL(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/download`);
    url.searchParams.set('public_id', publicId);
    url.searchParams.set('type', 'authenticated');
    url.searchParams.set('api_key', apiKey);
    url.searchParams.set('timestamp', String(timestamp));
    url.searchParams.set('signature', signature);

    const response = await fetch(url.toString());
    if (!response.ok) return null;
    const arrayBuffer = await response.arrayBuffer();
    return { buffer: Buffer.from(arrayBuffer), mime };
}

export async function savePaymentProof(params: {
    buffer: Buffer;
    mime: 'image/jpeg' | 'image/png' | 'image/webp';
    ext: '.jpg' | '.png' | '.webp';
    paymentId: number;
}): Promise<StoredProofResult> {
    const uuid = crypto.randomUUID();
    const safeName = `${uuid}${params.ext}`;
    const provider = STORAGE_CONFIG.provider;

    if (provider === 'mock') {
        mockStorage.set(safeName, { buffer: params.buffer, mime: params.mime });
        return { storageRef: `mock:${safeName}`, mime: params.mime, size: params.buffer.length };
    }

    if (provider === 'database') {
        await pool.query(
            `INSERT INTO payment_proof_files (storage_key, payment_id, mime_type, file_size, file_data)
             VALUES (?, ?, ?, ?, ?)`,
            [safeName, params.paymentId, params.mime, params.buffer.length, params.buffer]
        );
        return { storageRef: `db:${safeName}`, mime: params.mime, size: params.buffer.length };
    }

    if (provider === 'cloudinary') {
        const storageRef = await uploadToCloudinary(params.buffer, params.mime, uuid);
        return { storageRef, mime: params.mime, size: params.buffer.length };
    }

    // Default: private local directory (never exposed via /uploads static middleware)
    const dir = getLocalProofsDir();
    await fs.mkdir(dir, { recursive: true });
    const targetPath = resolveSafeLocalPath(safeName);
    await fs.writeFile(targetPath, params.buffer, { mode: 0o600 });
    return { storageRef: `local:${safeName}`, mime: params.mime, size: params.buffer.length };
}

export async function readPaymentProof(storageRef: string): Promise<{ buffer: Buffer; mime: string } | null> {
    if (!storageRef) return null;

    if (storageRef.startsWith('mock:')) {
        const key = storageRef.slice('mock:'.length);
        if (!SAFE_KEY_REGEX.test(key)) return null;
        return mockStorage.get(key) || null;
    }

    if (storageRef.startsWith('db:')) {
        const key = storageRef.slice('db:'.length);
        if (!SAFE_KEY_REGEX.test(key)) return null;
        const [rows] = await pool.query<RowDataPacket[]>(
            'SELECT mime_type, file_data FROM payment_proof_files WHERE storage_key = ? LIMIT 1',
            [key]
        );
        if (rows.length === 0) return null;
        return { buffer: rows[0].file_data as Buffer, mime: rows[0].mime_type as string };
    }

    if (storageRef.startsWith('cloudinary:')) {
        const rest = storageRef.slice('cloudinary:'.length);
        const lastColon = rest.lastIndexOf(':');
        if (lastColon === -1) return null;
        const publicId = rest.slice(0, lastColon);
        const mime = rest.slice(lastColon + 1) || 'image/jpeg';
        return fetchFromCloudinary(publicId, mime);
    }

    if (storageRef.startsWith('local:')) {
        const filename = storageRef.slice('local:'.length);
        const filePath = resolveSafeLocalPath(filename);
        try {
            const buffer = await fs.readFile(filePath);
            const ext = path.extname(filename).toLowerCase();
            return { buffer, mime: getMimeFromExt(ext) };
        } catch {
            return null;
        }
    }

    return null;
}

export async function deletePaymentProof(storageRef: string | null | undefined): Promise<void> {
    if (!storageRef) return;

    try {
        if (storageRef.startsWith('mock:')) {
            const key = storageRef.slice('mock:'.length);
            mockStorage.delete(key);
        } else if (storageRef.startsWith('db:')) {
            const key = storageRef.slice('db:'.length);
            await pool.query('DELETE FROM payment_proof_files WHERE storage_key = ?', [key]);
        } else if (storageRef.startsWith('local:')) {
            const filename = storageRef.slice('local:'.length);
            const filePath = resolveSafeLocalPath(filename);
            await fs.unlink(filePath);
        }
    } catch {
        // Best-effort cleanup of replaced proofs
    }
}

