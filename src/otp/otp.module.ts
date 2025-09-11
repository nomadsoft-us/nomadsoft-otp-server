import { Module } from '@nestjs/common';
import { OtpService } from './otp.service';
import { OtpController } from './otp.controller';
import { SmsModule } from '../sms/sms.module';
import { UsersModule } from '../users/users.module';
import { DocumentOtpPersistenceModule } from './infrastructure/persistence/document/document-persistence.module';
import databaseConfig from '../database/config/database.config';
import { DatabaseConfig } from '../database/config/database-config.type';

const infrastructurePersistenceModule = (databaseConfig() as DatabaseConfig)
  .isDocumentDatabase
  ? DocumentOtpPersistenceModule
  : DocumentOtpPersistenceModule; // For now, only document database is implemented

@Module({
  imports: [infrastructurePersistenceModule, SmsModule, UsersModule],
  controllers: [OtpController],
  providers: [OtpService],
  exports: [OtpService],
})
export class OtpModule {}
