-- Ids: 24 hex characters in the same format as a MongoDB ObjectId
-- (8 for the creation time in seconds, then 16 random), used as the default
-- for every table's "id" column.
CREATE FUNCTION generate_object_id() RETURNS varchar(24)
LANGUAGE sql VOLATILE AS $$
  SELECT lpad(to_hex(floor(extract(epoch FROM clock_timestamp()))::bigint), 8, '0')
      || substr(md5(random()::text || clock_timestamp()::text), 1, 16)
$$;

-- CreateEnum
CREATE TYPE "MemberType" AS ENUM ('USER', 'SHOP');

-- CreateEnum
CREATE TYPE "MemberStatus" AS ENUM ('ACTIVE', 'BLOCK', 'DELETE');

-- CreateEnum
CREATE TYPE "LaptopStatus" AS ENUM ('PAUSE', 'PROCESS', 'DELETE');

-- CreateEnum
CREATE TYPE "LaptopBrand" AS ENUM ('APPLE', 'DELL', 'HP', 'LENOVO', 'ASUS', 'ACER', 'MSI', 'SAMSUNG', 'MICROSOFT', 'HUAWEI', 'LG');

-- CreateEnum
CREATE TYPE "LaptopCategory" AS ENUM ('GAMING', 'BUSINESS', 'ULTRABOOK', 'WORKSTATION', 'BUDGET', 'CHROMEBOOK', 'OTHER');

-- CreateEnum
CREATE TYPE "LaptopCondition" AS ENUM ('NEW', 'REFURBISHED', 'USED');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PAUSE', 'PROCESS', 'FINISH', 'DELETE');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('BANK_TRANSFER', 'TOSS_DIRECT', 'STORE_PICKUP');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('AWAITING_DEPOSIT', 'PAY_AT_STORE', 'PAID', 'CANCELLED');

-- CreateEnum
CREATE TYPE "FulfillmentType" AS ENUM ('DELIVERY', 'PICKUP');

-- CreateEnum
CREATE TYPE "Currency" AS ENUM ('KRW', 'USD');

-- CreateEnum
CREATE TYPE "InquiryStatus" AS ENUM ('NEW', 'DONE');

-- CreateEnum
CREATE TYPE "InquiryTopic" AS ENUM ('ORDER', 'PRODUCT', 'PAYMENT', 'STORE', 'OTHER');

-- CreateEnum
CREATE TYPE "Lang" AS ENUM ('ko', 'en');

-- CreateEnum
CREATE TYPE "ViewGroup" AS ENUM ('LAPTOP');

