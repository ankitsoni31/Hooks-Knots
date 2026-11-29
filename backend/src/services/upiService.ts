import QRCode from 'qrcode';
import jsQRModule from 'jsqr';
import jpegModule from 'jpeg-js';
import { PNG } from 'pngjs';
import { RowDataPacket } from 'mysql2';
import { pool } from '../config/db.js';
import { UPI_CONFIG, NOTIFICATION_CONFIG } from '../config/config.js';

const jsQR = ((jsQRModule as any).default ?? jsQRModule) as (
    data: Uint8ClampedArray,
    width: number,
    height: number,
    options?: { inversionAttempts?: 'dontInvert' | 'onlyInvert' | 'attemptBoth' | 'invertFirst' }
) => { data: string } | null;

const decodeJpeg = ((jpegModule as any).default?.decode ?? (jpegModule as any).decode) as (
    buffer: Buffer,
    options: { useTArray: true }
) => { data: Uint8Array; width: number; height: number };

export interface UpiSettings {
    upiId: string;
    businessName: string;
    merchantCode?: string;
    qrImageUrl: string;
    ownerAlertEmail?: string;
    ownerWebhookUrl?: string;
}

export interface UpiAppUris {
    generic: string;
    gpayIos: string;
    gpayAndroid: string;
    phonepe: string;
    paytm: string;
}

export interface UpiPaymentPayload {
    configured: boolean;
    upiId: string;
    businessName: string;
    merchantCode: string | null;
    qrImageUrl: string | null;
    qrDataUrl: string | null;
    upiUri: string | null;
    appUris: UpiAppUris | null;
    paymentReference: string | null;
    amount: number;
    currency: 'INR';
    orderNumber?: string;
}

export interface ParsedUpiQrAnalysis {
    valid: boolean;
    rawUri: string;
    scheme: string | null;
    upiId: string;
    validVpa: boolean;
    businessName: string;
    merchantCode: string;
    currency: string;
    fixedAmount: string | null;
    hasFixedAmount: boolean;
    isStaticQr: boolean;
    isSafeIdentitySource: boolean;
    aid: string | null;
    tr: string | null;
    tn: string | null;
    rawParams: Record<string, string>;
    warnings: string[];
    explanation: string;
}

const UPI_VPA_REGEX = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;
const MERCHANT_CODE_REGEX = /^[a-zA-Z0-9]{4,12}$/;
const PLACEHOLDER_PATTERNS = ['your_upi', 'your-upi', 'example@', 'placeholder', 'replace_with'];

export function isValidUpiId(upiId: string): boolean {
    const trimmed = upiId.trim();
    if (!trimmed) return false;
    const lower = trimmed.toLowerCase();
    if (PLACEHOLDER_PATTERNS.some((p) => lower.includes(p))) return false;
    return UPI_VPA_REGEX.test(trimmed);
}

export function isValidMerchantCode(code: string): boolean {
    const trimmed = code.trim();
    if (!trimmed) return false;
    return MERCHANT_CODE_REGEX.test(trimmed);
}

/**
 * Safely ensures non-destructive dynamic UPI columns exist on `orders` and `payments`.
 */
