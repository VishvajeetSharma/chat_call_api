export enum DeletedBy {
  ADMIN = 'admin',
  SELF = 'self',
}

export enum LoginWith {
  OTP = 'otp',
  PASSWORD = 'password',
}

export enum LoginDevice {
  WEB = 'web',
  MOBILE = 'mobile',
}

export enum ActorType {
  ADMIN = 'admin',
  USER = 'user',
}

export enum Gender {
  MALE = 'male',
  FEMALE = 'female',
  OTHER = 'other',
}

export enum UserStatus {
  PENDING_VERIFICATION = 'pending_verification',
  VERIFIED = 'verified',
  BLOCKED = 'blocked',
  DELETED = 'deleted',
}

export enum AccountStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  LOCKED = 'locked',
}

export enum FeatureName {
  VOICE_CALL = 'voice_call',
  VIDEO_CALL = 'video_call',
  CHAT_MESSAGE = 'chat_message',
}

export enum UsageUnit {
  MINUTE = 'minute',
  MESSAGE = 'message',
  SECOND = 'second',
}

export enum ConfigStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

export enum PlanStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  DELETED = 'deleted',
}

export enum PaymentMethod {
  UPI = 'upi',
  CARD = 'card',
  WALLET = 'wallet',
  NET_BANKING = 'net_banking',
}

export enum PaymentStatus {
  PENDING = 'pending',
  PAID = 'paid',
  FAILED = 'failed',
  REFUNDED = 'refunded',
}

export enum SubscriptionStatus {
  PENDING = 'pending',
  ACTIVE = 'active',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled',
  FAILED = 'failed',
}

export enum TransactionType {
  CREDIT = 'credit',
  DEBIT = 'debit',
  REFUND = 'refund',
  ADJUSTMENT = 'adjustment',
}

export enum ReferenceType {
  SUBSCRIPTION = 'subscription',
  CALL = 'call',
  CHAT = 'chat',
  ADMIN_ADJUSTMENT = 'admin_adjustment',
  REFUND = 'refund',
}
