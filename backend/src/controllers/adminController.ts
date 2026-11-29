import { Request, Response } from 'express';
import { successResponse, errorResponse } from '../utils/response.js';
import { pool } from '../config/db.js';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { getDashboardStats } from '../services/orderService.js';
import * as upiService from '../services/upiService.js';
import {
    UPI_UPLOADS_DIR,
    detectValidatedImageFormat,
    savePublicUploadFile,
} from '../middleware/upload.middleware.js';

const upiSettingsSchema = z.object({
    upi_id: z
        .string()
        .trim()
        .max(255)
        .refine((val) => val === '' || upiService.isValidUpiId(val), {
            message: 'Enter a valid UPI ID (e.g., businessname@okaxis) or leave blank',
        }),
    upi_business_name: z.string().trim().min(1, 'Business name is required').max(100),
    upi_merchant_code: z
        .string()
        .trim()
        .max(12)
        .optional()
        .default('')
        .refine((val) => val === '' || upiService.isValidMerchantCode(val), {
            message: 'Merchant code (MCC) must be 4-12 alphanumeric characters (e.g., 5999) or left blank',
        }),
    upi_qr_image_url: z
        .string()
        .trim()
        .max(1024)
        .refine(
            (val) =>
                val === '' ||
                val.startsWith('https://') ||
                val.startsWith('http://') ||
                val.startsWith('/'),
            { message: 'QR image URL must start with https://, http://, or /' }
        ),
    owner_alert_email: z
        .string()
        .trim()
        .max(255)
        .optional()
        .default('')
        .refine((val) => val === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
            message: 'Enter a valid owner alert email or leave blank',
        }),
    owner_webhook_url: z
        .string()
        .trim()
        .max(1024)
        .optional()
        .default('')
        .refine((val) => val === '' || val.startsWith('https://') || val.startsWith('http://'), {
            message: 'Webhook URL must start with https:// or http:// (or leave blank)',
        }),
});

export async function dashboard(_req: Request, res: Response) {
    try {
        const stats = await getDashboardStats();
        return successResponse(res, stats, 'Dashboard data');
    } catch {
        return successResponse(
            res,
            {
                total_products: 0,
                active_products: 0,
                total_customers: 0,
                total_orders: 0,
                pending_orders: 0,
                pending_verifications: 0,
                successful_payments: 0,
                total_revenue: 0,
            },
            'Dashboard'
        );
    }
}

const updateProfileSchema = z.object({
    first_name: z.string().trim().min(1, 'First name is required').max(100),
    last_name: z.string().trim().min(1, 'Last name is required').max(100),
    email: z.string().trim().email('Please enter a valid email address').max(255).optional(),
    theme: z.enum(['light', 'dark', 'system']).optional().default('system'),
    notifications_enabled: z.boolean().optional(),
});

export async function updateProfile(req: Request, res: Response) {
    try {
        const adminId = (req as any).admin.id;
        const parsed = updateProfileSchema.parse(req.body);
        const normalizedEmail = parsed.email ? parsed.email.toLowerCase() : undefined;

        if (normalizedEmail) {
            const [existing] = await pool.execute(
                'SELECT id FROM admins WHERE email = ? AND id != ? LIMIT 1',
                [normalizedEmail, adminId]
            );
            if ((existing as any[]).length > 0) {
                return errorResponse(res, 'Another admin account already uses this email address', 409);
            }

            await pool.execute(
                'UPDATE admins SET first_name = ?, last_name = ?, email = ?, theme = ?, notifications_enabled = ? WHERE id = ?',
                [
                    parsed.first_name,
                    parsed.last_name,
                    normalizedEmail,
                    parsed.theme,
                    parsed.notifications_enabled !== false,
                    adminId,
                ]
            );
        } else {
            await pool.execute(
                'UPDATE admins SET first_name = ?, last_name = ?, theme = ?, notifications_enabled = ? WHERE id = ?',
                [
                    parsed.first_name,
                    parsed.last_name,
                    parsed.theme,
                    parsed.notifications_enabled !== false,
                    adminId,
                ]
            );
        }

        return successResponse(res, { email: normalizedEmail }, 'Profile updated successfully');
    } catch (err: any) {
        if (err?.name === 'ZodError') {
            return errorResponse(res, err.errors[0].message, 400);
        }
        console.error('Update profile error:', err);
        return errorResponse(res, 'Failed to update profile', 500);
    }
}

export async function changePassword(req: Request, res: Response) {
    try {
        const adminId = (req as any).admin.id;
        const { current_password, new_password } = req.body;

        if (!current_password || !new_password) {
            return errorResponse(res, 'Current and new password are required');
        }

        const [rows] = await pool.execute('SELECT password_hash FROM admins WHERE id = ? LIMIT 1', [adminId]);
        const admins = rows as any[];

        if (admins.length === 0) {
            return errorResponse(res, 'Admin not found', 404);
        }

        const validPassword = await bcrypt.compare(current_password, admins[0].password_hash);
        if (!validPassword) {
            return errorResponse(res, 'Incorrect current password', 401);
        }

        const hashed = await bcrypt.hash(new_password, 10);
        await pool.execute('UPDATE admins SET password_hash = ? WHERE id = ?', [hashed, adminId]);

        return successResponse(res, null, 'Password changed successfully');
    } catch (err) {
        console.error('Change password error:', err);
        return errorResponse(res, 'Failed to change password', 500);
    }
}

