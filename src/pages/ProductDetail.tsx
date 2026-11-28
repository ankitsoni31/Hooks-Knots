import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ShoppingBag,
  Zap,
  Heart,
  Star,
  Bell,
  Check,
  Sparkles,
  Loader2,
  CheckCircle2,
  Camera,
  Palette,
  Gift,
  Minus,
  Plus,
  ShieldCheck,
  Truck,
} from "lucide-react";
import api from "@/services/api";
import type { ApiProduct, ApiProductReview, ApiPaginatedResponse, ItemCustomizations } from "@/types/api";
import { useCart, buildCartKey } from "@/hooks/useCart";
import { useWishlist } from "@/hooks/useWishlist";
import { useAuth } from "@/hooks/useAuth";
import { resolveImageUrl, navigateBack } from "@/lib/utils";
import { showAddedToCartToast } from "@/lib/cartToast";
import Seo from "@/components/seo/Seo";
import { getProductSeo } from "@/data/seo";
import ProductCard from "@/components/ui/ProductCard";

const YARN_PALETTES = [
  "Studio Signature Palette",
  "Blush Pink & Cream",
  "Lavender Mist & Ivory",
  "Warm Sunflower Ochre",
  "Terracotta & Sage",
];

const WRAPPING_STYLES = [
  "Artisanal Kraft Paper & Twine",
  "Pastel Tissue & Satin Ribbon",
  "Premium Keepsake Box Finish",
];

