import type { MouseEvent } from 'react';
import {
  getProcessLabel,
  getRoastLevelLabel,
  type CoffeeSample,
  type CommunityAggregate,
  type ScaEvaluation,
} from '@shared/types/sca.js';
import { formatScore } from '@shared/domain/scaCalculator.js';
import { getClassificationLabel } from '@shared/i18n/index.js';
import { useI18n } from '../i18n/I18nContext.js';
import { LanguageSelector } from './LanguageSelector.js';
import { ScaClassificationBadge } from './ScaClassificationBadge.js';
import { ScaRadarChart } from './ScaRadarChart.js';

export type InlineTargetTab = 'overview' | 'evaluate' | 'community' | 'new_coffee';

interface InlineCoffeeCardProps {
  coffee: CoffeeSample;
  aggregate: CommunityAggregate | null;
  myEvaluation: ScaEvaluation | null;
  onOpenExpandedTab: (e: MouseEvent<HTMLButtonElement>, tab: InlineTargetTab) => void;
}

export function InlineCoffeeCard({
  coffee,
  aggregate,
  myEvaluation,
  onOpenExpandedTab,
}: InlineCoffeeCardProps) {
  const { locale, t } = useI18n();
  const totalEvals = aggregate?.totalEvaluations ?? 0;
  const avgScore = aggregate?.averageFinalScore ?? null;
  const scoreRange =
    aggregate &&
    aggregate.minFinalScore !== null &&
    aggregate.maxFinalScore !== null &&
    totalEvals > 1
      ? {
          min: formatScore(aggregate.minFinalScore),
          max: formatScore(aggregate.maxFinalScore),
        }
      : undefined;

  return (
    <div className="mx-auto flex h-full w-full max-w-3xl flex-col justify-between gap-2 p-2 sm:gap-2.5 sm:p-3.5">
      {/* Compact Header Card */}
      <header className="rounded-2xl border border-[#e7ddd2] bg-white px-3 py-2 shadow-xs">
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium text-[#7a6457]">
              <span className="uppercase tracking-wider text-[#9a4a16]">
                {t.ui.header.protocolBadge}
              </span>
              <span aria-hidden="true">•</span>
              <span className="truncate">{t.ui.common.byUser(coffee.createdByUsername)}</span>
            </div>
            <h1 className="mt-0.5 line-clamp-1 text-base sm:text-lg font-bold leading-snug text-[#261710]">
              {coffee.name}
            </h1>
            <p className="truncate text-xs font-medium text-[#5d493e]">
              {coffee.roasterOrProducer} — {coffee.originRegion}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-end rounded-xl border border-[#efe5d8] bg-[#faf6f1] px-2.5 py-1 text-right">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-[#7a6457]">
              {t.ui.header.avgSca}
            </span>
            <span className="text-xl sm:text-2xl font-extrabold leading-none tabular-nums text-[#261710]">
              {avgScore !== null ? formatScore(avgScore) : '—'}
            </span>
            <span className="mt-0.5 text-[10px] text-[#6c584c]">
              {totalEvals === 0
                ? t.ui.header.noEvaluations
                : t.ui.header.evaluationsCount(totalEvals)}
            </span>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex min-w-0 flex-wrap items-center gap-1 text-[11px]">
            <ScaClassificationBadge
              classification={aggregate?.classification ?? null}
              size="sm"
            />
            <span className="rounded-full bg-[#f4ece2] px-2 py-0.5 font-medium text-[#4a3428]">
              {getProcessLabel(coffee.process, coffee.processCustom, locale)}
            </span>
            <span className="hidden rounded-full bg-[#f4ece2] px-2 py-0.5 font-medium text-[#4a3428] sm:inline-block">
              {t.ui.common.roastPrefix(getRoastLevelLabel(coffee.roastLevel, locale))}
            </span>
            {coffee.photoUrls && coffee.photoUrls.length > 0 && (
              <span className="rounded-full bg-[#fef3e7] px-2 py-0.5 font-semibold text-[#9a4a16]">
                📷 {t.ui.photos.galleryBadge(coffee.photoUrls.length)}
              </span>
            )}
          </div>

          <LanguageSelector />
        </div>
      </header>

      {/* Compact Non-Scrolling Center Stage */}
      <section className="flex min-h-0 flex-1 items-center rounded-2xl border border-[#e7ddd2] bg-white px-3 py-2.5 shadow-xs">
        <div className="inline-coffee-body w-full">
          {/* Radar or Empty Prompt */}
          <div className="flex items-center justify-center">
            {totalEvals > 0 && aggregate ? (
              <ScaRadarChart
                aggregate={aggregate}
                myAttributes={myEvaluation?.attributes}
                compact
              />
            ) : (
              <div className="w-full rounded-xl border border-dashed border-[#dfd2c3] bg-[#faf6f1] px-4 py-5 text-center">
                <p className="text-sm font-semibold text-[#261710]">
                  {t.ui.overview.emptyTitle}
                </p>
                <p className="mt-1 text-xs text-[#6c584c]">
                  {t.ui.overview.emptySubtitle}
                </p>
              </div>
            )}
          </div>

          {/* Summary + Action Buttons (all transition cleanly into Expanded Mode) */}
          <div className="flex min-w-0 flex-col justify-center gap-1.5 sm:gap-2">
            <div className="rounded-xl bg-[#faf6f1] px-2.5 py-1.5 text-xs text-[#3d271d]">
              {myEvaluation ? (
                <div className="truncate">
                  {t.ui.overview.yourCurrentScore}{' '}
                  <strong className="text-sm tabular-nums text-emerald-800">
                    {formatScore(myEvaluation.score.finalScore)}
                  </strong>{' '}
                  (
                  {getClassificationLabel(
                    myEvaluation.score.classification,
                    locale
                  )}
                  )
                </div>
              ) : (
                <div className="line-clamp-2 text-[#5d493e]">
                  {totalEvals > 0
                    ? t.ui.overview.consolidatedAverage(totalEvals, scoreRange)
                    : t.ui.overview.triedThisCoffee}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={(e) => onOpenExpandedTab(e, 'evaluate')}
                className="col-span-2 min-h-[42px] rounded-xl bg-[#9a4a16] px-3 py-2 text-xs sm:text-sm font-bold text-white hover:bg-[#7f3b10] transition-colors"
              >
                {myEvaluation
                  ? t.ui.overview.editMyEval
                  : totalEvals === 0
                    ? t.ui.overview.firstEvalCta
                    : t.ui.overview.evaluateNow}
              </button>

              <button
                type="button"
                onClick={(e) => onOpenExpandedTab(e, 'community')}
                className="min-h-[38px] rounded-xl border border-[#dfd2c3] bg-[#faf6f1] px-2.5 py-1.5 text-xs font-bold text-[#261710] hover:bg-[#f2e8dc] transition-colors"
              >
                {t.ui.nav.notesCount(totalEvals)}
              </button>

              <button
                type="button"
                onClick={(e) => onOpenExpandedTab(e, 'overview')}
                className="min-h-[38px] rounded-xl border border-[#dfd2c3] bg-[#faf6f1] px-2.5 py-1.5 text-xs font-bold text-[#9a4a16] hover:bg-[#fef3e7] transition-colors"
              >
                {t.ui.common.openFullView}
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
