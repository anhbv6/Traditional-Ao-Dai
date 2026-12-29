import { Container } from "@/components/layout/Container";

const SKELETON_CARDS = Array.from({ length: 8 }, (_, index) => index);

/** Khung tải (skeleton) trang Danh sách sản phẩm — khớp đầu trang, cột lọc 264px và lưới 3:4 */
export default function ProductsLoading() {
  return (
    <Container as="section" spacing="none" aria-busy="true" className="pt-5 pb-(--page-y) sm:pt-7">
      {/* Đầu trang gọn theo ngữ cảnh */}
      <div className="animate-pulse space-y-2.5">
        <div className="h-3.5 w-36 bg-(--bg-secondary)" />
        <div className="space-y-2 pt-0.5">
          <div className="h-8 w-64 max-w-full bg-(--bg-secondary) sm:h-9" />
          <div className="h-4 w-96 max-w-full bg-(--bg-secondary)" />
        </div>
      </div>

      {/* Cột lọc trái + lưới sản phẩm phải */}
      <div className="mt-5 grid animate-pulse gap-10 sm:mt-6 lg:grid-cols-[264px_1fr] lg:items-start lg:gap-12 xl:gap-14">
        <aside className="hidden space-y-6 lg:block">
          <div className="h-9 w-full bg-(--bg-secondary)" />
          <div className="space-y-2.5 border-t border-(--border) pt-5">
            <div className="h-3 w-24 bg-(--bg-secondary)" />
            <div className="h-4 w-3/4 bg-(--bg-secondary)" />
            <div className="h-4 w-2/3 bg-(--bg-secondary)" />
            <div className="h-4 w-4/5 bg-(--bg-secondary)" />
          </div>
          <div className="space-y-2.5 border-t border-(--border) pt-5">
            <div className="h-3 w-20 bg-(--bg-secondary)" />
            <div className="flex flex-wrap gap-2">
              <span className="size-6 rounded-full bg-(--bg-secondary)" />
              <span className="size-6 rounded-full bg-(--bg-secondary)" />
              <span className="size-6 rounded-full bg-(--bg-secondary)" />
              <span className="size-6 rounded-full bg-(--bg-secondary)" />
            </div>
          </div>
        </aside>

        <div>
          <div className="mb-6 flex items-center justify-between border-b border-(--border) pb-4">
            <div className="h-4 w-36 bg-(--bg-secondary)" />
            <div className="h-4 w-44 bg-(--bg-secondary)" />
          </div>

          <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-3 xl:grid-cols-4">
            {SKELETON_CARDS.map((item) => (
              <li key={item}>
                <div className="aspect-[3/4] w-full bg-(--bg-secondary)" />
                <div className="space-y-2 pt-3.5">
                  <div className="h-4 w-4/5 bg-(--bg-secondary)" />
                  <div className="h-3 w-1/2 bg-(--bg-secondary)" />
                  <div className="h-4 w-1/3 bg-(--bg-secondary)" />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Container>
  );
}
