import { useEffect, useState, useCallback } from 'react';
import {
    AdminReview,
    fetchAdminReviews,
    updateAdminReviewStatus,
    deleteAdminReview,
} from '../services/engagementService';

const STATUS_BADGE: Record<string, { bg: string; color: string }> = {
    PENDING: { bg: '#fef3c7', color: '#92400e' },
    APPROVED: { bg: '#dcfce7', color: '#166534' },
    REJECTED: { bg: '#fee2e2', color: '#991b1b' },
};

function resolveAssetUrl(pathStr?: string | null): string {
    if (!pathStr) return '';
    if (pathStr.startsWith('http')) return pathStr;
    const base = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');
    return `${base}${pathStr}`;
}

export default function ReviewsPage() {
    const [reviews, setReviews] = useState<AdminReview[]>([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('');
    const [search, setSearch] = useState('');
    const [busyId, setBusyId] = useState<number | null>(null);
    const [msg, setMsg] = useState<string>('');

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const data = await fetchAdminReviews({
                limit: 30,
                status: statusFilter || undefined,
                search: search || undefined,
            });
            setReviews(data.items || []);
        } catch {
            setReviews([]);
        } finally {
            setLoading(false);
        }
    }, [statusFilter, search]);

    useEffect(() => {
        load();
    }, [load]);

    async function handleModerate(id: number, status: 'APPROVED' | 'REJECTED') {
        setBusyId(id);
        setMsg('');
        try {
            await updateAdminReviewStatus(id, status);
            setMsg(`Review #${id} ${status.toLowerCase()}.`);
            await load();
        } finally {
            setBusyId(null);
        }
    }

    async function handleDelete(id: number) {
        if (!window.confirm('Delete this review permanently?')) return;
        setBusyId(id);
        setMsg('');
        try {
            await deleteAdminReview(id);
            setMsg(`Review #${id} deleted.`);
            await load();
        } finally {
            setBusyId(null);
        }
    }

    return (
        <div>
            <div className="admin-page-header">
                <div>
                    <h1 className="text-xl font-semibold">Customer Reviews Moderation</h1>
                    <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                        Approve verified buyer reviews and photo testimonials before publishing to the storefront.
                    </p>
                </div>
            </div>

            {msg && (
                <div className="card mb-4" style={{ padding: '12px 16px', fontSize: 14, color: '#166534' }}>
                    {msg}
                </div>
            )}

            <div className="admin-filter-bar">
                <input
                    type="text"
                    placeholder="Search reviewer, product, comment..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="form-input admin-filter-input"
                />
                <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="form-input admin-filter-select"
                >
                    <option value="">All Statuses</option>
                    <option value="PENDING">PENDING</option>
                    <option value="APPROVED">APPROVED</option>
                    <option value="REJECTED">REJECTED</option>
                </select>
            </div>

            {loading ? (
                <div className="card">Loading reviews...</div>
            ) : reviews.length === 0 ? (
                <div className="card text-muted">No customer reviews match the current filter.</div>
            ) : (
                <div style={{ display: 'grid', gap: '16px' }}>
                    {reviews.map((rev) => {
                        const badge = STATUS_BADGE[rev.status] || { bg: '#e5e7eb', color: '#374151' };
                        return (
                            <div key={rev.id} className="card" style={{ display: 'grid', gap: '12px' }}>
                                <div className="admin-wrap-row">
                                    <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                                        <div style={{ fontWeight: 700, fontSize: '1rem' }}>
                                            {rev.product_name} · {'★'.repeat(rev.rating)}
                                            {'☆'.repeat(Math.max(0, 5 - rev.rating))}
                                        </div>
                                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', overflowWrap: 'anywhere' }}>
                                            By <strong>{rev.reviewer_name}</strong> ({rev.reviewer_email})
                                            {rev.reviewer_location ? ` · ${rev.reviewer_location}` : ''}
                                            {Boolean(rev.is_verified_buyer) && ' · ✅ Verified Buyer'}
                                        </div>
                                    </div>
                                    <span
                                        style={{
                                            padding: '4px 10px',
                                            borderRadius: 999,
                                            fontSize: 12,
                                            fontWeight: 700,
                                            background: badge.bg,
                                            color: badge.color,
                                        }}
                                    >
                                        {rev.status}
                                    </span>
                                </div>

                                {rev.photo_path && (
                                    <img
                                        src={resolveAssetUrl(rev.photo_path)}
                                        alt={`Review by ${rev.reviewer_name}`}
                                        style={{
                                            maxWidth: '200px',
                                            maxHeight: '150px',
                                            objectFit: 'cover',
                                            borderRadius: '8px',
                                            border: '1px solid var(--border-color)',
                                        }}
                                    />
                                )}

                                {rev.title && <div style={{ fontWeight: 600 }}>{rev.title}</div>}
                                <p style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>{rev.comment}</p>

                                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                    {rev.status !== 'APPROVED' && (
                                        <button
                                            type="button"
                                            disabled={busyId === rev.id}
                                            onClick={() => handleModerate(rev.id, 'APPROVED')}
                                            className="btn btn-primary"
                                            style={{ fontSize: '0.82rem', padding: '6px 14px' }}
                                        >
                                            Approve
                                        </button>
                                    )}
                                    {rev.status !== 'REJECTED' && (
                                        <button
                                            type="button"
                                            disabled={busyId === rev.id}
                                            onClick={() => handleModerate(rev.id, 'REJECTED')}
                                            className="btn btn-secondary"
                                            style={{ fontSize: '0.82rem', padding: '6px 14px' }}
                                        >
                                            Reject
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        disabled={busyId === rev.id}
                                        onClick={() => handleDelete(rev.id)}
                                        className="btn btn-secondary"
                                        style={{ fontSize: '0.82rem', padding: '6px 14px', color: 'var(--danger)' }}
                                    >
                                        Delete
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
