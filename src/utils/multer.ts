import multer, { FileFilterCallback } from 'multer';
import { Request } from 'express';
import { AppError } from './appError';

// File size limits
const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE || '10485760'); // 10MB default
const MAX_VIDEO_SIZE = 52428800; // 50MB for videos

// Allowed MIME types
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/x-msvideo'];

// Memory storage for Cloudinary upload
const storage = multer.memoryStorage();

// File filter for images
const imageFileFilter = (req: Request, file: Express.Multer.File, cb: FileFilterCallback): void => {
  if (ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new AppError('Only JPEG, JPG, PNG, and WebP images are allowed', 400));
  }
};

// File filter for videos
const videoFileFilter = (req: Request, file: Express.Multer.File, cb: FileFilterCallback): void => {
  if (ALLOWED_VIDEO_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new AppError('Only MP4, MOV, and AVI videos are allowed', 400));
  }
};

// File filter for both images and videos
const mediaFileFilter = (req: Request, file: Express.Multer.File, cb: FileFilterCallback): void => {
  const isImage = ALLOWED_IMAGE_TYPES.includes(file.mimetype);
  const isVideo = ALLOWED_VIDEO_TYPES.includes(file.mimetype);
  
  if (isImage || isVideo) {
    cb(null, true);
  } else {
    cb(new AppError('Only images (JPEG, PNG, WebP) and videos (MP4, MOV, AVI) are allowed', 400));
  }
};

// Multer configuration for images
export const uploadImages = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE
  },
  fileFilter: imageFileFilter
});

// Multer configuration for videos
export const uploadVideo = multer({
  storage,
  limits: {
    fileSize: MAX_VIDEO_SIZE
  },
  fileFilter: videoFileFilter
});

// Multer configuration for mixed media (images and video)
export const uploadMedia = multer({
  storage,
  limits: {
    fileSize: MAX_VIDEO_SIZE // Use larger limit to accommodate videos
  },
  fileFilter: mediaFileFilter
});
