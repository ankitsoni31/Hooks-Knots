import { useState } from "react";
import { motion } from "framer-motion";
import { Sparkles, CheckCircle2, Loader2, Send } from "lucide-react";
import api from "@/services/api";
import ContactSection from "@/components/sections/Contact";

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
                  placeholder="you@example.com"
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
      </div>

      <ContactSection />
    </div>
  );
}
