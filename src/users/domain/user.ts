import { Exclude, Expose } from 'class-transformer';
import { FileType } from '../../files/domain/file';
import { Role } from '../../roles/domain/role';
import { Status } from '../../statuses/domain/status';
import { VerificationStepEnum } from '../../auth/verification-steps.enum';
import { ApiProperty } from '@nestjs/swagger';
import databaseConfig from '../../database/config/database.config';
import { DatabaseConfig } from '../../database/config/database-config.type';

// <database-block>
const idType = (databaseConfig() as DatabaseConfig).isDocumentDatabase
  ? String
  : Number;
// </database-block>

export class User {
  @ApiProperty({
    type: idType,
  })
  id: number | string;

  @ApiProperty({
    type: String,
    example: 'john.doe@example.com',
  })
  @Expose({ groups: ['me', 'admin'] })
  email: string | null;

  @Exclude({ toPlainOnly: true })
  password?: string;

  @ApiProperty({
    type: String,
    example: 'email',
  })
  @Expose({ groups: ['me', 'admin'] })
  provider: string;

  @ApiProperty({
    type: String,
    example: '1234567890',
  })
  @Expose({ groups: ['me', 'admin'] })
  socialId?: string | null;

  @ApiProperty({
    type: String,
    example: 'John',
  })
  firstName: string | null;

  @ApiProperty({
    type: String,
    example: 'Doe',
  })
  lastName: string | null;

  @ApiProperty({
    type: String,
    example: '+14155552222',
    required: false,
  })
  @Expose({ groups: ['me', 'admin'] })
  phoneNumber?: string | null;

  @ApiProperty({
    type: Boolean,
    example: false,
    required: false,
  })
  @Expose({ groups: ['me', 'admin'] })
  phoneVerified?: boolean;

  @ApiProperty({
    type: () => FileType,
  })
  photo?: FileType | null;

  @ApiProperty({
    type: () => Role,
  })
  role?: Role | null;

  @ApiProperty({
    type: () => Status,
  })
  status?: Status;

  @ApiProperty({
    type: String,
    enum: Object.values(VerificationStepEnum),
    example: VerificationStepEnum.EMAIL_VERIFIED,
  })
  @Expose({ groups: ['me', 'admin'] })
  verificationStep: VerificationStepEnum;

  @ApiProperty({
    type: () => FileType,
    required: false,
  })
  @Expose({ groups: ['admin'] })
  idDocument?: FileType | null;

  @ApiProperty({
    type: Number,
    required: false,
    example: 98.5,
  })
  @Expose({ groups: ['admin'] })
  faceVerificationScore?: number | null;

  @ApiProperty({
    type: Number,
    example: 0,
  })
  @Expose({ groups: ['admin'] })
  identityVerificationAttempts: number;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty()
  deletedAt: Date;
}
