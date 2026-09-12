-- CreateTable
CREATE TABLE "otp_verification" (
    "id" TEXT NOT NULL,
    "mobile" VARCHAR(20) NOT NULL,
    "otp_hash" VARCHAR(255) NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "otp_verification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "otp_verification_mobile_key" ON "otp_verification"("mobile");

-- CreateIndex
CREATE INDEX "otp_verification_mobile_idx" ON "otp_verification"("mobile");

-- CreateIndex
CREATE INDEX "otp_verification_expires_at_idx" ON "otp_verification"("expires_at");
