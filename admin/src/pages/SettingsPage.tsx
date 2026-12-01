import { useState, useEffect, useMemo } from 'react';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import api, { resolveAdminAssetUrl } from '../services/api';
import { useAdminAuth } from '../hooks/useAdminAuth';
import {
    fetchUpiSettings,
    updateUpiSettings,
    uploadAndInspectMerchantQr,
    inspectMerchantUpiUri,
    type ParsedUpiQrAnalysis,
} from '../services/paymentService';

const PREVIEW_VPA_REGEX = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;

async function decodeQrFileInBrowser(file: File): Promise<string | undefined> {
    try {
        const bitmap = await createImageBitmap(file);
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return undefined;
        ctx.drawImage(bitmap, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'attemptBoth',
        });
        return decoded?.data?.trim() || undefined;
    } catch {
        return undefined;
    }
}

function buildPreviewUpiUri(upiId: string, businessName: string, merchantCode: string): string | null {
    const cleanVpa = upiId.trim();
    if (!PREVIEW_VPA_REGEX.test(cleanVpa)) return null;
    const cleanName = businessName.trim() || 'Hooks & Knots';
    const parts = [
        `pa=${cleanVpa}`,
        `pn=${encodeURIComponent(cleanName)}`,
    ];
    if (/^[a-zA-Z0-9]{4,12}$/.test(merchantCode.trim())) {
        parts.push(`mc=${encodeURIComponent(merchantCode.trim())}`);
    }
    parts.push('tr=TESTPREVIEW499');
    parts.push(`tn=${encodeURIComponent('Test Order Preview')}`);
    parts.push('am=499.00');
    parts.push('cu=INR');
    return `upi://pay?${parts.join('&')}`;
}

