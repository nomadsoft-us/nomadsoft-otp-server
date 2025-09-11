import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Otp, OtpPurpose } from '../../../../domain/otp';
import { NullableType } from '../../../../../utils/types/nullable.type';
import { OtpRepository } from '../../otp.repository';
import {
  OtpCodeSchemaClass,
  OtpCodeSchemaDocument,
} from '../entities/otp-code.schema';
import { OtpMapper } from '../mappers/otp.mapper';

@Injectable()
export class OtpDocumentRepository implements OtpRepository {
  constructor(
    @InjectModel(OtpCodeSchemaClass.name)
    private readonly otpModel: Model<OtpCodeSchemaDocument>,
  ) {}

  async create(data: Omit<Otp, 'id'>): Promise<Otp> {
    const persistenceModel = OtpMapper.toPersistence(data as Otp);
    const createdEntity = new this.otpModel(persistenceModel);
    const savedEntity = await createdEntity.save();
    return OtpMapper.toDomain({
      ...savedEntity.toObject(),
      _id: savedEntity._id.toString(),
    });
  }

  async findByUserAndPurpose(
    userId: string,
    purpose: OtpPurpose,
    unused = true,
  ): Promise<NullableType<Otp>> {
    const query: any = { userId, purpose };
    if (unused) {
      query.used = false;
    }

    const entity = await this.otpModel
      .findOne(query)
      .sort({ createdAt: -1 })
      .exec();

    return entity
      ? OtpMapper.toDomain({
          ...entity.toObject(),
          _id: entity._id.toString(),
        })
      : null;
  }

  async findById(id: string): Promise<NullableType<Otp>> {
    const entity = await this.otpModel.findById(id).exec();
    return entity
      ? OtpMapper.toDomain({
          ...entity.toObject(),
          _id: entity._id.toString(),
        })
      : null;
  }

  async markAsUsed(id: string): Promise<void> {
    await this.otpModel.findByIdAndUpdate(id, { used: true }).exec();
  }

  async findByPhoneAndPurpose(
    phoneNumber: string,
    purpose: OtpPurpose,
    unused = true,
  ): Promise<NullableType<Otp>> {
    const query: any = { phoneNumber, purpose };
    if (unused) {
      query.used = false;
    }

    const entity = await this.otpModel
      .findOne(query)
      .sort({ createdAt: -1 })
      .exec();

    return entity
      ? OtpMapper.toDomain({
          ...entity.toObject(),
          _id: entity._id.toString(),
        })
      : null;
  }

  async invalidateUserOtps(userId: string, purpose: OtpPurpose): Promise<void> {
    await this.otpModel
      .updateMany(
        {
          userId,
          purpose,
          used: false,
        },
        {
          $set: { used: true },
        },
      )
      .exec();
  }

  async invalidatePhoneOtps(
    phoneNumber: string,
    purpose: OtpPurpose,
  ): Promise<void> {
    await this.otpModel
      .updateMany(
        {
          phoneNumber,
          purpose,
          used: false,
        },
        {
          $set: { used: true },
        },
      )
      .exec();
  }

  async deleteExpired(): Promise<number> {
    const now = new Date();
    const result = await this.otpModel
      .deleteMany({
        expiresAt: { $lt: now },
      })
      .exec();
    return result.deletedCount || 0;
  }
}
