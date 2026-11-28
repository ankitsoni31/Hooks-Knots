import nodemailer from 'nodemailer';
import {
    generateOtpEmailHtml,
    generateOrderSubmittedEmailHtml,
    generatePaymentVerifiedEmailHtml,
    generatePaymentRejectedEmailHtml,
} from '../utils/emailTemplates.js';
import { CHECKOUT_CONFIG, EMAIL_MOCK_MODE } from '../config/config.js';

let transporter: nodemailer.Transporter | null = null;

export interface EmailSendResult {
    delivered: boolean;
    mode: 'smtp' | 'mock';
    error?: string;
}

// Initialize the SMTP transporter
export const initEmailService = () => {
    if (EMAIL_MOCK_MODE || !process.env.EMAIL_USER) {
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

async function sendHtmlEmail(params: {
    to: string;
    subject: string;
    html: string;
    mockSummary: string;
}): Promise<EmailSendResult> {
    if (EMAIL_MOCK_MODE || !process.env.EMAIL_USER) {
        console.log(`\n========================================`);
        console.log(`[MOCK EMAIL] To: ${params.to}`);
        console.log(`Subject: ${params.subject}`);
        console.log(params.mockSummary);
        console.log(`========================================\n`);
        return { delivered: true, mode: 'mock' };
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
