import { Link } from "react-router-dom";
import { Sparkles, Flower2, Gift, Truck, ArrowRight } from "lucide-react";

export default function HomeSeoContent() {
  return (
    <section
      aria-label="About Hooks & Knots Handmade Crochet Gifts"
      className="py-16 md:py-24 bg-[#FAF7F2] border-t border-[#E8DFD5] relative overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 font-sans">
        {/* Centered Luxury Header & Story Intro */}
        <div className="text-center max-w-3xl mx-auto mb-12 md:mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#C89B3C]/10 border border-[#C89B3C]/20 text-[#B8892F] text-xs font-semibold tracking-[0.2em] uppercase mb-4 shadow-sm">
            <Sparkles className="w-3.5 h-3.5 text-[#C89B3C]" />
            <span>Crafted to Last Forever</span>
          </div>

          <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-[#1F2937] leading-tight tracking-tight mb-4">
            Handmade Crochet Gifts &amp; Artisanal Creations by Hooks &amp; Knots
          </h2>

          {/* Ornamental Divider */}
          <div className="flex items-center justify-center gap-2 mb-5">
            <span className="block h-[1px] w-10 bg-[#C89B3C]/40" />
            <span className="block h-1.5 w-1.5 rounded-full bg-[#C89B3C]" />
            <span className="block h-[1px] w-10 bg-[#C89B3C]/40" />
          </div>

          <p className="text-sm sm:text-[15px] text-[#5A5A5A] leading-relaxed">
            Welcome to Hooks &amp; Knots, your studio for thoughtful{" "}
            <strong className="font-semibold text-[#1F2937]">handmade crochet gifts</strong>{" "}
            crafted stitch by stitch in India. Every creation in our studio is
            crocheted patiently by hand from soft, long-lasting cotton and acrylic
            yarn so your keepsake never wilts, fades, or loses its shape. Whether
            you are exploring{" "}
            <Link
              to="/shop"
              className="text-[#1F2937] font-medium underline decoration-[#C89B3C] decoration-1 underline-offset-4 hover:text-[#C89B3C] transition-colors"
            >
              handmade gifts online
            </Link>{" "}
            for a special milestone, welcoming a loved one, or searching for
            unique handmade gifts filled with personal warmth and artisanal charm,
            our slow-crafted pieces are thoughtfully designed to be treasured for
            many years to come.
          </p>
        </div>

        {/* 3 Pillars in Premium Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {/* Card 1: Flowers & Bouquets */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#EADBCC] shadow-[0_4px_20px_rgba(31,41,55,0.03)] hover:shadow-lg hover:border-[#C89B3C]/40 transition-all duration-300 flex flex-col justify-between group">
            <div>
              <div className="w-12 h-12 rounded-xl bg-[#FAF6F0] border border-[#C89B3C]/20 flex items-center justify-center text-[#C89B3C] mb-5 group-hover:scale-105 group-hover:bg-[#C89B3C] group-hover:text-white transition-all duration-300">
                <Flower2 className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-lg sm:text-xl font-bold text-[#1F2937] mb-2 tracking-tight">
                Crochet Flowers &amp; Bouquets
              </h3>
              <div className="h-[2px] w-10 bg-[#C89B3C]/40 mb-4 group-hover:w-16 transition-all duration-300" />
              <p className="text-sm text-[#5A5A5A] leading-relaxed">
                Unlike fresh stems that wither within days, our everlasting{" "}
                <Link
                  to="/shop/flowers"
                  className="text-[#1F2937] font-medium underline decoration-[#C89B3C]/50 decoration-1 underline-offset-2 hover:text-[#C89B3C] hover:decoration-[#C89B3C] transition-colors"
                >
                  crochet flowers
                </Link>{" "}
                preserve their color, petal shape, and soft texture indefinitely.
                Browse our signature{" "}
                <Link
                  to="/shop/bouquets"
                  className="text-[#1F2937] font-medium underline decoration-[#C89B3C]/50 decoration-1 underline-offset-2 hover:text-[#C89B3C] hover:decoration-[#C89B3C] transition-colors"
                >
                  crochet flower bouquet
                </Link>{" "}
                collection featuring hand-shaped crochet roses, pastel tulips, and
                cheerful crochet sunflowers. Each handmade crochet bouquet is neatly
                wrapped in kraft paper or satin ribbon and can be personalized with
                your favorite yarn shades, wrapping style, and a handwritten gift
                message card.
              </p>
            </div>
            <div className="pt-6 mt-6 border-t border-[#F0EAE1]">
              <Link
                to="/shop/bouquets"
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#C89B3C] hover:text-[#B8892F] transition-colors group-hover:translate-x-0.5 duration-200"
              >
                <span>Browse Bouquets</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Card 2: Plushies, Keychains & Gift Boxes */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#EADBCC] shadow-[0_4px_20px_rgba(31,41,55,0.03)] hover:shadow-lg hover:border-[#C89B3C]/40 transition-all duration-300 flex flex-col justify-between group">
            <div>
              <div className="w-12 h-12 rounded-xl bg-[#FAF6F0] border border-[#C89B3C]/20 flex items-center justify-center text-[#C89B3C] mb-5 group-hover:scale-105 group-hover:bg-[#C89B3C] group-hover:text-white transition-all duration-300">
                <Gift className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-lg sm:text-xl font-bold text-[#1F2937] mb-2 tracking-tight">
                Plushies, Keychains &amp; Gift Boxes
              </h3>
              <div className="h-[2px] w-10 bg-[#C89B3C]/40 mb-4 group-hover:w-16 transition-all duration-300" />
              <p className="text-sm text-[#5A5A5A] leading-relaxed">
                Our collection of handmade crochet products brings thoughtful artistry
                and everyday joy to gifting. Discover cuddly{" "}
                <Link
                  to="/shop/plushies"
                  className="text-[#1F2937] font-medium underline decoration-[#C89B3C]/50 decoration-1 underline-offset-2 hover:text-[#C89B3C] hover:decoration-[#C89B3C] transition-colors"
                >
                  crochet plushies
                </Link>
                , lightweight{" "}
                <Link
                  to="/shop/keychains"
                  className="text-[#1F2937] font-medium underline decoration-[#C89B3C]/50 decoration-1 underline-offset-2 hover:text-[#C89B3C] hover:decoration-[#C89B3C] transition-colors"
                >
                  crochet keychains
                </Link>
                , and handcrafted{" "}
                <Link
                  to="/shop/accessories"
                  className="text-[#1F2937] font-medium underline decoration-[#C89B3C]/50 decoration-1 underline-offset-2 hover:text-[#C89B3C] hover:decoration-[#C89B3C] transition-colors"
                >
                  crochet accessories
                </Link>{" "}
                styled for tote bags, desks, and daily keepsakes. Curating a
                meaningful celebration hamper? Our ready-to-gift{" "}
                <Link
                  to="/shop/gift-boxes"
                  className="text-[#1F2937] font-medium underline decoration-[#C89B3C]/50 decoration-1 underline-offset-2 hover:text-[#C89B3C] hover:decoration-[#C89B3C] transition-colors"
                >
                  crochet gift boxes
                </Link>{" "}
                combine studio favorites into memorable crochet gifts for birthday
                mornings, romantic anniversaries, graduations, and heartfelt handmade
                gifts for loved ones.
              </p>
            </div>
            <div className="pt-6 mt-6 border-t border-[#F0EAE1]">
              <Link
                to="/shop/gift-boxes"
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#C89B3C] hover:text-[#B8892F] transition-colors group-hover:translate-x-0.5 duration-200"
              >
                <span>Explore Gift Boxes</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Card 3: Custom Gifting Across India */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#EADBCC] shadow-[0_4px_20px_rgba(31,41,55,0.03)] hover:shadow-lg hover:border-[#C89B3C]/40 transition-all duration-300 flex flex-col justify-between group">
            <div>
              <div className="w-12 h-12 rounded-xl bg-[#FAF6F0] border border-[#C89B3C]/20 flex items-center justify-center text-[#C89B3C] mb-5 group-hover:scale-105 group-hover:bg-[#C89B3C] group-hover:text-white transition-all duration-300">
                <Truck className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-lg sm:text-xl font-bold text-[#1F2937] mb-2 tracking-tight">
                Custom Gifting Across India
              </h3>
              <div className="h-[2px] w-10 bg-[#C89B3C]/40 mb-4 group-hover:w-16 transition-all duration-300" />
              <p className="text-sm text-[#5A5A5A] leading-relaxed">
                From intimate family celebrations to wedding return favors, baby
                showers, and corporate hampers, Hooks &amp; Knots crafts bespoke
                crochet pieces tailored to your theme, color palette, and event
                schedule. Read{" "}
                <Link
                  to="/about"
                  className="text-[#1F2937] font-medium underline decoration-[#C89B3C]/50 decoration-1 underline-offset-2 hover:text-[#C89B3C] hover:decoration-[#C89B3C] transition-colors"
                >
                  our studio story
                </Link>
                , submit{" "}
                <Link
                  to="/custom-orders"
                  className="text-[#1F2937] font-medium underline decoration-[#C89B3C]/50 decoration-1 underline-offset-2 hover:text-[#C89B3C] hover:decoration-[#C89B3C] transition-colors"
                >
                  custom &amp; bulk crochet orders
                </Link>
                , or review{" "}
                <Link
                  to="/shipping-policy"
                  className="text-[#1F2937] font-medium underline decoration-[#C89B3C]/50 decoration-1 underline-offset-2 hover:text-[#C89B3C] hover:decoration-[#C89B3C] transition-colors"
                >
                  pan-India shipping times
                </Link>
                . Every parcel is carefully cushioned in protective gift packaging,
                prepared with care for safe pan-India delivery, and simple to{" "}
                <Link
                  to="/track-order"
                  className="text-[#1F2937] font-medium underline decoration-[#C89B3C]/50 decoration-1 underline-offset-2 hover:text-[#C89B3C] hover:decoration-[#C89B3C] transition-colors"
                >
                  track online
                </Link>{" "}
                from our studio right to your doorstep.
              </p>
            </div>
            <div className="pt-6 mt-6 border-t border-[#F0EAE1]">
              <Link
                to="/custom-orders"
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#C89B3C] hover:text-[#B8892F] transition-colors group-hover:translate-x-0.5 duration-200"
              >
                <span>Custom &amp; Bulk Orders</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
