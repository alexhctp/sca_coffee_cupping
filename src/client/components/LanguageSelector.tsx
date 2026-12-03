import {
  SUPPORTED_LOCALES,
  getTranslations,
} from '@shared/i18n/index.js';
import { useI18n } from '../i18n/I18nContext.js';

export function LanguageSelector() {
  const { locale, setLocale, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t.meta.languageSelectorAria}
      className="inline-flex items-center rounded-lg border border-[#dfd2c3] bg-[#faf6f1] p-0.5 text-[11px]"
    >
      {SUPPORTED_LOCALES.map((code) => {
        const dict = getTranslations(code);
        const active = locale === code;
        return (
          <button
            key={code}
            type="button"
            aria-pressed={active}
            title={dict.languageName}
            onClick={() => setLocale(code)}
            className={`min-h-[28px] rounded-md px-2 py-0.5 font-bold transition-colors ${
              active
                ? 'bg-[#261710] text-white'
                : 'text-[#5d493e] hover:text-[#261710]'
            }`}
          >
            {dict.shortCode}
          </button>
        );
      })}
    </div>
  );
}
