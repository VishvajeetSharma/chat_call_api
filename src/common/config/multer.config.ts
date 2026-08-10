import { BadRequestException } from '@nestjs/common';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import { Request } from 'express';

const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Builds a MulterModuleOptions-compatible options object that stores files on disk
 * under `uploads/<subfolder>`, with a random filename to avoid collisions/overwrites.
 *
 * Usage: @UseInterceptors(FileInterceptor('profile_picture', imageUploadOptions('profile-pictures')))
 */
export function imageUploadOptions(subfolder: string) {
  const destination = join(process.cwd(), 'uploads', subfolder);

  // Ensure the destination folder exists before multer tries to write into it.
  if (!fs.existsSync(destination)) {
    fs.mkdirSync(destination, { recursive: true });
  }

  return {
    storage: diskStorage({
      destination,
      filename: (_req: Request, file: Express.Multer.File, callback) => {
        const uniqueName = `${randomUUID()}${extname(file.originalname).toLowerCase()}`;
        callback(null, uniqueName);
      },
    }),
    fileFilter: (_req: Request, file: Express.Multer.File, callback) => {
      if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.mimetype)) {
        return callback(
          new BadRequestException(
            `Invalid file type "${file.mimetype}". Allowed types: ${ALLOWED_IMAGE_MIME_TYPES.join(', ')}`,
          ),
          false,
        );
      }
      callback(null, true);
    },
    limits: {
      fileSize: MAX_FILE_SIZE_BYTES,
    },
  };
}

/**
 * Turns a stored filename (as saved by multer) into a public, servable URL path.
 * Kept in one place so the "uploads" URL scheme can change without touching call sites.
 */
export function buildFileUrl(subfolder: string, filename: string): string {
  return `/uploads/${subfolder}/${filename}`;
}
