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
      <Container as="section">
        <Breadcrumbs lastLabel={detail.product.name[locale]} />
        <ProductDetail detail={detail} locale={locale} />
      </Container>
    </ClientMessages>
  );
}
