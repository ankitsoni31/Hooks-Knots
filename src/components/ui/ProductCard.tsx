import { useState } from "react";
import { motion } from "framer-motion";
import { ShoppingBag, Heart, Star, Zap, Check, Bell } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "@/hooks/useCart";
import { useWishlist } from "@/hooks/useWishlist";
import { resolveImageUrl } from "@/lib/utils";
import { showAddedToCartToast } from "@/lib/cartToast";
import type { ApiProduct } from "@/types/api";

interface ProductCardProps {
  product: ApiProduct;
  index: number;
}

export default function ProductCard({ product, index }: ProductCardProps) {
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { hasItem, toggleItem } = useWishlist();
  const [justAdded, setJustAdded] = useState(false);
  const isWishlisted = hasItem(product.id);

  // Handle prices (sometimes string from DB, sometimes number)
  const price = Number(product.discount_price || product.price);
  const originalPrice = product.discount_price ? Number(product.price) : undefined;

  // Find primary image or fallback
  const primaryImage =
    product.images?.find((img) => img.is_primary)?.file_path ||
    product.images?.[0]?.file_path ||
    "/images/hero-bouquet.png";

  const isOutOfStock = product.stock <= 0;
  const productUrl = `/product/${product.slug || product.id}`;

  const rating = product.rating && Number(product.rating) > 0 ? Number(product.rating) : 4.9;
  const reviewCount = product.review_count !== undefined ? Number(product.review_count) : 0;

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addItem({
      product_id: product.id,
      slug: product.slug,
      name: product.name,
      price,
      image: primaryImage,
    });
    showAddedToCartToast({
      name: product.name,
      image: primaryImage,
      price,
      onViewCart: () => navigate("/cart"),
    });
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1500);
  };

  const handleBuyNow = () => {
    if (isOutOfStock) return;
    addItem({
      product_id: product.id,
      slug: product.slug,
      name: product.name,
      price,
      image: primaryImage,
    });
    navigate("/checkout");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: Math.min(index, 6) * 0.08, ease: "easeOut" }}
      className={`group relative bg-white rounded-xl sm:rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-500 border border-[#DCCFC0]/30 flex flex-col h-full ${isOutOfStock ? "opacity-90" : ""
        }`}
    >
      {/* Image Container */}
      <div className="relative aspect-square overflow-hidden bg-[#F8F6F2]">
        <Link to={productUrl} className="block w-full h-full">
          <img
            src={resolveImageUrl(primaryImage)}
            alt={`${product.name} — Handmade ${product.category_name || "Crochet Gift"} by Hooks & Knots`}
            loading="lazy"
            decoding="async"
            className={`w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 ${isOutOfStock ? "grayscale-[40%]" : ""
              }`}
          />
        </Link>

        {/* Badge */}
        {product.featured && !isOutOfStock && (
          <span className="absolute top-2 left-2 sm:top-3 sm:left-3 px-2 py-0.5 sm:px-3 sm:py-1 text-[9px] sm:text-[10px] font-semibold tracking-wider uppercase bg-[#232427] text-white rounded-full">
            Featured
          </span>
        )}
        {isOutOfStock && (
          <span className="absolute top-2 left-2 sm:top-3 sm:left-3 px-2 py-0.5 sm:px-3 sm:py-1 text-[9px] sm:text-[10px] font-semibold tracking-wider uppercase bg-[#E66B5B] text-white rounded-full">
            Out of Stock
          </span>
        )}

        {/* Wishlist Button */}
        <button
          type="button"
          onClick={() => toggleItem(product.id)}
          aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
          className="absolute top-2 right-2 sm:top-3 sm:right-3 p-1.5 sm:p-2 rounded-full bg-white/90 backdrop-blur-sm shadow-sm hover:bg-white transition-all duration-300 hover:scale-110 z-10"
        >
          <Heart
            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 transition-colors duration-300 ${isWishlisted ? "fill-[#E66B5B] text-[#E66B5B]" : "text-[#232427]"
              }`}
          />
        </button>
      </div>

      {/* Product Info */}
      <div className="p-2.5 sm:p-4 md:p-5 flex flex-col flex-1">
        {product.category_slug ? (
          <Link
            to={`/shop/${product.category_slug}`}
            className="text-[9px] sm:text-[10px] font-semibold tracking-wider uppercase text-[#5A806A] hover:text-[#E66B5B] transition-colors mb-1 font-sans self-start truncate max-w-full"
          >
            {product.category_name || "Hooks & Knots"}
          </Link>
        ) : (
          <p className="text-[9px] sm:text-[10px] font-semibold tracking-wider uppercase text-[#5A806A] mb-1 font-sans truncate">
            {product.category_name || "Hooks & Knots"}
          </p>
        )}
        <Link to={productUrl}>
          <h3 className="font-serif text-sm sm:text-base md:text-lg font-semibold text-[#232427] group-hover:text-[#E66B5B] transition-colors duration-300 line-clamp-2 leading-snug">
            {product.name}
          </h3>
        </Link>

        {/* Rating */}
        <div className="flex items-center gap-0.5 sm:gap-1 mt-1.5 sm:mt-2">
          {[...Array(5)].map((_, i) => (
            <Star
              key={i}
              className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${i < Math.floor(rating)
                ? "fill-[#E66B5B] text-[#E66B5B]"
                : "text-gray-200"
                }`}
            />
          ))}
          <span className="text-[11px] sm:text-xs text-[#5A5A5A] ml-1 font-sans">
            {reviewCount > 0 ? `(${reviewCount})` : "(New)"}
          </span>
        </div>

        {/* Price */}
        <div className="flex items-center flex-wrap gap-1.5 sm:gap-2 mt-2 sm:mt-3">
          <span className="text-sm sm:text-lg font-bold text-[#232427] font-sans">
            ₹{price.toLocaleString("en-IN")}
          </span>
          {originalPrice && (
            <span className="text-[11px] sm:text-sm text-[#999] line-through font-sans">
              ₹{originalPrice.toLocaleString("en-IN")}
            </span>
          )}
          {originalPrice && (
            <span className="text-[10px] sm:text-xs font-semibold text-[#E66B5B] bg-[#E66B5B]/10 px-1.5 sm:px-2 py-0.5 rounded-full">
              {Math.round(((originalPrice - price) / originalPrice) * 100)}% OFF
            </span>
          )}
        </div>

        {/* Always-visible Actions (Mobile + Desktop) */}
        <div className="mt-auto pt-2.5 sm:pt-4">
          {isOutOfStock ? (
            <Link
              to={`${productUrl}#stock-alert`}
              className="w-full flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 px-2 sm:px-3 text-[#232427] text-[11px] sm:text-sm font-medium rounded-xl bg-[#F8F6F2] border border-[#DCCFC0] hover:border-[#E66B5B] hover:text-[#E66B5B] transition-colors font-sans text-center"
            >
              <Bell className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#E66B5B] shrink-0" /> Notify Me on Restock
            </Link>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2 font-sans">
              <button
                type="button"
                onClick={handleAddToCart}
                className={`flex items-center justify-center gap-1.5 py-1.5 sm:py-2 px-2 sm:px-3 text-xs sm:text-[13px] font-medium rounded-lg border transition-colors duration-200 cursor-pointer whitespace-nowrap ${justAdded
                  ? "bg-[#5A806A] border-[#5A806A] text-white"
                  : "bg-[#F8F6F2] border-[#E0D6C9] text-[#232427] hover:border-[#E66B5B] hover:text-[#E66B5B]"
                  }`}
              >
                {justAdded ? (
                  <>
                    <Check className="w-3.5 h-3.5 shrink-0" /> Added
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-3.5 h-3.5 shrink-0" /> Add to Cart
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleBuyNow}
                className="flex items-center justify-center gap-1.5 py-1.5 sm:py-2 px-2 sm:px-3 text-xs sm:text-[13px] font-medium rounded-lg bg-[#232427] text-white hover:bg-[#E66B5B] transition-colors duration-200 cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-3.5 h-3.5 shrink-0" /> Buy Now
              </button>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
