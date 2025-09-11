import { ApiProperty } from '@nestjs/swagger';

export class SignupInitiateResponseDto {
  @ApiProperty({
    example: true,
    description: 'Whether the OTP was sent successfully',
  })
  success: boolean;

  @ApiProperty({
    example: 'OTP sent successfully',
    description: 'Response message',
  })
  message: string;

  @ApiProperty({
    example: '2025-01-15T14:30:00.000Z',
    description: 'When the OTP expires',
    type: Date,
  })
  expiresAt: Date;

  @ApiProperty({
    example: '+14155552222',
    description: 'Phone number the OTP was sent to (masked for security)',
  })
  phoneNumber: string;
}
