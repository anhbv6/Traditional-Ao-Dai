import React, { type ReactNode } from 'react';
import { getLocale, getTranslations } from 'next-intl/server';
import { localizedSetting } from '@repo/shared/storefront-settings';
import { Container } from '@/components/layout/Container';
import { Footer } from '@/components/layout/footer/Footer';
import { Header } from '@/components/layout/header/Header';
import { Logo } from '@/components/layout/header/Logo';
import { ScrollToTopButton } from '@/components/layout/ScrollToTopButton';
import { ChatDock } from '@/features/chat';
import { ConditionalFooter } from '../../../components/layout/ConditionalFooter';
import { ClientMessages, CLIENT_NAMESPACES } from '@/i18n/ClientMessages';
import { getStorefrontSettings } from '@/lib/storefront-settings.server';

interface StoreLayoutProps {
  children: ReactNode;
}

export default async function StoreLayout({ children }: StoreLayoutProps) {
  const settings = await getStorefrontSettings();
  if (settings?.seo.maintenanceMode) {
    const [locale, t] = await Promise.all([getLocale(), getTranslations('Common.maintenance')]);
    const { maintenanceMessageVi, maintenanceMessageEn } = settings.seo;
    return (
      <Container as="main" className="grid min-h-svh place-content-center justify-items-center gap-5 text-center">
        <Logo textLogo />
        <h1 className="text-3xl font-semibold text-primary-ink">{t('title')}</h1>
        <p className="max-w-prose whitespace-pre-line text-muted-foreground">
          {localizedSetting(maintenanceMessageVi, maintenanceMessageEn, locale) || t('message')}
        </p>
      </Container>
    );
  }

  return (
    <ClientMessages namespaces={CLIENT_NAMESPACES.store}>
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1">{children}</main>
        <ConditionalFooter>
          <Footer />
        </ConditionalFooter>
        <ScrollToTopButton />
        {(settings?.social.floatingChatEnabled ?? true) && <ChatDock />}
      </div>
    </ClientMessages>
  );
}
