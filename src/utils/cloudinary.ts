import { v2 as cloudinary } from 'cloudinary';
import { AppError } from './appError';

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

export interface UploadResult {
  url: string;
  publicId: string;
}

/**
 * Upload image to Cloudinary
 */
export const uploadImage = async (
  fileBuffer: Buffer,
  folder: string = 'pasubazar/listings'
): Promise<UploadResult> => {
  try {
    return new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'image',
          transformation: [
            { width: 1200, height: 900, crop: 'limit' },
            { quality: 'auto:good' },
            { fetch_format: 'auto' }
          ]
        },
        (error, result) => {
          if (error) {
            reject(new AppError('Failed to upload image', 500));
          } else if (result) {
            resolve({
              url: result.secure_url,
              publicId: result.public_id
            });
          }
        }
      ).end(fileBuffer);
    });
  } catch (error) {
    throw new AppError('Image upload failed', 500);
  }
};

/**
 * Upload video to Cloudinary
 */
export const uploadVideo = async (
  fileBuffer: Buffer,
  folder: string = 'pasubazar/videos'
): Promise<UploadResult> => {
  try {
    return new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'video',
          transformation: [
            { width: 1280, height: 720, crop: 'limit' },
            { quality: 'auto:good' }
          ],
          eager: [
            { streaming_profile: 'hd', format: 'mp4' }
          ]
        },
        (error, result) => {
          if (error) {
            reject(new AppError('Failed to upload video', 500));
          } else if (result) {
            resolve({
              url: result.secure_url,
              publicId: result.public_id
            });
          }
        }
      ).end(fileBuffer);
    });
  } catch (error) {
    throw new AppError('Video upload failed', 500);
  }
};

/**
 * Delete file from Cloudinary
 */
export const deleteFile = async (publicId: string, resourceType: 'image' | 'video' = 'image'): Promise<void> => {
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
  } catch (error) {
    throw new AppError('Failed to delete file', 500);
  }
};

/**
 * Extract public ID from Cloudinary URL
 */
export const extractPublicId = (url: string): string => {
  const parts = url.split('/');
  const fileWithExtension = parts[parts.length - 1];
  const publicIdParts = parts.slice(parts.indexOf('pasubazar'));
  publicIdParts[publicIdParts.length - 1] = fileWithExtension.split('.')[0];
  return publicIdParts.join('/');
};

export default cloudinary;
