import { Container } from "@/components/layout/Container";

/** Khung tải (skeleton) cho trang Liên hệ */
export default function ContactLoading() {
  return (
    <div aria-busy="true">
      <Container as="section" spacing="none" className="animate-pulse pt-5 pb-(--section-y) sm:pt-7">
        <div className="space-y-2.5">
          <div className="h-3.5 w-28 bg-(--bg-secondary)" />
          <div className="h-8 w-80 max-w-full bg-(--bg-secondary) sm:h-9" />
          <div className="h-4 w-96 max-w-full bg-(--bg-secondary)" />
        </div>

        <div className="mt-7 grid gap-6 border-y border-(--border) py-6 sm:mt-10 sm:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="flex items-center gap-4">
              <div className="size-11 shrink-0 rounded-full bg-(--bg-secondary)" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-16 bg-(--bg-secondary)" />
                <div className="h-5 w-36 bg-(--bg-secondary)" />
                <div className="h-3.5 w-44 bg-(--bg-secondary)" />
              </div>
            </div>
          ))}
        </div>
      </Container>

      <section className="bg-(--bg-secondary)">
        <Container spacing="section" className="grid animate-pulse gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12 xl:gap-20">
          <div className="space-y-4">
            <div className="h-3.5 w-24 bg-(--bg-card)" />
            <div className="h-8 w-64 bg-(--bg-card)" />
            <div className="h-4 w-full bg-(--bg-card)" />
            <div className="h-20 w-full bg-(--bg-card)" />
          </div>
          <div className="h-96 w-full bg-(--bg-main)" />
        </Container>
      </section>
    </div>
  );
}
