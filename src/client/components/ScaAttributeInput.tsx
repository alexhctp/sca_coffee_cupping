import { useId } from 'react';
import {
  SCA_ATTRIBUTE_STEP,
  SCA_MAX_ATTRIBUTE_SCORE,
  SCA_MIN_ATTRIBUTE_SCORE,
  type ScaAttributeDefinition,
} from '@shared/types/sca.js';
import { formatScore, roundToTwoDecimals } from '@shared/domain/scaCalculator.js';
import { useI18n } from '../i18n/I18nContext.js';

interface ScaAttributeInputProps {
  definition: ScaAttributeDefinition;
  value: number;
  disabled?: boolean;
  onChange: (nextValue: number) => void;
}

export function ScaAttributeInput({
  definition,
  value,
  disabled = false,
  onChange,
}: ScaAttributeInputProps) {
  const { t } = useI18n();
  const sliderId = useId();
  const guideId = useId();

  const handleStep = (delta: number) => {
    const next = roundToTwoDecimals(
      Math.max(
        SCA_MIN_ATTRIBUTE_SCORE,
        Math.min(SCA_MAX_ATTRIBUTE_SCORE, value + delta)
      )
    );
    onChange(next);
  };

  return (
    <div className="rounded-xl border border-[#e7ddd2] bg-white p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <label
            htmlFor={sliderId}
            className="block text-sm font-semibold text-[#261710]"
          >
            {definition.label}
          </label>
          <p id={guideId} className="mt-0.5 text-xs text-[#6c584c]">
            {definition.guide}
          </p>
        </div>
        <span
          className="shrink-0 rounded-lg bg-[#fef3e7] px-2.5 py-1 text-sm font-bold tabular-nums text-[#9a4a16]"
          aria-live="off"
        >
          {formatScore(value)}
        </span>
      </div>

      <div className="mt-2.5 flex items-center gap-2">
        <button
          type="button"
          disabled={disabled || value <= SCA_MIN_ATTRIBUTE_SCORE}
          onClick={() => handleStep(-SCA_ATTRIBUTE_STEP)}
          aria-label={t.ui.attributeInput.decreaseAria(definition.label)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#dfd2c3] bg-[#faf6f1] text-sm font-bold text-[#3d271d] hover:bg-[#f0e4d6] disabled:opacity-40"
        >
          −
        </button>

        <input
          id={sliderId}
          name={definition.key}
          type="range"
          min={SCA_MIN_ATTRIBUTE_SCORE}
          max={SCA_MAX_ATTRIBUTE_SCORE}
          step={SCA_ATTRIBUTE_STEP}
          value={value}
          disabled={disabled}
          aria-describedby={guideId}
          aria-valuetext={t.ui.attributeInput.pointsValueText(formatScore(value))}
          onChange={(e) => onChange(roundToTwoDecimals(Number(e.target.value)))}
          className="h-2.5 w-full flex-1 rounded-lg bg-[#efe5d8]"
        />

        <button
          type="button"
          disabled={disabled || value >= SCA_MAX_ATTRIBUTE_SCORE}
          onClick={() => handleStep(SCA_ATTRIBUTE_STEP)}
          aria-label={t.ui.attributeInput.increaseAria(definition.label)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#dfd2c3] bg-[#faf6f1] text-sm font-bold text-[#3d271d] hover:bg-[#f0e4d6] disabled:opacity-40"
        >
          +
        </button>
      </div>

      <div className="mt-1 flex justify-between px-12 text-[10px] tabular-nums text-[#7a6457]">
        <span>6.00</span>
        <span>7.00</span>
        <span>8.00</span>
        <span>9.00</span>
        <span>10.00</span>
      </div>
    </div>
  );
}
