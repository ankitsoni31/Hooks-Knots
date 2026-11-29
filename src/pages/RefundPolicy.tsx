import { motion } from "framer-motion";
import { ShieldCheck, RefreshCw, AlertTriangle } from "lucide-react";
import { Link } from "react-router-dom";
import Seo from "@/components/seo/Seo";

export default function RefundPolicy() {
  return (
    <div className="pt-28 pb-20 bg-[#F8F6F2] min-h-screen">
      <Seo
        title="Return, Refund & Cancellation Policy | Hooks & Knots"
        description="Read Hooks & Knots return, replacement, order cancellation, and manual UPI refund policies for handmade crochet gifts and custom orders."
        canonicalPath="/refund-policy"
      />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-10">
          <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[#E66B5B] font-sans">
            Fair Handmade Care
          </span>
          <h1 className="font-serif text-4xl md:text-5xl font-bold text-[#232427] mt-2">
            Return, Refund &amp; Cancellation Policy
          </h1>
          <p className="text-[#5A5A5A] mt-3 font-sans">
            Clear guidelines covering handmade orders, transit protection, and manual UPI verification refunds.
          </p>
        </motion.div>

        <div className="space-y-6 font-sans text-[#5A5A5A]">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCCFC0]/40 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5 text-[#232427]">
              <RefreshCw className="w-5 h-5 text-[#E66B5B]" />
              <h2 className="font-serif text-2xl font-bold">Returns &amp; Handmade Replacements</h2>
            </div>
            <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base">
              <li>Because each crochet creation is handcrafted and personalized to order, we do not accept general returns or change-of-mind exchanges once craftsmanship begins.</li>
              <li><strong>Damaged or Wrong Item Received:</strong> Share an unedited 360-degree unboxing video and clear photos within <strong>48 hours of delivery</strong> via <Link to="/contact" className="text-[#E66B5B] underline">Contact Us</Link>, and we will gladly send a free replacement or store refund.</li>
            </ul>
          </div>

          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCCFC0]/40 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5 text-[#232427]">
              <AlertTriangle className="w-5 h-5 text-[#E66B5B]" />
              <h2 className="font-serif text-2xl font-bold">Order Cancellations</h2>
            </div>
            <p className="text-sm sm:text-base">
              You may request cancellation within <strong>12 hours</strong> of order confirmation before custom crochet work starts. Unverified `PENDING` orders whose payment proof is not submitted or confirmed can be cancelled without penalty.
            </p>
          </div>

          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCCFC0]/40 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5 text-[#232427]">
              <ShieldCheck className="w-5 h-5 text-[#E66B5B]" />
              <h2 className="font-serif text-2xl font-bold">Manual UPI Refunds &amp; Duplicate Transfers</h2>
            </div>
            <p className="text-sm sm:text-base">
              If a customer accidentally sends an incorrect or duplicate UPI transfer, our owner verifies it directly against our bank statement and reverses excess amounts back to the originating UPI handle within <strong>3–5 business days</strong> with zero payment-gateway deductions.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
