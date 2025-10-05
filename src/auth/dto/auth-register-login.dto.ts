import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, MinLength, IsOptional, Matches } from 'class-validator';
import { Transform } from 'class-transformer';
import { lowerCaseTransformer } from '../../utils/transformers/lower-case.transformer';

export class AuthRegisterLoginDto {
  @ApiProperty({ example: 'test1@example.com', type: String })
  @Transform(lowerCaseTransformer)
  @IsEmail()
  email: string;

  @ApiProperty()
  @MinLength(6)
  password: string;

  @ApiPropertyOptional({ example: 'John' })
  @IsOptional()
  firstName?: string;

  @ApiPropertyOptional({ example: 'Doe' })
  @IsOptional()
  lastName?: string;

  @ApiPropertyOptional({
    example: '+14155552222',
    type: String,
    description: 'Phone number in E.164 format (+1XXXXXXXXXX)',
  })
  @IsOptional()
  @Matches(/^\+1[0-9]{10}$/, {
    message: 'Phone number must be in +1XXXXXXXXXX format',
  })
  phoneNumber?: string;
}
