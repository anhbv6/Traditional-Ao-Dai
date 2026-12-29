import React from "react";
import { Container } from "@/components/layout/Container";

export default function WishlistLoading() {
  return (
    <Container as="section" spacing="none" className="pt-5 pb-(--page-y) sm:pt-7">
      <div className="animate-pulse space-y-6" aria-hidden="true">
        <div className="space-y-2.5">
          <div className="h-3.5 w-40 bg-(--bg-secondary)" />
          <div className="h-8 w-64 bg-(--bg-secondary)" />
          <div className="h-4 w-96 max-w-full bg-(--bg-secondary)" />
        </div>

        <div className="flex items-center justify-between border-b border-(--border) pb-3">
          <div className="h-4 w-24 bg-(--bg-secondary)" />
          <div className="h-8 w-36 bg-(--bg-secondary)" />
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-10">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index}>
              <div className="aspect-[3/4] bg-(--bg-secondary)" />
              <div className="mt-3.5 h-4 w-3/4 bg-(--bg-secondary)" />
              <div className="mt-2 h-3.5 w-1/3 bg-(--bg-secondary)" />
            </div>
          ))}
        </div>
      </div>
    </Container>
  );
}
