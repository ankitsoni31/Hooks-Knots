import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { resolveImageUrl } from "@/lib/utils";
import type { ApiCategory } from "@/types/api";

interface CategoryCardProps {
  category: ApiCategory;
  index: number;
}

const CATEGORY_VISUALS: Record<string, { image: string; icon: string }> = {
  bouquets: { image: "/images/product-rose-bouquet.png", icon: "🌸" },
  flowers: { image: "/images/hero-bouquet.png", icon: "🌷" },
  plushies: { image: "/images/product-plushie.png", icon: "🧸" },
  keychains: { image: "/images/product-keychain.png", icon: "🔑" },
  accessories: { image: "/images/product-keychain.png", icon: "✨" },
  "gift-boxes": { image: "/images/hero-bouquet.png", icon: "🎁" },
};

const MotionLink = motion.create(Link);

export default function CategoryCard({ category, index }: CategoryCardProps) {
  const visual = CATEGORY_VISUALS[category.slug] || {
    image: "/images/hero-bouquet.png",
    icon: "🧶",
  };
  const imageSrc = category.image_url
    ? resolveImageUrl(category.image_url)
    : visual.image;

  return (
    <MotionLink
      to={`/shop/${category.slug}`}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: Math.min(index, 6) * 0.07, ease: "easeOut" }}
      className="group flex flex-col h-full bg-white rounded-2xl sm:rounded-3xl border border-[#DCCFC0]/30 shadow-sm hover:shadow-xl hover:-translate-y-2 transition-all duration-500 cursor-pointer overflow-hidden"
    >
      {/* Category Image */}
      <div className="relative w-full aspect-[4/3] shrink-0 overflow-hidden bg-[#F8F6F2]">
        <img
          src={imageSrc}
          alt={`${category.name} — Handmade Crochet Collection by Hooks & Knots`}
          loading="lazy"
          decoding="async"
          onError={(e) => {
            if (e.currentTarget.src !== window.location.origin + visual.image) {
              e.currentTarget.src = visual.image;
            }
          }}
          className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
        />
        {/* Overlay gradient */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      </div>

      {/* Content */}
      <div className="p-3 sm:p-5 md:p-6 pb-4 sm:pb-6 flex-1 flex flex-col items-center text-center relative bg-white">
        {/* Icon Floating */}
        <div className="absolute -top-4.5 sm:-top-6 left-1/2 -translate-x-1/2 w-9 h-9 sm:w-12 sm:h-12 bg-white rounded-full border-2 sm:border-4 border-white flex items-center justify-center shadow-sm">
          <span className="text-base sm:text-xl" role="img" aria-label={category.name}>
            {visual.icon}
          </span>
        </div>

        {/* Text */}
        <h3 className="font-serif text-base sm:text-xl font-bold text-[#232427] group-hover:text-[#E66B5B] transition-colors mb-1 mt-2.5 sm:mt-3">
          {category.name}
        </h3>
        <p className="text-xs sm:text-sm text-[#5A5A5A] font-sans mb-1.5 sm:mb-2 line-clamp-2">
          {category.description}
        </p>
        <span className="text-[11px] sm:text-xs font-semibold tracking-wider text-[#E66B5B] uppercase font-sans mt-auto">
          {category.product_count || 0} Products
        </span>

        {/* Arrow on hover */}
        <div className="hidden sm:flex mt-3 items-center gap-1 text-sm font-semibold text-[#232427] opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all duration-300 font-sans">
          Explore Collection
          <ArrowRight className="w-4 h-4 text-[#E66B5B] transition-transform duration-300 group-hover:translate-x-1" />
        </div>
      </div>
    </MotionLink>
  );
}
