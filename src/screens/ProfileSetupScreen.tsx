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
    <div className="flex min-h-screen flex-col items-center justify-center bg-white px-5 py-8 text-black dark:bg-black dark:text-white">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-black text-white dark:bg-white dark:text-black">
            <Car className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold">{AppStrings.profileTitle(language)}</h1>
          <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
            {AppStrings.profileSubtitle(language)}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold">{AppStrings.carName(language)}</label>
            <input
              type="text"
              value={carName}
              onChange={(e) => {
                setCarName(e.target.value);
                setError(null);
              }}
              placeholder={AppStrings.carNamePlaceholder(language)}
              className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">{AppStrings.carModel(language)}</label>
              <input
                type="text"
                value={carModel}
                onChange={(e) => setCarModel(e.target.value)}
                placeholder="2018 / X-Corolla"
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{AppStrings.carNumber(language)}</label>
              <input
                type="text"
                value={carNumber}
                onChange={(e) => setCarNumber(e.target.value)}
                placeholder={isBn ? 'ঢাকা মেট্রো-গ-১২-৩৪৫৬' : 'Dhaka Metro-Ga-12-3456'}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">{AppStrings.driverName(language)}</label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
              <input
                type="text"
                value={driverName}
                onChange={(e) => {
                  setDriverName(e.target.value);
                  setError(null);
                }}
                placeholder={isBn ? 'আপনার পূর্ণ নাম' : 'Your full name'}
                className="w-full rounded-xl border border-neutral-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">{AppStrings.phone(language)}</label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full rounded-xl border border-neutral-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">{AppStrings.email(language)}</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="driver@gmail.com"
                className="w-full rounded-xl border border-neutral-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-black bg-neutral-100 px-3 py-2 text-xs font-semibold dark:border-white/40 dark:bg-neutral-900">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-black py-3.5 text-sm font-bold text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{AppStrings.saveProfile(language)}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
