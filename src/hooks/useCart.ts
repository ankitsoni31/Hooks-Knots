import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ItemCustomizations } from '@/types/api';

export interface CartItem {
    cart_key?: string;
    product_id: number;
    slug?: string;
    name: string;
    price: number;
    image: string;
    quantity: number;
    customizations?: ItemCustomizations;
}

export function buildCartKey(productId: number, customizations?: ItemCustomizations): string {
    if (!customizations) return String(productId);
    const yarn = customizations.yarn_color?.trim() || '';
    const pattern = customizations.pattern?.trim() || '';
    const wrap = customizations.wrapping_style?.trim() || '';
    const note = customizations.gift_note?.trim() || '';
    if (!yarn && !pattern && !wrap && !note) return String(productId);
    return `${productId}::${yarn}::${pattern}::${wrap}::${note}`;
}

function getItemKey(item: CartItem): string {
    return item.cart_key || buildCartKey(item.product_id, item.customizations);
}

interface CartStore {
    items: CartItem[];
    addItem: (item: Omit<CartItem, 'quantity'> & { quantity?: number }) => void;
    removeItem: (idOrKey: number | string) => void;
    updateQuantity: (idOrKey: number | string, quantity: number) => void;
    clearCart: () => void;
}

export const useCart = create<CartStore>()(
    persist(
        (set, get) => ({
            items: [],
            addItem: (item) => {
                const key = item.cart_key || buildCartKey(item.product_id, item.customizations);
                const qtyToAdd = Math.max(1, item.quantity || 1);
                const currentItems = get().items;
                const existingItem = currentItems.find((i) => getItemKey(i) === key);

                if (existingItem) {
                    set({
                        items: currentItems.map((i) =>
                            getItemKey(i) === key ? { ...i, quantity: i.quantity + qtyToAdd } : i
                        ),
                    });
                } else {
                    set({
                        items: [
                            ...currentItems,
                            {
                                ...item,
                                cart_key: key,
                                quantity: qtyToAdd,
                            },
                        ],
                    });
                }
            },
            removeItem: (idOrKey) => {
                const target = String(idOrKey);
                set({
                    items: get().items.filter(
                        (i) => getItemKey(i) !== target && String(i.product_id) !== target
                    ),
                });
            },
            updateQuantity: (idOrKey, quantity) => {
                if (quantity < 1) return;
                const target = String(idOrKey);
                set({
                    items: get().items.map((i) =>
                        getItemKey(i) === target || String(i.product_id) === target
                            ? { ...i, quantity }
                            : i
                    ),
                });
            },
            clearCart: () => set({ items: [] }),
        }),
        { name: 'hk-cart' }
    )
);