-- CreateTable
CREATE TABLE "members" (
    "id" VARCHAR(24) NOT NULL DEFAULT generate_object_id(),
    "memberType" "MemberType" NOT NULL,
    "memberStatus" "MemberStatus" NOT NULL DEFAULT 'ACTIVE',
    "memberNick" TEXT NOT NULL,
    "memberPhone" TEXT NOT NULL,
    "memberPassword" TEXT NOT NULL,
    "memberImage" TEXT,
    "memberPoints" INTEGER NOT NULL DEFAULT 0,
    "memberAddress" TEXT NOT NULL DEFAULT '',
    "memberDesc" TEXT NOT NULL DEFAULT '',
    "address" JSONB NOT NULL DEFAULT '[]',
    "seedTag" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "laptops" (
    "id" VARCHAR(24) NOT NULL DEFAULT generate_object_id(),
    "laptopStatus" "LaptopStatus" NOT NULL DEFAULT 'PAUSE',
    "laptopBrand" "LaptopBrand" NOT NULL,
    "laptopCategory" "LaptopCategory" NOT NULL,
    "laptopName" TEXT NOT NULL,
    "laptopPrice" DOUBLE PRECISION NOT NULL,
    "laptopLeftCount" INTEGER NOT NULL,
    "laptopRam" INTEGER NOT NULL DEFAULT 8,
    "laptopStorage" INTEGER NOT NULL DEFAULT 256,
    "laptopCondition" "LaptopCondition" NOT NULL DEFAULT 'NEW',
    "laptopDesc" TEXT NOT NULL DEFAULT '',
    "laptopImages" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "laptopCpu" TEXT NOT NULL,
    "laptopGpu" TEXT,
    "laptopDisplaySize" DOUBLE PRECISION NOT NULL,
    "laptopViews" INTEGER NOT NULL DEFAULT 0,
    "seedTag" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "laptops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" VARCHAR(24) NOT NULL DEFAULT generate_object_id(),
    "orderCode" TEXT,
    "orderCurrency" "Currency" NOT NULL DEFAULT 'USD',
    "orderTotal" DOUBLE PRECISION NOT NULL,
    "orderDelivery" DOUBLE PRECISION NOT NULL,
    "orderStatus" "OrderStatus" NOT NULL DEFAULT 'PAUSE',
    "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'BANK_TRANSFER',
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'AWAITING_DEPOSIT',
    "fulfillmentType" "FulfillmentType" NOT NULL DEFAULT 'DELIVERY',
    "pickupBranch" TEXT NOT NULL DEFAULT '',
    "pickupSchedule" TEXT NOT NULL DEFAULT '',
    "customerName" TEXT NOT NULL DEFAULT '',
    "customerPhone" TEXT NOT NULL DEFAULT '',
    "shippingAddress" TEXT NOT NULL DEFAULT '',
    "depositorName" TEXT NOT NULL DEFAULT '',
    "cashReceiptPhone" TEXT NOT NULL DEFAULT '',
    "orderNote" TEXT NOT NULL DEFAULT '',
    "statusHistory" JSONB NOT NULL DEFAULT '[]',
    "memberId" VARCHAR(24) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" VARCHAR(24) NOT NULL DEFAULT generate_object_id(),
    "itemQuantity" INTEGER NOT NULL,
    "itemPrice" DOUBLE PRECISION NOT NULL,
    "orderId" VARCHAR(24) NOT NULL,
    "itemId" VARCHAR(24) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" VARCHAR(24) NOT NULL DEFAULT generate_object_id(),
    "itemId" VARCHAR(24) NOT NULL,
    "memberId" VARCHAR(24) NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" VARCHAR(1000) NOT NULL,
    "verifiedPurchase" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wishlists" (
    "id" VARCHAR(24) NOT NULL DEFAULT generate_object_id(),
    "memberId" VARCHAR(24) NOT NULL,
    "itemId" VARCHAR(24) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "wishlists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "views" (
    "id" VARCHAR(24) NOT NULL DEFAULT generate_object_id(),
    "viewGroup" "ViewGroup" NOT NULL,
    "memberId" VARCHAR(24) NOT NULL,
    "viewRefId" VARCHAR(24) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "views_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inquiries" (
    "id" VARCHAR(24) NOT NULL DEFAULT generate_object_id(),
    "name" VARCHAR(60) NOT NULL,
    "email" VARCHAR(120) NOT NULL DEFAULT '',
    "phone" VARCHAR(20) NOT NULL DEFAULT '',
    "topic" "InquiryTopic" NOT NULL DEFAULT 'OTHER',
    "orderCode" VARCHAR(20) NOT NULL DEFAULT '',
    "message" VARCHAR(2000) NOT NULL,
    "lang" "Lang" NOT NULL DEFAULT 'ko',
    "memberId" VARCHAR(24),
    "status" "InquiryStatus" NOT NULL DEFAULT 'NEW',
    "adminNote" VARCHAR(1000) NOT NULL DEFAULT '',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "inquiries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "sid" VARCHAR NOT NULL,
    "sess" JSONB NOT NULL,
    "expire" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "session_pkey" PRIMARY KEY ("sid")
);

-- CreateIndex
CREATE UNIQUE INDEX "members_memberNick_key" ON "members"("memberNick");

-- CreateIndex
CREATE UNIQUE INDEX "members_memberPhone_key" ON "members"("memberPhone");

-- CreateIndex
CREATE INDEX "members_memberType_memberStatus_idx" ON "members"("memberType", "memberStatus");

-- CreateIndex
CREATE INDEX "members_memberPoints_idx" ON "members"("memberPoints");

-- CreateIndex
CREATE INDEX "laptops_laptopStatus_createdAt_idx" ON "laptops"("laptopStatus", "createdAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "laptops_laptopName_laptopBrand_laptopRam_laptopStorage_key" ON "laptops"("laptopName", "laptopBrand", "laptopRam", "laptopStorage");

-- CreateIndex
CREATE UNIQUE INDEX "orders_orderCode_key" ON "orders"("orderCode");

-- CreateIndex
CREATE INDEX "orders_memberId_orderStatus_idx" ON "orders"("memberId", "orderStatus");

-- CreateIndex
CREATE INDEX "orders_orderStatus_paymentStatus_createdAt_idx" ON "orders"("orderStatus", "paymentStatus", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "orders_createdAt_idx" ON "orders"("createdAt" DESC);

-- CreateIndex
CREATE INDEX "order_items_orderId_idx" ON "order_items"("orderId");

-- CreateIndex
CREATE INDEX "order_items_itemId_idx" ON "order_items"("itemId");

-- CreateIndex
CREATE INDEX "reviews_memberId_idx" ON "reviews"("memberId");

-- CreateIndex
CREATE UNIQUE INDEX "reviews_itemId_memberId_key" ON "reviews"("itemId", "memberId");

-- CreateIndex
CREATE UNIQUE INDEX "wishlists_memberId_itemId_key" ON "wishlists"("memberId", "itemId");

-- CreateIndex
CREATE UNIQUE INDEX "views_memberId_viewGroup_viewRefId_key" ON "views"("memberId", "viewGroup", "viewRefId");

-- CreateIndex
CREATE INDEX "inquiries_status_createdAt_idx" ON "inquiries"("status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "IDX_session_expire" ON "session"("expire");

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "laptops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "laptops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wishlists" ADD CONSTRAINT "wishlists_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wishlists" ADD CONSTRAINT "wishlists_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "laptops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "views" ADD CONSTRAINT "views_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

