import React from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { fetchPublicCatalog } from "@/features/products";
import { fetchPublicArticles, fetchFeaturedStoreReviews } from "@/features/news";
import {
  HeroBanner,
  HeroSlider,
  HomeStage,
  HomeStageNav,
  HomeTrustStrip,
  FeaturedCollections,
  BestSellers,
  CraftStory,
  BespokeService,
  PromoteFeedBack,
  ArticleNews,
} from "@/features/home";
import { ClientMessages, CLIENT_NAMESPACES } from "@/i18n/ClientMessages";

/**
 * Trình tự màn home theo mạch kể chuyện:
 * Cảm xúc (hero) → Niềm tin (cam kết) → Cảm hứng (BST) → Lựa chọn (bán chạy) →
 * Giá trị (hành trình thủ công) → Hành động (may đo) → Bằng chứng (đánh giá) → Nội dung (bản tin).
 * Nền xen kẽ kem / trắng / đỏ đô / be để mỗi khối có nhịp riêng, tránh cảm giác một dải dài đơn điệu.
 */
export default async function Home() {
  const locale = (await getLocale()) === "en" ? "en" : "vi";
  const [t, [catalogResult, reviewsResult, articlesResult]] = await Promise.all([
    getTranslations('HomePage'),
    Promise.allSettled([fetchPublicCatalog(), fetchFeaturedStoreReviews(), fetchPublicArticles(locale)]),
  ]);
  const catalog = catalogResult.status === 'fulfilled' ? catalogResult.value : null;
  const reviews = reviewsResult.status === 'fulfilled' ? reviewsResult.value : [];
  const articles = articlesResult.status === 'fulfilled' ? articlesResult.value : [];
  const products = catalog?.products ?? [];
  const featured = catalog?.collections.filter((item) => item.featured).slice(0, 4) ?? [];

  return (
    <ClientMessages namespaces={CLIENT_NAMESPACES.home}>
      <HomeStage id="hero">
        <HeroBanner
          eyebrow={t('hero.eyebrow')}
          title={t('hero.title')}
          subtitle={t('hero.subtitle')}
          primaryAction={t('hero.primaryAction')}
          secondaryAction={t('hero.secondaryAction')}
          media={<HeroSlider />}
          scrollLabel={t('hero.scroll')}
          metrics={[
            { value: t('hero.metrics.designs.value'), label: t('hero.metrics.designs.label') },
            { value: t('hero.metrics.fabric.value'), label: t('hero.metrics.fabric.label') },
            { value: t('hero.metrics.fitting.value'), label: t('hero.metrics.fitting.label') },
          ]}
        />
      </HomeStage>
      <HomeTrustStrip />
      {featured.length > 0 && <HomeStage id="collections"><FeaturedCollections collections={featured} /></HomeStage>}
      {products.length > 0 && <HomeStage id="bestSellers"><BestSellers catalog={products} /></HomeStage>}
      <HomeStage id="craft">
        <CraftStory />
      </HomeStage>
      <HomeStage id="bespoke">
        <BespokeService />
      </HomeStage>
      {reviews.length > 0 && <HomeStage id="reviews"><PromoteFeedBack reviews={reviews} /></HomeStage>}
      {articles.length > 0 && <HomeStage id="news"><ArticleNews articles={articles} /></HomeStage>}
      <HomeStageNav stages={[
        "hero", ...(featured.length ? ["collections"] as const : []), ...(products.length ? ["bestSellers"] as const : []),
        "craft", "bespoke", ...(reviews.length ? ["reviews"] as const : []), ...(articles.length ? ["news"] as const : []),
      ]} />
    </ClientMessages>
  );
}
