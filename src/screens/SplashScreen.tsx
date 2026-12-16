import { useEffect } from 'react';
import { Car } from 'lucide-react';
import type { AppLanguage } from '../types/carHisab';
import { AppStrings } from '../i18n/appStrings';

interface SplashScreenProps {
  language: AppLanguage;
  onFinished: () => void;
}

export function SplashScreen({ language, onFinished }: SplashScreenProps) {
  useEffect(() => {
    const timer = setTimeout(onFinished, 950);
    return () => clearTimeout(timer);
  }, [onFinished]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-x-bg px-6 text-x-text">
      <div className="flex flex-col items-center text-center">
        <div className="relative mb-6 flex h-28 w-28 items-center justify-center rounded-full border border-x-border bg-x-surface">
          <img
            src="/user_car_icon.png"
            alt="Car Hisab"
            className="h-20 w-20 rounded-full object-cover grayscale contrast-125"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <Car className="pointer-events-none absolute -bottom-1.5 -right-1.5 h-8 w-8 rounded-full border border-x-border bg-x-bg p-1.5 text-x-accent-fg" />
        </div>

        <h1 className="text-4xl font-extrabold tracking-tight text-x-text">{AppStrings.appTitle()}</h1>
        <div className="mt-2 text-xs font-bold tracking-wider text-x-accent-fg uppercase">
          {AppStrings.mmrkBranding(language)}
        </div>
        <p className="mt-3 max-w-xs text-sm text-x-muted">
          {AppStrings.appTagline(language)}
        </p>

        <div className="mt-8 flex items-center gap-2 text-xs text-x-muted">
          <span className="h-2 w-2 animate-pulse rounded-full bg-x-accent-fg" />
          <span>{language === 'BANGLA' ? 'লোড হচ্ছে...' : 'Loading...'}</span>
        </div>
      </div>
    </div>
  );
}