export async function ensureUpiDynamicColumns(): Promise<void> {
    const [orderCols] = await pool.query<RowDataPacket[]>(
        "SHOW COLUMNS FROM orders LIKE 'payment_expires_at'"
    );
    if (orderCols.length === 0) {
        await pool.query('ALTER TABLE orders ADD COLUMN payment_expires_at TIMESTAMP NULL AFTER placed_at');
    }

    const paymentCols: Array<{ name: string; ddl: string }> = [
        { name: 'initiation_method', ddl: 'VARCHAR(30) NULL AFTER payment_method' },
        { name: 'initiation_app', ddl: 'VARCHAR(40) NULL AFTER initiation_method' },
        { name: 'initiated_at', ddl: 'TIMESTAMP NULL AFTER initiation_app' },
        { name: 'upi_reference', ddl: 'VARCHAR(100) NULL AFTER upi_transaction_id' },
    ];
    for (const col of paymentCols) {
        const [rows] = await pool.query<RowDataPacket[]>('SHOW COLUMNS FROM payments LIKE ?', [col.name]);
        if (rows.length === 0) {
            await pool.query(`ALTER TABLE payments ADD COLUMN \`${col.name}\` ${col.ddl}`);
        }
    }

    const [idxRows] = await pool.query<RowDataPacket[]>(
        "SHOW INDEX FROM payments WHERE Key_name = 'idx_payments_upi_ref'"
    );
    if (idxRows.length === 0) {
        await pool.query('CREATE UNIQUE INDEX idx_payments_upi_ref ON payments(upi_reference)');
    }
}

/**
 * Builds an NPCI-compliant alphanumeric unique transaction reference (tr <= 35 chars).
 */
export function buildPaymentReference(orderNumber: string, paymentId?: number): string {
    const base = orderNumber.replace(/[^a-zA-Z0-9]/g, '').toUpperCase() || 'HKORDER';
    const suffix = paymentId ? `P${paymentId}` : '';
    const maxBaseLen = Math.max(1, 35 - suffix.length);
    return `${base.slice(0, maxBaseLen)}${suffix}`;
}

export function parseAndValidateUpiUri(rawText: string): ParsedUpiQrAnalysis {
    const rawUri = rawText.trim();
    const empty: ParsedUpiQrAnalysis = {
        valid: false,
        rawUri,
        scheme: null,
        upiId: '',
        validVpa: false,
        businessName: '',
        merchantCode: '',
        currency: 'INR',
        fixedAmount: null,
        hasFixedAmount: false,
        isStaticQr: false,
        isSafeIdentitySource: false,
        aid: null,
        tr: null,
        tn: null,
        rawParams: {},
        warnings: ['Not a valid UPI payment URI.'],
        explanation: 'Could not parse a valid upi://pay URI from the provided input.',
    };

    if (!rawUri) return empty;

    let parsedUrl: URL;
    try {
        parsedUrl = new URL(rawUri);
    } catch {
        return empty;
    }

    const schemeLower = parsedUrl.protocol.replace(':', '').toLowerCase();
    const allowedSchemes = new Set(['upi', 'gpay', 'tez', 'phonepe', 'paytmmp']);
    if (!allowedSchemes.has(schemeLower)) {
        return { ...empty, scheme: schemeLower, warnings: [`Unsupported URI scheme "${schemeLower}://". Expected upi://pay.`] };
    }

    const rawParams: Record<string, string> = {};
    parsedUrl.searchParams.forEach((value, key) => {
        rawParams[key] = value;
    });

    const upiId = (rawParams.pa || '').trim();
    const businessName = (rawParams.pn || '').trim();
    const merchantCode = (rawParams.mc || '').trim();
    const rawAmount = (rawParams.am || '').trim();
    const currency = (rawParams.cu || 'INR').trim().toUpperCase();
    const aid = rawParams.aid ? rawParams.aid.trim() : null;
    const tr = rawParams.tr ? rawParams.tr.trim() : null;
    const tn = rawParams.tn ? rawParams.tn.trim() : null;

    const validVpa = isValidUpiId(upiId);
    const parsedAmountNum = rawAmount ? Number(rawAmount) : NaN;
    const hasFixedAmount = Boolean(rawAmount) && (!Number.isNaN(parsedAmountNum) && parsedAmountNum > 0);
    const isStaticQr = !rawAmount;
    const warnings: string[] = [];

    if (!validVpa) {
        warnings.push('Missing or invalid Payee VPA (pa) parameter in URI.');
    }

    if (hasFixedAmount) {
        warnings.push(
            `This QR encodes a fixed amount (am=${rawAmount} ${currency}). Never display this original QR across different orders; extract only the verified Merchant UPI ID (pa), display name (pn), and merchant code (mc) to generate per-order dynamic QRs.`
        );
    }

    if (validVpa && !merchantCode) {
        warnings.push(
            'No Merchant Category Code (mc) present in QR. Dynamic QR scanning works across UPI apps, while personal VPAs without an MCC may be subject to P2P limits or app warnings on Android mobile web intents.'
        );
    }

    const isSafeIdentitySource = validVpa;
    let explanation = '';
    if (!validVpa) {
        explanation = 'Cannot use this QR as a merchant identity source because no valid UPI ID (pa) was found.';
    } else if (hasFixedAmount) {
        explanation =
            'The QR contains a fixed amount (am). The original image itself must NOT be reused for checkout, but its verified VPA (pa), business name (pn), and merchant code (mc) can safely act as the merchant identity source for generating server-priced dynamic QRs.';
    } else {
        explanation =
            'This is a static UPI QR with no fixed amount (am). Its VPA (pa) and display details can safely be used as the merchant identity source for dynamic per-order QR and UPI Intent generation.';
    }

    return {
        valid: validVpa,
        rawUri,
        scheme: schemeLower,
        upiId,
        validVpa,
        businessName,
        merchantCode,
        currency,
        fixedAmount: rawAmount || null,
        hasFixedAmount,
        isStaticQr,
        isSafeIdentitySource,
        aid,
        tr,
        tn,
        rawParams,
        warnings,
        explanation,
    };
}

