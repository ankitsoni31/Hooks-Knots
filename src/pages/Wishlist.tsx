import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Heart, Loader2, Bell, ShoppingBag, CheckCircle2 } from "lucide-react";
import { useWishlist } from "@/hooks/useWishlist";
import { useCart } from "@/hooks/useCart";
import { useAuth } from "@/hooks/useAuth";
import api from "@/services/api";
import type { ApiProduct } from "@/types/api";
import ProductCard from "@/components/ui/ProductCard";
import Seo from "@/components/seo/Seo";
import type { AxiosResponse } from "axios";

export default function Wishlist() {
  const { items: wishlistIds, toggleItem } = useWishlist();
  const { addItem } = useCart();
  const { user } = useAuth();
  const [products, setProducts] = useState<ApiProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [alertEmails, setAlertEmails] = useState<Record<number, string>>({});
  const [alertSaved, setAlertSaved] = useState<Record<number, string>>({});
  const [alertSubmitting, setAlertSubmitting] = useState<number | null>(null);
  const [movedAll, setMovedAll] = useState(false);

  useEffect(() => {
    const fetchWishlistProducts = async () => {
      if (wishlistIds.length === 0) {
        setProducts([]);
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        const productPromises = wishlistIds.map((id) => api.get<{ data: ApiProduct }>(`/products/${id}`));
        const responses = await Promise.allSettled(productPromises);

        const fetchedProducts = responses
          .filter((res): res is PromiseFulfilledResult<AxiosResponse<{ data: ApiProduct }>> => res.status === "fulfilled")
          .map((res) => res.value.data.data);

        setProducts(fetchedProducts);
      } catch (err) {
        console.error("Failed to load wishlist products:", err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchWishlistProducts();
  }, [wishlistIds]);

  const inStockProducts = products.filter((p) => p.stock > 0);
  const outOfStockProducts = products.filter((p) => p.stock <= 0);

  const handleMoveAllToCart = () => {
    for (const p of inStockProducts) {
      const primaryImage =
        p.images?.find((img) => img.is_primary)?.file_path ||
        p.images?.[0]?.file_path ||
        "/images/hero-bouquet.png";
      addItem({
        product_id: p.id,
        slug: p.slug,
        name: p.name,
        price: Number(p.discount_price || p.price),
        image: primaryImage,
      });
    }
    setMovedAll(true);
    setTimeout(() => setMovedAll(false), 2000);
  };

  const handleRestockSubscribe = async (e: React.FormEvent, product: ApiProduct) => {
    e.preventDefault();
    const email = (alertEmails[product.id] ?? user?.email ?? "").trim();
    if (!email) return;

    setAlertSubmitting(product.id);
    try {
      const res = await api.post(`/products/${product.id}/stock-alert`, {
        email,
        customer_name: user ? `${user.first_name} ${user.last_name}`.trim() : undefined,
      });
      setAlertSaved((prev) => ({ ...prev, [product.id]: res.data?.message || "Subscribed for restock alert!" }));
    } catch (err: any) {
      setAlertSaved((prev) => ({
        ...prev,
        [product.id]: err.response?.data?.message || "Unable to subscribe. Check email address.",
      }));
    } finally {
      setAlertSubmitting(null);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen pt-32 pb-20 flex justify-center items-center bg-[#F8F6F2]">
        <Loader2 className="w-12 h-12 text-[#E66B5B] animate-spin" />
      </div>
    );
  }

  return (
    <div className="pt-24 pb-16 md:pt-28 md:pb-20 bg-[#F8F6F2] min-h-screen">
      <Seo title="My Wishlist | Hooks & Knots" description="Saved handmade crochet gifts in your Hooks & Knots wishlist." canonicalPath="/wishlist" noIndex />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-10 md:mb-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center justify-center w-14 h-14 md:w-16 md:h-16 rounded-full bg-white shadow-sm border border-[#DCCFC0]/30 mb-4"
          >
            <Heart className="w-6 h-6 text-[#E66B5B] fill-[#E66B5B]/10" />
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="font-serif text-4xl md:text-5xl lg:text-6xl font-bold text-[#232427] leading-tight mb-2"
          >
            Your Wishlist
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="text-base md:text-lg text-[#5A5A5A] font-sans"
          >
            Handmade favourites you have saved, plus instant alerts if any piece sells out.
          </motion.p>

          {inStockProducts.length > 0 && (
            <div className="mt-6 flex flex-wrap justify-center gap-3 font-sans">
              <button
                type="button"
                onClick={handleMoveAllToCart}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#232427] text-white rounded-xl text-sm font-semibold hover:bg-[#E66B5B] transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                {movedAll ? "Added Available Items!" : `Add All In-Stock (${inStockProducts.length}) to Cart`}
              </button>
              <Link
                to="/cart"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-white border border-[#DCCFC0] text-[#232427] rounded-xl text-sm font-semibold hover:bg-[#EDE6DB] transition-colors"
              >
                View Cart
              </Link>
            </div>
          )}
        </div>

        {products.length > 0 ? (
          <div className="space-y-12">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 max-w-7xl mx-auto">
              {products.map((product, index) => (
                <ProductCard key={product.id} product={product} index={index} />
              ))}
            </div>

            {outOfStockProducts.length > 0 && (
              <div className="bg-white rounded-3xl border border-[#DCCFC0]/40 p-6 md:p-8 shadow-sm max-w-4xl mx-auto font-sans">
                <div className="flex items-center gap-2.5 mb-2">
                  <Bell className="w-5 h-5 text-[#E66B5B]" />
                  <h2 className="font-serif text-2xl font-bold text-[#232427]">Back-in-Stock Waitlist Alerts</h2>
                </div>
                <p className="text-sm text-[#5A5A5A] mb-6">
                  {outOfStockProducts.length} saved piece{outOfStockProducts.length > 1 ? "s are" : " is"} currently out of stock. Subscribe below to receive an email as soon as fresh handmade batches are ready.
                </p>
                <div className="space-y-4">
                  {outOfStockProducts.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-[#F8F6F2] border border-[#DCCFC0]/40"
                    >
                      <div>
                        <div className="font-serif font-bold text-[#232427]">{p.name}</div>
                        <button
                          type="button"
                          onClick={() => toggleItem(p.id)}
                          className="text-xs text-[#5A5A5A] hover:text-red-500 mt-0.5"
                        >
                          Remove from wishlist
                        </button>
                      </div>
                      {alertSaved[p.id] ? (
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-2 rounded-xl border border-emerald-200">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>{alertSaved[p.id]}</span>
                        </div>
                      ) : (
                        <form onSubmit={(e) => handleRestockSubscribe(e, p)} className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                          <input
                            type="email"
                            required
                            placeholder="Enter your email address"
                            value={alertEmails[p.id] ?? user?.email ?? ""}
                            onChange={(e) => setAlertEmails((prev) => ({ ...prev, [p.id]: e.target.value }))}
                            className="px-3.5 py-2 text-sm bg-white border border-[#DCCFC0]/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E66B5B]/40"
                          />
                          <button
                            type="submit"
                            disabled={alertSubmitting === p.id}
                            className="px-4 py-2 bg-[#232427] text-white text-xs sm:text-sm font-semibold rounded-xl hover:bg-[#E66B5B] transition-colors shrink-0 disabled:opacity-50"
                          >
                            {alertSubmitting === p.id ? "Saving..." : "Notify Me"}
                          </button>
                        </form>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-20 bg-white rounded-3xl border border-[#DCCFC0]/20 shadow-sm max-w-3xl mx-auto"
          >
            <Heart className="w-12 h-12 text-[#DCCFC0] mx-auto mb-4" />
            <h3 className="text-xl font-serif text-[#232427] mb-2">Your wishlist is empty</h3>
            <p className="text-[#5A5A5A] font-sans mb-6">Explore our collections and save pieces you love!</p>
            <Link
              to="/shop"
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
