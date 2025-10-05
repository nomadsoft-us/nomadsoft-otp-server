import { ApiProperty } from '@nestjs/swagger';

export class IdentityVerificationResponseDto {
  @ApiProperty({
    type: Boolean,
    example: true,
    description: 'Whether identity verification was successful',
  })
  success: boolean;

  @ApiProperty({
    type: String,
    example: 'Identity verification successful',
    description: 'Human-readable message about verification result',
  })
  message: string;

  @ApiProperty({
    type: Number,
    example: 98.5,
    description: 'Face similarity score from Rekognition',
    required: false,
  })
  similarity?: number;

  @ApiProperty({
    type: String,
    example: 'NICHOLAS',
    description: 'Extracted first name from ID document',
    required: false,
  })
  extractedFirstName?: string;

  @ApiProperty({
    type: String,
    example: 'HALLEY',
    description: 'Extracted last name from ID document',
    required: false,
  })
  extractedLastName?: string;

  @ApiProperty({
    type: String,
    example: 'identity_verified',
    description: 'New verification step after successful verification',
    required: false,
  })
  newVerificationStep?: string;
}
