import { useLocale, useTranslations } from "next-intl";
import { type CatalogSale } from "@repo/shared/catalog";
import { Container } from "@/components/layout/Container";

export function ProductEventBanner({ sale }: { sale: CatalogSale }) {
  const t = useTranslations("ProductsPage.events");
  const locale = useLocale() === "en" ? "en" : "vi";

  return (
    <section className="bg-(--bg-wine) text-white" aria-label={t("label")}>
      <Container spacing="section">
        {sale.badge[locale] && <p className="text-sm font-semibold">{sale.badge[locale]}</p>}
        <h2 className="mt-2 font-[family-name:var(--font-playfair)] text-3xl sm:text-5xl">{sale.name[locale]}</h2>
        {sale.description[locale] && <p className="mt-3 max-w-prose text-white/85">{sale.description[locale]}</p>}
        {sale.countdown && (
          <p className="mt-3 text-sm">
            {t("endsOn", {
              date: new Intl.DateTimeFormat(locale, {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Asia/Ho_Chi_Minh",
              }).format(new Date(sale.endsAt)),
            })}
          </p>
        )}
      </Container>
    </section>
  );
}
