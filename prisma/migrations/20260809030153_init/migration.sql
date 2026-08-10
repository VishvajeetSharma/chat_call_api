-- CreateEnum
CREATE TYPE "FeatureName" AS ENUM ('voice_call', 'video_call', 'chat_message');

-- CreateEnum
CREATE TYPE "UsageUnit" AS ENUM ('minute', 'message');

-- CreateEnum
CREATE TYPE "ConfigStatus" AS ENUM ('active', 'inactive');

-- CreateEnum
CREATE TYPE "PlanStatus" AS ENUM ('active', 'inactive', 'deleted');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('upi', 'card', 'wallet', 'net_banking');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('pending', 'paid', 'failed', 'refunded');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('active', 'expired', 'cancelled', 'suspended');

-- AlterTable
ALTER TABLE "admins" ADD COLUMN     "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "locked_until" TIMESTAMP(3),
ADD COLUMN     "profile_picture" TEXT,
ADD COLUMN     "refresh_token" TEXT;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "bio" VARCHAR(255),
ADD COLUMN     "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "locked_until" TIMESTAMP(3),
ADD COLUMN     "refresh_token" TEXT,
ADD COLUMN     "restored_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "master_usage_config" (
    "usage_config_id" UUID NOT NULL,
    "feature_name" "FeatureName" NOT NULL,
    "usage_unit" "UsageUnit" NOT NULL,
    "token_per_unit" DECIMAL(10,2) NOT NULL,
    "status" "ConfigStatus" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "master_usage_config_pkey" PRIMARY KEY ("usage_config_id")
);

-- CreateTable
CREATE TABLE "master_plans" (
    "master_plan_id" UUID NOT NULL,
    "plan_name" VARCHAR(100) NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "tokens" INTEGER NOT NULL,
    "validity_days" INTEGER NOT NULL,
    "description" TEXT,
    "discount_percentage" DECIMAL(5,2),
    "is_popular" BOOLEAN NOT NULL DEFAULT false,
    "is_recommended" BOOLEAN NOT NULL DEFAULT false,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "status" "PlanStatus" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "master_plans_pkey" PRIMARY KEY ("master_plan_id")
);

-- CreateTable
CREATE TABLE "subscriptions" (
    "subscription_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "plan_name" VARCHAR(100) NOT NULL,
    "amount_paid" DECIMAL(10,2) NOT NULL,
    "payment_id" VARCHAR(100),
    "payment_method" "PaymentMethod" NOT NULL,
    "payment_status" "PaymentStatus" NOT NULL DEFAULT 'pending',
    "total_tokens" INTEGER NOT NULL,
    "remaining_tokens" INTEGER NOT NULL,
    "start_date" TIMESTAMP(3) NOT NULL,
    "expiry_date" TIMESTAMP(3) NOT NULL,
    "auto_renew" BOOLEAN NOT NULL DEFAULT false,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'active',
    "cancelled_at" TIMESTAMP(3),
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("subscription_id")
);

-- CreateTable
CREATE TABLE "user_blocks" (
    "block_id" UUID NOT NULL,
    "blocked_by_user_id" UUID NOT NULL,
    "blocked_user_id" UUID NOT NULL,
    "reason" VARCHAR(255),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "blocked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unblocked_at" TIMESTAMP(3),
    "unblocked_by_admin" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "user_blocks_pkey" PRIMARY KEY ("block_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "master_plans_plan_name_key" ON "master_plans"("plan_name");

-- CreateIndex
CREATE UNIQUE INDEX "user_blocks_blocked_by_user_id_blocked_user_id_key" ON "user_blocks"("blocked_by_user_id", "blocked_user_id");

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "master_plans"("master_plan_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_blocks" ADD CONSTRAINT "user_blocks_blocked_by_user_id_fkey" FOREIGN KEY ("blocked_by_user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_blocks" ADD CONSTRAINT "user_blocks_blocked_user_id_fkey" FOREIGN KEY ("blocked_user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;
