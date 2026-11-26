import { z } from "zod";

export const storageScopes = ["circulars", "reports", "users"] as const;
export const storageScopeSchema = z.enum(storageScopes);
export type StorageScope = z.infer<typeof storageScopeSchema>;

const rawStoredFileSchema = z.object({
  id: z.string(),
  team_id: z.string(),
  uploaded_by_id: z.string(),
  filename: z.string(),
  content_type: z.string(),
  storage_scope: storageScopeSchema,
  object_key: z.string(),
  is_active: z.boolean(),
  size_bytes: z.number().nullable(),
  created_at: z.string(),
});

export const storedFileSchema = rawStoredFileSchema.transform((raw) => ({
  id: raw.id,
  teamId: raw.team_id,
  uploadedById: raw.uploaded_by_id,
  filename: raw.filename,
  contentType: raw.content_type,
  storageScope: raw.storage_scope,
  objectKey: raw.object_key,
  isActive: raw.is_active,
  sizeBytes: raw.size_bytes,
  createdAt: raw.created_at,
}));
export type StoredFile = z.infer<typeof storedFileSchema>;

export const uploadUrlResponseSchema = z
  .object({
    file_id: z.string(),
    object_key: z.string(),
    upload_url: z.url(),
  })
  .transform((raw) => ({
    fileId: raw.file_id,
    objectKey: raw.object_key,
    uploadUrl: raw.upload_url,
  }));
export type UploadUrlResponse = z.infer<typeof uploadUrlResponseSchema>;

export const downloadUrlResponseSchema = z
  .object({
    file_id: z.string(),
    download_url: z.url(),
  })
  .transform((raw) => ({
    fileId: raw.file_id,
    downloadUrl: raw.download_url,
  }));
export type DownloadUrlResponse = z.infer<typeof downloadUrlResponseSchema>;
