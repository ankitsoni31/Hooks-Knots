import { useEffect, useState, useMemo } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ShoppingBag,
  Zap,
  Heart,
  Star,
  Bell,
  Check,
  Loader2,
  CheckCircle2,
  Camera,
  Minus,
  Plus,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  X,
  MessageCircle,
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

const DEFAULT_YARN_PALETTES = [
  "As Shown",
  "Blush Pink & Cream",
  "Lavender & Ivory",
  "Sunflower Yellow",
  "Sage & Cream",
];

const DEFAULT_PATTERNS = [
  "As Shown",
  "Ribbed Stitch",
  "Textured Stitch",
  "Floral Trim",
];

const WRAPPING_STYLES = [
  "Kraft Paper & Twine",
  "Pastel Tissue & Satin Ribbon",
  "Gift Box Finish",
];

interface ColorOptionItem {
  label: string;
  swatchStyle: string;
}

const COLOR_KEYWORD_HEX: Array<[string, string]> = [
  ["crimson", "#B91C1C"],
  ["red", "#DC2626"],
  ["rose", "#E11D48"],
  ["blush", "#F3A6B6"],
  ["pink", "#F472B6"],
  ["lavender", "#B79CED"],
  ["lilac", "#C4B5FD"],
  ["purple", "#9333EA"],
  ["sunflower", "#EAB308"],
  ["yellow", "#FACC15"],
  ["ochre", "#D97706"],
  ["gold", "#D4A338"],
  ["terracotta", "#E07A5F"],
  ["coral", "#E66B5B"],
  ["peach", "#FDBA74"],
  ["sage", "#9EBBA8"],
  ["mint", "#86EFAC"],
  ["green", "#4D7C5F"],
  ["blue", "#60A5FA"],
  ["navy", "#1E3A8A"],
  ["ivory", "#F5EFE6"],
  ["cream", "#F3EAD8"],
  ["white", "#FAF9F6"],
  ["brown", "#8B5E3C"],
  ["mocha", "#9C7A5B"],
  ["beige", "#E5D5C3"],
  ["black", "#232427"],
];

