import { ActorType } from '../../common/enums';

/**
 * Deliberately minimal: `sub` (the actor's id, as a string — BigInt can't be embedded in a
 * JWT/JSON payload) and `role` (which actor table it refers to) are the only claims. Every
 * other field (status, mobile, gender, etc.) is re-read fresh from the DB on every request by
 * JwtStrategy.validate() rather than trusted from the token, so a status change (block, delete,
 * lockout) takes effect immediately without needing a token blacklist.
 */
export interface JwtPayload {
  sub: string; // admin.id or user.id, stringified
  role: ActorType; // 'admin' | 'user'
}
