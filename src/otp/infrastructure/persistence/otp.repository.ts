import { Otp, OtpPurpose } from '../../domain/otp';
import { NullableType } from '../../../utils/types/nullable.type';

export abstract class OtpRepository {
  abstract create(data: Omit<Otp, 'id'>): Promise<Otp>;

  abstract findByUserAndPurpose(
    userId: string,
    purpose: OtpPurpose,
    unused?: boolean,
  ): Promise<NullableType<Otp>>;

  abstract findByPhoneAndPurpose(
    phoneNumber: string,
    purpose: OtpPurpose,
    unused?: boolean,
  ): Promise<NullableType<Otp>>;

  abstract findById(id: Otp['id']): Promise<NullableType<Otp>>;

  abstract markAsUsed(id: Otp['id']): Promise<void>;

  abstract invalidateUserOtps(
    userId: string,
    purpose: OtpPurpose,
  ): Promise<void>;

  abstract invalidatePhoneOtps(
    phoneNumber: string,
    purpose: OtpPurpose,
  ): Promise<void>;

  abstract deleteExpired(): Promise<number>;
}
