import {
  SCA_MAX_ATTRIBUTE_SCORE,
  SCA_MIN_ATTRIBUTE_SCORE,
  type CommunityAggregate,
  type ScaAttributes,
} from '@shared/types/sca.js';
import { getLocalizedScaAttributes } from '@shared/i18n/index.js';
import { formatScore } from '@shared/domain/scaCalculator.js';
import { useI18n } from '../i18n/I18nContext.js';

interface ScaAttributeBarsProps {
  aggregate: CommunityAggregate;
  myAttributes?: ScaAttributes | null;
}

function toPercent(score: number): number {
  const clamped = Math.max(
    SCA_MIN_ATTRIBUTE_SCORE,
    Math.min(SCA_MAX_ATTRIBUTE_SCORE, score)
  );
  return (
    ((clamped - SCA_MIN_ATTRIBUTE_SCORE) /
      (SCA_MAX_ATTRIBUTE_SCORE - SCA_MIN_ATTRIBUTE_SCORE)) *
    100
  );
}

export function ScaAttributeBars({
  aggregate,
  myAttributes,
}: ScaAttributeBarsProps) {
  const { locale, t } = useI18n();
  const attributes = getLocalizedScaAttributes(locale);

  return (
    <div className="space-y-2.5">
      {attributes.map((attr) => {
        const stat = aggregate.attributes[attr.key];
        const avgPct = toPercent(stat.average);
        const minPct = toPercent(stat.min);
        const maxPct = toPercent(stat.max);
        const myVal = myAttributes ? myAttributes[attr.key] : null;
        const myPct = myVal !== null ? toPercent(myVal) : null;

        return (
          <div key={attr.key} className="space-y-1">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-medium text-[#2f1d14]">{attr.label}</span>
              <div className="flex items-center gap-2 tabular-nums">
                {myVal !== null && (
                  <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-800">
                    {t.ui.bars.youPrefix(formatScore(myVal))}
                  </span>
                )}
                <span className="font-bold text-[#9a4a16]">
                  {formatScore(stat.average)}
                </span>
                {aggregate.totalEvaluations > 1 && (
                  <span className="text-[11px] text-[#7a6457]">
                    ({formatScore(stat.min)}–{formatScore(stat.max)})
                  </span>
                )}
              </div>
            </div>

            <div className="relative h-2.5 w-full rounded-full bg-[#efe5d8]">
              {/* Min-Max spread band when multiple evaluations exist */}
              {aggregate.totalEvaluations > 1 && maxPct > minPct && (
                <div
                  className="absolute top-0 h-full rounded-full bg-amber-300/50"
                  style={{
                    left: `${minPct}%`,
                    width: `${Math.max(2, maxPct - minPct)}%`,
                  }}
                />
              )}

              {/* Community average fill */}
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#b45309] to-[#d97706]"
                style={{ width: `${Math.max(4, avgPct)}%` }}
              />

              {/* User score marker */}
              {myPct !== null && (
                <div
                  className="absolute -top-0.5 h-3.5 w-1.5 -translate-x-1/2 rounded-full border border-white bg-emerald-700 shadow-sm"
                  style={{ left: `${myPct}%` }}
                  title={t.ui.bars.yourScoreTitle(formatScore(myVal!))}
                />
              )}
            </div>
          </div>
        );
      })}
      <div className="flex justify-between pt-1 text-[11px] text-[#7a6457]">
        <span>{t.ui.bars.scaleBase}</span>
        <span>{t.ui.bars.scaleSpecialty}</span>
        <span>{t.ui.bars.scaleMax}</span>
      </div>
    </div>
  );
}
