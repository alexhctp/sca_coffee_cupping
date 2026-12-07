import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nContext.js';

interface PhotoGalleryProps {
  photos?: string[];
  compact?: boolean;
}

export function PhotoGallery({ photos, compact = false }: PhotoGalleryProps) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (activeIndex !== null && !dialog.open) {
      try {
        dialog.showModal();
      } catch {
        // Fallback when showModal is unsupported
      }
    } else if (activeIndex === null && dialog.open) {
      dialog.close();
    }
  }, [activeIndex]);

  if (!photos || photos.length === 0) {
    return null;
  }

  const currentUrl =
    activeIndex !== null ? (photos[activeIndex] ?? null) : null;

  return (
    <>
      <div
        className={`grid gap-1.5 ${
          compact
            ? 'grid-cols-4'
            : photos.length === 1
              ? 'grid-cols-2 sm:grid-cols-3'
              : 'grid-cols-2 sm:grid-cols-4'
        }`}
      >
        {photos.map((url, idx) => (
          <button
            key={`${url}-${idx}`}
            type="button"
            onClick={() => setActiveIndex(idx)}
            aria-label={t.ui.photos.openPhotoAria(idx + 1)}
            className="group relative overflow-hidden rounded-xl border border-[#e7ddd2] bg-[#faf6f1] focus-visible:ring-2 focus-visible:ring-[#9a4a16]"
          >
            <img
              src={url}
              alt={t.ui.photos.photoAlt(idx + 1)}
              loading="lazy"
              className="block aspect-square w-full object-cover transition-transform duration-200 group-hover:scale-105"
            />
          </button>
        ))}
      </div>

      <dialog
        ref={dialogRef}
        onClose={() => setActiveIndex(null)}
        onClick={(e) => {
          if (e.target === dialogRef.current) {
            setActiveIndex(null);
          }
        }}
        className="sca-lightbox m-auto max-h-[92dvb] max-w-[min(94dvw,44rem)] rounded-2xl border border-[#e7ddd2] bg-[#1c120c] p-3 text-[#faf6f1] shadow-2xl"
      >
        {currentUrl && activeIndex !== null && (
          <div className="flex flex-col items-center gap-2.5">
            <div className="flex w-full items-center justify-between gap-2">
              <span className="text-xs font-semibold tabular-nums text-amber-100/90">
                {activeIndex + 1} / {photos.length}
              </span>
              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                aria-label={t.ui.photos.lightboxCloseAria}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-sm font-bold text-white hover:bg-white/20"
              >
                ×
              </button>
            </div>

            <img
              src={currentUrl}
              alt={t.ui.photos.photoAlt(activeIndex + 1)}
              className="block max-h-[70dvb] max-w-full rounded-xl object-contain"
            />

            {photos.length > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label={t.ui.photos.lightboxPrevAria}
                  onClick={() =>
                    setActiveIndex((prev) =>
                      prev === null
                        ? 0
                        : (prev - 1 + photos.length) % photos.length
                    )
                  }
                  className="min-h-[38px] min-w-[44px] rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-sm font-bold text-white hover:bg-white/20"
                >
                  ‹
                </button>
                <button
                  type="button"
                  aria-label={t.ui.photos.lightboxNextAria}
                  onClick={() =>
                    setActiveIndex((prev) =>
                      prev === null ? 0 : (prev + 1) % photos.length
                    )
                  }
                  className="min-h-[38px] min-w-[44px] rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-sm font-bold text-white hover:bg-white/20"
                >
                  ›
                </button>
              </div>
            )}
          </div>
        )}
      </dialog>
    </>
  );
}
