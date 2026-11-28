import { pool } from '../config/db.js';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { CATEGORY_UPLOADS_DIR } from '../middleware/upload.middleware.js';

export interface Category {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    image_url: string | null;
    status: 'active' | 'inactive';
    created_at: string;
    updated_at: string;
    product_count?: number;
}

const CATEGORY_UPLOAD_PREFIX = '/uploads/categories/';

const SEEDED_CATEGORY_FILENAMES = new Set([
    'product-rose-bouquet.png',
    'single-stem-crochet-tulip.jpg',
    'product-plushie.png',
    'product-keychain.png',
    'boho-crochet-tote-charm.jpg',
    'luxury-gift-box.jpg',
]);

/**
 * Writes a validated category image buffer into uploads/categories and returns its public URL path.
 */
export async function saveCategoryImageFile(buffer: Buffer, ext: '.jpg' | '.png' | '.webp'): Promise<string> {
    await fs.mkdir(CATEGORY_UPLOADS_DIR, { recursive: true });
    const filename = `category_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
    const targetPath = path.join(CATEGORY_UPLOADS_DIR, filename);
    await fs.writeFile(targetPath, buffer);
    return `${CATEGORY_UPLOAD_PREFIX}${filename}`;
}

/**
 * Removes an uploaded category image file if it was stored under /uploads/categories/.
 */
export async function removeCategoryImageFile(imageUrl?: string | null): Promise<void> {
    if (!imageUrl || !imageUrl.startsWith(CATEGORY_UPLOAD_PREFIX)) return;
    const filename = path.basename(imageUrl);
    if (!filename || SEEDED_CATEGORY_FILENAMES.has(filename)) return;
    const targetPath = path.resolve(CATEGORY_UPLOADS_DIR, filename);
    const uploadsRoot = path.resolve(CATEGORY_UPLOADS_DIR);
    if (!targetPath.startsWith(uploadsRoot + path.sep)) return;
    try {
        await fs.unlink(targetPath);
    } catch {
        /* ignore missing file */
    }
}

function generateSlug(name: string): string {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

export async function getAllCategories(includeInactive = false): Promise<Category[]> {
    let query = `
        SELECT c.*, COUNT(p.id) as product_count 
        FROM categories c 
        LEFT JOIN products p ON c.id = p.category_id 
    `;
    
    if (!includeInactive) {
        query += ` AND p.status = 'active' WHERE c.status = 'active'`;
    }
    
    query += ' GROUP BY c.id ORDER BY c.name ASC';
    
    const [rows] = await pool.query<RowDataPacket[]>(query);
    return rows as Category[];
}

export async function getCategoryById(id: number): Promise<Category | null> {
    const [rows] = await pool.query<RowDataPacket[]>(`
        SELECT c.*, COUNT(p.id) as product_count 
        FROM categories c 
        LEFT JOIN products p ON c.id = p.category_id 
        WHERE c.id = ? 
        GROUP BY c.id
    `, [id]);
    if (rows.length === 0) return null;
    return rows[0] as Category;
}

export async function createCategory(data: {
    name: string;
    description?: string | null;
    status?: 'active' | 'inactive';
    image_url?: string | null;
}): Promise<Category> {
    const slug = generateSlug(data.name);
    
    // Check for duplicate slug
    const [existing] = await pool.query<RowDataPacket[]>('SELECT id FROM categories WHERE slug = ?', [slug]);
    if (existing.length > 0) {
        throw new Error('DUPLICATE_CATEGORY');
    }

    const [result] = await pool.query<ResultSetHeader>(
        'INSERT INTO categories (name, slug, description, image_url, status) VALUES (?, ?, ?, ?, ?)',
        [data.name, slug, data.description || null, data.image_url || null, data.status || 'active']
    );

    const category = await getCategoryById(result.insertId);
    return category!;
}

export async function updateCategory(
    id: number,
    data: {
        name?: string;
        description?: string | null;
        status?: 'active' | 'inactive';
        image_url?: string | null;
        remove_image?: boolean;
    }
): Promise<Category | null> {
    const current = await getCategoryById(id);
    if (!current) return null;

    let slug = current.slug;
    if (data.name && data.name !== current.name) {
        slug = generateSlug(data.name);
        const [existing] = await pool.query<RowDataPacket[]>('SELECT id FROM categories WHERE slug = ? AND id != ?', [slug, id]);
        if (existing.length > 0) {
            throw new Error('DUPLICATE_CATEGORY');
        }
    }

    const newName = data.name || current.name;
    const newDesc = data.description !== undefined ? (data.description || null) : current.description;
    const newStatus = data.status || current.status;
    let newImageUrl = current.image_url;
    if (data.remove_image) {
        newImageUrl = null;
    } else if (data.image_url !== undefined) {
        newImageUrl = data.image_url || null;
    }

    await pool.query(
        'UPDATE categories SET name = ?, slug = ?, description = ?, image_url = ?, status = ? WHERE id = ?',
        [newName, slug, newDesc, newImageUrl, newStatus, id]
    );

    if (current.image_url && current.image_url !== newImageUrl) {
        await removeCategoryImageFile(current.image_url);
    }

    return await getCategoryById(id);
}

export async function deleteCategory(id: number): Promise<boolean> {
    // Check if category is used in products
    const [products] = await pool.query<RowDataPacket[]>('SELECT id FROM products WHERE category_id = ? LIMIT 1', [id]);
    if (products.length > 0) {
        throw new Error('CATEGORY_HAS_PRODUCTS');
    }

    const current = await getCategoryById(id);
    const [result] = await pool.query<ResultSetHeader>('DELETE FROM categories WHERE id = ?', [id]);
    if (result.affectedRows > 0 && current?.image_url) {
        await removeCategoryImageFile(current.image_url);
    }
    return result.affectedRows > 0;
}
