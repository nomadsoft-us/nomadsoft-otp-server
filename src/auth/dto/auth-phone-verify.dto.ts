import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, Matches } from 'class-validator';

export class AuthPhoneVerifyDto {
  @ApiProperty({
    example: '+14155552222',
    type: String,
    description: 'Phone number in E.164 format (+1XXXXXXXXXX)',
  })
  @Matches(/^\+1[0-9]{10}$/, {
    message: 'Phone number must be in +1XXXXXXXXXX format',
  })
  phoneNumber: string;

  @ApiProperty({
    example: '123456',
    description: '6-digit OTP code',
  })
  @IsString()
  @Length(6, 6, { message: 'OTP code must be exactly 6 digits' })
  @Matches(/^\d{6}$/, { message: 'OTP code must contain only digits' })
  code: string;
}
