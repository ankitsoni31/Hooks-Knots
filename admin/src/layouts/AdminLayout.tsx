import { useState, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { logout } from '../services/authService';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { Menu, X } from 'lucide-react';

const navItems = [
    { label: 'Dashboard', path: '/dashboard', icon: '📊' },
    { label: 'Products', path: '/products', icon: '📦' },
    { label: 'Categories', path: '/categories', icon: '📁' },
    { label: 'Coupons', path: '/coupons', icon: '🎟️' },
    { label: 'Orders', path: '/orders', icon: '🛒' },
    { label: 'Customers', path: '/customers', icon: '👥' },
    { label: 'Payments', path: '/payments', icon: '💳' },
    { label: 'Reviews', path: '/reviews', icon: '⭐' },
    { label: 'Instagram', path: '/instagram', icon: '📸' },
    { label: 'Announcements', path: '/announcements', icon: '📢' },
    { label: 'Bulk Inquiries', path: '/inquiries', icon: '🧶' },
];

interface Props {
    children: React.ReactNode;
}

function AdminLayout({ children }: Props) {
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const { admin } = useAdminAuth();
    const navigate = useNavigate();
    const location = useLocation();

    useEffect(() => {
        if (admin?.theme === 'dark') {
            document.documentElement.classList.add('dark');
        } else if (admin?.theme === 'light') {
            document.documentElement.classList.remove('dark');
        } else {
            if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
                document.documentElement.classList.add('dark');
            } else {
                document.documentElement.classList.remove('dark');
            }
        }
    }, [admin?.theme]);

    // Close mobile drawer whenever navigating to a new route
    useEffect(() => {
        setMobileMenuOpen(false);
    }, [location.pathname]);

    async function handleLogout() {
        try {
            await logout();
        } finally {
            navigate('/login', { replace: true });
            window.location.reload();
        }
    }

    const handleToggleSidebar = () => {
        if (window.innerWidth <= 768) {
            setMobileMenuOpen((prev) => !prev);
        } else {
            setSidebarOpen((prev) => !prev);
        }
    };

    const pageTitle =
        navItems.find((i) => location.pathname.startsWith(i.path))?.label ||
        (location.pathname === '/settings' ? 'Settings' : 'Admin Panel');

    const showLabels = sidebarOpen || mobileMenuOpen;

    return (
        <div className="admin-shell">
            {/* Mobile backdrop */}
            <div
                className={`admin-sidebar-backdrop ${mobileMenuOpen ? 'is-visible' : ''}`}
                onClick={() => setMobileMenuOpen(false)}
            />

            {/* Sidebar */}
            <aside
                className={`admin-sidebar ${!sidebarOpen ? 'is-collapsed' : ''} ${
                    mobileMenuOpen ? 'is-mobile-open' : ''
                }`}
            >
                <div
                    style={{
                        height: '64px',
                        display: 'flex',
                        alignItems: 'center',
                        padding: '0 20px',
                        borderBottom: '1px solid var(--border-sidebar)',
                        gap: '12px',
                    }}
                >
                    <div
                        style={{
                            width: '32px',
                            height: '32px',
                            flexShrink: 0,
                            borderRadius: '8px',
                            background: 'var(--primary)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#fff',
                            fontWeight: 'bold',
                        }}
                    >
                        H
                    </div>
                    {showLabels && (
                        <span style={{ color: '#fff', fontWeight: '600', fontSize: '1.1rem', whiteSpace: 'nowrap' }}>
                            Hooks &amp; Knots
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={() => setMobileMenuOpen(false)}
                        className="admin-mobile-close"
                        aria-label="Close navigation menu"
                    >
                        <X size={20} />
                    </button>
                </div>

                <nav
                    style={{
                        flex: 1,
                        padding: '20px 12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                        overflowY: 'auto',
                    }}
                >
                    {navItems.map((item) => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            onClick={() => setMobileMenuOpen(false)}
                            style={({ isActive }) => ({
                                display: 'flex',
                                alignItems: 'center',
                                gap: '12px',
                                padding: '10px 12px',
                                borderRadius: 'var(--radius-md)',
                                color: isActive ? 'var(--text-sidebar-active)' : 'var(--text-sidebar)',
                                backgroundColor: isActive ? 'var(--primary)' : 'transparent',
                                textDecoration: 'none',
                                fontWeight: isActive ? '500' : '400',
                                transition: 'all 0.2s',
                                whiteSpace: 'nowrap',
                            })}
                        >
                            <span style={{ fontSize: '1.2rem' }}>{item.icon}</span>
                            {showLabels && <span>{item.label}</span>}
                        </NavLink>
                    ))}
                    <div style={{ marginTop: 'auto', paddingTop: '20px', borderTop: '1px solid var(--border-sidebar)' }}>
                        <NavLink
                            to="/settings"
                            onClick={() => setMobileMenuOpen(false)}
                            style={({ isActive }) => ({
                                display: 'flex',
                                alignItems: 'center',
                                gap: '12px',
                                padding: '10px 12px',
                                borderRadius: 'var(--radius-md)',
                                color: isActive ? 'var(--text-sidebar-active)' : 'var(--text-sidebar)',
                                backgroundColor: isActive ? 'var(--primary)' : 'transparent',
                                textDecoration: 'none',
                                fontWeight: isActive ? '500' : '400',
                                transition: 'all 0.2s',
                                whiteSpace: 'nowrap',
                            })}
                        >
                            <span style={{ fontSize: '1.2rem' }}>⚙️</span>
                            {showLabels && <span>Settings</span>}
                        </NavLink>
                    </div>
                </nav>
            </aside>

            {/* Main Content Area */}
            <div className="admin-main">
                {/* Navbar */}
                <header className="admin-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                        <button
                            type="button"
                            onClick={handleToggleSidebar}
                            aria-label="Toggle navigation menu"
                            style={{ color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', padding: 4 }}
                        >
                            <Menu size={22} />
                        </button>
                        <h1
                            style={{
                                fontSize: '1.15rem',
                                fontWeight: '600',
                                color: 'var(--text-primary)',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                            }}
                        >
                            {pageTitle}
                        </h1>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div className="admin-user-meta">
                                <div style={{ fontSize: '0.875rem', fontWeight: '600', color: 'var(--text-primary)' }}>
                                    {admin?.first_name} {admin?.last_name}
                                </div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Admin</div>
                            </div>
                            <div
                                style={{
                                    width: '34px',
                                    height: '34px',
                                    borderRadius: '50%',
                                    backgroundColor: 'var(--primary-light)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: 'var(--primary)',
                                    fontWeight: 'bold',
                                    fontSize: '0.875rem',
                                }}
                            >
                                {admin?.first_name?.charAt(0) || 'A'}
                            </div>
                        </div>
                        <button
                            className="btn btn-outline"
                            onClick={handleLogout}
                            style={{ padding: '6px 12px', fontSize: '0.8125rem' }}
                        >
                            Logout
                        </button>
                    </div>
                </header>

                {/* Page Content */}
                <main className="admin-content">
                    <div className="admin-content-inner">{children}</div>
                </main>
            </div>
        </div>
    );
}

export default AdminLayout;
