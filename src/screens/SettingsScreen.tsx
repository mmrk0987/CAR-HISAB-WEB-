import { useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  Camera,
  ChevronRight,
  Cloud,
  Copy,
  Download,
  FileText,
  Globe,
  HardDriveDownload,
  HardDriveUpload,
  KeyRound,
  LogOut,
  Monitor,
  Moon,
  RotateCcw,
  ShieldCheck,
  Star,
  Sun,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  AppThemeMode,
  AvatarSourceMode,
  ExportFormat,
  GoogleAuthErrorState,
  TripEntity,
  UserProfile,
} from '../types/carHisab';
import { AppStrings, formatDateTimeReadable } from '../i18n/appStrings';
import { ExportDialog } from '../components/ExportDialog';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { GoogleAuthDiagnosticCard } from '../components/GoogleAuthDiagnosticCard';
import { compressAvatarFile } from '../utils/avatarImage';

interface SettingsScreenProps {
  language: AppLanguage;
  themeMode: AppThemeMode;
  userProfile: UserProfile;
  trips: TripEntity[];
  lastBackupTime: number;
  onLanguageChange: (lang: AppLanguage) => void;
  onThemeModeChange: (mode: AppThemeMode) => void;
  onUpdateProfile: (
    carName: string,
    carModel: string,
    carNumber: string,
    driverName: string,
    phone: string,
    email: string,
  ) => void;
  onUpdateProfilePhoto: (uri: string | null, mode?: AvatarSourceMode) => Promise<boolean> | void;
  onExportTrips: (format: ExportFormat, trips: TripEntity[]) => void;
  onExportBackupJson: () => void;
  onRestoreBackupJson: (rawJson: string) => void;
  onOpenBookings: () => void;
  onOpenVehicleDocs: () => void;
  onOpenSubscription: () => void;
  onOpenLanguageSettings: () => void;
  cloudUserEmail?: string | null;
  googlePhotoUrl?: string | null;
  isCloudSyncing?: boolean;
  isGoogleSigningIn?: boolean;
  isGoogleAccount?: boolean;
  hasPasswordProvider?: boolean;
  isLinkingPassword?: boolean;
  googleAuthError?: GoogleAuthErrorState | null;
  cloudSyncWarning?: string | null;
  isAdminUser?: boolean;
  onOpenAdminPanel?: () => void;
  onSyncToCloud: () => void;
  onSwitchGoogleAccount?: () => void;
  onDisconnectGoogleAccount?: () => void;
  onLinkPassword?: (password: string) => Promise<string | null>;
  onGoogleRedirectSignIn?: () => void;
  onClearGoogleAuthError?: () => void;
  onLogout: () => void;
  onToast: (msg: string) => void;
}

