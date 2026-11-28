import { useEffect, useState, useCallback } from 'react';
import {
    AdminInquiry,
    fetchAdminInquiries,
    updateAdminInquiryStatus,
} from '../services/engagementService';

const STATUS_STYLE: Record<string, { bg: string; color: string }> = {
    NEW: { bg: '#fef3c7', color: '#92400e' },
    IN_PROGRESS: { bg: '#dbeafe', color: '#1e40af' },
    QUOTED: { bg: '#f3e8ff', color: '#6b21a8' },
    CLOSED: { bg: '#dcfce7', color: '#166534' },
};

export default function InquiriesPage() {
    const [inquiries, setInquiries] = useState<AdminInquiry[]>([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('');
    const [busyId, setBusyId] = useState<number | null>(null);
    const [notesDraft, setNotesDraft] = useState<Record<number, string>>({});

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const data = await fetchAdminInquiries({
                limit: 30,
                status: statusFilter || undefined,
            });
            setInquiries(data.items || []);
        } catch {
            setInquiries([]);
        } finally {
            setLoading(false);
        }
    }, [statusFilter]);

    useEffect(() => {
        load();
    }, [load]);

    async function handleStatusUpdate(
        inquiry: AdminInquiry,
        status: 'NEW' | 'IN_PROGRESS' | 'QUOTED' | 'CLOSED'
    ) {
        setBusyId(inquiry.id);
        try {
            const notes = notesDraft[inquiry.id] !== undefined ? notesDraft[inquiry.id] : inquiry.admin_notes || '';
            await updateAdminInquiryStatus(inquiry.id, status, notes);
            await load();
        } finally {
            setBusyId(null);
        }
    }

    return (
        <div>
            <div className="admin-page-header">
                <div>
                    <h1 className="text-xl font-semibold">Custom &amp; Bulk Order Inquiries</h1>
                    <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                        Manage wedding favours, event hampers, and bespoke crochet quote requests.
                    </p>
                </div>
                <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="form-input admin-filter-select"
                >
                    <option value="">All Statuses</option>
                    <option value="NEW">NEW</option>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="QUOTED">QUOTED</option>
                    <option value="CLOSED">CLOSED</option>
                </select>
            </div>

            {loading ? (
                <div className="card">Loading inquiries...</div>
            ) : inquiries.length === 0 ? (
                <div className="card text-muted">No custom or bulk inquiries found.</div>
            ) : (
                <div style={{ display: 'grid', gap: '16px' }}>
                    {inquiries.map((inq) => {
                        const badge = STATUS_STYLE[inq.status] || { bg: '#e5e7eb', color: '#374151' };
                        return (
                            <div key={inq.id} className="card" style={{ display: 'grid', gap: '12px' }}>
                                <div className="admin-wrap-row">
                                    <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                                        <div style={{ fontWeight: 700, fontSize: '1rem' }}>
                                            {inq.name} · {inq.estimated_quantity} pcs
                                        </div>
                                        <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', overflowWrap: 'anywhere' }}>
                                            {inq.email} · {inq.phone}
                                            {inq.occasion ? ` · ${inq.occasion}` : ''}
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
                                        {inq.status}
                                    </span>
                                </div>

                                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                                    <strong>Interest:</strong> {inq.product_interest || 'Custom Crochet'} ·{' '}
                                    <strong>Budget:</strong> {inq.budget_range || 'Flexible'} ·{' '}
                                    <strong>Target Date:</strong> {inq.needed_by_date || 'Flexible'}
                                </div>

                                <div
                                    style={{
                                        padding: '12px',
                                        borderRadius: '8px',
                                        background: 'var(--bg-body)',
                                        fontSize: '0.88rem',
                                        whiteSpace: 'pre-wrap',
                                    }}
                                >
                                    {inq.notes}
                                </div>

                                <div className="admin-filter-bar" style={{ marginBottom: 0 }}>
                                    <input
                                        type="text"
                                        placeholder="Studio internal notes / quote details..."
                                        value={notesDraft[inq.id] !== undefined ? notesDraft[inq.id] : inq.admin_notes || ''}
                                        onChange={(e) => setNotesDraft((prev) => ({ ...prev, [inq.id]: e.target.value }))}
                                        className="form-input admin-filter-input"
                                    />
                                    <select
                                        value={inq.status}
                                        disabled={busyId === inq.id}
                                        onChange={(e) =>
                                            handleStatusUpdate(
                                                inq,
                                                e.target.value as 'NEW' | 'IN_PROGRESS' | 'QUOTED' | 'CLOSED'
                                            )
                                        }
                                        className="form-input admin-filter-select"
                                    >
                                        <option value="NEW">NEW</option>
                                        <option value="IN_PROGRESS">IN_PROGRESS</option>
                                        <option value="QUOTED">QUOTED</option>
                                        <option value="CLOSED">CLOSED</option>
                                    </select>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
