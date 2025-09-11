import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Twilio } from 'twilio';
import { AllConfigType } from '../config/config.type';
import { SendSmsDto } from './dto/send-sms.dto';

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private twilioClient: Twilio;
  private fromPhoneNumber: string;

  constructor(private readonly configService: ConfigService<AllConfigType>) {
    const accountSid = this.configService.get('sms.twilioAccountSid', {
      infer: true,
    });
    const authToken = this.configService.get('sms.twilioAuthToken', {
      infer: true,
    });
    this.fromPhoneNumber =
      this.configService.get('sms.twilioPhoneNumber', {
        infer: true,
      }) ?? '';

    if (!accountSid || !authToken || !this.fromPhoneNumber) {
      this.logger.error('Twilio credentials are not configured properly');
      throw new Error('Twilio credentials are not configured');
    }

    this.twilioClient = new Twilio(accountSid, authToken);
    this.logger.log('Twilio client initialized successfully');
  }

  async sendSms(sendSmsDto: SendSmsDto): Promise<{
    success: boolean;
    messageSid?: string;
    error?: string;
  }> {
    const { phoneNumber, message } = sendSmsDto;

    try {
      this.logger.log(`Sending SMS to ${phoneNumber}`);

      const result = await this.twilioClient.messages.create({
        body: message,
        from: this.fromPhoneNumber,
        to: phoneNumber,
      });

      this.logger.log(`SMS sent successfully. Message SID: ${result.sid}`);

      return {
        success: true,
        messageSid: result.sid,
      };
    } catch (error) {
      this.logger.error(`Failed to send SMS: ${error.message}`, error.stack);

      throw new BadRequestException({
        success: false,
        error: error.message || 'Failed to send SMS',
      });
    }
  }

  async getMessageStatus(messageSid: string): Promise<{
    status: string;
    errorCode?: string;
    errorMessage?: string;
  }> {
    try {
      const message = await this.twilioClient.messages(messageSid).fetch();

      return {
        status: message.status,
        errorCode: message.errorCode ? String(message.errorCode) : undefined,
        errorMessage: message.errorMessage || undefined,
      };
    } catch (error) {
      this.logger.error(`Failed to get message status: ${error.message}`);
      throw new BadRequestException('Failed to get message status');
    }
  }
}
