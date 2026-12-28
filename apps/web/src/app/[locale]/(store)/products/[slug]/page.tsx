import { cache } from "react";
import { notFound } from "next/navigation";
import { fetchPublicProduct, ProductDetail } from "@/features/products";
import { Container } from "@/components/layout/Container";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { ClientMessages, CLIENT_NAMESPACES } from "@/i18n/ClientMessages";

interface DetailProductsProps {
  params: Promise<{ locale: "vi" | "en"; slug: string }>;
}

const getProduct = cache(fetchPublicProduct);

export async function generateMetadata({ params }: DetailProductsProps) {
  const { locale, slug } = await params;
  const detail = await getProduct(slug);
  if (!detail) notFound();
  const { product } = detail;
  return {
    title: product.name[locale],
    description: product.description[locale],
    ...(product.images[0] ? { openGraph: { images: [product.images[0]] } } : {}),
  };
}

export default async function DetailProductsPage({ params }: DetailProductsProps) {
  const { locale, slug } = await params;
  const detail = await getProduct(slug);
  if (!detail) notFound();

  return (
    <ClientMessages namespaces={CLIENT_NAMESPACES.productDetail}>
      <Container as="section" spacing="none" className="pb-(--page-y) pt-2 sm:pt-3">
        {/* Giữ đường dẫn bám ngay dưới header khi cuộn trang chi tiết */}
        <div className="sticky top-(--site-header-h) z-30 -mx-(--page-gutter) mb-4 bg-[var(--bg-main)]/95 px-(--page-gutter) py-2.5 backdrop-blur-sm lg:mx-0 lg:px-0">
          <Breadcrumbs lastLabel={detail.product.name[locale]} className="mb-0" />
        </div>
        <ProductDetail detail={detail} locale={locale} />
      </Container>
    </ClientMessages>
  );
}
