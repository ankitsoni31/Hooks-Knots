import { pool } from '../config/db.js';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { sendBackInStockEmail } from './emailService.js';

export async function subscribeStockAlert(params: {
    productId: number;
    email: string;
    customerName?: string | null;
}) {
    const normalizedEmail = params.email.trim().toLowerCase();
    const cleanName = params.customerName ? params.customerName.trim() : null;

    await pool.query<ResultSetHeader>(
        `INSERT INTO stock_alerts (product_id, email, customer_name, status, notified_at)
         VALUES (?, ?, ?, 'ACTIVE', NULL)
         ON DUPLICATE KEY UPDATE
           customer_name = COALESCE(VALUES(customer_name), customer_name),
           status = 'ACTIVE',
           notified_at = NULL`,
        [params.productId, normalizedEmail, cleanName]
    );

    return { subscribed: true, email: normalizedEmail, product_id: params.productId };
}

export async function notifyWaitlistForProduct(product: {
    id: number;
    name: string;
    slug: string;
    price: number | string;
    discount_price?: number | string | null;
}) {
    try {
        const [alerts] = await pool.query<RowDataPacket[]>(
            "SELECT id, email, customer_name FROM stock_alerts WHERE product_id = ? AND status = 'ACTIVE'",
            [product.id]
        );
        if (alerts.length === 0) return { notifiedCount: 0 };

        let notifiedCount = 0;
        for (const alert of alerts) {
            try {
                const res = await sendBackInStockEmail(alert.email, alert.customer_name, product);
                if (res.delivered) {
                    await pool.query(
                        "UPDATE stock_alerts SET status = 'NOTIFIED', notified_at = NOW() WHERE id = ?",
                        [alert.id]
                    );
                    notifiedCount++;
                }
            } catch (err) {
                console.warn(`[StockAlert] Failed sending alert ${alert.id}:`, err);
            }
        }
        return { notifiedCount };
    } catch (err) {
        console.warn('[StockAlert] Lookup failed cleanly:', err);
        return { notifiedCount: 0 };
    }
}
