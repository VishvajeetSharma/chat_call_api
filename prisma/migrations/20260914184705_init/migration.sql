-- CreateEnum
CREATE TYPE "DeletedBy" AS ENUM ('admin', 'self');

-- CreateEnum
CREATE TYPE "LoginWith" AS ENUM ('otp', 'password');

-- CreateEnum
CREATE TYPE "LoginDevice" AS ENUM ('web', 'mobile');

-- AlterTable
ALTER TABLE "user_login" ADD COLUMN     "login_device_ip" VARCHAR(45),
ADD COLUMN     "login_with" "LoginWith",
ADD COLUMN     "login_with_device" "LoginDevice";

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "deleted_by" "DeletedBy";
