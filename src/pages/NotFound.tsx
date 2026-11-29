import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Home,
  ShoppingBag,
  Search,
  Sparkles,
  HelpCircle,
  ArrowRight,
} from "lucide-react";
import Seo from "@/components/seo/Seo";

const SUGGESTED_LINKS = [
  { label: "Crochet Flowers", path: "/shop/flowers", icon: "🌸" },
  { label: "Bouquets", path: "/shop/bouquets", icon: "💐" },
  { label: "Plushies", path: "/shop/plushies", icon: "🧸" },
  { label: "Keychains", path: "/shop/keychains", icon: "🔑" },
  { label: "Gift Boxes", path: "/shop/gift-boxes", icon: "🎁" },
  { label: "Custom Studio", path: "/custom-orders", icon: "✨" },
];

export default function NotFound() {
  const [searchQuery, setSearchQuery] = useState("");
  const navigate = useNavigate();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <div className="pt-24 pb-20 md:pt-32 md:pb-28 bg-[#F8F6F2] min-h-[85vh] flex items-center justify-center font-sans">
      <Seo
        title="404 — Page Not Found | Hooks & Knots"
        description="The page you are looking for might have been moved, renamed, or untangled. Explore our handmade crochet creations."
        canonicalPath="/404"
        noIndex
      />

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        {/* Animated Badge & Motif */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#E66B5B]/10 border border-[#E66B5B]/20 text-[#D45B49] text-xs font-semibold tracking-[0.2em] uppercase mb-4 shadow-sm"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#E66B5B]" />
          <span>Error 404 · Thread Lost</span>
        </motion.div>

        {/* Big Stylized 404 Heading with Yarn Ball Motif */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="relative my-2"
        >
          <h1 className="font-serif text-7xl sm:text-8xl md:text-9xl font-bold text-[#232427] tracking-tight leading-none select-none">
            4<span className="text-[#E66B5B]">0</span>4
          </h1>
          <p className="mt-3 font-serif text-2xl sm:text-3xl font-semibold text-[#232427]">
            Looks Like This Thread Got Untangled
          </p>
        </motion.div>

        {/* Friendly Description */}
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="mt-3 text-sm sm:text-base text-[#5A5A5A] max-w-lg mx-auto leading-relaxed"
        >
          The page you’re looking for doesn’t exist or has wandered off into the
          yarn stash. Let’s get you back to our studio creations!
        </motion.p>

        {/* Inline Search Bar */}
        <motion.form
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.25 }}
          onSubmit={handleSearchSubmit}
          className="relative flex items-center h-12 sm:h-13 w-full max-w-md mx-auto mt-6 bg-white rounded-full p-1 pl-4 sm:pl-5 border-2 border-[#E66B5B] shadow-[0_6px_20px_rgba(230,107,91,0.15)] ring-4 ring-[#E66B5B]/10 transition-all focus-within:ring-[#E66B5B]/25"
        >
          <Search className="w-4 h-4 text-[#E66B5B] shrink-0 mr-2.5" />
          <input
            type="text"
            placeholder="Search flowers, plushies, bouquets..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 text-xs sm:text-sm font-sans text-[#232427] placeholder:text-[#8C827A] outline-none bg-transparent pr-2"
          />
          <button
            type="submit"
            className="h-full px-4 sm:px-5 bg-[#232427] hover:bg-[#E66B5B] text-white text-xs font-semibold rounded-full tracking-wide transition-all duration-300 shadow-sm flex items-center justify-center shrink-0"
          >
            Search
          </button>
        </motion.form>

        {/* Main Action Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="mt-8 flex flex-wrap items-center justify-center gap-3 sm:gap-4"
        >
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-6 py-2.5 sm:py-3 rounded-full bg-[#232427] text-white hover:bg-[#E66B5B] font-semibold text-xs sm:text-sm transition-all duration-300 shadow-md hover:shadow-lg hover:-translate-y-0.5"
          >
            <Home className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 px-6 py-2.5 sm:py-3 rounded-full bg-white text-[#232427] hover:bg-[#F8F6F2] border border-[#DCCFC0] font-semibold text-xs sm:text-sm transition-all duration-300 shadow-sm hover:border-[#E66B5B]"
          >
            <ShoppingBag className="w-4 h-4 text-[#E66B5B]" />
            <span>Explore Shop</span>
          </Link>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 px-6 py-2.5 sm:py-3 rounded-full bg-transparent text-[#5A5A5A] hover:text-[#232427] font-semibold text-xs sm:text-sm transition-colors"
          >
            <HelpCircle className="w-4 h-4" />
            <span>Contact Studio</span>
          </Link>
        </motion.div>

        {/* Quick Suggested Categories */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="mt-12 pt-8 border-t border-[#E8DFD5] max-w-xl mx-auto"
        >
          <p className="text-xs uppercase tracking-wider font-semibold text-[#8C827A] mb-3">
            Popular Studio Collections
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {SUGGESTED_LINKS.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-[#F8F6F2] text-[#232427] border border-[#EAE2D8] text-xs font-medium transition-all shadow-xs hover:border-[#E66B5B] hover:text-[#E66B5B]"
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
                <ArrowRight className="w-3 h-3 text-[#E66B5B]" />
              </Link>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
