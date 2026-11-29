import { motion } from "framer-motion";
import { Star, Quote, CheckCircle2 } from "lucide-react";
import { resolveImageUrl } from "@/lib/utils";
import type { Review } from "@/data/homepage";

export interface DisplayReview extends Review {
  photo_path?: string | null;
  verified?: boolean;
}

interface ReviewCardProps {
  review: DisplayReview;
  index: number;
}

export default function ReviewCard({ review, index }: ReviewCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-30px" }}
      transition={{ duration: 0.5, delay: index * 0.1, ease: "easeOut" }}
      className="relative bg-white rounded-2xl p-6 md:p-8 shadow-sm hover:shadow-md border border-[#DCCFC0]/30 transition-all duration-300 flex flex-col"
    >
      <Quote className="absolute top-5 right-5 w-8 h-8 text-[#9EBBA8]/35" />

      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-0.5">
          {[...Array(5)].map((_, i) => (
            <Star
              key={i}
              className={`w-4 h-4 ${
                i < review.rating
                  ? "fill-[#E66B5B] text-[#E66B5B]"
                  : "text-gray-200"
              }`}
            />
          ))}
        </div>
        {review.verified && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3C624D] bg-[#9EBBA8]/25 px-2.5 py-0.5 rounded-full font-sans">
            <CheckCircle2 className="w-3 h-3" /> Verified Buyer
          </span>
        )}
      </div>

      {review.photo_path && (
        <div className="mb-4 rounded-xl overflow-hidden border border-[#DCCFC0]/30 h-36 bg-[#F8F6F2]">
          <img
            src={resolveImageUrl(review.photo_path)}
            alt={`Handmade ${review.product} customer review photo by ${review.name}`}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover"
          />
        </div>
      )}

      <p className="text-[#3D3D3D] text-sm md:text-base leading-relaxed mb-6 font-sans flex-1">
        "{review.text}"
      </p>

      <p className="text-xs text-[#E66B5B] font-medium mb-4 font-sans">
        Purchased: {review.product}
      </p>

      <div className="flex items-center gap-3 pt-4 border-t border-[#DCCFC0]/30">
        <div className="w-10 h-10 rounded-full bg-[#232427] flex items-center justify-center text-white text-sm font-semibold font-sans shrink-0">
          {review.avatar}
        </div>
        <div>
          <p className="font-medium text-sm text-[#232427] font-sans">
            {review.name}
          </p>
          <p className="text-xs text-[#5A5A5A] font-sans">
            {review.location} · {review.date}
          </p>
        </div>
      </div>
    </motion.div>
  );
}
