import { Container } from "@/components/layout/Container";

/** Khung tải (skeleton) trang Chi tiết sản phẩm — khớp breadcrumb + 3 cột hero (ảnh, thông tin, phiếu thông số) */
export default function ProductDetailLoading() {
  return (
    <Container as="section" spacing="none" aria-busy="true" className="pb-(--page-y) pt-2 sm:pt-3">
      <div className="mb-4 py-2.5">
        <div className="h-4 w-56 animate-pulse bg-(--bg-secondary)" />
      </div>

      <div className="product-detail-shell animate-pulse">
        <div className="product-detail-hero">
          {/* Cột ảnh */}
          <div className="space-y-3">
            <div className="aspect-[3/4] w-full bg-(--bg-secondary) lg:h-[520px] lg:aspect-auto" />
            <div className="grid grid-cols-5 gap-2">
              {Array.from({ length: 5 }, (_, idx) => (
                <div key={idx} className="aspect-square bg-(--bg-secondary)" />
              ))}
            </div>
          </div>

          {/* Cột thông tin */}
          <div className="flex flex-col gap-5">
            <div className="space-y-3">
              <div className="h-8 w-3/4 bg-(--bg-secondary)" />
              <div className="h-4 w-40 bg-(--bg-secondary)" />
              <div className="h-7 w-36 bg-(--bg-secondary)" />
            </div>
            <div className="space-y-2">
              <div className="h-4 w-full bg-(--bg-secondary)" />
              <div className="h-4 w-5/6 bg-(--bg-secondary)" />
            </div>
            <div className="h-36 w-full bg-(--bg-secondary)" />
            <div className="flex gap-3 pt-2">
              <div className="h-10 flex-1 bg-(--bg-secondary)" />
              <div className="h-10 flex-1 bg-(--bg-secondary)" />
            </div>
          </div>
        </div>

        {/* Cột phiếu thông số phải */}
        <div className="product-detail-note-desktop">
          <div className="h-80 w-full bg-(--bg-secondary)" />
        </div>
      </div>
    </Container>
  );
}
