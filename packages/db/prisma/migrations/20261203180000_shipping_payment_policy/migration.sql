CREATE TABLE "ShippingPaymentPolicy" (
    "id" INTEGER NOT NULL DEFAULT 1 PRIMARY KEY CHECK ("id" = 1),
    "version" INTEGER NOT NULL DEFAULT 1 CHECK ("version" > 0),
    "settings" JSONB NOT NULL,
    "updatedBy" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL
);
