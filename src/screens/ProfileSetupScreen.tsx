import { useState } from 'react';
import { Car, CheckCircle2, Mail, Phone, User } from 'lucide-react';
import type { AppLanguage, UserProfile } from '../types/carHisab';
import { AppStrings } from '../i18n/appStrings';

interface ProfileSetupScreenProps {
  language: AppLanguage;
  initialProfile: UserProfile;
  onSaveProfile: (
    carName: string,
    carModel: string,
    carNumber: string,
    driverName: string,
    phone: string,
    email: string,
  ) => void;
}

export function ProfileSetupScreen({
  language,
  initialProfile,
  onSaveProfile,
}: ProfileSetupScreenProps) {
  const isBn = language === 'BANGLA';
  const [carName, setCarName] = useState(initialProfile.carName || '');
  const [carModel, setCarModel] = useState(initialProfile.carModel || '');
  const [carNumber, setCarNumber] = useState(initialProfile.carNumber || '');
  const [driverName, setDriverName] = useState(
    initialProfile.driverName === 'ড্রাইভার' ? '' : initialProfile.driverName,
  );
  const [phone, setPhone] = useState(initialProfile.driverPhone || '');
  const [email, setEmail] = useState(initialProfile.driverEmail || '');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!carName.trim() || !driverName.trim()) {
      setError(
        isBn ? 'অনুগ্রহ করে গাড়ির নাম এবং ড্রাইভারের নাম দিন' : 'Please enter car name and driver name',
      );
      return;
    }
    onSaveProfile(
      carName.trim(),
      carModel.trim(),
      carNumber.trim(),
      driverName.trim(),
      phone.trim(),
      email.trim(),
    );
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-x-bg px-5 py-8 text-x-text">
      <div className="w-full max-w-md rounded-2xl border border-x-border bg-x-surface p-6">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-x-accent text-white">
            <Car className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold text-x-text">{AppStrings.profileTitle(language)}</h1>
          <p className="mt-1 text-xs text-x-muted">
            {AppStrings.profileSubtitle(language)}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-x-text">{AppStrings.carName(language)}</label>
            <input
              type="text"
              value={carName}
              onChange={(e) => {
                setCarName(e.target.value);
                setError(null);
              }}
              placeholder={AppStrings.carNamePlaceholder(language)}
              className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3.5 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-x-text">{AppStrings.carModel(language)}</label>
              <input
                type="text"
                value={carModel}
                onChange={(e) => setCarModel(e.target.value)}
                placeholder="2018 / X-Corolla"
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-x-text">{AppStrings.carNumber(language)}</label>
              <input
                type="text"
                value={carNumber}
                onChange={(e) => setCarNumber(e.target.value)}
                placeholder={isBn ? 'ঢাকা মেট্রো-গ-১২-৩৪৫৬' : 'Dhaka Metro-Ga-12-3456'}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-x-text">{AppStrings.driverName(language)}</label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
              <input
                type="text"
                value={driverName}
                onChange={(e) => {
                  setDriverName(e.target.value);
                  setError(null);
                }}
                placeholder={isBn ? 'আপনার পূর্ণ নাম' : 'Your full name'}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface py-2.5 pl-10 pr-3 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-x-text">{AppStrings.phone(language)}</label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full rounded-xl border border-x-border-strong bg-x-surface py-2.5 pl-10 pr-3 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-x-text">{AppStrings.email(language)}</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="driver@gmail.com"
                className="w-full rounded-xl border border-x-border-strong bg-x-surface py-2.5 pl-10 pr-3 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-x-accent py-3.5 text-sm font-bold text-white transition hover:bg-x-accent-hover"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{AppStrings.saveProfile(language)}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
