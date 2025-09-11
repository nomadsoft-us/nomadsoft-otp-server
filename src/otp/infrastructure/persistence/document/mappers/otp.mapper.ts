import { Otp, OtpPurpose } from '../../../../domain/otp';
import { OtpCodeSchemaClass } from '../entities/otp-code.schema';

export class OtpMapper {
  public static toDomain(raw: OtpCodeSchemaClass & { _id: string }): Otp {
    const domainEntity = new Otp();
    domainEntity.id = raw._id;
    domainEntity.userId = raw.userId;
    domainEntity.hashedCode = raw.hashedCode;
    domainEntity.purpose = raw.purpose as OtpPurpose;
    domainEntity.phoneNumber = raw.phoneNumber;
    domainEntity.used = raw.used;
    domainEntity.createdAt = raw.createdAt;
    domainEntity.expiresAt = raw.expiresAt;

    return domainEntity;
  }

  public static toPersistence(domainEntity: Otp): OtpCodeSchemaClass {
    const persistenceEntity = new OtpCodeSchemaClass();
    if (domainEntity.userId) {
      persistenceEntity.userId = domainEntity.userId;
    }
    persistenceEntity.hashedCode = domainEntity.hashedCode;
    persistenceEntity.purpose = domainEntity.purpose;
    persistenceEntity.phoneNumber = domainEntity.phoneNumber;
    persistenceEntity.used = domainEntity.used;
    persistenceEntity.createdAt = domainEntity.createdAt;
    persistenceEntity.expiresAt = domainEntity.expiresAt;

    return persistenceEntity;
  }
}
