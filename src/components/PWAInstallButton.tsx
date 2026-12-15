import { useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import type { AppLanguage } from '../types/carHisab';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  language: AppLanguage;
  variant?: 'compact' | 'card';
}

export function PWAInstallButton({ language, variant = 'compact' }: PWAInstallButtonProps) {
  const isBn = language === 'BANGLA';
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuideModal(true);
  };

  if (variant === 'compact') {
    if (isInstalled || (!isInstallable && !isIOS)) {
      return null;
    }

    return (
      <>
        <button
          type="button"
          onClick={() => {
            void handleInstallClick();
          }}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-black px-3 text-xs font-extrabold text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{isBn ? 'ইনস্টল' : 'Install'}</span>
        </button>

        {showGuideModal && (
          <InstallGuideModal
            isBn={isBn}
            isIOS={isIOS}
            onClose={() => setShowGuideModal(false)}
          />
        )}
      </>
    );
  }

  return (
    <>
      <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5 shrink-0" />
            <div>
              <div className="text-sm font-extrabold">
                {isBn ? 'অ্যাপ হিসেবে ইনস্টল করুন (PWA)' : 'Install as Web App (PWA)'}
              </div>
              <div className="text-xs text-neutral-500">
                {isInstalled
                  ? isBn
                    ? 'অ্যাপটি ইতিমধ্যে হোম স্ক্রিনে ইনস্টল করা আছে'
                    : 'App is already running in standalone installed mode'
                  : isBn
                    ? 'অফলাইনে দ্রুত ব্যবহার ও হোম স্ক্রিনে শর্টকাট যোগ করুন'
                    : 'Add to home screen for fast offline access'}
              </div>
            </div>
          </div>

          {isInstalled && <CheckCircle2 className="h-5 w-5 shrink-0" />}
        </div>

        {!isInstalled && (
          <button
            type="button"
            onClick={() => {
              void handleInstallClick();
            }}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-black py-2.5 text-xs font-extrabold text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
          >
            <Download className="h-4 w-4" />
            <span>
              {isInstallable
                ? isBn
                  ? 'এখনই ব্রাউজার থেকে ইনস্টল করুন'
                  : 'Install Car Hisab App'
                : isIOS
                  ? isBn
                    ? 'iPhone / Safari-তে ইনস্টল নিয়ম'
                    : 'Install on iPhone / iPad'
                  : isBn
                    ? 'হোম স্ক্রিন ইনস্টল নির্দেশনা'
                    : 'Browser Install Instructions'}
            </span>
          </button>
        )}
      </div>

      {showGuideModal && (
        <InstallGuideModal
          isBn={isBn}
          isIOS={isIOS}
          onClose={() => setShowGuideModal(false)}
        />
      )}
    </>
  );
}

function InstallGuideModal({
  isBn,
  isIOS,
  onClose,
}: {
  isBn: boolean;
  isIOS: boolean;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="w-full max-w-sm rounded-2xl border border-neutral-300 bg-white p-5 text-black shadow-2xl dark:border-neutral-800 dark:bg-neutral-950 dark:text-white">
        <div className="flex items-center justify-between border-b border-neutral-200 pb-3 dark:border-neutral-800">
          <div className="flex items-center gap-2">
            <Share className="h-4 w-4" />
            <h3 className="text-sm font-extrabold">
              {isIOS
                ? isBn
                  ? 'iPhone / iPad-এ ইনস্টল করুন'
                  : 'Install on iPhone / iPad'
                : isBn
                  ? 'ব্রাউজার থেকে ইনস্টল করুন'
                  : 'Install from Browser'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 hover:bg-neutral-100 dark:hover:bg-neutral-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isIOS ? (
          <ol className="mt-3 space-y-2 text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
            <li>
              {isBn
                ? '১. Safari টুলবারের Share আইকনে ট্যাপ করুন।'
                : '1. Tap the Share button in the Safari toolbar.'}
            </li>
            <li>
              {isBn
                ? '২. নিচে স্ক্রল করে "Add to Home Screen" নির্বাচন করুন।'
                : '2. Scroll down and tap "Add to Home Screen".'}
            </li>
            <li>
              {isBn ? '৩. উপরে "Add" বোতামে ট্যাপ করুন।' : '3. Tap "Add" in the top-right corner.'}
            </li>
          </ol>
        ) : (
          <ol className="mt-3 space-y-2 text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
            <li>
              {isBn
                ? '১. Chrome / Edge-এর অ্যাড্রেস বারের ইনস্টল আইকন অথবা মেনু (⋮) খুলুন।'
                : '1. Open the address bar install icon or browser menu (⋮) in Chrome / Edge.'}
            </li>
            <li>
              {isBn
                ? '২. "Install Car Hisab" অথবা "Add to Home screen" নির্বাচন করুন।'
                : '2. Choose "Install Car Hisab" or "Add to Home screen".'}
            </li>
          </ol>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-xl bg-black py-2.5 text-xs font-bold text-white dark:bg-white dark:text-black"
        >
          {isBn ? 'ঠিক আছে' : 'Got it'}
        </button>
      </div>
    </div>
  );
}

export function OfflineIndicator({ language }: { language: AppLanguage }) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  const isBn = language === 'BANGLA';

  return (
    <div className="fixed bottom-20 left-4 z-40 flex items-center gap-2 rounded-xl border border-white/25 bg-black px-3 py-1.5 text-xs font-bold text-white shadow-lg dark:border-black/25 dark:bg-white dark:text-black">
      <WifiOff className="h-3.5 w-3.5" />
      <span>{isBn ? 'অফলাইন মোড — ক্যাশ ডেটা ব্যবহৃত হচ্ছে' : 'Offline Mode — Cached data active'}</span>
    </div>
  );
}
