import React from 'react';
import { getLocale } from 'next-intl/server';
import { NewsClient, fetchPublicArticles } from '@/features/news';
import { Container } from '@/components/layout/Container';
import { ClientMessages, CLIENT_NAMESPACES } from '@/i18n/ClientMessages';

export default async function NewsPage() {
  const locale = (await getLocale()) === 'en' ? 'en' : 'vi';
  const articles = await fetchPublicArticles(locale);
  return (
    <ClientMessages namespaces={CLIENT_NAMESPACES.news}>
      <Container as="section" spacing="none" className="pt-5 pb-(--page-y) sm:pt-7">
        <NewsClient initialArticles={articles} />
      </Container>
    </ClientMessages>
  );
}
