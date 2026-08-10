import { ActorType } from '../../common/enums';

/**
 * `role` is the actor type ("admin" | "user") — this is what @ActorTypes()/ActorTypesGuard
 * checks. It is intentionally distinct from Admin.role (super_admin | admin), which is the
 * admin's own privilege level and is carried separately as `adminRole` below to avoid
 * confusing the two concepts.
 */
export interface JwtPayload {
  sub: string; // admin_id or user_id
  role: ActorType; // 'admin' | 'user'

  // --- present when role === 'admin' ---
  email?: string;
  admin_id?: string;
  admin_id_with_prefix?: string;
  adminRole?: string; // super_admin | admin (Admin.role, the privilege level)

  // --- present when role === 'user' ---
  user_id?: string;
  user_id_with_prefix?: string;
  gender?: string;
  mobile_number?: string;
}
