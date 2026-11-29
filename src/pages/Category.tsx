import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, ShoppingBag, Loader2 } from "lucide-react";
import ProductCard from "@/components/ui/ProductCard";
import Seo from "@/components/seo/Seo";
import api from "@/services/api";
import { resolveImageUrl } from "@/lib/utils";
import { getCategorySeo } from "@/data/seo";
import type { ApiCategory, ApiProduct, ApiPaginatedResponse } from "@/types/api";

export default function Category() {
  const { categoryId } = useParams();

  const [category, setCategory] = useState<ApiCategory | null>(null);
  const [otherCategories, setOtherCategories] = useState<ApiCategory[]>([]);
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
          setOtherCategories(allCats);
          return;
        }

        setCategory(foundCat);
        setOtherCategories(allCats.filter((c) => c.id !== foundCat.id));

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
        <Loader2 className="w-12 h-12 text-[#E66B5B] animate-spin" />
      </div>
    );
  }

  if (error || !category) {
    return (
      <div className="min-h-screen pt-32 pb-20 flex flex-col items-center justify-center text-center px-4 bg-[#F8F6F2]">
        <Seo
          title="Category Not Found | Hooks & Knots"
          description="Explore handmade crochet gifts, bouquets, flowers, plushies, and keychains at Hooks & Knots."
          noIndex
        />
        <h1 className="font-serif text-3xl font-bold text-[#232427] mb-4">Category not found</h1>
        <Link to="/shop" className="text-[#E66B5B] font-semibold hover:underline">Browse All Handmade Products</Link>
      </div>
    );
  }

  const categorySeo = getCategorySeo(category, products.length);

  return (
    <div className="pt-24 pb-16 md:pt-28 md:pb-20 bg-[#F8F6F2] min-h-screen">
      <Seo
        title={categorySeo.title}
        description={categorySeo.description}
        keywords={categorySeo.keywords}
        canonicalPath={`/shop/${category.slug}`}
        ogImage={categorySeo.ogImage}
        jsonLd={categorySeo.jsonLd}
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb / Back */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="mb-4 md:mb-6 flex flex-wrap items-center justify-between gap-3"
        >
          <Link
            to="/categories"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#5A5A5A] hover:text-[#E66B5B] transition-colors font-sans"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Categories
          </Link>
          <nav aria-label="Breadcrumb" className="text-xs text-[#5A5A5A] font-sans flex items-center gap-2">
            <Link to="/" className="hover:text-[#E66B5B]">Home</Link>
            <span>/</span>
            <Link to="/shop" className="hover:text-[#E66B5B]">Shop</Link>
            <span>/</span>
            <span className="text-[#232427] font-semibold">{category.name}</span>
          </nav>
        </motion.div>

        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-10 md:mb-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center justify-center w-16 h-16 md:w-20 md:h-20 rounded-full bg-white shadow-sm border border-[#DCCFC0]/30 mb-4 overflow-hidden"
          >
            {category.image_url ? (
              <img
                src={resolveImageUrl(category.image_url)}
                alt={`${category.name} — Handmade Crochet Collection by Hooks & Knots`}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-3xl" role="img" aria-label={category.name}>🌸</span>
            )}
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="font-serif text-4xl md:text-5xl lg:text-6xl font-bold text-[#232427] leading-tight mb-2"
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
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
            <h2 className="text-xl font-serif text-[#232427] mb-2">No products available in this category yet.</h2>
            <p className="text-[#5A5A5A] font-sans mb-5">We are currently crafting new pieces. Explore our other handmade collections or request a custom order.</p>
            <Link to="/custom-orders" className="inline-block px-6 py-2.5 bg-[#232427] text-white text-sm font-semibold rounded-xl hover:bg-[#E66B5B] transition-colors font-sans">
              Request Custom Crochet Order
            </Link>
          </motion.div>
        )}

        {/* Internal Linking to Other Categories */}
        {otherCategories.length > 0 && (
          <section aria-label="Explore Other Categories" className="mt-14 pt-10 border-t border-[#DCCFC0]/40 text-center">
            <h2 className="font-serif text-xl md:text-2xl font-bold text-[#232427] mb-4">
              Explore More Handmade Crochet Categories
            </h2>
            <div className="flex flex-wrap justify-center gap-2.5 font-sans">
              {otherCategories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/shop/${cat.slug}`}
                  className="px-4 py-2 rounded-full bg-white border border-[#DCCFC0]/50 text-xs sm:text-sm font-medium text-[#232427] hover:border-[#E66B5B] hover:text-[#E66B5B] transition-colors"
                >
                  {cat.name}
                </Link>
              ))}
              <Link
                to="/custom-orders"
                className="px-4 py-2 rounded-full bg-[#232427] text-white text-xs sm:text-sm font-medium hover:bg-[#E66B5B] transition-colors"
              >
                Custom &amp; Bulk Gifts
              </Link>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
