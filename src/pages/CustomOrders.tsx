import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Sparkles, CheckCircle2, Loader2, Send, MessageCircle } from "lucide-react";
import api from "@/services/api";
import Seo from "@/components/seo/Seo";

const processSteps = [
  {
    step: "01",
    title: "Share Your Vision",
    description: "Tell us your occasion, quantity, color palette, and target event date.",
  },
  {
    step: "02",
    title: "Quote Within 24 Hours",
    description: "We confirm yarn availability, custom pricing, and production timeline.",
  },
  {
    step: "03",
    title: "Handmade Craftsmanship",
    description: "Every piece is hand-crocheted to order with care and attention to detail.",
  },
  {
    step: "04",
    title: "Careful Delivery",
    description: "Thoughtfully packed in gift-ready boxes and shipped safely across India.",
  },
];

export default function CustomOrders() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    occasion: "Wedding / Engagement Return Gifts",
    product_interest: "Crochet Bouquets & Mini Keychains",
    estimated_quantity: 20,
    budget_range: "₹5,000 – ₹15,000",
    needed_by_date: "",
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSuccessMsg("");
    setErrorMsg("");
    try {
      const res = await api.post("/inquiries", {
        ...formData,
        estimated_quantity: Number(formData.estimated_quantity) || 10,
      });
      setSuccessMsg(
        res.data?.message ||
          "Thank you! Your custom & bulk order inquiry has been received. We will reply within 24 hours."
      );
      setFormData((prev) => ({ ...prev, notes: "", needed_by_date: "" }));
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || "Unable to submit inquiry. Please verify your inputs.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pt-24 pb-20 md:pt-32 md:pb-28 bg-[#F8F6F2] min-h-screen">
      <Seo
        title="Custom & Bulk Handmade Crochet Orders | Hooks & Knots"
        description="Order custom handmade crochet gifts, wedding return favors, crochet flower bouquets, and corporate crochet gift boxes tailored to your colors and event dates."
        keywords="Custom Crochet Orders, Bulk Handmade Crochet Gifts, Crochet Gift Boxes, Wedding Favors Crochet, Handmade Gifts for Loved Ones"
        canonicalPath="/custom-orders"
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-16">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center gap-2 mb-6"
          >
            <span className="block h-[1px] w-8 bg-[#C89B3C]" />
            <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[#C89B3C] font-sans">
              Custom &amp; Bulk Orders
            </span>
            <span className="block h-[1px] w-8 bg-[#C89B3C]" />
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="font-serif text-4xl md:text-5xl lg:text-6xl font-bold text-[#1F2937] leading-tight mb-6"
          >
            Bring Your Vision to <span className="text-[#C89B3C] italic">Life</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.25 }}
            className="text-base md:text-lg text-[#5A5A5A] leading-relaxed font-sans"
          >
            Planning wedding favours, bridesmaid hampers, baby shower keepsakes, or corporate gifting? Request a custom quote with your theme, colors, and event timeline.
          </motion.p>
        </div>

        {/* Dedicated Custom / Bulk Inquiry Form */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-3xl mx-auto bg-white rounded-3xl p-6 sm:p-10 border border-[#DCCFC0]/40 shadow-sm font-sans"
        >
          <div className="flex items-center gap-2.5 mb-6 border-b border-[#F8F6F2] pb-4">
            <Sparkles className="w-5 h-5 text-[#C89B3C]" />
            <h2 className="font-serif text-2xl font-bold text-[#1F2937]">Custom &amp; Bulk Quote Request</h2>
          </div>

          {successMsg && (
            <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}
          {errorMsg && (
            <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5A5A5A] mb-1.5">Your Name *</label>
                <input
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Full name"
                  className="w-full px-4 py-2.5 bg-[#F8F6F2] border border-[#DCCFC0]/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C89B3C]/40"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5A5A5A] mb-1.5">Email Address *</label>
                <input
                  required
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="Enter your email address"
                  className="w-full px-4 py-2.5 bg-[#F8F6F2] border border-[#DCCFC0]/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C89B3C]/40"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5A5A5A] mb-1.5">Phone / WhatsApp *</label>
                <input
                  required
                  type="tel"
                  minLength={7}
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="w-full px-4 py-2.5 bg-[#F8F6F2] border border-[#DCCFC0]/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C89B3C]/40"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5A5A5A] mb-1.5">Occasion</label>
                <input
                  value={formData.occasion}
                  onChange={(e) => setFormData({ ...formData, occasion: e.target.value })}
                  placeholder="Wedding, Baby Shower, Corporate..."
                  className="w-full px-4 py-2.5 bg-[#F8F6F2] border border-[#DCCFC0]/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C89B3C]/40"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5A5A5A] mb-1.5">Estimated Qty *</label>
                <input
                  required
                  type="number"
                  min={1}
                  max={5000}
                  value={formData.estimated_quantity}
                  onChange={(e) => setFormData({ ...formData, estimated_quantity: Number(e.target.value) })}
                  className="w-full px-4 py-2.5 bg-[#F8F6F2] border border-[#DCCFC0]/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C89B3C]/40"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5A5A5A] mb-1.5">Budget Range</label>
                <select
                  value={formData.budget_range}
                  onChange={(e) => setFormData({ ...formData, budget_range: e.target.value })}
                  className="w-full px-4 py-2.5 bg-[#F8F6F2] border border-[#DCCFC0]/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C89B3C]/40"
                >
                  <option>Under ₹5,000</option>
                  <option>₹5,000 – ₹15,000</option>
                  <option>₹15,000 – ₹35,000</option>
                  <option>₹35,000+</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5A5A5A] mb-1.5">Needed By Date</label>
                <input
                  type="date"
                  value={formData.needed_by_date}
                  onChange={(e) => setFormData({ ...formData, needed_by_date: e.target.value })}
                  className="w-full px-4 py-2.5 bg-[#F8F6F2] border border-[#DCCFC0]/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C89B3C]/40"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#5A5A5A] mb-1.5">Product Type / Pieces Interested In</label>
              <input
                value={formData.product_interest}
                onChange={(e) => setFormData({ ...formData, product_interest: e.target.value })}
                placeholder="Custom crochet tulips, plushie hampers, daisy keychains..."
                className="w-full px-4 py-2.5 bg-[#F8F6F2] border border-[#DCCFC0]/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C89B3C]/40"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#5A5A5A] mb-1.5">
                Preferred Yarn Colors, Packaging &amp; Notes *
              </label>
              <textarea
                required
                minLength={10}
                rows={4}
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Share preferred shades, gift tag names, delivery city, or any inspiration..."
                className="w-full px-4 py-2.5 bg-[#F8F6F2] border border-[#DCCFC0]/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C89B3C]/40"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 bg-[#1F2937] text-white font-bold rounded-xl hover:bg-[#C89B3C] transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
              {submitting ? "Sending Inquiry..." : "Submit Custom & Bulk Request"}
            </button>
          </form>
        </motion.div>

        {/* How Custom & Bulk Ordering Works */}
        <div className="max-w-6xl mx-auto mt-16">
          <div className="text-center mb-10">
            <h2 className="font-serif text-2xl md:text-3xl font-bold text-[#1F2937]">
              How Custom &amp; Bulk Ordering Works
            </h2>
            <p className="text-sm md:text-base text-[#5A5A5A] mt-2 font-sans">
              Simple, transparent steps from custom idea to doorstep delivery.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 font-sans">
            {processSteps.map((item) => (
              <div
                key={item.step}
                className="bg-white rounded-2xl p-6 border border-[#DCCFC0]/40 shadow-sm"
              >
                <span className="inline-block text-xs font-bold tracking-widest text-[#C89B3C] mb-2">
                  STEP {item.step}
                </span>
                <h3 className="font-serif text-lg font-bold text-[#1F2937] mb-2">
                  {item.title}
                </h3>
                <p className="text-sm text-[#5A5A5A] leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>

          {/* Quick Reference Help Strip */}
          <div className="mt-10 bg-white rounded-2xl border border-[#DCCFC0]/40 p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4 font-sans">
            <div className="text-center sm:text-left">
              <h3 className="font-serif text-lg font-bold text-[#1F2937]">
                Want to share inspiration photos directly?
              </h3>
              <p className="text-sm text-[#5A5A5A] mt-1">
                Message us on WhatsApp with your reference images, or explore our FAQ for timelines and care tips.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
              <a
                href="https://wa.me/919876543210"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1F2937] text-white text-sm font-semibold rounded-xl hover:bg-[#C89B3C] transition-colors"
              >
                <MessageCircle className="w-4 h-4" /> Chat on WhatsApp
              </a>
              <Link
                to="/faq"
                className="inline-flex items-center px-5 py-2.5 border border-[#DCCFC0] text-[#1F2937] text-sm font-semibold rounded-xl hover:border-[#C89B3C] hover:text-[#C89B3C] transition-colors"
              >
                View FAQ
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
