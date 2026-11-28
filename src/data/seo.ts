import type { ApiCategory, ApiProduct } from "@/types/api";
import { resolveImageUrl } from "@/lib/utils";

export const SITE_BRAND = "Hooks & Knots";

export const CORE_KEYWORDS = [
  "Handmade Crochet Gifts",
  "Handmade Crochet Products",
  "Crochet Flowers",
  "Crochet Flower Bouquet",
  "Handmade Crochet Bouquet",
  "Crochet Roses",
  "Crochet Sunflowers",
  "Crochet Keychains",
  "Crochet Plushies",
  "Crochet Accessories",
  "Crochet Gift Boxes",
  "Handmade Gifts Online",
  "Unique Handmade Gifts",
  "Crochet Gifts for Birthday",
  "Handmade Gifts for Loved Ones",
];

const CATEGORY_SEO_MAP: Record<
  string,
  { title: string; description: string; keywords: string }
> = {
  bouquets: {
    title: "Crochet Flower Bouquets & Handmade Crochet Bouquets | Hooks & Knots",
    description:
      "Shop everlasting crochet flower bouquets, crochet roses, and crochet sunflowers handcrafted by Hooks & Knots. Unique handmade crochet gifts for birthdays, anniversaries & loved ones.",
    keywords:
      "Crochet Flower Bouquet, Handmade Crochet Bouquet, Crochet Roses, Crochet Sunflowers, Handmade Crochet Gifts, Crochet Gifts for Birthday, Handmade Gifts for Loved Ones",
  },
  flowers: {
    title: "Handmade Crochet Flowers, Roses & Sunflowers | Hooks & Knots",
    description:
      "Explore handcrafted single-stem crochet flowers, crochet roses, tulips, and crochet sunflowers made with premium yarn. Forever blooms for thoughtful handmade gifting in India.",
    keywords:
      "Crochet Flowers, Crochet Roses, Crochet Sunflowers, Handmade Crochet Products, Handmade Crochet Gifts, Unique Handmade Gifts",
  },
  plushies: {
    title: "Handmade Crochet Plushies & Soft Yarn Toys | Hooks & Knots",
    description:
      "Shop adorable handmade crochet plushies and amigurumi companions crafted with ultra-soft yarn. Thoughtful crochet gifts for birthday surprises and handmade gifts for loved ones.",
    keywords:
      "Crochet Plushies, Handmade Crochet Gifts, Handmade Crochet Products, Crochet Gifts for Birthday, Handmade Gifts for Loved Ones, Unique Handmade Gifts",
  },
  keychains: {
    title: "Handmade Crochet Keychains & Bag Charms | Hooks & Knots",
    description:
      "Discover cute handmade crochet keychains including sunflowers, daisies, and evil-eye charms. Affordable, unique handmade crochet gifts and everyday accessories.",
    keywords:
      "Crochet Keychains, Crochet Accessories, Handmade Crochet Products, Handmade Crochet Gifts, Unique Handmade Gifts, Handmade Gifts Online",
  },
  accessories: {
    title: "Handmade Crochet Accessories & Bag Charms | Hooks & Knots",
    description:
      "Shop handmade crochet accessories, tote charms, and everyday yarn keepsakes crafted with care. Perfect unique handmade gifts online at Hooks & Knots.",
    keywords:
      "Crochet Accessories, Crochet Keychains, Handmade Crochet Products, Handmade Gifts Online, Unique Handmade Gifts, Handmade Crochet Gifts",
  },
  "gift-boxes": {
    title: "Handmade Crochet Gift Boxes & Curated Hampers | Hooks & Knots",
    description:
      "Order curated handmade crochet gift boxes featuring crochet flowers, plushies, and keepsakes with handwritten gift notes. Ideal crochet gifts for birthday & special celebrations.",
    keywords:
      "Crochet Gift Boxes, Handmade Crochet Gifts, Crochet Gifts for Birthday, Handmade Gifts for Loved Ones, Handmade Gifts Online, Unique Handmade Gifts",
  },
};

export function getOrigin(): string {
  const configured = (import.meta.env.VITE_SITE_URL as string | undefined)?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  if (typeof window !== "undefined" && window.location?.origin) return window.location.origin;
  return "";
}