function parseListOptions(raw?: string | null): string[] {
  if (!raw || !raw.trim()) return [];
  return raw
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function resolveColorOption(entry: string): ColorOptionItem {
  const [rawLabel, explicitHex] = entry.split("|").map((s) => s.trim());
  const label = rawLabel || entry;
  if (explicitHex && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(explicitHex)) {
    return { label, swatchStyle: explicitHex };
  }
  const lower = label.toLowerCase();
  const matchedColors = COLOR_KEYWORD_HEX.filter(([kw]) => lower.includes(kw)).map(([, hex]) => hex);
  if (matchedColors.length >= 2) {
    return {
      label,
      swatchStyle: `linear-gradient(135deg, ${matchedColors[0]} 50%, ${matchedColors[1]} 50%)`,
    };
  }
  if (matchedColors.length === 1) {
    return { label, swatchStyle: matchedColors[0] };
  }
  if (lower.includes("same") || lower.includes("shown")) {
    return {
      label,
      swatchStyle: "linear-gradient(135deg, #D29E79 50%, #F3EAD8 50%)",
    };
  }
  return {
    label,
    swatchStyle: "linear-gradient(135deg, #E66B5B 50%, #9EBBA8 50%)",
  };
}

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
  const [zoomOpen, setZoomOpen] = useState(false);
  const [hoverZoom, setHoverZoom] = useState<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 50,
    y: 50,
  });
  const [quantity, setQuantity] = useState(1);

  // Customization options
  const [yarnColor, setYarnColor] = useState(DEFAULT_YARN_PALETTES[0]);
  const [customShade, setCustomShade] = useState("");
  const [patternStyle, setPatternStyle] = useState(DEFAULT_PATTERNS[0]);
  const [customPattern, setCustomPattern] = useState("");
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
        const prodColors = parseListOptions(loadedProduct?.color_options);
        const initialColor = prodColors.length > 0 ? resolveColorOption(prodColors[0]).label : DEFAULT_YARN_PALETTES[0];
        setYarnColor(initialColor);
        setCustomShade("");
        const prodPatterns = parseListOptions(loadedProduct?.pattern_options);
        setPatternStyle(prodPatterns.length > 0 ? prodPatterns[0] : DEFAULT_PATTERNS[0]);
        setCustomPattern("");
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

  const colorOptions = useMemo(() => {
    const customColors = parseListOptions(product?.color_options);
    const list = customColors.length > 0 ? customColors : DEFAULT_YARN_PALETTES;
    return list.map(resolveColorOption);
  }, [product?.color_options]);

  const patternOptions = useMemo(() => {
    const customPatterns = parseListOptions(product?.pattern_options);
    return customPatterns.length > 0 ? customPatterns : DEFAULT_PATTERNS;
  }, [product?.pattern_options]);

  useEffect(() => {
    if (!zoomOpen) return;
    const total = product?.images?.length || 1;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomOpen(false);
      else if (e.key === "ArrowRight" && total > 1) {
        setSelectedImageIdx((prev) => (prev + 1) % total);
      } else if (e.key === "ArrowLeft" && total > 1) {
        setSelectedImageIdx((prev) => (prev - 1 + total) % total);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomOpen, product?.images?.length]);

  if (loading) {
    return (
      <div className="min-h-screen pt-32 pb-20 flex justify-center items-center bg-[#F8F6F2]">
        <Loader2 className="w-10 h-10 text-[#E66B5B] animate-spin" />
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
        <h1 className="font-serif text-3xl font-bold text-[#232427] mb-3">Product Unavailable</h1>
        <p className="text-[#5A5A5A] font-sans mb-6">{error || "Product not found."}</p>
        <Link to="/shop" className="px-6 py-3 bg-[#232427] text-white rounded-xl hover:bg-[#E66B5B] font-sans">
          Back to Shop
        </Link>
      </div>
    );
  }

  const productSeo = getProductSeo(product, reviewCount, avgRating);

  const productImages = product.images?.length
    ? product.images
    : [{ id: 0, product_id: product.id, file_path: "/images/hero-bouquet.png", alt_text: product.name, is_primary: true, display_order: 0 }];
  const images = productImages.map((i) => i.file_path);
  const safeImageIdx = Math.min(selectedImageIdx, Math.max(0, images.length - 1));
  const activeImage = images[safeImageIdx] || images[0];
  const activeImageObj = productImages[safeImageIdx] || productImages[0];
  const price = Number(product.discount_price || product.price);
  const originalPrice = product.discount_price ? Number(product.price) : undefined;
  const isOutOfStock = product.stock <= 0;
  const isWishlisted = hasItem(product.id);

  const handleSelectColor = (label: string) => {
    setYarnColor(label);
    if (label === "Custom Shade") return;
    const terms = label
      .toLowerCase()
      .split(/[\s&,/]+/)
      .filter((w) => w.length >= 3 && w !== "studio" && w !== "palette" && w !== "and" && w !== "shown" && w !== "same" && w !== "photo");
    if (terms.length > 0 && productImages.length > 1) {
      const matchedIdx = productImages.findIndex((img) => {
        const hay = `${img.alt_text || ""} ${img.file_path || ""}`.toLowerCase();
        return terms.some((t) => hay.includes(t));
      });
      if (matchedIdx !== -1) setSelectedImageIdx(matchedIdx);
    }
  };

  const buildCustomizations = (): ItemCustomizations | undefined => {
    const resolvedYarn = yarnColor === "Custom Shade" ? customShade.trim() : yarnColor;
    const resolvedPattern = patternStyle === "Custom Pattern" ? customPattern.trim() : patternStyle;
    const defaultColor = colorOptions[0]?.label || DEFAULT_YARN_PALETTES[0];
    const defaultPattern = patternOptions[0] || DEFAULT_PATTERNS[0];
    const obj: ItemCustomizations = {};
    if (resolvedYarn && resolvedYarn !== defaultColor) obj.yarn_color = resolvedYarn;
    if (resolvedPattern && resolvedPattern !== defaultPattern) obj.pattern = resolvedPattern;
    if (wrappingStyle && wrappingStyle !== WRAPPING_STYLES[0]) obj.wrapping_style = wrappingStyle;
    if (giftNote.trim()) obj.gift_note = giftNote.trim();
    return Object.keys(obj).length > 0 ? obj : undefined;
  };

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    const customizations = buildCustomizations();
    const cartImage = activeImage || images[0];
    addItem({
      cart_key: buildCartKey(product.id, customizations),
      product_id: product.id,
      slug: product.slug,
      name: product.name,
      price,
      image: cartImage,
      quantity,
      customizations,
    });
    showAddedToCartToast({
      name: product.name,
      image: cartImage,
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
      image: activeImage || images[0],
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
            className="inline-flex items-center gap-2 text-[#5A5A5A] hover:text-[#E66B5B] font-sans text-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Collection
          </button>
          <nav aria-label="Breadcrumb" className="text-xs text-[#5A5A5A] font-sans flex flex-wrap items-center gap-2">
            <Link to="/" className="hover:text-[#E66B5B]">Home</Link>
            <span>/</span>
            <Link to="/shop" className="hover:text-[#E66B5B]">Shop</Link>
            {product.category_name && product.category_slug && (
              <>
                <span>/</span>
                <Link to={`/shop/${product.category_slug}`} className="hover:text-[#E66B5B]">
                  {product.category_name}
                </Link>
              </>
            )}
            <span>/</span>
            <span className="text-[#232427] font-semibold line-clamp-1">{product.name}</span>
          </nav>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left: Compact Product Gallery + Amazon-Style Bottom Thumbnails */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 flex flex-col items-center space-y-3">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = ((e.clientX - rect.left) / rect.width) * 100;
                const y = ((e.clientY - rect.top) / rect.height) * 100;
                setHoverZoom({ active: true, x, y });
              }}
              onMouseLeave={() => setHoverZoom({ active: false, x: 50, y: 50 })}
              onClick={() => setZoomOpen(true)}
              className="aspect-square max-w-[380px] sm:max-w-[420px] w-full rounded-2xl overflow-hidden bg-white border border-[#EAE2D8] relative group cursor-zoom-in"
            >
              <img
                src={resolveImageUrl(activeImage)}
                alt={activeImageObj?.alt_text || `${product.name} — Handmade ${product.category_name || "Crochet Gift"} by Hooks & Knots`}
                decoding="async"
                style={
                  hoverZoom.active
                    ? { transform: "scale(1.28)", transformOrigin: `${hoverZoom.x}% ${hoverZoom.y}%` }
                    : { transform: "scale(1)", transformOrigin: "50% 50%" }
                }
                className="w-full h-full object-cover transition-transform duration-200 ease-out"
              />

              {images.length > 1 && (
                <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-[#232427]/75 text-white text-[11px] font-semibold font-sans backdrop-blur-xs pointer-events-none">
                  {safeImageIdx + 1} / {images.length}
                </span>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleItem(product.id);
                }}
                aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
                className="absolute top-3 right-3 p-2.5 rounded-full bg-white/95 shadow-sm hover:scale-105 transition-transform cursor-pointer"
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? "fill-red-500 text-red-500" : "text-[#232427]"}`} />
              </button>

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedImageIdx((prev) => (prev - 1 + images.length) % images.length);
                    }}
                    aria-label="Previous angle"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-[#232427] shadow-sm flex items-center justify-center sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedImageIdx((prev) => (prev + 1) % images.length);
                    }}
                    aria-label="Next angle"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-[#232427] shadow-sm flex items-center justify-center sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setZoomOpen(true);
                }}
                aria-label="Zoom image"
                className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 hover:bg-[#232427] hover:text-white text-[#232427] text-[11px] font-semibold shadow-sm transition-colors font-sans cursor-pointer"
              >
                <ZoomIn className="w-3 h-3" />
                Zoom
              </button>
            </motion.div>

            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              className="text-xs font-medium text-[#5A5A5A] hover:text-[#E66B5B] transition-colors font-sans cursor-pointer"
            >
              Click image to see full view
            </button>

            {images.length > 1 && (
              <div className="flex items-center justify-center gap-2.5 overflow-x-auto max-w-[420px] w-full py-1">
                {productImages.map((imgObj, i) => (
                  <button
                    key={imgObj.id || i}
                    type="button"
                    onClick={() => setSelectedImageIdx(i)}
                    onMouseEnter={() => setSelectedImageIdx(i)}
                    aria-label={`View angle ${i + 1}`}
                    className={`w-15 h-15 sm:w-16 sm:h-16 rounded-xl overflow-hidden border-2 shrink-0 bg-white transition-all cursor-pointer ${
                      safeImageIdx === i
                        ? "border-[#E66B5B] ring-2 ring-[#E66B5B]/20 opacity-100"
                        : "border-[#EAE2D8] opacity-70 hover:opacity-100 hover:border-[#9EBBA8]"
                    }`}
                  >
                    <img
                      src={resolveImageUrl(imgObj.file_path)}
                      alt={imgObj.alt_text || `${product.name} view ${i + 1}`}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Info & Customization */}
          <div className="lg:col-span-7 space-y-6 font-sans">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                {product.category_slug ? (
                  <Link
                    to={`/shop/${product.category_slug}`}
                    className="text-xs font-semibold uppercase tracking-widest text-[#E66B5B] hover:underline"
                  >
                    {product.category_name || "Hooks & Knots"}
                  </Link>
                ) : (
                  <span className="text-xs font-semibold uppercase tracking-widest text-[#E66B5B]">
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

              <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#232427]">{product.name}</h1>

              <div className="flex items-center gap-2 mt-2">
                <div className="flex items-center gap-0.5">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${
                        i < Math.round(avgRating || 5) ? "fill-[#E66B5B] text-[#E66B5B]" : "text-gray-200"
                      }`}
                    />
                  ))}
                </div>
                <span className="text-sm text-[#5A5A5A]">
                  {reviewCount > 0 ? `${avgRating.toFixed(1)} (${reviewCount} review${reviewCount > 1 ? "s" : ""})` : "Crafted to order · Be the first to review"}
                </span>
              </div>

              <div className="flex items-baseline gap-3 mt-4">
                <span className="text-3xl font-bold text-[#232427]">₹{price.toLocaleString("en-IN")}</span>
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

            {/* Product Options */}
            <div className="border-t border-[#EAE2D8] pt-5 space-y-5">
              {/* Color Swatches */}
              <div>
                <div className="flex items-center gap-1.5 mb-2.5 text-sm">
                  <span className="font-semibold text-[#232427]">Color:</span>
                  <span className="text-[#5A5A5A]">
                    {yarnColor === "Custom Shade" ? (customShade.trim() || "Custom") : yarnColor}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {colorOptions.map((opt) => {
                    const active = yarnColor === opt.label;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => handleSelectColor(opt.label)}
                        aria-label={opt.label}
                        title={opt.label}
                        className={`w-8 h-8 rounded-full border border-black/15 transition-all cursor-pointer ${
                          active
                            ? "ring-2 ring-offset-2 ring-offset-[#F8F6F2] ring-[#232427] scale-105"
                            : "hover:scale-105 opacity-90 hover:opacity-100"
                        }`}
                        style={{ background: opt.swatchStyle }}
                      />
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => handleSelectColor("Custom Shade")}
                    className={`h-8 px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      yarnColor === "Custom Shade"
                        ? "bg-[#232427] text-white border-[#232427]"
                        : "bg-white text-[#5A5A5A] border-[#DCCFC0] hover:border-[#232427] hover:text-[#232427]"
                    }`}
                  >
                    + Custom
                  </button>
                </div>
                {yarnColor === "Custom Shade" && (
                  <input
                    type="text"
                    placeholder="Enter custom color preference (e.g., Mint green + peach)"
                    maxLength={80}
                    value={customShade}
                    onChange={(e) => setCustomShade(e.target.value)}
                    className="mt-3 w-full px-3.5 py-2 text-sm bg-white border border-[#DCCFC0] rounded-lg focus:outline-none focus:border-[#232427] transition-colors"
                  />
                )}
              </div>

              {/* Pattern / Stitch Style */}
              <div>
                <div className="flex items-center gap-1.5 mb-2.5 text-sm">
                  <span className="font-semibold text-[#232427]">Pattern:</span>
                  <span className="text-[#5A5A5A]">
                    {patternStyle === "Custom Pattern" ? (customPattern.trim() || "Custom") : patternStyle}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {patternOptions.map((pat) => {
                    const active = patternStyle === pat;
                    return (
                      <button
                        key={pat}
                        type="button"
                        onClick={() => setPatternStyle(pat)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-[13px] font-medium border transition-colors cursor-pointer ${
                          active
                            ? "bg-white text-[#232427] border-[#232427] ring-1 ring-[#232427]"
                            : "bg-white/75 text-[#5A5A5A] border-[#E0D6CA] hover:border-[#232427] hover:text-[#232427]"
                        }`}
                      >
                        {pat}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setPatternStyle("Custom Pattern")}
                    className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-[13px] font-medium border transition-colors cursor-pointer ${
                      patternStyle === "Custom Pattern"
                        ? "bg-[#232427] text-white border-[#232427]"
                        : "bg-white/75 text-[#5A5A5A] border-[#E0D6CA] hover:border-[#232427] hover:text-[#232427]"
                    }`}
                  >
                    + Custom
                  </button>
                </div>
                {patternStyle === "Custom Pattern" && (
                  <input
                    type="text"
                    placeholder="Describe custom stitch or design note..."
                    maxLength={80}
                    value={customPattern}
                    onChange={(e) => setCustomPattern(e.target.value)}
                    className="mt-3 w-full px-3.5 py-2 text-sm bg-white border border-[#DCCFC0] rounded-lg focus:outline-none focus:border-[#232427] transition-colors"
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-sm font-semibold text-[#232427] mb-1.5">
                    Wrapping
                  </label>
                  <select
                    value={wrappingStyle}
                    onChange={(e) => setWrappingStyle(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DCCFC0] rounded-lg focus:outline-none focus:border-[#232427] transition-colors"
                  >
                    {WRAPPING_STYLES.map((style) => (
                      <option key={style} value={style}>
                        {style}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#232427] mb-1.5">
                    Gift Note <span className="font-normal text-[#9CA3AF]">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    maxLength={220}
                    value={giftNote}
                    onChange={(e) => setGiftNote(e.target.value)}
                    placeholder="Birthday, anniversary, or personal note..."
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DCCFC0] rounded-lg focus:outline-none focus:border-[#232427] transition-colors"
                  />
                </div>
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
                      className="p-2.5 hover:bg-[#F8F6F2] text-[#232427]"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-10 text-center text-sm font-bold text-[#232427]">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                      className="p-2.5 hover:bg-[#F8F6F2] text-[#232427]"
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
                    className={`py-3.5 px-6 rounded-xl font-bold text-sm flex items-center justify-center gap-2 border transition-colors cursor-pointer ${
                      justAdded
                        ? "bg-emerald-600 border-emerald-600 text-white"
                        : "bg-white border-[#DCCFC0] text-[#232427] hover:bg-[#EDE6DB]"
                    }`}
                  >
                    {justAdded ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                    {justAdded ? "Added to Cart" : "Add to Cart"}
                  </button>
                  <button
                    type="button"
                    onClick={handleBuyNow}
                    className="py-3.5 px-6 rounded-xl font-bold text-sm bg-[#232427] text-white hover:bg-[#E66B5B] transition-colors flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                  >
                    <Zap className="w-4 h-4" /> Buy Now via UPI
                  </button>
                </div>
              </div>
            ) : (
              <div id="stock-alert" className="bg-white rounded-3xl p-6 border border-[#DCCFC0]/50 shadow-sm space-y-3">
                <div className="flex items-center gap-2">
                  <Bell className="w-5 h-5 text-[#E66B5B]" />
                  <h3 className="font-serif text-xl font-bold text-[#232427]">Notify Me When Restocked</h3>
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
                    className="flex-1 px-4 py-2.5 text-sm bg-[#F8F6F2] border border-[#DCCFC0]/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E66B5B]/40"
                  />
                  <button
                    type="submit"
                    disabled={alertLoading}
                    className="px-5 py-2.5 bg-[#232427] text-white text-sm font-semibold rounded-xl hover:bg-[#E66B5B] transition-colors disabled:opacity-50"
                  >
                    {alertLoading ? "Joining..." : "Notify Me"}
                  </button>
                </form>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#5A5A5A] pt-1">
              <Link to="/shipping-policy" className="hover:text-[#E66B5B] underline underline-offset-2">
                Dispatch &amp; Shipping
              </Link>
              <Link to="/custom-orders" className="hover:text-[#E66B5B] underline underline-offset-2">
                Bulk / Custom Orders
              </Link>
              <a
                href={`https://wa.me/919876543210?text=${encodeURIComponent(`Hi Hooks & Knots! I want custom colors/pattern help for "${product.name}".`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[#496F59] hover:text-[#E66B5B] underline underline-offset-2 font-medium transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Custom Inquiry
              </a>
            </div>
          </div>
        </div>

        {/* Verified Reviews & Photo Testimonials */}
        <section className="mt-16 pt-12 border-t border-[#DCCFC0]/40 font-sans">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#232427]">
                Customer Reviews &amp; Photos
              </h2>
              <p className="text-sm text-[#5A5A5A] mt-1">
                Verified buyers receive an automatic badge after UPI payment confirmation.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowReviewForm((prev) => !prev)}
              className="px-5 py-2.5 bg-[#232427] text-white text-sm font-semibold rounded-xl hover:bg-[#E66B5B] transition-colors self-start sm:self-auto"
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
              <h3 className="font-serif text-xl font-bold text-[#232427]">Share Your Experience</h3>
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
                          className={`w-6 h-6 ${num <= revRating ? "fill-[#E66B5B] text-[#E66B5B]" : "text-gray-300"}`}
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
                <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#F8F6F2] border border-[#DCCFC0] rounded-xl text-xs font-semibold text-[#232427] cursor-pointer hover:bg-[#EDE6DB]">
                  <Camera className="w-4 h-4 text-[#E66B5B]" />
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
                className="px-6 py-3 bg-[#232427] text-white text-sm font-bold rounded-xl hover:bg-[#E66B5B] transition-colors disabled:opacity-50"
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
            <div className="flex flex-nowrap items-stretch gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 hk-no-scrollbar">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="w-[275px] sm:w-[330px] shrink-0 snap-start bg-white rounded-2xl p-5 border border-[#DCCFC0]/30 shadow-sm flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex gap-0.5">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className={`w-4 h-4 ${i < rev.rating ? "fill-[#E66B5B] text-[#E66B5B]" : "text-gray-200"}`}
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
                    {rev.title && <div className="font-serif font-bold text-[#232427] mb-1">{rev.title}</div>}
                    <p className="text-sm text-[#5A5A5A] leading-relaxed">"{rev.comment}"</p>
                  </div>
                  <div className="pt-3 border-t border-[#F8F6F2] text-xs text-[#5A5A5A] flex justify-between">
                    <span className="font-semibold text-[#232427]">{rev.reviewer_name}</span>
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
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#232427]">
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
                  className="text-sm font-semibold text-[#E66B5B] hover:underline font-sans"
                >
                  View all {product.category_name} →
                </Link>
              )}
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
              {relatedProducts.map((rel, index) => (
                <ProductCard key={rel.id} product={rel} index={index} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Fullscreen Amazon-Style Zoom Lightbox */}
      <AnimatePresence>
        {zoomOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setZoomOpen(false)}
            className="fixed inset-0 z-50 bg-[#232427]/90 backdrop-blur-sm flex flex-col items-center justify-center p-4 sm:p-6"
          >
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              aria-label="Close zoom preview"
              className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-[#E66B5B] text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-4xl w-full flex flex-col items-center gap-4"
            >
              <div className="relative w-full flex items-center justify-center">
                {images.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setSelectedImageIdx((prev) => (prev - 1 + images.length) % images.length)}
                    aria-label="Previous image"
                    className="mr-2 sm:mr-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white text-white hover:text-[#232427] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                )}

                <img
                  src={resolveImageUrl(activeImage)}
                  alt={activeImageObj?.alt_text || product.name}
                  className="max-h-[75vh] max-w-full rounded-2xl object-contain bg-white shadow-2xl"
                />

                {images.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setSelectedImageIdx((prev) => (prev + 1) % images.length)}
                    aria-label="Next image"
                    className="ml-2 sm:ml-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white text-white hover:text-[#232427] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                )}
              </div>

              <div className="text-center text-xs sm:text-sm text-white/85 font-sans">
                {activeImageObj?.alt_text || product.name}
                {images.length > 1 ? ` · View ${safeImageIdx + 1} of ${images.length}` : ""}
              </div>

              {images.length > 1 && (
                <div className="flex gap-2.5 overflow-x-auto max-w-full py-1">
                  {productImages.map((imgObj, i) => (
                    <button
                      key={imgObj.id || i}
                      type="button"
                      onClick={() => setSelectedImageIdx(i)}
                      className={`w-14 h-14 rounded-lg overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                        safeImageIdx === i ? "border-[#E66B5B]" : "border-white/25 opacity-60 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={resolveImageUrl(imgObj.file_path)}
                        alt={imgObj.alt_text || `Thumbnail ${i + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
