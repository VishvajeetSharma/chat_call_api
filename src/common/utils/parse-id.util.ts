import { BadRequestException } from '@nestjs/common';

/**
 * Every primary/foreign key in this schema is BIGINT, so every ":id" route param and every
 * id field in an incoming DTO arrives as a string and must be parsed to bigint before it's
 * safe to pass to Prisma. Centralized here so every controller/service validates the same way
 * and fails with the same 400 error instead of an unhandled BigInt() throw or a raw 500.
 */
export function parseId(value: string, fieldName = 'id'): bigint {
  if (!/^\d+$/.test(value)) {
    throw new BadRequestException(`${fieldName} must be a valid numeric id`);
  }
  try {
    return BigInt(value);
  } catch {
    throw new BadRequestException(`${fieldName} must be a valid numeric id`);
  }
}
