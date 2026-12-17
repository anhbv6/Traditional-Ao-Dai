import { formatVnd } from "@repo/shared";
import { type CatalogProduct } from "@repo/shared/catalog";
import { type MockProduct } from "../data/mockProducts";

export type CatalogCard = MockProduct & {
  categorySlug: string;
  categoryEn: string;
  collectionSlugs: string[];
  materialEn: string;
  featured: boolean;
  createdAt: string;
  available: boolean;
  canTailor: boolean;
};

export function toCatalogCard(product: CatalogProduct): CatalogCard {
  const price = (value: number) => ({ vi: formatVnd(value, "vi"), en: formatVnd(value, "en") });
  return {
    id: product.slug,
    name: product.name,
    description: product.description,
    price: price(product.price),
    originalPrice: product.originalPrice === undefined ? undefined : price(product.originalPrice),
    imageSrc: product.images[0] || "/logo.png",
    hoverImageSrc: product.images[1] || "",
    imageAlt: product.name.vi,
    category: product.category.vi,
    categorySlug: product.category.slug,
    categoryEn: product.category.en,
    collectionSlugs: product.collectionSlugs,
    material: product.material.vi,
    materialEn: product.material.en,
    purchaseType: product.saleMode === "CUSTOM" ? "custom" : "ready",
    colors: product.colors.map(({ name, hex, images }) => ({ name, hex, imageSrc: images[0] })),
    sizes: product.sizes,
    numericPrice: product.price,
    popularity: product.soldCount,
    liked: product.ratingCount,
    featured: product.featured,
    createdAt: product.createdAt,
    available: product.available,
    canTailor: product.canTailor,
  };
}