export default function SettingsPage() {
    const { admin } = useAdminAuth();

    // Profile State
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [email, setEmail] = useState('');
    const [theme, setTheme] = useState('system');
    const [profileStatus, setProfileStatus] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
    const [savingProfile, setSavingProfile] = useState(false);

    // UPI & Notification Settings State
    const [upiId, setUpiId] = useState('');
    const [upiBusinessName, setUpiBusinessName] = useState('Hooks & Knots');
    const [upiMerchantCode, setUpiMerchantCode] = useState('');
    const [upiQrImageUrl, setUpiQrImageUrl] = useState('');
    const [ownerAlertEmail, setOwnerAlertEmail] = useState('');
    const [ownerWebhookUrl, setOwnerWebhookUrl] = useState('');
    const [upiStatus, setUpiStatus] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
    const [savingUpi, setSavingUpi] = useState(false);
    const [inspectingQr, setInspectingQr] = useState(false);
    const [autoActivateQr, setAutoActivateQr] = useState(true);
    const [isDraggingQr, setIsDraggingQr] = useState(false);
    const [pastedUpiUri, setPastedUpiUri] = useState('');
    const [qrAnalysis, setQrAnalysis] = useState<ParsedUpiQrAnalysis | null>(null);
    const [qrInspectNote, setQrInspectNote] = useState('');
    const [previewQrDataUrl, setPreviewQrDataUrl] = useState<string | null>(null);

    // Password State
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [passwordStatus, setPasswordStatus] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
    const [savingPassword, setSavingPassword] = useState(false);

    useEffect(() => {
        if (admin) {
            setFirstName(admin.first_name || '');
            setLastName(admin.last_name || '');
            setEmail(admin.email || '');
            setTheme(admin.theme || 'system');
        }
    }, [admin]);

    useEffect(() => {
        fetchUpiSettings()
            .then((s) => {
                setUpiId(s.upi_id || '');
                setUpiBusinessName(s.upi_business_name || 'Hooks & Knots');
                setUpiMerchantCode(s.upi_merchant_code || '');
                setUpiQrImageUrl(s.upi_qr_image_url || '');
                setOwnerAlertEmail(s.owner_alert_email || '');
                setOwnerWebhookUrl(s.owner_webhook_url || '');
            })
            .catch(() => {});
    }, []);

    const previewUri = useMemo(
        () => buildPreviewUpiUri(upiId, upiBusinessName, upiMerchantCode),
        [upiId, upiBusinessName, upiMerchantCode]
    );

    useEffect(() => {
        let cancelled = false;
        if (!previewUri) {
            setPreviewQrDataUrl(null);
            return;
        }
        QRCode.toDataURL(previewUri, { width: 220, margin: 2, errorCorrectionLevel: 'M' })
            .then((url) => {
                if (!cancelled) setPreviewQrDataUrl(url);
            })
            .catch(() => {
                if (!cancelled) setPreviewQrDataUrl(null);
            });
        return () => {
            cancelled = true;
        };
    }, [previewUri]);

    async function persistUpiSettings(overrides?: {
        upi_id?: string;
        upi_business_name?: string;
        upi_merchant_code?: string;
        upi_qr_image_url?: string;
    }, customSuccessMsg?: string) {
        setSavingUpi(true);
        setUpiStatus(null);
        try {
            const updated = await updateUpiSettings({
                upi_id: (overrides?.upi_id ?? upiId).trim(),
                upi_business_name: (overrides?.upi_business_name ?? upiBusinessName).trim() || 'Hooks & Knots',
                upi_merchant_code: (overrides?.upi_merchant_code ?? upiMerchantCode).trim(),
                upi_qr_image_url: (overrides?.upi_qr_image_url ?? upiQrImageUrl).trim(),
                owner_alert_email: ownerAlertEmail.trim(),
                owner_webhook_url: ownerWebhookUrl.trim(),
            });
            setUpiId(updated.upi_id);
            setUpiBusinessName(updated.upi_business_name);
            setUpiMerchantCode(updated.upi_merchant_code || '');
            setUpiQrImageUrl(updated.upi_qr_image_url);
            setOwnerAlertEmail(updated.owner_alert_email || '');
            setOwnerWebhookUrl(updated.owner_webhook_url || '');
            setUpiStatus({
                type: 'success',
                msg: customSuccessMsg || 'UPI payment & instant alert settings saved.',
            });
        } catch (err: any) {
            setUpiStatus({ type: 'error', msg: err.response?.data?.message || 'Failed to update UPI settings.' });
        } finally {
            setSavingUpi(false);
        }
    }

    async function processQrFile(file: File) {
        setInspectingQr(true);
        setUpiStatus(null);
        setQrInspectNote('');
        try {
            const clientUri = await decodeQrFileInBrowser(file);
            const result = await uploadAndInspectMerchantQr(file, clientUri);
            setUpiQrImageUrl(result.qr_image_url);
            setQrAnalysis(result.analysis);
            setQrInspectNote(result.message);

            if (result.analysis?.valid && result.analysis.isSafeIdentitySource) {
                const nextVpa = result.analysis.upiId;
                const nextMc = result.analysis.merchantCode || '';
                const nextName = upiBusinessName.trim() || result.analysis.businessName || 'Hooks & Knots';
                setUpiId(nextVpa);
                setUpiMerchantCode(nextMc);

                if (autoActivateQr) {
                    await persistUpiSettings(
                        {
                            upi_id: nextVpa,
                            upi_business_name: nextName,
                            upi_merchant_code: nextMc,
                            upi_qr_image_url: result.qr_image_url,
                        },
                        `New UPI QR extracted and activated! Storefront checkout now pays to ${nextVpa}.`
                    );
                }
            }
        } catch (err: any) {
            setUpiStatus({
                type: 'error',
                msg: err.response?.data?.message || 'Failed to upload and inspect QR image.',
            });
        } finally {
            setInspectingQr(false);
        }
    }

    async function handleQrImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        await processQrFile(file);
    }

    async function handleQrDrop(e: React.DragEvent<HTMLDivElement>) {
        e.preventDefault();
        setIsDraggingQr(false);
        const file = e.dataTransfer.files?.[0];
        if (file && file.type.startsWith('image/')) {
            await processQrFile(file);
        }
    }

    async function handleQrPaste(e: React.ClipboardEvent<HTMLDivElement>) {
        const items = e.clipboardData?.items;
        if (!items) return;
        for (const item of Array.from(items)) {
            if (item.type.startsWith('image/')) {
                const file = item.getAsFile();
                if (file) {
                    e.preventDefault();
                    await processQrFile(file);
                    return;
                }
            }
        }
    }

    async function handleApplyPastedUri() {
        const trimmed = pastedUpiUri.trim();
        if (!trimmed) return;
        setInspectingQr(true);
        setUpiStatus(null);
        try {
            const analysis = await inspectMerchantUpiUri(trimmed);
            setQrAnalysis(analysis);
            setQrInspectNote(analysis.valid ? 'UPI link verified.' : 'Invalid UPI link.');
            if (analysis.valid && analysis.isSafeIdentitySource) {
                const nextVpa = analysis.upiId;
                const nextMc = analysis.merchantCode || '';
                const nextName = upiBusinessName.trim() || analysis.businessName || 'Hooks & Knots';
                setUpiId(nextVpa);
                setUpiMerchantCode(nextMc);
                if (autoActivateQr) {
                    await persistUpiSettings(
                        {
                            upi_id: nextVpa,
                            upi_business_name: nextName,
                            upi_merchant_code: nextMc,
                        },
                        `UPI URI applied and activated! Storefront checkout now pays to ${nextVpa}.`
                    );
                }
            }
        } catch (err: any) {
            setUpiStatus({ type: 'error', msg: err.response?.data?.message || 'Could not parse UPI URI.' });
        } finally {
            setInspectingQr(false);
        }
    }

    async function handleUpdateUpi(e: React.FormEvent) {
        e.preventDefault();
        await persistUpiSettings();
    }

    async function handleUpdateProfile(e: React.FormEvent) {
        e.preventDefault();
        setSavingProfile(true);
        setProfileStatus(null);
        try {
            await api.put('/admin/profile', {
                first_name: firstName,
                last_name: lastName,
                email: email.trim(),
                theme,
                notifications_enabled: true,
            });
            setProfileStatus({ type: 'success', msg: 'Profile updated successfully.' });
            setTimeout(() => window.location.reload(), 1000);
        } catch (err: any) {
            setProfileStatus({ type: 'error', msg: err.response?.data?.message || 'Failed to update profile.' });
        } finally {
            setSavingProfile(false);
        }
    }

    async function handleChangePassword(e: React.FormEvent) {
        e.preventDefault();
        setSavingPassword(true);
        setPasswordStatus(null);

        if (newPassword !== confirmPassword) {
            setPasswordStatus({ type: 'error', msg: 'New passwords do not match.' });
            setSavingPassword(false);
            return;
        }

        if (newPassword.length < 6) {
            setPasswordStatus({ type: 'error', msg: 'Password must be at least 6 characters.' });
            setSavingPassword(false);
            return;
        }

        try {
            await api.put('/admin/password', {
                current_password: currentPassword,
                new_password: newPassword,
            });
            setPasswordStatus({ type: 'success', msg: 'Password changed successfully.' });
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
        } catch (err: any) {
            setPasswordStatus({ type: 'error', msg: err.response?.data?.message || 'Failed to change password.' });
        } finally {
            setSavingPassword(false);
        }
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div className="mb-4">
                <h2 className="text-xl font-semibold">Settings</h2>
                <p className="text-muted" style={{ fontSize: '0.875rem' }}>
                    Manage UPI checkout settings, account preferences, and security.
                </p>
            </div>

            <div className="card" id="upi-config" onPaste={handleQrPaste}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                    <div>
                        <h3 className="text-lg font-semibold" style={{ margin: 0 }}>UPI Payment Configuration</h3>
                        <p className="text-muted" style={{ fontSize: '0.85rem', margin: '4px 0 0' }}>
                            Drop, paste, or upload any GPay / PhonePe / Paytm QR image to switch your storefront checkout QR in one step.
                        </p>
                    </div>
                    <span
                        className="badge"
                        style={{
                            background: previewUri ? '#dcfce7' : '#fef3c7',
                            color: previewUri ? '#166534' : '#92400e',
                            padding: '6px 12px',
                            fontSize: '0.78rem',
                        }}
                    >
                        {previewUri ? 'Active on Checkout' : 'UPI ID Needed'}
                    </span>
                </div>
                {upiStatus && (
                    <div
                        className="mb-4"
                        style={{
                            padding: '12px',
                            borderRadius: '8px',
                            backgroundColor: upiStatus.type === 'success' ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
                            color: upiStatus.type === 'success' ? 'var(--success)' : 'var(--danger)',
                        }}
                    >
                        {upiStatus.msg}
                    </div>
                )}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px', alignItems: 'start' }}>
                <form onSubmit={handleUpdateUpi} style={{ display: 'grid', gap: '16px' }}>
                    <div
                        onDragOver={(e) => {
                            e.preventDefault();
                            setIsDraggingQr(true);
                        }}
                        onDragLeave={() => setIsDraggingQr(false)}
                        onDrop={handleQrDrop}
                        style={{
                            padding: '16px',
                            borderRadius: '10px',
                            border: isDraggingQr ? '2px dashed var(--primary)' : '2px dashed var(--border-color)',
                            background: isDraggingQr ? 'rgba(79,70,229,0.06)' : 'var(--bg-root)',
                            display: 'grid',
                            gap: '10px',
                            transition: 'all 0.15s ease',
                        }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                            <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>
                                Quick Replace QR (Drag &amp; Drop, Paste Ctrl+V, or Upload)
                            </div>
                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                                <input
                                    type="checkbox"
                                    checked={autoActivateQr}
                                    onChange={(e) => setAutoActivateQr(e.target.checked)}
                                />
                                Auto-activate immediately
                            </label>
                        </div>
                        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>
                            Drop or paste your Google Pay / PhonePe / Paytm QR screenshot here. We extract the VPA (pa), check for fixed amounts, and activate dynamic checkout QRs automatically.
                        </p>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                            <label className="btn btn-primary" style={{ cursor: inspectingQr || savingUpi ? 'wait' : 'pointer', fontSize: '0.82rem' }}>
                                {inspectingQr ? 'Extracting & Saving...' : 'Choose / Replace QR Image'}
                                <input
                                    type="file"
                                    accept="image/png,image/jpeg,image/jpg,image/webp"
                                    onChange={handleQrImageUpload}
                                    disabled={inspectingQr || savingUpi}
                                    style={{ display: 'none' }}
                                />
                            </label>
                            {qrInspectNote && (
                                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{qrInspectNote}</span>
                            )}
                        </div>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', paddingTop: '4px' }}>
                            <input
                                type="text"
                                className="form-input"
                                style={{ flex: '1 1 220px', fontSize: '0.78rem', padding: '7px 10px' }}
                                placeholder="Or paste upi://pay?pa=... link directly"
                                value={pastedUpiUri}
                                onChange={(e) => setPastedUpiUri(e.target.value)}
                            />
                            <button
                                type="button"
                                className="btn btn-outline"
                                style={{ fontSize: '0.78rem', padding: '6px 12px' }}
                                disabled={!pastedUpiUri.trim() || inspectingQr || savingUpi}
                                onClick={handleApplyPastedUri}
                            >
                                Apply Link
                            </button>
                        </div>
                        {qrAnalysis && (
                            <div
                                style={{
                                    padding: '10px 12px',
                                    borderRadius: '8px',
                                    background: qrAnalysis.valid ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)',
                                    border: `1px solid ${qrAnalysis.valid ? 'rgba(16,185,129,0.28)' : 'rgba(239,68,68,0.28)'}`,
                                    fontSize: '0.78rem',
                                    display: 'grid',
                                    gap: '4px',
                                }}
                            >
                                <div>
                                    <strong>Extracted VPA:</strong>{' '}
                                    <span style={{ fontFamily: 'monospace' }}>{qrAnalysis.upiId || 'Not found'}</span>
                                    {qrAnalysis.businessName ? ` • Name: ${qrAnalysis.businessName}` : ''}
                                    {qrAnalysis.merchantCode ? ` • MCC: ${qrAnalysis.merchantCode}` : ''}
                                </div>
                                <div>
                                    <strong>QR Type:</strong>{' '}
                                    {qrAnalysis.hasFixedAmount
                                        ? `Fixed-Amount QR (am=${qrAnalysis.fixedAmount} ${qrAnalysis.currency}) — Extracted VPA only`
                                        : 'Static QR (no fixed amount)'}
                                </div>
                                <div style={{ color: 'var(--text-muted)' }}>{qrAnalysis.explanation}</div>
                                {qrAnalysis.warnings.map((w, idx) => (
                                    <div key={idx} style={{ color: '#b45309' }}>
                                        Note: {w}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="form-group">
                        <label className="form-label">Business Display Name</label>
                        <input
                            type="text"
                            className="form-input"
                            value={upiBusinessName}
                            onChange={(e) => setUpiBusinessName(e.target.value)}
                            required
                        />
                    </div>
                    <div className="admin-grid-2">
                        <div className="form-group">
                            <label className="form-label">Merchant UPI ID (VPA)</label>
                            <input
                                type="text"
                                className="form-input"
                                placeholder="yourname@okaxis"
                                value={upiId}
                                onChange={(e) => setUpiId(e.target.value)}
                            />
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                Used as payee (pa) to generate dynamic, order-specific QRs and UPI intents.
                            </span>
                        </div>
                        <div className="form-group">
                            <label className="form-label">Merchant Code / MCC (Optional)</label>
                            <input
                                type="text"
                                className="form-input"
                                placeholder="e.g., 5999 (if merchant account)"
                                value={upiMerchantCode}
                                onChange={(e) => setUpiMerchantCode(e.target.value)}
                            />
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                Optional 4-digit NPCI merchant category code (mc) when applicable.
                            </span>
                        </div>
                    </div>
                    <div className="form-group">
                        <label className="form-label">Original Merchant QR Image URL (Optional Reference)</label>
                        <input
                            type="text"
                            className="form-input"
                            placeholder="https://... or /uploads/upi/merchant_qr.jpg"
                            value={upiQrImageUrl}
                            onChange={(e) => setUpiQrImageUrl(e.target.value)}
                        />
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            Stored for admin reference only; customer checkout always generates a fresh dynamic QR with the exact server-calculated order total.
                        </span>
                    </div>
                    <div className="form-group">
                        <label className="form-label">Owner Alert Email (Instant Proof Notification)</label>
                        <input
                            type="email"
                            className="form-input"
                            placeholder="owner@hooks-knots.com"
                            value={ownerAlertEmail}
                            onChange={(e) => setOwnerAlertEmail(e.target.value)}
                        />
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            Receives an immediate alert with order &amp; UTR details whenever a customer uploads a payment screenshot.
                        </span>
                    </div>
                    <div className="form-group">
                        <label className="form-label">Instant Alert Webhook URL (Discord / Slack / Telegram Relay)</label>
                        <input
                            type="url"
                            className="form-input"
                            placeholder="https://discord.com/api/webhooks/..."
                            value={ownerWebhookUrl}
                            onChange={(e) => setOwnerWebhookUrl(e.target.value)}
                        />
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            Optional webhook URL notified immediately when a new payment proof arrives.
                        </span>
                    </div>
                    <div>
                        <button type="submit" className="btn btn-primary" disabled={savingUpi}>
                            {savingUpi ? 'Saving...' : 'Save UPI Settings'}
                        </button>
                    </div>
                </form>

                {/* Live Dynamic Checkout QR Preview */}
                <div
                    style={{
                        padding: '16px',
                        borderRadius: '10px',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-root)',
                        display: 'grid',
                        gap: '12px',
                        justifyItems: 'center',
                        textAlign: 'center',
                    }}
                >
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>Live Dynamic Checkout QR Preview</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        Sample ₹499.00 order preview — scan with any UPI app to verify recipient details before customers pay.
                    </div>
                    {previewQrDataUrl ? (
                        <>
                            <div style={{ background: '#ffffff', padding: '12px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                                <img
                                    src={previewQrDataUrl}
                                    alt="Live Dynamic UPI QR Preview"
                                    style={{ width: '190px', height: '190px', display: 'block' }}
                                />
                            </div>
                            <div style={{ fontSize: '0.78rem', display: 'grid', gap: '3px', width: '100%' }}>
                                <div>
                                    <strong>Payee:</strong> {upiBusinessName || 'Hooks & Knots'}
                                </div>
                                <div style={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>{upiId}</div>
                                {upiMerchantCode && <div>MCC: {upiMerchantCode}</div>}
                            </div>
                            <div
                                style={{
                                    width: '100%',
                                    padding: '8px',
                                    borderRadius: '6px',
                                    background: 'var(--bg-card)',
                                    border: '1px solid var(--border-color)',
                                    fontFamily: 'monospace',
                                    fontSize: '0.7rem',
                                    wordBreak: 'break-all',
                                    textAlign: 'left',
                                    color: 'var(--text-secondary)',
                                }}
                            >
                                {previewUri}
                            </div>
                            <button
                                type="button"
                                className="btn btn-outline"
                                disabled={savingUpi || inspectingQr}
                                style={{
                                    fontSize: '0.78rem',
                                    padding: '6px 14px',
                                    borderColor: '#ef4444',
                                    color: '#dc2626',
                                }}
                                onClick={async () => {
                                    setQrAnalysis(null);
                                    setQrInspectNote('');
                                    setPastedUpiUri('');
                                    await persistUpiSettings(
                                        {
                                            upi_id: '',
                                            upi_merchant_code: '',
                                            upi_qr_image_url: '',
                                        },
                                        'Checkout QR & UPI ID removed. Upload a new QR or enter a new UPI ID anytime.'
                                    );
                                }}
                            >
                                Remove Checkout QR &amp; Clear UPI
                            </button>
                        </>
                    ) : (
                        <div style={{ padding: '24px 12px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                            Upload a QR image or enter a valid UPI ID (e.g. <code>yourname@okaxis</code>) to see your live checkout QR preview.
                        </div>
                    )}

                    {upiQrImageUrl && (
                        <div style={{ width: '100%', paddingTop: '10px', borderTop: '1px solid var(--border-color)', display: 'grid', gap: '8px', justifyItems: 'center' }}>
                            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                                Uploaded Original Reference QR
                            </div>
                            <img
                                src={resolveAdminAssetUrl(upiQrImageUrl) || upiQrImageUrl}
                                alt="Uploaded Merchant QR Reference"
                                style={{ maxWidth: '120px', maxHeight: '120px', borderRadius: '8px', border: '1px solid var(--border-color)', objectFit: 'contain', background: '#fff' }}
                            />
                            <button
                                type="button"
                                className="btn btn-outline"
                                style={{ fontSize: '0.74rem', padding: '4px 10px' }}
                                onClick={() => persistUpiSettings({ upi_qr_image_url: '' }, 'Original QR image thumbnail cleared (Merchant UPI ID remains active).')}
                            >
                                Remove Reference Thumbnail Only
                            </button>
                        </div>
                    )}
                </div>
                </div>
            </div>

            <div className="card">
                <h3 className="text-lg font-semibold mb-4">Profile &amp; Preferences</h3>
                {profileStatus && (
                    <div
                        className="mb-4"
                        style={{
                            padding: '12px',
                            borderRadius: '8px',
                            backgroundColor: profileStatus.type === 'success' ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
                            color: profileStatus.type === 'success' ? 'var(--success)' : 'var(--danger)',
                        }}
                    >
                        {profileStatus.msg}
                    </div>
                )}
                <form onSubmit={handleUpdateProfile} style={{ display: 'grid', gap: '16px', maxWidth: '600px' }}>
                    <div className="admin-grid-2">
                        <div className="form-group">
                            <label className="form-label">First Name</label>
                            <input type="text" className="form-input" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Last Name</label>
                            <input type="text" className="form-input" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
                        </div>
                    </div>

                    <div className="form-group">
                        <label className="form-label">Email Address</label>
                        <input
                            type="email"
                            className="form-input"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            Used to log in to the Admin Dashboard.
                        </span>
                    </div>

                    <div className="form-group">
                        <label className="form-label">Theme Preference</label>
                        <select className="form-input" value={theme} onChange={(e) => setTheme(e.target.value)}>
                            <option value="light">Light Mode</option>
                            <option value="dark">Dark Mode</option>
                            <option value="system">System Default</option>
                        </select>
                    </div>

                    <div className="mt-4">
                        <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                            {savingProfile ? 'Saving...' : 'Save Preferences'}
                        </button>
                    </div>
                </form>
            </div>

            <div className="card">
                <h3 className="text-lg font-semibold mb-4">Security</h3>
                {passwordStatus && (
                    <div
                        className="mb-4"
                        style={{
                            padding: '12px',
                            borderRadius: '8px',
                            backgroundColor: passwordStatus.type === 'success' ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
                            color: passwordStatus.type === 'success' ? 'var(--success)' : 'var(--danger)',
                        }}
                    >
                        {passwordStatus.msg}
                    </div>
                )}
                <form onSubmit={handleChangePassword} style={{ display: 'grid', gap: '16px', maxWidth: '600px' }}>
                    <div className="form-group">
                        <label className="form-label">Current Password</label>
                        <input type="password" className="form-input" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
                    </div>

                    <div className="admin-grid-2">
                        <div className="form-group">
                            <label className="form-label">New Password</label>
                            <input type="password" className="form-input" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Confirm New Password</label>
                            <input type="password" className="form-input" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
                        </div>
                    </div>

                    <div className="mt-4">
                        <button type="submit" className="btn btn-danger" disabled={savingPassword}>
                            {savingPassword ? 'Updating...' : 'Update Password'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
