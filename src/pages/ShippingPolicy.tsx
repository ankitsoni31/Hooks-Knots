import { motion } from "framer-motion";
import { Truck, Clock, PackageCheck, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import Seo from "@/components/seo/Seo";

export default function ShippingPolicy() {
  return (
    <div className="pt-28 pb-20 bg-[#F8F6F2] min-h-screen">
      <Seo
        title="Shipping & Processing Times — Pan-India Delivery | Hooks & Knots"
        description="Learn about Hooks & Knots handmade crochet preparation times, custom gift box lead times, protective packaging, and pan-India shipping estimates."
        canonicalPath="/shipping-policy"
      />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-10">
          <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[#E66B5B] font-sans">
            Handmade Studio Dispatch
          </span>
          <h1 className="font-serif text-4xl md:text-5xl font-bold text-[#232427] mt-2">
            Shipping &amp; Processing Times
          </h1>
          <p className="text-[#5A5A5A] mt-3 font-sans">
            Every Hooks &amp; Knots piece is crocheted, inspected, and gift-packed by hand in our studio before dispatch.
          </p>
        </motion.div>

        <div className="space-y-6 font-sans text-[#5A5A5A]">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCCFC0]/40 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5 text-[#232427]">
              <Clock className="w-5 h-5 text-[#E66B5B]" />
              <h2 className="font-serif text-2xl font-bold">Handmade Preparation &amp; Processing</h2>
            </div>
            <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base">
              <li><strong>Payment Verification First:</strong> Orders move into production once your manual UPI screenshot is verified (typically within a few hours).</li>
              <li><strong>Ready-to-Ship Pieces:</strong> Standard bouquets, plushies, and keychains dispatch within <strong>2–4 business days</strong>.</li>
              <li><strong>Custom Colors &amp; Bulk Gift Boxes:</strong> Personalized yarn palettes or bulk event orders require <strong>7–12 business days</strong> depending on order size.</li>
            </ul>
          </div>

          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCCFC0]/40 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5 text-[#232427]">
              <Truck className="w-5 h-5 text-[#E66B5B]" />
              <h2 className="font-serif text-2xl font-bold">Pan-India Delivery Estimates</h2>
            </div>
            <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base">
              <li><strong>Metro Cities:</strong> 3–5 business days after dispatch.</li>
              <li><strong>Rest of India:</strong> 5–8 business days depending on PIN code serviceability.</li>
              <li>You can check live studio progress anytime on our <Link to="/track-order" className="text-[#E66B5B] font-semibold underline">Track Order</Link> page.</li>
            </ul>
          </div>

          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCCFC0]/40 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5 text-[#232427]">
              <PackageCheck className="w-5 h-5 text-[#E66B5B]" />
              <h2 className="font-serif text-2xl font-bold">Protective Packaging &amp; Address Accuracy</h2>
            </div>
            <p className="text-sm sm:text-base">
              Crochet bouquets are cushioned in sturdy corrugated gift cartons to preserve petal shape during transit. Please ensure your delivery PIN code and recipient mobile number are accurate at checkout so courier partners can reach you smoothly.
            </p>
            <div className="pt-2 flex items-center gap-2 text-xs text-[#232427] font-semibold">
              <MapPin className="w-4 h-4 text-[#E66B5B]" /> Need urgent event delivery?{" "}
              <Link to="/custom-orders" className="text-[#E66B5B] underline">Submit a custom inquiry before ordering.</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
