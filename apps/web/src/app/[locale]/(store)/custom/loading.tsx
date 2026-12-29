import { Container } from "@/components/layout/Container";

/** Khung tải (skeleton) cho màn May đo theo yêu cầu */
export default function CustomLoading() {
  return (
    <Container as="section" width="full" aria-busy="true">
      <div className="animate-pulse lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8 xl:grid-cols-[minmax(0,1fr)_440px] xl:gap-12">
        <div className="space-y-6">
          <div className="space-y-2.5 pb-2">
            <div className="h-3.5 w-44 bg-(--bg-secondary)" />
            <div className="h-8 w-72 max-w-full bg-(--bg-secondary)" />
            <div className="h-4 w-96 max-w-full bg-(--bg-secondary)" />
          </div>
          {[0, 1, 2].map((panel) => (
            <div key={panel} className="space-y-4 border border-(--border) bg-(--bg-card) p-6">
              <div className="h-5 w-48 bg-(--bg-secondary)" />
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="h-20 bg-(--bg-secondary)" />
                <div className="h-20 bg-(--bg-secondary)" />
              </div>
            </div>
          ))}
        </div>

        <div className="hidden lg:block">
          <div className="h-[620px] border border-(--border) bg-(--bg-card) p-6">
            <div className="h-6 w-40 bg-(--bg-secondary)" />
            <div className="mt-6 h-72 bg-(--bg-secondary)" />
            <div className="mt-6 space-y-3">
              <div className="h-4 w-full bg-(--bg-secondary)" />
              <div className="h-4 w-3/4 bg-(--bg-secondary)" />
              <div className="h-12 w-full bg-(--bg-secondary)" />
            </div>
          </div>
        </div>
      </div>
    </Container>
  );
}