export function SettingsScreen({
  language,
  themeMode,
  userProfile,
  trips,
  lastBackupTime,
  onLanguageChange,
  onThemeModeChange,
  onUpdateProfile,
  onUpdateProfilePhoto,
  onExportTrips,
  onExportBackupJson,
  onRestoreBackupJson,
  onOpenBookings,
  onOpenVehicleDocs,
  onOpenSubscription,
  onOpenLanguageSettings,
  cloudUserEmail = null,
  googlePhotoUrl = null,
  isCloudSyncing = false,
  isGoogleSigningIn = false,
  isGoogleAccount = false,
  hasPasswordProvider = false,
  isLinkingPassword = false,
  googleAuthError = null,
  cloudSyncWarning = null,
  isAdminUser = false,
  onOpenAdminPanel,
  onSyncToCloud,
  onSwitchGoogleAccount,
  onDisconnectGoogleAccount,
  onLinkPassword,
  onGoogleRedirectSignIn,
  onClearGoogleAuthError,
  onLogout,
  onToast,
}: SettingsScreenProps) {
  const isBn = language === 'BANGLA';

  const handleLinkPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (linkPassword.length < 6) {
      setLinkPasswordError(isBn ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' : 'Password must be at least 6 characters.');
      return;
    }
    if (linkPassword !== confirmLinkPassword) {
      setLinkPasswordError(isBn ? 'পাসওয়ার্ড মিলছে না।' : 'Passwords do not match.');
      return;
    }
    const error = await onLinkPassword?.(linkPassword);
    setLinkPasswordError(error ?? null);
    if (!error) {
      setLinkPassword('');
      setConfirmLinkPassword('');
    }
  };

  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [linkPassword, setLinkPassword] = useState('');
  const [confirmLinkPassword, setConfirmLinkPassword] = useState('');
  const [linkPasswordError, setLinkPasswordError] = useState<string | null>(null);

  const [editDriverName, setEditDriverName] = useState(userProfile.driverName);
  const [editCarName, setEditCarName] = useState(userProfile.carName);
  const [editCarModel, setEditCarModel] = useState(userProfile.carModel);
  const [editCarNumber, setEditCarNumber] = useState(userProfile.carNumber);
  const [editPhone, setEditPhone] = useState(userProfile.driverPhone);
  const [editEmail, setEditEmail] = useState(userProfile.driverEmail);

  // 7-tap hidden Admin Key Generator
  const [versionTapCount, setVersionTapCount] = useState(0);
  const [showAdminGenerator, setShowAdminGenerator] = useState(false);
  const [adminMasterPin, setAdminMasterPin] = useState('');
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);

  const [isSavingPhoto, setIsSavingPhoto] = useState(false);
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setAvatarLoadFailed(false);
  }, [userProfile.profileImageUri]);

  const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsSavingPhoto(true);
    try {
      const compressedDataUrl = await compressAvatarFile(file);
      const saved = await onUpdateProfilePhoto(compressedDataUrl, 'CUSTOM');
      if (saved === false) {
        onToast(
          isBn
            ? 'ছবি লোকালি সেভ হয়েছে, তবে ক্লাউড সিঙ্ক ব্যর্থ হয়েছে'
            : 'Photo saved locally, but cloud sync failed',
        );
      } else {
        onToast(isBn ? 'প্রোফাইল ছবি সংরক্ষিত হয়েছে!' : 'Profile photo saved!');
      }
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : isBn
            ? 'ছবি প্রসেস করা যায়নি। অন্য ছবি দিন।'
            : 'Could not process image file.',
      );
    } finally {
      setIsSavingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    setIsSavingPhoto(true);
    try {
      await onUpdateProfilePhoto(null, 'REMOVED');
      onToast(isBn ? 'প্রোফাইল ছবি সরানো হয়েছে' : 'Profile photo removed');
    } finally {
      setIsSavingPhoto(false);
    }
  };

  const handleRestoreGooglePhoto = async () => {
    if (!googlePhotoUrl) return;
    setIsSavingPhoto(true);
    try {
      await onUpdateProfilePhoto(googlePhotoUrl, 'GOOGLE');
      onToast(isBn ? 'Google প্রোফাইল ছবি চালু হয়েছে' : 'Google profile photo restored');
    } finally {
      setIsSavingPhoto(false);
    }
  };

  const handleBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onRestoreBackupJson(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 pb-24 pt-4">
      <h1 className="text-lg font-extrabold text-x-text">{AppStrings.settingsTitle(language)}</h1>

      {/* Profile Summary Card */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-x-border bg-x-surface p-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-x-accent-border bg-x-bg text-x-text">
            {userProfile.profileImageUri && !avatarLoadFailed ? (
              <img
                src={userProfile.profileImageUri}
                alt={userProfile.driverName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarLoadFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <User className="h-6 w-6 text-x-muted" />
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-extrabold text-x-text">
              {userProfile.driverName || (isBn ? 'ড্রাইভার' : 'Driver')}
            </div>
            <div className="truncate text-xs text-x-muted">
              {userProfile.carName || 'Car Hisab'} {userProfile.carNumber ? `· ${userProfile.carNumber}` : ''}
            </div>
            <div className="truncate text-[11px] text-x-muted">
              {userProfile.driverEmail || userProfile.driverPhone || `ID: ${userProfile.userUniqueKey}`}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditDriverName(userProfile.driverName);
            setEditCarName(userProfile.carName);
            setEditCarModel(userProfile.carModel);
            setEditCarNumber(userProfile.carNumber);
            setEditPhone(userProfile.driverPhone);
            setEditEmail(userProfile.driverEmail);
            setShowEditProfile(true);
          }}
          className="min-h-[38px] shrink-0 rounded-xl bg-x-accent px-3.5 py-2 text-xs font-bold text-white transition hover:bg-x-accent-hover"
        >
          {isBn ? 'এডিট' : 'Edit'}
        </button>
      </div>

      {/* Verified Admin Control Panel Shortcut (mdmahfuj0987@gmail.com only) */}
      {isAdminUser && onOpenAdminPanel && (
        <button
          type="button"
          onClick={onOpenAdminPanel}
          className="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-2xl border border-x-accent-border/50 bg-x-surface p-4 text-left transition hover:bg-x-hover"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-x-accent text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-x-text">
                {isBn ? 'এডমিন কন্ট্রোল প্যানেল' : 'Admin Control Panel'}
              </div>
              <div className="truncate text-xs text-x-muted">
                {isBn
                  ? 'সব ইউজার, ট্রিপ, বুকিং, পেমেন্ট ও অথরিটি মেসেজ নিয়ন্ত্রণ করুন'
                  : 'Monitor & manage all users, trips, bookings, payments & messages'}
              </div>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-x-accent-fg" />
        </button>
      )}

      {/* Theme Toggle Row */}
      <div className="rounded-2xl border border-x-border bg-x-surface p-4">
        <div className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-x-muted">
          {isBn ? 'অ্যাপ থিম' : 'Theme'}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ['DARK', AppStrings.themeDark(language), Moon],
              ['LIGHT', AppStrings.themeLight(language), Sun],
              ['SYSTEM', AppStrings.themeSystem(language), Monitor],
            ] as Array<[AppThemeMode, string, typeof Moon]>
          ).map(([mode, label, Icon]) => {
            const active = themeMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onThemeModeChange(mode)}
                className={`flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-xl border py-2.5 text-[11px] font-bold transition ${
                  active
                    ? 'border-x-accent-border bg-x-accent text-white'
                    : 'border-x-border-strong bg-x-bg text-x-muted hover:bg-x-hover hover:text-x-text'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Language Quick Toggle + Full Selector */}
      <div className="rounded-2xl border border-x-border bg-x-surface p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase tracking-wider text-x-muted">
            {isBn ? 'ভাষা / Language' : 'Language'}
          </span>
          <button
            type="button"
            onClick={onOpenLanguageSettings}
            className="inline-flex items-center gap-1 text-xs font-bold text-x-accent-fg hover:underline underline-offset-2"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{isBn ? 'সব ভাষা দেখুন' : 'All 5 Languages'}</span>
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onLanguageChange('BANGLA')}
            className={`min-h-[40px] rounded-xl border py-2.5 text-xs font-bold transition ${
              language === 'BANGLA'
                ? 'border-x-accent-border bg-x-accent text-white'
                : 'border-x-border-strong bg-x-bg text-x-text hover:bg-x-hover'
            }`}
          >
            বাংলা (Bangla)
          </button>
          <button
            type="button"
            onClick={() => onLanguageChange('ENGLISH')}
            className={`min-h-[40px] rounded-xl border py-2.5 text-xs font-bold transition ${
              language === 'ENGLISH'
                ? 'border-x-accent-border bg-x-accent text-white'
                : 'border-x-border-strong bg-x-bg text-x-text hover:bg-x-hover'
            }`}
          >
            English
          </button>
        </div>
      </div>

      {/* Shortcuts */}
      <div className="divide-y divide-x-border overflow-hidden rounded-2xl border border-x-border bg-x-surface">
        <button
          type="button"
          onClick={() => setShowExportDialog(true)}
          className="flex w-full items-center justify-between p-4 text-left transition hover:bg-x-hover"
        >
          <div className="flex items-center gap-3">
            <Download className="h-5 w-5 text-x-accent-fg" />
            <div>
              <div className="text-sm font-bold text-x-text">{AppStrings.exportTitle(language)}</div>
              <div className="text-xs text-x-muted">PDF & Excel CSV</div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-x-muted" />
        </button>

        <button
          type="button"
          onClick={onOpenVehicleDocs}
          className="flex w-full items-center justify-between p-4 text-left transition hover:bg-x-hover"
        >
          <div className="flex items-center gap-3">
            <FileText className="h-5 w-5 text-x-accent-fg" />
            <div>
              <div className="text-sm font-bold text-x-text">{AppStrings.vehicleDocsTitle(language)}</div>
              <div className="text-xs text-x-muted">
                {isBn ? 'ট্যাক্স, ফিটনেস ও মবিল ট্র্যাকিং' : 'Documents & Mobil Service'}
              </div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-x-muted" />
        </button>

        <button
          type="button"
          onClick={onOpenBookings}
          className="flex w-full items-center justify-between p-4 text-left transition hover:bg-x-hover"
        >
          <div className="flex items-center gap-3">
            <CalendarDays className="h-5 w-5 text-x-accent-fg" />
            <div>
              <div className="text-sm font-bold text-x-text">{AppStrings.bookingsTitle(language)}</div>
              <div className="text-xs text-x-muted">
                {isBn ? 'অগ্রিম ট্রিপ ডায়েরি ও ভাড়া' : 'Advance trips & dues'}
              </div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-x-muted" />
        </button>

        <button
          type="button"
          onClick={onOpenSubscription}
          className="flex w-full items-center justify-between p-4 text-left transition hover:bg-x-hover"
        >
          <div className="flex items-center gap-3">
            <Star className="h-5 w-5 text-x-accent-fg" />
            <div>
              <div className="text-sm font-bold text-x-text">{AppStrings.subscriptionTitle(language)}</div>
              <div className="text-xs text-x-muted">{userProfile.currentPlanName}</div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-x-muted" />
        </button>
      </div>

      {/* Install PWA Card */}
      <PWAInstallButton language={language} variant="card" />

      {/* Backup & Cloud Sync Card */}
      <div className="rounded-2xl border border-x-border bg-x-surface p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm font-extrabold text-x-text">
            {isBn ? 'ক্লাউড সিঙ্ক ও ব্যাকআপ' : 'Cloud Sync & Backup'}
          </div>
          <span className={`text-[11px] font-bold ${cloudUserEmail ? 'text-x-accent-fg' : 'text-x-muted'}`}>
            {cloudUserEmail ? (isBn ? 'Firestore যুক্ত' : 'Firestore Connected') : isBn ? 'অফলাইন' : 'Local Only'}
          </span>
        </div>
        <p className="mt-1 text-xs text-x-muted">
          {cloudUserEmail
            ? `${isBn ? 'ক্লাউড একাউন্ট:' : 'Cloud account:'} ${cloudUserEmail}`
            : isBn
              ? 'ফ্রি ফায়ারবেস ক্লাউডে আপনার সকল ট্রিপ ও বুকিং নিরাপদে সিঙ্ক করুন'
              : 'Connect Google to sync trips and bookings to Firebase Firestore'}
        </p>

        {cloudSyncWarning && (
          <div className="mt-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-500">
            {cloudSyncWarning}
          </div>
        )}

        <button
          type="button"
          disabled={isCloudSyncing || isGoogleSigningIn}
          onClick={onSyncToCloud}
          className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-x-accent-border bg-x-accent-soft py-2.5 text-xs font-extrabold text-x-accent-fg transition hover:border-x-text disabled:opacity-60"
        >
          <Cloud className="h-4 w-4" />
          <span>
            {isGoogleSigningIn
              ? isBn
                ? 'Google-এ সংযোগ হচ্ছে...'
                : 'Connecting to Google...'
              : isCloudSyncing
                ? isBn
                  ? 'সিঙ্ক হচ্ছে...'
                  : 'Syncing...'
                : cloudUserEmail
                  ? isBn
                    ? 'এখনই ফায়ারস্টোরে সিঙ্ক করুন'
                    : 'Sync Now to Firestore'
                  : isBn
                    ? 'Google দিয়ে ক্লাউড সিঙ্ক চালু করুন'
                    : 'Connect Google Cloud Sync'}
          </span>
        </button>

        {isGoogleAccount && cloudUserEmail && (onSwitchGoogleAccount || onDisconnectGoogleAccount) && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {onSwitchGoogleAccount && (
              <button
                type="button"
                disabled={isGoogleSigningIn}
                onClick={onSwitchGoogleAccount}
                className="min-h-[40px] flex-1 rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-xs font-bold text-x-text transition hover:bg-x-hover disabled:opacity-60"
              >
                {isBn ? 'অন্য Google একাউন্ট' : 'Switch Google Account'}
              </button>
            )}
            {onDisconnectGoogleAccount && (
              <button
                type="button"
                disabled={isGoogleSigningIn}
                onClick={onDisconnectGoogleAccount}
                className="min-h-[40px] flex-1 rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-xs font-bold text-x-text transition hover:bg-x-hover disabled:opacity-60"
              >
                {isBn ? 'ক্লাউড সিঙ্ক বিচ্ছিন্ন' : 'Disconnect Cloud'}
              </button>
            )}
          </div>
        )}

        {isGoogleAccount && !hasPasswordProvider && onLinkPassword && (
          <form onSubmit={handleLinkPassword} className="mt-3 space-y-2 rounded-xl border border-x-border bg-x-bg p-3">
            <div className="flex items-center gap-2 text-xs font-bold text-x-text">
              <KeyRound className="h-4 w-4 text-x-accent-fg" />
              {isBn ? 'ঐচ্ছিকভাবে পাসওয়ার্ড যুক্ত করুন' : 'Optionally add a password'}
            </div>
            <p className="text-[11px] text-x-muted">
              {isBn
                ? 'এটি একই Google অ্যাকাউন্টে পাসওয়ার্ড যোগ করবে; নতুন অ্যাকাউন্ট তৈরি হবে না।'
                : 'This adds a password to the same Google account; it will not create a second account.'}
            </p>
            <input
              type="password"
              autoComplete="new-password"
              value={linkPassword}
              onChange={(event) => {
                setLinkPassword(event.target.value);
                setLinkPasswordError(null);
              }}
              placeholder={isBn ? 'পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)' : 'Password (at least 6 characters)'}
              className="w-full rounded-lg border border-x-border-strong bg-x-surface px-3 py-2 text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border"
            />
            <input
              type="password"
              autoComplete="new-password"
              value={confirmLinkPassword}
              onChange={(event) => {
                setConfirmLinkPassword(event.target.value);
                setLinkPasswordError(null);
              }}
              placeholder={isBn ? 'পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm password'}
              className="w-full rounded-lg border border-x-border-strong bg-x-surface px-3 py-2 text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border"
            />
            {linkPasswordError && (
              <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-2 text-xs font-semibold text-red-600 dark:text-red-400">
                {linkPasswordError}
              </div>
            )}
            <button
              type="submit"
              disabled={isLinkingPassword}
              className="w-full rounded-lg bg-x-accent px-3 py-2 text-xs font-bold text-white disabled:opacity-60"
            >
              {isLinkingPassword
                ? isBn
                  ? 'অপেক্ষা করুন...'
                  : 'Please wait...'
                : isBn
                  ? 'Google অ্যাকাউন্টে পাসওয়ার্ড যুক্ত করুন'
                  : 'Link password to Google account'}
            </button>
          </form>
        )}

        {googleAuthError && (
          <div className="mt-3">
            <GoogleAuthDiagnosticCard
              language={language}
              error={googleAuthError}
              isSigningIn={isGoogleSigningIn}
              onRetry={onSyncToCloud}
              onTryRedirect={onGoogleRedirectSignIn}
              onDismiss={() => {
                onClearGoogleAuthError?.();
              }}
            />
          </div>
        )}

        <p className="mt-3 text-[11px] text-x-muted">
          {lastBackupTime > 0
            ? `${isBn ? 'সর্বশেষ ব্যাকআপ:' : 'Last backup:'} ${formatDateTimeReadable(lastBackupTime)}`
            : isBn
              ? 'লোকাল JSON ব্যাকআপ ফাইল ডাউনলোড বা রিস্টোর করুন'
              : 'Download or restore a local JSON backup file'}
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onExportBackupJson}
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-x-accent py-2.5 text-xs font-bold text-white transition hover:bg-x-accent-hover"
          >
            <HardDriveDownload className="h-4 w-4" />
            <span>{isBn ? 'ব্যাকআপ ডাউনলোড' : 'Download Backup'}</span>
          </button>
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-x-border-strong bg-x-bg py-2.5 text-xs font-bold text-x-text transition hover:bg-x-hover"
          >
            <HardDriveUpload className="h-4 w-4 text-x-accent-fg" />
            <span>{isBn ? 'রিস্টোর করুন' : 'Restore File'}</span>
          </button>
          <input
            ref={backupInputRef}
            type="file"
            accept="application/json"
            onChange={handleBackupFile}
            className="hidden"
          />
        </div>
      </div>

      {/* Logout */}
      <button
        type="button"
        onClick={onLogout}
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-red-500/40 bg-x-surface py-3 text-sm font-extrabold text-red-500 transition hover:bg-red-500/10"
      >
        <LogOut className="h-4 w-4" />
        <span>{isBn ? 'লগআউট করুন' : 'Log Out'}</span>
      </button>

      {/* Version & 7-tap Secret Admin Key Generator */}
      <button
        type="button"
        onClick={() => {
          const next = versionTapCount + 1;
          if (next >= 7) {
            setVersionTapCount(0);
            setShowAdminGenerator(true);
          } else {
            setVersionTapCount(next);
          }
        }}
        className="block w-full py-2 text-center text-[11px] text-x-muted"
      >
        {isBn ? 'ভার্সন ৫.২ (MMRK স্পেশাল এডিশন)' : 'Version 5.2 (MMRK Special Edition)'}
      </button>

      {/* Edit Profile Modal */}
      {showEditProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-x-border-strong bg-x-bg p-5 text-x-text">
            <div className="flex items-center justify-between border-b border-x-border pb-3">
              <h2 className="text-base font-bold text-x-text">{AppStrings.editCarInfo(language)}</h2>
              <button
                type="button"
                onClick={() => setShowEditProfile(false)}
                className="rounded-lg p-1 text-x-muted transition hover:bg-x-hover hover:text-x-text"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex flex-col items-center gap-2">
              <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-2 border-x-accent-border bg-x-surface">
                {userProfile.profileImageUri && !avatarLoadFailed ? (
                  <img
                    src={userProfile.profileImageUri}
                    alt="Avatar"
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarLoadFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <User className="h-8 w-8 text-x-muted" />
                )}
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  disabled={isSavingPhoto}
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-x-border-strong bg-x-surface px-3 py-1.5 text-xs font-bold text-x-text transition hover:border-x-accent-border hover:text-x-accent-fg disabled:opacity-60"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>
                    {isSavingPhoto
                      ? isBn
                        ? 'সেভ হচ্ছে...'
                        : 'Saving...'
                      : isBn
                        ? 'ছবি বদলান'
                        : 'Change Photo'}
                  </span>
                </button>
                {userProfile.profileImageUri && (
                  <button
                    type="button"
                    disabled={isSavingPhoto}
                    onClick={() => {
                      void handleRemovePhoto();
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-x-border-strong bg-x-surface px-3 py-1.5 text-xs font-bold text-x-muted transition hover:border-red-500/50 hover:text-red-500 disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{isBn ? 'মুছুন' : 'Remove'}</span>
                  </button>
                )}
                {googlePhotoUrl && userProfile.avatarSourceMode !== 'GOOGLE' && (
                  <button
                    type="button"
                    disabled={isSavingPhoto}
                    onClick={() => {
                      void handleRestoreGooglePhoto();
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-x-border-strong bg-x-surface px-3 py-1.5 text-xs font-bold text-x-accent-fg transition hover:bg-x-hover disabled:opacity-60"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{isBn ? 'Google ছবি' : 'Use Google Photo'}</span>
                  </button>
                )}
              </div>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => {
                  void handlePhotoFile(e);
                }}
                className="hidden"
              />
            </div>

            <div className="mt-4 space-y-2.5">
              <input
                value={editDriverName}
                onChange={(e) => setEditDriverName(e.target.value)}
                placeholder={AppStrings.driverName(language)}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
              <input
                value={editCarName}
                onChange={(e) => setEditCarName(e.target.value)}
                placeholder={AppStrings.carName(language)}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  value={editCarModel}
                  onChange={(e) => setEditCarModel(e.target.value)}
                  placeholder={AppStrings.carModel(language)}
                  className="rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                />
                <input
                  value={editCarNumber}
                  onChange={(e) => setEditCarNumber(e.target.value)}
                  placeholder={AppStrings.carNumber(language)}
                  className="rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                />
              </div>
              <input
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder={AppStrings.phone(language)}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
              <input
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                placeholder={AppStrings.email(language)}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
              <button
                type="button"
                onClick={() => {
                  onUpdateProfile(
                    editCarName.trim(),
                    editCarModel.trim(),
                    editCarNumber.trim(),
                    editDriverName.trim(),
                    editPhone.trim(),
                    editEmail.trim(),
                  );
                  setShowEditProfile(false);
                }}
                className="min-h-[44px] w-full rounded-xl bg-x-accent py-2.5 text-sm font-bold text-white transition hover:bg-x-accent-hover"
              >
                {isBn ? 'সংরক্ষণ করুন' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Secret Admin Key Generator Modal */}
      {showAdminGenerator && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-x-border-strong bg-x-bg p-5 text-x-text">
            <div className="flex items-center justify-between border-b border-x-border pb-3">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-x-accent-fg" />
                <h2 className="text-sm font-bold text-x-text">Admin Key Generator</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAdminGenerator(false)}
                className="rounded-lg p-1 text-x-muted transition hover:bg-x-hover hover:text-x-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!isAdminUnlocked ? (
              <div className="mt-4 space-y-3">
                <input
                  type="password"
                  value={adminMasterPin}
                  onChange={(e) => setAdminMasterPin(e.target.value)}
                  placeholder="Master PIN"
                  className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (adminMasterPin === '9999' || adminMasterPin === 'MMRK2026') {
                      setIsAdminUnlocked(true);
                    } else {
                      onToast('Invalid Master PIN');
                    }
                  }}
                  className="min-h-[42px] w-full rounded-xl bg-x-accent py-2 text-xs font-bold text-white transition hover:bg-x-accent-hover"
                >
                  Unlock Generator
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  {[
                    ['1 Month', 'CH-30-M100'],
                    ['3 Months', 'CH-90-VIP'],
                    ['6 Months', 'CH-180-H500'],
                    ['1 Year', 'CH-365-Y950'],
                  ].map(([lbl, code]) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setGeneratedKey(code)}
                      className={`min-h-[38px] rounded-xl border py-2 text-xs font-bold transition ${
                        generatedKey === code
                          ? 'border-x-accent-border bg-x-accent text-white'
                          : 'border-x-border-strong bg-x-surface text-x-text hover:bg-x-hover'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                {generatedKey && (
                  <div className="flex items-center justify-between rounded-xl border border-x-accent-border bg-x-accent-soft px-3 py-2 text-x-text">
                    <span className="font-mono text-sm font-bold text-x-accent-fg">{generatedKey}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(generatedKey);
                          onToast('Key copied!');
                        } catch {
                          onToast(generatedKey);
                        }
                      }}
                      className="rounded-lg p-1 text-x-accent-fg transition hover:bg-x-hover"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {showExportDialog && (
        <ExportDialog
          language={language}
          allTrips={trips}
          onDismiss={() => setShowExportDialog(false)}
          onPerformExport={(fmt, list) => {
            setShowExportDialog(false);
            onExportTrips(fmt, list);
          }}
        />
      )}
    </div>
  );
}
