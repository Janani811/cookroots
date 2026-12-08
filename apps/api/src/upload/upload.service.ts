import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';

/**
 * Cloudinary public id from a delivery URL, e.g.
 * https://res.cloudinary.com/demo/image/upload/v1712/cookroots/abc.jpg → cookroots/abc.
 * Null for anything that isn't a Cloudinary upload URL.
 */
export function cloudinaryPublicId(url: string): string | null {
  const match =
    /res\.cloudinary\.com\/[^/]+\/image\/upload\/(?:[^/]*,[^/]*\/)*(?:v\d+\/)?(.+?)(?:\.[a-z0-9]+)?$/i.exec(
      url,
    );
  return match ? decodeURIComponent(match[1]) : null;
}

@Injectable()
export class UploadService {
  private readonly logger = new Logger(UploadService.name);

  constructor(config: ConfigService) {
    cloudinary.config({
      cloud_name: config.getOrThrow<string>('CLOUDINARY_CLOUD_NAME'),
      api_key: config.getOrThrow<string>('CLOUDINARY_API_KEY'),
      api_secret: config.getOrThrow<string>('CLOUDINARY_API_SECRET'),
    });
  }

  async uploadBuffer(
    buffer: Buffer,
    mimetype: string,
  ): Promise<{ url: string }> {
    const dataUri = `data:${mimetype};base64,${buffer.toString('base64')}`;
    const result = await cloudinary.uploader.upload(dataUri, {
      folder: 'cookroots',
      resource_type: 'image',
      // Cap stored dimensions and auto-compress to conserve the free-tier
      // storage/bandwidth credit pool — uploads are never stored larger
      // than this regardless of the original file's dimensions.
      transformation: [
        { width: 1600, height: 1600, crop: 'limit' },
        { quality: 'auto', fetch_format: 'auto' },
      ],
    });
    return { url: result.secure_url };
  }

  /**
   * Deletes uploaded images by their URLs (account deletion). Best effort:
   * logs and carries on, since the account itself is already gone.
   */
  async deleteByUrls(urls: (string | null | undefined)[]): Promise<void> {
    const ids = [
      ...new Set(
        urls
          .map((u) => (u ? cloudinaryPublicId(u) : null))
          .filter((id): id is string => !!id),
      ),
    ];
    for (let i = 0; i < ids.length; i += 100) {
      try {
        await cloudinary.api.delete_resources(ids.slice(i, i + 100), {
          resource_type: 'image',
        });
      } catch (err) {
        this.logger.warn(
          `Could not delete ${ids.slice(i, i + 100).length} images: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
  }
}
