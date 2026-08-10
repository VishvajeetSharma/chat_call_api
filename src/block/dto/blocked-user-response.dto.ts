import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose, Type } from 'class-transformer';

@Exclude()
class BlockedUserSummaryDto {
  @Expose() @ApiProperty() user_id: string;
  @Expose() @ApiProperty() user_id_with_prefix: string;
  @Expose() @ApiProperty() user_name: string;
  @Expose() @ApiProperty() full_name: string;
  @Expose() @ApiProperty({ required: false }) profile_picture?: string;
}

@Exclude()
export class BlockedUserResponseDto {
  @Expose() @ApiProperty() block_id: string;
  @Expose() @ApiProperty({ required: false }) reason?: string;
  @Expose() @ApiProperty() blocked_at: Date;
  @Expose()
  @ApiProperty({ type: BlockedUserSummaryDto })
  @Type(() => BlockedUserSummaryDto)
  blockedUser: BlockedUserSummaryDto;
}
