import { ApiProperty } from '@nestjs/swagger';
import { LoginResponseDto } from './login-response.dto';

export class InitiateLoginResponseDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 'OTP sent to your phone number' })
  message: string;

  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    required: false,
  })
  temporaryToken?: string;

  @ApiProperty({ example: '2024-01-01T12:00:00Z', required: false })
  expiresAt?: Date;

  @ApiProperty({ example: false, required: false })
  skipOtp?: boolean;

  @ApiProperty({ required: false })
  loginData?: LoginResponseDto;
}
