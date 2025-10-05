import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Request,
  Post,
  UseGuards,
  Patch,
  Delete,
  SerializeOptions,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AuthEmailLoginDto } from './dto/auth-email-login.dto';
import { AuthInitiateLoginDto } from './dto/auth-initiate-login.dto';
import { AuthVerifyLoginDto } from './dto/auth-verify-login.dto';
import { AuthForgotPasswordDto } from './dto/auth-forgot-password.dto';
import { AuthConfirmEmailDto } from './dto/auth-confirm-email.dto';
import { AuthResetPasswordDto } from './dto/auth-reset-password.dto';
import { AuthUpdateDto } from './dto/auth-update.dto';
import { AuthGuard } from '@nestjs/passport';
import {
  VerificationStepGuard,
  RequireVerificationStep,
} from './guards/verification-step.guard';
import { VerificationStepEnum } from './verification-steps.enum';
import { AuthRegisterLoginDto } from './dto/auth-register-login.dto';
import { AuthSignupInitiateDto } from './dto/auth-signup-initiate.dto';
import { AuthSignupVerifyDto } from './dto/auth-signup-verify.dto';
import { AuthSignupStep1Dto } from './dto/auth-signup-step1.dto';
import { AuthPhoneInitiateDto } from './dto/auth-phone-initiate.dto';
import { AuthPhoneVerifyDto } from './dto/auth-phone-verify.dto';
import { AuthIdentityVerifyDto } from './dto/auth-identity-verify.dto';
import { VerificationStatusResponseDto } from './dto/verification-status-response.dto';
import { IdentityVerificationResponseDto } from './dto/identity-verification-response.dto';
import { LoginResponseDto } from './dto/login-response.dto';
import { InitiateLoginResponseDto } from './dto/initiate-login-response.dto';
import { SignupInitiateResponseDto } from './dto/signup-initiate-response.dto';
import { NullableType } from '../utils/types/nullable.type';
import { User } from '../users/domain/user';
import { RefreshResponseDto } from './dto/refresh-response.dto';

@ApiTags('Auth')
@Controller({
  path: 'auth',
  version: '1',
})
export class AuthController {
  constructor(private readonly service: AuthService) {}

  @SerializeOptions({
    groups: ['me'],
  })
  @Post('email/login')
  @ApiOkResponse({
    type: LoginResponseDto,
  })
  @HttpCode(HttpStatus.OK)
  public login(@Body() loginDto: AuthEmailLoginDto): Promise<LoginResponseDto> {
    return this.service.validateLogin(loginDto);
  }

  @Post('email/login/initiate')
  @ApiOkResponse({
    type: InitiateLoginResponseDto,
  })
  @HttpCode(HttpStatus.OK)
  public initiateLogin(
    @Body() loginDto: AuthInitiateLoginDto,
  ): Promise<InitiateLoginResponseDto> {
    return this.service.initiateLogin(loginDto);
  }

  @Post('email/login/verify')
  @ApiOkResponse({
    type: LoginResponseDto,
  })
  @SerializeOptions({
    groups: ['me'],
  })
  @HttpCode(HttpStatus.OK)
  public verifyLogin(
    @Body() verifyDto: AuthVerifyLoginDto,
  ): Promise<LoginResponseDto> {
    return this.service.verifyLogin(verifyDto);
  }

  @Post('email/register')
  @HttpCode(HttpStatus.NO_CONTENT)
  async register(@Body() createUserDto: AuthRegisterLoginDto): Promise<void> {
    return this.service.register(createUserDto);
  }

  @Post('email/signup/initiate')
  @ApiOkResponse({
    type: SignupInitiateResponseDto,
  })
  @HttpCode(HttpStatus.OK)
  async initiateSignup(
    @Body() signupDto: AuthSignupInitiateDto,
  ): Promise<SignupInitiateResponseDto> {
    return this.service.initiateSignup(signupDto);
  }

  @Post('email/signup/verify')
  @HttpCode(HttpStatus.NO_CONTENT)
  async verifySignup(@Body() verifyDto: AuthSignupVerifyDto): Promise<void> {
    return this.service.verifySignup(verifyDto);
  }

  // NEW STEP-BASED SIGNUP ENDPOINTS

  @Post('signup/step1')
  @ApiOkResponse({
    type: LoginResponseDto,
  })
  @SerializeOptions({
    groups: ['me'],
  })
  @HttpCode(HttpStatus.OK)
  async signupStep1(
    @Body() signupDto: AuthSignupStep1Dto,
  ): Promise<LoginResponseDto> {
    return this.service.signupStep1(signupDto);
  }

  @ApiBearerAuth()
  @Get('verification/status')
  @UseGuards(AuthGuard('jwt'))
  @ApiOkResponse({
    type: VerificationStatusResponseDto,
  })
  @HttpCode(HttpStatus.OK)
  async getVerificationStatus(
    @Request() request,
  ): Promise<VerificationStatusResponseDto> {
    return this.service.getVerificationStatus(request.user);
  }

