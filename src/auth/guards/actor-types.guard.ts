import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ACTOR_TYPES_KEY } from '../decorators/actor-types.decorator';
import { ActorType } from '../../common/enums';

@Injectable()
export class ActorTypesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredTypes = this.reflector.getAllAndOverride<ActorType[]>(ACTOR_TYPES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // No restriction declared -> allow any authenticated actor
    if (!requiredTypes || requiredTypes.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();
    if (!user || !requiredTypes.includes(user.role)) {
      throw new ForbiddenException('You do not have permission to access this resource');
    }
    return true;
  }
}
