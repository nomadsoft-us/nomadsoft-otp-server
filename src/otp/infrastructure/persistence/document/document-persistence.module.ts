import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { OtpRepository } from '../otp.repository';
import { OtpDocumentRepository } from './repositories/otp.document.repository';
import { OtpCodeSchemaClass, OtpCodeSchema } from './entities/otp-code.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: OtpCodeSchemaClass.name, schema: OtpCodeSchema },
    ]),
  ],
  providers: [
    {
      provide: OtpRepository,
      useClass: OtpDocumentRepository,
    },
  ],
  exports: [OtpRepository],
})
export class DocumentOtpPersistenceModule {}
