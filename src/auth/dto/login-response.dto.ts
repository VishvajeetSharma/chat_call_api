import { ApiProperty } from '@nestjs/swagger';

export class LoginResponseDto {
  @ApiProperty() access_token!: string;
  @ApiProperty() refresh_token!: string;
  @ApiProperty({ default: 'Bearer' }) token_type!: string;
  @ApiProperty() expires_in!: string;
  @ApiProperty({ enum: ['admin', 'user'] }) role!: string;
  @ApiProperty() id!: string;
  @ApiProperty({ required: false, description: 'Users only — admin has no id_with_prefix in the schema' })
  idWithPrefix?: string;
}
