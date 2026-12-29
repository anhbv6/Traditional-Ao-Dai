"use client";

import React from "react";
import { AnimatePresence, MotionConfig, motion, type Variants } from "motion/react";
import { ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import { localizedSetting } from "@repo/shared/storefront-settings";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageIntro } from "@/components/shared/PageIntro";
import { useCheckout } from "../hooks/useCheckout";
import { CheckoutProgress } from "./CheckoutProgress";
import { CheckoutShippingForm } from "./CheckoutShippingForm";
import { CheckoutPaymentForm } from "./CheckoutPaymentForm";
import { CheckoutReview } from "./CheckoutReview";
import { CheckoutOrderSummary } from "./CheckoutOrderSummary";

const EASE = [0.22, 1, 0.36, 1] as const;

const stepVariants: Variants = {
  enter: (direction: number) => ({ opacity: 0, x: direction * 14, y: 6 }),
  center: { opacity: 1, x: 0, y: 0, transition: { duration: 0.35, ease: EASE } },
  exit: (direction: number) => ({ opacity: 0, x: direction * -10, transition: { duration: 0.18, ease: EASE } }),
};

function CheckoutSkeleton() {
  return (
    <div
      className="grid animate-pulse gap-8 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_390px] xl:gap-12"
      aria-hidden="true"
    >
      <div className="space-y-5">
        <div className="h-10 bg-(--bg-secondary)" />
        <div className="h-[26rem] bg-(--bg-secondary)/70" />
      </div>
      <div className="hidden h-[28rem] bg-(--bg-secondary)/70 lg:block" />
    </div>
  );
}

/**
 * Trang Thanh toán chuẩn khung storefront (`Container` chuẩn + `PageIntro`):
 * - Cột trái: thanh tiến trình 3 bước tinh gọn + khung từng bước (Giao hàng → Thanh toán → Xác nhận).
 * - Cột phải (desktop): bill hóa đơn in ghim cố định với chân răng cưa nhọn.
 */
export function CheckoutExperience() {
  const tc = useTranslations("Common");
  const {
    t,
    locale,
    isLoaded,
    cartItems,
    totals,
    savedVoucherCode,
    clearSavedVoucher,
    hasCustomItems,
    shippingConfig,
    savedAddresses,
    quote,
    paymentOptions,
    isQuoting,
    step,
    direction,
    maxStepIndex,
    goToStep,
    shippingForm,
    shipping,
    submitShipping,
    paymentMethod,
    setPaymentMethod,
    depositPercent,
    setDepositPercent,
    prepayAmount,
    submitPayment,
    isPlacing,
    placeOrder,
  } = useCheckout();

  const hasItems = isLoaded && cartItems.length > 0;
  const pickup = shippingConfig?.pickup.locations.find((location) => location.id === shipping?.pickupLocationId);

  const summary = (
    <CheckoutOrderSummary
      cartItems={cartItems}
      totals={totals}
      locale={locale}
      shipping={shipping}
      delivery={quote?.delivery}
      paymentMethod={maxStepIndex >= 2 ? paymentMethod : null}
    />
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="font-[family-name:var(--font-admin)] text-(--text-main)">
        <PageIntro
          crumbs={[
            { key: "home", label: tc("home"), href: "/" },
            { key: "cart", label: tc("cart"), href: "/cart" },
            { key: "checkout", label: t("eyebrow") },
          ]}
          title={t("title")}
          className="mb-5 sm:mb-6"
        />

        {!isLoaded ? (
          <CheckoutSkeleton />
        ) : !hasItems ? (
          <EmptyState
            icon={ShoppingBag}
            title={t("empty.title")}
            description={t("empty.description")}
            action={t("empty.action")}
          />
        ) : (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start xl:grid-cols-[minmax(0,1fr)_390px] xl:gap-12">
            <div className="min-w-0">
              <CheckoutProgress step={step} maxStepIndex={maxStepIndex} onStepChange={goToStep} />

              <AnimatePresence mode="wait" initial={false} custom={direction}>
                {step === "shipping" ? (
                  <motion.div
                    key="shipping"
                    custom={direction}
                    variants={stepVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                  >
                    <CheckoutShippingForm
                      form={shippingForm}
                      onSubmit={submitShipping}
                      config={shippingConfig}
                      savedAddresses={savedAddresses}
                      isQuoting={isQuoting}
                      savedVoucherCode={savedVoucherCode}
                      onClearSavedVoucher={clearSavedVoucher}
                    />
                  </motion.div>
                ) : null}

                {step === "payment" && quote ? (
                  <motion.div
                    key="payment"
                    custom={direction}
                    variants={stepVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                  >
                    <CheckoutPaymentForm
                      locale={locale}
                      total={totals.total}
                      hasCustomItems={hasCustomItems}
                      paymentMethod={paymentMethod}
                      paymentOptions={paymentOptions}
                      onPaymentMethodChange={setPaymentMethod}
                      depositPercent={depositPercent}
                      configuredDepositPercent={quote.depositPercent}
                      onDepositPercentChange={setDepositPercent}
                      prepayAmount={prepayAmount}
                      onBack={() => goToStep("shipping")}
                      onSubmit={submitPayment}
                    />
                  </motion.div>
                ) : null}

                {step === "review" && shipping && paymentMethod ? (
                  <motion.div
                    key="review"
                    custom={direction}
                    variants={stepVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                  >
                    <CheckoutReview
                      shipping={shipping}
                      pickupAddress={pickup && localizedSetting(pickup.addressVi, pickup.addressEn, locale)}
                      paymentMethod={paymentMethod}
                      depositPercent={depositPercent}
                      prepayAmount={prepayAmount}
                      total={totals.total}
                      locale={locale}
                      hasCustomItems={hasCustomItems}
                      isPlacing={isPlacing}
                      onEdit={goToStep}
                      onBack={() => goToStep("payment")}
                      onPlaceOrder={placeOrder}
                    />
                  </motion.div>
                ) : null}
              </AnimatePresence>

              {/* Mobile / tablet: bill hóa đơn nằm dưới khung bước */}
              <div className="mt-8 font-[family-name:var(--font-lora)] lg:hidden">{summary}</div>
            </div>

            {/* Cột phải (desktop): bill hóa đơn in ghim gọn (giữ nguyên font Lora kiểu hóa đơn) */}
            <aside className="hidden font-[family-name:var(--font-lora)] lg:sticky lg:top-[calc(var(--site-header-h)+1.5rem)] lg:block lg:h-[calc(100svh-var(--site-header-h)-2.5rem)]">
              {summary}
            </aside>
          </div>
        )}
      </div>
    </MotionConfig>
  );
}
export default CheckoutExperience;