export async function getAdminUpiSettings(_req: Request, res: Response) {
    try {
        const settings = await upiService.getUpiSettings();
        return successResponse(res, {
            upi_id: settings.upiId,
            upi_business_name: settings.businessName,
            upi_merchant_code: settings.merchantCode || '',
            upi_qr_image_url: settings.qrImageUrl,
            owner_alert_email: settings.ownerAlertEmail || '',
            owner_webhook_url: settings.ownerWebhookUrl || '',
            configured: upiService.isValidUpiId(settings.upiId),
            has_original_qr_image: Boolean(settings.qrImageUrl),
        });
    } catch {
        return errorResponse(res, 'Failed to fetch UPI settings', 500);
    }
}

export async function updateAdminUpiSettings(req: Request, res: Response) {
    try {
        const adminId = (req as any).admin.id as number;
        const parsed = upiSettingsSchema.parse({
            upi_id: req.body.upi_id ?? '',
            upi_business_name: req.body.upi_business_name ?? 'Hooks & Knots',
            upi_merchant_code: req.body.upi_merchant_code ?? '',
            upi_qr_image_url: req.body.upi_qr_image_url ?? '',
            owner_alert_email: req.body.owner_alert_email ?? '',
            owner_webhook_url: req.body.owner_webhook_url ?? '',
        });

        const updated = await upiService.updateUpiSettings(adminId, {
            upiId: parsed.upi_id,
            businessName: parsed.upi_business_name,
            merchantCode: parsed.upi_merchant_code,
            qrImageUrl: parsed.upi_qr_image_url,
            ownerAlertEmail: parsed.owner_alert_email,
            ownerWebhookUrl: parsed.owner_webhook_url,
        });

        return successResponse(
            res,
            {
                upi_id: updated.upiId,
                upi_business_name: updated.businessName,
                upi_merchant_code: updated.merchantCode || '',
                upi_qr_image_url: updated.qrImageUrl,
                owner_alert_email: updated.ownerAlertEmail || '',
                owner_webhook_url: updated.ownerWebhookUrl || '',
                configured: upiService.isValidUpiId(updated.upiId),
                has_original_qr_image: Boolean(updated.qrImageUrl),
            },
            'UPI payment settings updated successfully'
        );
    } catch (error: any) {
        if (error.name === 'ZodError') {
            return errorResponse(res, error.errors[0].message, 400);
        }
        console.error('Update UPI settings error:', error);
        return errorResponse(res, 'Failed to update UPI payment settings', 500);
    }
}

export async function uploadAndInspectMerchantQr(req: Request, res: Response) {
    try {
        const file = req.file;
        if (!file || !file.buffer) {
            return errorResponse(res, 'Please select a QR image file (PNG, JPEG, or WEBP)', 400);
        }

        const validated = detectValidatedImageFormat(file.buffer, file.mimetype);
        if (!validated) {
            return errorResponse(res, 'Invalid image file. Only genuine JPEG, JPG, PNG, or WEBP images are accepted.', 400);
        }

        const qrImageUrl = await savePublicUploadFile(
            UPI_UPLOADS_DIR,
            '/uploads/upi/',
            'merchant_qr',
            file.buffer,
            validated.ext
        );

        const serverDecode = upiService.decodeUpiQrFromImageBuffer(file.buffer, validated.mime);
        const clientDecodedUri = typeof req.body.client_decoded_uri === 'string' ? req.body.client_decoded_uri.trim() : '';

        let decodedUri = serverDecode.decodedText;
        let analysis = serverDecode.analysis;
        let message = serverDecode.message;

        if (!decodedUri && clientDecodedUri) {
            decodedUri = clientDecodedUri;
            analysis = upiService.parseAndValidateUpiUri(clientDecodedUri);
            message = analysis.valid
                ? 'UPI QR extracted and validated successfully.'
                : 'Extracted QR payload is not a valid UPI payment URI.';
        }

        return successResponse(
            res,
            {
                qr_image_url: qrImageUrl,
                decoded_uri: decodedUri,
                analysis,
            },
            message
        );
    } catch (error) {
        console.error('Upload & inspect merchant QR error:', error);
        return errorResponse(res, 'Failed to inspect uploaded merchant QR image', 500);
    }
}

export async function inspectMerchantUpiUri(req: Request, res: Response) {
    try {
        const rawUri = typeof req.body.uri === 'string' ? req.body.uri.trim() : '';
        if (!rawUri) {
            return errorResponse(res, 'UPI URI is required', 400);
        }
        const analysis = upiService.parseAndValidateUpiUri(rawUri);
        return successResponse(res, { analysis }, analysis.valid ? 'UPI URI parsed successfully' : 'Invalid UPI URI');
    } catch {
        return errorResponse(res, 'Failed to parse UPI URI', 500);
    }
}
