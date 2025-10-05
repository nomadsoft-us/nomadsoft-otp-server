import {
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import ms from 'ms';
import crypto from 'crypto';
import { randomStringGenerator } from '@nestjs/common/utils/random-string-generator.util';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { AuthEmailLoginDto } from './dto/auth-email-login.dto';
import { AuthInitiateLoginDto } from './dto/auth-initiate-login.dto';
import { AuthVerifyLoginDto } from './dto/auth-verify-login.dto';
import { InitiateLoginResponseDto } from './dto/initiate-login-response.dto';
import { AuthUpdateDto } from './dto/auth-update.dto';
import { AuthProvidersEnum } from './auth-providers.enum';
import { SocialInterface } from '../social/interfaces/social.interface';
import { AuthRegisterLoginDto } from './dto/auth-register-login.dto';
import { AuthSignupInitiateDto } from './dto/auth-signup-initiate.dto';
import { AuthSignupVerifyDto } from './dto/auth-signup-verify.dto';
import { AuthSignupStep1Dto } from './dto/auth-signup-step1.dto';
import { AuthPhoneInitiateDto } from './dto/auth-phone-initiate.dto';
import { AuthPhoneVerifyDto } from './dto/auth-phone-verify.dto';
import { AuthIdentityVerifyDto } from './dto/auth-identity-verify.dto';
import { VerificationStatusResponseDto } from './dto/verification-status-response.dto';
import { IdentityVerificationResponseDto } from './dto/identity-verification-response.dto';
import { SignupInitiateResponseDto } from './dto/signup-initiate-response.dto';
import { VerificationStepEnum } from './verification-steps.enum';
import { NullableType } from '../utils/types/nullable.type';
import { LoginResponseDto } from './dto/login-response.dto';
import { ConfigService } from '@nestjs/config';
import { JwtRefreshPayloadType } from './strategies/types/jwt-refresh-payload.type';
import { JwtPayloadType } from './strategies/types/jwt-payload.type';
import { UsersService } from '../users/users.service';
import { AllConfigType } from '../config/config.type';
import { MailService } from '../mail/mail.service';
import { RoleEnum } from '../roles/roles.enum';
import { Session } from '../session/domain/session';
import { SessionService } from '../session/session.service';
import { StatusEnum } from '../statuses/statuses.enum';
import { User } from '../users/domain/user';
import { OtpService } from '../otp/otp.service';
import { OtpPurpose } from '../otp/domain/otp';
import { IdentityVerificationService } from '../identity-verification/identity-verification.service';
import { FilesService } from '../files/files.service';

@Injectable()
export class AuthService {
  constructor(
    private jwtService: JwtService,
    private usersService: UsersService,
    private sessionService: SessionService,
    private mailService: MailService,
    private otpService: OtpService,
    private identityVerificationService: IdentityVerificationService,
    private filesService: FilesService,
    private configService: ConfigService<AllConfigType>,
  ) {}

  async validateLogin(loginDto: AuthEmailLoginDto): Promise<LoginResponseDto> {
    const user = await this.usersService.findByEmail(loginDto.email);

    if (!user) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          email: 'notFound',
        },
      });
    }

    if (user.provider !== AuthProvidersEnum.email) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          email: `needLoginViaProvider:${user.provider}`,
        },
      });
    }

    if (!user.password) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          password: 'incorrectPassword',
        },
      });
    }

    const isValidPassword = await bcrypt.compare(
      loginDto.password,
      user.password,
    );

    if (!isValidPassword) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          password: 'incorrectPassword',
        },
      });
    }

    const hash = crypto
      .createHash('sha256')
      .update(randomStringGenerator())
      .digest('hex');

    const session = await this.sessionService.create({
      user,
      hash,
    });

    const { token, refreshToken, tokenExpires } = await this.getTokensData({
      id: user.id,
      role: user.role,
      sessionId: session.id,
      hash,
    });

    return {
      refreshToken,
      token,
      tokenExpires,
      user,
    };
  }

  async initiateLogin(
    loginDto: AuthInitiateLoginDto,
  ): Promise<InitiateLoginResponseDto> {
    const user = await this.usersService.findByEmail(loginDto.email);

    if (!user) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          email: 'notFound',
        },
      });
    }

    if (user.provider !== AuthProvidersEnum.email) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          email: `needLoginViaProvider:${user.provider}`,
        },
      });
    }

    if (!user.password) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          password: 'incorrectPassword',
        },
      });
    }

    const isValidPassword = await bcrypt.compare(
      loginDto.password,
      user.password,
    );

    if (!isValidPassword) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          password: 'incorrectPassword',
        },
      });
    }

    // Check if user is fully verified or admin
    const isAdmin = user.role?.id === RoleEnum.admin;
    const isFullyVerified =
      user.verificationStep === VerificationStepEnum.FULLY_VERIFIED;

    // Only require OTP for fully verified users or admins
    if (isFullyVerified || isAdmin) {
      // Check if user has a phone number for OTP
      if (!user.phoneNumber) {
        throw new UnprocessableEntityException({
          status: HttpStatus.UNPROCESSABLE_ENTITY,
          errors: {
            phoneNumber: 'phoneNumberRequired',
          },
        });
      }

      // Generate and send OTP
      const otpResult = await this.otpService.generateAndSendOtp({
        userId: user.id.toString(),
        phoneNumber: user.phoneNumber,
        purpose: OtpPurpose.TWO_FACTOR,
      });

      if (!otpResult.success) {
        throw new UnprocessableEntityException({
          status: HttpStatus.UNPROCESSABLE_ENTITY,
          errors: {
            otp: 'failedToSendOtp',
          },
        });
      }

      // Create temporary token for OTP verification (10 minutes)
      const temporaryToken = await this.jwtService.signAsync(
        {
          email: user.email,
          userId: user.id,
          purpose: 'login-otp-verification',
        },
        {
          secret: this.configService.getOrThrow('auth.secret', { infer: true }),
          expiresIn: '10m',
        },
      );

      const expiresAt = new Date();
      expiresAt.setMinutes(expiresAt.getMinutes() + 10);

      return {
        success: true,
        message: 'OTP sent to your phone number',
        temporaryToken,
        expiresAt,
      };
    } else {
      // User is not fully verified - just log them in without OTP
      const hash = crypto
        .createHash('sha256')
        .update(randomStringGenerator())
        .digest('hex');

      const session = await this.sessionService.create({
        user,
        hash,
      });

      const { token, refreshToken, tokenExpires } = await this.getTokensData({
        id: user.id,
        role: user.role,
        sessionId: session.id,
        hash,
      });

      // Return as LoginResponseDto to skip OTP flow
      return {
        success: true,
        message: 'Login successful - please complete verification',
        skipOtp: true,
        loginData: {
          refreshToken,
          token,
          tokenExpires,
          user,
        },
      } as any; // Cast to any to return modified response
    }
  }

  async verifyLogin(verifyDto: AuthVerifyLoginDto): Promise<LoginResponseDto> {
    // First, we need to get the user info from somewhere
    // We could get it from the temporary token, but for simplicity,
    // let's fetch by email again
    const user = await this.usersService.findByEmail(verifyDto.email);

    if (!user) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          email: 'notFound',
        },
      });
    }

    // Verify the OTP
    const otpResult = await this.otpService.verifyOtp({
      userId: user.id.toString(),
      code: verifyDto.otpCode,
      purpose: OtpPurpose.TWO_FACTOR,
    });

    if (!otpResult.success) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          otpCode: 'invalidOtp',
        },
      });
    }

    // Create session and return tokens (same as validateLogin)
    const hash = crypto
      .createHash('sha256')
      .update(randomStringGenerator())
      .digest('hex');

    const session = await this.sessionService.create({
      user,
      hash,
    });

    const { token, refreshToken, tokenExpires } = await this.getTokensData({
      id: user.id,
      role: user.role,
      sessionId: session.id,
      hash,
    });

    return {
      refreshToken,
      token,
      tokenExpires,
      user,
    };
  }

  async validateSocialLogin(
    authProvider: string,
    socialData: SocialInterface,
  ): Promise<LoginResponseDto> {
    let user: NullableType<User> = null;
    const socialEmail = socialData.email?.toLowerCase();
    let userByEmail: NullableType<User> = null;

    if (socialEmail) {
      userByEmail = await this.usersService.findByEmail(socialEmail);
    }

    if (socialData.id) {
      user = await this.usersService.findBySocialIdAndProvider({
        socialId: socialData.id,
        provider: authProvider,
      });
    }

    if (user) {
      if (socialEmail && !userByEmail) {
        user.email = socialEmail;
      }
      await this.usersService.update(user.id, user);
    } else if (userByEmail) {
      user = userByEmail;
    } else if (socialData.id) {
      const role = {
        id: RoleEnum.user,
      };
      const status = {
        id: StatusEnum.active,
      };

      user = await this.usersService.create({
        email: socialEmail ?? null,
        firstName: socialData.firstName ?? null,
        lastName: socialData.lastName ?? null,
        socialId: socialData.id,
        provider: authProvider,
        role,
        status,
      });

      user = await this.usersService.findById(user.id);
    }

    if (!user) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          user: 'userNotFound',
        },
      });
    }

    const hash = crypto
      .createHash('sha256')
      .update(randomStringGenerator())
      .digest('hex');

    const session = await this.sessionService.create({
      user,
      hash,
    });

    const {
      token: jwtToken,
      refreshToken,
      tokenExpires,
    } = await this.getTokensData({
      id: user.id,
      role: user.role,
      sessionId: session.id,
      hash,
    });

    return {
      refreshToken,
      token: jwtToken,
      tokenExpires,
      user,
    };
  }

  async register(dto: AuthRegisterLoginDto): Promise<void> {
    const user = await this.usersService.create({
      ...dto,
      email: dto.email,
      firstName: dto.firstName || null,
      lastName: dto.lastName || null,
      role: {
        id: RoleEnum.user,
      },
      status: {
        id: StatusEnum.inactive,
      },
    });

    const hash = await this.jwtService.signAsync(
      {
        confirmEmailUserId: user.id,
      },
      {
        secret: this.configService.getOrThrow('auth.confirmEmailSecret', {
          infer: true,
        }),
        expiresIn: this.configService.getOrThrow('auth.confirmEmailExpires', {
          infer: true,
        }),
      },
    );

    await this.mailService.userSignUp({
      to: dto.email,
      data: {
        hash,
      },
    });
  }

  // NEW STEP-BASED SIGNUP: Step 1 - Create account with email/password only
  async signupStep1(dto: AuthSignupStep1Dto): Promise<LoginResponseDto> {
    // Check if user already exists
    const existingUser = await this.usersService.findByEmail(dto.email);
    if (existingUser) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          email: 'emailAlreadyExists',
        },
      });
    }

    // Create the user account immediately with email_verified step
    const user = await this.usersService.create({
      email: dto.email,
      password: dto.password,
      firstName: null,
      lastName: null,
      phoneNumber: null,
      phoneVerified: false,
      verificationStep: VerificationStepEnum.EMAIL_VERIFIED,
      role: {
        id: RoleEnum.user,
      },
      status: {
        id: StatusEnum.inactive, // Still inactive until fully verified
      },
    });

    // Create session and return tokens so user can continue verification
    const hash = crypto
      .createHash('sha256')
      .update(randomStringGenerator())
      .digest('hex');

    const session = await this.sessionService.create({
      user,
      hash,
    });

    const { token, refreshToken, tokenExpires } = await this.getTokensData({
      id: user.id,
      role: user.role,
      sessionId: session.id,
      hash,
    });

    return {
      refreshToken,
      token,
      tokenExpires,
      user,
    };
  }

  // Get current verification status
  async getVerificationStatus(
    userJwtPayload: JwtPayloadType,
  ): Promise<VerificationStatusResponseDto> {
    const user = await this.usersService.findById(userJwtPayload.id);

    if (!user) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          user: 'userNotFound',
        },
      });
    }

    let nextRoute: string;
    let message: string;
    let isFullyVerified = false;

    switch (user.verificationStep) {
      case VerificationStepEnum.EMAIL_VERIFIED:
        nextRoute = '/verify-identity';
        message = 'Please complete identity verification';
        break;
      case VerificationStepEnum.IDENTITY_VERIFIED:
        nextRoute = '/verify-phone';
        message = 'Please verify your phone number';
        break;
      case VerificationStepEnum.FULLY_VERIFIED:
        nextRoute = '/dashboard';
        message = 'Account fully verified';
        isFullyVerified = true;
        break;
      default:
        nextRoute = '/verify-identity';
        message = 'Please complete identity verification';
    }

    return {
      currentStep: user.verificationStep,
      nextRoute,
      isFullyVerified,
      message,
    };
  }

  // Phone verification initiate (Step 3)
  async initiatePhoneVerification(
    userJwtPayload: JwtPayloadType,
    dto: AuthPhoneInitiateDto,
  ): Promise<SignupInitiateResponseDto> {
    const user = await this.usersService.findById(userJwtPayload.id);

    if (!user) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          user: 'userNotFound',
        },
      });
    }

    // Check if user is already fully verified
    if (user.verificationStep === VerificationStepEnum.FULLY_VERIFIED) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          verification: 'alreadyFullyVerified',
        },
      });
    }

    // Check if user is at the correct verification step
    if (user.verificationStep !== VerificationStepEnum.IDENTITY_VERIFIED) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          verification: 'mustCompleteIdentityVerificationFirst',
        },
      });
    }

    // Generate and send OTP to phone number
    const otpResult = await this.otpService.generatePhoneVerificationOtp(
      dto.phoneNumber,
    );

    if (!otpResult.success) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          phoneNumber: 'failedToSendOtp',
        },
      });
    }

    // Mask phone number for response (show only last 4 digits)
    const maskedPhone = dto.phoneNumber.replace(
      /(\+1)(\d{6})(\d{4})/,
      '$1******$3',
    );

    return {
      success: true,
      message: 'OTP sent to your phone number',
      expiresAt: otpResult.expiresAt!,
      phoneNumber: maskedPhone,
    };
  }

  // Phone verification verify (Step 3)
  async verifyPhoneVerification(
    userJwtPayload: JwtPayloadType,
    dto: AuthPhoneVerifyDto,
  ): Promise<void> {
    const user = await this.usersService.findById(userJwtPayload.id);

    if (!user) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          user: 'userNotFound',
        },
      });
    }

    // Check if user is at the correct verification step
    if (user.verificationStep !== VerificationStepEnum.IDENTITY_VERIFIED) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          verification: 'mustCompleteIdentityVerificationFirst',
        },
      });
    }

    // Verify the OTP
    const otpResult = await this.otpService.verifyPhoneVerificationOtp(
      dto.phoneNumber,
      dto.code,
    );

    if (!otpResult.success) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          code: 'invalidOtp',
        },
      });
    }

    // Update user with phone number and mark as fully verified
    await this.usersService.update(user.id, {
      phoneNumber: dto.phoneNumber,
      phoneVerified: true,
      verificationStep: VerificationStepEnum.FULLY_VERIFIED,
      status: {
        id: StatusEnum.active, // Now fully active
      },
    });
  }

  // Identity verification (Step 2)
  async verifyIdentity(
    userJwtPayload: JwtPayloadType,
    verifyDto: AuthIdentityVerifyDto,
  ): Promise<IdentityVerificationResponseDto> {
    const user = await this.usersService.findById(userJwtPayload.id);

    if (!user) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          user: 'userNotFound',
        },
      });
    }

    // Check if user is at the correct verification step
    if (user.verificationStep !== VerificationStepEnum.EMAIL_VERIFIED) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          verification: 'invalidVerificationStep',
        },
      });
    }

    // Track verification attempts
    const currentAttempts = user.identityVerificationAttempts || 0;
    if (currentAttempts >= 3) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          verification: 'maxAttemptsReached',
        },
      });
    }

    try {
      // Verify identity using our service with FileEntity IDs
      const verificationResult =
        await this.identityVerificationService.verifyIdentity(
          verifyDto.idDocumentId,
          verifyDto.selfieId,
        );

      // Increment attempts
      await this.usersService.update(user.id, {
        identityVerificationAttempts: currentAttempts + 1,
      });

      if (!verificationResult.approved) {
        return {
          success: false,
          message: verificationResult.reason,
          similarity: verificationResult.similarity,
        };
      }

      // Retrieve file entities to store references
      const idDocumentFile = await this.filesService.findById(
        verifyDto.idDocumentId,
      );
      const selfiePhotoFile = await this.filesService.findById(
        verifyDto.selfieId,
      );

      if (!idDocumentFile || !selfiePhotoFile) {
        throw new UnprocessableEntityException({
          status: HttpStatus.UNPROCESSABLE_ENTITY,
          errors: {
            files: 'filesNotFound',
          },
        });
      }

      // Update user with extracted data and verification completion
      await this.usersService.update(user.id, {
        firstName: verificationResult.extractedData?.firstName || null,
        lastName: verificationResult.extractedData?.lastName || null,
        photo: selfiePhotoFile, // Selfie becomes user avatar
        idDocument: idDocumentFile, // Store ID document reference
        faceVerificationScore: verificationResult.similarity,
        verificationStep: VerificationStepEnum.IDENTITY_VERIFIED,
      });

      return {
        success: true,
        message: 'Identity verification successful',
        similarity: verificationResult.similarity,
        extractedFirstName:
          verificationResult.extractedData?.firstName || undefined,
        extractedLastName:
          verificationResult.extractedData?.lastName || undefined,
        newVerificationStep: VerificationStepEnum.IDENTITY_VERIFIED,
      };
    } catch (error: any) {
      // Increment attempts even on error
      await this.usersService.update(user.id, {
        identityVerificationAttempts: currentAttempts + 1,
      });

      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          verification: `identityVerificationFailed: ${error.message}`,
        },
      });
    }
  }

  // OLD SIGNUP METHODS - Keep for backward compatibility
  async initiateSignup(
    dto: AuthSignupInitiateDto,
  ): Promise<SignupInitiateResponseDto> {
    // Check if user already exists
    const existingUser = await this.usersService.findByEmail(dto.email);
    if (existingUser) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          email: 'emailAlreadyExists',
        },
      });
    }

    // Generate and send OTP to phone number
    const otpResult = await this.otpService.generatePhoneVerificationOtp(
      dto.phoneNumber,
    );

    if (!otpResult.success) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          phoneNumber: 'failedToSendOtp',
        },
      });
    }

    // Mask phone number for response (show only last 4 digits)
    const maskedPhone = dto.phoneNumber.replace(
      /(\+1)(\d{6})(\d{4})/,
      '$1******$3',
    );

    return {
      success: true,
      message: 'OTP sent to your phone number',
      expiresAt: otpResult.expiresAt!,
      phoneNumber: maskedPhone,
    };
  }

  async verifySignup(dto: AuthSignupVerifyDto): Promise<void> {
    // Check if user already exists
    const existingUser = await this.usersService.findByEmail(dto.email);
    if (existingUser) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          email: 'emailAlreadyExists',
        },
      });
    }

    // Verify the OTP
    const otpResult = await this.otpService.verifyPhoneVerificationOtp(
      dto.phoneNumber,
      dto.code,
    );

    if (!otpResult.success) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          code: 'invalidOtp',
        },
      });
    }

    // Create the user account with verified phone
    const user = await this.usersService.create({
      email: dto.email,
      password: dto.password,
      firstName: dto.firstName,
      lastName: dto.lastName,
      phoneNumber: dto.phoneNumber,
      phoneVerified: true, // Mark phone as verified since OTP was successful
      role: {
        id: RoleEnum.user,
      },
      status: {
        id: StatusEnum.inactive, // Still needs email confirmation
      },
    });

    // Send email confirmation (same as original register method)
    const hash = await this.jwtService.signAsync(
      {
        confirmEmailUserId: user.id,
      },
      {
        secret: this.configService.getOrThrow('auth.confirmEmailSecret', {
          infer: true,
        }),
        expiresIn: this.configService.getOrThrow('auth.confirmEmailExpires', {
          infer: true,
        }),
      },
    );

    await this.mailService.userSignUp({
      to: dto.email,
      data: {
        hash,
      },
    });
  }

  async confirmEmail(hash: string): Promise<void> {
    let userId: User['id'];

    try {
      const jwtData = await this.jwtService.verifyAsync<{
        confirmEmailUserId: User['id'];
      }>(hash, {
        secret: this.configService.getOrThrow('auth.confirmEmailSecret', {
          infer: true,
        }),
      });

      userId = jwtData.confirmEmailUserId;
    } catch {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          hash: `invalidHash`,
        },
      });
    }

    const user = await this.usersService.findById(userId);

    if (
      !user ||
      user?.status?.id?.toString() !== StatusEnum.inactive.toString()
    ) {
      throw new NotFoundException({
        status: HttpStatus.NOT_FOUND,
        error: `notFound`,
      });
    }

    user.status = {
      id: StatusEnum.active,
    };

    await this.usersService.update(user.id, user);
  }

  async confirmNewEmail(hash: string): Promise<void> {
    let userId: User['id'];
    let newEmail: User['email'];

    try {
      const jwtData = await this.jwtService.verifyAsync<{
        confirmEmailUserId: User['id'];
        newEmail: User['email'];
      }>(hash, {
        secret: this.configService.getOrThrow('auth.confirmEmailSecret', {
          infer: true,
        }),
      });

      userId = jwtData.confirmEmailUserId;
      newEmail = jwtData.newEmail;
    } catch {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          hash: `invalidHash`,
        },
      });
    }

    const user = await this.usersService.findById(userId);

    if (!user) {
      throw new NotFoundException({
        status: HttpStatus.NOT_FOUND,
        error: `notFound`,
      });
    }

    user.email = newEmail;
    user.status = {
      id: StatusEnum.active,
    };

    await this.usersService.update(user.id, user);
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await this.usersService.findByEmail(email);

    if (!user) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          email: 'emailNotExists',
        },
      });
    }

    const tokenExpiresIn = this.configService.getOrThrow('auth.forgotExpires', {
      infer: true,
    });

    const tokenExpires = Date.now() + ms(tokenExpiresIn);

    const hash = await this.jwtService.signAsync(
      {
        forgotUserId: user.id,
      },
      {
        secret: this.configService.getOrThrow('auth.forgotSecret', {
          infer: true,
        }),
        expiresIn: tokenExpiresIn,
      },
    );

    await this.mailService.forgotPassword({
      to: email,
      data: {
        hash,
        tokenExpires,
      },
    });
  }

  async resetPassword(hash: string, password: string): Promise<void> {
    let userId: User['id'];

    try {
      const jwtData = await this.jwtService.verifyAsync<{
        forgotUserId: User['id'];
      }>(hash, {
        secret: this.configService.getOrThrow('auth.forgotSecret', {
          infer: true,
        }),
      });

      userId = jwtData.forgotUserId;
    } catch {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          hash: `invalidHash`,
        },
      });
    }

    const user = await this.usersService.findById(userId);

    if (!user) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          hash: `notFound`,
        },
      });
    }

    user.password = password;

    await this.sessionService.deleteByUserId({
      userId: user.id,
    });

    await this.usersService.update(user.id, user);
  }

  async me(userJwtPayload: JwtPayloadType): Promise<NullableType<User>> {
    return this.usersService.findById(userJwtPayload.id);
  }

  async update(
    userJwtPayload: JwtPayloadType,
    userDto: AuthUpdateDto,
  ): Promise<NullableType<User>> {
    const currentUser = await this.usersService.findById(userJwtPayload.id);

    if (!currentUser) {
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          user: 'userNotFound',
        },
      });
    }

    if (userDto.password) {
      if (!userDto.oldPassword) {
        throw new UnprocessableEntityException({
          status: HttpStatus.UNPROCESSABLE_ENTITY,
          errors: {
            oldPassword: 'missingOldPassword',
          },
        });
      }

      if (!currentUser.password) {
        throw new UnprocessableEntityException({
          status: HttpStatus.UNPROCESSABLE_ENTITY,
          errors: {
            oldPassword: 'incorrectOldPassword',
          },
        });
      }

      const isValidOldPassword = await bcrypt.compare(
        userDto.oldPassword,
        currentUser.password,
      );

      if (!isValidOldPassword) {
        throw new UnprocessableEntityException({
          status: HttpStatus.UNPROCESSABLE_ENTITY,
          errors: {
            oldPassword: 'incorrectOldPassword',
          },
        });
      } else {
        await this.sessionService.deleteByUserIdWithExclude({
          userId: currentUser.id,
          excludeSessionId: userJwtPayload.sessionId,
        });
      }
    }

    if (userDto.email && userDto.email !== currentUser.email) {
      const userByEmail = await this.usersService.findByEmail(userDto.email);

      if (userByEmail && userByEmail.id !== currentUser.id) {
        throw new UnprocessableEntityException({
          status: HttpStatus.UNPROCESSABLE_ENTITY,
          errors: {
            email: 'emailExists',
          },
        });
      }

      const hash = await this.jwtService.signAsync(
        {
          confirmEmailUserId: currentUser.id,
          newEmail: userDto.email,
        },
        {
          secret: this.configService.getOrThrow('auth.confirmEmailSecret', {
            infer: true,
          }),
          expiresIn: this.configService.getOrThrow('auth.confirmEmailExpires', {
            infer: true,
          }),
        },
      );

      await this.mailService.confirmNewEmail({
        to: userDto.email,
        data: {
          hash,
        },
      });
    }

    delete userDto.email;
    delete userDto.oldPassword;

    await this.usersService.update(userJwtPayload.id, userDto);

    return this.usersService.findById(userJwtPayload.id);
  }

  async refreshToken(
    data: Pick<JwtRefreshPayloadType, 'sessionId' | 'hash'>,
  ): Promise<Omit<LoginResponseDto, 'user'>> {
    const session = await this.sessionService.findById(data.sessionId);

    if (!session) {
      throw new UnauthorizedException();
    }

    if (session.hash !== data.hash) {
      throw new UnauthorizedException();
    }

    const hash = crypto
      .createHash('sha256')
      .update(randomStringGenerator())
      .digest('hex');

    const user = await this.usersService.findById(session.user.id);

    if (!user?.role) {
      throw new UnauthorizedException();
    }

    await this.sessionService.update(session.id, {
      hash,
    });

    const { token, refreshToken, tokenExpires } = await this.getTokensData({
      id: session.user.id,
      role: {
        id: user.role.id,
      },
      sessionId: session.id,
      hash,
    });

    return {
      token,
      refreshToken,
      tokenExpires,
    };
  }

  async softDelete(user: User): Promise<void> {
    await this.usersService.remove(user.id);
  }

  async logout(data: Pick<JwtRefreshPayloadType, 'sessionId'>) {
    return this.sessionService.deleteById(data.sessionId);
  }

  private async getTokensData(data: {
    id: User['id'];
    role: User['role'];
    sessionId: Session['id'];
    hash: Session['hash'];
  }) {
    const tokenExpiresIn = this.configService.getOrThrow('auth.expires', {
      infer: true,
    });

    const tokenExpires = Date.now() + ms(tokenExpiresIn);

    const [token, refreshToken] = await Promise.all([
      await this.jwtService.signAsync(
        {
          id: data.id,
          role: data.role,
          sessionId: data.sessionId,
        },
        {
          secret: this.configService.getOrThrow('auth.secret', { infer: true }),
          expiresIn: tokenExpiresIn,
        },
      ),
      await this.jwtService.signAsync(
        {
          sessionId: data.sessionId,
          hash: data.hash,
        },
        {
          secret: this.configService.getOrThrow('auth.refreshSecret', {
            infer: true,
          }),
          expiresIn: this.configService.getOrThrow('auth.refreshExpires', {
            infer: true,
          }),
        },
      ),
    ]);

    return {
      token,
      refreshToken,
      tokenExpires,
    };
  }
}
