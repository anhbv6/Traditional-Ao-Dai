import { Container } from "@/components/layout/Container";

/** Khung tải (skeleton) cho trang Sửa đồ & Đổi trả */
export default function AlterationsReturnsLoading() {
  return (
    <div aria-busy="true">
      <Container as="section" spacing="none" className="animate-pulse pt-5 pb-(--page-y) sm:pt-7">
        <div className="mb-8 space-y-2.5 sm:mb-10">
          <div className="h-3.5 w-32 bg-(--bg-secondary)" />
          <div className="h-8 w-72 max-w-full bg-(--bg-secondary) sm:h-9" />
          <div className="h-4 w-xl max-w-full bg-(--bg-secondary)" />
        </div>

        <div className="grid gap-px bg-(--border) ring-1 ring-(--border) sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="space-y-4 bg-(--bg-card) p-6 sm:p-7">
              <div className="size-6 bg-(--bg-secondary)" />
              <div className="h-6 w-32 bg-(--bg-secondary)" />
              <div className="h-3 w-24 bg-(--bg-secondary)" />
              <div className="h-16 w-full bg-(--bg-secondary)" />
              <div className="h-4 w-44 bg-(--bg-secondary)" />
            </div>
          ))}
        </div>

        <div className="mt-8 h-36 w-full bg-(--bg-secondary)" />

        <div className="mt-16 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] xl:gap-12">
          <div className="h-64 w-full bg-(--bg-card) ring-1 ring-(--border)" />
          <div className="space-y-6">
            <div className="h-72 w-full bg-(--bg-card) ring-1 ring-(--border)" />
            <div className="h-36 w-full bg-(--bg-secondary)" />
          </div>
        </div>
      </Container>
    </div>
  );
}
