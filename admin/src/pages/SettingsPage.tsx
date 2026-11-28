import { useState, useEffect } from 'react';
import api from '../services/api';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { fetchUpiSettings, updateUpiSettings } from '../services/paymentService';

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
    const [upiQrImageUrl, setUpiQrImageUrl] = useState('');
    const [ownerAlertEmail, setOwnerAlertEmail] = useState('');
    const [ownerWebhookUrl, setOwnerWebhookUrl] = useState('');
    const [upiStatus, setUpiStatus] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
    const [savingUpi, setSavingUpi] = useState(false);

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
                setUpiQrImageUrl(s.upi_qr_image_url || '');
                setOwnerAlertEmail(s.owner_alert_email || '');
                setOwnerWebhookUrl(s.owner_webhook_url || '');
            })
            .catch(() => {});
    }, []);

    async function handleUpdateUpi(e: React.FormEvent) {
        e.preventDefault();
        setSavingUpi(true);
        setUpiStatus(null);
        try {
            const updated = await updateUpiSettings({
                upi_id: upiId.trim(),
                upi_business_name: upiBusinessName.trim() || 'Hooks & Knots',
                upi_qr_image_url: upiQrImageUrl.trim(),
                owner_alert_email: ownerAlertEmail.trim(),
                owner_webhook_url: ownerWebhookUrl.trim(),
            });
            setUpiId(updated.upi_id);
            setUpiBusinessName(updated.upi_business_name);
            setUpiQrImageUrl(updated.upi_qr_image_url);
            setOwnerAlertEmail(updated.owner_alert_email || '');
            setOwnerWebhookUrl(updated.owner_webhook_url || '');
            setUpiStatus({ type: 'success', msg: 'UPI payment & instant alert settings saved.' });
        } catch (err: any) {
            setUpiStatus({ type: 'error', msg: err.response?.data?.message || 'Failed to update UPI settings.' });
        } finally {
            setSavingUpi(false);
        }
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

            <div className="card">
                <h3 className="text-lg font-semibold mb-4">UPI Payment Configuration</h3>
                <p className="text-muted mb-4" style={{ fontSize: '0.875rem' }}>
                    Configure your business UPI ID and display name used to generate amount-specific QR codes during customer checkout.
                </p>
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
                <form onSubmit={handleUpdateUpi} style={{ display: 'grid', gap: '16px', maxWidth: '600px' }}>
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
                            When set, an amount-specific UPI QR code is generated dynamically for every order.
                        </span>
                    </div>
                    <div className="form-group">
                        <label className="form-label">Custom Static QR Image URL (Optional Fallback)</label>
                        <input
                            type="text"
                            className="form-input"
                            placeholder="https://... or /images/upi-qr.png"
                            value={upiQrImageUrl}
                            onChange={(e) => setUpiQrImageUrl(e.target.value)}
                        />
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
