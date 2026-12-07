import { useRef, useState, type ChangeEvent } from 'react';
import { showForm } from '@devvit/web/client';
import { MAX_PHOTO_ATTACHMENTS } from '@shared/types/sca.js';
import type { ApiErrorResponse, UploadPhotoResponse } from '@shared/types/api.js';
import { isValidPhotoUrl } from '@shared/domain/scaCalculator.js';
import { useI18n } from '../i18n/I18nContext.js';

interface PhotoAttachmentFieldProps {
  photos: string[];
  onChange: (nextPhotos: string[]) => void;
  helperText: string;
  disabled?: boolean;
  maxPhotos?: number;
}

const ACCEPTED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_DIMENSION_PX = 1400;

async function compressImageFileToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode error'));
      el.src = objectUrl;
    });

    const scale = Math.min(
      1,
      MAX_DIMENSION_PX / Math.max(img.naturalWidth || 1, img.naturalHeight || 1)
    );
    const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
    const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);
    return canvas.toDataURL('image/jpeg', 0.84);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function PhotoAttachmentField({
  photos,
  onChange,
  helperText,
  disabled = false,
  maxPhotos = MAX_PHOTO_ATTACHMENTS,
}: PhotoAttachmentFieldProps) {
  const { locale, t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const remaining = Math.max(0, maxPhotos - photos.length);

  const appendUrls = (urls: string[]) => {
    const next = [...photos];
    for (const raw of urls) {
      if (next.length >= maxPhotos) break;
      if (isValidPhotoUrl(raw)) {
        const clean = raw.trim();
        if (!next.includes(clean)) {
          next.push(clean);
        }
      }
    }
    onChange(next);
  };

  const handleAttachClick = async () => {
    if (disabled || uploading || remaining <= 0) return;
    setUploadError(null);

    // Primary path: Devvit native showForm image picker (reliable on iOS, Android & Desktop Reddit)
    try {
      const fields = Array.from({ length: remaining }, (_, idx) => ({
        type: 'image' as const,
        name: `photo_${idx + 1}`,
        label: t.ui.photos.modalFieldLabel(photos.length + idx + 1),
        required: false,
      }));

      const result = await showForm({
        title: t.ui.photos.modalTitle,
        description: t.ui.photos.modalDescription(remaining),
        fields,
        acceptLabel: t.ui.photos.modalSubmit,
        cancelLabel: t.ui.photos.modalCancel,
      });

      if (result.action === 'SUBMITTED' && result.values) {
        const collected: string[] = [];
        for (const value of Object.values(result.values)) {
          if (typeof value === 'string' && value.trim()) {
            collected.push(value.trim());
          }
        }
        if (collected.length > 0) {
          appendUrls(collected);
        }
      }
      return;
    } catch {
      // Outside Devvit runtime or if native form fails: fall back to standard file picker + /api/media/upload
      fileInputRef.current?.click();
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (selectedFiles.length === 0 || remaining <= 0) return;

    setUploadError(null);
    setUploading(true);
    try {
      const toProcess = selectedFiles.slice(0, remaining);
      const uploadedUrls: string[] = [];

      for (const file of toProcess) {
        if (!ACCEPTED_MIME_TYPES.has(file.type)) {
          throw new Error(t.ui.photos.invalidFileType);
        }
        const dataUrl = await compressImageFileToDataUrl(file);
        const res = await fetch('/api/media/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-App-Locale': locale,
          },
          body: JSON.stringify({ dataUrl }),
        });
        const data = (await res.json().catch(() => ({}))) as Partial<
          UploadPhotoResponse & ApiErrorResponse
        >;
        if (!res.ok || !data.mediaUrl) {
          throw new Error(data.error ?? t.ui.photos.uploadErrorFallback);
        }
        uploadedUrls.push(data.mediaUrl);
      }

      if (uploadedUrls.length > 0) {
        appendUrls(uploadedUrls);
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : t.ui.photos.uploadErrorFallback
      );
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = (index: number) => {
    setUploadError(null);
    onChange(photos.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="block text-xs font-semibold text-[#261710]">
            {t.ui.photos.sectionLabel}
          </span>
          <p className="text-[11px] text-[#6c584c]">{helperText}</p>
        </div>
        <span className="rounded-full bg-[#f4ece2] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#5d493e]">
          {t.ui.photos.countBadge(photos.length, maxPhotos)}
        </span>
      </div>

      {uploadError && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-900"
        >
          {uploadError}
        </div>
      )}

      {photos.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {photos.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className="relative overflow-hidden rounded-xl border border-[#dfd2c3] bg-[#faf6f1]"
            >
              <img
                src={url}
                alt={t.ui.photos.photoAlt(idx + 1)}
                loading="lazy"
                className="block aspect-square w-full object-cover"
              />
              <button
                type="button"
                disabled={disabled || uploading}
                onClick={() => handleRemove(idx)}
                aria-label={t.ui.photos.removePhotoAria(idx + 1)}
                className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#261710]/85 text-xs font-bold text-white shadow-xs hover:bg-red-700 disabled:opacity-40"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {remaining > 0 ? (
          <button
            type="button"
            disabled={disabled || uploading}
            onClick={() => void handleAttachClick()}
            className="min-h-[40px] rounded-xl border border-dashed border-[#b45309] bg-[#fef3e7]/60 px-3.5 py-2 text-xs font-bold text-[#9a4a16] hover:bg-[#fef3e7] disabled:opacity-50 transition-colors"
          >
            {uploading ? t.ui.photos.uploading : t.ui.photos.addButton}
          </button>
        ) : (
          <span className="text-[11px] font-medium text-[#6c584c]">
            {t.ui.photos.maxReached(maxPhotos)}
          </span>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => void handleFileChange(e)}
        className="visually-hidden"
      />
    </div>
  );
}
