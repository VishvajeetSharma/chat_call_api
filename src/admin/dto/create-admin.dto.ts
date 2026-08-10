import { ApiProperty } from "@nestjs/swagger";
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";
import { AdminRole } from "../../common/enums";

export class CreateAdminDto {
  @ApiProperty({ example: "John Doe", description: "Full name of the admin" })
  @IsString()
  @IsNotEmpty({ message: "full_name is required" })
  @MaxLength(150)
  full_name!: string;

  @ApiProperty({
    example: "+919876543210",
    description: "Unique mobile number",
  })
  @IsString()
  @IsNotEmpty({ message: "mobile_number is required" })
  @Matches(/^\+?[0-9]{7,15}$/, {
    message:
      "mobile_number must be a valid phone number (7-15 digits, optional leading +)",
  })
  mobile_number!: string;

  @ApiProperty({
    example: "admin@example.com",
    description: "Unique email address",
  })
  @IsEmail({}, { message: "email must be a valid email address" })
  @IsNotEmpty({ message: "email is required" })
  email!: string;

  @ApiProperty({
    example: "StrongP@ss123",
    description: "Password (min 8 characters)",
  })
  @IsString()
  @IsNotEmpty({ message: "password is required" })
  @MinLength(8, { message: "password must be at least 8 characters long" })
  @MaxLength(100)
  @Matches(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]+$/,
    {
      message:
        "password must contain at least 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special character",
    },
  )
  password!: string;

  @ApiProperty({
    enum: AdminRole,
    example: AdminRole.ADMIN,
    description: "Role of the admin",
  })
  @IsEnum(AdminRole, { message: "role must be one of: super_admin, admin" })
  @IsNotEmpty({ message: "role is required" })
  role!: AdminRole;
}
