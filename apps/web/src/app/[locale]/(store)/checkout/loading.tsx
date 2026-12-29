import React from "react";
import { Container } from "@/components/layout/Container";

export default function CheckoutLoading() {
  return (
    <Container as="section" spacing="none" className="pt-5 pb-(--page-y) sm:pt-7">
      <div className="animate-pulse space-y-6" aria-hidden="true">
        <div className="space-y-2.5">
          <div className="h-3.5 w-44 bg-(--bg-secondary)" />
          <div className="h-8 w-60 bg-(--bg-secondary)" />
        </div>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_390px] xl:gap-12">
          <div className="space-y-5">
            <div className="h-10 bg-(--bg-secondary)" />
            <div className="h-[26rem] bg-(--bg-secondary)/70" />
          </div>
          <div className="hidden h-[28rem] bg-(--bg-secondary)/70 lg:block" />
        </div>
      </div>
    </Container>
  );
}
