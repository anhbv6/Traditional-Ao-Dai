"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { type CatalogReview } from "@repo/shared/catalog";

export default function ProductReviews({
  locale,
  reviews,
  reviewCount,
  rating,
}: {
  locale: "vi" | "en";
  reviews: CatalogReview[];
  reviewCount: number;
  rating: string;
}) {
  const t = useTranslations("Product.details");
  const format = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" });
  if (!reviews.length) return <p className="py-4 text-muted-foreground">{t("noReviews")}</p>;

  return (
    <section aria-label={t("customerReviewsTitle")}>
      <p className="pb-3 font-medium">
        {rating}/5 · {t("basedOn", { count: reviewCount })}
      </p>
      <ul className="divide-y divide-(--border)">
        {reviews.map((review) => (
          <li key={review.id} className="space-y-2 py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>
                {review.author || t("guestReviewer")} · {review.rating}/5
              </strong>
              <time dateTime={review.date} className="text-muted-foreground">
                {format.format(new Date(review.date))}
              </time>
            </div>
            {review.verified && <p className="text-xs text-primary-ink">{t("verifiedPurchase")}</p>}
            {review.variant && <p className="text-xs text-muted-foreground">{review.variant}</p>}
            {review.title && <p className="font-medium">{review.title}</p>}
            {review.content && <p className="whitespace-pre-line">{review.content}</p>}
            {review.images.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {review.images.map((src, index) => (
                  <Image
                    key={`${src}-${index}`}
                    src={src}
                    alt=""
                    width={72}
                    height={72}
                    unoptimized
                    className="size-[72px] object-cover"
                  />
                ))}
              </div>
            )}
            {review.shopReply && (
              <blockquote className="border-l border-(--border) pl-3 text-muted-foreground">
                <strong>Thiên Canh</strong>
                <p className="whitespace-pre-line">{review.shopReply}</p>
              </blockquote>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
