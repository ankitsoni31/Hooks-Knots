import { motion } from "framer-motion";
import { FileText, ShoppingBag, CreditCard, Package, ShieldAlert, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import Seo from "@/components/seo/Seo";

export default function TermsAndConditions() {
  return (
    <div className="pt-28 pb-20 bg-[#F8F6F2] min-h-screen">
      <Seo
        title="Terms & Conditions — Ordering, Payments & Handmade Care | Hooks & Knots"
        description="Read the Terms and Conditions for browsing and ordering handmade crochet gifts, bouquets, plushies, and custom pieces from Hooks & Knots."
        canonicalPath="/terms-and-conditions"
      />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-10">
          <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[#E66B5B] font-sans">
            Legal &amp; Policies
          </span>
          <h1 className="font-serif text-4xl md:text-5xl font-bold text-[#232427] mt-2">
            Terms &amp; Conditions
          </h1>
          <p className="text-[#5A5A5A] mt-3 font-sans">
            Please read these terms carefully before placing an order with Hooks &amp; Knots. By using our website, you agree to these Terms &amp; Conditions.
          </p>
        </motion.div>

        <div className="space-y-6 font-sans text-[#5A5A5A]">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCCFC0]/40 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5 text-[#232427]">
              <FileText className="w-5 h-5 text-[#E66B5B]" />
              <h2 className="font-serif text-2xl font-bold">1. Use of Website &amp; Accounts</h2>
            </div>
            <p className="text-sm sm:text-base leading-relaxed">
              By accessing Hooks &amp; Knots, you agree to use this website solely for lawful personal shopping or legitimate custom/bulk inquiries. You are responsible for maintaining the confidentiality of your account credentials and providing accurate contact and delivery details when placing an order.
            </p>
          </div>

          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCCFC0]/40 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5 text-[#232427]">
              <ShoppingBag className="w-5 h-5 text-[#E66B5B]" />
              <h2 className="font-serif text-2xl font-bold">2. Handmade Products &amp; Natural Variations</h2>
            </div>
            <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base">
              <li>Every Hooks &amp; Knots bouquet, flower stem, plushie, keychain, and gift box is handcrafted stitch by stitch. Slight variations in shape, yarn texture, or dimensions are natural characteristics of handmade craft.</li>
              <li>Product colors on your screen may vary slightly depending on display calibration and yarn dye batches.</li>
              <li>All items remain subject to studio stock availability and crafting capacity.</li>
            </ul>
          </div>

          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCCFC0]/40 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5 text-[#232427]">
              <CreditCard className="w-5 h-5 text-[#E66B5B]" />
              <h2 className="font-serif text-2xl font-bold">3. Pricing, Coupons &amp; UPI Payments</h2>
            </div>
            <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base">
              <li>All listed prices are in Indian Rupees (INR). We reserve the right to update product pricing, promotional discounts, or coupon rules at any time prior to order confirmation.</li>
              <li>Orders are processed after UPI payment submission and manual verification of the uploaded payment proof and transaction reference.</li>
              <li>Orders with unverified, incomplete, or mismatched payment proofs may be paused or cancelled until valid confirmation is received.</li>
            </ul>
          </div>

          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCCFC0]/40 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5 text-[#232427]">
              <Package className="w-5 h-5 text-[#E66B5B]" />
              <h2 className="font-serif text-2xl font-bold">4. Shipping, Returns &amp; Custom Orders</h2>
            </div>
            <p className="text-sm sm:text-base leading-relaxed">
              Standard dispatch and delivery timelines are outlined in our{" "}
              <Link to="/shipping-policy" className="text-[#E66B5B] font-semibold hover:underline">
                Shipping &amp; Processing Policy
              </Link>
              . Because all creations are handmade (and often personalized), returns are governed by our{" "}
              <Link to="/refund-policy" className="text-[#E66B5B] font-semibold hover:underline">
                Return &amp; Refund Policy
              </Link>
              , including damaged-in-transit replacements reported within 48 hours of delivery. Custom &amp; bulk quote requests submitted via{" "}
              <Link to="/custom-orders" className="text-[#E66B5B] font-semibold hover:underline">
                Custom &amp; Bulk Orders
              </Link>{" "}
              are confirmed separately based on scope and event timelines.
            </p>
          </div>

          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCCFC0]/40 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5 text-[#232427]">
              <ShieldAlert className="w-5 h-5 text-[#E66B5B]" />
              <h2 className="font-serif text-2xl font-bold">5. Intellectual Property &amp; Privacy</h2>
            </div>
            <p className="text-sm sm:text-base leading-relaxed">
              All brand names, product photography, text content, and studio designs on Hooks &amp; Knots belong to Hooks &amp; Knots and may not be copied or redistributed without permission. Personal data and UPI payment proofs are handled in accordance with our{" "}
              <Link to="/privacy-policy" className="text-[#E66B5B] font-semibold hover:underline">
                Privacy Policy
              </Link>
              .
            </p>
          </div>

          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCCFC0]/40 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5 text-[#232427]">
              <Mail className="w-5 h-5 text-[#E66B5B]" />
              <h2 className="font-serif text-2xl font-bold">6. Contact &amp; Updates</h2>
            </div>
            <p className="text-sm sm:text-base leading-relaxed">
              We may update these Terms &amp; Conditions periodically to reflect store improvements or legal requirements. For any questions, please reach us at{" "}
              <a href="mailto:hello@hooksxknots.com" className="text-[#E66B5B] font-semibold hover:underline">
                hello@hooksxknots.com
              </a>{" "}
              or through our{" "}
              <Link to="/contact" className="text-[#E66B5B] font-semibold hover:underline">
                Contact Us
              </Link>{" "}
              page.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