export function decodeUpiQrFromImageBuffer(
    buffer: Buffer,
    mime: 'image/jpeg' | 'image/png' | 'image/webp'
): { decodedText: string | null; analysis: ParsedUpiQrAnalysis | null; message: string } {
    if (mime === 'image/webp') {
        return {
            decodedText: null,
            analysis: null,
            message: 'WEBP saved. Server-side QR decoding supports PNG and JPEG directly; browser extraction handles WEBP.',
        };
    }

    let rgbaData: Uint8ClampedArray;
    let width: number;
    let height: number;

    try {
        if (mime === 'image/png') {
            const png = PNG.sync.read(buffer);
            rgbaData = new Uint8ClampedArray(png.data);
            width = png.width;
            height = png.height;
        } else {
            const raw = decodeJpeg(buffer, { useTArray: true });
            rgbaData = new Uint8ClampedArray(raw.data);
            width = raw.width;
            height = raw.height;
        }
    } catch {
        return {
            decodedText: null,
            analysis: null,
            message: 'Unable to decode image pixels to inspect QR code.',
        };
    }

    const qrResult = jsQR(rgbaData, width, height, { inversionAttempts: 'attemptBoth' });
    if (!qrResult || !qrResult.data) {
        return {
            decodedText: null,
            analysis: null,
            message: 'No readable QR code was detected in the uploaded image.',
        };
    }

    const analysis = parseAndValidateUpiUri(qrResult.data);
    return {
        decodedText: qrResult.data,
        analysis,
        message: analysis.valid
            ? 'UPI QR decoded and validated successfully.'
            : 'QR code decoded, but it does not contain a valid UPI payment URI.',
    };
}

