import { useState, useEffect } from "react";
import { Link, NavLink } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Heart,
  ShoppingBag,
  User,
  Menu,
  X,
  Sparkles,
  Copy,
  Check,
} from "lucide-react";
import toast from "react-hot-toast";
import { navLinks } from "@/data/homepage";
import { useCart } from "@/hooks/useCart";
import { useAuth } from "@/hooks/useAuth";
import { useWishlist } from "@/hooks/useWishlist";
import { useAnnouncements } from "@/hooks/useAnnouncements";
import SearchModal from "@/components/ui/SearchModal";

const BAR_THEME_CLASSES: Record<string, string> = {
  charcoal: "bg-[#232427] border-[#E66B5B]/25",
  violet: "bg-gradient-to-r from-[#5B4CE6] via-[#7C67EF] to-[#5B4CE6] border-white/15",
  gold: "bg-gradient-to-r from-[#9A6F1E] via-[#C89B3C] to-[#9A6F1E] border-white/20",
  sage: "bg-gradient-to-r from-[#2D4A3E] via-[#3E6655] to-[#2D4A3E] border-[#9EBBA8]/30",
};

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const { items } = useCart();
  const { user, isAuthenticated } = useAuth();
  const { items: wishlistItems } = useWishlist();
  const { announcements, barStyle, fetchAnnouncements } = useAnnouncements();

  const handleCopyCoupon = (e: React.MouseEvent, code: string) => {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    toast.success(`Coupon "${code}" copied! Apply it at checkout.`);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const cartItemsCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const wishlistCount = wishlistItems.length;

  useEffect(() => {
    fetchAnnouncements();
  }, [fetchAnnouncements]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <>
      <motion.header
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
          isScrolled
            ? "bg-white/95 backdrop-blur-md shadow-sm border-b border-[#DCCFC0]/20"
            : "bg-transparent"
        }`}
      >
        {/* Top Announcement Marquee Bar (Theme & Offers Managed from Admin) */}
        {announcements.length > 0 && (
          <div
            className={`h-9 text-white border-b overflow-hidden flex items-center select-none ${
              BAR_THEME_CLASSES[barStyle] || BAR_THEME_CLASSES.charcoal
            }`}
          >
            <div className="animate-hk-marquee items-center">
              {[0, 1].map((loop) => (
                <div key={loop} className="flex items-center shrink-0">
                  {announcements.map((item) => {
                    const sparkleClass =
                      barStyle === "charcoal" ? "text-[#E66B5B]" : "text-white/90";
                    const textContent = (
                      <>
                        <Sparkles className={`w-3.5 h-3.5 shrink-0 ${sparkleClass}`} />
                        <span>{item.message}</span>
                      </>
                    );

                    return (
                      <span
                        key={`${loop}-${item.id}`}
                        className="inline-flex items-center gap-2 px-6 text-[11px] sm:text-xs font-medium tracking-wide text-white/95 font-sans whitespace-nowrap"
                      >
                        {item.link_url && item.link_url.startsWith("/") ? (
                          <Link
                            to={item.link_url}
                            className="inline-flex items-center gap-2 hover:text-white transition-colors"
                          >
                            {textContent}
                          </Link>
                        ) : item.link_url ? (
                          <a
                            href={item.link_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 hover:text-white transition-colors"
                          >
                            {textContent}
                          </a>
                        ) : (
                          <span className="inline-flex items-center gap-2">
                            {textContent}
                          </span>
                        )}

                        {item.coupon_code && (
                          <button
                            type="button"
                            onClick={(e) => handleCopyCoupon(e, item.coupon_code!)}
                            title={`Click to copy coupon ${item.coupon_code}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-dashed border-white/50 bg-white/15 hover:bg-white/25 text-[10px] font-bold tracking-wider uppercase text-white cursor-pointer transition-colors"
                          >
                            {copiedCode === item.coupon_code ? (
                              <>
                                <Check className="w-2.5 h-2.5" /> Copied
                              </>
                            ) : (
                              <>
                                {item.coupon_code} <Copy className="w-2.5 h-2.5" />
                              </>
                            )}
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 md:h-20">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-2 z-10">
              <span className="font-serif text-xl md:text-2xl font-bold text-[#232427] tracking-tight">
                Hooks{" "}
                <span className="text-[#E66B5B]">&amp;</span>{" "}
                Knots
              </span>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center gap-1">
              {navLinks.map((link) => (
                <NavLink
                  key={link.name}
                  to={link.href}
                  className={({ isActive }) =>
                    `relative px-4 py-2 text-sm font-medium transition-colors duration-300 group font-sans ${
                      isActive
                        ? "text-[#232427]"
                        : "text-[#232427]/80 hover:text-[#232427]"
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {link.name}
                      <span
                        className={`absolute bottom-0 left-1/2 -translate-x-1/2 h-0.5 bg-[#E66B5B] transition-all duration-300 ${
                          isActive
                            ? "w-6"
                            : "w-0 group-hover:w-6"
                        }`}
                      />
                    </>
                  )}
                </NavLink>
              ))}
            </nav>

            {/* Desktop Actions */}
            <div className="hidden lg:flex items-center gap-1">
              <button type="button" onClick={() => setIsSearchOpen(true)} aria-label="Search products" className="p-2.5 rounded-full text-[#232427]/75 hover:text-[#E66B5B] hover:bg-[#9EBBA8]/20 transition-all duration-300">
                <Search className="w-[18px] h-[18px]" />
              </button>
              <Link to="/wishlist" aria-label="View wishlist" className="p-2.5 rounded-full text-[#232427]/75 hover:text-[#E66B5B] hover:bg-[#9EBBA8]/20 transition-all duration-300 relative block">
                <Heart className="w-[18px] h-[18px]" />
                {wishlistCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[#E66B5B] text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                    {wishlistCount}
                  </span>
                )}
              </Link>
              <Link to="/cart" aria-label="View shopping cart" className="p-2.5 rounded-full text-[#232427]/75 hover:text-[#E66B5B] hover:bg-[#9EBBA8]/20 transition-all duration-300 relative block">
                <ShoppingBag className="w-[18px] h-[18px]" />
                {cartItemsCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[#E66B5B] text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                    {cartItemsCount}
                  </span>
                )}
              </Link>
              {isAuthenticated && user ? (
                <Link to="/profile" className="ml-2 px-5 py-2 text-sm font-medium bg-[#E66B5B] text-white rounded-full hover:bg-[#D45B49] transition-all duration-300 font-sans shadow-xs">
                  <User className="w-4 h-4 inline-block mr-1.5 -mt-0.5" />
                  {user.first_name}
                </Link>
              ) : (
                <Link to="/login" className="ml-2 px-5 py-2 text-sm font-medium bg-[#E66B5B] text-white rounded-full hover:bg-[#D45B49] transition-all duration-300 font-sans shadow-xs">
                  <User className="w-4 h-4 inline-block mr-1.5 -mt-0.5" />
                  Sign In
                </Link>
              )}
            </div>

            {/* Mobile Actions & Menu Toggle */}
            <div className="flex items-center gap-1.5 lg:hidden">
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setIsSearchOpen(true);
                }}
                aria-label="Search products"
                className="p-2 rounded-full text-[#232427]/75 hover:text-[#E66B5B] transition-colors cursor-pointer"
              >
                <Search className="w-5 h-5" />
              </button>
              <Link to="/cart" aria-label="View shopping cart" className="p-2 rounded-full text-[#232427]/75 hover:text-[#E66B5B] transition-colors relative block">
                <ShoppingBag className="w-5 h-5" />
                {cartItemsCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[#E66B5B] text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                    {cartItemsCount}
                  </span>
                )}
              </Link>
              <button
                type="button"
                aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="p-2 rounded-full text-[#232427]/75 hover:text-[#E66B5B] transition-colors z-10 cursor-pointer"
              >
                {isMobileMenuOpen ? (
                  <X className="w-5 h-5" />
                ) : (
                  <Menu className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>
        </div>
      </motion.header>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, x: "100%" }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: "100%" }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="fixed inset-0 z-40 lg:hidden"
          >
            {/* Backdrop */}
            <div
              className="absolute inset-0 bg-black/20 backdrop-blur-sm"
              onClick={() => setIsMobileMenuOpen(false)}
            />

            {/* Menu Panel */}
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
              className="absolute right-0 top-0 bottom-0 w-80 bg-white shadow-2xl"
            >
              <div className={`flex flex-col h-full ${announcements.length > 0 ? "pt-28" : "pt-20"} px-6`}>
                <nav className="flex flex-col gap-1">
                  {navLinks.map((link, i) => (
                    <motion.div
                      key={link.name}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                    >
                      <NavLink
                        to={link.href}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={({ isActive }) =>
                          `block px-4 py-3 text-base font-medium rounded-xl transition-all duration-200 font-sans ${
                            isActive
                              ? "text-[#E66B5B] bg-[#F8F6F2]"
                              : "text-[#232427] hover:text-[#E66B5B] hover:bg-[#F8F6F2]"
                          }`
                        }
                      >
                        {link.name}
                      </NavLink>
                    </motion.div>
                  ))}
                </nav>

                <div className="mt-6 pt-6 border-t border-[#EAE2D8] space-y-3">
                  <div className="flex items-center gap-4 px-4">
                    <button onClick={() => { setIsMobileMenuOpen(false); setIsSearchOpen(true); }} className="p-2.5 rounded-full text-[#232427]/75 hover:text-[#E66B5B] hover:bg-[#F8F6F2] transition-all">
                      <Search className="w-5 h-5" />
                    </button>
                    <Link to="/wishlist" onClick={() => setIsMobileMenuOpen(false)} className="p-2.5 rounded-full text-[#232427]/75 hover:text-[#E66B5B] hover:bg-[#F8F6F2] transition-all relative block">
                      <Heart className="w-5 h-5" />
                      {wishlistCount > 0 && (
                        <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[#E66B5B] text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                          {wishlistCount}
                        </span>
                      )}
                    </Link>
                  </div>
                  {isAuthenticated && user ? (
                    <Link to="/profile" onClick={() => setIsMobileMenuOpen(false)} className="w-full px-5 py-3 text-sm font-medium bg-[#E66B5B] text-white rounded-xl hover:bg-[#D45B49] transition-all duration-300 font-sans block text-center">
                      <User className="w-4 h-4 inline-block mr-1.5 -mt-0.5" />
                      {user.first_name}
                    </Link>
                  ) : (
                    <Link to="/login" onClick={() => setIsMobileMenuOpen(false)} className="w-full px-5 py-3 text-sm font-medium bg-[#E66B5B] text-white rounded-xl hover:bg-[#D45B49] transition-all duration-300 font-sans block text-center">
                      <User className="w-4 h-4 inline-block mr-1.5 -mt-0.5" />
                      Sign In
                    </Link>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <SearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </>
  );
}