export function getCategorySeo(category: ApiCategory, productsCount: number) {
  const preset = CATEGORY_SEO_MAP[category.slug];
  const origin = getOrigin();
  const categoryUrl = `${origin}/shop/${category.slug}`;
  const ogImage = category.image_url ? resolveImageUrl(category.image_url) : "/images/hero-crimson-bouquet.jpg";

  const title = preset?.title || `${category.name} — Handmade Crochet Products | ${SITE_BRAND}`;
  const description =
    preset?.description ||
    (category.description
      ? `${category.description} Shop ${category.name.toLowerCase()} and handmade crochet gifts online at ${SITE_BRAND}, shipped across India.`
      : `Explore handmade crochet ${category.name.toLowerCase()} crafted with premium yarn at ${SITE_BRAND}. Unique handmade gifts delivered across India.`);
  const keywords =
    preset?.keywords ||
    `${category.name}, Handmade Crochet ${category.name}, Handmade Crochet Gifts, Handmade Crochet Products, Handmade Gifts Online, Unique Handmade Gifts`;

  const jsonLd: Array<Record<string, unknown>> = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: category.name,
      description,
      url: categoryUrl,
      numberOfItems: productsCount,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${origin}/` },
        { "@type": "ListItem", position: 2, name: "Shop", item: `${origin}/shop` },
        { "@type": "ListItem", position: 3, name: category.name, item: categoryUrl },
      ],
    },
  ];

  return { title, description, keywords, ogImage, jsonLd };
}

export function getProductSeo(
  product: ApiProduct,
  reviewCount: number,
  avgRating: number
) {
  const origin = getOrigin();
  const productUrl = `${origin}/product/${product.slug || product.id}`;
  const rawImg =
    product.images?.find((i) => i.is_primary)?.file_path ||
    product.images?.[0]?.file_path ||
    "/images/hero-crimson-bouquet.jpg";
  const resolvedImg = resolveImageUrl(rawImg);
  const absImg = resolvedImg.startsWith("http") ? resolvedImg : `${origin}${resolvedImg}`;
  const price = Number(product.discount_price || product.price);
  const categoryLabel = product.category_name || "Crochet Gifts";

  const title = `${product.name} — Handmade ${categoryLabel} | ${SITE_BRAND}`;
  const baseDesc = product.description?.trim()
    ? product.description.trim()
    : `Handcrafted ${product.name} made with premium yarn at ${SITE_BRAND}.`;
  const description = `${baseDesc} Available for ₹${price.toLocaleString("en-IN")} with custom yarn colors and gift wrapping — handmade crochet gifts delivered across India.`;

  const keywords = [
    product.name,
    categoryLabel,
    "Handmade Crochet Gifts",
    "Handmade Crochet Products",
    "Unique Handmade Gifts",
    "Handmade Gifts Online",
  ].join(", ");

  const productSchema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: baseDesc,
    image: absImg ? [absImg] : undefined,
    sku: product.sku || undefined,
    category: categoryLabel,
    brand: {
      "@type": "Brand",
      name: SITE_BRAND,
    },
    offers: {
      "@type": "Offer",
      url: productUrl,
      priceCurrency: "INR",
      price: price.toFixed(2),
      availability:
        product.stock > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };

  if (reviewCount > 0 && avgRating > 0) {
    productSchema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(avgRating.toFixed(1)),
      reviewCount,
    };
  }

  const breadcrumbItems: Array<Record<string, unknown>> = [
    { "@type": "ListItem", position: 1, name: "Home", item: `${origin}/` },
    { "@type": "ListItem", position: 2, name: "Shop", item: `${origin}/shop` },
  ];
  if (product.category_name && product.category_slug) {
    breadcrumbItems.push({
      "@type": "ListItem",
      position: 3,
      name: product.category_name,
      item: `${origin}/shop/${product.category_slug}`,
    });
    breadcrumbItems.push({
      "@type": "ListItem",
      position: 4,
      name: product.name,
      item: productUrl,
    });
  } else {
    breadcrumbItems.push({
      "@type": "ListItem",
      position: 3,
      name: product.name,
      item: productUrl,
    });
  }

  const jsonLd = [
    productSchema,
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: breadcrumbItems,
    },
  ];

  return { title, description, keywords, ogImage: resolvedImg, jsonLd };
}
