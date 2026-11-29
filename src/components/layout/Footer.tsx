import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUp,
  Flower2,
  Gift,
  Heart,
  HelpCircle,
  Lock,
  Mail,
  MessageCircle,
  Package,
  Palette,
  RotateCcw,
  Shield,
  Sparkles,
  Truck,
  User,
} from "lucide-react";
import { InstagramIcon as Instagram } from "@/components/icons/InstagramIcon";
import { footerLinks } from "@/data/homepage";

interface YarnBallProps {
  fill: string;
  className?: string;
}

function YarnBallDoodle({ fill, className = "" }: YarnBallProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 48"
      className={className}
      fill="none"
    >
      <circle cx="24" cy="24" r="17" fill={fill} stroke="#232427" strokeWidth="2.2" />
      <path
        d="M11 17 C18 14 29 14 38 19 M9 24 C18 21 30 22 40 27 M13 33 C20 30 29 31 36 34"
        stroke="#232427"
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity="0.7"
      />
      <path
        d="M19 8 C15 16 14 27 19 39 M28 8 C33 17 34 27 29 39"
        stroke="#232427"
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity="0.5"
      />
      <path
        d="M39 30 C44 33 43 39 38 39"
        stroke="#232427"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

const FOOTER_COLUMNS = [
  {
    title: "Shop",
    colSpan: "lg:col-span-3",
    links: [
      { name: "All Creations", href: "/shop", icon: Sparkles },
      { name: "Bouquets & Flowers", href: "/shop/bouquets", icon: Flower2 },
      { name: "Plushies & Keychains", href: "/shop/plushies", icon: Heart },
      { name: "Gift Boxes", href: "/shop/gift-boxes", icon: Gift },
      { name: "Custom & Bulk Orders", href: "/custom-orders", icon: Palette },
    ],
  },
  {
    title: "Help",
    colSpan: "lg:col-span-2",
    links: [
      { name: "About Us", href: "/about", icon: User },
      { name: "Track Order", href: "/track-order", icon: Package },
      { name: "FAQ", href: "/faq", icon: HelpCircle },
      { name: "Contact Us", href: "/contact", icon: Mail },
    ],
  },
  {
    title: "Policies",
    colSpan: "lg:col-span-3",
    links: [
      { name: "Shipping & Processing", href: "/shipping-policy", icon: Truck },
      { name: "Return & Refund Policy", href: "/refund-policy", icon: RotateCcw },
      { name: "Privacy Policy", href: "/privacy-policy", icon: Lock },
      { name: "Terms & Conditions", href: "/terms-and-conditions", icon: Shield },
    ],
  },
];

export default function Footer() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="relative font-sans overflow-hidden">
      {/* Pre-Footer Warm Coral CTA Band + Organic Wave Transition */}
      <div className="relative bg-[#E66B5B] text-[#232427] pt-14 pb-20 md:pt-16 md:pb-24">
        {/* Decorative Yarn Balls & Sparkles */}
        <YarnBallDoodle
          fill="#9EBBA8"
          className="hidden sm:block absolute left-8 md:left-24 top-10 w-10 h-10 -rotate-12 pointer-events-none"
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="hidden sm:block absolute left-1/4 bottom-24 w-4 h-4 text-[#FCFBF8] pointer-events-none"
          fill="currentColor"
        >
          <path d="M12 1 L14.5 9.5 L23 12 L14.5 14.5 L12 23 L9.5 14.5 L1 12 L9.5 9.5 Z" />
        </svg>

        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="hidden sm:block absolute right-1/4 top-10 w-4 h-4 text-[#232427] pointer-events-none"
          fill="currentColor"
        >
          <path d="M12 1 L14.5 9.5 L23 12 L14.5 14.5 L12 23 L9.5 14.5 L1 12 L9.5 9.5 Z" />
        </svg>
        <YarnBallDoodle
          fill="#FCFBF8"
          className="hidden sm:block absolute right-8 md:right-24 bottom-24 w-10 h-10 rotate-12 pointer-events-none"
        />

        <div className="relative max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#232427] tracking-tight">
            Ready for your next gift?
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-[#232427]/85 max-w-md mx-auto">
            Pick a handmade crochet piece, customize your colors, and send a
            forever keepsake.
          </p>
          <Link
            to="/shop"
            className="mt-6 inline-flex items-center gap-2 px-7 py-3 bg-[#232427] text-white text-sm font-semibold rounded-full hover:bg-[#111315] hover:scale-105 transition-all duration-300 shadow-md"
          >
            Shop collection
          </Link>
        </div>

        {/* Organic Wave Transition into Dark Footer */}
        <div className="absolute bottom-0 left-0 right-0 leading-none pointer-events-none">
          <svg
            aria-hidden="true"
            viewBox="0 0 1440 72"
            preserveAspectRatio="none"
            className="w-full h-10 sm:h-14 block"
          >
            <path
              d="M0,42 C240,74 480,10 720,38 C960,66 1200,8 1440,34 L1440,72 L0,72 Z"
              fill="#232427"
            />
          </svg>
        </div>
      </div>

      {/* Main Dark Charcoal Footer */}
      <div className="relative bg-[#232427] text-white pt-6 pb-8">
        {/* Accent Sage Yarn Ball on Footer Right Edge */}
        <YarnBallDoodle
          fill="#9EBBA8"
          className="hidden md:block absolute right-10 -top-2 w-10 h-10 rotate-12 pointer-events-none z-10"
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 pb-12">
            {/* Column 1: Brand, Tagline, CTA & Socials */}
            <div className="lg:col-span-4 space-y-4">
              <Link to="/" className="inline-flex items-center gap-2.5">
                <img
                  src="/favicon.svg"
                  alt=""
                  className="w-7 h-7 rounded-md shrink-0"
                />
                <span className="font-serif text-xl font-bold tracking-tight text-white">
                  Hooks <span className="text-[#E66B5B]">&amp;</span> Knots
                </span>
              </Link>

              <p className="text-sm text-white/65 leading-relaxed max-w-xs">
                Handmade crochet bouquets, plushies, and keepsakes crafted stitch
                by stitch so every gift stays timeless.
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-3">
                <Link
                  to="/shop"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#E66B5B] hover:bg-[#D45B49] text-white text-xs sm:text-sm font-semibold rounded-full transition-colors duration-200 shadow-sm"
                >
                  <span>Shop collection</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>

                <div className="flex items-center gap-2">
                  {footerLinks.social.map((social) => (
                    <a
                      key={social.name}
                      href={social.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Hooks & Knots on ${social.name}`}
                      className="p-2 rounded-full bg-white/8 hover:bg-[#E66B5B] text-white/75 hover:text-white transition-colors duration-200"
                    >
                      {social.icon === "Instagram" && <Instagram className="w-4 h-4" />}
                      {social.icon === "MessageCircle" && (
                        <MessageCircle className="w-4 h-4" />
                      )}
                      {social.icon === "Mail" && <Mail className="w-4 h-4" />}
                    </a>
                  ))}
                </div>
              </div>
            </div>

            {/* Columns 2–4: Shop, Help & Policies */}
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.title} className={col.colSpan}>
                <h3 className="text-xs font-semibold tracking-[0.18em] uppercase text-[#9EBBA8] mb-4">
                  {col.title}
                </h3>
                <ul className="space-y-3">
                  {col.links.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li key={item.href}>
                        <Link
                          to={item.href}
                          className="inline-flex items-center gap-2.5 text-sm text-white/75 hover:text-white transition-colors duration-200 group"
                        >
                          <Icon className="w-4 h-4 text-[#E66B5B]/85 group-hover:text-[#E66B5B] shrink-0 transition-colors" />
                          <span>{item.name}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>

          {/* Clean Bottom Bar */}
          <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/50">
            <p>© {new Date().getFullYear()} Hooks &amp; Knots. All rights reserved.</p>
            <div className="flex items-center gap-4">
              <p className="flex items-center gap-1.5">
                Made with{" "}
                <Heart className="w-3.5 h-3.5 text-[#E66B5B] fill-[#E66B5B]" />{" "}
                and lots of yarn
              </p>
              <button
                type="button"
                onClick={scrollToTop}
                aria-label="Scroll back to top"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/8 hover:bg-[#E66B5B] text-white/75 hover:text-white transition-colors"
              >
                <ArrowUp className="w-3 h-3" />
                <span>Top</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
