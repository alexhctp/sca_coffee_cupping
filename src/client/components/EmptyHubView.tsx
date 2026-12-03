import type { MouseEvent } from 'react';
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
  onStartCreateCoffee: () => void;
  onToggleExpand: (e: MouseEvent<HTMLButtonElement>) => void;
}

export function EmptyHubView({
  recentCoffees,
  webViewMode,
  onStartCreateCoffee,
  onToggleExpand,
}: EmptyHubViewProps) {
  const { locale, t } = useI18n();

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[#e7ddd2] bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[#9a4a16]">
            {t.ui.hub.protocolBadge}
          </div>
          <div className="flex items-center gap-2">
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
        <h1 className="mt-1 text-xl font-extrabold text-[#261710]">
          {t.ui.hub.title}
        </h1>
        <p className="mt-1.5 text-sm text-[#5d493e]">{t.ui.hub.description}</p>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onStartCreateCoffee}
            className="min-h-[44px] rounded-xl bg-[#9a4a16] px-4 py-2 text-sm font-bold text-white hover:bg-[#7f3b10]"
          >
            {t.ui.hub.createButton}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 text-center text-[11px] sm:grid-cols-4">
          <div className="rounded-xl bg-stone-100 p-2 text-stone-800">
            <div className="font-bold">&lt; 80.00</div>
            <div>{t.domain.classifications.not_specialty}</div>
          </div>
          <div className="rounded-xl bg-amber-50 p-2 text-amber-900">
            <div className="font-bold">80.00–84.99</div>
            <div>{t.domain.classifications.very_good}</div>
          </div>
          <div className="rounded-xl bg-emerald-50 p-2 text-emerald-900">
            <div className="font-bold">85.00–89.99</div>
            <div>{t.domain.classifications.excellent}</div>
          </div>
          <div className="rounded-xl bg-purple-50 p-2 text-purple-900">
            <div className="font-bold">90.00–100</div>
            <div>{t.domain.classifications.outstanding}</div>
          </div>
        </div>
      </section>

      {recentCoffees.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wide text-[#7a6457]">
            {t.ui.hub.recentCoffeesTitle}
          </h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {recentCoffees.map((item) => (
              <button
                key={item.postId}
                type="button"
                onClick={() => safeNavigateTo(item.postUrl)}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#e7ddd2] bg-white p-3 text-left hover:border-[#b45309] transition-colors"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-[#261710]">
                    {item.name}
                  </div>
                  <div className="truncate text-xs text-[#6c584c]">
                    {item.roasterOrProducer} • {item.originRegion}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5">
                    <ScaClassificationBadge
                      classification={item.classification}
                      size="sm"
                    />
                    <span className="text-[11px] text-[#7a6457]">
                      {getProcessLabel(item.process, item.processCustom, locale)}
                    </span>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-lg font-extrabold tabular-nums text-[#261710]">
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
