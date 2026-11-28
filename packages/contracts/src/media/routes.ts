import { defineRoute } from '../common/route';
import { CreateUploadRequestSchema, CreateUploadResponseSchema, MediaAssetSchema } from './media.schema';

/**
 * Upload flow (any signed-in user):
 *   1. createUpload → get an uploadUrl
 *   2. browser PUTs the file to uploadUrl
 *   3. completeUpload → the API checks the file arrived and is within limits
 *   4. attach the assetId where it's used (e.g. teacherRoutes.setPhoto)
 */
export const mediaRoutes = {
  createUpload: defineRoute({ method: 'POST', path: '/media/uploads', body: CreateUploadRequestSchema, response: CreateUploadResponseSchema, auth: 'session' }),
  completeUpload: defineRoute({ method: 'POST', path: '/media/uploads/:assetId/complete', response: MediaAssetSchema, auth: 'session' }),
};
