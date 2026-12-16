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
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-x-border-strong bg-x-surface text-x-text transition hover:bg-x-hover"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-lg font-extrabold text-x-text">{AppStrings.subscriptionTitle(language)}</h1>
            <p className="text-[11px] text-x-muted">MMRK Car Hisab Premium</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleStatusDemo}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-x-border-strong bg-x-surface px-3 py-1.5 text-xs font-bold text-x-text transition hover:bg-x-hover"
        >
          <ArrowLeftRight className="h-3.5 w-3.5 text-x-accent-fg" />
          <span>{isBn ? 'স্ট্যাটাস টেস্ট' : 'Test Status'}</span>
        </button>
      </div>

      {/* Status Card */}
      <div
        className={`rounded-2xl border p-5 ${
          isFreeTrialActive
            ? 'border-x-accent-border/40 bg-x-surface'
            : 'border-amber-500/40 bg-amber-500/5'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-full text-white ${
                isFreeTrialActive ? 'bg-x-accent' : 'bg-amber-500'
              }`}
            >
              {isFreeTrialActive ? (
                <Star className="h-5 w-5" />
              ) : (
                <TriangleAlert className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="text-[11px] text-x-muted">{AppStrings.subStatus(language)}</div>
              <div className="text-sm font-extrabold text-x-text">
                {isFreeTrialActive
                  ? AppStrings.freeTrialStatus(language)
                  : AppStrings.expiredStatus(language)}
              </div>
            </div>
          </div>
          <span className="font-mono text-xs font-bold text-x-muted">
            ID: {userUniqueId}
          </span>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-x-muted">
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
        <h2 className="mb-2.5 text-sm font-extrabold text-x-text">{AppStrings.packagesSectionTitle(language)}</h2>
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
                  ? 'border-2 border-x-accent-border bg-x-accent-soft'
                  : 'border-x-border bg-x-surface'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-extrabold text-x-text">{pkg.title}</span>
                  <span
                    className={`text-[11px] font-bold ${
                      pkg.featured ? 'text-x-accent-fg' : 'text-x-muted'
                    }`}
                  >
                    · {pkg.badge}
                  </span>
                </div>
                <p className="mt-1 text-xs text-x-muted">{pkg.desc}</p>
              </div>
              <div className={`text-lg font-black tabular-nums ${pkg.featured ? 'text-x-accent-fg' : 'text-x-text'}`}>
                {pkg.price}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Admin Key Unlock */}
      <div className="rounded-2xl border border-x-border bg-x-surface p-4">
        <div className="flex items-center gap-2.5">
          <Lock className="h-5 w-5 text-x-accent-fg" />
          <div>
            <h2 className="text-sm font-extrabold text-x-text">{AppStrings.adminActivationTitle(language)}</h2>
            <p className="font-mono text-[11px] text-x-muted">ID: {userUniqueId}</p>
          </div>
        </div>
        <p className="mt-2 text-xs text-x-muted">
          {AppStrings.adminActivationSubtitle(language)}
        </p>
        <div className="mt-3 flex gap-2">
          <input
            type="text"
            value={adminKeyInput}
            onChange={(e) => setAdminKeyInput(e.target.value)}
            placeholder="CH-180-H500 / MMRK-YEAR-950"
            className="flex-1 rounded-xl border border-x-border-strong bg-x-bg px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
          />
          <button
            type="button"
            onClick={() => {
              const res = onActivateWithKey(adminKeyInput);
              setAdminKeyFeedback({ ok: res.success, msg: res.message });
            }}
            className="min-h-[42px] rounded-xl bg-x-accent px-4 py-2.5 text-xs font-bold text-white transition hover:bg-x-accent-hover"
          >
            {isBn ? 'আনলক' : 'Unlock'}
          </button>
        </div>
        {adminKeyFeedback && (
          <div
            className={`mt-2.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
              adminKeyFeedback.ok
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500'
                : 'border-red-500/30 bg-red-500/10 text-red-500'
            }`}
          >
            {adminKeyFeedback.msg}
          </div>
        )}
      </div>

      {/* Payment Methods */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-extrabold text-x-text">{AppStrings.paymentMethodsTitle(language)}</h2>
        <p className="text-xs text-x-muted">
          {AppStrings.paymentNotice(language)}
        </p>
        {[
          { label: 'bKash Personal', num: '01606665209' },
          { label: 'Nagad Personal', num: '01606665209' },
        ].map((m) => (
          <div
            key={m.label}
            className="flex items-center justify-between rounded-2xl border border-x-border bg-x-surface p-4"
          >
            <div>
              <div className="text-xs font-bold text-x-muted">{m.label}</div>
              <div className="text-sm font-extrabold text-x-text tabular-nums">{m.num}</div>
            </div>
            <button
              type="button"
              onClick={() => copyText(m.num)}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-x-border-strong bg-x-bg px-3 py-1.5 text-xs font-bold text-x-accent-fg transition hover:bg-x-hover"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{isBn ? 'কপি' : 'Copy'}</span>
            </button>
          </div>
        ))}

        <div className="rounded-2xl border border-x-border bg-x-surface p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Landmark className="h-4 w-4 text-x-accent-fg" />
              <span className="text-sm font-bold text-x-text">Bank Asia Ltd</span>
            </div>
            <button
              type="button"
              onClick={() => copyText('10234567890')}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-x-border-strong bg-x-bg px-3 py-1.5 text-xs font-bold text-x-accent-fg transition hover:bg-x-hover"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{isBn ? 'কপি' : 'Copy'}</span>
            </button>
          </div>
          <p className="mt-1.5 text-xs text-x-muted">
            {AppStrings.bankAsiaDetails(language)}
          </p>
        </div>
      </div>

      {/* TrxID Submission */}
      <div className="rounded-2xl border border-x-border bg-x-surface p-4">
        <h2 className="text-sm font-extrabold text-x-text">
          {isBn ? 'পেমেন্ট তথ্য যাচাই' : 'Verify Payment Details'}
        </h2>
        <div className="mt-3 space-y-3">
          <div className="relative">
            <CreditCard className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
            <input
              type="text"
              value={trxId}
              onChange={(e) => onTrxIdChange(e.target.value)}
              placeholder={AppStrings.trxIdPlaceholder(language)}
              className="w-full rounded-xl border border-x-border-strong bg-x-bg py-2.5 pl-10 pr-3 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
          </div>

          <button
            type="button"
            onClick={onScreenshotToggle}
            className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
              screenshotAttached
                ? 'border-x-accent-border bg-x-accent-soft text-x-accent-fg'
                : 'border-x-border-strong bg-x-bg text-x-text hover:bg-x-hover'
            }`}
          >
            {screenshotAttached ? <CheckCircle2 className="h-5 w-5" /> : <ImagePlus className="h-5 w-5 text-x-muted" />}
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
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-x-accent py-3 text-sm font-bold text-white transition hover:bg-x-accent-hover"
          >
            <Send className="h-4 w-4" />
            <span>{AppStrings.submitVerificationBtn(language)}</span>
          </button>

          {showSuccessBanner && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-500">
              {AppStrings.verificationSuccess(language)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
