import { ApiProperty } from '@nestjs/swagger';

export enum OtpPurpose {
  PHONE_VERIFICATION = 'phone_verification',
  PASSWORD_RESET = 'password_reset',
  TWO_FACTOR = 'two_factor',
  SIGNUP_VERIFICATION = 'signup_verification',
}

export class Otp {
  @ApiProperty({
    type: String,
    example: '677b43de24c0995c8ffb1278',
  })
  id: string;

  @ApiProperty({
    type: String,
    example: '677b43de24c0995c8ffb1278',
    description: 'User ID associated with this OTP',
    required: false,
  })
  userId?: string;

  @ApiProperty({
    type: String,
    description: 'Hashed OTP code',
  })
  hashedCode: string;

  @ApiProperty({
    enum: OtpPurpose,
    example: OtpPurpose.PHONE_VERIFICATION,
    description: 'Purpose of the OTP',
  })
  purpose: OtpPurpose;

  @ApiProperty({
    type: String,
    example: '+14155552222',
    description: 'Phone number associated with OTP',
    required: false,
  })
  phoneNumber?: string;

  @ApiProperty({
    type: Boolean,
    example: false,
    description: 'Whether the OTP has been used',
  })
  used: boolean;

  @ApiProperty({
    type: Date,
    description: 'When the OTP was created',
  })
  createdAt: Date;

  @ApiProperty({
    type: Date,
    description: 'When the OTP expires',
  })
  expiresAt: Date;
}
