import type {
  ScaClassificationCode,
  ScaClassificationLabel,
} from '@shared/types/sca.js';

interface ScaClassificationBadgeProps {
  classification: ScaClassificationCode | null;
  label: ScaClassificationLabel | string | null;
  size?: 'sm' | 'md';
}

const BADGE_STYLES: Record<
  ScaClassificationCode,
  { classes: string; icon: string; range: string }
> = {
  not_specialty: {
    classes: 'bg-stone-200 text-stone-800 border-stone-300',
    icon: '•',
    range: '< 80',
  },
  very_good: {
    classes: 'bg-amber-100 text-amber-900 border-amber-300',
    icon: '★',
    range: '80–84.99',
  },
  excellent: {
    classes: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    icon: '★★',
    range: '85–89.99',
  },
  outstanding: {
    classes: 'bg-purple-100 text-purple-900 border-purple-300',
    icon: '★★★',
    range: '90–100',
  },
};

export function ScaClassificationBadge({
  classification,
  label,
  size = 'md',
}: ScaClassificationBadgeProps) {
  if (!classification || !label) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border border-stone-300 bg-stone-100 font-medium text-stone-600 ${
          size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs'
        }`}
      >
        Sem notas ainda
      </span>
    );
  }

  const style = BADGE_STYLES[classification];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-semibold ${style.classes} ${
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs'
      }`}
      title={`Faixa SCA: ${style.range}`}
    >
      <span aria-hidden="true">{style.icon}</span>
      <span>{label}</span>
    </span>
  );
}
