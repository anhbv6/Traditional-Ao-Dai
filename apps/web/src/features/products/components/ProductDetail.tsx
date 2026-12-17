import { formatVnd, type Locale } from "@repo/shared";
import { type CatalogProductDetail } from "@repo/shared/catalog";
import { ORDER_MEASUREMENT_KEYS } from "@repo/shared/orders";
import { getTranslations } from "next-intl/server";
import { ProductDetailClient } from "./ProductDetailClient";
import { toCatalogCard } from "../utils/catalogView";

export async function ProductDetail({ detail, locale }: { detail: CatalogProductDetail; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "Product.details" });
  const { product, variants, reviews, guide, sizeGuide, care, related, attributes, setItems } = detail;
  const card = toCatalogCard(product);
  const galleryImages = [...new Set([...product.images, ...product.colors.flatMap((color) => color.images)])];
  const columns = ORDER_MEASUREMENT_KEYS.filter((key) => sizeGuide?.columns.includes(key));
  const measurements = columns.length > 0 ? columns : (["bust", "waist", "hips"] as const);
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
    material: product.material[locale],
    sizes: product.sizes,
    colors: card.colors,
    variants,
    longDescription: product.description[locale],
    secondaryDescription: [care[locale], guide[locale]].filter(Boolean).join("\n\n"),
    rating: product.ratingAverage.toFixed(1),
    reviewCount: t("basedOn", { count: product.ratingCount }),
    stock: t(product.available ? "stock" : "outOfStock"),
    sku: product.code,
    related: t("related"),
  };

  return (
    <>
      <ProductDetailClient
        product={productView}
        locale={locale}
        galleryImages={galleryImages.length ? galleryImages : [card.imageSrc]}
        reviews={reviews}
        reviewCount={product.ratingCount}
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
        customMeasurementFields={
          product.canTailor
            ? measurements.map((field_key) => ({
                field_key,
                label: t(`measurementLabels.${field_key}`),
                placeholder: "",
                required: true,
              }))
            : []
        }
      />
      {attributes.length > 0 && (
        <dl className="mt-8 grid gap-4 border-y border-(--border) py-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {attributes.map((attribute) => (
            <div key={attribute.id}>
              <dt className="text-muted-foreground">{attribute.label[locale]}</dt>
              <dd className="mt-1 font-medium">{attribute.value[locale]}</dd>
            </div>
          ))}
        </dl>
      )}
      {setItems.length > 0 && (
        <section className="mt-8 text-sm">
          <h2 className="font-semibold">{t("setItems")}</h2>
          <ul className="mt-2 space-y-1">
            {setItems.map((item, index) => (
              <li key={index}>
                {item.quantity} × {item.label[locale]}
              </li>
            ))}
          </ul>
        </section>
      )}
      {sizeGuide?.rows.length && columns.length ? (
        <details className="mt-8 border-y border-(--border) py-4">
          <summary className="cursor-pointer font-semibold">{t("sizeGuide")}</summary>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className="p-2 text-left">{t("size")}</th>
                  {columns.map((key) => (
                    <th className="p-2 text-left" key={key}>
                      {t(`measurementLabels.${key}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sizeGuide.rows.map((row) => (
                  <tr className="border-t border-(--border)" key={row.size}>
                    <th className="p-2 text-left">{row.size}</th>
                    {columns.map((key) => {
                      const range = row.ranges[key];
                      return (
                        <td className="p-2" key={key}>
                          {[range?.min, range?.max].filter((value) => value != null).join("–") || "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
    </>
  );
}
