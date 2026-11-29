import api from './api';

export type PaymentStatus =
    | 'PENDING'
    | 'VERIFICATION_PENDING'
    | 'VERIFIED'
    | 'REJECTED'
    | 'CREATED'
    | 'SUCCESS'
    | 'FAILED'
    | 'REFUNDED';

export interface PaymentAuditLog {
    id: number;
    action: string;
    previous_status: string | null;
    new_status: string;
    actor_type: string;
    actor_id: number | null;
    notes: string | null;
    created_at: string;
}

export interface Payment {
    id: number;
    order_id: number;
    customer_id: number;
    order_number: string;
    first_name: string;
    last_name: string;
    email: string;
    phone: string | null;
    payment_method: string;
    initiation_method?: 'UPI_QR' | 'UPI_INTENT' | string | null;
    initiation_app?: string | null;
    initiated_at?: string | null;
    is_legacy_gateway: boolean;
    legacy_reference: string | null;
    amount: number;
    currency: string;
    payment_status: PaymentStatus;
    order_status: string | null;
    upi_transaction_id: string | null;
    upi_reference?: string | null;
    has_proof: boolean;
    screenshot_mime: string | null;
    screenshot_size: number | null;
    submitted_at: string | null;
    verified_at: string | null;
    verified_by_admin_id: number | null;
    verified_by_name: string | null;
    rejected_at: string | null;
    rejected_by_admin_id: number | null;
    rejected_by_name: string | null;
    rejection_reason: string | null;
    email_notification_status: string | null;
    paid_at: string | null;
    created_at: string;
    updated_at: string;
    shipping_name?: string | null;
    shipping_phone?: string | null;
    shipping_address?: string | null;
    shipping_city?: string | null;
    shipping_state?: string | null;
    shipping_pincode?: string | null;
    shipping_country?: string | null;
}

export interface PaymentDetail extends Payment {
    order_subtotal: number;
    order_discount: number;
    order_shipping: number;
    order_total: number;
    items: Array<{
        id: number;
        product_id: number;
        product_name: string;
        product_sku: string | null;
        unit_price: number;
        quantity: number;
        total_price: number;
    }>;
    audit_logs: PaymentAuditLog[];
}

export interface PaymentListResponse {
    items: Payment[];
    status_counts: Record<string, number>;
    pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface UpiSettings {
    upi_id: string;
    upi_business_name: string;
    upi_merchant_code?: string;
    upi_qr_image_url: string;
    owner_alert_email?: string;
    owner_webhook_url?: string;
    configured?: boolean;
    has_original_qr_image?: boolean;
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

export async function uploadAndInspectMerchantQr(file: File, clientDecodedUri?: string) {
    const fd = new FormData();
    fd.append('qr_image', file);
    if (clientDecodedUri) {
        fd.append('client_decoded_uri', clientDecodedUri);
    }
    const res = await api.post('/admin/settings/upi/qr-image', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
    });
    return {
        message: res.data.message as string,
        ...(res.data.data as {
            qr_image_url: string;
            decoded_uri: string | null;
            analysis: ParsedUpiQrAnalysis | null;
        }),
    };
}

export async function inspectMerchantUpiUri(uri: string) {
    const res = await api.post('/admin/settings/upi/parse-uri', { uri });
    return res.data.data.analysis as ParsedUpiQrAnalysis;
}

export async function fetchPayments(params: Record<string, unknown>) {
    const res = await api.get('/admin/payments', { params });
    return res.data.data as PaymentListResponse;
}

export async function fetchPayment(id: number) {
    const res = await api.get(`/admin/payments/${id}`);
    return res.data.data as PaymentDetail;
}

export async function fetchPaymentProofBlobUrl(id: number): Promise<string> {
    const res = await api.get(`/admin/payments/${id}/proof`, { responseType: 'blob' });
    return URL.createObjectURL(res.data);
}

export async function verifyPayment(id: number) {
    const res = await api.post(`/admin/payments/${id}/verify`);
    return res.data.data as {
        alreadyVerified: boolean;
        orderNumber: string;
        emailDelivery: { delivered: boolean; mode: string; error?: string } | null;
    };
}

export async function rejectPayment(id: number, rejection_reason: string) {
    const res = await api.post(`/admin/payments/${id}/reject`, { rejection_reason });
    return res.data.data as {
        orderNumber: string;
        emailDelivery: { delivered: boolean; mode: string; error?: string };
    };
}

export async function fetchUpiSettings() {
    const res = await api.get('/admin/settings/upi');
    return res.data.data as UpiSettings;
}

export async function updateUpiSettings(payload: Omit<UpiSettings, 'configured'>) {
    const res = await api.put('/admin/settings/upi', payload);
    return res.data.data as UpiSettings;
}
