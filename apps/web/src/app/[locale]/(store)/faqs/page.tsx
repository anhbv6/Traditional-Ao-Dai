import React from "react";
import { FaqsExperience } from "@/features/faqs";
import { Container } from "@/components/layout/Container";
import { ClientMessages, CLIENT_NAMESPACES } from "@/i18n/ClientMessages";

/** Trang cấp 1 (từ footer / trang Liên hệ) — không cần breadcrumb. Không đặt overflow-hidden để cột trái sticky được */
export default function FaqsPage() {
  return (
    <ClientMessages namespaces={CLIENT_NAMESPACES.faqs}>
      <Container as="section" spacing="none" className="pt-5 pb-(--section-y) sm:pt-7">
        <FaqsExperience />
      </Container>
    </ClientMessages>
  );
}
