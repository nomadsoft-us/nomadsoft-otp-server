import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, MinLength, Matches } from 'class-validator';
import { Transform } from 'class-transformer';
import { lowerCaseTransformer } from '../../utils/transformers/lower-case.transformer';

export class AuthSignupInitiateDto {
  @ApiProperty({ example: 'test1@example.com', type: String })
  @Transform(lowerCaseTransformer)
  @IsEmail()
  email: string;

  @ApiProperty()
  @MinLength(6)
  password: string;

  @ApiProperty({ example: 'John' })
  @IsNotEmpty()
  firstName: string;

  @ApiProperty({ example: 'Doe' })
  @IsNotEmpty()
  lastName: string;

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
