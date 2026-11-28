import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShoppingBag, ArrowLeft, Trash2, Plus, Minus } from 'lucide-react';
import { useCart } from '../hooks/useCart';
import { useAuth } from '../hooks/useAuth';
import { resolveImageUrl } from '../lib/utils';
import Seo from '@/components/seo/Seo';

export default function Cart() {
    const { items, removeItem, updateQuantity } = useCart();
    const { isAuthenticated, isLoading } = useAuth();
    const navigate = useNavigate();
    const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

    if (items.length === 0) {
        return (
            <div className="pt-28 pb-20 min-h-screen bg-[#F8F6F2] flex flex-col items-center px-4 text-center">
                <Seo title="Shopping Cart | Hooks & Knots" description="Your Hooks & Knots shopping cart." canonicalPath="/cart" noIndex />
                <ShoppingBag className="w-16 h-16 text-[#DCCFC0] mb-4" />
                <h1 className="font-serif text-3xl text-[#1F2937] mb-4">Your Cart is Empty</h1>
                <p className="text-[#5A5A5A] mb-8 max-w-md font-sans">
                    Looks like you haven't added anything to your cart yet. Discover our beautiful handcrafted collections.
                </p>
                <Link
                    to="/shop"
                    className="px-8 py-3 bg-[#1F2937] text-white font-medium rounded-xl hover:bg-[#C89B3C] transition-colors font-sans"
                >
                    Continue Shopping
                </Link>
            </div>
        );
    }

    return (
        <div className="pt-24 pb-20 min-h-screen bg-[#F8F6F2]">
            <Seo title="Shopping Cart | Hooks & Knots" description="Review your selected handmade crochet gifts before checkout." canonicalPath="/cart" noIndex />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
                <Link
                    to="/shop"
                    className="inline-flex items-center gap-2 text-[#5A5A5A] hover:text-[#C89B3C] mb-6 sm:mb-8 font-sans transition-colors text-sm sm:text-base"
                >
                    <ArrowLeft className="w-4 h-4" /> Continue Shopping
                </Link>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-12">
                    {/* Cart Items List */}
                    <div className="lg:col-span-2 space-y-4 sm:space-y-6">
                        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#1F2937] mb-4 sm:mb-8">
                            Shopping Cart
                        </h1>

                        <div className="bg-white rounded-3xl border border-[#DCCFC0]/30 shadow-sm overflow-hidden">
                            {items.map((item, index) => {
                                const itemKey = item.cart_key || String(item.product_id);
                                const itemUrl = `/product/${item.slug || item.product_id}`;
                                const custom = item.customizations;
                                return (
                                <motion.div
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: index * 0.05 }}
                                    key={itemKey}
                                    className="p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 border-b border-[#F8F6F2] last:border-b-0"
                                >
                                    {/* Top / Left: Image + Title + Mobile Remove */}
                                    <div className="flex items-start sm:items-center gap-4 flex-1 min-w-0">
                                        <Link
                                            to={itemUrl}
                                            className="w-20 h-20 sm:w-24 sm:h-24 bg-[#F8F6F2] rounded-xl overflow-hidden shrink-0 block"
                                        >
                                            <img
                                                src={resolveImageUrl(item.image)}
                                                alt={item.name}
                                                className="w-full h-full object-cover"
                                            />
                                        </Link>

                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-start justify-between gap-2">
                                                <Link
                                                    to={itemUrl}
                                                    className="font-serif text-base sm:text-lg font-bold text-[#1F2937] hover:text-[#C89B3C] transition-colors line-clamp-2"
                                                >
                                                    {item.name}
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => removeItem(itemKey)}
                                                    className="sm:hidden p-1.5 text-[#5A5A5A] hover:text-red-500 hover:bg-red-50 rounded-full transition-colors shrink-0"
                                                    title="Remove item"
                                                    aria-label={`Remove ${item.name}`}
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                            <div className="text-xs sm:text-sm text-[#5A5A5A] mt-1 font-sans">
                                                Unit Price: ₹{item.price.toLocaleString('en-IN')}
                                            </div>
                                            {custom && (custom.yarn_color || custom.wrapping_style || custom.gift_note) && (
                                                <div className="mt-2 space-y-0.5 text-xs text-[#5A5A5A] bg-[#F8F6F2] px-2.5 py-1.5 rounded-lg border border-[#DCCFC0]/30 font-sans">
                                                    {custom.yarn_color && <div><span className="font-semibold text-[#1F2937]">Yarn:</span> {custom.yarn_color}</div>}
                                                    {custom.wrapping_style && <div><span className="font-semibold text-[#1F2937]">Wrap:</span> {custom.wrapping_style}</div>}
                                                    {custom.gift_note && <div className="italic line-clamp-2"><span className="font-semibold not-italic text-[#1F2937]">Note:</span> "{custom.gift_note}"</div>}
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Bottom / Right: Quantity Controls + Line Total + Desktop Remove */}
                                    <div className="flex items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#F8F6F2]">
                                        <div className="flex items-center border border-[#DCCFC0]/50 rounded-lg overflow-hidden bg-[#F8F6F2]">
                                            <button
                                                type="button"
                                                onClick={() => updateQuantity(itemKey, item.quantity - 1)}
                                                aria-label="Decrease quantity"
                                                className="p-2 hover:bg-white hover:text-[#C89B3C] transition-colors text-[#5A5A5A]"
                                            >
                                                <Minus className="w-4 h-4" />
                                            </button>
                                            <span className="w-8 text-center text-sm font-medium text-[#1F2937] font-sans">
                                                {item.quantity}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => updateQuantity(itemKey, item.quantity + 1)}
                                                aria-label="Increase quantity"
                                                className="p-2 hover:bg-white hover:text-[#C89B3C] transition-colors text-[#5A5A5A]"
                                            >
                                                <Plus className="w-4 h-4" />
                                            </button>
                                        </div>

                                        <div className="font-sans font-bold text-base sm:text-lg text-[#1F2937] sm:w-24 text-right">
                                            ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => removeItem(itemKey)}
                                            className="hidden sm:inline-flex p-2 text-[#5A5A5A] hover:text-red-500 hover:bg-red-50 rounded-full transition-colors"
                                            title="Remove item"
                                            aria-label={`Remove ${item.name}`}
                                        >
                                            <Trash2 className="w-5 h-5" />
                                        </button>
                                    </div>
                                </motion.div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Order Summary */}
                    <motion.div
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="bg-white p-6 sm:p-8 rounded-3xl border border-[#DCCFC0]/30 shadow-xl self-start lg:sticky lg:top-28"
                    >
                        <h3 className="font-serif text-2xl text-[#1F2937] mb-6">Order Summary</h3>

                        <div className="space-y-4 font-sans text-sm sm:text-base">
                            <div className="flex justify-between text-[#5A5A5A]">
                                <span>Subtotal</span>
                                <span>₹{total.toLocaleString('en-IN')}</span>
                            </div>
                            <div className="flex justify-between text-[#5A5A5A]">
                                <span>Shipping</span>
                                <span className="text-green-600 font-medium">Free</span>
                            </div>
                            <div className="flex justify-between font-bold text-xl text-[#1F2937] pt-5 border-t border-[#F8F6F2] mt-4">
                                <span>Total</span>
                                <span>₹{total.toLocaleString('en-IN')}</span>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => navigate('/checkout')}
                            className="w-full mt-6 sm:mt-8 py-4 bg-[#1F2937] text-white font-bold rounded-xl hover:bg-[#C89B3C] transition-colors flex justify-center items-center gap-2 font-sans"
                        >
                            Proceed to Checkout
                        </button>

                        <p className="text-center text-xs text-[#5A5A5A] mt-4 font-sans">
                            {!isLoading && !isAuthenticated
                                ? "You'll sign in on the next step — your cart items stay saved."
                                : "Taxes included. Discounts calculated at checkout."}
                        </p>
                    </motion.div>
                </div>
            </div>
        </div>
    );
}
