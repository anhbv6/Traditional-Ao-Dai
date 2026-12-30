import React from 'react';
import { AuthImageBanner, LoginForm } from '@/features/auth';
import { type Locale } from '@repo/shared';
import { resolveCustomerLoginRedirect } from '@/lib/storefront-session';

export default async function LoginPage({ params, searchParams }: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ redirect?: string | string[]; expired?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  return (
    <div className="grid min-h-dvh w-full lg:grid-cols-[45%_55%]">
      <AuthImageBanner imageSrc="/images/login1.jpg" imagePosition="center 35%"/>
      <LoginForm
        destination={resolveCustomerLoginRedirect(query.redirect, locale)}
        sessionExpired={query.expired === '1'}
        otpEnabled={process.env.NODE_ENV !== 'production'}
      />
    </div>
  );
}
