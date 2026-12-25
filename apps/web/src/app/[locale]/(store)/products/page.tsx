import {
  CATALOG_PURCHASE_TYPES,
  CATALOG_SORT_OPTIONS,
  type CatalogListQuery,
  type CatalogPurchaseType,
  type CatalogSortOption,
  type PublicProductFilters,
} from '@repo/shared/catalog';
import { Container } from '@/components/layout/Container';
import { PageIntro } from '@/components/shared/PageIntro';
import {
  fetchPublicCatalogPage,
  fetchPublicProductFilters,
  ProductEventBanner,
  ProductsCollection,
  PRODUCTS_PAGE_SIZE_MAP,
} from '@/features/products';
import { getTranslations } from 'next-intl/server';
import { ClientMessages, CLIENT_NAMESPACES } from '@/i18n/ClientMessages';

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Lấy một giá trị chuỗi của tham số URL (bỏ qua dạng mảng `?a=1&a=2`) */
const pickParam = (value: string | string[] | undefined) =>
  typeof value === 'string' ? value.trim().slice(0, 120) : undefined;

const splitList = (value?: string) =>
  value
    ? [...new Set(value.split(',').map((s) => s.trim()).filter(Boolean))]
    : [];

/** Khớp tham số URL ban đầu với cây danh mục & bộ lọc thật từ BE (tương thích cả link cũ `?category=<collection>`) */
function buildInitialQuery(
  params: Record<string, string | string[] | undefined>,
  allFilters: PublicProductFilters
): CatalogListQuery {
  const q = pickParam(params.q);
  const rawCategory = pickParam(params.category);
  const rawCollection = pickParam(params.collection);
  const rawType = splitList(pickParam(params.type)).filter((v): v is CatalogPurchaseType =>
    (CATALOG_PURCHASE_TYPES as readonly string[]).includes(v)
  );
  const rawColor = splitList(pickParam(params.color));
  const rawMaterial = splitList(pickParam(params.material));
  const rawSize = splitList(pickParam(params.size));
  const rawAttribute = splitList(pickParam(params.attribute));
  const rawMaxPrice = Number(pickParam(params.maxPrice));
  const rawPage = Number(pickParam(params.page));
  const rawSort = pickParam(params.sort);
  const onSale = pickParam(params.sale) === '1' || pickParam(params.onSale) === 'true' || pickParam(params.onSale) === '1';

  const categorySlugs = new Set(
    allFilters.categories.flatMap((root) => [root.slug, ...root.children.map((child) => child.slug)])
  );
  const collectionSlugs = new Set(allFilters.collections.map((c) => c.slug));

  // Tương thích link cũ dùng `?category=<collection-slug>`
  const category: string[] = [];
  const collection = splitList(rawCollection).filter((slug) => collectionSlugs.has(slug));
  if (rawCategory) {
    if (categorySlugs.has(rawCategory)) {
      category.push(rawCategory);
    } else if (collectionSlugs.has(rawCategory) && !collection.includes(rawCategory)) {
      collection.push(rawCategory);
    }
  }

  // Ánh xạ mềm màu sắc (chấp nhận cả mã màu, họ màu lẫn tên VI/EN từ URL) về color.code chuẩn
  const resolvedColors = rawColor.map((needle) => {
    const lower = needle.toLowerCase();
    const matched = allFilters.colors.find(
      (c) =>
        c.code.toLowerCase() === lower ||
        c.family?.toLowerCase() === lower ||
        c.name.vi.toLowerCase() === lower ||
        c.name.en.toLowerCase() === lower
    );
    return matched ? matched.code : needle;
  });

  // Ánh xạ mềm chất liệu về material.code chuẩn
  const resolvedMaterials = rawMaterial.map((needle) => {
    const lower = needle.toLowerCase();
    const matched = allFilters.materials.find(
      (m) =>
        m.code.toLowerCase() === lower ||
        m.name.vi.toLowerCase() === lower ||
        m.name.en.toLowerCase() === lower
    );
    return matched ? matched.code : needle;
  });

  const query: CatalogListQuery = {
    page: Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1,
    limit: PRODUCTS_PAGE_SIZE_MAP[4],
    sort:
      rawSort && (CATALOG_SORT_OPTIONS as readonly string[]).includes(rawSort)
        ? (rawSort as CatalogSortOption)
        : 'newest',
    includeFilters: false,
  };

  if (q) query.q = q;
  if (category.length > 0) query.category = category;
  if (collection.length > 0) query.collection = collection;
  if (rawType.length > 0) query.purchaseType = rawType;
  if (resolvedColors.length > 0) query.color = resolvedColors;
  if (resolvedMaterials.length > 0) query.material = resolvedMaterials;
  if (rawSize.length > 0) query.size = rawSize;
  if (rawAttribute.length > 0) query.attribute = rawAttribute;
  if (onSale) query.onSale = true;
  if (Number.isFinite(rawMaxPrice) && rawMaxPrice > 0) query.maxPrice = Math.round(rawMaxPrice);

  return query;
}

async function Products({ searchParams }: PageProps) {
  const params = await searchParams;
  const [t, baseFilters] = await Promise.all([getTranslations('ProductsPage'), fetchPublicProductFilters()]);
  const initialQuery = buildInitialQuery(params, baseFilters);

  const hasScope = Boolean(initialQuery.category?.length || initialQuery.collection?.length || initialQuery.onSale);
  const [catalogPage, scopedFilters] = await Promise.all([
    fetchPublicCatalogPage(initialQuery),
    hasScope
      ? fetchPublicProductFilters({
          category: initialQuery.category,
          collection: initialQuery.collection,
          onSale: initialQuery.onSale,
        })
      : Promise.resolve(baseFilters),
  ]);

  const activeSale = scopedFilters.sale ?? catalogPage.data.sale;

  return (
    <ClientMessages namespaces={CLIENT_NAMESPACES.products}>
      {activeSale && <ProductEventBanner sale={activeSale} />}
      <Container as="section">
        <PageIntro eyebrow={t('banner.eyebrow')} title={t('banner.title')} subtitle={t('banner.subtitle')} />
        <ProductsCollection
          key={JSON.stringify(initialQuery)}
          initialProducts={catalogPage.data.products}
          initialMeta={catalogPage.meta}
          initialFilters={scopedFilters}
          initialQuery={initialQuery}
        />
      </Container>
    </ClientMessages>
  );
}

export default Products;
