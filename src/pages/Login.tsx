import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Loader2, ArrowLeft } from 'lucide-react';
import api from '../services/api';
import { setUserToken } from '../hooks/useAuth';
import { navigateBack } from '../lib/utils';
import Seo from '@/components/seo/Seo';

export default function Login() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [formData, setFormData] = useState({ email: '', password: '' });
    const redirectParam = searchParams.get('redirect');
    const safeRedirect = redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//') ? redirectParam : '/';

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            const res = await api.post('/auth/user/login', formData);
            const token = res.data.data.token;
            setUserToken(token);
            window.location.replace(safeRedirect);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to login. Please check your credentials.');
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#F8F6F2] flex items-center justify-center px-4 py-6 sm:py-8 relative">
            <Seo title="Sign In | Hooks & Knots" description="Sign in to your Hooks & Knots account." canonicalPath="/login" noIndex />
            {/* Decorative Background */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute -top-20 -right-20 w-96 h-96 bg-[#E66B5B]/8 rounded-full blur-3xl" />
                <div className="absolute -bottom-20 -left-20 w-80 h-80 bg-[#9EBBA8]/20 rounded-full blur-3xl" />
            </div>

            <div className="w-full max-w-md relative">
                <div className="flex items-center justify-between mb-3">
                    <button
                        type="button"
                        onClick={() => navigateBack(navigate, '/')}
                        className="inline-flex items-center gap-1.5 text-sm font-sans text-[#5A5A5A] hover:text-[#E66B5B] transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" /> Back
                    </button>
                    <span className="w-12" />
                </div>

                {/* Logo */}
                <Link to="/" className="flex items-center justify-center mb-4">
                    <span className="font-serif text-3xl font-bold text-[#232427] tracking-tight">
                        Hooks <span className="text-[#E66B5B]">&</span> Knots
                    </span>
                </Link>

                <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white p-6 sm:p-8 rounded-3xl border border-[#EAE2D8] shadow-[0_14px_40px_rgba(35,36,39,0.06)]"
                >
                    <div className="text-center mb-5">
                        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#232427] mb-1.5">Welcome Back</h1>
                        <p className="text-[#5A5A5A] font-sans text-sm">Sign in to your account to continue</p>
                    </div>

                    {error && (
                        <div className="mb-4 p-3.5 bg-red-50 text-red-600 rounded-xl border border-red-100 text-sm font-sans">
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleLogin} className="space-y-4">
                        <div>
                            <label className="block text-xs uppercase tracking-widest mb-1.5 text-[#5A5A5A] font-sans font-medium">Email Address</label>
                            <input
                                required
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                className="w-full px-4 py-2.5 sm:py-3 border border-[#EAE2D8] rounded-xl bg-[#F8F6F2] focus:outline-none focus:ring-2 focus:ring-[#E66B5B]/35 focus:border-[#E66B5B] transition-all font-sans text-sm sm:text-base text-[#232427]"
                                placeholder="Enter your email address"
                            />
                        </div>
                        <div>
                            <label className="block text-xs uppercase tracking-widest mb-1.5 text-[#5A5A5A] font-sans font-medium">Password</label>
                            <input
                                required
                                type="password"
                                name="password"
                                value={formData.password}
                                onChange={handleChange}
                                className="w-full px-4 py-2.5 sm:py-3 border border-[#EAE2D8] rounded-xl bg-[#F8F6F2] focus:outline-none focus:ring-2 focus:ring-[#E66B5B]/35 focus:border-[#E66B5B] transition-all font-sans text-sm sm:text-base text-[#232427]"
                                placeholder="Enter your password"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-3.5 bg-[#232427] text-white font-semibold rounded-full hover:bg-[#E66B5B] transition-all duration-300 flex justify-center items-center gap-2 font-sans mt-1 disabled:opacity-70 shadow-md cursor-pointer"
                        >
                            {loading ? <><Loader2 className="w-5 h-5 animate-spin" /> Signing In...</> : 'Sign In'}
                        </button>
                    </form>

                    <div className="mt-5 pt-4 border-t border-[#F2ECE4] text-center text-[#5A5A5A] text-sm font-sans">
                        Don't have an account?{' '}
                        <Link to={redirectParam ? `/register?redirect=${encodeURIComponent(safeRedirect)}` : "/register"} className="text-[#E66B5B] font-semibold hover:underline">
                            Create one now
                        </Link>
                    </div>
                </motion.div>

                <p className="text-center text-xs text-[#8C827A] mt-4 font-sans">
                    By signing in, you agree to our{' '}
                    <Link to="/terms-and-conditions" className="text-[#E66B5B] hover:underline">
                        Terms &amp; Conditions
                    </Link>{' '}
                    and{' '}
                    <Link to="/privacy-policy" className="text-[#E66B5B] hover:underline">
                        Privacy Policy
                    </Link>
                    .
                </p>
            </div>
        </div>
    );
}
