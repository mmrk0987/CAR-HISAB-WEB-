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
    <div className="flex min-h-screen flex-col items-center justify-center bg-white px-6 text-black dark:bg-black dark:text-white">
      <div className="flex flex-col items-center text-center">
        <div className="relative mb-6 flex h-28 w-28 items-center justify-center rounded-full border-2 border-black bg-neutral-100 shadow-lg dark:border-white dark:bg-neutral-950">
          <img
            src="/user_car_icon.png"
            alt="Car Hisab"
            className="h-20 w-20 rounded-full object-cover grayscale contrast-125"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <Car className="pointer-events-none absolute -bottom-2 -right-2 h-8 w-8 rounded-full border border-black bg-white p-1.5 text-black dark:border-white dark:bg-black dark:text-white" />
        </div>

        <h1 className="text-4xl font-extrabold tracking-tight">{AppStrings.appTitle()}</h1>
        <div className="mt-2 rounded-full border border-black px-3 py-0.5 text-xs font-bold tracking-wider uppercase dark:border-white/40">
          {AppStrings.mmrkBranding(language)}
        </div>
        <p className="mt-4 max-w-xs text-sm text-neutral-600 dark:text-neutral-400">
          {AppStrings.appTagline(language)}
        </p>

        <div className="mt-8 flex items-center gap-2 text-xs text-neutral-500">
          <span className="h-2 w-2 animate-pulse rounded-full bg-black dark:bg-white" />
          <span>{language === 'BANGLA' ? 'লোড হচ্ছে...' : 'Loading...'}</span>
        </div>
      </div>
    </div>
  );
}
