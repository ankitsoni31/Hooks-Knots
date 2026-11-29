import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Search,
  Package,
  Clock,
  CheckCircle2,
  Truck,
  Sparkles,
  AlertCircle,
  Upload,
  Loader2,
  ShieldCheck,
  User,
  ArrowRight,
} from "lucide-react";
import api from "@/services/api";
import Seo from "@/components/seo/Seo";

interface TrackedOrder {
  id: number;
  order_number: string;
  status: "PENDING" | "CONFIRMED" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED";
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  shipping_name: string | null;
  shipping_city: string | null;
  shipping_state: string | null;
  shipping_pincode: string | null;
  shipping_country: string | null;
  placed_at: string;
  updated_at: string;
  items: Array<{
    id: number;
    product_name: string;
    unit_price: number;
    quantity: number;
    total_price: number;
    customizations?: { yarn_color?: string; pattern?: string; wrapping_style?: string; gift_note?: string } | null;
  }>;
  payment: {
    payment_method: string;
    payment_status: string;
    upi_transaction_id: string | null;
    rejection_reason: string | null;
    submitted_at: string | null;
    verified_at: string | null;
    rejected_at: string | null;
  } | null;
  canResubmit?: boolean;
  orderAccessToken?: string;
}

const TIMELINE_STEPS = [
  { key: "PLACED", label: "Order Placed", icon: Package },
  { key: "PROOF", label: "UPI Proof Submitted", icon: Clock },
  { key: "CONFIRMED", label: "Payment Verified", icon: CheckCircle2 },
  { key: "PROCESSING", label: "Handcrafting", icon: Sparkles },
  { key: "SHIPPED", label: "Shipped & Delivered", icon: Truck },
];

function getTimelineStepIndex(order: TrackedOrder): number {
  if (order.status === "DELIVERED" || order.status === "SHIPPED") return 4;
  if (order.status === "PROCESSING") return 3;
  if (order.status === "CONFIRMED") return 2;
  if (order.payment?.payment_status === "VERIFICATION_PENDING") return 1;
  return 0;
}

