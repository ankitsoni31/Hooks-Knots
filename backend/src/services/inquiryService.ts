import { pool } from '../config/db.js';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { getUpiSettings } from './upiService.js';
import { CHECKOUT_CONFIG } from '../config/config.js';
import { sendBulkInquiryOwnerAlert } from './emailService.js';

export async function createBulkInquiry(data: {
    name: string;
    email: string;
    phone: string;
    occasion?: string;
    product_interest?: string;
    estimated_quantity: number;
    budget_range?: string;
    needed_by_date?: string;
    notes: string;
}) {
    const [ins] = await pool.query<ResultSetHeader>(
        `INSERT INTO bulk_inquiries (
            name, email, phone, occasion, product_interest,
            estimated_quantity, budget_range, needed_by_date, notes, status
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'NEW')`,
        [
            data.name.trim(),
            data.email.trim().toLowerCase(),
            data.phone.trim(),
            data.occasion?.trim() || null,
            data.product_interest?.trim() || null,
            data.estimated_quantity,
            data.budget_range?.trim() || null,
            data.needed_by_date?.trim() || null,
            data.notes.trim(),
        ]
    );

    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM bulk_inquiries WHERE id = ?', [ins.insertId]);
    const inquiry = rows[0];

    try {
        const settings = await getUpiSettings();
        const ownerEmail = settings.ownerAlertEmail || CHECKOUT_CONFIG.supportEmail;
        if (ownerEmail || settings.ownerWebhookUrl) {
            await sendBulkInquiryOwnerAlert(inquiry, {
                email: ownerEmail,
                webhookUrl: settings.ownerWebhookUrl,
            });
        }
    } catch {
        // Non-blocking alert
    }

    return inquiry;
}

export async function listBulkInquiries(options: { page?: number; limit?: number; status?: string }) {
    const page = options.page || 1;
    const limit = options.limit || 20;
    const offset = (page - 1) * limit;

    let where = '1=1';
    const params: any[] = [];
    const countParams: any[] = [];
    if (options.status && ['NEW', 'IN_PROGRESS', 'QUOTED', 'CLOSED'].includes(options.status)) {
        where += ' AND status = ?';
        params.push(options.status);
        countParams.push(options.status);
    }

    const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT * FROM bulk_inquiries WHERE ${where}
         ORDER BY CASE WHEN status = 'NEW' THEN 0 ELSE 1 END, created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, limit, offset]
    );
    const [[countRow]] = (await pool.query<RowDataPacket[]>(
        `SELECT COUNT(id) AS total FROM bulk_inquiries WHERE ${where}`,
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

export async function updateBulkInquiryStatus(
    id: number,
    status: 'NEW' | 'IN_PROGRESS' | 'QUOTED' | 'CLOSED',
    adminNotes?: string
) {
    const [result] = await pool.query<ResultSetHeader>(
        'UPDATE bulk_inquiries SET status = ?, admin_notes = COALESCE(?, admin_notes) WHERE id = ?',
        [status, adminNotes !== undefined ? adminNotes : null, id]
    );
    return result.affectedRows > 0;
}
