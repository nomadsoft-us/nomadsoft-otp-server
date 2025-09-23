import {
  Injectable,
  UnprocessableEntityException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { TextractClient, AnalyzeIDCommand } from '@aws-sdk/client-textract';
import {
  RekognitionClient,
  CompareFacesCommand,
} from '@aws-sdk/client-rekognition';
import { ConfigService } from '@nestjs/config';
import { AllConfigType } from '../config/config.type';
import { FilesService } from '../files/files.service';

export interface ExtractedIDData {
  firstName: string | null;
  lastName: string | null;
  dateOfBirth: string | null;
  documentNumber: string | null;
  expirationDate: string | null;
  mrzCode: string | null;
  stateOfIssue: string | null;
  confidence: {
    firstName: number | null;
    lastName: number | null;
  };
}

export interface FaceComparisonResult {
  result: 'APPROVED' | 'REJECTED';
  confidence: number;
  similarity: number;
  faceMatches: number;
  details: {
    sourceImageHasFace: boolean;
    targetImageHasFace: boolean;
    unmatchedFaces: number;
  };
}

export interface IdentityVerificationResult {
  approved: boolean;
  similarity: number;
  extractedData?: ExtractedIDData;
  reason: string;
}

@Injectable()
export class IdentityVerificationService {
  private textractClient: TextractClient;
  private rekognitionClient: RekognitionClient;
  private readonly SIMILARITY_THRESHOLD = 95; // User requested 95%

  constructor(
    private configService: ConfigService<AllConfigType>,
    private filesService: FilesService,
  ) {
    const region = this.configService.getOrThrow('file.awsS3Region', {
      infer: true,
    });
    const accessKeyId = this.configService.getOrThrow('file.accessKeyId', {
      infer: true,
    });
    const secretAccessKey = this.configService.getOrThrow(
      'file.secretAccessKey',
      { infer: true },
    );

    this.textractClient = new TextractClient({
      region,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });

    this.rekognitionClient = new RekognitionClient({
      region,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
  }

  async verifyIdentity(
    idDocumentId: string,
    selfieId: string,
  ): Promise<IdentityVerificationResult> {
    try {
      // Step 1: Retrieve file metadata from database
      const idDocument = await this.filesService.findById(idDocumentId);
      const selfie = await this.filesService.findById(selfieId);

      if (!idDocument || !selfie) {
        throw new NotFoundException('File not found');
      }

      // Step 2: Compare faces first (to avoid wasted Textract calls if face doesn't match)
      const faceComparison = await this.compareFaces(
        idDocument.path,
        selfie.path,
      );

      if (faceComparison.result === 'REJECTED') {
        return {
          approved: false,
          similarity: faceComparison.similarity,
          reason: `Face comparison failed. Similarity: ${faceComparison.similarity.toFixed(2)}% (required: ${this.SIMILARITY_THRESHOLD}%)`,
        };
      }

      // Step 3: Extract names from ID if face comparison passed
      const extractedData = await this.extractIDData(idDocument.path);

      if (!extractedData.firstName || !extractedData.lastName) {
        return {
          approved: false,
          similarity: faceComparison.similarity,
          extractedData,
          reason: 'Could not extract first name and last name from ID document',
        };
      } else if (!extractedData.expirationDate) {
        return {
          approved: false,
          similarity: faceComparison.similarity,
          extractedData,
          reason: 'Could not find Expiration Date',
        };
      } else if (!extractedData.dateOfBirth) {
        return {
          approved: false,
          similarity: faceComparison.similarity,
          extractedData,
          reason: 'Could not find Date of Birth',
        };
      } else if (!extractedData.documentNumber) {
        return {
          approved: false,
          similarity: faceComparison.similarity,
          extractedData,
          reason: 'Could not find Document Number',
        };
      } else if (!extractedData.mrzCode && !extractedData.stateOfIssue) {
        return {
          approved: false,
          similarity: faceComparison.similarity,
          extractedData,
          reason: 'Must be a US Drivers License or Passport',
        };
      }

      return {
        approved: true,
        similarity: faceComparison.similarity,
        extractedData,
        reason: 'Identity verification successful',
      };
    } catch (error: any) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      throw new UnprocessableEntityException({
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        errors: {
          verification: `identityVerificationFailed: ${error.message}`,
        },
      });
    }
  }

  private async compareFaces(
    idDocumentS3Key: string,
    selfieS3Key: string,
  ): Promise<FaceComparisonResult> {
    try {
      const bucket = this.configService.getOrThrow('file.awsDefaultS3Bucket', {
        infer: true,
      });

      // Call Rekognition CompareFaces with S3 objects directly
      const command = new CompareFacesCommand({
        SourceImage: {
          S3Object: {
            Bucket: bucket,
            Name: idDocumentS3Key,
          },
        },
        TargetImage: {
          S3Object: {
            Bucket: bucket,
            Name: selfieS3Key,
          },
        },
        SimilarityThreshold: this.SIMILARITY_THRESHOLD,
      });

      const response = await this.rekognitionClient.send(command);

      // Process results
      const faceMatches = response.FaceMatches || [];
      const hasMatch = faceMatches.length > 0;
      const similarity = hasMatch ? faceMatches[0].Similarity || 0 : 0;
      const confidence = hasMatch ? faceMatches[0].Face?.Confidence || 0 : 0;

      return {
        result: hasMatch ? 'APPROVED' : 'REJECTED',
        confidence,
        similarity,
        faceMatches: faceMatches.length,
        details: {
          sourceImageHasFace: !!response.SourceImageFace,
          targetImageHasFace:
            faceMatches.length > 0 ||
            (response.UnmatchedFaces?.length || 0) > 0,
          unmatchedFaces: response.UnmatchedFaces?.length || 0,
        },
      };
    } catch (error: any) {
      throw new Error(`Face comparison failed: ${error.message}`);
    }
  }

  private findField(
    response: any,
    fieldType: string,
  ): { value: string | null; confidence: number | null } {
    if (!response.IdentityDocuments?.[0]?.IdentityDocumentFields) {
      return { value: null, confidence: null };
    }

    const field = response.IdentityDocuments[0].IdentityDocumentFields.find(
      (field: any) => field.Type?.Text === fieldType,
    );

    return {
      value: field?.ValueDetection?.Text || null,
      confidence: field?.ValueDetection?.Confidence || null,
    };
  }

  private toTitleCase(str: string | null): string | null {
    if (!str) return null;
    return str
      .toLowerCase()
      .split(' ')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  private async extractIDData(s3Key: string): Promise<ExtractedIDData> {
    try {
      const bucket = this.configService.getOrThrow('file.awsDefaultS3Bucket', {
        infer: true,
      });

      // Call Textract AnalyzeID with S3 object directly
      const command = new AnalyzeIDCommand({
        DocumentPages: [
          {
            S3Object: {
              Bucket: bucket,
              Name: s3Key,
            },
          },
        ],
      });

      const response = await this.textractClient.send(command);

      // Extract first name and last name
      const firstName = this.findField(response, 'FIRST_NAME');
      const lastName = this.findField(response, 'LAST_NAME');
      const dateOfBirth = this.findField(response, 'DATE_OF_BIRTH');
      const documentNumber = this.findField(response, 'DOCUMENT_NUMBER');
      const expirationDate = this.findField(response, 'EXPIRATION_DATE');
      const stateOfIssue = this.findField(response, 'STATE_NAME');
      const mrzCode = this.findField(response, 'MRZ_CODE');

      return {
        firstName: this.toTitleCase(firstName.value),
        lastName: this.toTitleCase(lastName.value),
        dateOfBirth: dateOfBirth.value,
        documentNumber: documentNumber.value,
        expirationDate: expirationDate.value,
        mrzCode: mrzCode.value,
        stateOfIssue: stateOfIssue.value,
        confidence: {
          firstName: firstName.confidence,
          lastName: lastName.confidence,
        },
      };
    } catch (error) {
      throw new Error(`ID data extraction failed: ${error.message}`);
    }
  }
}
