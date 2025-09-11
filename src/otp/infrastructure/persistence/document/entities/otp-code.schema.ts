import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, now } from 'mongoose';
import { OtpPurpose } from '../../../../domain/otp';

export type OtpCodeSchemaDocument = HydratedDocument<OtpCodeSchemaClass>;

@Schema({ collection: 'otpcodes' })
export class OtpCodeSchemaClass {
  @Prop({
    type: String,
    required: false,
  })
  userId?: string;

  @Prop({
    type: String,
    required: true,
  })
  hashedCode: string;

  @Prop({
    type: String,
    enum: Object.values(OtpPurpose),
    default: OtpPurpose.PHONE_VERIFICATION,
  })
  purpose: string;

  @Prop({
    type: String,
    required: false,
  })
  phoneNumber?: string;

  @Prop({
    type: Boolean,
    default: false,
  })
  used: boolean;

  @Prop({
    default: now,
    type: Date,
  })
  createdAt: Date;

  @Prop({
    type: Date,
    expires: 1800, // TTL index - automatically delete after 30 minutes
  })
  expiresAt: Date;
}

export const OtpCodeSchema = SchemaFactory.createForClass(OtpCodeSchemaClass);

// Create indexes
OtpCodeSchema.index({ userId: 1, purpose: 1 });
OtpCodeSchema.index({ phoneNumber: 1, purpose: 1 }); // For phone-based OTP lookups
OtpCodeSchema.index({ createdAt: 1 });
OtpCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
