import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Search as SearchIcon, Loader2, X } from "lucide-react";
import api from "@/services/api";
import type { ApiProduct, ApiPaginatedResponse } from "@/types/api";
import ProductCard from "@/components/ui/ProductCard";
import Seo from "@/components/seo/Seo";

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get("q") || "";
  const [inputValue, setInputValue] = useState(query);

  const [products, setProducts] = useState<ApiProduct[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setInputValue(query);
  }, [query]);

  useEffect(() => {
    const fetchSearchResults = async () => {
      if (!query.trim()) {
        setProducts([]);
        return;
      }

      try {
        setIsLoading(true);
        const res = await api.get<{ data: ApiPaginatedResponse<ApiProduct> }>(
          `/products?search=${encodeURIComponent(query)}&limit=100`
        );
        setProducts(res.data.data.items);
      } catch (err) {
        console.error("Failed to fetch search results:", err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchSearchResults();
  }, [query]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (trimmed) {
      setSearchParams({ q: trimmed });
    }
  };

  return (
    <div className="pt-24 pb-16 md:pt-28 md:pb-20 bg-[#F8F6F2] min-h-screen">
      <Seo
        title={
          query
            ? `Search: ${query} — Handmade Crochet Gifts | Hooks & Knots`
            : "Search Handmade Crochet Products | Hooks & Knots"
        }
        description="Search handmade crochet gifts, crochet flower bouquets, roses, sunflowers, plushies, and keychains at Hooks & Knots."
        canonicalPath="/search"
        noIndex
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-10 md:mb-12">
          <motion.h1
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="font-serif text-3xl md:text-4xl font-bold text-[#232427] leading-tight mb-4"
          >
            Search Collection
          </motion.h1>

          {/* Sleek Luxury Search Pill Bar */}
          <motion.form
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1 }}
            onSubmit={handleSearchSubmit}
            className="relative flex items-center h-12 sm:h-14 w-full overflow-hidden bg-white rounded-full p-1.5 pl-3.5 sm:pl-5 border-2 border-[#E66B5B] shadow-[0_8px_25px_rgba(230,107,91,0.18)] ring-4 ring-[#E66B5B]/10 transition-all duration-300 focus-within:ring-[#E66B5B]/25 focus-within:border-[#D45B49] mb-4"
          >
            <SearchIcon className="w-4 h-4 sm:w-5 sm:h-5 text-[#E66B5B] shrink-0 mr-2 sm:mr-3" />
            <input
              type="text"
              placeholder="Search keychains, bouquets, plushies, gift boxes..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              className="min-w-0 w-full flex-1 text-sm sm:text-base font-sans text-[#232427] placeholder:text-[#8C827A] outline-none bg-transparent pr-1.5"
            />
            {inputValue.trim() && (
              <button
                type="button"
                onClick={() => setInputValue("")}
                className="p-1.5 mr-1 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors shrink-0 cursor-pointer"
                title="Clear"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              className="h-full px-4 sm:px-6 bg-[#232427] hover:bg-[#E66B5B] text-white text-xs sm:text-sm font-semibold rounded-full tracking-wide transition-all duration-300 shadow-sm flex items-center justify-center shrink-0 cursor-pointer"
            >
              Search
            </button>
          </motion.form>

          <p className="text-sm md:text-base text-[#5A5A5A] font-sans">
            {query ? (
              <>
                Showing results for "
                <span className="font-semibold text-[#232427]">{query}</span>"
              </>
            ) : (
              "Type a keyword above to find handmade crochet creations"
            )}
          </p>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="py-20 flex justify-center items-center">
            <Loader2 className="w-10 h-10 text-[#E66B5B] animate-spin" />
          </div>
        )}

        {/* Products Grid */}
        {!isLoading && query && products.length > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 max-w-7xl mx-auto">
            {products.map((product, index) => (
              <ProductCard key={product.id} product={product} index={index} />
            ))}
          </div>
        )}

        {/* Empty State */}
        {!isLoading && query && products.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-20 bg-white rounded-3xl border border-[#DCCFC0]/20 shadow-sm max-w-3xl mx-auto"
          >
            <SearchIcon className="w-12 h-12 text-[#DCCFC0] mx-auto mb-4" />
            <h3 className="text-xl font-serif text-[#232427] mb-2">No products found</h3>
            <p className="text-[#5A5A5A] font-sans mb-6">
              We couldn't find anything matching "{query}". Try different keywords like "rose", "bouquet", or "plushie".
            </p>
            <Link
              to="/categories"
              className="inline-block px-8 py-3 bg-[#232427] text-white font-semibold rounded-xl hover:bg-[#E66B5B] transition-colors font-sans shadow-sm"
            >
              Explore Collections
            </Link>
          </motion.div>
        )}
      </div>
    </div>
  );
}
