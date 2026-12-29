import {
  CATALOG_PURCHASE_TYPES,
  CATALOG_SORT_OPTIONS,
  type CatalogListQuery,
  type CatalogPurchaseType,
  type CatalogSortOption,
  type PublicProductFilters,
} from '@repo/shared/catalog';
import { Container } from '@/components/layout/Container';
import {
  CatalogUnavailableState,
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
  const [params, t] = await Promise.all([searchParams, getTranslations('ProductsPage')]);

  // Đọc phạm vi ban đầu trước để chỉ gọi /api/products/filters 1 lần thay vì gọi thừa 2 lần
  const rawCategory = pickParam(params.category);
  const rawCollection = splitList(pickParam(params.collection));
  const onSale =
    pickParam(params.sale) === '1' || pickParam(params.onSale) === 'true' || pickParam(params.onSale) === '1';

  let scopedFilters: PublicProductFilters;
  let catalogPage: Awaited<ReturnType<typeof fetchPublicCatalogPage>>;
  let initialQuery: CatalogListQuery;

  try {
    const initialFilterScope = {
      ...(rawCategory ? { category: [rawCategory] } : {}),
      ...(rawCollection.length > 0 ? { collection: rawCollection } : {}),
      ...(onSale ? { onSale: true } : {}),
    };
    const firstFilters = await fetchPublicProductFilters(
      Object.keys(initialFilterScope).length > 0 ? initialFilterScope : undefined
    );
    initialQuery = buildInitialQuery(params, firstFilters);

    // Chỉ gọi lại filters trong trường hợp hiếm gặp của link cũ `?category=<collection-slug>`
    const resolvedCategory = initialQuery.category?.[0];
    const isLegacyCollectionAlias = Boolean(rawCategory && !resolvedCategory && initialQuery.collection?.length);

    const [loadedCatalog, finalFilters] = await Promise.all([
      fetchPublicCatalogPage(initialQuery),
      isLegacyCollectionAlias
        ? fetchPublicProductFilters({
            collection: initialQuery.collection,
            ...(onSale ? { onSale: true } : {}),
          })
        : Promise.resolve(firstFilters),
    ]);

    catalogPage = loadedCatalog;
    scopedFilters = finalFilters;
  } catch (error) {
    console.error('Lỗi tải danh sách sản phẩm SSR:', error instanceof Error ? error.message : error);
    return (
      <ClientMessages namespaces={CLIENT_NAMESPACES.products}>
        <Container as="section" spacing="none" className="pt-5 pb-(--page-y) sm:pt-7">
          <div className="pt-0.5">
            <h1 className="font-[family-name:var(--font-playfair)] text-[1.625rem] font-semibold leading-[1.18] text-(--text-main) sm:text-[2rem]">
              {t('banner.title')}
            </h1>
            <p className="mt-1.5 max-w-2xl text-[13.5px] leading-6 text-(--text-light) sm:text-sm">
              {t('banner.subtitle')}
            </p>
          </div>
          <div className="mt-10">
            <CatalogUnavailableState />
          </div>
        </Container>
      </ClientMessages>
    );
  }

  const activeSale = scopedFilters.sale ?? catalogPage.data.sale;
  const serverNowIso = new Date().toISOString();

  return (
    <ClientMessages namespaces={CLIENT_NAMESPACES.products}>
      {activeSale && <ProductEventBanner sale={activeSale} />}
      <Container as="section" spacing="none" className="pt-5 pb-(--page-y) sm:pt-7">
        <ProductsCollection
          key={JSON.stringify(initialQuery)}
          initialProducts={catalogPage.data.products}
          initialCollections={catalogPage.data.collections}
          initialMeta={catalogPage.meta}
          initialFilters={scopedFilters}
          initialQuery={initialQuery}
          serverNowIso={serverNowIso}
        />
      </Container>
    </ClientMessages>
  );
}

export default Products;
