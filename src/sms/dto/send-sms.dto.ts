import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, Matches } from 'class-validator';

export class SendSmsDto {
  @ApiProperty({
    example: '+14155552222',
    description: 'Phone number to send SMS to (E.164 format)',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\+1[0-9]{10}$/, {
    message: 'Phone number must be in +1XXXXXXXXXX format',
  })
  phoneNumber: string;

  @ApiProperty({
    example: 'Your verification code is: 123456',
    description: 'Message content to send',
  })
  @IsString()
  @IsNotEmpty()
  message: string;
}