export default function TrackOrder() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(searchParams.get("order") || "");
  const [contact, setContact] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderNumber.trim() || !contact.trim()) return;
    setLoading(true);
    setError("");
    try {
      const res = await api.post<{ data: TrackedOrder }>("/orders/track", {
        order_number: orderNumber.trim(),
        contact: contact.trim(),
      });
      setOrder(res.data.data);
    } catch (err: any) {
      setOrder(null);
      setError(err.response?.data?.message || "Order not found. Please check your Order Number and Email or Phone.");
    } finally {
      setLoading(false);
    }
  };

  const handleResubmitProof = () => {
    if (!order) return;
    const tokenQuery = order.orderAccessToken ? `&token=${encodeURIComponent(order.orderAccessToken)}` : "";
    navigate(`/checkout?resubmit=${order.id}${tokenQuery}`);
  };

  const activeIdx = order ? getTimelineStepIndex(order) : 0;

  return (
    <div className="pt-20 sm:pt-24 pb-20 bg-[#F8F6F2] min-h-screen relative overflow-hidden">
      <Seo
        title="Track Your Handmade Crochet Order | Hooks & Knots"
        description="Track your Hooks & Knots order status, UPI payment verification progress, and handmade dispatch updates using your order number and email or phone."
        canonicalPath="/track-order"
      />

      {/* Subtle Warm Ambient Corner Accents */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-24 -left-24 w-80 h-80 rounded-full bg-[#9EBBA8]/20 blur-3xl" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-[#E66B5B]/10 blur-3xl" />
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center max-w-2xl mx-auto mb-8 sm:mb-10"
        >
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-[#EAE2D8] shadow-2xs text-[11px] font-semibold tracking-[0.2em] uppercase text-[#E66B5B] font-sans mb-4">
            <span className="w-2 h-2 rounded-full bg-[#E66B5B]" />
            Live Order Lookup
          </span>

          <h1 className="font-serif text-4xl sm:text-5xl font-bold text-[#232427] tracking-tight mb-4">
            Track{" "}
            <span className="relative inline-block text-[#E66B5B]">
              Your Order
              <svg
                viewBox="0 0 220 14"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-full h-3 -mt-0.5 text-[#E66B5B]"
                aria-hidden="true"
              >
                <path
                  d="M4 10C65 3 145 2 216 7"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>

          <p className="text-sm sm:text-base text-[#5A5A5A] font-sans leading-relaxed">
            Enter your Order Number and Email Address (or Phone Number) to check UPI verification status, studio progress, or resubmit payment proof.
          </p>
        </motion.div>

        <form
          onSubmit={handleTrack}
          className="relative bg-white rounded-3xl p-6 sm:p-8 border border-[#EAE2D8] shadow-[0_14px_40px_rgba(35,36,39,0.05)] font-sans mb-8 overflow-hidden"
        >
          {/* Soft Botanical Corner Glow */}
          <div className="absolute -bottom-10 -right-10 w-36 h-36 rounded-full bg-[#9EBBA8]/18 blur-2xl pointer-events-none" />

          <div className="grid sm:grid-cols-2 gap-6 sm:gap-0 relative">
            <div className="sm:pr-7 sm:border-r sm:border-[#F2ECE4]">
              <label className="flex items-center gap-2 text-sm font-semibold text-[#232427] mb-2">
                <span className="w-6 h-6 rounded-lg bg-[#E66B5B]/12 text-[#E66B5B] flex items-center justify-center shrink-0">
                  <Package className="w-3.5 h-3.5" />
                </span>
                <span>
                  Order Number <span className="text-[#E66B5B]">*</span>
                </span>
              </label>
              <input
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="e.g., HK-20261128-1234"
                className="w-full px-3.5 py-2.5 bg-[#F8F6F2]/80 border border-[#E8E2D9] rounded-lg text-[#232427] placeholder:text-[#8C827A] focus:outline-none focus:border-[#E66B5B] focus:bg-white transition-colors font-mono text-sm"
              />
            </div>

            <div className="sm:pl-7">
              <label className="flex items-center gap-2 text-sm font-semibold text-[#232427] mb-2">
                <span className="w-6 h-6 rounded-lg bg-[#9EBBA8]/25 text-[#496F59] flex items-center justify-center shrink-0">
                  <User className="w-3.5 h-3.5" />
                </span>
                <span>
                  Email or Phone Number <span className="text-[#E66B5B]">*</span>
                </span>
              </label>
              <input
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="Enter email or phone number"
                className="w-full px-3.5 py-2.5 bg-[#F8F6F2]/80 border border-[#E8E2D9] rounded-lg text-[#232427] placeholder:text-[#8C827A] focus:outline-none focus:border-[#E66B5B] focus:bg-white transition-colors text-sm"
              />
            </div>
          </div>

          {error && (
            <div className="mt-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-7 flex justify-center relative">
            <button
              type="submit"
              disabled={loading}
              className="group inline-flex items-center justify-center gap-2.5 px-8 py-3.5 bg-[#E66B5B] hover:bg-[#D45B49] text-white text-sm font-semibold rounded-full shadow-lg shadow-[#E66B5B]/25 transition-all duration-300 disabled:opacity-50 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              <span>{loading ? "Looking Up Order..." : "Track Order Status"}</span>
              {!loading && <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5" />}
            </button>
          </div>
        </form>

        {order && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-3xl p-6 sm:p-8 border border-[#EAE2D8] shadow-[0_14px_40px_rgba(35,36,39,0.05)] space-y-6 font-sans"
          >
            <div className="flex flex-wrap justify-between items-start gap-4 border-b border-[#F8F6F2] pb-5">
              <div>
                <div className="text-xs uppercase tracking-wider text-[#5A5A5A]">Order Number</div>
                <div className="font-mono text-2xl font-bold text-[#232427]">{order.order_number}</div>
                <div className="text-xs text-[#5A5A5A] mt-1">
                  Placed on {new Date(order.placed_at).toLocaleString("en-IN")}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#F8F6F2] text-[#232427] border border-[#DCCFC0]">
                  Order: {order.status}
                </span>
                {order.payment && (
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold ${
                      order.payment.payment_status === "VERIFIED"
                        ? "bg-emerald-50 text-emerald-700"
                        : order.payment.payment_status === "REJECTED"
                        ? "bg-red-50 text-red-700"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    Payment: {order.payment.payment_status}
                  </span>
                )}
              </div>
            </div>

            {order.status === "CANCELLED" ? (
              <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm">
                This order has been cancelled. Contact studio support if you need assistance.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 py-2">
                {TIMELINE_STEPS.map((stepItem, idx) => {
                  const Icon = stepItem.icon;
                  const reached = idx <= activeIdx;
                  return (
                    <div
                      key={stepItem.key}
                      className={`p-3 rounded-2xl border text-center flex flex-col items-center gap-1.5 ${
                        reached
                          ? "bg-[#F8F6F2] border-[#E66B5B]/60 text-[#232427]"
                          : "bg-white border-[#DCCFC0]/30 text-[#9CA3AF]"
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center ${
                          reached ? "bg-[#E66B5B] text-white" : "bg-[#F8F6F2] text-[#9CA3AF]"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-semibold leading-tight">{stepItem.label}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {order.payment?.payment_status === "REJECTED" && (
              <div className="p-5 rounded-2xl bg-red-50 border border-red-200 space-y-3">
                <div className="font-bold text-red-800 text-sm flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" /> Previous Payment Proof Rejected
                </div>
                {order.payment.rejection_reason && (
                  <p className="text-sm text-red-700">Reason: {order.payment.rejection_reason}</p>
                )}
                {order.canResubmit && (
                  <button
                    type="button"
                    onClick={handleResubmitProof}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#232427] text-white text-sm font-semibold rounded-xl hover:bg-[#E66B5B] transition-colors"
                  >
                    <Upload className="w-4 h-4" /> Resubmit Payment Proof
                  </button>
                )}
              </div>
            )}

            {order.payment?.payment_status === "PENDING" && order.canResubmit && (
              <div className="p-5 rounded-2xl bg-[#F8F6F2] border border-[#EAE2D8] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="text-sm text-[#232427]">
                  <div className="font-bold flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#E66B5B]" /> Payment Screenshot Pending
                  </div>
                  <p className="text-xs text-[#5A5A5A] mt-1">
                    Complete your UPI transfer of ₹{order.total.toFixed(2)} and upload the screenshot to submit for verification.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResubmitProof}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#E66B5B] text-white text-sm font-semibold rounded-full hover:bg-[#D45B49] transition-colors shrink-0 cursor-pointer"
                >
                  <Upload className="w-4 h-4" /> Upload UPI Proof
                </button>
              </div>
            )}

            {/* Items */}
            <div>
              <h2 className="font-serif text-xl font-bold text-[#232427] mb-3">Ordered Pieces</h2>
              <div className="space-y-3">
                {order.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-2xl bg-[#F8F6F2] border border-[#DCCFC0]/30"
                  >
                    <div>
                      <div className="font-semibold text-[#232427] text-sm">
                        {item.product_name} × {item.quantity}
                      </div>
                      {item.customizations && (
                        <div className="text-xs text-[#5A5A5A] mt-1">
                          {[
                            item.customizations.yarn_color && `Yarn: ${item.customizations.yarn_color}`,
                            item.customizations.pattern && `Pattern: ${item.customizations.pattern}`,
                            item.customizations.wrapping_style && `Wrap: ${item.customizations.wrapping_style}`,
                            item.customizations.gift_note && `Gift Note: "${item.customizations.gift_note}"`,
                          ]
                            .filter(Boolean)
                            .join(" • ")}
                        </div>
                      )}
                    </div>
                    <div className="font-bold text-sm text-[#232427]">₹{item.total_price.toLocaleString("en-IN")}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#F8F6F2] text-sm">
              <div className="bg-[#F8F6F2] p-4 rounded-2xl">
                <div className="text-xs uppercase tracking-wider text-[#5A5A5A] mb-1">Delivery Destination</div>
                <div className="font-semibold text-[#232427]">{order.shipping_name}</div>
                <div className="text-[#5A5A5A]">
                  {order.shipping_city}, {order.shipping_state} {order.shipping_pincode}, {order.shipping_country}
                </div>
              </div>
              <div className="bg-[#F8F6F2] p-4 rounded-2xl space-y-1">
                <div className="flex justify-between text-[#5A5A5A]">
                  <span>Subtotal</span>
                  <span>₹{order.subtotal.toFixed(2)}</span>
                </div>
                {order.discount > 0 && (
                  <div className="flex justify-between text-[#E66B5B]">
                    <span>Discount</span>
                    <span>-₹{order.discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-[#232427] pt-1 border-t border-[#DCCFC0]/50">
                  <span>Total</span>
                  <span>₹{order.total.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
