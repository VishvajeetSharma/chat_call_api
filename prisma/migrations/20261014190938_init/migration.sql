/*
  Warnings:

  - The values [suspended] on the enum `SubscriptionStatus` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `amount_paid` on the `subscriptions` table. All the data in the column will be lost.
  - You are about to drop the column `auto_renew` on the `subscriptions` table. All the data in the column will be lost.
  - You are about to drop the column `cancelled_at` on the `subscriptions` table. All the data in the column will be lost.
  - You are about to drop the column `expiry_date` on the `subscriptions` table. All the data in the column will be lost.
  - You are about to drop the column `payment_id` on the `subscriptions` table. All the data in the column will be lost.
  - You are about to drop the column `payment_method` on the `subscriptions` table. All the data in the column will be lost.
  - You are about to drop the column `remaining_tokens` on the `subscriptions` table. All the data in the column will be lost.
  - You are about to drop the column `start_date` on the `subscriptions` table. All the data in the column will be lost.
  - You are about to drop the column `total_tokens` on the `subscriptions` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('credit', 'debit', 'refund', 'adjustment');

-- CreateEnum
CREATE TYPE "ReferenceType" AS ENUM ('subscription', 'call', 'chat', 'admin_adjustment', 'refund');

-- AlterEnum
BEGIN;
CREATE TYPE "SubscriptionStatus_new" AS ENUM ('pending', 'active', 'expired', 'cancelled', 'failed');
ALTER TABLE "subscriptions" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "subscriptions" ALTER COLUMN "status" TYPE "SubscriptionStatus_new" USING ("status"::text::"SubscriptionStatus_new");
ALTER TYPE "SubscriptionStatus" RENAME TO "SubscriptionStatus_old";
ALTER TYPE "SubscriptionStatus_new" RENAME TO "SubscriptionStatus";
DROP TYPE "SubscriptionStatus_old";
ALTER TABLE "subscriptions" ALTER COLUMN "status" SET DEFAULT 'pending';
COMMIT;

-- AlterTable
ALTER TABLE "subscriptions" DROP COLUMN "amount_paid",
DROP COLUMN "auto_renew",
DROP COLUMN "cancelled_at",
DROP COLUMN "expiry_date",
DROP COLUMN "payment_id",
DROP COLUMN "payment_method",
DROP COLUMN "remaining_tokens",
DROP COLUMN "start_date",
DROP COLUMN "total_tokens",
ADD COLUMN     "discount_percentage" DECIMAL(5,2),
ADD COLUMN     "end_at" TIMESTAMP(3),
ADD COLUMN     "plan_price" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "plan_tokens" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "purchase_price" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "purchased_at" TIMESTAMP(3),
ADD COLUMN     "start_at" TIMESTAMP(3),
ADD COLUMN     "validity_days" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "status" SET DEFAULT 'pending';

-- CreateTable
CREATE TABLE "user_token_balances" (
    "id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "subscription_id" BIGINT NOT NULL,
    "total_tokens" INTEGER NOT NULL,
    "used_tokens" INTEGER NOT NULL DEFAULT 0,
    "remaining_tokens" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "user_token_balances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "token_transactions" (
    "id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "subscription_id" BIGINT NOT NULL,
    "token_balance_id" BIGINT NOT NULL,
    "type" "TransactionType" NOT NULL,
    "amount" INTEGER NOT NULL,
    "balance_before" INTEGER NOT NULL,
    "balance_after" INTEGER NOT NULL,
    "reference_type" "ReferenceType",
    "reference_id" VARCHAR(100),
    "description" VARCHAR(255),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "token_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "subscription_id" BIGINT,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'INR',
    "payment_gateway" VARCHAR(50) NOT NULL DEFAULT 'razorpay',
    "gateway_order_id" VARCHAR(100),
    "gateway_payment_id" VARCHAR(100),
    "gateway_signature" VARCHAR(255),
    "payment_method" "PaymentMethod",
    "status" "PaymentStatus" NOT NULL DEFAULT 'pending',
    "paid_at" TIMESTAMP(3),
    "failed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_token_balances_user_id_idx" ON "user_token_balances"("user_id");

-- CreateIndex
CREATE INDEX "user_token_balances_subscription_id_idx" ON "user_token_balances"("subscription_id");

-- CreateIndex
CREATE INDEX "token_transactions_user_id_idx" ON "token_transactions"("user_id");

-- CreateIndex
CREATE INDEX "token_transactions_subscription_id_idx" ON "token_transactions"("subscription_id");

-- CreateIndex
CREATE INDEX "token_transactions_token_balance_id_idx" ON "token_transactions"("token_balance_id");

-- CreateIndex
CREATE INDEX "token_transactions_reference_type_reference_id_idx" ON "token_transactions"("reference_type", "reference_id");

-- CreateIndex
CREATE UNIQUE INDEX "payments_gateway_order_id_key" ON "payments"("gateway_order_id");

-- CreateIndex
CREATE UNIQUE INDEX "payments_gateway_payment_id_key" ON "payments"("gateway_payment_id");

-- CreateIndex
CREATE INDEX "payments_user_id_idx" ON "payments"("user_id");

-- CreateIndex
CREATE INDEX "payments_subscription_id_idx" ON "payments"("subscription_id");

-- CreateIndex
CREATE INDEX "payments_status_idx" ON "payments"("status");

-- CreateIndex
CREATE INDEX "payments_gateway_order_id_idx" ON "payments"("gateway_order_id");

-- CreateIndex
CREATE INDEX "payments_gateway_payment_id_idx" ON "payments"("gateway_payment_id");

-- CreateIndex
CREATE INDEX "subscriptions_user_id_idx" ON "subscriptions"("user_id");

-- CreateIndex
CREATE INDEX "subscriptions_plan_id_idx" ON "subscriptions"("plan_id");

-- CreateIndex
CREATE INDEX "subscriptions_status_idx" ON "subscriptions"("status");

-- CreateIndex
CREATE INDEX "subscriptions_payment_status_idx" ON "subscriptions"("payment_status");

-- CreateIndex
CREATE INDEX "subscriptions_start_at_end_at_idx" ON "subscriptions"("start_at", "end_at");

-- AddForeignKey
ALTER TABLE "user_token_balances" ADD CONSTRAINT "user_token_balances_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "subscriptions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_token_balances" ADD CONSTRAINT "user_token_balances_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token_transactions" ADD CONSTRAINT "token_transactions_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "subscriptions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token_transactions" ADD CONSTRAINT "token_transactions_token_balance_id_fkey" FOREIGN KEY ("token_balance_id") REFERENCES "user_token_balances"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token_transactions" ADD CONSTRAINT "token_transactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "subscriptions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
