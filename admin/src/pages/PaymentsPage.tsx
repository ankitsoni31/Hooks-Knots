import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    fetchPayments,
    fetchPayment,
    fetchPaymentProofBlobUrl,
    verifyPayment,
    rejectPayment,
    type Payment,
    type PaymentDetail,
} from '../services/paymentService';
import { CreditCard, CheckCircle, XCircle, Eye, X, ExternalLink, AlertTriangle } from 'lucide-react';

const STATUS_COLORS: Record<string, { bg: string; color: string }> = {
    PENDING: { bg: '#f1f5f9', color: '#475569' },
    VERIFICATION_PENDING: { bg: '#fef3c7', color: '#92400e' },
    VERIFIED: { bg: '#dcfce7', color: '#166534' },
    REJECTED: { bg: '#fee2e2', color: '#991b1b' },
    CREATED: { bg: 'var(--bg-root)', color: 'var(--text-secondary)' },
    SUCCESS: { bg: '#dcfce7', color: '#166534' },
    FAILED: { bg: 'rgba(239, 68, 68, 0.2)', color: 'var(--danger)' },
    REFUNDED: { bg: 'rgba(79, 70, 229, 0.2)', color: 'var(--primary)' },
};

function formatInitiationMethod(p: Pick<Payment, 'is_legacy_gateway' | 'payment_method' | 'initiation_method' | 'initiation_app'>): string {
    if (p.is_legacy_gateway) return 'LEGACY GATEWAY';
    if (p.initiation_method === 'UPI_INTENT') {
        const appLabelMap: Record<string, string> = {
            generic: 'Generic',
            gpay_ios: 'GPay iOS',
            gpay_android: 'GPay',
            phonepe_ios: 'PhonePe',
            phonepe_android: 'PhonePe',
            paytm_ios: 'Paytm',
            paytm_android: 'Paytm',
        };
        const appLabel = p.initiation_app ? appLabelMap[p.initiation_app] || p.initiation_app : '';
        return appLabel ? `UPI Intent (${appLabel})` : 'UPI Intent';
    }
    if (p.initiation_method === 'UPI_QR') return 'UPI QR';
    return p.payment_method === 'UPI_MANUAL' ? 'UPI QR' : p.payment_method;
}

