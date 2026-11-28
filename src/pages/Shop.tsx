import { Link } from "react-router-dom";
import FeaturedCollection from "@/components/sections/FeaturedCollection";
import BestSellers from "@/components/sections/BestSellers";
import ShopByCategory from "@/components/sections/ShopByCategory";
import Seo from "@/components/seo/Seo";
import { CORE_KEYWORDS } from "@/data/seo";

export default function Shop() {
  return (
    <div className="pt-24">
      <Seo
        title="Shop Handmade Crochet Gifts & Products Online | Hooks & Knots"
        description="Browse our full collection of handmade crochet products—crochet flower bouquets, crochet roses, sunflowers, plushies, keychains, accessories, and curated crochet gift boxes shipped across India."
        keywords={CORE_KEYWORDS.join(", ")}
        canonicalPath="/shop"
      />
      <div className="bg-[#F8F6F2] border-b border-[#DCCFC0]/30 py-8 md:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <nav aria-label="Breadcrumb" className="text-xs text-[#5A5A5A] font-sans mb-2 flex items-center justify-center gap-2">
            <Link to="/" className="hover:text-[#C89B3C]">Home</Link>
            <span>/</span>
            <span className="text-[#1F2937] font-semibold">Shop</span>
          </nav>
          <h1 className="font-serif text-3xl md:text-4xl lg:text-5xl font-bold text-[#1F2937]">
            Shop Handmade Crochet Gifts
          </h1>
          <p className="mt-2 text-sm md:text-base text-[#5A5A5A] max-w-2xl mx-auto font-sans">
            Explore handcrafted bouquets, forever flowers, soft plushies, keychains, and{" "}
            <Link to="/custom-orders" className="text-[#1F2937] underline decoration-[#C89B3C]/60 underline-offset-2 hover:text-[#C89B3C]">
              custom gift boxes
            </Link>{" "}
            made to order in India.
          </p>
        </div>
      </div>
      <FeaturedCollection />
      <BestSellers />
      <ShopByCategory />
    </div>
  );
}
