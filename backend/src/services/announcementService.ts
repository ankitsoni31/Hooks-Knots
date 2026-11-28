import { pool } from '../config/db.js';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';

export type AnnouncementBarStyle = 'charcoal' | 'violet' | 'gold' | 'sage';

export interface Announcement {
    id: number;
    message: string;
    link_url: string | null;
    coupon_code: string | null;
    display_order: number;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

const DEFAULT_ANNOUNCEMENTS = [
    {
        message: 'Welcome Offer! Extra 10% OFF Orders ₹500+ at Checkout',
        link_url: '/shop',
        coupon_code: 'HOOKS10',
        display_order: 1,
    },
    {
        message: 'Handmade with Love • Handcrafted Crochet Flowers, Bouquets & Gifts',
        link_url: '/shop',
        coupon_code: null,
        display_order: 2,
    },
    {
        message: 'Free Pan-India Shipping on Every Order',
        link_url: '/shipping-policy',
        coupon_code: null,
        display_order: 3,
    },
    {
        message: 'Custom Color Palettes & Handwritten Gift Notes Available',
        link_url: '/custom-orders',
        coupon_code: null,
        display_order: 4,
    },
];

/**
 * Ensure `announcements`, `announcement_settings`, and starter coupon exist safely.
 */
export async function ensureAnnouncementsTable(): Promise<void> {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS announcements (
            id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            message       VARCHAR(255)   NOT NULL,
            link_url      VARCHAR(500)   NULL,
            coupon_code   VARCHAR(50)    NULL,
            display_order INT            NOT NULL DEFAULT 1,
            is_active     BOOLEAN        NOT NULL DEFAULT TRUE,
            created_at    DATETIME       DEFAULT CURRENT_TIMESTAMP,
            updated_at    DATETIME       DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_active_order (is_active, display_order)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    const [colRows] = await pool.query<RowDataPacket[]>(
        `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'announcements' AND COLUMN_NAME = 'coupon_code'`
    );
    if (colRows.length === 0) {
        await pool.query(`ALTER TABLE announcements ADD COLUMN coupon_code VARCHAR(50) NULL AFTER link_url`);
    }

    await pool.query(`
        CREATE TABLE IF NOT EXISTS announcement_settings (
            id         TINYINT UNSIGNED PRIMARY KEY,
            bar_style  VARCHAR(40) NOT NULL DEFAULT 'charcoal',
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await pool.query(
        `INSERT IGNORE INTO announcement_settings (id, bar_style) VALUES (1, 'charcoal')`
    );

    const [countRows] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM announcements');
    if (Number(countRows[0]?.cnt || 0) === 0) {
        for (const item of DEFAULT_ANNOUNCEMENTS) {
            await pool.query(
                `INSERT INTO announcements (message, link_url, coupon_code, display_order, is_active) VALUES (?, ?, ?, ?, TRUE)`,
                [item.message, item.link_url, item.coupon_code, item.display_order]
            );
        }
    } else {
        // Ensure welcome offer announcement exists cleanly if coupons table is currently empty
        const [couponCount] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM coupons');
        if (Number(couponCount[0]?.cnt || 0) === 0) {
            await pool.query(
                `INSERT INTO coupons (code, discount_type, discount_value, min_order_amount, max_discount_amount, is_active)
                 VALUES ('HOOKS10', 'PERCENTAGE', 10.00, 500.00, 500.00, TRUE)`
            );
            const [hasOffer] = await pool.query<RowDataPacket[]>(
                `SELECT id FROM announcements WHERE coupon_code = 'HOOKS10' LIMIT 1`
            );
            if (hasOffer.length === 0) {
                await pool.query(
                    `INSERT INTO announcements (message, link_url, coupon_code, display_order, is_active)
                     VALUES ('Welcome Offer! Extra 10% OFF Orders ₹500+ at Checkout', '/shop', 'HOOKS10', 0, TRUE)`
                );
            }
        }
    }
}

function mapAnnouncement(row: RowDataPacket): Announcement {
    return {
        ...(row as Announcement),
        is_active: Boolean(row.is_active),
    };
}

export async function getAnnouncementBarStyle(): Promise<AnnouncementBarStyle> {
    const [rows] = await pool.query<RowDataPacket[]>(
        'SELECT bar_style FROM announcement_settings WHERE id = 1 LIMIT 1'
    );
    const val = rows[0]?.bar_style;
    if (val === 'violet' || val === 'gold' || val === 'sage' || val === 'charcoal') {
        return val;
    }
    return 'charcoal';
}

export async function updateAnnouncementBarStyle(barStyle: AnnouncementBarStyle): Promise<AnnouncementBarStyle> {
    await pool.query(
        `INSERT INTO announcement_settings (id, bar_style) VALUES (1, ?)
         ON DUPLICATE KEY UPDATE bar_style = VALUES(bar_style)`,
        [barStyle]
    );
    return barStyle;
}

export async function listAnnouncements(includeInactive = false): Promise<Announcement[]> {
    const query = includeInactive
        ? 'SELECT * FROM announcements ORDER BY display_order ASC, id ASC'
        : 'SELECT * FROM announcements WHERE is_active = TRUE ORDER BY display_order ASC, id ASC';
    const [rows] = await pool.query<RowDataPacket[]>(query);
    return rows.map(mapAnnouncement);
}

export async function getAnnouncementById(id: number): Promise<Announcement | null> {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM announcements WHERE id = ?', [id]);
    return rows.length > 0 ? mapAnnouncement(rows[0]) : null;
}

export async function createAnnouncement(data: {
    message: string;
    link_url?: string | null;
    coupon_code?: string | null;
    display_order?: number;
    is_active?: boolean;
}): Promise<Announcement> {
    const normalizedCode = data.coupon_code?.trim() ? data.coupon_code.trim().toUpperCase() : null;
    const [result] = await pool.query<ResultSetHeader>(
        `INSERT INTO announcements (message, link_url, coupon_code, display_order, is_active) VALUES (?, ?, ?, ?, ?)`,
        [
            data.message,
            data.link_url || null,
            normalizedCode,
            data.display_order ?? 1,
            data.is_active ?? true,
        ]
    );
    return (await getAnnouncementById(result.insertId))!;
}

export async function updateAnnouncement(
    id: number,
    data: {
        message?: string;
        link_url?: string | null;
        coupon_code?: string | null;
        display_order?: number;
        is_active?: boolean;
    }
): Promise<Announcement | null> {
    const current = await getAnnouncementById(id);
    if (!current) return null;

    const message = data.message !== undefined ? data.message : current.message;
    const link_url = data.link_url !== undefined ? data.link_url || null : current.link_url;
    const coupon_code =
        data.coupon_code !== undefined
            ? data.coupon_code?.trim()
                ? data.coupon_code.trim().toUpperCase()
                : null
            : current.coupon_code;
    const display_order = data.display_order !== undefined ? data.display_order : current.display_order;
    const is_active = data.is_active !== undefined ? data.is_active : current.is_active;

    await pool.query(
        `UPDATE announcements SET message = ?, link_url = ?, coupon_code = ?, display_order = ?, is_active = ? WHERE id = ?`,
        [message, link_url, coupon_code, display_order, is_active, id]
    );

    return getAnnouncementById(id);
}

export async function deleteAnnouncement(id: number): Promise<boolean> {
    const [result] = await pool.query<ResultSetHeader>('DELETE FROM announcements WHERE id = ?', [id]);
    return result.affectedRows > 0;
}
