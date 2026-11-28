import QRCode from 'qrcode';
import { RowDataPacket } from 'mysql2';
import { pool } from '../config/db.js';
import { UPI_CONFIG, NOTIFICATION_CONFIG } from '../config/config.js';

export interface UpiSettings {
    upiId: string;
    businessName: string;
    qrImageUrl: string;
    ownerAlertEmail?: string;
    ownerWebhookUrl?: string;
}

export interface UpiPaymentPayload {
    configured: boolean;
    upiId: string;
    businessName: string;
    qrImageUrl: string | null;
    qrDataUrl: string | null;
    upiUri: string | null;
    amount: number;
    currency: 'INR';
    orderNumber?: string;
}

const UPI_VPA_REGEX = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;
const PLACEHOLDER_PATTERNS = ['your_upi', 'your-upi', 'example@', 'placeholder', 'replace_with'];

export function isValidUpiId(upiId: string): boolean {
    const trimmed = upiId.trim();
    if (!trimmed) return false;
    const lower = trimmed.toLowerCase();
    if (PLACEHOLDER_PATTERNS.some((p) => lower.includes(p))) return false;
    return UPI_VPA_REGEX.test(trimmed);
}

export async function getUpiSettings(): Promise<UpiSettings> {
    let dbSettings: Record<string, string> = {};
    try {
        const [rows] = await pool.query<RowDataPacket[]>(
            "SELECT setting_key, setting_value FROM store_settings WHERE setting_key IN ('upi_id', 'upi_business_name', 'upi_qr_image_url', 'owner_alert_email', 'owner_webhook_url')"
        );
        for (const row of rows) {
            if (row.setting_value !== null && row.setting_value !== undefined) {
                dbSettings[row.setting_key] = String(row.setting_value).trim();
            }
        }
    } catch {
        // store_settings table may not exist before migration runs; fall back to env config
    }

    return {
        upiId: dbSettings.upi_id ?? UPI_CONFIG.upiId,
        businessName: (dbSettings.upi_business_name || UPI_CONFIG.businessName || 'Hooks & Knots').trim(),
        qrImageUrl: dbSettings.upi_qr_image_url ?? UPI_CONFIG.qrImageUrl,
        ownerAlertEmail: dbSettings.owner_alert_email ?? NOTIFICATION_CONFIG.ownerAlertEmail,
        ownerWebhookUrl: dbSettings.owner_webhook_url ?? NOTIFICATION_CONFIG.ownerWebhookUrl,
    };
}

export async function updateUpiSettings(adminId: number, data: UpiSettings): Promise<UpiSettings> {
    const entries: Array<[string, string]> = [
        ['upi_id', data.upiId.trim()],
        ['upi_business_name', data.businessName.trim() || 'Hooks & Knots'],
        ['upi_qr_image_url', data.qrImageUrl.trim()],
        ['owner_alert_email', (data.ownerAlertEmail ?? '').trim()],
        ['owner_webhook_url', (data.ownerWebhookUrl ?? '').trim()],
    ];

    for (const [key, value] of entries) {
        await pool.query(
            `INSERT INTO store_settings (setting_key, setting_value, updated_by_admin_id)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by_admin_id = VALUES(updated_by_admin_id)`,
            [key, value, adminId]
        );
    }

    return getUpiSettings();
}

export async function buildUpiPaymentPayload(params: {
    amount: number;
    orderNumber?: string;
}): Promise<UpiPaymentPayload> {
    const settings = await getUpiSettings();
    const formattedAmount = Number(params.amount).toFixed(2);
    const hasValidUpiId = isValidUpiId(settings.upiId);
    const hasQrImage = Boolean(settings.qrImageUrl);

    let upiUri: string | null = null;
    let qrDataUrl: string | null = null;

    if (hasValidUpiId) {
        const note = params.orderNumber ? `Order ${params.orderNumber}` : 'Hooks and Knots Order';
        const query = new URLSearchParams({
            pa: settings.upiId,
            pn: settings.businessName,
            am: formattedAmount,
            cu: 'INR',
            tn: note,
        });
        if (params.orderNumber) {
            query.set('tr', params.orderNumber);
        }
        upiUri = `upi://pay?${query.toString()}`;
        qrDataUrl = await QRCode.toDataURL(upiUri, {
            width: 320,
            margin: 2,
            errorCorrectionLevel: 'M',
            color: {
                dark: '#1F2937',
                light: '#FFFFFF',
            },
        });
    }

    return {
        configured: hasValidUpiId || hasQrImage,
        upiId: settings.upiId,
        businessName: settings.businessName,
        qrImageUrl: settings.qrImageUrl || null,
        qrDataUrl,
        upiUri,
        amount: Number(formattedAmount),
        currency: 'INR',
        orderNumber: params.orderNumber,
    };
}

