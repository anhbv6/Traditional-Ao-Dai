import { Container } from "@/components/layout/Container";

const SKELETON_ROWS = Array.from({ length: 5 }, (_, index) => index);

/** Khung tải (skeleton) cho trang Câu hỏi thường gặp */
export default function FaqsLoading() {
  return (
    <Container as="section" spacing="none" aria-busy="true" className="pt-5 pb-(--section-y) sm:pt-7">
      <div className="animate-pulse space-y-2.5">
        <div className="h-3.5 w-36 bg-(--bg-secondary)" />
        <div className="space-y-2 pt-0.5">
          <div className="h-8 w-64 max-w-full bg-(--bg-secondary) sm:h-9" />
          <div className="h-4 w-96 max-w-full bg-(--bg-secondary)" />
        </div>
      </div>

      <div className="mt-7 grid animate-pulse gap-6 sm:mt-10 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12 xl:grid-cols-[17rem_minmax(0,1fr)] xl:gap-20">
        <aside className="space-y-6">
          <div className="h-10 w-full bg-(--bg-secondary)" />
          <div className="hidden space-y-3 lg:block">
            <div className="h-3 w-28 bg-(--bg-secondary)" />
            <div className="h-8 w-full bg-(--bg-secondary)" />
            <div className="h-8 w-5/6 bg-(--bg-secondary)" />
            <div className="h-8 w-4/5 bg-(--bg-secondary)" />
          </div>
        </aside>

        <div className="space-y-6">
          <div className="h-3.5 w-24 bg-(--bg-secondary)" />
          <div className="h-7 w-48 bg-(--bg-secondary)" />
          <div className="divide-y divide-(--border) border-t border-(--border)">
            {SKELETON_ROWS.map((row) => (
              <div key={row} className="flex items-center justify-between gap-4 py-6">
                <div className="h-5 w-3/4 bg-(--bg-secondary)" />
                <div className="size-5 bg-(--bg-secondary)" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </Container>
  );
}
