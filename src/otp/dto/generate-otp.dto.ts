import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  Matches,
  IsOptional,
  IsEnum,
} from 'class-validator';
import { OtpPurpose } from '../domain/otp';

export class GenerateOtpDto {
  @ApiProperty({
    example: '677b43de24c0995c8ffb1278',
    description: 'User ID for OTP generation',
  })
  @IsString()
  @IsNotEmpty()
  userId: string;

  @ApiProperty({
    example: '+14155552222',
    description: 'Phone number to send OTP to (E.164 format)',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\+1[0-9]{10}$/, {
    message: 'Phone number must be in +1XXXXXXXXXX format',
  })
  phoneNumber: string;

  @ApiPropertyOptional({
    enum: OtpPurpose,
    default: OtpPurpose.PHONE_VERIFICATION,
    description: 'Purpose of the OTP',
  })
  @IsOptional()
  @IsEnum(OtpPurpose)
  purpose?: OtpPurpose;
}
