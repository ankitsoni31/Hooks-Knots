import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Search, X, Sparkles } from "lucide-react";

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const POPULAR_SEARCHES = [
  { label: "Bouquets", query: "bouquet", icon: "🌸" },
  { label: "Plushies", query: "plushie", icon: "🧸" },
  { label: "Keychains", query: "keychain", icon: "🔑" },
  { label: "Gift Boxes", query: "gift box", icon: "🎁" },
  { label: "Sunflowers", query: "sunflower", icon: "🌻" },
  { label: "Roses", query: "rose", icon: "🌹" },
];

export default function SearchModal({ isOpen, onClose }: SearchModalProps) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 80);
      return () => clearTimeout(timer);
    } else {
      setQuery("");
    }
  }, [isOpen]);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const executeSearch = (searchTerm: string) => {
    const trimmed = searchTerm.trim();
    if (trimmed) {
      navigate(`/search?q=${encodeURIComponent(trimmed)}`);
      onClose();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeSearch(query);
  };

  const handleQuickSearch = (searchTerm: string) => {
    setQuery(searchTerm);
    executeSearch(searchTerm);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] flex items-start justify-center pt-[12vh] sm:pt-[15vh] px-4"
        >
          {/* Backdrop with subtle blur */}
          <div
            className="absolute inset-0 bg-[#1F2937]/60 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.96 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="relative w-full max-w-2xl"
          >
            {/* Top Close Bar */}
            <div className="flex items-center justify-between mb-3 px-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider uppercase text-[#C89B3C]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Search Studio Collection</span>
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close search"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white/90 hover:text-white transition-colors text-xs font-sans font-medium"
              >
                <span>Close</span>
                <span className="text-[10px] bg-white/20 px-1.5 py-0.5 rounded text-white/80">ESC</span>
                <X className="w-3.5 h-3.5 ml-0.5" />
              </button>
            </div>

            {/* Sleek Luxury Search Bar Pill */}
            <form
              onSubmit={handleSubmit}
              className="relative flex items-center h-12 sm:h-14 w-full bg-white rounded-full p-1.5 pl-4 sm:pl-5 border-2 border-[#C89B3C] shadow-[0_10px_35px_rgba(200,155,60,0.22)] ring-4 ring-[#C89B3C]/10 transition-all duration-300 focus-within:ring-[#C89B3C]/30 focus-within:border-[#B8892F]"
            >
              <Search className="w-5 h-5 text-[#C89B3C] shrink-0 mr-3" />

              <input
                ref={inputRef}
                type="text"
                placeholder="Search keychains, bouquets, plushies, gift boxes..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="flex-1 text-sm sm:text-base font-sans text-[#1F2937] placeholder:text-[#8C827A] outline-none bg-transparent pr-2"
              />

              {query.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    inputRef.current?.focus();
                  }}
                  className="p-1.5 mr-1.5 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors"
                  title="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              <button
                type="submit"
                className="h-full px-5 sm:px-6 bg-[#1F2937] hover:bg-[#C89B3C] text-white text-xs sm:text-sm font-semibold rounded-full tracking-wide transition-all duration-300 shadow-sm flex items-center justify-center shrink-0 cursor-pointer"
              >
                Search
              </button>
            </form>

            {/* Popular Quick-Search Suggestions */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 px-2 text-xs font-sans">
              <span className="text-white/80 text-[11px] uppercase tracking-wider font-semibold mr-1">
                Popular:
              </span>
              {POPULAR_SEARCHES.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleQuickSearch(item.query)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 hover:bg-white text-white hover:text-[#1F2937] border border-white/20 transition-all duration-200 text-xs shadow-sm hover:scale-105 backdrop-blur-sm"
                >
                  <span>{item.icon}</span>
                  <span className="font-medium">{item.label}</span>
                </button>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
