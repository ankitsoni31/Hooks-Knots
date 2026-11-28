import { pool } from '../config/db.js';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { STORAGE_CONFIG } from '../config/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const REVIEW_UPLOADS_DIR = STORAGE_CONFIG.uploadsDir
    ? path.resolve(STORAGE_CONFIG.uploadsDir, 'reviews')
    : path.resolve(__dirname, '..', '..', '..', 'uploads', 'reviews');

export interface ReviewRecord {
    id: number;
    product_id: number;
    customer_id: number | null;
    reviewer_name: string;
    reviewer_email: string;
    reviewer_location: string | null;
    rating: number;
    title: string | null;
    comment: string;
    photo_path: string | null;
    is_verified_buyer: boolean;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    created_at: string;
    product_name?: string;
    product_slug?: string;
}

export async function savePublicReviewPhoto(buffer: Buffer, ext: '.jpg' | '.png' | '.webp'): Promise<string> {
    await fs.mkdir(REVIEW_UPLOADS_DIR, { recursive: true });
    const filename = `review_${Date.now()}_${crypto.randomUUID()}${ext}`;
    await fs.writeFile(path.join(REVIEW_UPLOADS_DIR, filename), buffer);
    return `/uploads/reviews/${filename}`;
}

export async function listApprovedProductReviews(productId: number) {
    const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT id, product_id, reviewer_name, reviewer_location, rating, title, comment, photo_path, is_verified_buyer, created_at
         FROM product_reviews
         WHERE product_id = ? AND status = 'APPROVED'
         ORDER BY is_verified_buyer DESC, created_at DESC`,
        [productId]
    );
    const totalCount = rows.length;
    const averageRating =
        totalCount > 0
            ? Math.round((rows.reduce((sum, r) => sum + Number(r.rating), 0) / totalCount) * 10) / 10
            : 0;
    return {
        items: rows,
        average_rating: averageRating,
        review_count: totalCount,
    };
}

export async function listFeaturedReviews(limit = 6) {
    const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT r.id, r.product_id, r.reviewer_name, r.reviewer_location, r.rating, r.title, r.comment,
                r.photo_path, r.is_verified_buyer, r.created_at,
                p.name AS product_name, p.slug AS product_slug
         FROM product_reviews r
         JOIN products p ON p.id = r.product_id
         WHERE r.status = 'APPROVED'
         ORDER BY r.is_verified_buyer DESC, r.rating DESC, r.created_at DESC
         LIMIT ?`,
        [limit]
    );
    return rows;
}

export async function createProductReview(params: {
    productId: number;
    customerId?: number | null;
    reviewerName: string;
    reviewerEmail: string;
    reviewerLocation?: string | null;
    rating: number;
    title?: string | null;
    comment: string;
    photoPath?: string | null;
}) {
    const cleanEmail = params.reviewerEmail.trim().toLowerCase();

    // Determine verified-buyer badge automatically from confirmed/delivered orders
    const [verifiedRows] = await pool.query<RowDataPacket[]>(
        `SELECT o.id
         FROM orders o
         JOIN customers c ON c.id = o.customer_id
         JOIN order_items oi ON oi.order_id = o.id
         WHERE oi.product_id = ?
           AND o.status IN ('CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED')
           AND (LOWER(c.email) = ? OR (? IS NOT NULL AND o.customer_id = ?))
         LIMIT 1`,
        [params.productId, cleanEmail, params.customerId ?? null, params.customerId ?? null]
    );
    const isVerifiedBuyer = verifiedRows.length > 0;

    const [ins] = await pool.query<ResultSetHeader>(
        `INSERT INTO product_reviews (
            product_id, customer_id, reviewer_name, reviewer_email, reviewer_location,
            rating, title, comment, photo_path, is_verified_buyer, status
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
        [
            params.productId,
            params.customerId ?? null,
            params.reviewerName.trim(),
            cleanEmail,
            params.reviewerLocation ? params.reviewerLocation.trim() : null,
            params.rating,
            params.title ? params.title.trim() : null,
            params.comment.trim(),
            params.photoPath || null,
            isVerifiedBuyer ? 1 : 0,
        ]
    );

    const [created] = await pool.query<RowDataPacket[]>(
        'SELECT id, product_id, reviewer_name, rating, title, is_verified_buyer, status, created_at FROM product_reviews WHERE id = ?',
        [ins.insertId]
    );
    return created[0];
}

export async function adminListReviews(options: { page?: number; limit?: number; status?: string; search?: string }) {
    const page = options.page || 1;
    const limit = options.limit || 20;
    const offset = (page - 1) * limit;
    let where = '1=1';
    const params: any[] = [];
    const countParams: any[] = [];

    if (options.status && ['PENDING', 'APPROVED', 'REJECTED'].includes(options.status)) {
        where += ' AND r.status = ?';
        params.push(options.status);
        countParams.push(options.status);
    }
    if (options.search) {
        const like = `%${options.search.trim()}%`;
        where += ' AND (r.reviewer_name LIKE ? OR r.reviewer_email LIKE ? OR r.comment LIKE ? OR p.name LIKE ?)';
        params.push(like, like, like, like);
        countParams.push(like, like, like, like);
    }

    const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT r.*, p.name AS product_name, p.slug AS product_slug
         FROM product_reviews r
         JOIN products p ON p.id = r.product_id
         WHERE ${where}
         ORDER BY CASE WHEN r.status = 'PENDING' THEN 0 ELSE 1 END, r.created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, limit, offset]
    );
    const [[countRow]] = (await pool.query<RowDataPacket[]>(
        `SELECT COUNT(r.id) AS total FROM product_reviews r JOIN products p ON p.id = r.product_id WHERE ${where}`,
        countParams
    )) as any;

    return {
        items: rows,
        pagination: {
            page,
            limit,
            total: countRow.total,
            totalPages: Math.ceil(countRow.total / limit),
        },
    };
}

export async function adminUpdateReviewStatus(id: number, status: 'APPROVED' | 'REJECTED') {
    const [result] = await pool.query<ResultSetHeader>(
        'UPDATE product_reviews SET status = ? WHERE id = ?',
        [status, id]
    );
    return result.affectedRows > 0;
}

export async function adminDeleteReview(id: number) {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT photo_path FROM product_reviews WHERE id = ?', [id]);
    if (rows.length === 0) return false;
    const photoPath = rows[0].photo_path as string | null;

    await pool.query('DELETE FROM product_reviews WHERE id = ?', [id]);

    if (photoPath && photoPath.startsWith('/uploads/reviews/')) {
        try {
            const filename = path.basename(photoPath);
            await fs.unlink(path.join(REVIEW_UPLOADS_DIR, filename));
        } catch {
            // Non-fatal cleanup
        }
    }
    return true;
}
