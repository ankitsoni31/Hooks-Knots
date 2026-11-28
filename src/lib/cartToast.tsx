import toast from "react-hot-toast";
import { CheckCircle2, ShoppingBag, X } from "lucide-react";
import { resolveImageUrl } from "@/lib/utils";

interface AddedToCartToastOptions {
  name: string;
  image?: string;
  price: number;
  quantity?: number;
  onViewCart: () => void;
}

/**
 * Show a rich e-commerce toast when an item is added to the cart, with a direct View Cart action.
 */
export function showAddedToCartToast({
  name,
  image,
  price,
  quantity = 1,
  onViewCart,
}: AddedToCartToastOptions) {
  toast.custom(
    (t) => (
      <div
        className={`max-w-sm w-full bg-white rounded-2xl shadow-xl border border-[#DCCFC0]/60 p-3.5 flex items-center gap-3 transition-all duration-300 ${
          t.visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
        }`}
        role="status"
        aria-live="polite"
      >
        <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#F8F6F2] shrink-0 border border-[#DCCFC0]/30">
          <img
            src={resolveImageUrl(image)}
            alt={name}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex-1 min-w-0 font-sans">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-green-700">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            Added to Cart{quantity > 1 ? ` (${quantity})` : ""}
          </div>
          <p className="text-sm font-medium text-[#1F2937] truncate mt-0.5">
            {name}
          </p>
          <p className="text-xs text-[#5A5A5A]">
            ₹{(price * quantity).toLocaleString("en-IN")}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              toast.dismiss(t.id);
              onViewCart();
            }}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#1F2937] text-white text-xs font-semibold hover:bg-[#C89B3C] transition-colors font-sans cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            View Cart
          </button>
          <button
            type="button"
            onClick={() => toast.dismiss(t.id)}
            aria-label="Close notification"
            className="p-1.5 text-[#5A5A5A] hover:text-[#1F2937] rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    ),
    { duration: 3500 }
  );
}
