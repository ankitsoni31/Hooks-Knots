import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  RotateCw,
  Home,
  MessageCircle,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";
import Seo from "@/components/seo/Seo";

interface ServerErrorProps {
  error?: Error | null;
  onReset?: () => void;
}

export default function ServerError({ error, onReset }: ServerErrorProps) {
  const handleReload = () => {
    if (onReset) {
      onReset();
    } else {
      window.location.reload();
    }
  };

  return (
    <div className="pt-24 pb-20 md:pt-32 md:pb-28 bg-[#F8F6F2] min-h-[85vh] flex items-center justify-center font-sans">
      <Seo
        title="500 — Studio Server Error | Hooks & Knots"
        description="Our studio experienced a temporary server error. Please refresh the page or try again shortly."
        canonicalPath="/500"
        noIndex
      />

      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        {/* Error Badge */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#811D38]/10 border border-[#811D38]/20 text-[#811D38] text-xs font-semibold tracking-[0.2em] uppercase mb-4 shadow-sm"
        >
          <AlertTriangle className="w-3.5 h-3.5 text-[#811D38]" />
          <span>Error 500 · Server Hiccup</span>
        </motion.div>

        {/* Big 500 Heading */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="my-2"
        >
          <h1 className="font-serif text-7xl sm:text-8xl md:text-9xl font-bold text-[#1F2937] tracking-tight leading-none select-none">
            5<span className="text-[#811D38]">0</span>0
          </h1>
          <p className="mt-3 font-serif text-2xl sm:text-3xl font-semibold text-[#1F2937]">
            Our Threads Got Tangled Up
          </p>
        </motion.div>

        {/* Explanation */}
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="mt-3 text-sm sm:text-base text-[#5A5A5A] max-w-lg mx-auto leading-relaxed"
        >
          Something unexpected happened on our server while preparing this
          creation. Our artisans have been notified, and we’re working on
          untangling it right now.
        </motion.p>

        {/* Optional Error Snippet (only in development or when passed) */}
        {error && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-4 p-3 bg-white/70 rounded-xl border border-[#DCCFC0] text-left text-xs font-mono text-[#811D38] max-w-md mx-auto overflow-x-auto"
          >
            {error.message || String(error)}
          </motion.div>
        )}

        {/* Action Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="mt-8 flex flex-wrap items-center justify-center gap-3 sm:gap-4"
        >
          <button
            type="button"
            onClick={handleReload}
            className="inline-flex items-center gap-2 px-6 py-2.5 sm:py-3 rounded-full bg-[#1F2937] text-white hover:bg-[#C89B3C] font-semibold text-xs sm:text-sm transition-all duration-300 shadow-md hover:shadow-lg hover:-translate-y-0.5 cursor-pointer"
          >
            <RotateCw className="w-4 h-4" />
            <span>Try Again</span>
          </button>
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-6 py-2.5 sm:py-3 rounded-full bg-white text-[#1F2937] hover:bg-[#FAF7F2] border border-[#DCCFC0] font-semibold text-xs sm:text-sm transition-all duration-300 shadow-sm hover:border-[#C89B3C]"
          >
            <Home className="w-4 h-4 text-[#C89B3C]" />
            <span>Back to Home</span>
          </Link>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 px-6 py-2.5 sm:py-3 rounded-full bg-transparent text-[#5A5A5A] hover:text-[#1F2937] font-semibold text-xs sm:text-sm transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Report Issue</span>
          </Link>
        </motion.div>

        {/* Direct WhatsApp / Help Note */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="mt-12 pt-6 border-t border-[#E8DFD5] text-xs text-[#8C827A]"
        >
          Need urgent help with an active order?{" "}
          <Link
            to="/contact"
            className="font-medium text-[#1F2937] underline decoration-[#C89B3C] hover:text-[#C89B3C] transition-colors inline-flex items-center gap-1"
          >
            Contact our Studio Support
            <ArrowRight className="w-3 h-3 text-[#C89B3C]" />
          </Link>
        </motion.div>
      </div>
    </div>
  );
}
