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
    customizations?: { yarn_color?: string; wrapping_style?: string; gift_note?: string } | null;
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
    <div className="pt-24 pb-20 bg-[#F8F6F2] min-h-screen">
      <Seo
        title="Track Your Handmade Crochet Order | Hooks & Knots"
        description="Track your Hooks & Knots order status, UPI payment verification progress, and handmade dispatch updates using your order number and email or phone."
        canonicalPath="/track-order"
      />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center max-w-2xl mx-auto mb-10"
        >
          <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[#C89B3C] font-sans">
            Live Order Lookup
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-[#1F2937] mt-2 mb-3">
            Track Your Order
          </h1>
          <p className="text-sm sm:text-base text-[#5A5A5A] font-sans">
            Enter your Order Number and Email Address (or Phone Number) to check UPI verification status, studio progress, or resubmit payment proof.
          </p>
        </motion.div>

        <form
          onSubmit={handleTrack}
          className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCCFC0]/40 shadow-sm space-y-4 font-sans mb-8"
        >
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[#5A5A5A] mb-1.5 font-semibold">
                Order Number *
              </label>
              <input
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="e.g., HK-20261128-1234"
                className="w-full px-4 py-3 bg-[#F8F6F2] border border-[#DCCFC0]/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C89B3C]/40 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-[#5A5A5A] mb-1.5 font-semibold">
                Email or Phone Number *
              </label>
              <input
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="Enter email or phone number"
                className="w-full px-4 py-3 bg-[#F8F6F2] border border-[#DCCFC0]/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C89B3C]/40 text-sm"
              />
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 bg-[#1F2937] text-white font-bold rounded-xl hover:bg-[#C89B3C] transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
            {loading ? "Looking Up Order..." : "Track Order Status"}
          </button>
        </form>

        {order && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCCFC0]/40 shadow-sm space-y-6 font-sans"
          >
            <div className="flex flex-wrap justify-between items-start gap-4 border-b border-[#F8F6F2] pb-5">
              <div>
                <div className="text-xs uppercase tracking-wider text-[#5A5A5A]">Order Number</div>
                <div className="font-mono text-2xl font-bold text-[#1F2937]">{order.order_number}</div>
                <div className="text-xs text-[#5A5A5A] mt-1">
                  Placed on {new Date(order.placed_at).toLocaleString("en-IN")}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#F8F6F2] text-[#1F2937] border border-[#DCCFC0]">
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
                          ? "bg-[#F8F6F2] border-[#C89B3C]/60 text-[#1F2937]"
                          : "bg-white border-[#DCCFC0]/30 text-[#9CA3AF]"
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center ${
                          reached ? "bg-[#C89B3C] text-white" : "bg-[#F8F6F2] text-[#9CA3AF]"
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
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1F2937] text-white text-sm font-semibold rounded-xl hover:bg-[#C89B3C] transition-colors"
                  >
                    <Upload className="w-4 h-4" /> Resubmit Payment Proof
                  </button>
                )}
              </div>
            )}

            {order.payment?.payment_status === "PENDING" && order.canResubmit && (
              <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="text-sm text-amber-900">
                  <div className="font-bold flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#C89B3C]" /> Payment Screenshot Pending
                  </div>
                  <p className="text-xs mt-1">
                    Complete your UPI transfer of ₹{order.total.toFixed(2)} and upload the screenshot to submit for verification.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResubmitProof}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#1F2937] text-white text-sm font-semibold rounded-xl hover:bg-[#C89B3C] transition-colors shrink-0"
                >
                  <Upload className="w-4 h-4" /> Upload UPI Proof
                </button>
              </div>
            )}

            {/* Items */}
            <div>
              <h2 className="font-serif text-xl font-bold text-[#1F2937] mb-3">Ordered Pieces</h2>
              <div className="space-y-3">
                {order.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-2xl bg-[#F8F6F2] border border-[#DCCFC0]/30"
                  >
                    <div>
                      <div className="font-semibold text-[#1F2937] text-sm">
                        {item.product_name} × {item.quantity}
                      </div>
                      {item.customizations && (
                        <div className="text-xs text-[#5A5A5A] mt-1">
                          {[
                            item.customizations.yarn_color && `Yarn: ${item.customizations.yarn_color}`,
                            item.customizations.wrapping_style && `Wrap: ${item.customizations.wrapping_style}`,
                            item.customizations.gift_note && `Gift Note: "${item.customizations.gift_note}"`,
                          ]
                            .filter(Boolean)
                            .join(" • ")}
                        </div>
                      )}
                    </div>
                    <div className="font-bold text-sm text-[#1F2937]">₹{item.total_price.toLocaleString("en-IN")}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#F8F6F2] text-sm">
              <div className="bg-[#F8F6F2] p-4 rounded-2xl">
                <div className="text-xs uppercase tracking-wider text-[#5A5A5A] mb-1">Delivery Destination</div>
                <div className="font-semibold text-[#1F2937]">{order.shipping_name}</div>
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
                  <div className="flex justify-between text-[#C89B3C]">
                    <span>Discount</span>
                    <span>-₹{order.discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-[#1F2937] pt-1 border-t border-[#DCCFC0]/50">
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
