import { formatVnd, type Locale } from "@repo/shared";
import { type CatalogProductDetail } from "@repo/shared/catalog";
import { ORDER_MEASUREMENT_KEYS } from "@repo/shared/orders";
import { isMeasurementKey, MEASUREMENT_UNITS } from "@repo/shared/sizing";
import { getTranslations } from "next-intl/server";
import { ProductDetailClient } from "./ProductDetailClient";
import { toCatalogCard } from "../utils/catalogView";

export async function ProductDetail({ detail, locale }: { detail: CatalogProductDetail; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "Product.details" });
  const { product, variants, reviews, guide, sizeGuide, care, related, attributes, setItems } = detail;
  const card = toCatalogCard(product);
  const galleryImages = [...new Set([...product.images, ...product.colors.flatMap((color) => color.images)])];
  const columns = ORDER_MEASUREMENT_KEYS.filter((key) => sizeGuide?.columns.includes(key));
  const productView = {
    id: product.slug,
    slug: product.slug,
    name: product.name[locale],
    description: "",
    price: formatVnd(product.price, locale),
    priceValue: product.price,
    originalPriceValue: product.originalPrice,
    originalPrice: product.originalPrice === undefined ? undefined : formatVnd(product.originalPrice, locale),
    imageSrc: card.imageSrc,
    hoverImageSrc: card.hoverImageSrc,
    imageAlt: product.name[locale],
    category: product.category[locale],
    purchaseType: card.purchaseType,
    saleMode: product.saleMode,
    setItems: setItems.map((item) => ({
      label: item.label[locale],
      quantity: item.quantity,
    })),
    material: product.material[locale],
    materialCode: product.material.code ?? null,
    sizes: product.sizes,
    colors: card.colors,
    attributes: attributes.map((attr) => ({
      id: attr.id,
      label: attr.label[locale],
      value: attr.value[locale],
    })),
    variants,
    longDescription: product.description[locale],
    secondaryDescription: [care[locale], guide[locale]].filter(Boolean).join("\n\n"),
    rating: product.ratingAverage.toFixed(1),
    reviewCount: t("basedOn", { count: product.ratingCount }),
    stock: product.available ? "" : t("outOfStock"),
    sku: product.code,
    related: t("related"),
  };

  const sizeGuideSlot =
    sizeGuide?.rows.length && columns.length ? (
      <div className="scrollbar-brand overflow-x-auto rounded-[3px] border border-(--border)/75 bg-(--bg-card)">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="border-b border-(--border)/60 bg-(--bg-secondary)/60">
              <th className="sticky left-0 z-10 whitespace-nowrap bg-(--bg-secondary) py-2.5 pl-3.5 pr-3 text-left text-[11px] font-semibold text-(--text-main)">
                {t("size")}
              </th>
              {columns.map((key) => {
                const unit = isMeasurementKey(key) ? MEASUREMENT_UNITS[key] : null;
                return (
                  <th
                    key={key}
                    className="whitespace-nowrap px-3 py-2.5 text-center text-[11px] font-medium leading-4 text-(--text-main)/85"
                  >
                    <span>{t(`measurementLabels.${key}`)}</span>
                    {unit ? (
                      <span className="mt-0.5 block text-[10px] font-normal text-(--text-light)">({unit})</span>
                    ) : null}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-(--border)/45">
            {sizeGuide.rows.map((row) => (
              <tr key={row.size} className="group/row transition-colors hover:bg-(--bg-secondary)/30">
                <th className="sticky left-0 z-10 whitespace-nowrap bg-(--bg-card) py-2.5 pl-3.5 pr-3 text-left text-xs font-semibold text-(--text-main) transition-colors group-hover/row:bg-(--bg-secondary)/30">
                  {row.size}
                </th>
                {columns.map((key) => {
                  const range = row.ranges[key];
                  const formatted = [range?.min, range?.max].filter((value) => value != null).join("–");
                  return (
                    <td
                      key={key}
                      className={`whitespace-nowrap px-3 py-2.5 text-center text-xs tabular-nums ${
                        formatted ? "text-(--text-main)/90" : "text-(--text-light)/45"
                      }`}
                    >
                      {formatted || "—"}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : null;

  return (
    <ProductDetailClient
      product={productView}
      card={card}
      locale={locale}
      galleryImages={galleryImages.length ? galleryImages : [card.imageSrc]}
      reviews={reviews}
      reviewCount={product.ratingCount}
      sizeGuideSlot={sizeGuideSlot}
      relatedProducts={related.map((item) => {
        const relatedCard = toCatalogCard(item);
        return {
          ...relatedCard,
          name: item.name[locale],
          description: item.description[locale],
          price: relatedCard.price[locale],
          priceValue: item.price,
          originalPrice: relatedCard.originalPrice?.[locale],
        };
      })}
    />
  );
}
