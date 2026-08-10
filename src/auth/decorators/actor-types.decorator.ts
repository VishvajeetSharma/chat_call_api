import { SetMetadata } from '@nestjs/common';
import { ActorType } from '../../common/enums';

export const ACTOR_TYPES_KEY = 'actorTypes';
/**
 * Restrict an endpoint to specific actor types (admin and/or user).
 * Usage: @ActorTypes(ActorType.ADMIN)
 */
export const ActorTypes = (...types: ActorType[]) => SetMetadata(ACTOR_TYPES_KEY, types);
