import { ApiProperty } from '@nestjs/swagger';
import { VerificationStepEnum } from '../verification-steps.enum';

export class VerificationStatusResponseDto {
  @ApiProperty({
    type: String,
    enum: Object.values(VerificationStepEnum),
    example: VerificationStepEnum.EMAIL_VERIFIED,
  })
  currentStep: VerificationStepEnum;

  @ApiProperty({
    type: String,
    example: 'identity_verification',
    description: 'The next route the user should be redirected to',
  })
  nextRoute: string;

  @ApiProperty({
    type: Boolean,
    example: false,
    description: 'Whether the user has completed all verification steps',
  })
  isFullyVerified: boolean;

  @ApiProperty({
    type: String,
    example: 'Please complete identity verification',
    description: 'Human-readable message about current verification status',
  })
  message: string;
}
