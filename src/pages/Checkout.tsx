import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useCart } from '../hooks/useCart';
import { useAuth } from '../hooks/useAuth';
import api from '../services/api';
import { resolveImageUrl, navigateBack } from '../lib/utils';
import Seo from '@/components/seo/Seo';
import {
    ShoppingBag,
    Loader2,
    ArrowLeft,
    Minus,
    Plus,
    Trash2,
    QrCode,
    Upload,
    Check,
    Copy,
    ShieldCheck,
    Smartphone,
    AlertCircle,
    FileImage,
    X,
    Download,
} from 'lucide-react';
import { motion } from 'framer-motion';

interface UpiPayload {
    configured: boolean;
    upiId: string;
    businessName: string;
    qrImageUrl: string | null;
    qrDataUrl: string | null;
    upiUri: string | null;
    amount: number;
    currency: string;
    orderNumber?: string;
}

interface CreatedOrderState {
    orderId: number;
    orderNumber: string;
    subtotal: number;
    discount: number;
    shipping: number;
    total: number;
    orderAccessToken?: string;
    upi: UpiPayload;
    rejectionReason?: string | null;
    items?: Array<{
        product_id: number;
        product_name: string;
        unit_price: number;
        quantity: number;
        total_price: number;
    }>;
    customerSummary?: {
        name: string;
        email: string;
        phone: string;
        address: string;
    };
}

const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