  @ApiBearerAuth()
  @Post('phone/initiate')
  @UseGuards(AuthGuard('jwt'), VerificationStepGuard)
  @RequireVerificationStep(VerificationStepEnum.IDENTITY_VERIFIED)
  @ApiOkResponse({
    type: SignupInitiateResponseDto,
  })
  @HttpCode(HttpStatus.OK)
  async initiatePhoneVerification(
    @Request() request,
    @Body() phoneDto: AuthPhoneInitiateDto,
  ): Promise<SignupInitiateResponseDto> {
    return this.service.initiatePhoneVerification(request.user, phoneDto);
  }

  @ApiBearerAuth()
  @Post('phone/verify')
  @UseGuards(AuthGuard('jwt'), VerificationStepGuard)
  @RequireVerificationStep(VerificationStepEnum.IDENTITY_VERIFIED)
  @HttpCode(HttpStatus.NO_CONTENT)
  async verifyPhoneVerification(
    @Request() request,
    @Body() verifyDto: AuthPhoneVerifyDto,
  ): Promise<void> {
    return this.service.verifyPhoneVerification(request.user, verifyDto);
  }

  @ApiBearerAuth()
  @Post('identity/verify')
  @UseGuards(AuthGuard('jwt'), VerificationStepGuard)
  @RequireVerificationStep(VerificationStepEnum.EMAIL_VERIFIED)
  @ApiOkResponse({
    type: IdentityVerificationResponseDto,
  })
  @HttpCode(HttpStatus.OK)
  async verifyIdentity(
    @Request() request,
    @Body() verifyDto: AuthIdentityVerifyDto,
  ): Promise<IdentityVerificationResponseDto> {
    return this.service.verifyIdentity(request.user, verifyDto);
  }

  @Post('email/confirm')
  @HttpCode(HttpStatus.NO_CONTENT)
  async confirmEmail(
    @Body() confirmEmailDto: AuthConfirmEmailDto,
  ): Promise<void> {
    return this.service.confirmEmail(confirmEmailDto.hash);
  }

  @Post('email/confirm/new')
  @HttpCode(HttpStatus.NO_CONTENT)
  async confirmNewEmail(
    @Body() confirmEmailDto: AuthConfirmEmailDto,
  ): Promise<void> {
    return this.service.confirmNewEmail(confirmEmailDto.hash);
  }

  @Post('forgot/password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async forgotPassword(
    @Body() forgotPasswordDto: AuthForgotPasswordDto,
  ): Promise<void> {
    return this.service.forgotPassword(forgotPasswordDto.email);
  }

  @Post('reset/password')
  @HttpCode(HttpStatus.NO_CONTENT)
  resetPassword(@Body() resetPasswordDto: AuthResetPasswordDto): Promise<void> {
    return this.service.resetPassword(
      resetPasswordDto.hash,
      resetPasswordDto.password,
    );
  }

  @ApiBearerAuth()
  @SerializeOptions({
    groups: ['me'],
  })
  @Get('me')
  @UseGuards(AuthGuard('jwt'))
  @ApiOkResponse({
    type: User,
  })
  @HttpCode(HttpStatus.OK)
  public me(@Request() request): Promise<NullableType<User>> {
    return this.service.me(request.user);
  }

  @ApiBearerAuth()
  @ApiOkResponse({
    type: RefreshResponseDto,
  })
  @SerializeOptions({
    groups: ['me'],
  })
  @Post('refresh')
  @UseGuards(AuthGuard('jwt-refresh'))
  @HttpCode(HttpStatus.OK)
  public refresh(@Request() request): Promise<RefreshResponseDto> {
    return this.service.refreshToken({
      sessionId: request.user.sessionId,
      hash: request.user.hash,
    });
  }

  @ApiBearerAuth()
  @Post('logout')
  @UseGuards(AuthGuard('jwt'))
  @HttpCode(HttpStatus.NO_CONTENT)
  public async logout(@Request() request): Promise<void> {
    await this.service.logout({
      sessionId: request.user.sessionId,
    });
  }

  @ApiBearerAuth()
  @SerializeOptions({
    groups: ['me'],
  })
  @Patch('me')
  @UseGuards(AuthGuard('jwt'))
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: User,
  })
  public update(
    @Request() request,
    @Body() userDto: AuthUpdateDto,
  ): Promise<NullableType<User>> {
    return this.service.update(request.user, userDto);
  }

  @ApiBearerAuth()
  @Delete('me')
  @UseGuards(AuthGuard('jwt'))
  @HttpCode(HttpStatus.NO_CONTENT)
  public async delete(@Request() request): Promise<void> {
    return this.service.softDelete(request.user);
  }
}
