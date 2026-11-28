import { useState, useEffect } from 'react';
import {
    type Announcement,
    type AnnouncementBarStyle,
    fetchAnnouncements,
    updateAnnouncementBarStyle,
    createAnnouncement,
    updateAnnouncement,
    deleteAnnouncement,
} from '../services/announcementService';
import { Edit2, Trash2, Link as LinkIcon, Megaphone, X, Tag, Palette } from 'lucide-react';

const BAR_STYLES: Array<{
    id: AnnouncementBarStyle;
    label: string;
    background: string;
}> = [
    { id: 'charcoal', label: 'Brand Slate', background: '#1F2937' },
    { id: 'violet', label: 'Festive Violet', background: 'linear-gradient(90deg, #5B4CE6, #7C67EF, #5B4CE6)' },
    { id: 'gold', label: 'Royal Gold', background: 'linear-gradient(90deg, #9A6F1E, #C89B3C, #9A6F1E)' },
    { id: 'sage', label: 'Botanical Sage', background: 'linear-gradient(90deg, #2D4A3E, #3E6655, #2D4A3E)' },
];

export default function AnnouncementsPage() {
    const [items, setItems] = useState<Announcement[]>([]);
    const [barStyle, setBarStyle] = useState<AnnouncementBarStyle>('charcoal');
    const [savingTheme, setSavingTheme] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Form modal state
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<Announcement | null>(null);
    const [message, setMessage] = useState('');
    const [linkUrl, setLinkUrl] = useState('');
    const [couponCode, setCouponCode] = useState('');
    const [displayOrder, setDisplayOrder] = useState('1');
    const [isActive, setIsActive] = useState(true);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState('');

    const loadItems = async () => {
        try {
            setLoading(true);
            setError('');
            const data = await fetchAnnouncements();
            setItems(data.items || []);
            setBarStyle(data.bar_style || 'charcoal');
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to load announcements');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadItems();
    }, []);

    const handleThemeChange = async (nextStyle: AnnouncementBarStyle) => {
        setSavingTheme(true);
        const prev = barStyle;
        setBarStyle(nextStyle);
        try {
            await updateAnnouncementBarStyle(nextStyle);
        } catch (err: any) {
            setBarStyle(prev);
            alert(err.response?.data?.message || 'Failed to update bar theme');
        } finally {
            setSavingTheme(false);
        }
    };

    const nextOrder = items.length > 0 ? Math.max(...items.map((i) => i.display_order || 0)) + 1 : 1;

    const openAddModal = () => {
        setEditingItem(null);
        setMessage('');
        setLinkUrl('');
        setCouponCode('');
        setDisplayOrder(String(nextOrder));
        setIsActive(true);
        setFormError('');
        setIsModalOpen(true);
    };

    const openEditModal = (item: Announcement) => {
        setEditingItem(item);
        setMessage(item.message);
        setLinkUrl(item.link_url || '');
        setCouponCode(item.coupon_code || '');
        setDisplayOrder(String(item.display_order ?? 1));
        setIsActive(Boolean(item.is_active));
        setFormError('');
        setIsModalOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError('');
        if (!message.trim() || message.trim().length < 2) {
            setFormError('Please enter announcement text (at least 2 characters).');
            return;
        }
        setSaving(true);
        try {
            const payload = {
                message: message.trim(),
                link_url: linkUrl.trim() || null,
                coupon_code: couponCode.trim() ? couponCode.trim().toUpperCase() : null,
                display_order: Math.max(0, parseInt(displayOrder, 10) || 1),
                is_active: isActive,
            };
            if (editingItem) {
                await updateAnnouncement(editingItem.id, payload);
            } else {
                await createAnnouncement(payload);
            }
            setIsModalOpen(false);
            loadItems();
        } catch (err: any) {
            setFormError(err.response?.data?.message || 'Failed to save announcement');
        } finally {
            setSaving(false);
        }
    };

    const handleToggleActive = async (item: Announcement) => {
        try {
            await updateAnnouncement(item.id, { is_active: !item.is_active });
            loadItems();
        } catch (err: any) {
            alert(err.response?.data?.message || 'Failed to update status');
        }
    };

    const handleDelete = async (item: Announcement) => {
        if (!confirm(`Delete announcement "${item.message}"?`)) return;
        try {
            await deleteAnnouncement(item.id);
            loadItems();
        } catch (err: any) {
            alert(err.response?.data?.message || 'Failed to delete announcement');
        }
    };

    const activePreviewBg = BAR_STYLES.find((s) => s.id === barStyle)?.background || '#1F2937';

    return (
        <div>
            <div className="admin-page-header">
                <div>
                    <h1 className="text-xl font-semibold m-0">Top Announcements &amp; Offers</h1>
                    <p className="text-muted" style={{ fontSize: '0.875rem', marginTop: 4 }}>
                        Manage the scrolling storefront banner, attach click-to-copy coupon codes, or pick a bar theme.
                    </p>
                </div>
                <button onClick={openAddModal} className="btn btn-primary">
                    + Add Announcement
                </button>
            </div>

            {/* Bar Theme Selector + Live Preview */}
            <div className="card" style={{ padding: '16px', marginBottom: '20px', display: 'grid', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: 600, fontSize: '0.9rem' }}>
                        <Palette size={16} color="var(--primary)" />
                        Banner Color Theme {savingTheme ? '(Saving...)' : ''}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {BAR_STYLES.map((styleOpt) => (
                            <button
                                key={styleOpt.id}
                                type="button"
                                onClick={() => handleThemeChange(styleOpt.id)}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    padding: '6px 12px',
                                    borderRadius: '999px',
                                    fontSize: '12px',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    border: barStyle === styleOpt.id ? '2px solid var(--primary)' : '1px solid var(--border-color)',
                                    background: 'var(--bg-surface)',
                                    color: 'var(--text-primary)',
                                }}
                            >
                                <span
                                    style={{
                                        width: '14px',
                                        height: '14px',
                                        borderRadius: '50%',
                                        background: styleOpt.background,
                                        display: 'inline-block',
                                    }}
                                />
                                {styleOpt.label}
                            </button>
                        ))}
                    </div>
                </div>
                <div
                    style={{
                        background: activePreviewBg,
                        color: '#fff',
                        padding: '8px 14px',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: 500,
                        textAlign: 'center',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                    }}
                >
                    ✨ Preview: {items.find((i) => i.is_active)?.message || 'No active announcement selected'}
                    {items.find((i) => i.is_active)?.coupon_code ? `  [ ${items.find((i) => i.is_active)?.coupon_code} ]` : ''}
                </div>
            </div>

            {error && <div style={{ color: '#ef4444', marginBottom: '16px' }}>{error}</div>}

            {/* Mobile Cards */}
            <div className="admin-mobile-only">
                {loading ? (
                    <div className="card" style={{ textAlign: 'center' }}>Loading...</div>
                ) : items.length === 0 ? (
                    <div className="card text-muted" style={{ textAlign: 'center' }}>
                        No announcements configured. Click &ldquo;+ Add Announcement&rdquo; to show the top bar.
                    </div>
                ) : (
                    items.map((item) => (
                        <div key={item.id} className="card" style={{ padding: '14px', display: 'grid', gap: '10px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                                <div className="font-semibold" style={{ fontSize: '0.9rem', lineHeight: 1.4 }}>
                                    {item.message}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleToggleActive(item)}
                                    className={`badge ${item.is_active ? 'badge-success' : 'badge-neutral'}`}
                                    style={{ border: 'none', cursor: 'pointer', flexShrink: 0 }}
                                >
                                    {item.is_active ? 'Active' : 'Hidden'}
                                </button>
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '8px', fontSize: '12px' }} className="text-muted">
                                <span>{item.coupon_code ? `Coupon: ${item.coupon_code}` : item.link_url ? `Link: ${item.link_url}` : 'No coupon/link'}</span>
                                <span>Order #{item.display_order}</span>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
                                <button
                                    type="button"
                                    onClick={() => openEditModal(item)}
                                    className="btn btn-outline"
                                    style={{ padding: '6px 10px', fontSize: '12px', color: '#3b82f6' }}
                                >
                                    <Edit2 size={14} /> Edit
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDelete(item)}
                                    className="btn btn-outline"
                                    style={{ padding: '6px 10px', fontSize: '12px', color: 'var(--danger)' }}
                                >
                                    <Trash2 size={14} /> Delete
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Desktop Table */}
            <div className="table-container admin-desktop-only">
                <table className="table table-compact">
                    <thead>
                        <tr>
                            <th>Announcement Message</th>
                            <th>Coupon Code</th>
                            <th>Optional Link</th>
                            <th>Order</th>
                            <th>Status</th>
                            <th style={{ textAlign: 'right' }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan={6} style={{ textAlign: 'center' }}>Loading...</td>
                            </tr>
                        ) : items.length === 0 ? (
                            <tr>
                                <td colSpan={6} style={{ textAlign: 'center' }} className="text-muted">
                                    No announcements configured. Click &ldquo;+ Add Announcement&rdquo; to publish one.
                                </td>
                            </tr>
                        ) : (
                            items.map((item) => (
                                <tr key={item.id}>
                                    <td>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <Megaphone size={16} color="var(--primary)" style={{ flexShrink: 0 }} />
                                            <span className="font-semibold">{item.message}</span>
                                        </div>
                                    </td>
                                    <td>
                                        {item.coupon_code ? (
                                            <span className="badge badge-info" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: 'monospace' }}>
                                                <Tag size={12} /> {item.coupon_code}
                                            </span>
                                        ) : (
                                            <span className="text-muted" style={{ fontSize: '0.82rem' }}>—</span>
                                        )}
                                    </td>
                                    <td>
                                        {item.link_url ? (
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.82rem' }} className="text-muted">
                                                <LinkIcon size={13} /> {item.link_url}
                                            </span>
                                        ) : (
                                            <span className="text-muted" style={{ fontSize: '0.82rem' }}>—</span>
                                        )}
                                    </td>
                                    <td>#{item.display_order}</td>
                                    <td>
                                        <button
                                            type="button"
                                            onClick={() => handleToggleActive(item)}
                                            className={`badge ${item.is_active ? 'badge-success' : 'badge-neutral'}`}
                                            style={{ border: 'none', cursor: 'pointer' }}
                                            title="Click to toggle Active / Hidden"
                                        >
                                            {item.is_active ? 'Active' : 'Hidden'}
                                        </button>
                                    </td>
                                    <td style={{ textAlign: 'right' }}>
                                        <div style={{ display: 'inline-flex', gap: '8px' }}>
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(item)}
                                                className="btn btn-outline"
                                                style={{ padding: '6px 10px', fontSize: '12px', color: '#3b82f6' }}
                                            >
                                                <Edit2 size={14} /> Edit
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(item)}
                                                className="btn btn-outline"
                                                style={{ padding: '6px 10px', fontSize: '12px', color: 'var(--danger)' }}
                                            >
                                                <Trash2 size={14} /> Delete
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Add / Edit Modal */}
            {isModalOpen && (
                <div
                    className="modal-backdrop"
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(15, 23, 42, 0.55)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '16px',
                        zIndex: 1000,
                    }}
                >
                    <div
                        className="card"
                        style={{
                            width: '100%',
                            maxWidth: '480px',
                            padding: '24px',
                            position: 'relative',
                        }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                            <h2 style={{ fontSize: '1.1rem', fontWeight: 600, margin: 0 }}>
                                {editingItem ? 'Edit Announcement' : 'Add Announcement'}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                                aria-label="Close modal"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {formError && (
                            <div style={{ color: '#ef4444', fontSize: '0.85rem', marginBottom: '12px' }}>
                                {formError}
                            </div>
                        )}

                        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '14px' }}>
                            <div>
                                <label className="form-label">Announcement Text *</label>
                                <input
                                    type="text"
                                    required
                                    maxLength={255}
                                    value={message}
                                    onChange={(e) => setMessage(e.target.value)}
                                    placeholder="e.g., Festive Sale! Extra 10% OFF at Checkout"
                                    className="form-input"
                                />
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                                <div>
                                    <label className="form-label">Coupon Code (Optional)</label>
                                    <input
                                        type="text"
                                        maxLength={50}
                                        value={couponCode}
                                        onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                                        placeholder="e.g., HOOKS10"
                                        className="form-input"
                                        style={{ textTransform: 'uppercase' }}
                                    />
                                </div>
                                <div>
                                    <label className="form-label">Link Path (Optional)</label>
                                    <input
                                        type="text"
                                        maxLength={500}
                                        value={linkUrl}
                                        onChange={(e) => setLinkUrl(e.target.value)}
                                        placeholder="e.g., /shop"
                                        className="form-input"
                                    />
                                </div>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', alignItems: 'center' }}>
                                <div>
                                    <label className="form-label">Display Order</label>
                                    <input
                                        type="number"
                                        min={0}
                                        max={999}
                                        value={displayOrder}
                                        onChange={(e) => setDisplayOrder(e.target.value)}
                                        className="form-input"
                                    />
                                </div>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '20px', cursor: 'pointer', fontSize: '0.9rem' }}>
                                    <input
                                        type="checkbox"
                                        checked={isActive}
                                        onChange={(e) => setIsActive(e.target.checked)}
                                    />
                                    Show on Storefront
                                </label>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="btn btn-outline"
                                >
                                    Cancel
                                </button>
                                <button type="submit" disabled={saving} className="btn btn-primary">
                                    {saving ? 'Saving...' : editingItem ? 'Save Changes' : 'Add Announcement'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
