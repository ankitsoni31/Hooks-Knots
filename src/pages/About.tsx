import { motion } from "framer-motion";
import { CheckCircle2, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import Seo from "@/components/seo/Seo";

const STUDIO_VALUES = [
  "100% Handmade Stitch by Stitch",
  "Soft Cotton & Premium Yarn",
  "Custom Shades & Gift Wrapping",
  "Pan-India Doorstep Delivery",
];

export default function About() {
  return (
    <div className="pt-24 pb-16 md:pt-28 md:pb-20 bg-[#F8F6F2] min-h-screen">
      <Seo
        title="About Hooks & Knots — Handcrafted Crochet Studio in India"
        description="Meet Jinal, founder of Hooks & Knots. Discover how our studio crafts everlasting handmade crochet gifts, crochet flowers, bouquets, plushies, and keepsakes with love."
        keywords="Hooks & Knots Story, Handmade Crochet Gifts, Handmade Crochet Products, Artisan Crochet India"
        canonicalPath="/about"
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Clean "Meet the Maker" Split Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center py-2 md:py-4">
          {/* Left Text Column */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
            className="lg:col-span-6 text-left"
          >
            <h1 className="font-serif text-4xl sm:text-5xl font-bold text-[#232427] tracking-tight leading-tight mb-6">
              Hi, I&rsquo;m Jinal
            </h1>

            <div className="space-y-5 text-[#4B5563] leading-relaxed font-sans text-base sm:text-[17px] max-w-lg">
              <p>
                Crochet is my place of calm and creativity. Every bouquet,
                plushie, and keepsake at Hooks &amp; Knots is handcrafted with
                patience, clarity, and love so every gift feels truly personal.
              </p>
              <p>
                Thank you for supporting my handmade studio in India and being
                part of this story. Turning simple yarn into timeless memories
                for your loved ones means the world to me.
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-6 font-sans">
              <Link
                to="/custom-orders"
                className="inline-block text-sm sm:text-base font-semibold text-[#232427] border-b-2 border-[#E66B5B] pb-0.5 hover:text-[#E66B5B] transition-colors"
              >
                How custom orders work
              </Link>
              <Link
                to="/shop"
                className="inline-flex items-center gap-1.5 text-sm sm:text-base font-medium text-[#5A5A5A] hover:text-[#232427] transition-colors group"
              >
                <span>Explore the shop</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </div>
          </motion.div>

          {/* Right Photo Card with Tilted Sage Backing */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.15, ease: "easeOut" }}
            className="lg:col-span-6"
          >
            <div className="relative max-w-[380px] sm:max-w-[420px] mx-auto lg:ml-auto w-full group">
              {/* Tilted Sage Backing Card */}
              <div className="absolute inset-0 bg-[#9EBBA8] rounded-3xl translate-x-3 translate-y-3 sm:translate-x-4 sm:translate-y-4 rotate-2 transition-transform duration-500 group-hover:rotate-3" />

              {/* Decorative 4-point sparkle accent */}
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="absolute -top-3 -left-3 w-7 h-7 text-[#E66B5B] z-20 pointer-events-none"
                fill="currentColor"
              >
                <path d="M12 1 L14.6 9.4 L23 12 L14.6 14.6 L12 23 L9.4 14.6 L1 12 L9.4 9.4 Z" />
              </svg>

              {/* Main Studio Image */}
              <div className="relative aspect-square rounded-3xl overflow-hidden bg-white shadow-xl -rotate-1 transition-transform duration-500 group-hover:rotate-0">
                <img
                  src="/images/pastel-dream-bouquet.jpg"
                  alt="Pastel handmade crochet bouquet crafted at Jinal's Hooks & Knots studio"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </motion.div>
        </div>

        {/* Quiet Minimal Craft Promise Bar */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.5 }}
          className="mt-20 md:mt-24 pt-10 border-t border-[#DCCFC0]/50 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-sans"
        >
          {STUDIO_VALUES.map((item) => (
            <div
              key={item}
              className="flex items-center gap-3 bg-white/75 px-4 py-3.5 rounded-2xl border border-[#DCCFC0]/30 shadow-2xs"
            >
              <CheckCircle2 className="w-4 h-4 text-[#E66B5B] shrink-0" />
              <span className="text-sm font-medium text-[#232427]">{item}</span>
            </div>
          ))}
        </motion.div>
      </div>
    </div>
  );
}
