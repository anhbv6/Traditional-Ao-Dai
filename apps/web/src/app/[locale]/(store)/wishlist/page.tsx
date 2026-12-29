import React from "react";
import { type CatalogProduct } from "@repo/shared/catalog";
import { Container } from "@/components/layout/Container";
import { fetchPublicCatalogPage } from "@/features/products";
import { WishlistExperience } from "@/features/wishlist";
import { ClientMessages, CLIENT_NAMESPACES } from "@/i18n/ClientMessages";

/**
 * Trang Danh sách yêu thích:
 * - Tải sẵn catalog công khai để đồng bộ giá, khuyến mãi, biến thể và tình trạng hàng
 *   cho các thiết kế khách đã lưu trong localStorage.
 * - Nếu API tạm gián đoạn, vẫn mở trang bằng dữ liệu lưu tạm trên máy để khách không bị trắng màn hình.
 */
export default async function WishlistPage() {
  let catalogProducts: CatalogProduct[] | null = null;

  try {
    const { data } = await fetchPublicCatalogPage({ limit: 100, includeFilters: false });
    catalogProducts = data.products;
  } catch (error) {
    console.error("Không thể đồng bộ catalog cho trang Yêu thích:", error instanceof Error ? error.message : error);
  }

  return (
    <ClientMessages namespaces={CLIENT_NAMESPACES.wishlist}>
      <Container as="section" spacing="none" className="pt-5 pb-(--page-y) sm:pt-7">
        <WishlistExperience catalogProducts={catalogProducts} />
      </Container>
    </ClientMessages>
  );
}
