import { ApiProperty } from '@nestjs/swagger';

export class LoginResponseDto {
  @ApiProperty() access_token: string;
  @ApiProperty() refresh_token: string;
  @ApiProperty({ default: 'Bearer' }) token_type: string;
  @ApiProperty() expires_in: string;
  @ApiProperty({ enum: ['admin', 'user'] }) role: string;
  @ApiProperty() id: string;
  @ApiProperty() idWithPrefix: string;
}
