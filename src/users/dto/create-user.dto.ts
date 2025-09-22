import {
  // decorators here
  Transform,
  Type,
} from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  // decorators here
  IsEmail,
  IsNotEmpty,
  IsOptional,
  MinLength,
  Matches,
  IsBoolean,
} from 'class-validator';
import { FileDto } from '../../files/dto/file.dto';
import { RoleDto } from '../../roles/dto/role.dto';
import { StatusDto } from '../../statuses/dto/status.dto';
import { VerificationStepEnum } from '../../auth/verification-steps.enum';
import { lowerCaseTransformer } from '../../utils/transformers/lower-case.transformer';

export class CreateUserDto {
  @ApiProperty({ example: 'test1@example.com', type: String })
  @Transform(lowerCaseTransformer)
  @IsNotEmpty()
  @IsEmail()
  email: string | null;

  @ApiProperty()
  @MinLength(6)
  password?: string;

  provider?: string;

  socialId?: string | null;

  @ApiPropertyOptional({ example: 'John', type: String })
  @IsOptional()
  firstName?: string | null;

  @ApiPropertyOptional({ example: 'Doe', type: String })
  @IsOptional()
  lastName?: string | null;

  @ApiPropertyOptional({
    example: '+14155552222',
    type: String,
    description: 'Phone number in E.164 format (+1XXXXXXXXXX)',
  })
  @IsOptional()
  @Matches(/^\+1[0-9]{10}$/, {
    message: 'Phone number must be in +1XXXXXXXXXX format',
  })
  phoneNumber?: string | null;

  @ApiPropertyOptional({
    example: false,
    type: Boolean,
    description: 'Whether the phone number has been verified',
  })
  @IsOptional()
  @IsBoolean()
  phoneVerified?: boolean;

  @ApiPropertyOptional({ type: () => FileDto })
  @IsOptional()
  photo?: FileDto | null;

  @ApiPropertyOptional({ type: RoleDto })
  @IsOptional()
  @Type(() => RoleDto)
  role?: RoleDto | null;

  @ApiPropertyOptional({ type: StatusDto })
  @IsOptional()
  @Type(() => StatusDto)
  status?: StatusDto;

  @ApiPropertyOptional({
    enum: Object.values(VerificationStepEnum),
    example: VerificationStepEnum.EMAIL_VERIFIED,
  })
  @IsOptional()
  verificationStep?: VerificationStepEnum;

  @ApiPropertyOptional({ type: () => FileDto })
  @IsOptional()
  idDocument?: FileDto | null;

  @ApiPropertyOptional({
    type: Number,
    example: 98.5,
  })
  @IsOptional()
  faceVerificationScore?: number | null;

  @ApiPropertyOptional({
    type: Number,
    example: 0,
  })
  @IsOptional()
  identityVerificationAttempts?: number;
}
