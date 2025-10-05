import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UsersService } from '../../users/users.service';
import { VerificationStepEnum } from '../verification-steps.enum';

@Injectable()
export class VerificationStepGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private usersService: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredStep = this.reflector.get<VerificationStepEnum>(
      'verificationStep',
      context.getHandler(),
    );

    if (!requiredStep) {
      return true; // No verification step required
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new UnauthorizedException('User not authenticated');
    }

    // Get fresh user data from database
    const currentUser = await this.usersService.findById(user.id);

    if (!currentUser) {
      throw new UnauthorizedException('User not found');
    }

    const userStep =
      currentUser.verificationStep || VerificationStepEnum.EMAIL_VERIFIED;

    // Check if user has completed the required verification step
    const stepOrder = {
      [VerificationStepEnum.EMAIL_VERIFIED]: 1,
      [VerificationStepEnum.IDENTITY_VERIFIED]: 2,
      [VerificationStepEnum.FULLY_VERIFIED]: 3,
    };

    const userStepLevel = stepOrder[userStep];
    const requiredStepLevel = stepOrder[requiredStep];

    if (userStepLevel < requiredStepLevel) {
      throw new ForbiddenException({
        message: 'Verification step not completed',
        currentStep: userStep,
        requiredStep: requiredStep,
        nextRoute: this.getNextRoute(userStep),
      });
    }

    return true;
  }

  private getNextRoute(currentStep: VerificationStepEnum): string {
    switch (currentStep) {
      case VerificationStepEnum.EMAIL_VERIFIED:
        return '/verify-identity';
      case VerificationStepEnum.IDENTITY_VERIFIED:
        return '/verify-phone';
      case VerificationStepEnum.FULLY_VERIFIED:
        return '/dashboard';
      default:
        return '/verify-identity';
    }
  }
}

// Decorator to set required verification step
export const RequireVerificationStep = (step: VerificationStepEnum) =>
  SetMetadata('verificationStep', step);
