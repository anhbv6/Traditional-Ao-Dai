import { Container } from '@/components/layout/Container';
import { PageIntro } from '@/components/shared/PageIntro';
import { fetchPublicCatalog, ProductsCollection, ProductEventBanner, toCatalogCard, type ProductFilterParams } from '@/features/products';
import { getTranslations } from 'next-intl/server';
import { ClientMessages, CLIENT_NAMESPACES } from '@/i18n/ClientMessages';

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Lấy một giá trị chuỗi của tham số URL (bỏ qua dạng mảng `?a=1&a=2`) */
const pickParam = (value: string | string[] | undefined) => (typeof value === 'string' ? value.slice(0, 100) : undefined);

async function Products({ searchParams }: PageProps) {
  const params = await searchParams;
  const filterParams: ProductFilterParams = {
    category: pickParam(params.collection) || pickParam(params.category),
    type: pickParam(params.type),
    color: pickParam(params.color),
    material: pickParam(params.material),
    maxPrice: pickParam(params.maxPrice),
    sale: params.sale === '1',
  };
  const initialQuery = pickParam(params.q)?.trim() ?? '';
  const [t, catalog] = await Promise.all([getTranslations('ProductsPage'), fetchPublicCatalog()]);

  return (
    <ClientMessages namespaces={CLIENT_NAMESPACES.products}>
      {catalog.sale && <ProductEventBanner sale={catalog.sale} />}
      <Container as="section">
        <PageIntro eyebrow={t('banner.eyebrow')} title={t('banner.title')} subtitle={t('banner.subtitle')} />
        {/* key theo bộ lọc URL + từ khóa: đổi ?category= (CTA banner), ?q= (tìm kiếm header)… sẽ dựng lại bộ lọc */}
        <ProductsCollection
          key={`${Object.values(filterParams).join('|')}|${initialQuery}`}
          filterParams={filterParams}
          initialQuery={initialQuery}
          catalog={catalog.products.map(toCatalogCard)}
          collections={catalog.collections}
        />
      </Container>
    </ClientMessages>
  );
}

export default Products;
