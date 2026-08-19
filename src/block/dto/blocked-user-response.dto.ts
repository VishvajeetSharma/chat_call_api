import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose, Transform, Type } from 'class-transformer';

@Exclude()
class BlockedUserSummaryDto {
  @Expose()
  @Transform(({ value }) => value?.toString())
  @ApiProperty({ type: String })
  id!: string;

  @Expose() @ApiProperty() id_with_prefix!: string;
  @Expose() @ApiProperty() username!: string;
  @Expose() @ApiProperty() full_name!: string;
  @Expose() @ApiProperty({ required: false }) profile_picture?: string;
}

@Exclude()
export class BlockedUserResponseDto {
  @Expose()
  @Transform(({ value }) => value?.toString())
  @ApiProperty({ type: String })
  id!: string;

  @Expose() @ApiProperty({ required: false }) reason?: string;
  @Expose() @ApiProperty() blocked_at!: Date;
  @Expose()
  @ApiProperty({ type: BlockedUserSummaryDto })
  @Type(() => BlockedUserSummaryDto)
  blockedUser!: BlockedUserSummaryDto;
}
