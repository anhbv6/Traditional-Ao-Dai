import { Container } from "@/components/layout/Container";

const SKELETON_ITEMS = Array.from({ length: 10 }, (_, index) => index);

/** Khung tải (skeleton) của trang Thư mục vải — khớp bố cục đầu trang và lưới 5 cột vuông */
export default function FabricsLoading() {
  return (
    <Container as="section" spacing="none" aria-busy="true" className="pt-5 pb-(--page-y) sm:pt-7">
      {/* Đầu trang */}
      <div className="mb-6 animate-pulse space-y-2.5 sm:mb-8">
        <div className="h-3.5 w-36 bg-(--bg-secondary)" />
        <div className="space-y-2 pt-0.5">
          <div className="h-8 w-64 max-w-full bg-(--bg-secondary) sm:h-9" />
          <div className="h-4 w-96 max-w-full bg-(--bg-secondary)" />
        </div>
      </div>

      {/* Lưới 5 cột thẻ vải vuông 1:1 */}
      <ul className="grid animate-pulse grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {SKELETON_ITEMS.map((item) => (
          <li key={item}>
            <div className="aspect-square w-full bg-(--bg-secondary)" />
            <div className="space-y-2 pt-3">
              <div className="h-4 w-3/4 bg-(--bg-secondary)" />
              <div className="h-3 w-1/2 bg-(--bg-secondary)" />
              <div className="h-3 w-4/5 bg-(--bg-secondary)" />
              <div className="flex gap-1.5 pt-1">
                <span className="size-3 rounded-full bg-(--bg-secondary)" />
                <span className="size-3 rounded-full bg-(--bg-secondary)" />
                <span className="size-3 rounded-full bg-(--bg-secondary)" />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Container>
  );
}
