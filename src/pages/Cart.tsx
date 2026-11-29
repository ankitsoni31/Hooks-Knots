import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShoppingBag, ArrowLeft, Trash2, Plus, Minus, Heart } from 'lucide-react';
import { useCart } from '../hooks/useCart';
import { useWishlist } from '../hooks/useWishlist';
import { useAuth } from '../hooks/useAuth';
import { resolveImageUrl } from '../lib/utils';
import Seo from '@/components/seo/Seo';

export default function Cart() {
    const { items, removeItem, updateQuantity } = useCart();
    const { hasItem, toggleItem } = useWishlist();
    const { isAuthenticated, isLoading } = useAuth();
    const navigate = useNavigate();

    const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

    if (items.length === 0) {
        return (
            <div className="pt-28 pb-20 min-h-screen bg-[#F8F6F2] flex items-center justify-center px-4">
                <Seo
                    title="Shopping Cart | Hooks & Knots"
                    description="Your Hooks & Knots shopping cart."
                    canonicalPath="/cart"
                    noIndex
                />
                <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="max-w-md w-full bg-white rounded-2xl border border-[#EAE2D8] p-10 text-center"
                >
                    <ShoppingBag className="w-12 h-12 text-[#9EBBA8] mx-auto mb-4 stroke-[1.5]" />
                    <h1 className="font-serif text-3xl font-bold text-[#232427] mb-3">
                        Your Cart is Empty
                    </h1>
                    <p className="text-[#5A5A5A] text-sm mb-7 font-sans leading-relaxed">
                        Looks like you haven&apos;t added anything to your cart yet. Explore our handmade crochet collections.
                    </p>
                    <Link
                        to="/shop"
                        className="inline-block px-8 py-3 bg-[#232427] hover:bg-[#E66B5B] text-white text-sm font-semibold rounded-xl transition-colors font-sans"
                    >
                        Continue Shopping
                    </Link>
                </motion.div>
            </div>
        );
    }

    return (
        <div className="pt-20 sm:pt-24 pb-20 min-h-screen bg-[#F8F6F2]">
            <Seo
                title="Shopping Cart | Hooks & Knots"
                description="Review your selected handmade crochet gifts before checkout."
                canonicalPath="/cart"
                noIndex
            />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
                {/* Quiet Navigation & Step Bar */}
                <div className="flex items-center justify-between gap-4 mb-6">
                    <Link
                        to="/shop"
                        className="inline-flex items-center gap-2 text-sm text-[#5A5A5A] hover:text-[#E66B5B] font-sans transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        Continue Shopping
                    </Link>

                    <div className="hidden sm:flex items-center gap-2.5 text-xs font-sans text-[#8C827A]">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#232427]">
                            <span className="w-5 h-5 rounded bg-[#232427] text-white inline-flex items-center justify-center text-[11px] font-bold">
                                1
                            </span>
                            Bag
                        </span>
                        <span className="w-6 h-px bg-[#DCCFC0]" />
                        <span>2 Details</span>
                        <span className="w-6 h-px bg-[#DCCFC0]" />
                        <span>3 Payment</span>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                    {/* Left: Clean Cart Items Card (Webyansh + Westside style) */}
                    <div className="lg:col-span-8 bg-white rounded-2xl border border-[#EAE2D8] p-5 sm:p-6 min-w-0">
                        <div className="flex items-baseline justify-between pb-3.5 border-b border-[#F2ECE4]">
                            <h1 className="font-serif text-2xl sm:text-[1.75rem] font-bold text-[#232427]">
                                Shopping Cart
                            </h1>
                            <span className="text-xs sm:text-sm text-[#6B6560] font-sans">
                                {totalCount} {totalCount === 1 ? 'item' : 'items'}
                            </span>
                        </div>

                        <div className="divide-y divide-[#F2ECE4]">
                            {items.map((item, index) => {
                                const itemKey = item.cart_key || String(item.product_id);
                                const itemUrl = `/product/${item.slug || item.product_id}`;
                                const custom = item.customizations;
                                const wishlisted = hasItem(item.product_id);

                                return (
                                    <motion.div
                                        initial={{ opacity: 0, y: 8 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: index * 0.04 }}
                                        key={itemKey}
                                        className="py-4 last:pb-0 flex gap-4 sm:gap-5 items-start"
                                    >
                                        {/* Left Product Image */}
                                        <Link
                                            to={itemUrl}
                                            className="w-20 h-20 sm:w-22 sm:h-22 bg-[#F8F6F2] rounded-xl border border-[#EAE2D8]/60 overflow-hidden shrink-0 block"
                                        >
                                            <img
                                                src={resolveImageUrl(item.image)}
                                                alt={item.name}
                                                className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                                            />
                                        </Link>

                                        {/* Right Content Wrapper: Stacks cleanly on mobile, 2 columns on sm+ */}
                                        <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:justify-between gap-2.5 sm:gap-6">
                                            {/* Title, Variant Details, Wishlist & Delete Icons */}
                                            <div className="min-w-0 flex flex-col justify-between">
                                                <div>
                                                    <Link
                                                        to={itemUrl}
                                                        className="font-serif text-base sm:text-lg font-semibold text-[#232427] hover:text-[#E66B5B] transition-colors line-clamp-2"
                                                    >
                                                        {item.name}
                                                    </Link>

                                                    <div className="mt-0.5 space-y-0.5 text-xs sm:text-sm text-[#6B6560] font-sans">
                                                        <div>Price: ₹{item.price.toLocaleString('en-IN')}</div>
                                                        {custom?.yarn_color && <div>Yarn: {custom.yarn_color}</div>}
                                                        {custom?.pattern && <div>Pattern: {custom.pattern}</div>}
                                                        {custom?.wrapping_style && <div>Wrap: {custom.wrapping_style}</div>}
                                                        {custom?.gift_note && (
                                                            <div className="italic line-clamp-1">Note: &ldquo;{custom.gift_note}&rdquo;</div>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-3.5 pt-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleItem(item.product_id)}
                                                        aria-label={wishlisted ? `Remove ${item.name} from wishlist` : `Save ${item.name} to wishlist`}
                                                        title={wishlisted ? 'Saved in Wishlist' : 'Save to Wishlist'}
                                                        className="text-[#5A5A5A] hover:text-[#E66B5B] transition-colors cursor-pointer"
                                                    >
                                                        <Heart
                                                            className={`w-4 h-4 ${
                                                                wishlisted ? 'fill-[#E66B5B] text-[#E66B5B]' : ''
                                                            }`}
                                                        />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => removeItem(itemKey)}
                                                        title="Remove item"
                                                        aria-label={`Remove ${item.name}`}
                                                        className="text-[#5A5A5A] hover:text-[#E66B5B] transition-colors cursor-pointer"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Right: Price Above, Minimal Circled Stepper Below */}
                                            <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-2.5 shrink-0 pt-1 sm:pt-0">
                                                <div className="font-sans font-bold text-base sm:text-lg text-[#232427]">
                                                    ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                                                </div>

                                                <div className="inline-flex items-center gap-2 font-sans">
                                                    <button
                                                        type="button"
                                                        onClick={() => updateQuantity(itemKey, item.quantity - 1)}
                                                        aria-label="Decrease quantity"
                                                        className={`w-7 h-7 rounded-full border flex items-center justify-center transition-colors ${
                                                            item.quantity <= 1
                                                                ? 'border-[#EAE2D8] text-[#B5ADA3] cursor-not-allowed'
                                                                : 'border-[#D4CCC2] text-[#232427] hover:border-[#232427] cursor-pointer'
                                                        }`}
                                                    >
                                                        <Minus className="w-3 h-3" />
                                                    </button>
                                                    <span className="w-5 text-center text-sm font-medium text-[#232427]">
                                                        {item.quantity}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => updateQuantity(itemKey, item.quantity + 1)}
                                                        aria-label="Increase quantity"
                                                        className="w-7 h-7 rounded-full border border-[#D4CCC2] text-[#232427] hover:border-[#E66B5B] hover:text-[#E66B5B] flex items-center justify-center transition-colors cursor-pointer"
                                                    >
                                                        <Plus className="w-3 h-3" />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Right: Minimal Order Summary Card */}
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="lg:col-span-4 bg-white rounded-2xl border border-[#EAE2D8] p-5 sm:p-6 lg:sticky lg:top-24"
                    >
                        <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#232427] mb-4">
                            Order Summary
                        </h3>

                        <div className="space-y-3 font-sans text-sm">
                            <div className="flex justify-between text-[#5A5A5A]">
                                <span>Subtotal</span>
                                <span className="text-[#232427] font-medium">₹{total.toLocaleString('en-IN')}</span>
                            </div>
                            <div className="flex justify-between text-[#5A5A5A]">
                                <span>Delivery</span>
                                <span className="text-[#496F59] font-medium">Free</span>
                            </div>
                            <div className="flex justify-between font-bold text-base sm:text-lg text-[#232427] pt-4 mt-4 border-t border-[#F2ECE4]">
                                <span>Total</span>
                                <span>₹{total.toLocaleString('en-IN')}</span>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => navigate('/checkout')}
                            className="w-full mt-6 py-3.5 bg-[#232427] hover:bg-[#E66B5B] text-white text-sm font-semibold rounded-xl transition-colors font-sans cursor-pointer"
                        >
                            Proceed to Checkout
                        </button>

                        <div className="mt-4 text-center font-sans">
                            <button
                                type="button"
                                onClick={() => navigate('/checkout')}
                                className="text-xs text-[#5A5A5A] hover:text-[#E66B5B] underline underline-offset-4 cursor-pointer transition-colors"
                            >
                                Use a promo code at checkout
                            </button>
                            {!isLoading && !isAuthenticated && (
                                <p className="text-[11px] text-[#8C827A] mt-2">
                                    You&apos;ll sign in on the next step — items stay saved.
                                </p>
                            )}
                        </div>
                    </motion.div>
                </div>
            </div>
        </div>
    );
}
