import { Injectable, Logger, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';

@Injectable()
export class S3StorageService implements OnModuleDestroy {
  private readonly logger = new Logger(S3StorageService.name);
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor() {
    const region = process.env.AWS_REGION || 'ap-south-1';
    this.bucket = (process.env.AWS_S3_BUCKET || '').trim();
    // AWS SDK uses the standard credential provider chain (environment,
    // shared credentials file, or an attached IAM role).
    this.client = new S3Client({ region });
  }

  onModuleDestroy(): void {
    this.client.destroy();
  }

  private getBucket(): string {
    if (!this.bucket) {
      throw new ServiceUnavailableException(
        'S3 storage is not configured. Set AWS_S3_BUCKET and AWS_REGION in backend/.env.',
      );
    }
    return this.bucket;
  }

  async putObject(key: string, body: Buffer, contentType: string): Promise<void> {
    await this.client.send(new PutObjectCommand({
      Bucket: this.getBucket(),
      Key: key,
      Body: body,
      ContentType: contentType,
      ServerSideEncryption: 'AES256',
    }));
  }

  async getObject(key: string): Promise<Buffer> {
    const result = await this.client.send(new GetObjectCommand({
      Bucket: this.getBucket(),
      Key: key,
    }));
    if (!result.Body) throw new Error(`S3 object ${key} returned an empty body.`);
    return Buffer.from(await result.Body.transformToByteArray());
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({
      Bucket: this.getBucket(),
      Key: key,
    }));
  }

  async deleteObjectBestEffort(key?: string | null): Promise<void> {
    if (!key) return;
    try {
      await this.deleteObject(key);
    } catch (error) {
      this.logger.error(`Could not delete S3 object ${key}.`, error instanceof Error ? error.stack : String(error));
    }
  }
}
