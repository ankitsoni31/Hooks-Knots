import { Link } from "react-router-dom";
import ShopByCategory from "@/components/sections/ShopByCategory";
import Seo from "@/components/seo/Seo";
import { CORE_KEYWORDS } from "@/data/seo";

export default function Categories() {
  return (
    <div className="pt-24 bg-[#F8F6F2]">
      <Seo
        title="Shop by Category — Handmade Crochet Gifts | Hooks & Knots"
        description="Browse all handmade crochet categories at Hooks & Knots: crochet bouquets, single-stem flowers, plushies, keychains, accessories, and gift boxes."
        keywords={CORE_KEYWORDS.join(", ")}
        canonicalPath="/categories"
      />
      <div className="border-b border-[#DCCFC0]/30 py-8 md:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <nav
            aria-label="Breadcrumb"
            className="text-xs text-[#5A5A5A] font-sans mb-2 flex items-center justify-center gap-2"
          >
            <Link to="/" className="hover:text-[#E66B5B]">
              Home
            </Link>
            <span>/</span>
            <span className="text-[#232427] font-semibold">Categories</span>
          </nav>
          <h1 className="font-serif text-3xl md:text-4xl lg:text-5xl font-bold text-[#232427]">
            Crochet Categories
          </h1>
          <p className="mt-2 text-sm md:text-base text-[#5A5A5A] max-w-2xl mx-auto font-sans">
            Explore our handcrafted collections across every category, crafted stitch by stitch in India.
          </p>
        </div>
      </div>
      <ShopByCategory />
    </div>
  );
}
