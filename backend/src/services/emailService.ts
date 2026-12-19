import nodemailer from 'nodemailer';
import {
    generateOtpEmailHtml,
    generateOrderSubmittedEmailHtml,
    generatePaymentVerifiedEmailHtml,
    generatePaymentRejectedEmailHtml,
    generateOwnerPaymentSubmittedEmailHtml,
    generateBackInStockEmailHtml,
    generateBulkInquiryOwnerEmailHtml,
} from '../utils/emailTemplates.js';
import { CHECKOUT_CONFIG, EMAIL_CONFIG, EMAIL_MOCK_MODE, NOTIFICATION_CONFIG } from '../config/config.js';

let transporter: nodemailer.Transporter | null = null;

export interface EmailSendResult {
    delivered: boolean;
    mode: 'smtp' | 'brevo' | 'mock';
    error?: string;
}

/**
 * Resolves sender name and email for Brevo HTTPS API or SMTP headers.
 */
function resolveEmailSender(): { name: string; email: string } {
    const rawFrom = EMAIL_CONFIG.emailFrom || process.env.EMAIL_FROM || '';
    const angleMatch = rawFrom.match(/^(.*?)\s*<([^>]+)>$/);
    const parsedName = angleMatch ? angleMatch[1].replace(/^["']|["']$/g, '').trim() : '';
    const parsedEmail = angleMatch ? angleMatch[2].trim() : rawFrom.includes('@') ? rawFrom.trim() : '';

    return {
        name: EMAIL_CONFIG.brevoSenderName || parsedName || 'Hooks & Knots',
        email: EMAIL_CONFIG.brevoSenderEmail || parsedEmail || process.env.EMAIL_USER || '',
    };
}

// Initialize the email service (Brevo HTTP API on port 443, or SMTP fallback)
export const initEmailService = () => {
    if (EMAIL_MOCK_MODE) {
        console.warn('Email Service is running in MOCK mode. Emails will be logged to console.');
        transporter = null;
        return;
    }

    if (EMAIL_CONFIG.brevoApiKey) {
        const sender = resolveEmailSender();
        if (sender.email) {
            console.log(`Email Service active via Brevo HTTPS API (sender: ${sender.email}).`);
        } else {
            console.warn('BREVO_API_KEY is set, but BREVO_SENDER_EMAIL / EMAIL_FROM is missing.');
        }
        transporter = null;
        return;
    }

    if (!process.env.EMAIL_USER) {
        console.warn('Email Service is running in MOCK mode. Emails will be logged to console.');
        transporter = null;
        return;
    }

    try {
        transporter = nodemailer.createTransport({
            host: process.env.EMAIL_HOST,
            port: Number(process.env.EMAIL_PORT) || 587,
            secure: process.env.EMAIL_PORT === '465',
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASSWORD,
            },
        });

        transporter.verify((error) => {
            if (error) {
                console.error('SMTP Connection Error:', error.message);
                transporter = null;
            } else {
                console.log('SMTP Connection verified successfully. Email Service is active.');
            }
        });
    } catch (error) {
        console.error('Failed to initialize SMTP Transporter:', error);
        transporter = null;
    }
};

async function sendViaBrevoApi(params: {
    to: string;
    subject: string;
    html: string;
}): Promise<EmailSendResult> {
    const sender = resolveEmailSender();
    if (!sender.email) {
        return {
            delivered: false,
            mode: 'brevo',
            error: 'BREVO_SENDER_EMAIL is not configured',
        };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
        const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            headers: {
                accept: 'application/json',
                'api-key': EMAIL_CONFIG.brevoApiKey,
                'content-type': 'application/json',
            },
            signal: controller.signal,
            body: JSON.stringify({
                sender: { name: sender.name, email: sender.email },
                to: [{ email: params.to.trim() }],
                subject: params.subject,
                htmlContent: params.html,
            }),
        });

        if (!resp.ok) {
            const errText = await resp.text().catch(() => '');
            console.error(`Brevo API Error (${resp.status}):`, errText);
            return {
                delivered: false,
                mode: 'brevo',
                error: `Brevo API error (${resp.status})`,
            };
        }

        const data = (await resp.json().catch(() => null)) as { messageId?: string } | null;
        console.log(`Email sent via Brevo to ${params.to}${data?.messageId ? `: ${data.messageId}` : ''}`);
        return { delivered: true, mode: 'brevo' };
    } catch (error: any) {
        console.error('Brevo Send Error:', error?.message || error);
        return {
            delivered: false,
            mode: 'brevo',
            error: error?.message || 'Failed to deliver email through Brevo API',
        };
    } finally {
        clearTimeout(timer);
    }
}

