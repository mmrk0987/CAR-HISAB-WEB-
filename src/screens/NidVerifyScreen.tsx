import { useState } from 'react';
import { ArrowRight, BadgeCheck, Camera, CheckCircle2, ImagePlus, UserSquare2 } from 'lucide-react';
import type { AppLanguage } from '../types/carHisab';
import { AppStrings } from '../i18n/appStrings';

interface NidVerifyScreenProps {
  language: AppLanguage;
  initialFront?: boolean;
  initialBack?: boolean;
  initialSelfie?: boolean;
  onVerificationSubmitted: (front: boolean, back: boolean, selfie: boolean) => void;
  onSkip: () => void;
}

export function NidVerifyScreen({
  language,
  initialFront = true,
  initialBack = true,
  initialSelfie = true,
  onVerificationSubmitted,
  onSkip,
}: NidVerifyScreenProps) {
  const isBn = language === 'BANGLA';
  const [frontAttached, setFrontAttached] = useState(initialFront);
  const [backAttached, setBackAttached] = useState(initialBack);
  const [selfieAttached, setSelfieAttached] = useState(initialSelfie);

  const cards = [
    {
      title: AppStrings.nidFront(language),
      subtitle: isBn
        ? 'নাম, ছবি ও জন্মতারিখ পরিষ্কার দেখা যেতে হবে'
        : 'Ensure name, photo and DOB are clearly visible',
      attached: frontAttached,
      toggle: () => setFrontAttached((v) => !v),
      icon: BadgeCheck,
    },
    {
      title: AppStrings.nidBack(language),
      subtitle: isBn ? 'ঠিকানা ও বারকোড সম্বলিত অংশ' : 'Address and barcode section',
      attached: backAttached,
      toggle: () => setBackAttached((v) => !v),
      icon: BadgeCheck,
    },
    {
      title: AppStrings.driverSelfie(language),
      subtitle: isBn
        ? 'ক্যাপ বা সানগ্লাস ছাড়া স্বাভাবিক আলোর সেলফি'
        : 'Clear face photo without hat or sunglasses',
      attached: selfieAttached,
      toggle: () => setSelfieAttached((v) => !v),
      icon: UserSquare2,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-x-bg px-5 py-8 text-x-text">
      <div className="w-full max-w-md rounded-2xl border border-x-border bg-x-surface p-6">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-x-border bg-x-bg text-x-accent-fg">
            <BadgeCheck className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold text-x-text">{AppStrings.nidTitle(language)}</h1>
          <p className="mt-1 text-xs text-x-muted">
            {AppStrings.nidSubtitle(language)}
          </p>
        </div>

        <div className="space-y-3">
          {cards.map(({ title, subtitle, attached, toggle, icon: Icon }) => (
            <button
              key={title}
              type="button"
              onClick={toggle}
              className={`flex w-full items-center gap-3.5 rounded-xl border p-4 text-left transition ${
                attached
                  ? 'border-x-accent-border bg-x-accent-soft'
                  : 'border-x-border bg-x-bg hover:border-x-muted'
              }`}
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                  attached
                    ? 'bg-x-accent text-white'
                    : 'border border-x-border bg-x-surface text-x-muted'
                }`}
              >
                {attached ? <CheckCircle2 className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-x-text">{title}</span>
                  {attached && (
                    <span className="text-[11px] font-bold text-x-accent-fg">
                      · {isBn ? 'সংযুক্ত' : 'Attached'}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-x-muted">{subtitle}</p>
              </div>
              {attached ? (
                <Camera className="h-5 w-5 shrink-0 text-x-accent-fg" />
              ) : (
                <ImagePlus className="h-5 w-5 shrink-0 text-x-muted" />
              )}
            </button>
          ))}
        </div>

        <div className="mt-6 space-y-2.5">
          <button
            type="button"
            onClick={() => onVerificationSubmitted(frontAttached, backAttached, selfieAttached)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-x-accent py-3.5 text-sm font-bold text-white transition hover:bg-x-accent-hover"
          >
            <span>{AppStrings.submitNid(language)}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onSkip}
            className="w-full rounded-xl border border-x-border bg-x-bg py-3 text-xs font-bold text-x-text transition hover:bg-x-hover"
          >
            {AppStrings.skipNid(language)}
          </button>
        </div>
      </div>
    </div>
  );
}
