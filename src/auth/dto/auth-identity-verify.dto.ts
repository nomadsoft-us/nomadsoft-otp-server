import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class AuthIdentityVerifyDto {
  @ApiProperty({
    type: String,
    example: '507f1f77bcf86cd799439011',
    description: 'File ID of the uploaded ID document',
  })
  @IsString()
  @IsNotEmpty()
  idDocumentId: string;

  @ApiProperty({
    type: String,
    example: '507f1f77bcf86cd799439012',
    description: 'File ID of the uploaded selfie photo',
  })
  @IsString()
  @IsNotEmpty()
  selfieId: string;
}
