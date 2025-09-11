import { ApiProperty } from '@nestjs/swagger';

export class InitiateLoginResponseDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 'OTP sent to your phone number' })
  message: string;

  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  temporaryToken: string;

  @ApiProperty({ example: '2024-01-01T12:00:00Z' })
  expiresAt: Date;
}