function createIdempotencyKey(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return `chk_${crypto.randomUUID()}`;
    }
    return `chk_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

export default function Checkout() {
    const { items, clearCart, updateQuantity, removeItem } = useCart();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const resubmitOrderId = searchParams.get('resubmit');
    const guestOrderToken = searchParams.get('token');
    const { user, isAuthenticated, isLoading } = useAuth();

    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

    // Coupon state
    const [couponCode, setCouponCode] = useState('');
    const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount_amount: number } | null>(null);
    const [couponLoading, setCouponLoading] = useState(false);
    const [couponMessage, setCouponMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    const [prevSubtotal, setPrevSubtotal] = useState(subtotal);
    const [idempotencyKey, setIdempotencyKey] = useState<string>(() => createIdempotencyKey());

    useEffect(() => {
        if (subtotal !== prevSubtotal) {
            setPrevSubtotal(subtotal);
            setIdempotencyKey(createIdempotencyKey());
            if (appliedCoupon) {
                setAppliedCoupon(null);
                setCouponCode('');
                setCouponMessage({ type: 'error', text: 'Cart updated. Please re-apply your coupon.' });
            }
        }
    }, [subtotal, prevSubtotal, appliedCoupon]);

    const discount = appliedCoupon ? appliedCoupon.discount_amount : 0;
    const estimatedTotal = Math.max(0, subtotal - discount);

    // Checkout steps: 1 = Customer & Delivery Details, 2 = UPI QR Payment & Screenshot, 3 = Final Review
    const [step, setStep] = useState<1 | 2 | 3>(1);
    const [loadingOrder, setLoadingOrder] = useState(false);
    const [submittingProof, setSubmittingProof] = useState(false);
    const [loadingResubmit, setLoadingResubmit] = useState(Boolean(resubmitOrderId));
    const [error, setError] = useState('');

    // Form fields (Step A + Step B)
    const [formData, setFormData] = useState({
        first_name: '',
        last_name: '',
        email: '',
        phone: '',
        recipient_name: '',
        delivery_phone: '',
        address_line: '',
        city: '',
        state: '',
        pincode: '',
        country: 'India',
    });

    const [recipientCustomized, setRecipientCustomized] = useState(false);
    const [deliveryPhoneCustomized, setDeliveryPhoneCustomized] = useState(false);

    useEffect(() => {
        if (!isLoading && !isAuthenticated && !(resubmitOrderId && guestOrderToken)) {
            const redirectTarget = resubmitOrderId ? `/checkout?resubmit=${encodeURIComponent(resubmitOrderId)}` : '/checkout';
            navigate(`/login?redirect=${encodeURIComponent(redirectTarget)}`, { replace: true });
        }
    }, [isLoading, isAuthenticated, navigate, resubmitOrderId, guestOrderToken]);

    useEffect(() => {
        if (user) {
            setFormData((prev) => ({
                ...prev,
                first_name: prev.first_name || user.first_name || '',
                last_name: prev.last_name || user.last_name || '',
                email: prev.email || user.email || '',
                phone: prev.phone || user.phone || '',
                recipient_name: prev.recipient_name || `${user.first_name || ''} ${user.last_name || ''}`.trim(),
                delivery_phone: prev.delivery_phone || user.phone || '',
            }));
        }
    }, [user]);

    // Created order state (populated after Step 1 creates PENDING order, or loaded via ?resubmit=)
    const [createdOrder, setCreatedOrder] = useState<CreatedOrderState | null>(null);

    // Step D & E: UPI proof upload state
    const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
    const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);
    const [screenshotError, setScreenshotError] = useState('');
    const [upiTransactionId, setUpiTransactionId] = useState('');
    const [copiedField, setCopiedField] = useState<'upi' | 'amount' | null>(null);
    const [qrDownloaded, setQrDownloaded] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Load existing rejected/pending order when ?resubmit=<orderId> (supports logged-in OR guest ?token=)
    useEffect(() => {
        if (!resubmitOrderId || isLoading || (!isAuthenticated && !guestOrderToken)) return;
        let cancelled = false;

        async function loadResubmitOrder() {
            try {
                setLoadingResubmit(true);
                setError('');
                const res = await api.get(`/orders/${encodeURIComponent(resubmitOrderId!)}`, {
                    headers: guestOrderToken ? { 'x-order-access-token': guestOrderToken } : undefined,
                });
                const order = res.data.data;
                if (cancelled) return;

                if (order.status !== 'PENDING') {
                    setError('This order is already confirmed or closed and no longer accepts payment proofs.');
                    return;
                }
                if (order.payment?.payment_status === 'VERIFICATION_PENDING') {
                    setError('Payment proof for this order is already awaiting verification.');
                    return;
                }

                setCreatedOrder({
                    orderId: order.id,
                    orderNumber: order.order_number,
                    subtotal: Number(order.subtotal),
                    discount: Number(order.discount),
                    shipping: Number(order.shipping),
                    total: Number(order.total),
                    orderAccessToken: guestOrderToken || undefined,
                    upi: order.upi,
                    rejectionReason: order.payment?.rejection_reason || null,
                    items: order.items,
                    customerSummary: {
                        name: order.shipping_name || `${user?.first_name || ''} ${user?.last_name || ''}`.trim(),
                        email: user?.email || '',
                        phone: order.shipping_phone || user?.phone || '',
                        address: `${order.shipping_address}, ${order.shipping_city}, ${order.shipping_state} ${order.shipping_pincode}, ${order.shipping_country}`,
                    },
                });
                setStep(2);
            } catch (err: any) {
                if (!cancelled) {
                    setError(err.response?.data?.message || 'Unable to load order for payment submission.');
                }
            } finally {
                if (!cancelled) setLoadingResubmit(false);
            }
        }

        loadResubmitOrder();
        return () => {
            cancelled = true;
        };
    }, [resubmitOrderId, guestOrderToken, isLoading, isAuthenticated, user]);

    useEffect(() => {
        return () => {
            if (screenshotPreview) URL.revokeObjectURL(screenshotPreview);
        };
    }, [screenshotPreview]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData((prev) => {
            const next = { ...prev, [name]: value };
            if ((name === 'first_name' || name === 'last_name') && !recipientCustomized) {
                const full = `${name === 'first_name' ? value : prev.first_name} ${name === 'last_name' ? value : prev.last_name}`.trim();
                next.recipient_name = full;
            }
            if (name === 'phone' && !deliveryPhoneCustomized) {
                next.delivery_phone = value;
            }
            return next;
        });
        if (name === 'recipient_name') setRecipientCustomized(true);
        if (name === 'delivery_phone') setDeliveryPhoneCustomized(true);
    };

    const isDetailsValid = useMemo(() => {
        const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim());
        return (
            formData.first_name.trim().length > 0 &&
            formData.last_name.trim().length > 0 &&
            emailOk &&
            formData.phone.trim().length >= 7 &&
            formData.recipient_name.trim().length > 0 &&
            formData.delivery_phone.trim().length >= 7 &&
            formData.address_line.trim().length >= 5 &&
            formData.city.trim().length > 0 &&
            formData.state.trim().length > 0 &&
            formData.pincode.trim().length >= 4 &&
            formData.country.trim().length > 0
        );
    }, [formData]);

    const handleApplyCoupon = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!couponCode.trim()) return;
        setCouponLoading(true);
        setCouponMessage(null);
        try {
            const res = await api.post('/coupons/validate', { code: couponCode.trim(), subtotal });
            setAppliedCoupon(res.data.data);
            setIdempotencyKey(createIdempotencyKey());
            setCouponMessage({ type: 'success', text: 'Coupon applied successfully!' });
        } catch (err: any) {
            setAppliedCoupon(null);
            setCouponMessage({ type: 'error', text: err.response?.data?.message || 'Invalid coupon' });
        } finally {
            setCouponLoading(false);
        }
    };

    const removeCoupon = () => {
        setAppliedCoupon(null);
        setCouponCode('');
        setCouponMessage(null);
        setIdempotencyKey(createIdempotencyKey());
    };

    const handleProceedToPayment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (items.length === 0) return setError('Your cart is empty.');
        if (!isDetailsValid) {
            return setError('Please fill in all required customer and delivery fields accurately.');
        }

        setLoadingOrder(true);
        setError('');

        try {
            const payload = {
                idempotency_key: idempotencyKey,
                customer: {
                    first_name: formData.first_name.trim(),
                    last_name: formData.last_name.trim(),
                    email: formData.email.trim(),
                    phone: formData.phone.trim(),
                },
                address: {
                    full_name: formData.recipient_name.trim(),
                    phone: formData.delivery_phone.trim(),
                    address_line: formData.address_line.trim(),
                    city: formData.city.trim(),
                    state: formData.state.trim(),
                    pincode: formData.pincode.trim(),
                    country: formData.country.trim(),
                },
                items: items.map((item) => ({
                    product_id: item.product_id,
                    quantity: item.quantity,
                    ...(item.customizations ? { customizations: item.customizations } : {}),
                })),
                coupon_code: appliedCoupon ? appliedCoupon.code : undefined,
            };

            const res = await api.post('/orders', payload);
            const data = res.data.data;

            setCreatedOrder({
                orderId: data.orderId,
                orderNumber: data.orderNumber,
                subtotal: Number(data.subtotal),
                discount: Number(data.discount),
                shipping: Number(data.shipping),
                total: Number(data.total),
                orderAccessToken: data.orderAccessToken,
                upi: data.upi,
                customerSummary: {
                    name: `${formData.first_name.trim()} ${formData.last_name.trim()}`,
                    email: formData.email.trim(),
                    phone: formData.delivery_phone.trim(),
                    address: `${formData.address_line.trim()}, ${formData.city.trim()}, ${formData.state.trim()} ${formData.pincode.trim()}, ${formData.country.trim()}`,
                },
            });
            setStep(2);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (err: any) {
            setError(err.response?.data?.message || 'Unable to create order. Please review your details.');
        } finally {
            setLoadingOrder(false);
        }
    };

    const handleScreenshotChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        setScreenshotError('');
        if (!file) return;

        if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
            setScreenshotError('Invalid file format. Please upload a JPEG, JPG, PNG, or WEBP screenshot.');
            if (fileInputRef.current) fileInputRef.current.value = '';
            return;
        }
        if (file.size > MAX_SCREENSHOT_BYTES) {
            setScreenshotError('File is too large. Maximum allowed size is 5 MB.');
            if (fileInputRef.current) fileInputRef.current.value = '';
            return;
        }

        if (screenshotPreview) URL.revokeObjectURL(screenshotPreview);
        setScreenshotFile(file);
        setScreenshotPreview(URL.createObjectURL(file));
    };

    const clearScreenshot = () => {
        if (screenshotPreview) URL.revokeObjectURL(screenshotPreview);
        setScreenshotFile(null);
        setScreenshotPreview(null);
        setScreenshotError('');
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const copyToClipboard = async (value: string, field: 'upi' | 'amount') => {
        try {
            await navigator.clipboard.writeText(value);
            setCopiedField(field);
            setTimeout(() => setCopiedField(null), 1800);
        } catch {
            // Clipboard fallback ignored
        }
    };

    const handleDownloadQr = async (source: string, orderNumber: string) => {
        const filename = `Hooks-Knots-UPI-${orderNumber}.png`;
        try {
            let downloadUrl = source;
            let revokeObject = false;

            if (!source.startsWith('data:')) {
                const response = await fetch(source);
                if (response.ok) {
                    const blob = await response.blob();
                    downloadUrl = URL.createObjectURL(blob);
                    revokeObject = true;
                }
            }

            const link = document.createElement('a');
            link.href = downloadUrl;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            if (revokeObject) {
                setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
            }
            setQrDownloaded(true);
            setTimeout(() => setQrDownloaded(false), 2500);
        } catch {
            window.open(source, '_blank', 'noopener,noreferrer');
        }
    };

    const canProceedToReview = Boolean(
        createdOrder &&
            screenshotFile &&
            !screenshotError &&
            (!upiTransactionId.trim() || /^[a-zA-Z0-9._\-/]{4,120}$/.test(upiTransactionId.trim()))
    );

    const handleFinalSubmit = async () => {
        if (!createdOrder || !screenshotFile || submittingProof) return;
        setSubmittingProof(true);
        setError('');

        try {
            const fd = new FormData();
            fd.append('order_id', String(createdOrder.orderId));
            fd.append('screenshot', screenshotFile);
            if (upiTransactionId.trim()) {
                fd.append('upi_transaction_id', upiTransactionId.trim());
            }
            if (createdOrder.orderAccessToken) {
                fd.append('order_access_token', createdOrder.orderAccessToken);
            }

            const res = await api.post('/payments/upi/submit', fd, {
                headers: {
                    ...(createdOrder.orderAccessToken
                        ? { 'x-order-access-token': createdOrder.orderAccessToken }
                        : {}),
                },
            });

            const data = res.data.data;
            if (!resubmitOrderId) {
                clearCart();
            }

            navigate('/order-confirmation', {
                state: {
                    orderNumber: data.orderNumber,
                    total: createdOrder.total,
                    paymentStatus: data.paymentStatus,
                    orderStatus: data.orderStatus,
                    upiTransactionId: upiTransactionId.trim() || null,
                    emailDelivered: data.emailNotification?.delivered,
                },
            });
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to submit payment proof. Please try again.');
            setSubmittingProof(false);
        }
    };

    if (isLoading || loadingResubmit) {
        return (
            <div className="pt-32 pb-20 min-h-screen bg-[#F8F6F2] flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-[#E66B5B]" />
            </div>
        );
    }

    if (!resubmitOrderId && items.length === 0 && !createdOrder) {
        return (
            <div className="pt-32 pb-20 min-h-screen bg-[#F8F6F2] flex flex-col items-center px-4 text-center">
                <ShoppingBag className="w-16 h-16 text-[#DCCFC0] mb-4" />
                <h1 className="font-serif text-3xl text-[#232427] mb-6">Your Cart is Empty</h1>
                <button
                    onClick={() => navigate('/shop')}
                    className="px-6 py-3 bg-[#232427] text-white rounded-xl hover:bg-[#E66B5B] transition-colors font-sans"
                >
                    Continue Shopping
                </button>
            </div>
        );
    }

    const displaySubtotal = createdOrder ? createdOrder.subtotal : subtotal;
    const displayDiscount = createdOrder ? createdOrder.discount : discount;
    const displayShipping = createdOrder ? createdOrder.shipping : 0;
    const displayTotal = createdOrder ? createdOrder.total : estimatedTotal;
    const qrSrc = createdOrder?.upi.qrDataUrl || createdOrder?.upi.qrImageUrl || null;

    return (
        <div className="pt-20 sm:pt-24 pb-20 min-h-screen bg-[#F8F6F2]">
            <Seo title="Checkout — UPI Payment | Hooks & Knots" description="Complete your Hooks & Knots handmade crochet order." canonicalPath="/checkout" noIndex />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
                {/* Back & Clean Step Progress Row */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
                    <button
                        type="button"
                        onClick={() => {
                            if (step === 3) setStep(2);
                            else if (step === 2 && !resubmitOrderId) setStep(1);
                            else navigateBack(navigate, '/cart');
                        }}
                        className="inline-flex items-center gap-2 text-sm text-[#5A5A5A] hover:text-[#E66B5B] font-sans transition-colors self-start"
                    >
                        <ArrowLeft className="w-4 h-4" /> {step > 1 && !resubmitOrderId ? 'Back' : 'Back to Cart'}
                    </button>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 font-sans text-xs sm:text-sm">
                        {[
                            { num: 1, label: 'Customer & Delivery' },
                            { num: 2, label: 'UPI QR & Proof' },
                            { num: 3, label: 'Review & Submit' },
                        ].map((s, idx) => {
                            const active = step === s.num;
                            const completed = step > s.num;
                            return (
                                <div key={s.num} className="flex items-center gap-2">
                                    <span
                                        className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${
                                            active
                                                ? 'bg-[#232427] text-white'
                                                : completed
                                                ? 'bg-[#E66B5B] text-white'
                                                : 'bg-white text-[#6B6560] border border-[#E8E2D9]'
                                        }`}
                                    >
                                        {completed ? <Check className="w-3.5 h-3.5" /> : s.num}
                                    </span>
                                    <span className={active ? 'font-semibold text-[#232427]' : 'text-[#6B6560]'}>
                                        {s.label}
                                    </span>
                                    {idx < 2 && <span className="hidden sm:inline-block w-4 h-px bg-[#DCCFC0] ml-1" />}
                                </div>
                            );
                        })}
                    </div>
                </div>

                {error && (
                    <div className="mb-6 p-4 bg-red-50 text-red-700 rounded-xl border border-red-200 text-sm font-sans flex items-start gap-2">
                        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                        <span>{error}</span>
                    </div>
                )}

                <div className="grid lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                    {/* Left Column */}
                    <div className="lg:col-span-7 space-y-5 min-w-0">
                        {step === 1 && (
                            <motion.div initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
                                <h1 className="font-serif text-3xl sm:text-[2rem] font-bold text-[#232427]">Checkout Details</h1>

                                <form id="checkout-details-form" onSubmit={handleProceedToPayment} className="space-y-5 font-sans">
                                    {/* Step A — Customer Information */}
                                    <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#EAE2D8] space-y-4">
                                        <h2 className="font-serif text-xl font-semibold text-[#232427] border-b border-[#F2ECE4] pb-3">
                                            Customer Information
                                        </h2>
                                        <div className="grid sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-xs uppercase tracking-wider mb-1.5 text-[#5A5A5A] font-medium">
                                                    First Name *
                                                </label>
                                                <input
                                                    required
                                                    name="first_name"
                                                    value={formData.first_name}
                                                    onChange={handleChange}
                                                    placeholder="First name"
                                                    className="w-full px-3.5 py-2.5 text-sm border border-[#E8E2D9] rounded-lg bg-[#F8F6F2] text-[#232427] focus:outline-none focus:border-[#E66B5B] focus:bg-white transition-colors"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs uppercase tracking-wider mb-1.5 text-[#5A5A5A] font-medium">
                                                    Last Name *
                                                </label>
                                                <input
                                                    required
                                                    name="last_name"
                                                    value={formData.last_name}
                                                    onChange={handleChange}
                                                    placeholder="Last name"
                                                    className="w-full px-3.5 py-2.5 text-sm border border-[#E8E2D9] rounded-lg bg-[#F8F6F2] text-[#232427] focus:outline-none focus:border-[#E66B5B] focus:bg-white transition-colors"
                                                />
                                            </div>
                                        </div>
                                        <div className="grid sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-xs uppercase tracking-wider mb-1.5 text-[#5A5A5A] font-medium">
                                                    Email Address *
                                                </label>
                                                <input
                                                    required
                                                    type="email"
                                                    name="email"
                                                    value={formData.email}
                                                    onChange={handleChange}
                                                    placeholder="Enter your email address"
                                                    className="w-full px-3.5 py-2.5 text-sm border border-[#E8E2D9] rounded-lg bg-[#F8F6F2] text-[#232427] focus:outline-none focus:border-[#E66B5B] focus:bg-white transition-colors"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs uppercase tracking-wider mb-1.5 text-[#5A5A5A] font-medium">
                                                    Contact Number *
                                                </label>
                                                <input
                                                    required
                                                    type="tel"
                                                    name="phone"
                                                    minLength={7}
                                                    value={formData.phone}
                                                    onChange={handleChange}
                                                    placeholder="10-digit mobile number"
                                                    className="w-full px-3.5 py-2.5 text-sm border border-[#E8E2D9] rounded-lg bg-[#F8F6F2] text-[#232427] focus:outline-none focus:border-[#E66B5B] focus:bg-white transition-colors"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Step B — Delivery Information */}
                                    <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#EAE2D8] space-y-4">
                                        <h2 className="font-serif text-xl font-semibold text-[#232427] border-b border-[#F2ECE4] pb-3">
                                            Delivery Information
                                        </h2>
                                        <div className="grid sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-xs uppercase tracking-wider mb-1.5 text-[#5A5A5A] font-medium">
                                                    Full Recipient Name *
                                                </label>
                                                <input
                                                    required
                                                    name="recipient_name"
                                                    value={formData.recipient_name}
                                                    onChange={handleChange}
                                                    placeholder="Recipient full name"
                                                    className="w-full px-3.5 py-2.5 text-sm border border-[#E8E2D9] rounded-lg bg-[#F8F6F2] text-[#232427] focus:outline-none focus:border-[#E66B5B] focus:bg-white transition-colors"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs uppercase tracking-wider mb-1.5 text-[#5A5A5A] font-medium">
                                                    Delivery Contact Number *
                                                </label>
                                                <input
                                                    required
                                                    type="tel"
                                                    name="delivery_phone"
                                                    minLength={7}
                                                    value={formData.delivery_phone}
                                                    onChange={handleChange}
                                                    placeholder="Recipient phone number"
                                                    className="w-full px-3.5 py-2.5 text-sm border border-[#E8E2D9] rounded-lg bg-[#F8F6F2] text-[#232427] focus:outline-none focus:border-[#E66B5B] focus:bg-white transition-colors"
                                                />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-xs uppercase tracking-wider mb-1.5 text-[#5A5A5A] font-medium">
                                                Complete Address *
                                            </label>
                                            <input
                                                required
                                                name="address_line"
                                                minLength={5}
                                                value={formData.address_line}
                                                onChange={handleChange}
                                                placeholder="House/Flat No., Building, Street, Landmark"
                                                className="w-full px-3.5 py-2.5 text-sm border border-[#E8E2D9] rounded-lg bg-[#F8F6F2] text-[#232427] focus:outline-none focus:border-[#E66B5B] focus:bg-white transition-colors"
                                            />
                                        </div>
                                        <div className="grid sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-xs uppercase tracking-wider mb-1.5 text-[#5A5A5A] font-medium">
                                                    City *
                                                </label>
                                                <input
                                                    required
                                                    name="city"
                                                    value={formData.city}
                                                    onChange={handleChange}
                                                    placeholder="City"
                                                    className="w-full px-3.5 py-2.5 text-sm border border-[#E8E2D9] rounded-lg bg-[#F8F6F2] text-[#232427] focus:outline-none focus:border-[#E66B5B] focus:bg-white transition-colors"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs uppercase tracking-wider mb-1.5 text-[#5A5A5A] font-medium">
                                                    State *
                                                </label>
                                                <input
                                                    required
                                                    name="state"
                                                    value={formData.state}
                                                    onChange={handleChange}
                                                    placeholder="State"
                                                    className="w-full px-3.5 py-2.5 text-sm border border-[#E8E2D9] rounded-lg bg-[#F8F6F2] text-[#232427] focus:outline-none focus:border-[#E66B5B] focus:bg-white transition-colors"
                                                />
                                            </div>
                                        </div>
                                        <div className="grid sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-xs uppercase tracking-wider mb-1.5 text-[#5A5A5A] font-medium">
                                                    PIN Code *
                                                </label>
                                                <input
                                                    required
                                                    name="pincode"
                                                    minLength={4}
                                                    value={formData.pincode}
                                                    onChange={handleChange}
                                                    placeholder="PIN Code"
                                                    className="w-full px-3.5 py-2.5 text-sm border border-[#E8E2D9] rounded-lg bg-[#F8F6F2] text-[#232427] focus:outline-none focus:border-[#E66B5B] focus:bg-white transition-colors"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs uppercase tracking-wider mb-1.5 text-[#5A5A5A] font-medium">
                                                    Country *
                                                </label>
                                                <input
                                                    required
                                                    name="country"
                                                    value={formData.country}
                                                    onChange={handleChange}
                                                    className="w-full px-3.5 py-2.5 text-sm border border-[#E8E2D9] rounded-lg bg-[#F8F6F2] text-[#232427] focus:outline-none focus:border-[#E66B5B] focus:bg-white transition-colors"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={loadingOrder || !isDetailsValid}
                                        className="w-full py-3.5 bg-[#232427] text-white text-sm font-semibold rounded-xl hover:bg-[#E66B5B] transition-colors flex justify-center items-center gap-2 disabled:bg-[#DDD6CC] disabled:text-[#6B6560] disabled:cursor-not-allowed cursor-pointer"
                                    >
                                        {loadingOrder ? (
                                            <>
                                                <Loader2 className="w-4 h-4 animate-spin" /> Generating Order &amp; UPI QR...
                                            </>
                                        ) : (
                                            <>
                                                <QrCode className="w-4 h-4" /> Continue to UPI QR Payment
                                            </>
                                        )}
                                    </button>
                                </form>
                            </motion.div>
                        )}

                        {step === 2 && createdOrder && (
                            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 font-sans">
                                <div>
                                    <h1 className="font-serif text-3xl md:text-4xl font-bold text-[#232427]">
                                        Scan &amp; Pay via UPI
                                    </h1>
                                    <p className="text-[#5A5A5A] mt-1 text-sm">
                                        Order <strong className="font-mono text-[#232427]">{createdOrder.orderNumber}</strong> is reserved in pending state until you upload payment proof and we verify it.
                                    </p>
                                </div>

                                {createdOrder.rejectionReason && (
                                    <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-sm text-red-800">
                                        <div className="font-bold mb-1">Previous Payment Proof Rejected</div>
                                        <div>Reason: {createdOrder.rejectionReason}</div>
                                    </div>
                                )}

                                {/* Step D — UPI QR Payment Card */}
                                <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#EAE2D8] space-y-5">
                                    <div className="flex flex-wrap justify-between items-center gap-4 border-b border-[#F2ECE4] pb-4">
                                        <div>
                                            <div className="text-xs uppercase tracking-wider text-[#5A5A5A]">Payable To</div>
                                            <div className="font-serif text-xl font-bold text-[#232427]">
                                                {createdOrder.upi.businessName}
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <div className="text-xs uppercase tracking-wider text-[#5A5A5A]">Exact Amount</div>
                                            <div className="text-2xl font-bold text-[#232427]">
                                                ₹{createdOrder.total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex flex-col items-center text-center space-y-4">
                                        {qrSrc ? (
                                            <div className="p-4 bg-white rounded-2xl border-2 border-[#DCCFC0]/60 shadow-sm">
                                                <img
                                                    src={qrSrc}
                                                    alt={`UPI QR Code for ${createdOrder.orderNumber}`}
                                                    className="w-60 h-60 sm:w-64 sm:h-64 object-contain"
                                                />
                                            </div>
                                        ) : (
                                            <div className="w-64 h-64 rounded-2xl border-2 border-dashed border-[#DCCFC0] bg-[#F8F6F2] flex flex-col items-center justify-center p-6 text-center">
                                                <QrCode className="w-12 h-12 text-[#E66B5B] mb-3" />
                                                <p className="text-sm font-semibold text-[#232427]">UPI QR Not Configured</p>
                                                <p className="text-xs text-[#5A5A5A] mt-1">
                                                    Configure <code>UPI_ID</code> or <code>UPI_QR_IMAGE_URL</code> in Admin Settings or backend <code>.env</code>.
                                                </p>
                                            </div>
                                        )}

                                        <div className="w-full max-w-md space-y-2.5">
                                            <div className="flex items-center justify-between px-4 py-2.5 bg-[#F8F6F2] rounded-xl border border-[#DCCFC0]/40 text-sm">
                                                <span className="text-[#5A5A5A]">UPI ID</span>
                                                <div className="flex items-center gap-2">
                                                    <span className="font-mono font-semibold text-[#232427]">
                                                        {createdOrder.upi.upiId || 'Not configured'}
                                                    </span>
                                                    {createdOrder.upi.upiId && (
                                                        <button
                                                            type="button"
                                                            onClick={() => copyToClipboard(createdOrder.upi.upiId, 'upi')}
                                                            className="p-1.5 rounded-lg hover:bg-white text-[#5A5A5A] hover:text-[#232427]"
                                                            title="Copy UPI ID"
                                                        >
                                                            {copiedField === 'upi' ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                                                        </button>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between px-4 py-2.5 bg-[#F8F6F2] rounded-xl border border-[#DCCFC0]/40 text-sm">
                                                <span className="text-[#5A5A5A]">Exact Payable Amount</span>
                                                <div className="flex items-center gap-2">
                                                    <span className="font-bold text-[#232427]">₹{createdOrder.total.toFixed(2)}</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => copyToClipboard(createdOrder.total.toFixed(2), 'amount')}
                                                        className="p-1.5 rounded-lg hover:bg-white text-[#5A5A5A] hover:text-[#232427]"
                                                        title="Copy Amount"
                                                    >
                                                        {copiedField === 'amount' ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between px-4 py-2.5 bg-[#F8F6F2] rounded-xl border border-[#DCCFC0]/40 text-sm">
                                                <span className="text-[#5A5A5A]">Order Number</span>
                                                <span className="font-mono font-semibold text-[#232427]">{createdOrder.orderNumber}</span>
                                            </div>
                                        </div>

                                        {(createdOrder.upi.upiUri || qrSrc) && (
                                            <div className="w-full max-w-md flex flex-col sm:flex-row gap-3 pt-1">
                                                {createdOrder.upi.upiUri && (
                                                    <a
                                                        href={createdOrder.upi.upiUri}
                                                        className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#E66B5B] text-white font-semibold rounded-xl hover:bg-[#D45B49] transition-colors text-sm"
                                                    >
                                                        <Smartphone className="w-4 h-4 shrink-0" />
                                                        <span>Open UPI App (₹{createdOrder.total.toFixed(2)})</span>
                                                    </a>
                                                )}
                                                {qrSrc && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDownloadQr(qrSrc, createdOrder.orderNumber)}
                                                        className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#232427] text-white font-semibold rounded-xl hover:bg-[#36383D] transition-colors text-sm"
                                                    >
                                                        {qrDownloaded ? (
                                                            <>
                                                                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                                                                <span>QR Saved!</span>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Download className="w-4 h-4 shrink-0" />
                                                                <span>Download / Save QR</span>
                                                            </>
                                                        )}
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    <div className="bg-[#F8F6F2] rounded-2xl p-4 text-sm text-[#5A5A5A] space-y-1.5 border border-[#DCCFC0]/30">
                                        <div className="font-semibold text-[#232427] mb-1">Payment Instructions</div>
                                        <p>1. <strong>On Desktop:</strong> Open GPay, PhonePe, Paytm, or BHIM and scan the QR code above.</p>
                                        <p>2. <strong>On Mobile:</strong> Tap <strong>Open UPI App</strong> directly, or tap <strong>Download / Save QR</strong> and choose <em>Scan from Gallery</em> inside your UPI app.</p>
                                        <p>3. Pay the exact amount of <strong>₹{createdOrder.total.toFixed(2)}</strong> and take a screenshot showing the status and reference ID.</p>
                                        <p>4. Upload the screenshot below to submit your order for manual verification.</p>
                                    </div>
                                </div>

                                {/* Step E — Payment Proof Upload */}
                                <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#EAE2D8] space-y-5">
                                    <h2 className="font-serif text-xl font-semibold text-[#232427]">Upload Payment Proof</h2>

                                    <div>
                                        <label className="block text-xs uppercase tracking-wider mb-2 text-[#5A5A5A]">
                                            Payment Screenshot * (JPEG, JPG, PNG, WEBP — Max 5 MB)
                                        </label>
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept="image/jpeg,image/jpg,image/png,image/webp"
                                            onChange={handleScreenshotChange}
                                            className="hidden"
                                            id="payment-screenshot-input"
                                        />

                                        {!screenshotFile ? (
                                            <label
                                                htmlFor="payment-screenshot-input"
                                                className="flex flex-col items-center justify-center border-2 border-dashed border-[#DCCFC0] rounded-2xl p-8 bg-[#F8F6F2]/60 hover:bg-[#F8F6F2] cursor-pointer transition-colors text-center"
                                            >
                                                <Upload className="w-8 h-8 text-[#E66B5B] mb-2" />
                                                <span className="font-semibold text-[#232427] text-sm">Click to upload payment screenshot</span>
                                                <span className="text-xs text-[#5A5A5A] mt-1">JPG, PNG or WEBP up to 5 MB</span>
                                            </label>
                                        ) : (
                                            <div className="border border-[#DCCFC0]/50 rounded-2xl p-4 bg-[#F8F6F2] flex items-center gap-4">
                                                {screenshotPreview ? (
                                                    <img
                                                        src={screenshotPreview}
                                                        alt="Payment proof preview"
                                                        className="w-20 h-20 rounded-xl object-cover border border-[#DCCFC0]/40 bg-white shrink-0"
                                                    />
                                                ) : (
                                                    <FileImage className="w-12 h-12 text-[#E66B5B] shrink-0" />
                                                )}
                                                <div className="flex-1 min-w-0">
                                                    <div className="font-semibold text-sm text-[#232427] truncate">{screenshotFile.name}</div>
                                                    <div className="text-xs text-[#5A5A5A] mt-0.5">
                                                        {(screenshotFile.size / 1024 / 1024).toFixed(2)} MB
                                                    </div>
                                                    <label
                                                        htmlFor="payment-screenshot-input"
                                                        className="inline-block text-xs font-semibold text-[#E66B5B] hover:underline cursor-pointer mt-1"
                                                    >
                                                        Replace file
                                                    </label>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={clearScreenshot}
                                                    className="p-2 rounded-lg hover:bg-white text-red-500"
                                                    title="Remove screenshot"
                                                >
                                                    <X className="w-4 h-4" />
                                                </button>
                                            </div>
                                        )}

                                        {screenshotError && (
                                            <p className="text-xs text-red-600 mt-2 font-medium">{screenshotError}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label className="block text-xs uppercase tracking-wider mb-2 text-[#5A5A5A]">
                                            UPI Transaction / Reference ID <span className="normal-case text-[#9ca3af]">(Optional, recommended)</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={upiTransactionId}
                                            onChange={(e) => setUpiTransactionId(e.target.value)}
                                            placeholder="e.g., 432112345678 or UTR number"
                                            maxLength={120}
                                            className="w-full px-3.5 py-2.5 text-sm border border-[#E8E2D9] rounded-lg bg-[#F8F6F2] text-[#232427] focus:outline-none focus:border-[#E66B5B] focus:bg-white transition-colors"
                                        />
                                    </div>

                                    <button
                                        type="button"
                                        disabled={!canProceedToReview}
                                        onClick={() => {
                                            setStep(3);
                                            window.scrollTo({ top: 0, behavior: 'smooth' });
                                        }}
                                        className="w-full py-3.5 bg-[#232427] text-white text-sm font-semibold rounded-xl hover:bg-[#E66B5B] transition-colors disabled:bg-[#DDD6CC] disabled:text-[#6B6560] disabled:cursor-not-allowed cursor-pointer"
                                    >
                                        Review Order &amp; Payment Proof
                                    </button>
                                </div>
                            </motion.div>
                        )}

                        {step === 3 && createdOrder && (
                            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5 font-sans">
                                <h1 className="font-serif text-3xl sm:text-[2rem] font-bold text-[#232427]">
                                    Final Review &amp; Submit
                                </h1>

                                <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#EAE2D8] space-y-5">
                                    <div className="grid sm:grid-cols-2 gap-4 text-sm bg-[#F8F6F2] p-4 rounded-2xl">
                                        <div>
                                            <div className="text-xs uppercase tracking-wider text-[#5A5A5A] mb-1">Order Number</div>
                                            <div className="font-mono font-bold text-[#232427]">{createdOrder.orderNumber}</div>
                                        </div>
                                        <div>
                                            <div className="text-xs uppercase tracking-wider text-[#5A5A5A] mb-1">Final Payable Amount</div>
                                            <div className="font-bold text-[#232427]">₹{createdOrder.total.toFixed(2)}</div>
                                        </div>
                                        {createdOrder.customerSummary && (
                                            <>
                                                <div>
                                                    <div className="text-xs uppercase tracking-wider text-[#5A5A5A] mb-1">Customer</div>
                                                    <div className="font-semibold text-[#232427]">{createdOrder.customerSummary.name}</div>
                                                    <div className="text-[#5A5A5A]">{createdOrder.customerSummary.email}</div>
                                                </div>
                                                <div>
                                                    <div className="text-xs uppercase tracking-wider text-[#5A5A5A] mb-1">Delivery Address</div>
                                                    <div className="text-[#232427]">{createdOrder.customerSummary.address}</div>
                                                    <div className="text-[#5A5A5A]">{createdOrder.customerSummary.phone}</div>
                                                </div>
                                            </>
                                        )}
                                    </div>

                                    <div className="space-y-3">
                                        <div className="text-xs uppercase tracking-wider text-[#5A5A5A] font-semibold">
                                            Submitted Payment Details
                                        </div>
                                        <div className="flex items-center gap-4 p-4 rounded-2xl border border-[#DCCFC0]/40 bg-[#F8F6F2]/60">
                                            {screenshotPreview && (
                                                <img
                                                    src={screenshotPreview}
                                                    alt="Screenshot preview"
                                                    className="w-20 h-20 rounded-xl object-cover border border-[#DCCFC0]/40 bg-white"
                                                />
                                            )}
                                            <div className="text-sm space-y-1">
                                                <div className="font-semibold text-[#232427]">
                                                    Screenshot: {screenshotFile?.name}
                                                </div>
                                                <div className="text-[#5A5A5A]">
                                                    UPI Reference ID: {upiTransactionId.trim() || 'Not provided'}
                                                </div>
                                                <div className="text-xs text-[#E66B5B] font-medium">
                                                    Status after submit: Awaiting manual verification
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="p-4 rounded-xl bg-[#F8F6F2] border border-[#EAE2D8] text-xs text-[#5A5A5A] flex gap-2.5">
                                        <ShieldCheck className="w-5 h-5 text-[#E66B5B] shrink-0" />
                                        <span>
                                            Uploading a screenshot submits your order for manual verification. Your order will be confirmed once the business owner verifies the UPI transfer.
                                        </span>
                                    </div>

                                    <div className="flex flex-col sm:flex-row gap-3">
                                        <button
                                            type="button"
                                            disabled={submittingProof}
                                            onClick={() => setStep(2)}
                                            className="px-6 py-3.5 bg-white border border-[#E8E2D9] text-[#232427] text-sm font-semibold rounded-xl hover:bg-[#F8F6F2] transition-colors"
                                        >
                                            Edit Payment Proof
                                        </button>
                                        <button
                                            type="button"
                                            disabled={submittingProof || !canProceedToReview}
                                            onClick={handleFinalSubmit}
                                            className="flex-1 py-3.5 bg-[#232427] text-white text-sm font-semibold rounded-xl hover:bg-[#E66B5B] transition-colors flex justify-center items-center gap-2 disabled:bg-[#DDD6CC] disabled:text-[#6B6560] disabled:cursor-not-allowed"
                                        >
                                            {submittingProof ? (
                                                <>
                                                    <Loader2 className="w-4 h-4 animate-spin" /> Submitting Order &amp; Proof...
                                                </>
                                            ) : (
                                                'Submit Order & Payment Proof'
                                            )}
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </div>

                    {/* Right Column: Step C — Order Summary */}
                    <div className="lg:col-span-5">
                        <motion.div
                            initial={{ opacity: 0, x: 16 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="bg-white p-5 sm:p-6 rounded-2xl border border-[#EAE2D8] lg:sticky lg:top-24"
                        >
                            <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#232427] pb-3.5 border-b border-[#F2ECE4]">
                                Order Summary
                            </h3>

                            <div className="divide-y divide-[#F2ECE4] max-h-[42vh] overflow-y-auto pr-1">
                                {createdOrder?.items ? (
                                    createdOrder.items.map((item) => (
                                        <div key={item.product_id} className="flex justify-between items-start gap-4 py-3.5 font-sans text-sm">
                                            <div className="min-w-0">
                                                <div className="font-semibold text-[#232427] line-clamp-1">{item.product_name}</div>
                                                <div className="text-xs text-[#6B6560] mt-0.5">
                                                    Qty: {item.quantity} × ₹{Number(item.unit_price).toLocaleString('en-IN')}
                                                </div>
                                            </div>
                                            <div className="font-bold text-[#232427] shrink-0">
                                                ₹{Number(item.total_price).toLocaleString('en-IN')}
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    items.map((item) => {
                                        const itemKey = item.cart_key || String(item.product_id);
                                        return (
                                            <div key={itemKey} className="flex gap-3.5 py-4 first:pt-4 last:pb-3">
                                                <div className="w-16 h-16 bg-[#F8F6F2] rounded-lg border border-[#EAE2D8]/60 overflow-hidden shrink-0">
                                                    <img src={resolveImageUrl(item.image)} alt={item.name} className="w-full h-full object-cover" />
                                                </div>

                                                <div className="flex-1 min-w-0 flex flex-col justify-between">
                                                    <div className="flex items-start justify-between gap-3">
                                                        <h4 className="font-serif font-semibold text-[#232427] text-sm leading-snug line-clamp-2">
                                                            {item.name}
                                                        </h4>
                                                        <div className="font-bold text-sm text-[#232427] shrink-0 font-sans">
                                                            ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                                                        </div>
                                                    </div>

                                                    {item.customizations && (item.customizations.yarn_color || item.customizations.pattern || item.customizations.wrapping_style || item.customizations.gift_note) && (
                                                        <div className="text-[11px] text-[#6B6560] mt-0.5 line-clamp-1 font-sans">
                                                            {[item.customizations.yarn_color, item.customizations.pattern, item.customizations.wrapping_style, item.customizations.gift_note ? `"${item.customizations.gift_note}"` : '']
                                                                .filter(Boolean)
                                                                .join(' • ')}
                                                        </div>
                                                    )}

                                                    <div className="flex items-center justify-between gap-2 mt-2">
                                                        <div className="flex items-center gap-2">
                                                            {step === 1 ? (
                                                                <div className="inline-flex items-center gap-1.5 font-sans">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => updateQuantity(itemKey, item.quantity - 1)}
                                                                        aria-label="Decrease quantity"
                                                                        className={`w-6 h-6 rounded-full border flex items-center justify-center transition-colors ${
                                                                            item.quantity <= 1
                                                                                ? 'border-[#EAE2D8] text-[#B5ADA3] cursor-not-allowed'
                                                                                : 'border-[#D4CCC2] text-[#232427] hover:border-[#232427] cursor-pointer'
                                                                        }`}
                                                                    >
                                                                        <Minus className="w-2.5 h-2.5" />
                                                                    </button>
                                                                    <span className="text-xs font-semibold w-4 text-center font-sans text-[#232427]">
                                                                        {item.quantity}
                                                                    </span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => updateQuantity(itemKey, item.quantity + 1)}
                                                                        aria-label="Increase quantity"
                                                                        className="w-6 h-6 rounded-full border border-[#D4CCC2] text-[#232427] hover:border-[#E66B5B] hover:text-[#E66B5B] flex items-center justify-center transition-colors cursor-pointer"
                                                                    >
                                                                        <Plus className="w-2.5 h-2.5" />
                                                                    </button>
                                                                </div>
                                                            ) : (
                                                                <span className="text-xs font-semibold text-[#5A5A5A] font-sans">Qty: {item.quantity}</span>
                                                            )}
                                                            <span className="text-xs text-[#6B6560] font-sans">× ₹{item.price.toLocaleString('en-IN')}</span>
                                                        </div>

                                                        {step === 1 && (
                                                            <button
                                                                type="button"
                                                                onClick={() => removeItem(itemKey)}
                                                                className="text-[#8C827A] hover:text-[#E66B5B] transition-colors p-1 cursor-pointer"
                                                                title="Remove item"
                                                                aria-label={`Remove ${item.name}`}
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>

                            {/* Coupon Section (only editable before order is created in Step 1) */}
                            {step === 1 && !createdOrder && (
                                <div className="border-t border-[#F2ECE4] pt-4 pb-4">
                                    <form onSubmit={handleApplyCoupon} className="flex gap-2">
                                        <input
                                            type="text"
                                            placeholder="Discount coupon code"
                                            value={couponCode}
                                            onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                                            disabled={!!appliedCoupon || couponLoading}
                                            className="flex-1 min-w-0 px-3.5 py-2 text-sm border border-[#E8E2D9] rounded-lg bg-[#F8F6F2] text-[#232427] placeholder:text-[#8C827A] focus:outline-none focus:border-[#E66B5B] focus:bg-white transition-colors font-sans disabled:opacity-50"
                                        />
                                        {appliedCoupon ? (
                                            <button
                                                type="button"
                                                onClick={removeCoupon}
                                                className="px-4 py-2 bg-red-50 text-red-600 rounded-lg text-sm font-semibold font-sans hover:bg-red-100 border border-red-100 shrink-0 cursor-pointer"
                                            >
                                                Remove
                                            </button>
                                        ) : (
                                            <button
                                                type="submit"
                                                disabled={!couponCode.trim() || couponLoading}
                                                className="px-5 py-2 bg-[#232427] text-white rounded-lg text-sm font-semibold font-sans hover:bg-[#E66B5B] transition-colors disabled:bg-[#EAE2D8] disabled:text-[#8C827A] disabled:cursor-not-allowed shrink-0 cursor-pointer"
                                            >
                                                {couponLoading ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Apply'}
                                            </button>
                                        )}
                                    </form>
                                    {couponMessage && (
                                        <p className={`text-xs mt-2 font-sans ${couponMessage.type === 'success' ? 'text-[#496F59] font-medium' : 'text-red-600'}`}>
                                            {couponMessage.text}
                                        </p>
                                    )}
                                </div>
                            )}

                            <div className="border-t border-[#F2ECE4] pt-4 space-y-2.5 font-sans text-sm">
                                <div className="flex justify-between text-[#5A5A5A]">
                                    <span>Subtotal</span>
                                    <span className="text-[#232427] font-medium">₹{displaySubtotal.toLocaleString('en-IN')}</span>
                                </div>
                                {displayDiscount > 0 && (
                                    <div className="flex justify-between text-[#E66B5B] font-semibold">
                                        <span>Coupon Discount {appliedCoupon ? `(${appliedCoupon.code})` : ''}</span>
                                        <span>-₹{displayDiscount.toLocaleString('en-IN')}</span>
                                    </div>
                                )}
                                <div className="flex justify-between text-[#5A5A5A]">
                                    <span>Shipping Charge</span>
                                    <span className={displayShipping > 0 ? 'text-[#232427] font-medium' : 'text-[#496F59] font-medium'}>
                                        {displayShipping > 0 ? `₹${displayShipping.toLocaleString('en-IN')}` : 'Free'}
                                    </span>
                                </div>
                                <div className="flex justify-between font-bold text-lg text-[#232427] pt-3.5 border-t border-[#F2ECE4]">
                                    <span>Payable Total</span>
                                    <span>₹{displayTotal.toLocaleString('en-IN')}</span>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                </div>
            </div>
        </div>
    );
}