async function sendHtmlEmail(params: {
    to: string;
    subject: string;
    html: string;
    mockSummary: string;
}): Promise<EmailSendResult> {
    if (EMAIL_MOCK_MODE || (!EMAIL_CONFIG.brevoApiKey && !process.env.EMAIL_USER)) {
        console.log(`\n========================================`);
        console.log(`[MOCK EMAIL] To: ${params.to}`);
        console.log(`Subject: ${params.subject}`);
        console.log(params.mockSummary);
        console.log(`========================================\n`);
        return { delivered: true, mode: 'mock' };
    }

    if (EMAIL_CONFIG.brevoApiKey) {
        return sendViaBrevoApi(params);
    }

    if (!transporter) {
        return {
            delivered: false,
            mode: 'smtp',
            error: 'SMTP transporter unavailable',
        };
    }

    try {
        const info = await transporter.sendMail({
            from: process.env.EMAIL_FROM || '"Hooks & Knots" <noreply@hooks-knots.com>',
            to: params.to,
            subject: params.subject,
            html: params.html,
        });

        const rejectedCount = Array.isArray(info.rejected) ? info.rejected.length : 0;
        if (rejectedCount > 0) {
            return {
                delivered: false,
                mode: 'smtp',
                error: `Recipient rejected by SMTP provider: ${info.rejected.join(', ')}`,
            };
        }

        console.log(`Email sent to ${params.to}: ${info.messageId}`);
        return { delivered: true, mode: 'smtp' };
    } catch (error: any) {
        console.error('SMTP Send Error:', error?.message || error);
        return {
            delivered: false,
            mode: 'smtp',
            error: error?.message || 'Failed to deliver email through SMTP',
        };
    }
}

export const sendOTPEmail = async (to: string, otp: string, name: string): Promise<boolean> => {
    const result = await sendHtmlEmail({
        to,
        subject: 'Verify your Hooks & Knots account',
        html: generateOtpEmailHtml(name, otp),
        mockSummary: `Hello ${name}, Your OTP is ${otp}`,
    });

    if (!result.delivered) {
        throw new Error(result.error || 'Failed to deliver email through SMTP');
    }
    return true;
};

export const sendOrderSubmittedEmail = async (order: any, payment?: any): Promise<EmailSendResult> => {
    const subject = `Your Hooks & Knots Order Has Been Received — ${order.order_number}`;
    return sendHtmlEmail({
        to: order.email,
        subject,
        html: generateOrderSubmittedEmailHtml(order, payment),
        mockSummary: `Order ${order.order_number} submitted for Rs.${order.total} (UPI awaiting verification).`,
    });
};

export const sendPaymentVerifiedEmail = async (order: any, payment?: any): Promise<EmailSendResult> => {
    const subject = `Payment Confirmed — Hooks & Knots Order ${order.order_number}`;
    return sendHtmlEmail({
        to: order.email,
        subject,
        html: generatePaymentVerifiedEmailHtml(order, payment),
        mockSummary: `Payment verified for order ${order.order_number} (Rs.${payment?.amount ?? order.total}). Order CONFIRMED.`,
    });
};

export const sendPaymentRejectedEmail = async (
    order: any,
    rejectionReason: string
): Promise<EmailSendResult> => {
    const subject = `Payment Verification Update — Hooks & Knots Order ${order.order_number}`;
    return sendHtmlEmail({
        to: order.email,
        subject,
        html: generatePaymentRejectedEmailHtml(order, rejectionReason, {
            email: CHECKOUT_CONFIG.supportEmail,
            phone: CHECKOUT_CONFIG.supportPhone,
        }),
        mockSummary: `Payment rejected for order ${order.order_number}. Reason: ${rejectionReason}`,
    });
};

export interface OwnerAlertResult {
    emailDelivered: boolean;
    webhookDelivered: boolean;
}

