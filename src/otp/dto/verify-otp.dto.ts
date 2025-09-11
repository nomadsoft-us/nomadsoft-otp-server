import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsEnum, IsOptional } from 'class-validator';
import { OtpPurpose } from '../domain/otp';

export class VerifyOtpDto {
  @ApiProperty({
    example: '677b43de24c0995c8ffb1278',
    description: 'User ID for OTP verification',
  })
  @IsString()
  @IsNotEmpty()
  userId: string;

  @ApiProperty({
    example: '123456',
    description: 'OTP code to verify',
  })
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiPropertyOptional({
    enum: OtpPurpose,
    default: OtpPurpose.PHONE_VERIFICATION,
    description: 'Purpose of the OTP',
  })
  @IsOptional()
  @IsEnum(OtpPurpose)
  purpose?: OtpPurpose;
}
