export interface ItemCustomizations {
    yarn_color?: string;
    pattern?: string;
    wrapping_style?: string;
    gift_note?: string;
}

export interface ApiProductImage {
    id: number;
    product_id: number;
    file_path: string;
    alt_text: string | null;
    is_primary: boolean;
    display_order: number;
}

export interface ApiProduct {
    id: number;
    category_id: number;
    name: string;
    slug: string;
    description: string | null;
    price: string | number; // Decimal comes back as string from mysql in some drivers, so we handle both
    discount_price: string | number | null;
    stock: number;
    sku: string | null;
    status: string;
    featured: boolean | number; // tinyint comes back as 0/1 sometimes
    color_options?: string | null;
    pattern_options?: string | null;
    images?: ApiProductImage[];
    rating?: number;
    review_count?: number;
    // joined fields
    category_name?: string;
    category_slug?: string;
}

export interface ApiProductReview {
    id: number;
    product_id: number;
    reviewer_name: string;
    reviewer_location?: string | null;
    rating: number;
    title?: string | null;
    comment: string;
    photo_path?: string | null;
    is_verified_buyer: boolean | number;
    created_at: string;
    product_name?: string;
    product_slug?: string;
}

export interface ApiCategory {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    image_url?: string | null;
    status: string;
    product_count?: number; // joined
}

export interface ApiInstagramPost {
    id: number | string;
    image_url: string;
    caption?: string | null;
    post_url?: string | null;
    likes: number;
    display_order?: number;
}

export interface ApiPaginatedResponse<T> {
    items: T[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}
