import { useLocation, useNavigate, Navigate } from 'react-router-dom';
import { Clock, CheckCircle2, Package, ShoppingBag, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import Seo from '@/components/seo/Seo';

interface OrderConfirmationState {
    orderNumber: string;
    total?: number;
    paymentStatus?: string;
    orderStatus?: string;
    initiationMethod?: 'UPI_QR' | 'UPI_INTENT';
    paymentReference?: string | null;
    upiTransactionId?: string | null;
    emailDelivered?: boolean;
}

export default function OrderConfirmation() {
    const location = useLocation();
    const navigate = useNavigate();
    const state = location.state as OrderConfirmationState | null;

    if (!state || !state.orderNumber) return <Navigate to="/" replace />;

    return (
        <div className="pt-28 pb-20 min-h-screen bg-[#F8F6F2] flex flex-col items-center px-4">
            <Seo title="Order Confirmation | Hooks & Knots" description="Your Hooks & Knots handmade order has been received." canonicalPath="/order-confirmation" noIndex />
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white p-8 md:p-10 rounded-3xl border border-[#DCCFC0]/30 shadow-xl max-w-xl w-full text-center"
            >
                <div className="w-20 h-20 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto mb-6">
                    <Clock className="w-10 h-10 text-[#E66B5B]" />
                </div>

                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-100 text-amber-800 mb-4 font-sans">
                    Payment Verification Pending
                </span>

                <h1 className="font-serif text-3xl md:text-4xl font-bold text-[#232427] mb-3">
                    Order Submitted!
                </h1>

                <p className="text-[#5A5A5A] mb-6 font-sans leading-relaxed">
                    Thank you for your order with Hooks &amp; Knots. We have received your UPI payment screenshot and our team will manually verify it shortly.
                </p>

                <div className="bg-[#F8F6F2] p-5 rounded-2xl border border-[#DCCFC0]/40 mb-6 text-left space-y-3 font-sans">
                    <div className="flex justify-between items-center text-sm">
                        <span className="text-[#5A5A5A] uppercase tracking-wider text-xs font-medium">Order Number</span>
                        <span className="font-mono font-bold text-base text-[#232427]">{state.orderNumber}</span>
                    </div>
                    {typeof state.total === 'number' && (
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-[#5A5A5A]">Payable Amount</span>
                            <span className="font-bold text-[#232427]">₹{state.total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                    )}
                    <div className="flex justify-between items-center text-sm">
                        <span className="text-[#5A5A5A]">Payment Method</span>
                        <span className="font-semibold text-[#232427]">
                            {state.initiationMethod === 'UPI_INTENT'
                                ? 'UPI Intent (Manual Verification)'
                                : 'UPI QR (Manual Verification)'}
                        </span>
                    </div>
                    {state.paymentReference && (
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-[#5A5A5A]">Order Payment Ref</span>
                            <span className="font-mono text-[#232427]">{state.paymentReference}</span>
                        </div>
                    )}
                    <div className="flex justify-between items-center text-sm">
                        <span className="text-[#5A5A5A]">Payment Status</span>
                        <span className="font-semibold text-amber-700">Awaiting Verification</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                        <span className="text-[#5A5A5A]">Order Status</span>
                        <span className="font-semibold text-[#232427]">{state.orderStatus || 'PENDING'}</span>
                    </div>
                    {state.upiTransactionId && (
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-[#5A5A5A]">UPI Reference ID</span>
                            <span className="font-mono text-[#232427]">{state.upiTransactionId}</span>
                        </div>
                    )}
                </div>

                <div className="bg-amber-50/70 border border-amber-200/70 rounded-2xl p-4 text-left text-sm text-[#5A5A5A] font-sans mb-8 flex gap-3">
                    <CheckCircle2 className="w-5 h-5 text-[#E66B5B] shrink-0 mt-0.5" />
                    <div>
                        <p className="font-semibold text-[#232427] mb-1">What happens next?</p>
                        <p>
                            Once we match your payment in our UPI statement, your order will be marked <strong>CONFIRMED</strong> and you will receive an email confirmation.
                            {state.emailDelivered === false && ' (Note: Acknowledgement email could not be sent right now, but your order is safely recorded.)'}
                        </p>
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                    <button
                        onClick={() => navigate(`/track-order?order=${encodeURIComponent(state.orderNumber)}`)}
                        className="flex-1 py-3.5 px-4 bg-[#F8F6F2] border border-[#DCCFC0] text-[#232427] font-semibold rounded-xl hover:bg-[#EDE6DB] transition-colors flex items-center justify-center gap-2 font-sans text-sm"
                    >
                        Track Order
                    </button>
                    <button
                        onClick={() => navigate('/profile')}
                        className="flex-1 py-3.5 px-4 bg-white border border-[#DCCFC0] text-[#232427] font-semibold rounded-xl hover:bg-[#F8F6F2] transition-colors flex items-center justify-center gap-2 font-sans text-sm"
                    >
                        <Package className="w-4 h-4" /> My Orders
                    </button>
                    <button
                        onClick={() => navigate('/shop')}
                        className="flex-1 py-3.5 px-4 bg-[#232427] text-white font-semibold rounded-xl hover:bg-[#E66B5B] transition-colors flex items-center justify-center gap-2 font-sans text-sm"
                    >
                        <ShoppingBag className="w-4 h-4" /> Shop More <ArrowRight className="w-4 h-4" />
                    </button>
                </div>
            </motion.div>
        </div>
    );
}