export default function ProductDetail() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { hasItem, toggleItem } = useWishlist();
  const { user } = useAuth();

  const [product, setProduct] = useState<ApiProduct | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<ApiProduct[]>([]);
  const [hasSameCategoryRelated, setHasSameCategoryRelated] = useState(false);
  const [reviews, setReviews] = useState<ApiProductReview[]>([]);
  const [avgRating, setAvgRating] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);

  // Customization options
  const [yarnColor, setYarnColor] = useState(YARN_PALETTES[0]);
  const [customShade, setCustomShade] = useState("");
  const [wrappingStyle, setWrappingStyle] = useState(WRAPPING_STYLES[0]);
  const [giftNote, setGiftNote] = useState("");
  const [justAdded, setJustAdded] = useState(false);

  // Back-in-stock form
  const [alertEmail, setAlertEmail] = useState("");
  const [alertStatus, setAlertStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [alertLoading, setAlertLoading] = useState(false);

  // Write review form
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [revName, setRevName] = useState("");
  const [revEmail, setRevEmail] = useState("");
  const [revLocation, setRevLocation] = useState("");
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState("");
  const [revComment, setRevComment] = useState("");
  const [revPhoto, setRevPhoto] = useState<File | null>(null);
  const [revLoading, setRevLoading] = useState(false);
  const [revFeedback, setRevFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (user) {
      setAlertEmail((prev) => prev || user.email || "");
      setRevName((prev) => prev || `${user.first_name || ""} ${user.last_name || ""}`.trim());
      setRevEmail((prev) => prev || user.email || "");
    }
  }, [user]);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    setLoading(true);
    setError("");

    Promise.all([
      api.get<{ data: ApiProduct }>(`/products/${encodeURIComponent(slug)}`),
      api.get<{ data: { items: ApiProductReview[]; average_rating: number; review_count: number } }>(
        `/products/${encodeURIComponent(slug)}/reviews`
      ).catch(() => null),
    ])
      .then(([prodRes, revRes]) => {
        if (cancelled) return;
        const loadedProduct = prodRes.data.data;
        setProduct(loadedProduct);
        setSelectedImageIdx(0);
        if (revRes?.data?.data) {
          setReviews(revRes.data.data.items || []);
          setAvgRating(revRes.data.data.average_rating || 0);
          setReviewCount(revRes.data.data.review_count || 0);
        }
        const fetchRelated = async () => {
          try {
            let related: ApiProduct[] = [];
            if (loadedProduct?.category_id) {
              const relRes = await api.get<{ data: ApiPaginatedResponse<ApiProduct> }>(
                `/products?category_id=${loadedProduct.category_id}&limit=5`
              );
              related = (relRes.data?.data?.items || []).filter((p) => p.id !== loadedProduct.id);
            }
            if (!cancelled) {
              setHasSameCategoryRelated(related.length > 0);
            }
            if (related.length === 0) {
              const fallbackRes = await api.get<{ data: ApiPaginatedResponse<ApiProduct> }>(
                `/products?limit=5`
              );
              related = (fallbackRes.data?.data?.items || []).filter((p) => p.id !== loadedProduct.id);
            }
            if (!cancelled) {
              setRelatedProducts(related.slice(0, 4));
            }
          } catch {
            // Non-critical related products fetch
          }
        };
        fetchRelated();
      })
      .catch(() => {
        if (!cancelled) setError("This handmade piece could not be found.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-screen pt-32 pb-20 flex justify-center items-center bg-[#F8F6F2]">
        <Loader2 className="w-10 h-10 text-[#C89B3C] animate-spin" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen pt-32 pb-20 flex flex-col items-center px-4 text-center bg-[#F8F6F2]">
        <Seo
          title="Product Unavailable | Hooks & Knots"
          description="Explore handmade crochet gifts, bouquets, flowers, plushies, and keychains at Hooks & Knots."
          noIndex
        />
        <h1 className="font-serif text-3xl font-bold text-[#1F2937] mb-3">Product Unavailable</h1>
        <p className="text-[#5A5A5A] font-sans mb-6">{error || "Product not found."}</p>
        <Link to="/shop" className="px-6 py-3 bg-[#1F2937] text-white rounded-xl hover:bg-[#C89B3C] font-sans">
          Back to Shop
        </Link>
      </div>
    );
  }

  const productSeo = getProductSeo(product, reviewCount, avgRating);

  const images = product.images?.length
    ? product.images.map((i) => i.file_path)
    : ["/images/hero-bouquet.png"];
  const activeImage = images[selectedImageIdx] || images[0];
  const price = Number(product.discount_price || product.price);
  const originalPrice = product.discount_price ? Number(product.price) : undefined;
  const isOutOfStock = product.stock <= 0;
  const isWishlisted = hasItem(product.id);

  const buildCustomizations = (): ItemCustomizations | undefined => {
    const resolvedYarn = yarnColor === "Custom Shade" ? customShade.trim() : yarnColor;
    const obj: ItemCustomizations = {};
    if (resolvedYarn && resolvedYarn !== YARN_PALETTES[0]) obj.yarn_color = resolvedYarn;
    if (wrappingStyle && wrappingStyle !== WRAPPING_STYLES[0]) obj.wrapping_style = wrappingStyle;
    if (giftNote.trim()) obj.gift_note = giftNote.trim();
    return Object.keys(obj).length > 0 ? obj : undefined;
  };

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    const customizations = buildCustomizations();
    addItem({
      cart_key: buildCartKey(product.id, customizations),
      product_id: product.id,
      slug: product.slug,
      name: product.name,
      price,
      image: images[0],
      quantity,
      customizations,
    });
    showAddedToCartToast({
      name: product.name,
      image: images[0],
      price,
      quantity,
      onViewCart: () => navigate("/cart"),
    });
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1800);
  };

  const handleBuyNow = () => {
    if (isOutOfStock) return;
    const customizations = buildCustomizations();
    addItem({
      cart_key: buildCartKey(product.id, customizations),
      product_id: product.id,
      slug: product.slug,
      name: product.name,
      price,
      image: images[0],
      quantity,
      customizations,
    });
    navigate("/checkout");
  };

  const handleStockAlertSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alertEmail.trim()) return;
    setAlertLoading(true);
    setAlertStatus(null);
    try {
      const res = await api.post(`/products/${product.id}/stock-alert`, {
        email: alertEmail.trim(),
        customer_name: user ? `${user.first_name} ${user.last_name}`.trim() : undefined,
      });
      setAlertStatus({ type: "success", text: res.data?.message || "Subscribed for restock alert!" });
    } catch (err: any) {
      setAlertStatus({ type: "error", text: err.response?.data?.message || "Failed to subscribe." });
    } finally {
      setAlertLoading(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRevLoading(true);
    setRevFeedback(null);
    try {
      const fd = new FormData();
      fd.append("reviewer_name", revName.trim());
      fd.append("reviewer_email", revEmail.trim());
      if (revLocation.trim()) fd.append("reviewer_location", revLocation.trim());
      fd.append("rating", String(revRating));
      if (revTitle.trim()) fd.append("title", revTitle.trim());
      fd.append("comment", revComment.trim());
      if (revPhoto) fd.append("photo", revPhoto);

      const res = await api.post(`/products/${product.id}/reviews`, fd);
      setRevFeedback({
        type: "success",
        text: res.data?.message || "Thank you! Your review has been submitted for moderation.",
      });
      setRevTitle("");
      setRevComment("");
      setRevPhoto(null);
      setShowReviewForm(false);
    } catch (err: any) {
      setRevFeedback({
        type: "error",
        text: err.response?.data?.message || "Unable to submit review right now.",
      });
    } finally {
      setRevLoading(false);
    }
  };

  return (
    <div className="pt-24 pb-20 bg-[#F8F6F2] min-h-screen">
      <Seo
        title={productSeo.title}
        description={productSeo.description}
        keywords={productSeo.keywords}
        canonicalPath={`/product/${product.slug || product.id}`}
        ogType="product"
        ogImage={productSeo.ogImage}
        jsonLd={productSeo.jsonLd}
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <button
            type="button"
            onClick={() => navigateBack(navigate, "/shop")}
            className="inline-flex items-center gap-2 text-[#5A5A5A] hover:text-[#C89B3C] font-sans text-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Collection
          </button>
          <nav aria-label="Breadcrumb" className="text-xs text-[#5A5A5A] font-sans flex flex-wrap items-center gap-2">
            <Link to="/" className="hover:text-[#C89B3C]">Home</Link>
            <span>/</span>
            <Link to="/shop" className="hover:text-[#C89B3C]">Shop</Link>
            {product.category_name && product.category_slug && (
              <>
                <span>/</span>
                <Link to={`/shop/${product.category_slug}`} className="hover:text-[#C89B3C]">
                  {product.category_name}
                </Link>
              </>
            )}
            <span>/</span>
            <span className="text-[#1F2937] font-semibold line-clamp-1">{product.name}</span>
          </nav>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left: Gallery & Highlights */}
          <div className="lg:col-span-5 space-y-4">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="aspect-square max-w-md mx-auto lg:max-w-none rounded-3xl overflow-hidden bg-white border border-[#DCCFC0]/40 shadow-sm relative"
            >
              <img
                src={resolveImageUrl(activeImage)}
                alt={`${product.name} — Handmade ${product.category_name || "Crochet Gift"} by Hooks & Knots`}
                decoding="async"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => toggleItem(product.id)}
                aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
                className="absolute top-4 right-4 p-3 rounded-full bg-white/95 shadow-md hover:scale-105 transition-transform"
              >
                <Heart className={`w-5 h-5 ${isWishlisted ? "fill-red-500 text-red-500" : "text-[#1F2937]"}`} />
              </button>
            </motion.div>

            {images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {images.map((img, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSelectedImageIdx(i)}
                    className={`w-20 h-20 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                      selectedImageIdx === i ? "border-[#C89B3C] shadow-sm" : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={resolveImageUrl(img)}
                      alt={`${product.name} handmade crochet view ${i + 1}`}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            {/* Product Highlights & Care */}
            <div className="max-w-md mx-auto lg:max-w-none bg-white rounded-3xl p-5 border border-[#DCCFC0]/40 shadow-sm space-y-3.5 font-sans">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-[#F8F6F2]">
                  <Sparkles className="w-4 h-4 text-[#C89B3C] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#1F2937]">100% Handcrafted</p>
                    <p className="text-[#5A5A5A] mt-0.5">Crocheted stitch-by-stitch with premium soft cotton yarn.</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-[#F8F6F2]">
                  <Gift className="w-4 h-4 text-[#C89B3C] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#1F2937]">Gift-Ready Wrapping</p>
                    <p className="text-[#5A5A5A] mt-0.5">Beautifully packaged with optional handwritten gift note.</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-[#F8F6F2]">
                  <Truck className="w-4 h-4 text-[#C89B3C] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#1F2937]">Pan-India Shipping</p>
                    <p className="text-[#5A5A5A] mt-0.5">Dispatched in 3–5 business days in protective packaging.</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-[#F8F6F2]">
                  <ShieldCheck className="w-4 h-4 text-[#C89B3C] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#1F2937]">Easy Care</p>
                    <p className="text-[#5A5A5A] mt-0.5">Keep clean &amp; dry; gentle spot clean &amp; air dry if needed.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Info & Customization */}
          <div className="lg:col-span-7 space-y-6 font-sans">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                {product.category_slug ? (
                  <Link
                    to={`/shop/${product.category_slug}`}
                    className="text-xs font-semibold uppercase tracking-widest text-[#C89B3C] hover:underline"
                  >
                    {product.category_name || "Hooks & Knots"}
                  </Link>
                ) : (
                  <span className="text-xs font-semibold uppercase tracking-widest text-[#C89B3C]">
                    {product.category_name || "Hooks & Knots"}
                  </span>
                )}
                {product.stock > 0 ? (
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                    In Stock ({product.stock} ready)
                  </span>
                ) : (
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-red-50 text-red-700">
                    Currently Sold Out
                  </span>
                )}
              </div>

              <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#1F2937]">{product.name}</h1>

              <div className="flex items-center gap-2 mt-2">
                <div className="flex items-center gap-0.5">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${
                        i < Math.round(avgRating || 5) ? "fill-[#C89B3C] text-[#C89B3C]" : "text-gray-200"
                      }`}
                    />
                  ))}
                </div>
                <span className="text-sm text-[#5A5A5A]">
                  {reviewCount > 0 ? `${avgRating.toFixed(1)} (${reviewCount} review${reviewCount > 1 ? "s" : ""})` : "Crafted to order · Be the first to review"}
                </span>
              </div>

              <div className="flex items-baseline gap-3 mt-4">
                <span className="text-3xl font-bold text-[#1F2937]">₹{price.toLocaleString("en-IN")}</span>
                {originalPrice && (
                  <>
                    <span className="text-lg text-[#9CA3AF] line-through">₹{originalPrice.toLocaleString("en-IN")}</span>
                    <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                      {Math.round(((originalPrice - price) / originalPrice) * 100)}% OFF
                    </span>
                  </>
                )}
              </div>

              {product.description && (
                <p className="text-[#5A5A5A] leading-relaxed mt-4 text-sm sm:text-base">{product.description}</p>
              )}
            </div>

            {/* Handmade Customization Options */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#DCCFC0]/40 shadow-sm space-y-4">
              <div className="flex items-center gap-2 border-b border-[#F8F6F2] pb-3">
                <Sparkles className="w-4 h-4 text-[#C89B3C]" />
                <h2 className="font-serif text-lg font-bold text-[#1F2937]">Personalize Your Handmade Piece</h2>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#5A5A5A] mb-2">
                  <Palette className="w-3.5 h-3.5 text-[#C89B3C]" /> Yarn Color Palette
                </label>
                <div className="flex flex-wrap gap-2">
                  {[...YARN_PALETTES, "Custom Shade"].map((palette) => (
                    <button
                      key={palette}
                      type="button"
                      onClick={() => setYarnColor(palette)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                        yarnColor === palette
                          ? "bg-[#1F2937] text-white border-[#1F2937]"
                          : "bg-[#F8F6F2] text-[#5A5A5A] border-[#DCCFC0]/60 hover:border-[#C89B3C]"
                      }`}
                    >
                      {palette}
                    </button>
                  ))}
                </div>
                {yarnColor === "Custom Shade" && (
                  <input
                    type="text"
                    placeholder="e.g., Mint green + dusty peach flowers"
                    maxLength={80}
                    value={customShade}
                    onChange={(e) => setCustomShade(e.target.value)}
                    className="mt-2.5 w-full px-3.5 py-2 text-sm bg-[#F8F6F2] border border-[#DCCFC0]/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C89B3C]/40"
                  />
                )}
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#5A5A5A] mb-2">
                  <Gift className="w-3.5 h-3.5 text-[#C89B3C]" /> Wrapping &amp; Presentation
                </label>
                <select
                  value={wrappingStyle}
                  onChange={(e) => setWrappingStyle(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6F2] border border-[#DCCFC0]/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C89B3C]/40"
                >
                  {WRAPPING_STYLES.map((style) => (
                    <option key={style} value={style}>
                      {style}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5A5A5A] mb-1.5">
                  Handwritten Gift Card Message <span className="normal-case text-[#9CA3AF]">(Optional)</span>
                </label>
                <textarea
                  rows={2}
                  maxLength={220}
                  value={giftNote}
                  onChange={(e) => setGiftNote(e.target.value)}
                  placeholder="Write a personal birthday, anniversary, or thank-you message we'll handwrite inside..."
                  className="w-full px-3.5 py-2 text-sm bg-[#F8F6F2] border border-[#DCCFC0]/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C89B3C]/40"
                />
              </div>
            </div>

            {/* Purchase or Back-in-Stock Waitlist */}
            {!isOutOfStock ? (
              <div className="space-y-3">
                <div className="flex items-center gap-4">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#5A5A5A]">Quantity</span>
                  <div className="inline-flex items-center border border-[#DCCFC0] rounded-xl bg-white overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="p-2.5 hover:bg-[#F8F6F2] text-[#1F2937]"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-10 text-center text-sm font-bold text-[#1F2937]">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                      className="p-2.5 hover:bg-[#F8F6F2] text-[#1F2937]"
                      aria-label="Increase quantity"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleAddToCart}
                    className={`py-3.5 px-6 rounded-xl font-bold text-sm flex items-center justify-center gap-2 border transition-colors ${
                      justAdded
                        ? "bg-emerald-600 border-emerald-600 text-white"
                        : "bg-white border-[#DCCFC0] text-[#1F2937] hover:bg-[#EDE6DB]"
                    }`}
                  >
                    {justAdded ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                    {justAdded ? "Added with Personalization!" : "Add to Cart"}
                  </button>
                  <button
                    type="button"
                    onClick={handleBuyNow}
                    className="py-3.5 px-6 rounded-xl font-bold text-sm bg-[#1F2937] text-white hover:bg-[#C89B3C] transition-colors flex items-center justify-center gap-2 shadow-sm"
                  >
                    <Zap className="w-4 h-4" /> Buy Now via UPI
                  </button>
                </div>
              </div>
            ) : (
              <div id="stock-alert" className="bg-white rounded-3xl p-6 border border-[#DCCFC0]/50 shadow-sm space-y-3">
                <div className="flex items-center gap-2">
                  <Bell className="w-5 h-5 text-[#C89B3C]" />
                  <h3 className="font-serif text-xl font-bold text-[#1F2937]">Notify Me When Restocked</h3>
                </div>
                <p className="text-sm text-[#5A5A5A]">
                  Each piece is handmade in small studio batches. Leave your email and we will alert you immediately when more arrive.
                </p>
                {alertStatus && (
                  <div
                    className={`p-3 rounded-xl text-xs font-semibold ${
                      alertStatus.type === "success" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                    }`}
                  >
                    {alertStatus.text}
                  </div>
                )}
                <form onSubmit={handleStockAlertSubmit} className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="email"
                    required
                    value={alertEmail}
                    onChange={(e) => setAlertEmail(e.target.value)}
                    placeholder="Enter your email address"
                    className="flex-1 px-4 py-2.5 text-sm bg-[#F8F6F2] border border-[#DCCFC0]/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C89B3C]/40"
                  />
                  <button
                    type="submit"
                    disabled={alertLoading}
                    className="px-5 py-2.5 bg-[#1F2937] text-white text-sm font-semibold rounded-xl hover:bg-[#C89B3C] transition-colors disabled:opacity-50"
                  >
                    {alertLoading ? "Joining..." : "Notify Me"}
                  </button>
                </form>
              </div>
            )}

            <div className="flex flex-wrap gap-4 text-xs text-[#5A5A5A] pt-2">
              <Link to="/shipping-policy" className="hover:text-[#C89B3C] underline underline-offset-2">
                Handmade Dispatch Times
              </Link>
              <Link to="/custom-orders" className="hover:text-[#C89B3C] underline underline-offset-2">
                Need Bulk / Custom Quantity?
              </Link>
            </div>
          </div>
        </div>

        {/* Verified Reviews & Photo Testimonials */}
        <section className="mt-16 pt-12 border-t border-[#DCCFC0]/40 font-sans">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1F2937]">
                Customer Reviews &amp; Photos
              </h2>
              <p className="text-sm text-[#5A5A5A] mt-1">
                Verified buyers receive an automatic badge after UPI payment confirmation.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowReviewForm((prev) => !prev)}
              className="px-5 py-2.5 bg-[#1F2937] text-white text-sm font-semibold rounded-xl hover:bg-[#C89B3C] transition-colors self-start sm:self-auto"
            >
              {showReviewForm ? "Close Review Form" : "Write a Review"}
            </button>
          </div>

          {revFeedback && (
            <div
              className={`mb-6 p-4 rounded-2xl text-sm border ${
                revFeedback.type === "success"
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-red-50 text-red-700 border-red-200"
              }`}
            >
              {revFeedback.text}
            </div>
          )}

          {showReviewForm && (
            <form
              onSubmit={handleReviewSubmit}
              className="mb-10 bg-white p-6 rounded-3xl border border-[#DCCFC0]/40 shadow-sm space-y-4 max-w-2xl"
            >
              <h3 className="font-serif text-xl font-bold text-[#1F2937]">Share Your Experience</h3>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5A5A5A] mb-1">Your Name *</label>
                  <input
                    required
                    value={revName}
                    onChange={(e) => setRevName(e.target.value)}
                    placeholder="Priya Sharma"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6F2] border border-[#DCCFC0]/60 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5A5A5A] mb-1">
                    Email * <span className="normal-case font-normal">(for Verified Buyer check)</span>
                  </label>
                  <input
                    required
                    type="email"
                    value={revEmail}
                    onChange={(e) => setRevEmail(e.target.value)}
                    placeholder="Enter your email address"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6F2] border border-[#DCCFC0]/60 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 items-center">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5A5A5A] mb-1">City (Optional)</label>
                  <input
                    value={revLocation}
                    onChange={(e) => setRevLocation(e.target.value)}
                    placeholder="Mumbai, Pune..."
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6F2] border border-[#DCCFC0]/60 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5A5A5A] mb-1">Rating</label>
                  <div className="flex gap-1.5 py-1">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setRevRating(num)}
                        aria-label={`Rate ${num} stars`}
                        className="p-1"
                      >
                        <Star
                          className={`w-6 h-6 ${num <= revRating ? "fill-[#C89B3C] text-[#C89B3C]" : "text-gray-300"}`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5A5A5A] mb-1">Review Title</label>
                <input
                  value={revTitle}
                  onChange={(e) => setRevTitle(e.target.value)}
                  placeholder="Loved the craftsmanship!"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6F2] border border-[#DCCFC0]/60 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5A5A5A] mb-1">Your Review *</label>
                <textarea
                  required
                  minLength={8}
                  rows={3}
                  value={revComment}
                  onChange={(e) => setRevComment(e.target.value)}
                  placeholder="Tell other shoppers about the yarn quality, colors, packaging, or gifting experience..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6F2] border border-[#DCCFC0]/60 rounded-xl"
                />
              </div>

              <div>
                <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#F8F6F2] border border-[#DCCFC0] rounded-xl text-xs font-semibold text-[#1F2937] cursor-pointer hover:bg-[#EDE6DB]">
                  <Camera className="w-4 h-4 text-[#C89B3C]" />
                  <span>{revPhoto ? revPhoto.name : "Add Customer Photo (Optional, JPG/PNG/WEBP)"}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => setRevPhoto(e.target.files?.[0] || null)}
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={revLoading}
                className="px-6 py-3 bg-[#1F2937] text-white text-sm font-bold rounded-xl hover:bg-[#C89B3C] transition-colors disabled:opacity-50"
              >
                {revLoading ? "Submitting Review..." : "Submit Review"}
              </button>
            </form>
          )}

          {reviews.length === 0 ? (
            <div className="bg-white rounded-3xl p-10 text-center border border-[#DCCFC0]/30 text-[#5A5A5A] text-sm">
              No reviews on this creation yet. Be the first to leave one after your order arrives!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-white rounded-2xl p-6 border border-[#DCCFC0]/30 shadow-sm flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex gap-0.5">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className={`w-4 h-4 ${i < rev.rating ? "fill-[#C89B3C] text-[#C89B3C]" : "text-gray-200"}`}
                          />
                        ))}
                      </div>
                      {Boolean(rev.is_verified_buyer) && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3 h-3" /> Verified Buyer
                        </span>
                      )}
                    </div>
                    {rev.photo_path && (
                      <div className="mb-3 rounded-xl overflow-hidden border border-[#DCCFC0]/30 h-44 bg-[#F8F6F2]">
                        <img
                          src={resolveImageUrl(rev.photo_path)}
                          alt={`Customer review photo of ${product.name} by ${rev.reviewer_name}`}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    {rev.title && <div className="font-serif font-bold text-[#1F2937] mb-1">{rev.title}</div>}
                    <p className="text-sm text-[#5A5A5A] leading-relaxed">"{rev.comment}"</p>
                  </div>
                  <div className="pt-3 border-t border-[#F8F6F2] text-xs text-[#5A5A5A] flex justify-between">
                    <span className="font-semibold text-[#1F2937]">{rev.reviewer_name}</span>
                    <span>
                      {rev.reviewer_location ? `${rev.reviewer_location} · ` : ""}
                      {new Date(rev.created_at).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Related Products Internal Linking */}
        {relatedProducts.length > 0 && (
          <section className="mt-16 pt-12 border-t border-[#DCCFC0]/40">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1F2937]">
                  {hasSameCategoryRelated
                    ? `More ${product.category_name || "Handmade Crochet"} Pieces`
                    : "You May Also Like"}
                </h2>
                <p className="text-sm text-[#5A5A5A] mt-1 font-sans">
                  Explore complementary handmade crochet gifts crafted in our studio.
                </p>
              </div>
              {product.category_slug && (
                <Link
                  to={`/shop/${product.category_slug}`}
                  className="text-sm font-semibold text-[#C89B3C] hover:underline font-sans"
                >
                  View all {product.category_name} →
                </Link>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {relatedProducts.map((rel, index) => (
                <ProductCard key={rel.id} product={rel} index={index} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
