import type { MouseEvent } from 'react';
import {
  getBrewMethodLabel,
  getProcessLabel,
  getRoastLevelLabel,
  type CoffeeSample,
  type CommunityAggregate,
} from '@shared/types/sca.js';
import { formatScore } from '@shared/domain/scaCalculator.js';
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
  const totalEvals = aggregate?.totalEvaluations ?? 0;
  const avgScore = aggregate?.averageFinalScore ?? null;

  return (
    <header className="rounded-2xl border border-[#e7ddd2] bg-white p-3.5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[11px] font-medium text-[#7a6457]">
            <span className="uppercase tracking-wider text-[#9a4a16]">
              Protocolo SCA
            </span>
            <span aria-hidden="true">•</span>
            <span>por u/{coffee.createdByUsername}</span>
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
              Média SCA
            </span>
            <span className="text-2xl font-extrabold leading-none tabular-nums text-[#261710]">
              {avgScore !== null ? formatScore(avgScore) : '—'}
            </span>
            <span className="mt-1 text-[11px] text-[#6c584c]">
              {totalEvals === 0
                ? 'Sem avaliações'
                : totalEvals === 1
                  ? '1 avaliação'
                  : `${totalEvals} avaliações`}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <ScaClassificationBadge
            classification={aggregate?.classification ?? null}
            label={aggregate?.classificationLabel ?? null}
            size="sm"
          />
          <span className="rounded-full bg-[#f4ece2] px-2 py-0.5 font-medium text-[#4a3428]">
            Variedade: {coffee.variety}
          </span>
          <span className="rounded-full bg-[#f4ece2] px-2 py-0.5 font-medium text-[#4a3428]">
            {getProcessLabel(coffee.process, coffee.processCustom)}
          </span>
          <span className="rounded-full bg-[#f4ece2] px-2 py-0.5 font-medium text-[#4a3428]">
            Torra {getRoastLevelLabel(coffee.roastLevel)}
          </span>
          <span className="rounded-full bg-[#f4ece2] px-2 py-0.5 font-medium text-[#4a3428]">
            {getBrewMethodLabel(coffee.brewMethod, coffee.brewMethodCustom)}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleExpand}
          className="rounded-lg border border-[#dfd2c3] bg-[#faf6f1] px-2.5 py-1 text-xs font-medium text-[#4a3428] hover:bg-[#f2e8dc] transition-colors"
        >
          {webViewMode === 'expanded' ? 'Reduzir' : 'Expandir'}
        </button>
      </div>

      {coffee.description && (
        <p className="mt-2 rounded-lg bg-[#faf6f1] px-2.5 py-1.5 text-xs text-[#5d493e]">
          {coffee.description}
        </p>
      )}
    </header>
  );
}
