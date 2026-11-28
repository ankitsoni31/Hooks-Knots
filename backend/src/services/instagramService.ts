import { pool } from '../config/db.js';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import {
    INSTAGRAM_UPLOADS_DIR,
    savePublicUploadFile,
    removePublicUploadFile,
} from '../middleware/upload.middleware.js';

export interface InstagramPost {
    id: number;
    image_url: string;
    caption: string | null;
    post_url: string | null;
    likes: number;
    display_order: number;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

const INSTAGRAM_UPLOAD_PREFIX = '/uploads/instagram/';

const SEEDED_GALLERY_FILENAMES = new Set([
    'gallery-rose-bouquet.jpg',
    'gallery-bear-plushie.jpg',
    'gallery-sunflower-keychains.jpg',
    'gallery-gift-basket.jpg',
    'gallery-sunflower-bouquet.webp',
    'gallery-mini-bouquet.jpg',
]);

/**
 * Saves an uploaded Instagram gallery photo into uploads/instagram and returns its public URL path.
 */
export async function saveInstagramImageFile(
    buffer: Buffer,
    ext: '.jpg' | '.png' | '.webp'
): Promise<string> {
    return savePublicUploadFile(INSTAGRAM_UPLOADS_DIR, INSTAGRAM_UPLOAD_PREFIX, 'instagram', buffer, ext);
}

/**
 * Deletes an uploaded Instagram gallery photo if it is stored locally under /uploads/instagram/.
 */
export async function removeInstagramImageFile(imageUrl?: string | null): Promise<void> {
    return removePublicUploadFile(
        INSTAGRAM_UPLOADS_DIR,
        INSTAGRAM_UPLOAD_PREFIX,
        imageUrl,
        SEEDED_GALLERY_FILENAMES
    );
}

/**
 * Lists Instagram gallery posts ordered by display_order then id.
 */
export async function listInstagramPosts(includeInactive = false): Promise<InstagramPost[]> {
    const query = includeInactive
        ? 'SELECT * FROM instagram_posts ORDER BY display_order ASC, id ASC'
        : 'SELECT * FROM instagram_posts WHERE is_active = TRUE ORDER BY display_order ASC, id ASC';
    const [rows] = await pool.query<RowDataPacket[]>(query);
    return rows.map((row) => ({
        ...row,
        is_active: Boolean(row.is_active),
    })) as InstagramPost[];
}

/**
 * Fetches a single Instagram gallery post by id.
 */
export async function getInstagramPostById(id: number): Promise<InstagramPost | null> {
    const [rows] = await pool.query<RowDataPacket[]>(
        'SELECT * FROM instagram_posts WHERE id = ?',
        [id]
    );
    if (rows.length === 0) return null;
    return {
        ...rows[0],
        is_active: Boolean(rows[0].is_active),
    } as InstagramPost;
}

/**
 * Creates a new Instagram gallery post.
 */
export async function createInstagramPost(data: {
    image_url: string;
    caption?: string | null;
    post_url?: string | null;
    likes?: number;
    display_order?: number;
    is_active?: boolean;
}): Promise<InstagramPost> {
    const [result] = await pool.query<ResultSetHeader>(
        `INSERT INTO instagram_posts (image_url, caption, post_url, likes, display_order, is_active)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
            data.image_url,
            data.caption || null,
            data.post_url || 'https://instagram.com/hooksxknots',
            data.likes ?? 0,
            data.display_order ?? 0,
            data.is_active ?? true,
        ]
    );
    return (await getInstagramPostById(result.insertId))!;
}

/**
 * Updates an existing Instagram gallery post and cleans up any replaced local image file.
 */
export async function updateInstagramPost(
    id: number,
    data: {
        image_url?: string | null;
        caption?: string | null;
        post_url?: string | null;
        likes?: number;
        display_order?: number;
        is_active?: boolean;
    }
): Promise<InstagramPost | null> {
    const current = await getInstagramPostById(id);
    if (!current) return null;

    const newImageUrl = data.image_url ? data.image_url : current.image_url;
    const newCaption = data.caption !== undefined ? data.caption || null : current.caption;
    const newPostUrl =
        data.post_url !== undefined
            ? data.post_url || 'https://instagram.com/hooksxknots'
            : current.post_url;
    const newLikes = data.likes !== undefined ? data.likes : current.likes;
    const newDisplayOrder =
        data.display_order !== undefined ? data.display_order : current.display_order;
    const newIsActive = data.is_active !== undefined ? data.is_active : current.is_active;

    await pool.query(
        `UPDATE instagram_posts
         SET image_url = ?, caption = ?, post_url = ?, likes = ?, display_order = ?, is_active = ?
         WHERE id = ?`,
        [newImageUrl, newCaption, newPostUrl, newLikes, newDisplayOrder, newIsActive, id]
    );

    if (current.image_url !== newImageUrl) {
        await removeInstagramImageFile(current.image_url);
    }

    return getInstagramPostById(id);
}

/**
 * Deletes an Instagram gallery post and removes its local image file if applicable.
 */
export async function deleteInstagramPost(id: number): Promise<boolean> {
    const current = await getInstagramPostById(id);
    if (!current) return false;

    const [result] = await pool.query<ResultSetHeader>('DELETE FROM instagram_posts WHERE id = ?', [
        id,
    ]);
    if (result.affectedRows > 0) {
        await removeInstagramImageFile(current.image_url);
        return true;
    }
    return false;
}
