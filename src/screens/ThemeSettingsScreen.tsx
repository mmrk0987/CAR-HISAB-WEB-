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
      title: isBn ? 'ডার্ক মোড (Dark)' : 'Dark Mode (Default)',
      subtitle: isBn
        ? 'চোখের আরামের জন্য পিওর ব্ল্যাক (#000000) ও ডিপ চারকোল ইন্টারফেস (প্রস্তাবিত)'
        : 'Minimalist pure black (#000000) & deep charcoal display (Recommended)',
      badge: isBn ? 'ডিফল্ট' : 'Default',
      icon: Moon,
    },
    {
      mode: 'LIGHT',
      title: isBn ? 'লাইট মোড (Light)' : 'Light Mode',
      subtitle: isBn
        ? 'উজ্জ্বল দিনের আলোতে পরিষ্কার সাদা ও চারকোল ইন্টারফেস'
        : 'Crisp light interface with high readability',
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
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-x-border-strong bg-x-surface text-x-text transition hover:bg-x-hover"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="text-lg font-extrabold text-x-text">
          {isBn ? 'অ্যাপ থিম' : 'App Theme'}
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
                  ? 'border-2 border-x-accent-border bg-x-accent-soft'
                  : 'border-x-border bg-x-surface hover:bg-x-hover'
              }`}
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                  selected
                    ? 'bg-x-accent text-white'
                    : 'border border-x-border-strong bg-x-bg text-x-muted'
                }`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold text-x-text">{title}</span>
                  <span
                    className={`text-[11px] font-bold ${
                      selected ? 'text-x-accent-fg' : 'text-x-muted'
                    }`}
                  >
                    · {badge}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-x-muted">{subtitle}</p>
              </div>
              {selected ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-x-accent-fg" />
              ) : (
                <Circle className="h-5 w-5 shrink-0 text-x-muted" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
