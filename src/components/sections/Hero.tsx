import { motion } from "framer-motion";
import { ArrowRight, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";

export default function Hero() {
  return (
    <section
      id="home"
      className="relative min-h-[90vh] flex items-center overflow-hidden bg-[#F8F6F2]"
    >
      {/* Subtle Pastel Atelier Backdrop Shapes */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-32 -right-32 w-[460px] h-[460px] bg-[#9EBBA8]/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-36 -left-36 w-[460px] h-[460px] bg-[#E66B5B]/12 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-12 md:py-16 w-full">
        <div className="grid lg:grid-cols-2 gap-8 sm:gap-10 lg:gap-14 items-center">
          {/* Text Content */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
            className="text-center lg:text-left order-2 lg:order-1"
          >
            {/* Tagline Pill */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.15 }}
              className="inline-flex items-center gap-2 px-4 py-1.5 bg-white border border-[#EAE2D8] rounded-full mb-6 shadow-2xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#E66B5B]" />
              <span className="text-xs font-semibold tracking-[0.14em] uppercase text-[#232427] font-sans">
                Handcrafted with Love
              </span>
            </motion.div>

            {/* Headline */}
            <motion.h1
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.25 }}
              className="font-serif text-4xl sm:text-5xl md:text-6xl lg:text-[4rem] font-bold text-[#232427] leading-[1.1] tracking-tight"
            >
              Wrapped in{" "}
              <span className="relative inline-block">
                <span className="relative z-10">Elegance</span>
                {/* Hand-drawn Coral Curve Underline */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 220 14"
                  preserveAspectRatio="none"
                  className="absolute -bottom-1 left-0 w-full h-3 text-[#E66B5B]"
                  fill="none"
                >
                  <path
                    d="M3 10 C60 3, 150 2, 217 9"
                    stroke="currentColor"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <br />
              <span className="text-[#E66B5B]">Stitched</span> with Soul
            </motion.h1>

            {/* Description */}
            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.4 }}
              className="mt-6 text-base md:text-lg text-[#5A5A5A] leading-relaxed max-w-lg mx-auto lg:mx-0 font-sans"
            >
              Discover our collection of handmade crochet bouquets, everlasting
              flowers, plushies, and keepsakes. Each piece is stitched by hand
              to last forever.
            </motion.p>

            {/* CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.55 }}
              className="mt-7 sm:mt-8 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-3 sm:gap-4 max-w-[336px] sm:max-w-none mx-auto lg:mx-0 justify-center lg:justify-start"
            >
              <button
                type="button"
                onClick={() =>
                  document.getElementById("featured")?.scrollIntoView({ behavior: "smooth" })
                }
                className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3.5 sm:px-8 sm:py-4 bg-[#E66B5B] border-2 border-[#E66B5B] hover:border-[#D45B49] text-white text-[13px] sm:text-sm font-semibold rounded-full hover:bg-[#D45B49] transition-all duration-300 shadow-lg shadow-[#E66B5B]/25 font-sans cursor-pointer whitespace-nowrap"
              >
                Shop Now
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 transition-transform duration-300 group-hover:translate-x-1" />
              </button>
              <Link
                to="/custom-orders"
                className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3.5 sm:px-8 sm:py-4 bg-white text-[#232427] text-[13px] sm:text-sm font-semibold rounded-full border-2 border-[#E66B5B]/45 hover:border-[#E66B5B] hover:text-[#E66B5B] transition-all duration-300 font-sans shadow-2xs whitespace-nowrap"
              >
                Custom Order
                <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#E66B5B] transition-transform duration-300 group-hover:rotate-12" />
              </Link>
            </motion.div>

            {/* Stats */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.7 }}
              className="mt-10 flex items-center gap-10 sm:gap-14 lg:gap-16 justify-center lg:justify-start"
            >
              {[
                { value: "100%", label: "Handmade" },
                { value: "Forever", label: "Blooms" },
                { value: "4.9", star: true, label: "Rating" },
              ].map((stat) => (
                <div key={stat.label} className="text-center lg:text-left">
                  <p className="text-2xl font-bold text-[#232427] font-serif flex items-center justify-center lg:justify-start gap-1">
                    <span>{stat.value}</span>
                    {stat.star && <span className="text-[#E66B5B] text-xl">★</span>}
                  </p>
                  <p className="text-xs text-[#5A5A5A] font-sans mt-0.5">
                    {stat.label}
                  </p>
                </div>
              ))}
            </motion.div>
          </motion.div>

          {/* Hero Visual — Inspired by Crafted Pastel Shapes + Tilted Frame */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.75, delay: 0.2, ease: "easeOut" }}
            className="relative order-1 lg:order-2"
          >
            <div className="relative max-w-[285px] sm:max-w-[390px] lg:max-w-[460px] mx-auto py-2 sm:py-4">
              {/* Pastel Organic Backdrop Circles (Sage + Soft Coral) */}
              <div className="absolute -top-1 right-3 sm:-top-2 sm:right-4 w-44 h-44 sm:w-80 sm:h-80 rounded-full bg-[#9EBBA8]/40 -z-0" />
              <div className="absolute -bottom-1 left-2 sm:-bottom-2 w-44 h-44 sm:w-72 sm:h-72 rounded-full bg-[#E66B5B]/20 -z-0" />

              {/* Coral 4-point Sparkle */}
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="absolute top-3 left-2 sm:top-6 sm:left-4 w-4 h-4 sm:w-5 sm:h-5 text-[#E66B5B] z-20 pointer-events-none"
                fill="currentColor"
              >
                <path d="M12 1 L14.5 9.5 L23 12 L14.5 14.5 L12 23 L9.5 14.5 L1 12 L9.5 9.5 Z" />
              </svg>

              {/* Cute Minimal Yarn Ball Accent (Top Right) */}
              <svg
                aria-hidden="true"
                viewBox="0 0 48 48"
                className="hidden sm:block absolute -top-2 right-0 w-11 h-11 z-20 rotate-12 pointer-events-none"
                fill="none"
              >
                <circle cx="24" cy="24" r="17" fill="#E66B5B" stroke="#232427" strokeWidth="2.2" />
                <path
                  d="M11 17 C18 14 29 14 38 19 M9 24 C18 21 30 22 40 27 M13 33 C20 30 29 31 36 34"
                  stroke="#FCFBF8"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  opacity="0.85"
                />
              </svg>

              {/* Main Tilted Photo Card */}
              <div className="relative z-10 ml-4 sm:ml-10 aspect-[4/3.8] rounded-2xl sm:rounded-3xl overflow-hidden bg-white border-4 border-white shadow-2xl rotate-1">
                <img
                  src="/images/hero-crimson-bouquet.jpg"
                  alt="Handmade crimson crochet rose bouquet wrapped with satin ribbon — Hooks & Knots"
                  fetchPriority="high"
                  decoding="async"
                  className="w-full h-full object-cover object-[50%_22%]"
                />
              </div>

              {/* Overlapping Small Collage Card (Bottom Left) */}
              <div className="relative z-20 -mt-14 sm:-mt-24 w-28 sm:w-44 aspect-square rounded-xl sm:rounded-2xl overflow-hidden bg-white border-4 border-white shadow-xl -rotate-3">
                <img
                  src="/images/pastel-dream-bouquet.jpg"
                  alt="Pastel handmade crochet bouquet"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Crisp Dark Stamp Pill (Bottom Right) */}
              <div className="hidden sm:inline-flex items-center gap-2 absolute bottom-2 right-2 z-20 px-4 py-2 rounded-full bg-[#232427] text-white text-xs font-semibold tracking-wide shadow-lg">
                <span className="w-2 h-2 rounded-full bg-[#E66B5B]" />
                <span>Handmade in India</span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
