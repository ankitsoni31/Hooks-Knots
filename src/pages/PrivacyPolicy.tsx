import { motion } from "framer-motion";
import { Lock, Database, Mail } from "lucide-react";
import Seo from "@/components/seo/Seo";

export default function PrivacyPolicy() {
  return (
    <div className="pt-28 pb-20 bg-[#F8F6F2] min-h-screen">
      <Seo
        title="Privacy Policy — Customer Data & UPI Proof Security | Hooks & Knots"
        description="Understand how Hooks & Knots handles your order details, shipping information, and private UPI payment verification screenshots."
        canonicalPath="/privacy-policy"
      />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-10">
          <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[#E66B5B] font-sans">
            Data Protection
          </span>
          <h1 className="font-serif text-4xl md:text-5xl font-bold text-[#232427] mt-2">
            Privacy Policy
          </h1>
          <p className="text-[#5A5A5A] mt-3 font-sans">
            We respect your privacy and collect only what is strictly necessary to handcraft and deliver your orders safely.
          </p>
        </motion.div>

        <div className="space-y-6 font-sans text-[#5A5A5A]">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCCFC0]/40 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5 text-[#232427]">
              <Database className="w-5 h-5 text-[#E66B5B]" />
              <h2 className="font-serif text-2xl font-bold">Information We Collect</h2>
            </div>
            <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base">
              <li><strong>Order &amp; Delivery Information:</strong> Name, email, phone number, shipping address, and gift notes solely to fulfill your purchase and send order updates.</li>
              <li><strong>UPI Payment Proofs:</strong> Uploaded payment screenshots and optional UTR reference numbers used exclusively by Hooks &amp; Knots administrators to verify bank receipt.</li>
              <li><strong>No Card or Banking Credentials Stored:</strong> Because payments happen directly in your own UPI app, we never see or store your PIN, card numbers, or bank passwords.</li>
            </ul>
          </div>

          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCCFC0]/40 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5 text-[#232427]">
              <Lock className="w-5 h-5 text-[#E66B5B]" />
              <h2 className="font-serif text-2xl font-bold">Private Proof Access</h2>
            </div>
            <p className="text-sm sm:text-base">
              Uploaded payment screenshots are stored in private server/database storage — never exposed on public URLs or indexed directories — and can only be inspected by authenticated studio administrators for verification and audit compliance.
            </p>
          </div>

          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCCFC0]/40 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5 text-[#232427]">
              <Mail className="w-5 h-5 text-[#E66B5B]" />
              <h2 className="font-serif text-2xl font-bold">Data Removal &amp; Questions</h2>
            </div>
            <p className="text-sm sm:text-base">
              We never sell or rent customer details to third parties. To update or request deletion of your contact data, reach out via hello@hooksxknots.com.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
