import { Router, type NextFunction, type Response } from 'express'
import multer from 'multer'
import { isCustomerUploadFolder, MAX_IMAGE_BYTES } from '@repo/shared'
import {
  requireAdminAuth,
  requireAnyAuth,
  type AuthenticatedRequest,
} from '../../core/middlewares/authGuard'
import { rateLimit } from '../../core/middlewares/rateLimit'
import { validate } from '../../core/middlewares/validate'
import { uploadSingleImage } from './upload.controller'
import { uploadQuerySchema } from './upload.schema'
import { AppError } from '../../core/http/AppError'

const router = Router()

// Multer storage configuration (in-memory)
const storage = multer.memoryStorage()

// File filter to restrict uploads to images only
const fileFilter = (
  req: Express.Request,
  file: Express.Multer.File,
  callback: multer.FileFilterCallback
) => {
  if (file.mimetype.startsWith('image/')) {
    callback(null, true)
  } else {
    callback(new AppError(400, 'ONLY_IMAGE_FILES_ALLOWED'))
  }
}

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_IMAGE_BYTES,
  },
})

/**
 * @openapi
 * /api/upload:
 *   post:
 *     summary: Upload Single Image
 *     description: Uploads an image to Cloudinary (Max 5MB). Requires customer or admin authentication. Folder `products` stores WebP and rejects non-portrait images with IMAGE_RATIO_INVALID (400).
 *     tags:
 *       - Upload
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: folder
 *         schema:
 *           type: string
 *           enum: [avatars, products, materials, articles, size-charts, attributes, general, reviews, support, tailoring]
 *           default: general
 *         description: Target Cloudinary folder name (khách hàng chỉ dùng được avatars, reviews; các thư mục còn lại bắt buộc phiên quản trị)
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - image
 *             properties:
 *               image:
 *                 type: string
 *                 format: binary
 *                 description: Image file to upload
 *     responses:
 *       200:
 *         description: Image uploaded successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 statusCode:
 *                   type: integer
 *                   example: 200
 *                 message:
 *                   type: string
 *                   example: UPLOAD_SUCCESS
 *                 data:
 *                   type: object
 *                   properties:
 *                     url:
 *                       type: string
 *                       example: "https://res.cloudinary.com/.../image.jpg"
 *                     publicId:
 *                       type: string
 *                       example: "general/xyz123"
 *       400:
 *         description: Bad request (IMAGE_FILE_REQUIRED or ONLY_IMAGE_FILES_ALLOWED)
 *       401:
 *         description: Unauthorized (AUTHENTICATION_TOKEN_REQUIRED hoặc SESSION_EXPIRED_OR_REVOKED)
 *       403:
 *         description: Forbidden (INSUFFICIENT_PERMISSIONS)
 */
function requireUploadAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const folder = typeof req.query.folder === 'string' ? req.query.folder : 'general'
  if (isCustomerUploadFolder(folder)) {
    void requireAnyAuth(req, res, next)
    return
  }
  // Thư mục quản trị bắt buộc phiên admin_token còn hiệu lực trong DB (chặn cả CUSTOMER lẫn nhân viên đã bị khóa)
  void requireAdminAuth(req, res, next)
}

router.post(
  '/',
  validate(uploadQuerySchema),
  rateLimit({ name: 'upload-image', max: 30, windowSec: 600 }),
  requireUploadAuth,
  upload.single('image'),
  uploadSingleImage
)

export default router
