import { Module } from '@nestjs/common';
import { IdentityVerificationService } from './identity-verification.service';
import { FilesModule } from '../files/files.module';

@Module({
  imports: [FilesModule],
  providers: [IdentityVerificationService],
  exports: [IdentityVerificationService],
})
export class IdentityVerificationModule {}
