// Ported from bakaloo-dashboard's src/services/uploads.service.ts (image
// upload subset only — bulkImportProducts/createManualOrder are unrelated
// product/order features, out of scope for the theme builder port).
import type { UploadedFile, UploadedImage, UploadedVideo } from '../types/upload.types';
import { sessionManager } from './sessionManager';
import { SESSION_EXPIRED_MESSAGE } from './apiClient';

const API_BASE_URL = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || (import.meta.env.PROD ? 'https://api.freshcuts.in' : 'http://localhost:4500')).replace('api.fc.opslin.com', 'api.freshcuts.in').replace(/\/$/, '');

type UploadProgressHandler = (progress: number) => void;

// XMLHttpRequest, not fetch, is used specifically here (and only here) —
// it's the only way to get real upload-progress events for onProgress,
// which fetch has no API for. Every other call in this app goes through
// apiClient's fetch-based methods; this mirrors apiClient's own auth-header
// logic rather than depending on it, since apiClient has no XHR path.
export function uploadViaXhr<T>(
  path: string,
  formData: FormData,
  onProgress?: UploadProgressHandler
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE_URL}${path}`);

    const token = sessionManager.getToken();
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    if (onProgress) {
      xhr.upload.onprogress = (event) => {
        if (!event.lengthComputable) return;
        onProgress(Math.round((event.loaded / event.total) * 100));
      };
    }

    xhr.onload = () => {
      // Same global rule as apiClient: a rejected token ends the session once.
      if (xhr.status === 401) {
        sessionManager.reportUnauthorized(token);
        reject(new Error(SESSION_EXPIRED_MESSAGE));
        return;
      }
      let body: any;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        reject(new Error(`Upload failed: HTTP ${xhr.status}`));
        return;
      }
      if (xhr.status >= 200 && xhr.status < 300 && body?.success) {
        resolve(body.data as T);
      } else {
        reject(new Error(body?.message || `Upload failed: HTTP ${xhr.status}`));
      }
    };
    xhr.onerror = () => reject(new Error('Upload failed: network error'));
    xhr.send(formData);
  });
}

/** Upload a single image to Cloudinary via backend */
export async function uploadImage(file: File, onProgress?: UploadProgressHandler): Promise<UploadedImage> {
  const formData = new FormData();
  formData.append('image', file);
  return uploadViaXhr<UploadedImage>('/api/v1/uploads/image', formData, onProgress);
}

export async function uploadFile(file: File, onProgress?: UploadProgressHandler): Promise<UploadedFile> {
  const formData = new FormData();
  formData.append('file', file);
  return uploadViaXhr<UploadedFile>('/api/v1/uploads/file', formData, onProgress);
}

/** Upload a procurement quality-evidence video to Cloudinary via backend. */
export async function uploadVideo(file: File, onProgress?: UploadProgressHandler): Promise<UploadedVideo> {
  const formData = new FormData();
  formData.append('video', file);
  return uploadViaXhr<UploadedVideo>('/api/v1/uploads/video', formData, onProgress);
}

/** Upload multiple images in one request (backend defaults them into the shared `products/` Cloudinary folder). */
export async function uploadMultipleImages(files: File[], onProgress?: UploadProgressHandler): Promise<UploadedImage[]> {
  const formData = new FormData();
  files.forEach((f) => formData.append('images', f));
  return uploadViaXhr<UploadedImage[]>('/api/v1/uploads/images', formData, onProgress);
}

/** Delete an uploaded image by publicId */
export async function deleteImage(publicId: string): Promise<null> {
  const { apiClient } = await import('./apiClient');
  const res = await apiClient.deleteWithBody<null>('/api/v1/uploads/image', { publicId });
  if (res.success) return res.data;
  throw new Error(res.message || 'Failed to delete image');
}
