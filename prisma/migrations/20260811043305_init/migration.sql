/*
  Warnings:

  - The primary key for the `users` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `block_reason` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `is_active` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `is_blocked` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `is_deleted` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `is_mobile_verified` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `is_verified` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `last_login` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `last_seen` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `mobile_number` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `password` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `user_id` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `user_id_with_prefix` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `user_name` on the `users` table. All the data in the column will be lost.
  - You are about to alter the column `full_name` on the `users` table. The data in that column could be lost. The data in that column will be cast from `Text` to `VarChar(100)`.
  - You are about to drop the `admins` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `logged_in_admins` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `logged_in_users` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[id_with_prefix]` on the table `users` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[username]` on the table `users` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `id_with_prefix` to the `users` table without a default value. This is not possible if the table is not empty.
  - Added the required column `username` to the `users` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('pending_verification', 'verified', 'blocked', 'deleted');

-- CreateEnum
CREATE TYPE "AccountStatus" AS ENUM ('active', 'inactive', 'locked');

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

-- DropForeignKey
ALTER TABLE "logged_in_admins" DROP CONSTRAINT "logged_in_admins_admin_id_fkey";

-- DropForeignKey
ALTER TABLE "logged_in_users" DROP CONSTRAINT "logged_in_users_user_id_fkey";

-- DropIndex
DROP INDEX "users_mobile_number_key";

-- DropIndex
DROP INDEX "users_user_id_with_prefix_key";

-- DropIndex
DROP INDEX "users_user_name_key";

-- AlterTable
ALTER TABLE "users" DROP CONSTRAINT "users_pkey",
DROP COLUMN "block_reason",
DROP COLUMN "is_active",
DROP COLUMN "is_blocked",
DROP COLUMN "is_deleted",
DROP COLUMN "is_mobile_verified",
DROP COLUMN "is_verified",
DROP COLUMN "last_login",
DROP COLUMN "last_seen",
DROP COLUMN "mobile_number",
DROP COLUMN "password",
DROP COLUMN "user_id",
DROP COLUMN "user_id_with_prefix",
DROP COLUMN "user_name",
ADD COLUMN     "bio" VARCHAR(255),
ADD COLUMN     "id" BIGSERIAL NOT NULL,
ADD COLUMN     "id_with_prefix" VARCHAR(20) NOT NULL,
ADD COLUMN     "status" "UserStatus" NOT NULL DEFAULT 'pending_verification',
ADD COLUMN     "username" VARCHAR(50) NOT NULL,
ALTER COLUMN "full_name" SET DATA TYPE VARCHAR(100),
ADD CONSTRAINT "users_pkey" PRIMARY KEY ("id");

-- DropTable
DROP TABLE "admins";

-- DropTable
DROP TABLE "logged_in_admins";

-- DropTable
DROP TABLE "logged_in_users";

-- DropEnum
DROP TYPE "AdminRole";

-- CreateTable
CREATE TABLE "user_login" (
    "id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "mobile" VARCHAR(20) NOT NULL,
    "password" VARCHAR(255) NOT NULL,
    "is_mobile_verified" BOOLEAN NOT NULL DEFAULT false,
    "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
    "refresh_token" TEXT,
    "status" "AccountStatus" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "user_login_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_activity" (
    "id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "is_online" BOOLEAN NOT NULL DEFAULT false,
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_login_at" TIMESTAMP(3),
    "last_logout_at" TIMESTAMP(3),
    "last_active_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "user_activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "blacklist" (
    "id" BIGSERIAL NOT NULL,
    "blocked_by_user_id" BIGINT NOT NULL,
    "blocked_user_id" BIGINT NOT NULL,
    "reason" VARCHAR(255),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "blocked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unblocked_at" TIMESTAMP(3),
    "unblocked_by_admin" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "blacklist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin" (
    "id" BIGSERIAL NOT NULL,
    "full_name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "mobile" VARCHAR(20),
    "password" VARCHAR(255) NOT NULL,
    "profile_picture" TEXT,
    "is_email_verified" BOOLEAN NOT NULL DEFAULT false,
    "is_mobile_verified" BOOLEAN NOT NULL DEFAULT false,
    "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMP(3),
    "last_login_at" TIMESTAMP(3),
    "last_login_ip" VARCHAR(45),
    "last_login_device" TEXT,
    "refresh_token" TEXT,
    "status" "AccountStatus" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "admin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "master_token_config" (
    "id" BIGSERIAL NOT NULL,
    "feature_name" "FeatureName" NOT NULL,
    "usage_unit" "UsageUnit" NOT NULL,
    "token_per_unit" DECIMAL(10,2) NOT NULL,
    "status" "ConfigStatus" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "master_token_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "master_plans" (
    "id" BIGSERIAL NOT NULL,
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

    CONSTRAINT "master_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscriptions" (
    "id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "plan_id" BIGINT NOT NULL,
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
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_login_user_id_key" ON "user_login"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_login_mobile_key" ON "user_login"("mobile");

-- CreateIndex
CREATE UNIQUE INDEX "user_activity_user_id_key" ON "user_activity"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "blacklist_blocked_by_user_id_blocked_user_id_key" ON "blacklist"("blocked_by_user_id", "blocked_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "admin_email_key" ON "admin"("email");

-- CreateIndex
CREATE UNIQUE INDEX "admin_mobile_key" ON "admin"("mobile");

-- CreateIndex
CREATE UNIQUE INDEX "master_plans_plan_name_key" ON "master_plans"("plan_name");

-- CreateIndex
CREATE UNIQUE INDEX "users_id_with_prefix_key" ON "users"("id_with_prefix");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- AddForeignKey
ALTER TABLE "user_login" ADD CONSTRAINT "user_login_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_activity" ADD CONSTRAINT "user_activity_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blacklist" ADD CONSTRAINT "blacklist_blocked_by_user_id_fkey" FOREIGN KEY ("blocked_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blacklist" ADD CONSTRAINT "blacklist_blocked_user_id_fkey" FOREIGN KEY ("blocked_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "master_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
