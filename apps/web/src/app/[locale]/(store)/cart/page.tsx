import React from "react";
import { type CatalogProduct } from "@repo/shared/catalog";
import { Container } from "@/components/layout/Container";
import { CartExperience } from "@/features/cart";
import { fetchPublicCatalogPage } from "@/features/products";
import { ClientMessages, CLIENT_NAMESPACES } from "@/i18n/ClientMessages";

/**
 * Trang Giỏ hàng:
 * - Nạp nhẹ catalog công khai để đối chiếu tên theo ngôn ngữ và cảnh báo sản phẩm hết hàng / ngừng bán trước khi sang Checkout.
 * - Nếu API tạm gián đoạn, vẫn mở giỏ hàng bằng dữ liệu lưu trên trình duyệt để không gián đoạn trải nghiệm.
 */
export default async function CartPage() {
  let catalogProducts: CatalogProduct[] | null = null;

  try {
    const { data } = await fetchPublicCatalogPage({ limit: 100, includeFilters: false });
    catalogProducts = data.products;
  } catch (error) {
    console.error("Không thể đồng bộ catalog cho trang Giỏ hàng:", error instanceof Error ? error.message : error);
  }

  return (
    <ClientMessages namespaces={CLIENT_NAMESPACES.cart}>
      <Container as="section" spacing="none" className="pt-5 pb-(--page-y) sm:pt-7">
        <CartExperience catalogProducts={catalogProducts} />
      </Container>
    </ClientMessages>
  );
}
