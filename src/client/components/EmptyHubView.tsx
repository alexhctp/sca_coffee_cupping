import { useState, type MouseEvent } from 'react';
import {
  getProcessLabel,
  type RecentCoffeeSummary,
} from '@shared/types/sca.js';
import { formatScore } from '@shared/domain/scaCalculator.js';
import { useI18n } from '../i18n/I18nContext.js';
import { safeNavigateTo } from '../hooks/useCoffeePost.js';
import { LanguageSelector } from './LanguageSelector.js';
import { ScaClassificationBadge } from './ScaClassificationBadge.js';

interface EmptyHubViewProps {
  recentCoffees: RecentCoffeeSummary[];
  webViewMode: 'inline' | 'expanded';
  onStartCreateCoffee: (e: MouseEvent<HTMLButtonElement>) => void;
  onToggleExpand: (e: MouseEvent<HTMLButtonElement>) => void;
}

const INLINE_PAGE_SIZE = 2;

export function EmptyHubView({
  recentCoffees,
  webViewMode,
  onStartCreateCoffee,
  onToggleExpand,
}: EmptyHubViewProps) {
  const { locale, t } = useI18n();
  const [page, setPage] = useState(0);

  const isInline = webViewMode === 'inline';
  const totalPages = Math.max(
    1,
    Math.ceil(recentCoffees.length / INLINE_PAGE_SIZE)
  );
  const safePage = Math.min(page, totalPages - 1);
  const visibleCoffees = isInline
    ? recentCoffees.slice(
        safePage * INLINE_PAGE_SIZE,
        safePage * INLINE_PAGE_SIZE + INLINE_PAGE_SIZE
      )
    : recentCoffees;

  return (
    <div className={isInline ? 'space-y-2.5' : 'space-y-4'}>
      <section
        className={`rounded-2xl border border-[#e7ddd2] bg-white shadow-xs ${
          isInline ? 'p-3.5' : 'p-5'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#9a4a16]">
            {t.ui.hub.protocolBadge}
          </div>
          <div className="flex items-center gap-1.5">
            <LanguageSelector />
            <button
              type="button"
              onClick={onToggleExpand}
              className="min-h-[34px] rounded-lg border border-[#dfd2c3] bg-[#faf6f1] px-2.5 py-1 text-xs font-medium text-[#4a3428] hover:bg-[#f2e8dc] transition-colors"
            >
              {webViewMode === 'expanded'
                ? t.ui.common.collapse
                : t.ui.common.fullscreen}
            </button>
          </div>
        </div>

        <h1
          className={`mt-1 font-extrabold text-[#261710] ${
            isInline ? 'text-base sm:text-lg leading-snug' : 'text-xl'
          }`}
        >
          {t.ui.hub.title}
        </h1>
        <p
          className={`mt-1 text-[#5d493e] ${
            isInline ? 'line-clamp-2 text-xs' : 'text-sm'
          }`}
        >
          {t.ui.hub.description}
        </p>

        <div className={`${isInline ? 'mt-2.5' : 'mt-4'} flex flex-wrap gap-2`}>
          <button
            type="button"
            onClick={onStartCreateCoffee}
            className="min-h-[42px] rounded-xl bg-[#9a4a16] px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-[#7f3b10] transition-colors"
          >
            {t.ui.hub.createButton}
          </button>
        </div>

        <div
          className={`${
            isInline ? 'mt-2.5 grid-cols-4 gap-1.5' : 'mt-4 grid-cols-2 sm:grid-cols-4 gap-2'
          } grid text-center text-[10px] sm:text-[11px]`}
        >
          <div className="rounded-xl bg-stone-100 px-1.5 py-1.5 text-stone-800">
            <div className="font-bold">&lt; 80</div>
            <div className="truncate">{t.domain.classifications.not_specialty}</div>
          </div>
          <div className="rounded-xl bg-amber-50 px-1.5 py-1.5 text-amber-900">
            <div className="font-bold">80–84.99</div>
            <div className="truncate">{t.domain.classifications.very_good}</div>
          </div>
          <div className="rounded-xl bg-emerald-50 px-1.5 py-1.5 text-emerald-900">
            <div className="font-bold">85–89.99</div>
            <div className="truncate">{t.domain.classifications.excellent}</div>
          </div>
          <div className="rounded-xl bg-purple-50 px-1.5 py-1.5 text-purple-900">
            <div className="font-bold">90–100</div>
            <div className="truncate">{t.domain.classifications.outstanding}</div>
          </div>
        </div>
      </section>

      {recentCoffees.length > 0 && (
        <section className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[11px] font-bold uppercase tracking-wide text-[#7a6457]">
              {t.ui.hub.recentCoffeesTitle}
            </h2>

            {isInline && (
              <div className="flex items-center gap-1.5">
                {totalPages > 1 && (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      disabled={safePage === 0}
                      aria-label={t.ui.hub.prevPageAria}
                      onClick={() => setPage((p) => Math.max(0, p - 1))}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#dfd2c3] bg-white text-xs font-bold text-[#3d271d] hover:bg-[#f2e8dc] disabled:opacity-40"
                    >
                      ‹
                    </button>
                    <span className="min-w-[36px] text-center text-[11px] font-semibold tabular-nums text-[#6c584c]">
                      {t.ui.hub.pageIndicator(safePage + 1, totalPages)}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages - 1}
                      aria-label={t.ui.hub.nextPageAria}
                      onClick={() =>
                        setPage((p) => Math.min(totalPages - 1, p + 1))
                      }
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#dfd2c3] bg-white text-xs font-bold text-[#3d271d] hover:bg-[#f2e8dc] disabled:opacity-40"
                    >
                      ›
                    </button>
                  </div>
                )}
                {recentCoffees.length > INLINE_PAGE_SIZE && (
                  <button
                    type="button"
                    onClick={onToggleExpand}
                    className="min-h-[28px] rounded-lg border border-[#dfd2c3] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#9a4a16] hover:bg-[#fef3e7]"
                  >
                    {t.ui.hub.viewAllCoffees}
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {visibleCoffees.map((item) => (
              <button
                key={item.postId}
                type="button"
                onClick={() => safeNavigateTo(item.postUrl)}
                className={`flex items-center justify-between gap-2.5 rounded-2xl border border-[#e7ddd2] bg-white text-left hover:border-[#b45309] transition-colors ${
                  isInline ? 'px-3 py-2' : 'p-3'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  {item.coverPhotoUrl && (
                    <img
                      src={item.coverPhotoUrl}
                      alt={item.name}
                      loading="lazy"
                      className="block h-10 w-10 shrink-0 rounded-lg border border-[#e7ddd2] object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs sm:text-sm font-bold text-[#261710]">
                      {item.name}
                    </div>
                    <div className="truncate text-[11px] text-[#6c584c]">
                      {item.roasterOrProducer} • {item.originRegion}
                    </div>
                    {!isInline && (
                      <div className="mt-1 flex items-center gap-1.5">
                        <ScaClassificationBadge
                          classification={item.classification}
                          size="sm"
                        />
                        <span className="truncate text-[11px] text-[#7a6457]">
                          {getProcessLabel(item.process, item.processCustom, locale)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-base sm:text-lg font-extrabold leading-tight tabular-nums text-[#261710]">
                    {item.averageFinalScore !== null
                      ? formatScore(item.averageFinalScore)
                      : '—'}
                  </div>
                  <div className="text-[10px] text-[#7a6457]">
                    {t.ui.hub.scoresCount(item.totalEvaluations)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