export default function PaymentsPage() {
    const [payments, setPayments] = useState<Payment[]>([]);
    const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [banner, setBanner] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

    // Review Modal State
    const [selectedDetail, setSelectedDetail] = useState<PaymentDetail | null>(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [proofUrl, setProofUrl] = useState<string | null>(null);
    const [proofLoading, setProofLoading] = useState(false);
    const [confirmVerifyOpen, setConfirmVerifyOpen] = useState(false);
    const [rejectMode, setRejectMode] = useState(false);
    const [rejectionReason, setRejectionReason] = useState('');
    const [actionLoading, setActionLoading] = useState(false);
    const [modalError, setModalError] = useState('');

    const navigate = useNavigate();

    const load = async () => {
        try {
            setLoading(true);
            const data = await fetchPayments({
                page,
                limit: 20,
                search: searchTerm || undefined,
                status: statusFilter || undefined,
            });
            setPayments(data.items);
            setStatusCounts(data.status_counts || {});
            setTotalPages(data.pagination.totalPages);
        } catch {
            /* ignore */
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, [page, searchTerm, statusFilter]);

    useEffect(() => {
        return () => {
            if (proofUrl) URL.revokeObjectURL(proofUrl);
        };
    }, [proofUrl]);

    const closeModal = () => {
        if (proofUrl) URL.revokeObjectURL(proofUrl);
        setProofUrl(null);
        setSelectedDetail(null);
        setConfirmVerifyOpen(false);
        setRejectMode(false);
        setRejectionReason('');
        setModalError('');
    };

    const openReviewModal = async (paymentId: number) => {
        setDetailLoading(true);
        setModalError('');
        setConfirmVerifyOpen(false);
        setRejectMode(false);
        setRejectionReason('');
        if (proofUrl) {
            URL.revokeObjectURL(proofUrl);
            setProofUrl(null);
        }

        try {
            const detail = await fetchPayment(paymentId);
            setSelectedDetail(detail);
            if (detail.has_proof) {
                setProofLoading(true);
                try {
                    const url = await fetchPaymentProofBlobUrl(paymentId);
                    setProofUrl(url);
                } catch {
                    setModalError('Payment screenshot file could not be loaded.');
                } finally {
                    setProofLoading(false);
                }
            }
        } catch (err: any) {
            setBanner({
                type: 'error',
                msg: err.response?.data?.message || 'Failed to load payment details.',
            });
        } finally {
            setDetailLoading(false);
        }
    };

    const handleVerifyConfirmed = async () => {
        if (!selectedDetail) return;
        setActionLoading(true);
        setModalError('');
        try {
            const res = await verifyPayment(selectedDetail.id);
            const emailNote = res.emailDelivery
                ? res.emailDelivery.delivered
                    ? ` Confirmation email (${res.emailDelivery.mode}) sent.`
                    : ` Warning: Email delivery failed (${res.emailDelivery.error || 'SMTP error'}).`
                : '';
            setBanner({
                type: 'success',
                msg: res.alreadyVerified
                    ? `Order ${res.orderNumber} was already verified.`
                    : `Payment verified & order ${res.orderNumber} confirmed.${emailNote}`,
            });
            closeModal();
            await load();
        } catch (err: any) {
            setModalError(err.response?.data?.message || 'Failed to verify payment.');
        } finally {
            setActionLoading(false);
        }
    };

    const handleRejectSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedDetail) return;
        if (rejectionReason.trim().length < 3) {
            setModalError('Please enter a clear rejection reason (at least 3 characters).');
            return;
        }
        setActionLoading(true);
        setModalError('');
        try {
            const res = await rejectPayment(selectedDetail.id, rejectionReason.trim());
            const emailNote = res.emailDelivery.delivered
                ? ` Rejection email (${res.emailDelivery.mode}) sent.`
                : ` Warning: Email delivery failed (${res.emailDelivery.error || 'SMTP error'}).`;
            setBanner({
                type: 'success',
                msg: `Payment rejected for order ${res.orderNumber}.${emailNote}`,
            });
            closeModal();
            await load();
        } catch (err: any) {
            setModalError(err.response?.data?.message || 'Failed to reject payment.');
        } finally {
            setActionLoading(false);
        }
    };

    const awaitingCount = statusCounts.VERIFICATION_PENDING || 0;

    return (
        <div>
            <div className="admin-page-header">
                <div>
                    <h1 className="text-xl font-semibold m-0">Payments &amp; UPI Verification</h1>
                    <p className="text-muted" style={{ fontSize: '0.875rem', marginTop: 4 }}>
                        Review customer UPI screenshots and verify payments before confirming orders.
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                    {awaitingCount > 0 && (
                        <button
                            onClick={() => {
                                setStatusFilter('VERIFICATION_PENDING');
                                setPage(1);
                            }}
                            className="badge"
                            style={{
                                background: '#fef3c7',
                                color: '#92400e',
                                padding: '8px 14px',
                                fontSize: '0.85rem',
                                cursor: 'pointer',
                            }}
                        >
                            {awaitingCount} Awaiting Verification
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => navigate('/settings#upi-config')}
                        className="btn btn-outline"
                        style={{ padding: '7px 12px', fontSize: '0.82rem' }}
                    >
                        Change UPI QR
                    </button>
                </div>
            </div>

            {banner && (
                <div
                    className="mb-4"
                    style={{
                        padding: '12px 16px',
                        borderRadius: '8px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        backgroundColor: banner.type === 'success' ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
                        color: banner.type === 'success' ? '#15803d' : 'var(--danger)',
                        fontSize: '0.875rem',
                    }}
                >
                    <span>{banner.msg}</span>
                    <button onClick={() => setBanner(null)} style={{ color: 'inherit' }}>
                        <X size={16} />
                    </button>
                </div>
            )}

            <div className="admin-filter-bar">
                <input
                    type="text"
                    placeholder="Search order #, customer, email, UPI ref..."
                    value={searchTerm}
                    onChange={(e) => {
                        setSearchTerm(e.target.value);
                        setPage(1);
                    }}
                    className="form-input admin-filter-input"
                />
                <select
                    value={statusFilter}
                    onChange={(e) => {
                        setStatusFilter(e.target.value);
                        setPage(1);
                    }}
                    className="form-input admin-filter-select"
                >
                    <option value="">All Statuses</option>
                    <option value="VERIFICATION_PENDING">VERIFICATION_PENDING</option>
                    <option value="PENDING">PENDING</option>
                    <option value="VERIFIED">VERIFIED</option>
                    <option value="REJECTED">REJECTED</option>
                    <option value="SUCCESS">SUCCESS (Legacy)</option>
                    <option value="FAILED">FAILED (Legacy)</option>
                </select>
            </div>

            {/* Mobile Cards */}
            <div className="admin-mobile-only">
                {loading ? (
                    <div className="card" style={{ textAlign: 'center' }}>Loading...</div>
                ) : payments.length === 0 ? (
                    <div className="card text-muted" style={{ textAlign: 'center' }}>
                        <CreditCard size={36} style={{ margin: '0 auto 10px', display: 'block' }} />
                        No payments found.
                    </div>
                ) : (
                    payments.map((p) => {
                        const sc = STATUS_COLORS[p.payment_status] || { bg: 'var(--bg-root)', color: 'var(--text-secondary)' };
                        const refDisplay = p.upi_transaction_id || p.legacy_reference;
                        const submittedDate = new Date(p.submitted_at || p.created_at);
                        return (
                            <div key={p.id} className="card" style={{ padding: '14px', display: 'grid', gap: '10px' }}>
                                <div className="admin-wrap-row">
                                    <div>
                                        <button
                                            onClick={() => navigate(`/orders/${p.order_id}`)}
                                            style={{
                                                background: 'none',
                                                border: 'none',
                                                color: 'var(--primary)',
                                                cursor: 'pointer',
                                                fontWeight: 600,
                                                fontSize: '0.9rem',
                                                padding: 0,
                                            }}
                                        >
                                            {p.order_number}
                                        </button>
                                        <div className="text-muted" style={{ fontSize: 12 }}>
                                            Order: {p.order_status || 'PENDING'}
                                        </div>
                                    </div>
                                    <span className="badge" style={{ background: sc.bg, color: sc.color }}>
                                        {p.payment_status}
                                    </span>
                                </div>

                                <div style={{ fontSize: '13px' }}>
                                    <div className="font-semibold">{p.first_name} {p.last_name}</div>
                                    <div className="text-muted" style={{ fontSize: 12, overflowWrap: 'anywhere' }}>{p.email}</div>
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px', paddingTop: '8px', borderTop: '1px solid var(--border-color)' }}>
                                    <div>
                                        <div className="font-semibold" style={{ fontSize: '15px' }}>
                                            ₹{Number(p.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </div>
                                        <div className="text-muted" style={{ fontSize: 11 }}>
                                            {formatInitiationMethod(p)} · {refDisplay || 'No UTR yet'}
                                        </div>
                                        {p.upi_reference && (
                                            <div className="text-muted" style={{ fontSize: 10, fontFamily: 'monospace' }}>
                                                Order Ref: {p.upi_reference}
                                            </div>
                                        )}
                                    </div>
                                    {p.has_proof ? (
                                        <span className="badge badge-success">Uploaded</span>
                                    ) : (
                                        <span className="badge badge-neutral">None</span>
                                    )}
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                                    <span className="text-muted" style={{ fontSize: 12 }}>
                                        {submittedDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}{' '}
                                        {submittedDate.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })}
                                    </span>
                                    <button
                                        onClick={() => openReviewModal(p.id)}
                                        className={p.payment_status === 'VERIFICATION_PENDING' ? 'btn btn-primary' : 'btn btn-outline'}
                                        style={{ padding: '6px 12px', fontSize: 12 }}
                                    >
                                        <Eye size={14} />
                                        {p.payment_status === 'VERIFICATION_PENDING' ? 'Review' : 'Details'}
                                    </button>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Desktop Table */}
            <div className="table-container admin-desktop-only">
                <table className="table table-compact">
                    <thead>
                        <tr>
                            <th>Order</th>
                            <th>Customer</th>
                            <th>Amount</th>
                            <th>Method / Ref</th>
                            <th>Proof</th>
                            <th>Status</th>
                            <th>Submitted</th>
                            <th style={{ textAlign: 'right' }}>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan={8} style={{ textAlign: 'center' }}>
                                    Loading...
                                </td>
                            </tr>
                        ) : payments.length === 0 ? (
                            <tr>
                                <td colSpan={8} style={{ textAlign: 'center' }} className="text-muted">
                                    <CreditCard size={40} style={{ margin: '0 auto 12px', display: 'block' }} />
                                    No payments found.
                                </td>
                            </tr>
                        ) : (
                            payments.map((p) => {
                                const sc = STATUS_COLORS[p.payment_status] || { bg: 'var(--bg-root)', color: 'var(--text-secondary)' };
                                const refDisplay = p.upi_transaction_id || p.legacy_reference;
                                const submittedDate = new Date(p.submitted_at || p.created_at);
                                return (
                                    <tr key={p.id}>
                                        <td style={{ whiteSpace: 'nowrap' }}>
                                            <button
                                                onClick={() => navigate(`/orders/${p.order_id}`)}
                                                style={{
                                                    display: 'block',
                                                    background: 'none',
                                                    border: 'none',
                                                    color: 'var(--primary)',
                                                    cursor: 'pointer',
                                                    fontWeight: 600,
                                                    fontSize: '0.84rem',
                                                    textAlign: 'left',
                                                    whiteSpace: 'nowrap',
                                                    padding: 0,
                                                }}
                                            >
                                                {p.order_number}
                                            </button>
                                            <div className="text-muted" style={{ fontSize: 12, marginTop: 2, whiteSpace: 'nowrap' }}>
                                                Order: {p.order_status || 'PENDING'}
                                            </div>
                                        </td>
                                        <td style={{ maxWidth: 190 }}>
                                            <div
                                                className="font-semibold"
                                                style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                                                title={`${p.first_name} ${p.last_name}`}
                                            >
                                                {p.first_name} {p.last_name}
                                            </div>
                                            <div
                                                className="text-muted"
                                                style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                                                title={p.email}
                                            >
                                                {p.email}
                                            </div>
                                        </td>
                                        <td className="font-semibold" style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                                            ₹{Number(p.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                        <td style={{ whiteSpace: 'nowrap' }}>
                                            <div style={{ fontSize: 12, fontWeight: 600 }}>
                                                {formatInitiationMethod(p)}
                                            </div>
                                            <div className="text-muted" style={{ fontSize: 12, fontFamily: 'monospace' }}>
                                                {refDisplay || 'No UTR yet'}
                                            </div>
                                            {p.upi_reference && (
                                                <div className="text-muted" style={{ fontSize: 11, fontFamily: 'monospace' }}>
                                                    Ref: {p.upi_reference}
                                                </div>
                                            )}
                                        </td>
                                        <td style={{ whiteSpace: 'nowrap' }}>
                                            {p.has_proof ? (
                                                <span className="badge badge-success">Uploaded</span>
                                            ) : (
                                                <span className="badge badge-neutral">None</span>
                                            )}
                                        </td>
                                        <td style={{ whiteSpace: 'nowrap' }}>
                                            <span className="badge" style={{ background: sc.bg, color: sc.color }}>
                                                {p.payment_status}
                                            </span>
                                        </td>
                                        <td className="text-muted" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                                            <div>{submittedDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                                            <div>{submittedDate.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })}</div>
                                        </td>
                                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                            <button
                                                onClick={() => openReviewModal(p.id)}
                                                className={
                                                    p.payment_status === 'VERIFICATION_PENDING' ? 'btn btn-primary' : 'btn btn-outline'
                                                }
                                                style={{ padding: '6px 10px', fontSize: 12 }}
                                            >
                                                <Eye size={14} />
                                                {p.payment_status === 'VERIFICATION_PENDING' ? 'Review' : 'Details'}
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>

            {totalPages > 1 && (
                <div className="flex justify-center gap-2 mt-4">
                    <button
                        disabled={page === 1}
                        onClick={() => setPage((p) => p - 1)}
                        className="btn btn-outline"
                        style={{ cursor: page === 1 ? 'not-allowed' : 'pointer' }}
                    >
                        Previous
                    </button>
                    <span className="badge badge-neutral" style={{ padding: '8px 12px', fontSize: '0.875rem' }}>
                        Page {page} of {totalPages}
                    </span>
                    <button
                        disabled={page === totalPages}
                        onClick={() => setPage((p) => p + 1)}
                        className="btn btn-outline"
                        style={{ cursor: page === totalPages ? 'not-allowed' : 'pointer' }}
                    >
                        Next
                    </button>
                </div>
            )}

            {/* Review & Verification Modal */}
            {(selectedDetail || detailLoading) && (
                <div
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(15, 23, 42, 0.7)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 60,
                        padding: 16,
                    }}
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget && !actionLoading) closeModal();
                    }}
                >
                    <div
                        className="card"
                        style={{
                            width: '100%',
                            maxWidth: 880,
                            maxHeight: '92vh',
                            overflowY: 'auto',
                        }}
                    >
                        <div className="flex justify-between items-center mb-4">
                            <div>
                                <h2 style={{ margin: 0, fontSize: 20 }}>
                                    {detailLoading
                                        ? 'Loading Payment Details...'
                                        : `Payment Review — ${selectedDetail?.order_number}`}
                                </h2>
                                {selectedDetail && (
                                    <div className="text-muted" style={{ fontSize: 13, marginTop: 4 }}>
                                        Submitted:{' '}
                                        {selectedDetail.submitted_at
                                            ? new Date(selectedDetail.submitted_at).toLocaleString('en-IN')
                                            : 'Not submitted yet'}
                                    </div>
                                )}
                            </div>
                            <button onClick={closeModal} disabled={actionLoading} className="btn btn-outline" style={{ padding: 6 }}>
                                <X size={18} />
                            </button>
                        </div>

                        {modalError && (
                            <div
                                className="mb-4"
                                style={{
                                    padding: '10px 14px',
                                    borderRadius: 8,
                                    background: 'rgba(239,68,68,0.12)',
                                    color: 'var(--danger)',
                                    fontSize: 13,
                                }}
                            >
                                {modalError}
                            </div>
                        )}

                        {selectedDetail && (
                            <div style={{ display: 'grid', gap: 20 }}>
                                <div
                                    style={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                                        gap: 16,
                                    }}
                                >
                                    {/* Left: Payment & Order Metadata */}
                                    <div style={{ display: 'grid', gap: 14, alignContent: 'start' }}>
                                        <div style={{ padding: 14, borderRadius: 8, background: 'var(--bg-root)', border: '1px solid var(--border-color)' }}>
                                            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>Payable Amount</div>
                                            <div style={{ fontSize: 24, fontWeight: 700 }}>₹{Number(selectedDetail.amount).toFixed(2)}</div>
                                            <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                                                <span
                                                    className="badge"
                                                    style={STATUS_COLORS[selectedDetail.payment_status] || {}}
                                                >
                                                    Payment: {selectedDetail.payment_status}
                                                </span>
                                                <span className="badge badge-neutral">
                                                    Order: {selectedDetail.order_status}
                                                </span>
                                            </div>
                                            <div style={{ fontSize: 13, marginTop: 10, display: 'grid', gap: 4 }}>
                                                <div>
                                                    <strong>Initiation Method:</strong>{' '}
                                                    <span>{formatInitiationMethod(selectedDetail)}</span>
                                                </div>
                                                <div>
                                                    <strong>Order Reference (tr):</strong>{' '}
                                                    <span style={{ fontFamily: 'monospace' }}>
                                                        {selectedDetail.upi_reference || selectedDetail.order_number}
                                                    </span>
                                                </div>
                                                <div>
                                                    <strong>UPI Ref / UTR:</strong>{' '}
                                                    <span style={{ fontFamily: 'monospace' }}>
                                                        {selectedDetail.upi_transaction_id || selectedDetail.legacy_reference || 'Not provided'}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <div style={{ padding: 14, borderRadius: 8, background: 'var(--bg-root)', border: '1px solid var(--border-color)', fontSize: 13 }}>
                                            <div style={{ fontWeight: 600, marginBottom: 6 }}>Customer &amp; Delivery Details</div>
                                            <div>
                                                <strong>{selectedDetail.first_name} {selectedDetail.last_name}</strong> ({selectedDetail.email})
                                            </div>
                                            {selectedDetail.phone && <div>Customer Phone: {selectedDetail.phone}</div>}
                                            <hr style={{ margin: '8px 0', borderColor: 'var(--border-color)' }} />
                                            <div><strong>Recipient:</strong> {selectedDetail.shipping_name}</div>
                                            {selectedDetail.shipping_phone && <div><strong>Delivery Phone:</strong> {selectedDetail.shipping_phone}</div>}
                                            <div>
                                                {selectedDetail.shipping_address}, {selectedDetail.shipping_city},{' '}
                                                {selectedDetail.shipping_state} {selectedDetail.shipping_pincode},{' '}
                                                {selectedDetail.shipping_country}
                                            </div>
                                        </div>

                                        <div style={{ padding: 14, borderRadius: 8, background: 'var(--bg-root)', border: '1px solid var(--border-color)', fontSize: 13 }}>
                                            <div style={{ fontWeight: 600, marginBottom: 6 }}>Order Items</div>
                                            {selectedDetail.items.map((item) => (
                                                <div key={item.id} className="flex justify-between" style={{ padding: '4px 0' }}>
                                                    <span>
                                                        {item.product_name} × {item.quantity}
                                                    </span>
                                                    <strong>₹{Number(item.total_price).toFixed(2)}</strong>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Right: Authenticated Payment Screenshot */}
                                    <div style={{ padding: 14, borderRadius: 8, background: 'var(--bg-root)', border: '1px solid var(--border-color)' }}>
                                        <div className="flex justify-between items-center mb-3">
                                            <strong style={{ fontSize: 13 }}>Payment Screenshot Proof</strong>
                                            {proofUrl && (
                                                <a
                                                    href={proofUrl}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="btn btn-outline"
                                                    style={{ padding: '4px 10px', fontSize: 12 }}
                                                >
                                                    <ExternalLink size={13} /> Open Full Size
                                                </a>
                                            )}
                                        </div>

                                        {proofLoading ? (
                                            <div style={{ padding: 48, textAlign: 'center' }} className="text-muted">
                                                Loading screenshot...
                                            </div>
                                        ) : proofUrl ? (
                                            <div style={{ textAlign: 'center', background: '#00000010', borderRadius: 8, padding: 8 }}>
                                                <img
                                                    src={proofUrl}
                                                    alt={`Payment proof for ${selectedDetail.order_number}`}
                                                    style={{ maxWidth: '100%', maxHeight: 380, objectFit: 'contain', borderRadius: 6 }}
                                                />
                                            </div>
                                        ) : (
                                            <div style={{ padding: 48, textAlign: 'center' }} className="text-muted">
                                                No payment screenshot uploaded.
                                            </div>
                                        )}

                                        {selectedDetail.rejection_reason && (
                                            <div style={{ marginTop: 12, padding: 10, borderRadius: 6, background: '#fee2e2', color: '#991b1b', fontSize: 13 }}>
                                                <strong>Rejection Reason:</strong> {selectedDetail.rejection_reason}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Verification / Rejection Action Bar */}
                                {selectedDetail.payment_status === 'VERIFICATION_PENDING' &&
                                    selectedDetail.order_status === 'PENDING' && (
                                        <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 16 }}>
                                            {!confirmVerifyOpen && !rejectMode && (
                                                <div className="flex gap-3" style={{ flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                                    <button
                                                        type="button"
                                                        onClick={() => setRejectMode(true)}
                                                        className="btn btn-danger"
                                                    >
                                                        <XCircle size={16} /> Reject Payment
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setConfirmVerifyOpen(true)}
                                                        className="btn btn-primary"
                                                        style={{ background: '#16a34a' }}
                                                    >
                                                        <CheckCircle size={16} /> Verify Payment &amp; Confirm Order
                                                    </button>
                                                </div>
                                            )}

                                            {confirmVerifyOpen && (
                                                <div style={{ padding: 16, borderRadius: 8, background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)' }}>
                                                    <div style={{ fontWeight: 600, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
                                                        <AlertTriangle size={18} color="#d97706" /> Confirm Manual Payment Verification
                                                    </div>
                                                    <p style={{ fontSize: 13, marginBottom: 12 }}>
                                                        Confirm that you received <strong>₹{Number(selectedDetail.amount).toFixed(2)}</strong> in your UPI bank account for order{' '}
                                                        <strong>{selectedDetail.order_number}</strong>. This will confirm the order, deduct inventory once, and send a confirmation email.
                                                    </p>
                                                    <div className="flex gap-2" style={{ justifyContent: 'flex-end' }}>
                                                        <button
                                                            type="button"
                                                            disabled={actionLoading}
                                                            onClick={() => setConfirmVerifyOpen(false)}
                                                            className="btn btn-outline"
                                                        >
                                                            Cancel
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={actionLoading}
                                                            onClick={handleVerifyConfirmed}
                                                            className="btn btn-primary"
                                                            style={{ background: '#16a34a' }}
                                                        >
                                                            {actionLoading ? 'Verifying...' : 'Confirm & Verify Payment'}
                                                        </button>
                                                    </div>
                                                </div>
                                            )}

                                            {rejectMode && (
                                                <form onSubmit={handleRejectSubmit} style={{ display: 'grid', gap: 12 }}>
                                                    <label className="form-label">Rejection Reason (sent to customer)</label>
                                                    <textarea
                                                        required
                                                        rows={3}
                                                        value={rejectionReason}
                                                        onChange={(e) => setRejectionReason(e.target.value)}
                                                        placeholder="e.g., Screenshot amount does not match payable total / Transaction not found in UPI statement."
                                                        className="form-input"
                                                    />
                                                    <div className="flex gap-2" style={{ justifyContent: 'flex-end' }}>
                                                        <button
                                                            type="button"
                                                            disabled={actionLoading}
                                                            onClick={() => setRejectMode(false)}
                                                            className="btn btn-outline"
                                                        >
                                                            Cancel
                                                        </button>
                                                        <button
                                                            type="submit"
                                                            disabled={actionLoading}
                                                            className="btn btn-danger"
                                                        >
                                                            {actionLoading ? 'Rejecting...' : 'Confirm Rejection'}
                                                        </button>
                                                    </div>
                                                </form>
                                            )}
                                        </div>
                                    )}

                                {/* Audit Trail */}
                                {selectedDetail.audit_logs?.length > 0 && (
                                    <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 14 }}>
                                        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Audit Trail</div>
                                        <div style={{ display: 'grid', gap: 6, fontSize: 12 }}>
                                            {selectedDetail.audit_logs.map((log) => (
                                                <div
                                                    key={log.id}
                                                    style={{
                                                        padding: '8px 10px',
                                                        borderRadius: 6,
                                                        background: 'var(--bg-root)',
                                                        display: 'flex',
                                                        justifyContent: 'space-between',
                                                        gap: 12,
                                                        flexWrap: 'wrap',
                                                    }}
                                                >
                                                    <span>
                                                        <strong>{log.action}</strong> ({log.previous_status || 'NEW'} → {log.new_status}) by {log.actor_type}
                                                        {log.actor_id ? ` #${log.actor_id}` : ''}
                                                        {log.notes ? ` — ${log.notes}` : ''}
                                                    </span>
                                                    <span className="text-muted">
                                                        {new Date(log.created_at).toLocaleString('en-IN')}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
