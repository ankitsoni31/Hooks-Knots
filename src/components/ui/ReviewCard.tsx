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

export default function ReviewCard({ review }: ReviewCardProps) {
  return (
    <div className="relative w-[275px] sm:w-[330px] shrink-0 snap-start bg-white rounded-2xl p-5 shadow-sm hover:shadow-md border border-[#DCCFC0]/35 transition-shadow duration-300 flex flex-col">
      <Quote className="absolute top-4 right-4 w-6 h-6 text-[#9EBBA8]/35" />

      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-0.5">
          {[...Array(5)].map((_, i) => (
            <Star
              key={i}
              className={`w-3.5 h-3.5 ${
                i < review.rating
                  ? "fill-[#E66B5B] text-[#E66B5B]"
                  : "text-gray-200"
              }`}
            />
          ))}
        </div>
        {review.verified && (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#3C624D] bg-[#9EBBA8]/25 px-2 py-0.5 rounded-full font-sans">
            <CheckCircle2 className="w-3 h-3" /> Verified Buyer
          </span>
        )}
      </div>

      {review.photo_path && (
        <div className="mb-3 rounded-xl overflow-hidden border border-[#DCCFC0]/30 h-28 bg-[#F8F6F2]">
          <img
            src={resolveImageUrl(review.photo_path)}
            alt={`Handmade ${review.product} customer review photo by ${review.name}`}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover"
          />
        </div>
      )}

      <p className="text-[#3D3D3D] text-xs sm:text-sm leading-relaxed mb-3 font-sans flex-1 line-clamp-4">
        "{review.text}"
      </p>

      <p className="text-[11px] text-[#E66B5B] font-medium mb-3 font-sans truncate">
        {review.product}
      </p>

      <div className="flex items-center gap-2.5 pt-3 border-t border-[#DCCFC0]/30">
        <div className="w-8 h-8 rounded-full bg-[#232427] flex items-center justify-center text-white text-xs font-semibold font-sans shrink-0">
          {review.avatar}
        </div>
        <div className="min-w-0">
          <p className="font-medium text-xs sm:text-sm text-[#232427] font-sans truncate">
            {review.name}
          </p>
          <p className="text-[11px] text-[#5A5A5A] font-sans truncate">
            {review.location} · {review.date}
          </p>
        </div>
      </div>
    </div>
  );
}
