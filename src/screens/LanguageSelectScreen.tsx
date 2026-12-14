import { ArrowLeft, ArrowRight, CheckCircle2, Globe } from 'lucide-react';
import type { AppLanguage } from '../types/carHisab';
import { AppStrings } from '../i18n/appStrings';

interface LanguageSelectScreenProps {
  selectedLanguage: AppLanguage;
  isSettingsMode?: boolean;
  onSelectLanguage: (lang: AppLanguage) => void;
  onContinue: () => void;
}

const LANGUAGES: Array<{ code: AppLanguage; labelFn: (lang: AppLanguage) => string; nativeTag: string }> = [
  { code: 'BANGLA', labelFn: AppStrings.banglaLabel, nativeTag: 'BN' },
  { code: 'ENGLISH', labelFn: AppStrings.englishLabel, nativeTag: 'EN' },
  { code: 'HINDI', labelFn: AppStrings.hindiLabel, nativeTag: 'HI' },
  { code: 'TAMIL', labelFn: AppStrings.tamilLabel, nativeTag: 'TA' },
  { code: 'URDU', labelFn: AppStrings.urduLabel, nativeTag: 'UR' },
];

export function LanguageSelectScreen({
  selectedLanguage,
  isSettingsMode = false,
  onSelectLanguage,
  onContinue,
}: LanguageSelectScreenProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-white px-5 py-8 text-black dark:bg-black dark:text-white">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
        {isSettingsMode && (
          <button
            type="button"
            onClick={onContinue}
            className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-black dark:text-neutral-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            {selectedLanguage === 'BANGLA' ? 'ফিরে যান' : 'Back'}
          </button>
        )}

        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-neutral-300 bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900">
            <Globe className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold">{AppStrings.selectLanguage(selectedLanguage)}</h1>
          <p className="mt-1.5 text-xs text-neutral-600 dark:text-neutral-400">
            {AppStrings.languageSubtitle(selectedLanguage)}
          </p>
        </div>

        <div className="space-y-2.5">
          {LANGUAGES.map((item) => {
            const active = selectedLanguage === item.code;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => onSelectLanguage(item.code)}
                className={`flex w-full items-center justify-between rounded-xl border px-4 py-3.5 text-left transition ${
                  active
                    ? 'border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                    : 'border-neutral-200 bg-neutral-50 text-black hover:border-neutral-400 dark:border-neutral-800 dark:bg-neutral-900 dark:text-white dark:hover:border-neutral-600'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-extrabold ${
                      active
                        ? 'bg-white text-black dark:bg-black dark:text-white'
                        : 'border border-neutral-300 bg-white text-black dark:border-neutral-700 dark:bg-black dark:text-white'
                    }`}
                  >
                    {item.nativeTag}
                  </span>
                  <span className="text-sm font-bold">{item.labelFn(selectedLanguage)}</span>
                </div>
                {active && <CheckCircle2 className="h-5 w-5" />}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onContinue}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-black py-3.5 text-sm font-bold text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
        >
          <span>{AppStrings.continueBtn(selectedLanguage)}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
