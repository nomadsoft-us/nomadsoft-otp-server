import { registerAs } from '@nestjs/config';
import { IsString, IsNotEmpty, Matches } from 'class-validator';
import validateConfig from '../../utils/validate-config';
import { SmsConfig } from './sms-config.type';

class EnvironmentVariablesValidator {
  @IsString()
  @IsNotEmpty()
  TWILIO_ACCOUNT_SID: string;

  @IsString()
  @IsNotEmpty()
  TWILIO_AUTH_TOKEN: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^\+1[0-9]{10}$/, {
    message: 'TWILIO_TOLL_FREE_NUMBER must be in +1XXXXXXXXXX format',
  })
  TWILIO_TOLL_FREE_NUMBER: string;
}

export default registerAs<SmsConfig>('sms', () => {
  validateConfig(process.env, EnvironmentVariablesValidator);

  return {
    twilioAccountSid: process.env.TWILIO_ACCOUNT_SID ?? '',
    twilioAuthToken: process.env.TWILIO_AUTH_TOKEN ?? '',
    twilioPhoneNumber: process.env.TWILIO_TOLL_FREE_NUMBER ?? '',
  };
});
