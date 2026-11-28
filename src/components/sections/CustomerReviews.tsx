import { useEffect, useState } from "react";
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

  useEffect(() => {
    let active = true;
    api
      .get<{ data: ApiProductReview[] }>("/reviews/featured?limit=6")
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
    <section id="reviews" className="py-20 md:py-28 bg-[#F8F6F2]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHeading
          subtitle="Love Letters"
          title="What Our Customers Say"
          description="Real stories and customer photos from buyers who found something special in our handmade creations."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayReviews.map((review, index) => (
            <ReviewCard key={review.id} review={review} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}
