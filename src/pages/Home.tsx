import Hero from "@/components/sections/Hero";
import FeaturedCollection from "@/components/sections/FeaturedCollection";
import ShopByCategory from "@/components/sections/ShopByCategory";
import BestSellers from "@/components/sections/BestSellers";
import WhyChooseUs from "@/components/sections/WhyChooseUs";
import CustomerReviews from "@/components/sections/CustomerReviews";
import InstagramGallery from "@/components/sections/InstagramGallery";
import HomeSeoContent from "@/components/sections/HomeSeoContent";
import Seo from "@/components/seo/Seo";
import { CORE_KEYWORDS, getOrigin } from "@/data/seo";

export default function Home() {
  const origin = getOrigin();
  const homeJsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "Hooks & Knots",
      url: `${origin}/`,
      logo: `${origin}/images/hero-crimson-bouquet.jpg`,
      email: "hello@hooksxknots.com",
      sameAs: ["https://instagram.com/hooksxknots"],
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Hooks & Knots",
      url: `${origin}/`,
      potentialAction: {
        "@type": "SearchAction",
        target: `${origin}/search?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
  ];

  return (
    <>
      <Seo
        title="Hooks & Knots — Handmade Crochet Gifts, Bouquets & Plushies Online"
        description="Shop handmade crochet gifts online at Hooks & Knots. Discover everlasting crochet flower bouquets, crochet roses, sunflowers, plushies, keychains, accessories & custom crochet gift boxes crafted in India."
        keywords={CORE_KEYWORDS.join(", ")}
        canonicalPath="/"
        ogImage="/images/hero-crimson-bouquet.jpg"
        jsonLd={homeJsonLd}
      />
      <Hero />
      <FeaturedCollection />
      <ShopByCategory />
      <BestSellers />
      <WhyChooseUs />
      <CustomerReviews />
      <InstagramGallery />
      <HomeSeoContent />
    </>
  );
}
