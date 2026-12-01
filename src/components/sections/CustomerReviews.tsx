import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import SectionHeading from "@/components/ui/SectionHeading";
import ReviewCard, { type DisplayReview } from "@/components/ui/ReviewCard";
import { reviews as fallbackReviews } from "@/data/homepage";
import api from "@/services/api";
import type { ApiProductReview } from "@/types/api";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export default function CustomerReviews() {
  const [displayReviews, setDisplayReviews] = useState<DisplayReview[]>(fallbackReviews);
  const trackRef = useRef<HTMLDivElement>(null);

  const scrollTrack = (direction: "left" | "right") => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(290, Math.round(el.clientWidth * 0.75));
    el.scrollBy({
      left: direction === "right" ? step : -step,
      behavior: "smooth",
    });
  };

  useEffect(() => {
    let active = true;
    api
      .get<{ data: ApiProductReview[] }>("/reviews/featured?limit=10")
      .then((res) => {
        if (!active) return;
        const rows = res.data?.data || [];
        if (rows.length > 0) {
          const mappedReal = rows.map((r) => ({
            id: String(r.id),
            name: r.reviewer_name,
            avatar: getInitials(r.reviewer_name),
            rating: Number(r.rating),
            text: r.comment,
            product: r.product_name || "Handmade Crochet Creation",
            date: new Date(r.created_at).toLocaleDateString("en-IN", { month: "short", year: "numeric" }),
            location: r.reviewer_location || "India",
            photo_path: r.photo_path,
            verified: Boolean(r.is_verified_buyer),
          }));
          // If fewer than 3 real reviews, show real ones first and fill remaining with fallback
          const combined =
            mappedReal.length >= 3
              ? mappedReal
              : [...mappedReal, ...fallbackReviews.slice(mappedReal.length, 3)];
          setDisplayReviews(combined);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <section id="reviews" className="py-14 md:py-20 bg-[#F8F6F2]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHeading
          subtitle="Love Letters"
          title="What Our Customers Say"
          description="Real stories and customer photos from buyers who found something special in our handmade creations."
        />

        <div className="flex items-center justify-between gap-3 mb-4">
          <span className="text-xs text-[#5A5A5A] font-sans">
            Swipe or scroll to read reviews
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollTrack("left")}
              aria-label="Scroll reviews left"
              className="w-8 h-8 rounded-full bg-white border border-[#DCCFC0] text-[#232427] hover:border-[#E66B5B] hover:text-[#E66B5B] flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollTrack("right")}
              aria-label="Scroll reviews right"
              className="w-8 h-8 rounded-full bg-white border border-[#DCCFC0] text-[#232427] hover:border-[#E66B5B] hover:text-[#E66B5B] flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          ref={trackRef}
          className="flex flex-nowrap items-stretch gap-4 sm:gap-5 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 hk-no-scrollbar"
        >
          {displayReviews.map((review, index) => (
            <ReviewCard key={review.id} review={review} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}
