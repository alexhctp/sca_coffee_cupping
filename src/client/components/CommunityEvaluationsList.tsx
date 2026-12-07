import { useId } from 'react';
import type { ScaEvaluation } from '@shared/types/sca.js';
import type { EvaluationSortOption } from '@shared/types/api.js';
import {
  formatLocalizedDate,
  getLocalizedScaAttributes,
} from '@shared/i18n/index.js';
import { formatScore } from '@shared/domain/scaCalculator.js';
import { useI18n } from '../i18n/I18nContext.js';
import { PhotoGallery } from './PhotoGallery.js';
import { ScaClassificationBadge } from './ScaClassificationBadge.js';

interface CommunityEvaluationsListProps {
  evaluations: ScaEvaluation[];
  currentUserId: string | null;
  sort: EvaluationSortOption;
  onSortChange: (sort: EvaluationSortOption) => void;
}

export function CommunityEvaluationsList({
  evaluations,
  currentUserId,
  sort,
  onSortChange,
}: CommunityEvaluationsListProps) {
  const { locale, t } = useI18n();
  const sortSelectId = useId();
  const attributes = getLocalizedScaAttributes(locale);

  if (evaluations.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#d9cab9] bg-white p-6 text-center">
        <p className="text-sm font-semibold text-[#261710]">
          {t.ui.communityList.emptyTitle}
        </p>
        <p className="mt-1 text-xs text-[#6c584c]">
          {t.ui.communityList.emptySubtitle}
        </p>
      </div>
    );
  }

  return (
    <section aria-label={t.ui.communityList.sectionAria} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-[#6c584c]">
          {t.ui.communityList.showingEvaluations(evaluations.length)}
        </p>

        <div className="flex items-center gap-2">
          <label htmlFor={sortSelectId} className="text-xs font-medium text-[#5d493e]">
            {t.ui.communityList.sortLabel}
          </label>
          <select
            id={sortSelectId}
            value={sort}
            onChange={(e) => onSortChange(e.target.value as EvaluationSortOption)}
            className="rounded-lg border border-[#d6c7b7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#261710]"
          >
            <option value="recent">{t.ui.communityList.sortRecent}</option>
            <option value="highest">{t.ui.communityList.sortHighest}</option>
            <option value="lowest">{t.ui.communityList.sortLowest}</option>
          </select>
        </div>
      </div>

      <div className="space-y-2.5">
        {evaluations.map((ev) => {
          const isMine = currentUserId !== null && ev.userId === currentUserId;
          const wasEdited = ev.updatedAt > ev.createdAt + 1000;

          return (
            <details
              key={ev.userId}
              className={`sca-disclosure rounded-2xl border bg-white shadow-xs ${
                isMine ? 'border-emerald-300 ring-1 ring-emerald-200/70' : 'border-[#e7ddd2]'
              }`}
            >
              <summary className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    aria-hidden="true"
                    className="sca-chevron text-xs font-bold text-[#9a4a16]"
                  >
                    ▸
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold text-[#261710]">
                        u/{ev.username}
                      </span>
                      {isMine && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                          {t.ui.communityList.youBadge}
                        </span>
                      )}
                      <span className="text-[11px] text-[#7a6457]">
                        • {formatLocalizedDate(ev.updatedAt, locale)}
                        {wasEdited ? t.ui.communityList.editedSuffix : ''}
                      </span>
                      {ev.photoUrls && ev.photoUrls.length > 0 && (
                        <span className="rounded-full bg-[#f4ece2] px-1.5 py-0.5 text-[10px] font-semibold text-[#5d493e]">
                          📷 {ev.photoUrls.length}
                        </span>
                      )}
                    </div>
                    {ev.tastingNotes && (
                      <p className="mt-0.5 line-clamp-1 text-xs text-[#5d493e]">
                        “{ev.tastingNotes}”
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <ScaClassificationBadge
                    classification={ev.score.classification}
                    size="sm"
                  />
                  <span className="rounded-lg bg-[#faf6f1] px-2.5 py-1 text-base font-extrabold tabular-nums text-[#261710]">
                    {formatScore(ev.score.finalScore)}
                  </span>
                </div>
              </summary>

              <div className="border-t border-[#efe5d8] px-3.5 pb-3.5 pt-2.5">
                {ev.tastingNotes && (
                  <p className="mb-2.5 rounded-lg bg-[#faf6f1] px-2.5 py-2 text-xs text-[#3d271d]">
                    <strong>{t.ui.communityList.tastingNotesLabel}</strong>{' '}
                    {ev.tastingNotes}
                  </p>
                )}

                {ev.photoUrls && ev.photoUrls.length > 0 && (
                  <div className="mb-2.5">
                    <PhotoGallery photos={ev.photoUrls} compact />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                  {attributes.map((attr) => (
                    <div
                      key={attr.key}
                      className="rounded-lg border border-[#efe5d8] bg-[#faf6f1] px-2 py-1.5"
                    >
                      <div className="text-[10px] text-[#6c584c]">
                        {attr.shortLabel}
                      </div>
                      <div className="text-xs font-bold tabular-nums text-[#261710]">
                        {formatScore(ev.attributes[attr.key])}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6c584c]">
                  <span>
                    {t.ui.communityList.rawSumLabel}{' '}
                    <strong>{formatScore(ev.score.rawScore)}</strong>
                  </span>
                  <span>
                    {t.ui.communityList.defectsLabel}{' '}
                    {ev.score.defectPenalty === 0 ? (
                      <strong>{t.ui.communityList.noDefectsValue}</strong>
                    ) : (
                      <strong className="text-red-800">
                        {t.ui.communityList.defectsDetail(
                          ev.defects.taintCups,
                          ev.defects.faultCups,
                          ev.score.defectPenalty
                        )}
                      </strong>
                    )}
                  </span>
                </div>
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
}
