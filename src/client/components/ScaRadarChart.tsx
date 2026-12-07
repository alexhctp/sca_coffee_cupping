import {
  SCA_MAX_ATTRIBUTE_SCORE,
  SCA_MIN_ATTRIBUTE_SCORE,
  type CommunityAggregate,
  type ScaAttributes,
} from '@shared/types/sca.js';
import { getLocalizedScaAttributes } from '@shared/i18n/index.js';
import { formatScore } from '@shared/domain/scaCalculator.js';
import { useI18n } from '../i18n/I18nContext.js';

interface ScaRadarChartProps {
  aggregate: CommunityAggregate;
  myAttributes?: ScaAttributes | null;
  compact?: boolean;
}

const SIZE = 320;
const CENTER = SIZE / 2;
const MAX_RADIUS = 104;
const RINGS = [6, 7, 8, 9, 10];

function scoreToRadius(score: number): number {
  const clamped = Math.max(
    SCA_MIN_ATTRIBUTE_SCORE,
    Math.min(SCA_MAX_ATTRIBUTE_SCORE, score)
  );
  const ratio =
    (clamped - SCA_MIN_ATTRIBUTE_SCORE) /
    (SCA_MAX_ATTRIBUTE_SCORE - SCA_MIN_ATTRIBUTE_SCORE);
  // Keep a small inner core so 6.00 is still visually readable
  return 18 + ratio * (MAX_RADIUS - 18);
}

function polarToCartesian(index: number, total: number, radius: number) {
  const angle = (Math.PI * 2 * index) / total - Math.PI / 2;
  return {
    x: CENTER + radius * Math.cos(angle),
    y: CENTER + radius * Math.sin(angle),
  };
}

function buildPolygonPoints(values: number[]): string {
  return values
    .map((val, i) => {
      const { x, y } = polarToCartesian(i, values.length, scoreToRadius(val));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export function ScaRadarChart({
  aggregate,
  myAttributes,
  compact = false,
}: ScaRadarChartProps) {
  const { locale, t } = useI18n();
  const attributes = getLocalizedScaAttributes(locale);
  const count = attributes.length;
  const communityValues = attributes.map(
    (attr) => aggregate.attributes[attr.key].average
  );
  const myValues = myAttributes
    ? attributes.map((attr) => myAttributes[attr.key])
    : null;

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className={`block w-full h-auto overflow-visible ${
          compact ? 'max-w-[162px] sm:max-w-[214px]' : 'max-w-[320px]'
        }`}
        role="img"
        aria-labelledby="sca-radar-title sca-radar-desc"
      >
        <title id="sca-radar-title">{t.ui.radar.svgTitle}</title>
        <desc id="sca-radar-desc">
          {t.ui.radar.svgDescBase}
          {myValues ? t.ui.radar.svgDescWithUser : '.'}
        </desc>

        {/* Concentric rings */}
        {RINGS.map((ring) => {
          const r = scoreToRadius(ring);
          const ringPoints = attributes
            .map((_, i) => {
              const p = polarToCartesian(i, count, r);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(' ');
          return (
            <g key={ring}>
              <polygon
                points={ringPoints}
                fill={ring === 8 ? 'rgba(154, 74, 22, 0.04)' : 'none'}
                stroke={ring === 8 ? '#c79c77' : '#e2d6c8'}
                strokeWidth={ring === 8 ? 1.25 : 0.9}
                strokeDasharray={ring === 8 ? '3 2' : undefined}
              />
              <text
                x={CENTER + 4}
                y={CENTER - r + 3}
                fontSize="8.5"
                fill="#7d6759"
              >
                {ring}
              </text>
            </g>
          );
        })}

        {/* Axes and labels */}
        {attributes.map((attr, i) => {
          const outer = polarToCartesian(i, count, MAX_RADIUS);
          const labelPos = polarToCartesian(i, count, MAX_RADIUS + 26);
          const commVal = communityValues[i] ?? 0;

          let textAnchor: 'middle' | 'start' | 'end' = 'middle';
          if (labelPos.x > CENTER + 14) textAnchor = 'start';
          else if (labelPos.x < CENTER - 14) textAnchor = 'end';

          return (
            <g key={attr.key}>
              <line
                x1={CENTER}
                y1={CENTER}
                x2={outer.x}
                y2={outer.y}
                stroke="#e2d6c8"
                strokeWidth="0.9"
              />
              <text
                x={labelPos.x}
                y={labelPos.y - 2}
                textAnchor={textAnchor}
                fontSize="9.5"
                fontWeight="600"
                fill="#3d271d"
              >
                {attr.shortLabel}
              </text>
              {aggregate.totalEvaluations > 0 && (
                <text
                  x={labelPos.x}
                  y={labelPos.y + 9}
                  textAnchor={textAnchor}
                  fontSize="8.5"
                  fill="#8b4513"
                >
                  {formatScore(commVal)}
                </text>
              )}
            </g>
          );
        })}

        {/* Community polygon */}
        {aggregate.totalEvaluations > 0 && (
          <g>
            <polygon
              points={buildPolygonPoints(communityValues)}
              fill="rgba(180, 83, 9, 0.24)"
              stroke="#b45309"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {communityValues.map((val, i) => {
              const pt = polarToCartesian(i, count, scoreToRadius(val));
              return (
                <circle
                  key={`c-${i}`}
                  cx={pt.x}
                  cy={pt.y}
                  r="3"
                  fill="#b45309"
                  stroke="#ffffff"
                  strokeWidth="1"
                />
              );
            })}
          </g>
        )}

        {/* User overlay polygon */}
        {myValues && (
          <g>
            <polygon
              points={buildPolygonPoints(myValues)}
              fill="rgba(22, 101, 52, 0.14)"
              stroke="#15803d"
              strokeWidth="2"
              strokeDasharray="4 2"
              strokeLinejoin="round"
            />
            {myValues.map((val, i) => {
              const pt = polarToCartesian(i, count, scoreToRadius(val));
              return (
                <circle
                  key={`u-${i}`}
                  cx={pt.x}
                  cy={pt.y}
                  r="2.6"
                  fill="#15803d"
                  stroke="#ffffff"
                  strokeWidth="1"
                />
              );
            })}
          </g>
        )}
      </svg>

      {/* Legend */}
      <div
        className={`flex flex-wrap items-center justify-center gap-3 text-[#5d493e] ${
          compact ? 'mt-0.5 text-[11px]' : 'mt-1 text-xs'
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 rounded-full bg-[#b45309]"
          />
          {t.ui.radar.communityAverage(aggregate.totalEvaluations)}
        </span>
        {myValues && (
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 rounded-full border border-dashed border-[#15803d] bg-[#15803d]/30"
            />
            {t.ui.radar.myEvaluation}
          </span>
        )}
      </div>
    </div>
  );
}