export async function getUpiSettings(): Promise<UpiSettings> {
    const dbSettings: Record<string, string> = {};
    try {
        const [rows] = await pool.query<RowDataPacket[]>(
            "SELECT setting_key, setting_value FROM store_settings WHERE setting_key IN ('upi_id', 'upi_business_name', 'upi_merchant_code', 'upi_qr_image_url', 'owner_alert_email', 'owner_webhook_url')"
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
        merchantCode: dbSettings.upi_merchant_code ?? UPI_CONFIG.merchantCode,
        qrImageUrl: dbSettings.upi_qr_image_url ?? UPI_CONFIG.qrImageUrl,
        ownerAlertEmail: dbSettings.owner_alert_email ?? NOTIFICATION_CONFIG.ownerAlertEmail,
        ownerWebhookUrl: dbSettings.owner_webhook_url ?? NOTIFICATION_CONFIG.ownerWebhookUrl,
    };
}

export async function updateUpiSettings(adminId: number, data: UpiSettings): Promise<UpiSettings> {
    const entries: Array<[string, string]> = [
        ['upi_id', data.upiId.trim()],
        ['upi_business_name', data.businessName.trim() || 'Hooks & Knots'],
        ['upi_merchant_code', (data.merchantCode ?? '').trim()],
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

function buildEncodedUpiQuery(params: {
    upiId: string;
    businessName: string;
    merchantCode?: string;
    paymentReference: string;
    note: string;
    formattedAmount: string;
}): string {
    const parts: string[] = [
        // Keep @ unencoded in validated VPA per NPCI/Google Pay spec (only safe VPA chars allowed by regex)
        `pa=${params.upiId}`,
        `pn=${encodeURIComponent(params.businessName)}`,
    ];
    if (params.merchantCode && isValidMerchantCode(params.merchantCode)) {
        parts.push(`mc=${encodeURIComponent(params.merchantCode.trim())}`);
    }
    parts.push(`tr=${encodeURIComponent(params.paymentReference)}`);
    parts.push(`tn=${encodeURIComponent(params.note)}`);
    parts.push(`am=${encodeURIComponent(params.formattedAmount)}`);
    parts.push('cu=INR');
    return parts.join('&');
}

export function buildUpiAppUris(queryString: string): UpiAppUris {
    return {
        generic: `upi://pay?${queryString}`,
        gpayIos: `gpay://upi/pay?${queryString}`,
        gpayAndroid: `tez://upi/pay?${queryString}`,
        phonepe: `phonepe://pay?${queryString}`,
        paytm: `paytmmp://pay?${queryString}`,
    };
}

export async function buildUpiPaymentPayload(params: {
    amount: number;
    orderNumber?: string;
    paymentReference?: string | null;
}): Promise<UpiPaymentPayload> {
    const settings = await getUpiSettings();
    const numericAmount = Number(params.amount);
    const formattedAmount = Number.isFinite(numericAmount) ? numericAmount.toFixed(2) : '0.00';
    const hasValidUpiId = isValidUpiId(settings.upiId);
    const hasPayableAmount = Number(formattedAmount) > 0;
    const merchantCode = settings.merchantCode && isValidMerchantCode(settings.merchantCode)
        ? settings.merchantCode.trim()
        : null;

    let upiUri: string | null = null;
    let appUris: UpiAppUris | null = null;
    let qrDataUrl: string | null = null;
    let paymentReference: string | null = null;

    if (hasValidUpiId && hasPayableAmount) {
        const orderLabel = params.orderNumber?.trim() || 'HKORDER';
        paymentReference = params.paymentReference?.trim() || buildPaymentReference(orderLabel);
        const note = params.orderNumber ? `Order ${params.orderNumber}` : 'Hooks and Knots Order';

        const queryString = buildEncodedUpiQuery({
            upiId: settings.upiId.trim(),
            businessName: settings.businessName,
            merchantCode: merchantCode || undefined,
            paymentReference,
            note,
            formattedAmount,
        });

        appUris = buildUpiAppUris(queryString);
        upiUri = appUris.generic;
        qrDataUrl = await QRCode.toDataURL(upiUri, {
            width: 360,
            margin: 2,
            errorCorrectionLevel: 'M',
            color: {
                dark: '#1F2937',
                light: '#FFFFFF',
            },
        });
    }

    return {
        configured: hasValidUpiId && hasPayableAmount,
        upiId: settings.upiId,
        businessName: settings.businessName,
        merchantCode,
        // Never expose a static QR image as a checkout fallback across variable order totals
        qrImageUrl: null,
        qrDataUrl,
        upiUri,
        appUris,
        paymentReference,
        amount: Number(formattedAmount),
        currency: 'INR',
        orderNumber: params.orderNumber,
    };
}
