import type { MouseEvent } from 'react';
import {
  getBrewMethodLabel,
  getProcessLabel,
  getRoastLevelLabel,
  type CoffeeSample,
  type CommunityAggregate,
} from '@shared/types/sca.js';
import { formatScore } from '@shared/domain/scaCalculator.js';
import { useI18n } from '../i18n/I18nContext.js';
import { LanguageSelector } from './LanguageSelector.js';
import { PhotoGallery } from './PhotoGallery.js';
import { ScaClassificationBadge } from './ScaClassificationBadge.js';

interface CoffeeHeaderCardProps {
  coffee: CoffeeSample;
  aggregate: CommunityAggregate | null;
  webViewMode: 'inline' | 'expanded';
  onToggleExpand: (e: MouseEvent<HTMLButtonElement>) => void;
}

export function CoffeeHeaderCard({
  coffee,
  aggregate,
  webViewMode,
  onToggleExpand,
}: CoffeeHeaderCardProps) {
  const { locale, t } = useI18n();
  const totalEvals = aggregate?.totalEvaluations ?? 0;
  const avgScore = aggregate?.averageFinalScore ?? null;

  return (
    <header className="rounded-2xl border border-[#e7ddd2] bg-white p-3.5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[11px] font-medium text-[#7a6457]">
            <span className="uppercase tracking-wider text-[#9a4a16]">
              {t.ui.header.protocolBadge}
            </span>
            <span aria-hidden="true">•</span>
            <span>{t.ui.common.byUser(coffee.createdByUsername)}</span>
          </div>
          <h1 className="mt-0.5 text-lg font-bold leading-snug text-[#261710] break-words">
            {coffee.name}
          </h1>
          <p className="text-xs font-medium text-[#5d493e]">
            {coffee.roasterOrProducer} — {coffee.originRegion}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex flex-col items-end rounded-xl border border-[#efe5d8] bg-[#faf6f1] px-3 py-1.5 text-right">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-[#7a6457]">
              {t.ui.header.avgSca}
            </span>
            <span className="text-2xl font-extrabold leading-none tabular-nums text-[#261710]">
              {avgScore !== null ? formatScore(avgScore) : '—'}
            </span>
            <span className="mt-1 text-[11px] text-[#6c584c]">
              {totalEvals === 0
                ? t.ui.header.noEvaluations
                : t.ui.header.evaluationsCount(totalEvals)}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <ScaClassificationBadge
            classification={aggregate?.classification ?? null}
            size="sm"
          />
          <span className="rounded-full bg-[#f4ece2] px-2 py-0.5 font-medium text-[#4a3428]">
            {t.ui.common.varietyPrefix(coffee.variety)}
          </span>
          <span className="rounded-full bg-[#f4ece2] px-2 py-0.5 font-medium text-[#4a3428]">
            {getProcessLabel(coffee.process, coffee.processCustom, locale)}
          </span>
          <span className="rounded-full bg-[#f4ece2] px-2 py-0.5 font-medium text-[#4a3428]">
            {t.ui.common.roastPrefix(getRoastLevelLabel(coffee.roastLevel, locale))}
          </span>
          <span className="rounded-full bg-[#f4ece2] px-2 py-0.5 font-medium text-[#4a3428]">
            {getBrewMethodLabel(coffee.brewMethod, coffee.brewMethodCustom, locale)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <LanguageSelector />
          <button
            type="button"
            onClick={onToggleExpand}
            className="min-h-[34px] rounded-lg border border-[#dfd2c3] bg-[#faf6f1] px-2.5 py-1 text-xs font-medium text-[#4a3428] hover:bg-[#f2e8dc] transition-colors"
          >
            {webViewMode === 'expanded' ? t.ui.common.collapse : t.ui.common.expand}
          </button>
        </div>
      </div>

      {coffee.description && (
        <p className="mt-2 rounded-lg bg-[#faf6f1] px-2.5 py-1.5 text-xs text-[#5d493e]">
          {coffee.description}
        </p>
      )}

      {coffee.photoUrls && coffee.photoUrls.length > 0 && (
        <div className="mt-2.5">
          <PhotoGallery photos={coffee.photoUrls} />
        </div>
      )}
    </header>
  );
}
