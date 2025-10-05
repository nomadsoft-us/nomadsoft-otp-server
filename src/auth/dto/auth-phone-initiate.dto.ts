import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';

export class AuthPhoneInitiateDto {
  @ApiProperty({
    example: '+14155552222',
    type: String,
    description: 'Phone number in E.164 format (+1XXXXXXXXXX)',
  })
  @Matches(/^\+1[0-9]{10}$/, {
    message: 'Phone number must be in +1XXXXXXXXXX format',
  })
  phoneNumber: string;
}
