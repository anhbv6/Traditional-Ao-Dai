import React from "react";
import { Container } from "@/components/layout/Container";

export default function CartLoading() {
  return (
    <Container as="section" spacing="none" className="pt-5 pb-(--page-y) sm:pt-7">
      <div className="animate-pulse space-y-6" aria-hidden="true">
        <div className="space-y-2.5">
          <div className="h-3.5 w-36 bg-(--bg-secondary)" />
          <div className="h-8 w-56 bg-(--bg-secondary)" />
        </div>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_390px] xl:gap-12">
          <div className="border-t border-(--border)">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="flex gap-5 border-b border-(--border) py-6">
                <div className="aspect-[3/4] w-24 bg-(--bg-secondary) sm:w-28" />
                <div className="flex-1 space-y-2.5 pt-1">
                  <div className="h-4 w-2/3 bg-(--bg-secondary)" />
                  <div className="h-3.5 w-1/3 bg-(--bg-secondary)" />
                  <div className="h-3.5 w-1/4 bg-(--bg-secondary)" />
                </div>
              </div>
            ))}
          </div>

          <div className="hidden h-72 bg-(--bg-secondary)/70 lg:block" />
        </div>
      </div>
    </Container>
  );
}
