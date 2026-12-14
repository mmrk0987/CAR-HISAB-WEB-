import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  CreditCard,
  ImagePlus,
  Landmark,
  Lock,
  Send,
  Star,
  ArrowLeftRight,
  TriangleAlert,
} from 'lucide-react';
import type { AppLanguage } from '../types/carHisab';
import { AppStrings, formatDateDdMmmYyyy } from '../i18n/appStrings';

interface SubscriptionScreenProps {
  language: AppLanguage;
  isFreeTrialActive: boolean;
  userUniqueId: string;
  currentPlanName: string;
  expiryDateMillis: number;
  trxId: string;
  screenshotAttached: boolean;
  onTrxIdChange: (id: string) => void;
  onScreenshotToggle: () => void;
  onSubmitVerification: () => void;
  onActivateWithKey: (key: string) => { success: boolean; message: string };
  onToggleStatusDemo: () => void;
  onToast: (msg: string) => void;
  onBack: () => void;
}

export function SubscriptionScreen({
  language,
  isFreeTrialActive,
  userUniqueId,
  currentPlanName,
  expiryDateMillis,
  trxId,
  screenshotAttached,
  onTrxIdChange,
  onScreenshotToggle,
  onSubmitVerification,
  onActivateWithKey,
  onToggleStatusDemo,
  onToast,
  onBack,
}: SubscriptionScreenProps) {
  const isBn = language === 'BANGLA';
  const [adminKeyInput, setAdminKeyInput] = useState('');
  const [adminKeyFeedback, setAdminKeyFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [showSuccessBanner, setShowSuccessBanner] = useState(false);

  const copyText = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      onToast(AppStrings.copiedToast(language));
    } catch {
      onToast(val);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 pb-16 pt-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-lg font-extrabold">{AppStrings.subscriptionTitle(language)}</h1>
            <p className="text-[11px] text-neutral-500">MMRK Car Hisab Premium</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleStatusDemo}
          className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 px-3 py-1.5 text-xs font-bold dark:border-neutral-700"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          <span>{isBn ? 'স্ট্যাটাস টেস্ট' : 'Test Status'}</span>
        </button>
      </div>

      {/* Status Card */}
      <div className="rounded-2xl border-2 border-black bg-neutral-50 p-5 dark:border-white dark:bg-neutral-950">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-black text-white dark:bg-white dark:text-black">
              {isFreeTrialActive ? (
                <Star className="h-5 w-5" />
              ) : (
                <TriangleAlert className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="text-[11px] text-neutral-500">{AppStrings.subStatus(language)}</div>
              <div className="text-sm font-extrabold">
                {isFreeTrialActive
                  ? AppStrings.freeTrialStatus(language)
                  : AppStrings.expiredStatus(language)}
              </div>
            </div>
          </div>
          <span className="rounded-lg border border-neutral-300 px-2.5 py-1 text-xs font-bold dark:border-neutral-700">
            ID: {userUniqueId}
          </span>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
          {isFreeTrialActive
            ? isBn
              ? `আপনার একাউন্টে ${currentPlanName} সক্রিয় রয়েছে। মেয়াদ: ${formatDateDdMmmYyyy(expiryDateMillis)} পর্যন্ত।`
              : `Your plan (${currentPlanName}) is active until ${formatDateDdMmmYyyy(expiryDateMillis)}.`
            : isBn
              ? 'আপনার সাবস্ক্রিপশন মেয়াদ শেষ হয়েছে! নিচের প্যাকেজ থেকে অ্যাক্টিভেশন কোড দিয়ে আনলক করুন।'
              : 'Your subscription has expired! Renew using an activation key below.'}
        </p>
      </div>

      {/* Packages */}
      <div>
        <h2 className="mb-2.5 text-sm font-extrabold">{AppStrings.packagesSectionTitle(language)}</h2>
        <div className="space-y-2.5">
          {[
            {
              title: AppStrings.packageMonthlyTitle(language),
              price: AppStrings.packageMonthlyPrice(),
              badge: isBn ? 'স্বল্পমেয়াদী' : 'Starter',
              desc: AppStrings.packageMonthlyDesc(language),
              featured: false,
            },
            {
              title: AppStrings.packageHalfYearlyTitle(language),
              price: AppStrings.packageHalfYearlyPrice(),
              badge: isBn ? '★ জনপ্রিয়' : '★ Popular',
              desc: AppStrings.packageHalfYearlyDesc(language),
              featured: true,
            },
            {
              title: AppStrings.packageYearlyTitle(language),
              price: AppStrings.packageYearlyPrice(),
              badge: isBn ? '২৫% মেগা ছাড়' : 'Mega 25% Off',
              desc: AppStrings.packageYearlyDesc(language),
              featured: false,
            },
          ].map((pkg) => (
            <div
              key={pkg.title}
              className={`flex items-center justify-between gap-3 rounded-2xl border p-4 ${
                pkg.featured
                  ? 'border-2 border-black bg-neutral-100 dark:border-white dark:bg-neutral-900'
                  : 'border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold">{pkg.title}</span>
                  <span className="rounded bg-black px-2 py-0.5 text-[10px] font-bold text-white dark:bg-white dark:text-black">
                    {pkg.badge}
                  </span>
                </div>
                <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">{pkg.desc}</p>
              </div>
              <div className="text-lg font-black tabular-nums">{pkg.price}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Admin Key Unlock */}
      <div className="rounded-2xl border border-neutral-300 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="flex items-center gap-2.5">
          <Lock className="h-5 w-5" />
          <div>
            <h2 className="text-sm font-extrabold">{AppStrings.adminActivationTitle(language)}</h2>
            <p className="text-[11px] text-neutral-500">ID: {userUniqueId}</p>
          </div>
        </div>
        <p className="mt-2 text-xs text-neutral-600 dark:text-neutral-400">
          {AppStrings.adminActivationSubtitle(language)}
        </p>
        <div className="mt-3 flex gap-2">
          <input
            type="text"
            value={adminKeyInput}
            onChange={(e) => setAdminKeyInput(e.target.value)}
            placeholder="CH-180-H500 / MMRK-YEAR-950"
            className="flex-1 rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
          />
          <button
            type="button"
            onClick={() => {
              const res = onActivateWithKey(adminKeyInput);
              setAdminKeyFeedback({ ok: res.success, msg: res.message });
            }}
            className="rounded-xl bg-black px-4 py-2.5 text-xs font-bold text-white dark:bg-white dark:text-black"
          >
            {isBn ? 'আনলক' : 'Unlock'}
          </button>
        </div>
        {adminKeyFeedback && (
          <div className="mt-2.5 rounded-xl border border-black bg-neutral-100 px-3 py-2 text-xs font-semibold dark:border-white/40 dark:bg-neutral-900">
            {adminKeyFeedback.msg}
          </div>
        )}
      </div>

      {/* Payment Methods */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-extrabold">{AppStrings.paymentMethodsTitle(language)}</h2>
        <p className="text-xs text-neutral-600 dark:text-neutral-400">
          {AppStrings.paymentNotice(language)}
        </p>
        {[
          { label: 'bKash Personal', num: '01606665209' },
          { label: 'Nagad Personal', num: '01606665209' },
        ].map((m) => (
          <div
            key={m.label}
            className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950"
          >
            <div>
              <div className="text-xs font-bold">{m.label}</div>
              <div className="text-sm font-extrabold tabular-nums">{m.num}</div>
            </div>
            <button
              type="button"
              onClick={() => copyText(m.num)}
              className="inline-flex items-center gap-1 rounded-xl border border-neutral-300 px-3 py-1.5 text-xs font-bold dark:border-neutral-700"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{isBn ? 'কপি' : 'Copy'}</span>
            </button>
          </div>
        ))}

        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Landmark className="h-4 w-4" />
              <span className="text-sm font-bold">Bank Asia Ltd</span>
            </div>
            <button
              type="button"
              onClick={() => copyText('10234567890')}
              className="inline-flex items-center gap-1 rounded-xl border border-neutral-300 px-3 py-1.5 text-xs font-bold dark:border-neutral-700"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{isBn ? 'কপি' : 'Copy'}</span>
            </button>
          </div>
          <p className="mt-1.5 text-xs text-neutral-600 dark:text-neutral-400">
            {AppStrings.bankAsiaDetails(language)}
          </p>
        </div>
      </div>

      {/* TrxID Submission */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
        <h2 className="text-sm font-extrabold">
          {isBn ? 'পেমেন্ট তথ্য যাচাই' : 'Verify Payment Details'}
        </h2>
        <div className="mt-3 space-y-3">
          <div className="relative">
            <CreditCard className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
            <input
              type="text"
              value={trxId}
              onChange={(e) => onTrxIdChange(e.target.value)}
              placeholder={AppStrings.trxIdPlaceholder(language)}
              className="w-full rounded-xl border border-neutral-300 bg-white py-2.5 pl-10 pr-3 text-sm dark:border-neutral-800 dark:bg-neutral-900"
            />
          </div>

          <button
            type="button"
            onClick={onScreenshotToggle}
            className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left ${
              screenshotAttached
                ? 'border-black bg-neutral-100 dark:border-white dark:bg-neutral-900'
                : 'border-neutral-300 dark:border-neutral-800'
            }`}
          >
            {screenshotAttached ? <CheckCircle2 className="h-5 w-5" /> : <ImagePlus className="h-5 w-5" />}
            <span className="text-xs font-bold">
              {screenshotAttached
                ? AppStrings.screenshotSelected(language)
                : AppStrings.uploadScreenshot(language)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSubmitVerification();
              setShowSuccessBanner(true);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-black py-3 text-sm font-bold text-white dark:bg-white dark:text-black"
          >
            <Send className="h-4 w-4" />
            <span>{AppStrings.submitVerificationBtn(language)}</span>
          </button>

          {showSuccessBanner && (
            <div className="rounded-xl border border-black bg-neutral-100 p-3 text-xs font-semibold dark:border-white/40 dark:bg-neutral-900">
              {AppStrings.verificationSuccess(language)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
