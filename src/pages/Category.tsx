import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, ShoppingBag, Loader2 } from "lucide-react";
import ProductCard from "@/components/ui/ProductCard";
import api from "@/services/api";
import type { ApiCategory, ApiProduct, ApiPaginatedResponse } from "@/types/api";

export default function Category() {
  const { categoryId } = useParams();

  const [category, setCategory] = useState<ApiCategory | null>(null);
  const [products, setProducts] = useState<ApiProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const catRes = await api.get<{ data: ApiCategory[] }>("/categories");
        const allCats = catRes.data.data;
        const foundCat = allCats.find((c) => c.slug === categoryId);

        if (!foundCat) {
          setCategory(null);
          return;
        }

        setCategory(foundCat);

        const prodRes = await api.get<{ data: ApiPaginatedResponse<ApiProduct> }>(
          `/products?category_id=${foundCat.id}&limit=100`
        );
        setProducts(prodRes.data.data.items);
      } catch (err) {
        console.error("Failed to load category data:", err);
        setError("Failed to load category.");
      } finally {
        setIsLoading(false);
      }
    };

    if (categoryId) {
      fetchData();
    }
  }, [categoryId]);

  if (isLoading) {
    return (
      <div className="min-h-screen pt-32 pb-20 flex justify-center items-center bg-[#F8F6F2]">
        <Loader2 className="w-12 h-12 text-[#C89B3C] animate-spin" />
      </div>
    );
  }

  if (error || !category) {
    return (
      <div className="min-h-screen pt-32 pb-20 flex flex-col items-center justify-center text-center px-4 bg-[#F8F6F2]">
        <h1 className="font-serif text-3xl font-bold text-[#1F2937] mb-4">Category not found</h1>
        <Link to="/" className="text-[#C89B3C] font-semibold hover:underline">Return to Home</Link>
      </div>
    );
  }

  return (
    <div className="pt-24 pb-16 md:pt-28 md:pb-20 bg-[#F8F6F2] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb / Back */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="mb-4 md:mb-6"
        >
          <Link
            to="/#categories"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#5A5A5A] hover:text-[#C89B3C] transition-colors font-sans"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Categories
          </Link>
        </motion.div>

        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-10 md:mb-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center justify-center w-14 h-14 md:w-16 md:h-16 rounded-full bg-white shadow-sm border border-[#DCCFC0]/30 mb-4"
          >
            <span className="text-3xl" role="img" aria-label={category.name}>🌸</span>
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="font-serif text-4xl md:text-5xl lg:text-6xl font-bold text-[#1F2937] leading-tight mb-2"
          >
            {category.name}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="text-base md:text-lg text-[#5A5A5A] font-sans"
          >
            {category.description}
          </motion.p>
        </div>

        {/* Products Grid */}
        {products.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8 max-w-6xl mx-auto">
            {products.map((product, index) => (
              <ProductCard key={product.id} product={product} index={index} />
            ))}
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-20 bg-white rounded-3xl border border-[#DCCFC0]/20 shadow-sm"
          >
            <ShoppingBag className="w-12 h-12 text-[#DCCFC0] mx-auto mb-4" />
            <h3 className="text-xl font-serif text-[#1F2937] mb-2">No products available in this category yet.</h3>
            <p className="text-[#5A5A5A] font-sans">We are currently crafting new pieces. Please check back later.</p>
          </motion.div>
        )}
      </div>
    </div>
  );
}
