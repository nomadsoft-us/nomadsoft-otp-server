import {
  Injectable,
  Logger,
  BadRequestException,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { OtpRepository } from './infrastructure/persistence/otp.repository';
import { GenerateOtpDto } from './dto/generate-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { SmsService } from '../sms/sms.service';
import { UsersService } from '../users/users.service';
import { Otp, OtpPurpose } from './domain/otp';

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);
  private readonly OTP_EXPIRY_MINUTES = 20;

  constructor(
    private readonly otpRepository: OtpRepository,
    private readonly smsService: SmsService,
    private readonly usersService: UsersService,
  ) {}

  private generateOtpCode(): string {
    // Generate a 6-digit OTP code
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    return code;
  }

  async generateAndSendOtp(generateOtpDto: GenerateOtpDto): Promise<{
    success: boolean;
    message: string;
    messageSid?: string;
    expiresAt?: Date;
  }> {
    const {
      userId,
      phoneNumber,
      purpose = OtpPurpose.PHONE_VERIFICATION,
    } = generateOtpDto;

    try {
      // Verify user exists
      const user = await this.usersService.findById(userId);
      if (!user) {
        throw new NotFoundException('User not found');
      }

      // Invalidate any existing OTPs for this user and purpose
      await this.otpRepository.invalidateUserOtps(userId, purpose);

      // Generate new OTP code
      const otpCode = this.generateOtpCode();

      // Hash the OTP code using bcrypt (same as password hashing)
      const salt = await bcrypt.genSalt();
      const hashedCode = await bcrypt.hash(otpCode, salt);

      // Calculate expiry time (20 minutes from now)
      const expiresAt = new Date();
      expiresAt.setMinutes(expiresAt.getMinutes() + this.OTP_EXPIRY_MINUTES);

      // Save OTP to database
      const otpData: Omit<Otp, 'id'> = {
        userId,
        hashedCode,
        purpose,
        phoneNumber,
        used: false,
        createdAt: new Date(),
        expiresAt,
      };

      await this.otpRepository.create(otpData);

      // Compose SMS message based on purpose
      let message: string;
      switch (purpose) {
        case OtpPurpose.PASSWORD_RESET:
          message = `Your password reset code is: ${otpCode}. This code expires in ${this.OTP_EXPIRY_MINUTES} minutes.`;
          break;
        case OtpPurpose.TWO_FACTOR:
          message = `Your two-factor authentication code is: ${otpCode}. This code expires in ${this.OTP_EXPIRY_MINUTES} minutes.`;
          break;
        case OtpPurpose.PHONE_VERIFICATION:
        default:
          message = `Your verification code is: ${otpCode}. This code expires in ${this.OTP_EXPIRY_MINUTES} minutes.`;
          break;
      }

      // Send OTP via SMS
      const smsResult = await this.smsService.sendSms({
        phoneNumber,
        message,
      });

      this.logger.log(
        `OTP generated and sent to ${phoneNumber} for user ${userId} with purpose ${purpose}`,
      );

      return {
        success: true,
        message: 'OTP sent successfully',
        messageSid: smsResult.messageSid,
        expiresAt,
      };
    } catch (error) {
      this.logger.error(
        `Failed to generate/send OTP: ${error.message}`,
        error.stack,
      );

      if (error instanceof NotFoundException) {
        throw error;
      }

      throw new BadRequestException({
        success: false,
        message: error.message || 'Failed to generate and send OTP',
      });
    }
  }

  async generatePhoneVerificationOtp(phoneNumber: string): Promise<{
    success: boolean;
    message: string;
    messageSid?: string;
    expiresAt?: Date;
  }> {
    try {
      // Invalidate any existing OTPs for this phone number and signup purpose
      await this.otpRepository.invalidatePhoneOtps(
        phoneNumber,
        OtpPurpose.SIGNUP_VERIFICATION,
      );

      // Generate new OTP code
      const otpCode = this.generateOtpCode();

      // Hash the OTP code using bcrypt (same as password hashing)
      const salt = await bcrypt.genSalt();
      const hashedCode = await bcrypt.hash(otpCode, salt);

      // Calculate expiry time (20 minutes from now)
      const expiresAt = new Date();
      expiresAt.setMinutes(expiresAt.getMinutes() + this.OTP_EXPIRY_MINUTES);

      // Save OTP to database (no userId for signup verification)
      const otpData: Omit<Otp, 'id'> = {
        hashedCode,
        purpose: OtpPurpose.SIGNUP_VERIFICATION,
        phoneNumber,
        used: false,
        createdAt: new Date(),
        expiresAt,
      };

      await this.otpRepository.create(otpData);

      // Compose SMS message for signup verification
      const message = `Your signup verification code is: ${otpCode}. This code expires in ${this.OTP_EXPIRY_MINUTES} minutes.`;

      // Send OTP via SMS
      const smsResult = await this.smsService.sendSms({
        phoneNumber,
        message,
      });

      this.logger.log(
        `Signup verification OTP generated and sent to ${phoneNumber}`,
      );

      return {
        success: true,
        message: 'OTP sent successfully',
        messageSid: smsResult.messageSid,
        expiresAt,
      };
    } catch (error) {
      this.logger.error(
        `Failed to generate/send signup verification OTP: ${error.message}`,
        error.stack,
      );

      throw new BadRequestException({
        success: false,
        message: error.message || 'Failed to generate and send OTP',
      });
    }
  }

  async verifyOtp(verifyOtpDto: VerifyOtpDto): Promise<{
    success: boolean;
    message: string;
  }> {
    const {
      userId,
      code,
      purpose = OtpPurpose.PHONE_VERIFICATION,
    } = verifyOtpDto;

    try {
      // Find the most recent unused OTP for this user and purpose
      const otpRecord = await this.otpRepository.findByUserAndPurpose(
        userId,
        purpose,
        true,
      );

      if (!otpRecord) {
        throw new UnauthorizedException('Invalid or expired OTP code');
      }

      // Check if OTP has expired (20 minutes)
      const now = new Date();
      const createdAt = new Date(otpRecord.createdAt);
      const minutesPassed = (now.getTime() - createdAt.getTime()) / (1000 * 60);

      if (minutesPassed > this.OTP_EXPIRY_MINUTES) {
        // Mark as used since it's expired
        await this.otpRepository.markAsUsed(otpRecord.id);

        throw new UnauthorizedException('OTP code has expired');
      }

      // Verify the OTP code using bcrypt (same as password verification)
      const isValidOtp = await bcrypt.compare(code, otpRecord.hashedCode);

      if (!isValidOtp) {
        throw new UnauthorizedException('Invalid OTP code');
      }

      // Mark OTP as used
      await this.otpRepository.markAsUsed(otpRecord.id);

      this.logger.log(
        `OTP verified successfully for user ${userId} with purpose ${purpose}`,
      );

      return {
        success: true,
        message: 'OTP verified successfully',
      };
    } catch (error) {
      this.logger.error(`Failed to verify OTP: ${error.message}`, error.stack);

      if (error instanceof UnauthorizedException) {
        throw error;
      }

      throw new BadRequestException({
        success: false,
        message: error.message || 'Failed to verify OTP',
      });
    }
  }

  async verifyPhoneVerificationOtp(
    phoneNumber: string,
    code: string,
  ): Promise<{
    success: boolean;
    message: string;
  }> {
    try {
      // Find the most recent unused OTP for this phone number and signup purpose
      const otpRecord = await this.otpRepository.findByPhoneAndPurpose(
        phoneNumber,
        OtpPurpose.SIGNUP_VERIFICATION,
        true,
      );

      if (!otpRecord) {
        throw new UnauthorizedException('Invalid or expired OTP code');
      }

      // Check if OTP has expired (20 minutes)
      const now = new Date();
      const createdAt = new Date(otpRecord.createdAt);
      const minutesPassed = (now.getTime() - createdAt.getTime()) / (1000 * 60);

      if (minutesPassed > this.OTP_EXPIRY_MINUTES) {
        // Mark as used since it's expired
        await this.otpRepository.markAsUsed(otpRecord.id);

        throw new UnauthorizedException('OTP code has expired');
      }

      // Verify the OTP code using bcrypt (same as password verification)
      const isValidOtp = await bcrypt.compare(code, otpRecord.hashedCode);

      if (!isValidOtp) {
        throw new UnauthorizedException('Invalid OTP code');
      }

      // Mark OTP as used
      await this.otpRepository.markAsUsed(otpRecord.id);

      this.logger.log(
        `Signup verification OTP verified successfully for phone ${phoneNumber}`,
      );

      return {
        success: true,
        message: 'OTP verified successfully',
      };
    } catch (error) {
      this.logger.error(
        `Failed to verify signup OTP: ${error.message}`,
        error.stack,
      );

      if (error instanceof UnauthorizedException) {
        throw error;
      }

      throw new BadRequestException({
        success: false,
        message: error.message || 'Failed to verify OTP',
      });
    }
  }

  async resendOtp(
    userId: string,
    purpose: OtpPurpose = OtpPurpose.PHONE_VERIFICATION,
  ): Promise<{
    success: boolean;
    message: string;
    messageSid?: string;
    expiresAt?: Date;
  }> {
    try {
      // Find the most recent OTP for this user and purpose
      const lastOtp = await this.otpRepository.findByUserAndPurpose(
        userId,
        purpose,
        false, // Include used OTPs to get the phone number
      );

      if (!lastOtp || !lastOtp.phoneNumber) {
        throw new NotFoundException('No previous OTP request found');
      }

      // Check cooldown period (prevent spam - at least 1 minute between resends)
      const now = new Date();
      const lastCreatedAt = new Date(lastOtp.createdAt);
      const secondsPassed = (now.getTime() - lastCreatedAt.getTime()) / 1000;

      if (secondsPassed < 60) {
        const waitTime = Math.ceil(60 - secondsPassed);
        throw new BadRequestException(
          `Please wait ${waitTime} seconds before requesting a new OTP`,
        );
      }

      // Generate and send new OTP
      return this.generateAndSendOtp({
        userId,
        phoneNumber: lastOtp.phoneNumber,
        purpose,
      });
    } catch (error) {
      this.logger.error(`Failed to resend OTP: ${error.message}`, error.stack);

      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }

      throw new BadRequestException({
        success: false,
        message: error.message || 'Failed to resend OTP',
      });
    }
  }

  async resendPhoneVerificationOtp(phoneNumber: string): Promise<{
    success: boolean;
    message: string;
    messageSid?: string;
    expiresAt?: Date;
  }> {
    try {
      // Find the most recent OTP for this phone number and signup purpose
      const lastOtp = await this.otpRepository.findByPhoneAndPurpose(
        phoneNumber,
        OtpPurpose.SIGNUP_VERIFICATION,
        false, // Include used OTPs to check cooldown
      );

      if (!lastOtp) {
        throw new NotFoundException('No previous OTP request found');
      }

      // Check cooldown period (prevent spam - at least 1 minute between resends)
      const now = new Date();
      const lastCreatedAt = new Date(lastOtp.createdAt);
      const secondsPassed = (now.getTime() - lastCreatedAt.getTime()) / 1000;

      if (secondsPassed < 60) {
        const waitTime = Math.ceil(60 - secondsPassed);
        throw new BadRequestException(
          `Please wait ${waitTime} seconds before requesting a new OTP`,
        );
      }

      // Generate and send new OTP
      return this.generatePhoneVerificationOtp(phoneNumber);
    } catch (error) {
      this.logger.error(
        `Failed to resend phone verification OTP: ${error.message}`,
        error.stack,
      );

      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }

      throw new BadRequestException({
        success: false,
        message: error.message || 'Failed to resend OTP',
      });
    }
  }

  async cleanupExpiredOtps(): Promise<void> {
    try {
      const deletedCount = await this.otpRepository.deleteExpired();

      if (deletedCount > 0) {
        this.logger.log(`Cleaned up ${deletedCount} expired OTP records`);
      }
    } catch (error) {
      this.logger.error(
        `Failed to cleanup expired OTPs: ${error.message}`,
        error.stack,
      );
    }
  }
}
