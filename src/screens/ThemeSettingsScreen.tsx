import { ArrowLeft, CheckCircle2, Circle, Monitor, Moon, Sun } from 'lucide-react';
import type { AppLanguage, AppThemeMode } from '../types/carHisab';

interface ThemeSettingsScreenProps {
  language: AppLanguage;
  themeMode: AppThemeMode;
  onThemeModeChange: (mode: AppThemeMode) => void;
  onBack: () => void;
}

export function ThemeSettingsScreen({
  language,
  themeMode,
  onThemeModeChange,
  onBack,
}: ThemeSettingsScreenProps) {
  const isBn = language === 'BANGLA';

  const options: Array<{
    mode: AppThemeMode;
    title: string;
    subtitle: string;
    badge: string;
    icon: typeof Moon;
  }> = [
    {
      mode: 'DARK',
      title: isBn ? 'ডার্ক মোড (Pure Black)' : 'Pure Black Mode',
      subtitle: isBn
        ? 'হাই-কনট্রাস্ট পিওর ব্ল্যাক ও হোয়াইট ডিসপ্লে (প্রস্তাবিত)'
        : 'High-contrast pure black & white display (Recommended)',
      badge: isBn ? 'ডিফল্ট' : 'Default',
      icon: Moon,
    },
    {
      mode: 'LIGHT',
      title: isBn ? 'লাইট মোড (Pure White)' : 'Pure White Mode',
      subtitle: isBn
        ? 'উজ্জ্বল দিনের আলোতে পরিষ্কার সাদা ও কালো ইন্টারফেস'
        : 'Crisp pure white & black monochrome interface',
      badge: isBn ? 'হোয়াইট' : 'Light',
      icon: Sun,
    },
    {
      mode: 'SYSTEM',
      title: isBn ? 'সিস্টেম ডিফল্ট (System)' : 'System Default',
      subtitle: isBn
        ? 'আপনার ডিভাইসের সিস্টেম সেটিংসের সাথে স্বয়ংক্রিয় মিলবে'
        : 'Automatically matches your device appearance',
      badge: isBn ? 'স্বয়ংক্রিয়' : 'Auto',
      icon: Monitor,
    },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 pb-12 pt-4">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="text-lg font-extrabold">
          {isBn ? 'অ্যাপ থিম (Black & White)' : 'App Theme (Black & White)'}
        </h1>
      </div>

      <div className="space-y-3">
        {options.map(({ mode, title, subtitle, badge, icon: Icon }) => {
          const selected = themeMode === mode;
          return (
            <button
              key={mode}
              type="button"
              onClick={() => onThemeModeChange(mode)}
              className={`flex w-full items-center gap-3.5 rounded-2xl border p-4 text-left transition ${
                selected
                  ? 'border-2 border-black bg-neutral-100 dark:border-white dark:bg-neutral-900'
                  : 'border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950'
              }`}
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                  selected
                    ? 'bg-black text-white dark:bg-white dark:text-black'
                    : 'border border-neutral-300 dark:border-neutral-700'
                }`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold">{title}</span>
                  <span className="rounded border border-neutral-400 px-1.5 py-0.5 text-[10px] font-bold">
                    {badge}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">{subtitle}</p>
              </div>
              {selected ? (
                <CheckCircle2 className="h-5 w-5 shrink-0" />
              ) : (
                <Circle className="h-5 w-5 shrink-0 text-neutral-400" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