export const sendOwnerPaymentProofAlert = async (
    order: any,
    payment: any,
    targets: { email?: string; webhookUrl?: string }
): Promise<OwnerAlertResult> => {
    let emailDelivered = false;
    let webhookDelivered = false;

    const targetEmail = (targets.email || '').trim();
    const targetWebhook = (targets.webhookUrl || '').trim();
    const amountFormatted = Number(payment?.amount ?? order.total ?? 0).toFixed(2);
    const customerName = `${order.first_name || ''} ${order.last_name || ''}`.trim() || order.shipping_name || 'Customer';

    if (targetEmail) {
        try {
            const res = await sendHtmlEmail({
                to: targetEmail,
                subject: `[Action Required] New UPI Payment Proof — ${order.order_number} (₹${amountFormatted})`,
                html: generateOwnerPaymentSubmittedEmailHtml(order, payment, NOTIFICATION_CONFIG.adminDashboardUrl),
                mockSummary: `Owner alert for ${order.order_number}: ₹${amountFormatted} from ${customerName} (UTR: ${payment?.upi_transaction_id || 'N/A'})`,
            });
            emailDelivered = res.delivered;
        } catch (err) {
            console.error('[OwnerAlert] Email alert error:', err);
        }
    }

    if (targetWebhook && /^https?:\/\//i.test(targetWebhook)) {
        const messageText =
            `🧶 New UPI Payment Proof Submitted!\n` +
            `Order: ${order.order_number} | Amount: ₹${amountFormatted}\n` +
            `Customer: ${customerName} (${order.email || 'N/A'})\n` +
            `UPI Ref/UTR: ${payment?.upi_transaction_id || 'Not provided'}\n` +
            `Review: ${NOTIFICATION_CONFIG.adminDashboardUrl.replace(/\/+$/, '')}/payments`;

        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 5000);
            try {
                const resp = await fetch(targetWebhook, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    signal: controller.signal,
                    body: JSON.stringify({
                        content: messageText,
                        text: messageText,
                        event: 'upi_payment_proof_submitted',
                        order_number: order.order_number,
                        amount: Number(amountFormatted),
                        customer_name: customerName,
                        customer_email: order.email || null,
                        upi_transaction_id: payment?.upi_transaction_id || null,
                    }),
                });
                webhookDelivered = resp.ok;
                if (!resp.ok) {
                    console.warn(`[OwnerAlert] Webhook returned HTTP ${resp.status}`);
                }
            } finally {
                clearTimeout(timer);
            }
        } catch (err: any) {
            console.warn('[OwnerAlert] Webhook failed (non-blocking):', err?.message || err);
        }
    }

    return { emailDelivered, webhookDelivered };
};

export const sendBackInStockEmail = async (
    email: string,
    customerName: string | null,
    product: { name: string; slug: string; price: number | string; discount_price?: number | string | null }
): Promise<EmailSendResult> => {
    const storeUrl = (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',')[0].trim();
    return sendHtmlEmail({
        to: email,
        subject: `Back in Stock: ${product.name} — Hooks & Knots`,
        html: generateBackInStockEmailHtml(product, customerName, storeUrl),
        mockSummary: `Back in stock alert sent to ${email} for ${product.name}.`,
    });
};

export const sendBulkInquiryOwnerAlert = async (
    inquiry: any,
    targets: { email?: string; webhookUrl?: string }
): Promise<OwnerAlertResult> => {
    let emailDelivered = false;
    let webhookDelivered = false;
    const targetEmail = (targets.email || '').trim();
    const targetWebhook = (targets.webhookUrl || '').trim();

    if (targetEmail) {
        try {
            const res = await sendHtmlEmail({
                to: targetEmail,
                subject: `[Custom/Bulk Inquiry] ${inquiry.name} (${inquiry.estimated_quantity} pcs) — Hooks & Knots`,
                html: generateBulkInquiryOwnerEmailHtml(inquiry, NOTIFICATION_CONFIG.adminDashboardUrl),
                mockSummary: `Bulk inquiry from ${inquiry.name} (${inquiry.phone}) for qty ${inquiry.estimated_quantity}.`,
            });
            emailDelivered = res.delivered;
        } catch (err) {
            console.warn('[BulkInquiryAlert] Email alert error:', err);
        }
    }

    if (targetWebhook && /^https?:\/\//i.test(targetWebhook)) {
        const messageText =
            `🧵 New Bulk/Custom Crochet Inquiry!\n` +
            `From: ${inquiry.name} (${inquiry.phone}, ${inquiry.email})\n` +
            `Qty: ${inquiry.estimated_quantity} | Occasion: ${inquiry.occasion || 'Custom'}`;
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 5000);
            try {
                const resp = await fetch(targetWebhook, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    signal: controller.signal,
                    body: JSON.stringify({ content: messageText, text: messageText, event: 'bulk_inquiry_created' }),
                });
                webhookDelivered = resp.ok;
            } finally {
                clearTimeout(timer);
            }
        } catch {}
    }

    return { emailDelivered, webhookDelivered };
};
