export enum ActorType {
  ADMIN = 'admin',
  USER = 'user',
}

export enum AdminRole {
  SUPER_ADMIN = 'super_admin',
  ADMIN = 'admin',
}

export enum Gender {
  MALE = 'male',
  FEMALE = 'female',
  OTHER = 'other',
}

export enum FeatureName {
  VOICE_CALL = 'voice_call',
  VIDEO_CALL = 'video_call',
  CHAT_MESSAGE = 'chat_message',
}

export enum UsageUnit {
  MINUTE = 'minute',
  MESSAGE = 'message',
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
  ACTIVE = 'active',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled',
  SUSPENDED = 'suspended',
}
