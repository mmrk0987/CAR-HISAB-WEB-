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
  TripEntity,
  UserProfile,
} from '../types/carHisab';
import { AppStrings, formatDateTimeReadable } from '../i18n/appStrings';
import { ExportDialog } from '../components/ExportDialog';
import { PWAInstallButton } from '../components/PWAInstallButton';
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
  isAdminUser?: boolean;
  onOpenAdminPanel?: () => void;
  onSyncToCloud: () => void;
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
  isAdminUser = false,
  onOpenAdminPanel,
  onSyncToCloud,
  onLogout,
  onToast,
}: SettingsScreenProps) {
  const isBn = language === 'BANGLA';

  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showExportDialog, setShowExportDialog] = useState(false);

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
      <h1 className="text-lg font-extrabold">{AppStrings.settingsTitle(language)}</h1>

      {/* Profile Summary Card */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-black bg-neutral-100 dark:border-white dark:bg-neutral-900">
            {userProfile.profileImageUri && !avatarLoadFailed ? (
              <img
                src={userProfile.profileImageUri}
                alt={userProfile.driverName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarLoadFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <User className="h-6 w-6" />
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-extrabold">
              {userProfile.driverName || (isBn ? 'ড্রাইভার' : 'Driver')}
            </div>
            <div className="truncate text-xs text-neutral-500">
              {userProfile.carName || 'Car Hisab'} {userProfile.carNumber ? `• ${userProfile.carNumber}` : ''}
            </div>
            <div className="truncate text-[11px] text-neutral-500">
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
          className="shrink-0 rounded-xl bg-black px-3.5 py-2 text-xs font-bold text-white dark:bg-white dark:text-black"
        >
          {isBn ? 'এডিট' : 'Edit'}
        </button>
      </div>

      {/* Verified Admin Control Panel Shortcut (mdmahfuj0987@gmail.com only) */}
      {isAdminUser && onOpenAdminPanel && (
        <button
          type="button"
          onClick={onOpenAdminPanel}
          className="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-2xl border-2 border-black bg-neutral-50 p-4 text-left transition hover:bg-neutral-100 dark:border-white dark:bg-neutral-900 dark:hover:bg-neutral-800"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black text-white dark:bg-white dark:text-black">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold">
                {isBn ? 'এডমিন কন্ট্রোল প্যানেল' : 'Admin Control Panel'}
              </div>
              <div className="truncate text-xs text-neutral-600 dark:text-neutral-400">
                {isBn
                  ? 'সব ইউজার, ট্রিপ, বুকিং, পেমেন্ট ও অথরিটি মেসেজ নিয়ন্ত্রণ করুন'
                  : 'Monitor & manage all users, trips, bookings, payments & messages'}
              </div>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0" />
        </button>
      )}

      {/* Theme Toggle Row */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-neutral-500">
          {isBn ? 'থিম (Pure Black & White)' : 'Theme (Pure Black & White)'}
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
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 text-[11px] font-bold transition ${
                  active
                    ? 'border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                    : 'border-neutral-200 text-neutral-600 dark:border-neutral-800 dark:text-neutral-400'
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
      <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
            {isBn ? 'ভাষা / Language' : 'Language'}
          </span>
          <button
            type="button"
            onClick={onOpenLanguageSettings}
            className="inline-flex items-center gap-1 text-xs font-bold underline underline-offset-2"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{isBn ? 'সব ভাষা দেখুন' : 'All 5 Languages'}</span>
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onLanguageChange('BANGLA')}
            className={`rounded-xl border py-2.5 text-xs font-bold ${
              language === 'BANGLA'
                ? 'border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                : 'border-neutral-200 dark:border-neutral-800'
            }`}
          >
            বাংলা (Bangla)
          </button>
          <button
            type="button"
            onClick={() => onLanguageChange('ENGLISH')}
            className={`rounded-xl border py-2.5 text-xs font-bold ${
              language === 'ENGLISH'
                ? 'border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                : 'border-neutral-200 dark:border-neutral-800'
            }`}
          >
            English
          </button>
        </div>
      </div>

      {/* Shortcuts */}
      <div className="divide-y divide-neutral-200 rounded-2xl border border-neutral-200 bg-white dark:divide-neutral-800 dark:border-neutral-800 dark:bg-neutral-950">
        <button
          type="button"
          onClick={() => setShowExportDialog(true)}
          className="flex w-full items-center justify-between p-4 text-left"
        >
          <div className="flex items-center gap-3">
            <Download className="h-5 w-5" />
            <div>
              <div className="text-sm font-bold">{AppStrings.exportTitle(language)}</div>
              <div className="text-xs text-neutral-500">PDF & Excel CSV</div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-neutral-400" />
        </button>

        <button
          type="button"
          onClick={onOpenVehicleDocs}
          className="flex w-full items-center justify-between p-4 text-left"
        >
          <div className="flex items-center gap-3">
            <FileText className="h-5 w-5" />
            <div>
              <div className="text-sm font-bold">{AppStrings.vehicleDocsTitle(language)}</div>
              <div className="text-xs text-neutral-500">
                {isBn ? 'ট্যাক্স, ফিটনেস ও মবিল ট্র্যাকিং' : 'Documents & Mobil Service'}
              </div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-neutral-400" />
        </button>

        <button
          type="button"
          onClick={onOpenBookings}
          className="flex w-full items-center justify-between p-4 text-left"
        >
          <div className="flex items-center gap-3">
            <CalendarDays className="h-5 w-5" />
            <div>
              <div className="text-sm font-bold">{AppStrings.bookingsTitle(language)}</div>
              <div className="text-xs text-neutral-500">
                {isBn ? 'অগ্রিম ট্রিপ ডায়েরি ও ভাড়া' : 'Advance trips & dues'}
              </div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-neutral-400" />
        </button>

        <button
          type="button"
          onClick={onOpenSubscription}
          className="flex w-full items-center justify-between p-4 text-left"
        >
          <div className="flex items-center gap-3">
            <Star className="h-5 w-5" />
            <div>
              <div className="text-sm font-bold">{AppStrings.subscriptionTitle(language)}</div>
              <div className="text-xs text-neutral-500">{userProfile.currentPlanName}</div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-neutral-400" />
        </button>
      </div>

      {/* Install PWA Card */}
      <PWAInstallButton language={language} variant="card" />

      {/* Backup & Cloud Sync Card */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm font-extrabold">
            {isBn ? 'ক্লাউড সিঙ্ক ও ব্যাকআপ' : 'Cloud Sync & Backup'}
          </div>
          <span className="rounded border border-neutral-300 px-2 py-0.5 text-[10px] font-bold dark:border-neutral-700">
            {cloudUserEmail ? (isBn ? 'Firestore যুক্ত' : 'Firestore Connected') : isBn ? 'অফলাইন' : 'Local Only'}
          </span>
        </div>
        <p className="mt-1 text-xs text-neutral-500">
          {cloudUserEmail
            ? `${isBn ? 'ক্লাউড একাউন্ট:' : 'Cloud account:'} ${cloudUserEmail}`
            : isBn
              ? 'ফ্রি ফায়ারবেস ক্লাউডে আপনার সকল ট্রিপ ও বুকিং নিরাপদে সিঙ্ক করুন'
              : 'Connect Google to sync trips and bookings to Firebase Firestore'}
        </p>

        <button
          type="button"
          disabled={isCloudSyncing}
          onClick={onSyncToCloud}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-black bg-white py-2.5 text-xs font-extrabold text-black hover:bg-neutral-100 disabled:opacity-60 dark:border-white dark:bg-black dark:text-white dark:hover:bg-neutral-900"
        >
          <Cloud className="h-4 w-4" />
          <span>
            {isCloudSyncing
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

        <p className="mt-3 text-[11px] text-neutral-500">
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
            className="flex items-center justify-center gap-1.5 rounded-xl bg-black py-2.5 text-xs font-bold text-white dark:bg-white dark:text-black"
          >
            <HardDriveDownload className="h-4 w-4" />
            <span>{isBn ? 'ব্যাকআপ ডাউনলোড' : 'Download Backup'}</span>
          </button>
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-neutral-300 py-2.5 text-xs font-bold dark:border-neutral-700"
          >
            <HardDriveUpload className="h-4 w-4" />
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
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-black py-3 text-sm font-extrabold hover:bg-neutral-100 dark:border-white/40 dark:hover:bg-neutral-900"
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
        className="block w-full py-2 text-center text-[11px] text-neutral-500"
      >
        {isBn ? 'ভার্সন ৫.২ (MMRK স্পেশাল এডিশন)' : 'Version 5.2 (MMRK Special Edition)'}
      </button>

      {/* Edit Profile Modal */}
      {showEditProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-neutral-300 bg-white p-5 text-black dark:border-neutral-800 dark:bg-neutral-950 dark:text-white">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3 dark:border-neutral-800">
              <h2 className="text-base font-bold">{AppStrings.editCarInfo(language)}</h2>
              <button type="button" onClick={() => setShowEditProfile(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex flex-col items-center gap-2">
              <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-2 border-black bg-neutral-100 dark:border-white dark:bg-neutral-900">
                {userProfile.profileImageUri && !avatarLoadFailed ? (
                  <img
                    src={userProfile.profileImageUri}
                    alt="Avatar"
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarLoadFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <User className="h-8 w-8" />
                )}
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  disabled={isSavingPhoto}
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-bold hover:bg-neutral-100 disabled:opacity-60 dark:border-neutral-700 dark:hover:bg-neutral-900"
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
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-bold hover:bg-neutral-100 disabled:opacity-60 dark:border-neutral-700 dark:hover:bg-neutral-900"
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
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-bold hover:bg-neutral-100 disabled:opacity-60 dark:border-neutral-700 dark:hover:bg-neutral-900"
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
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
              />
              <input
                value={editCarName}
                onChange={(e) => setEditCarName(e.target.value)}
                placeholder={AppStrings.carName(language)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  value={editCarModel}
                  onChange={(e) => setEditCarModel(e.target.value)}
                  placeholder={AppStrings.carModel(language)}
                  className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
                />
                <input
                  value={editCarNumber}
                  onChange={(e) => setEditCarNumber(e.target.value)}
                  placeholder={AppStrings.carNumber(language)}
                  className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
                />
              </div>
              <input
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder={AppStrings.phone(language)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
              />
              <input
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                placeholder={AppStrings.email(language)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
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
                className="w-full rounded-xl bg-black py-2.5 text-sm font-bold text-white dark:bg-white dark:text-black"
              >
                {isBn ? 'সংরক্ষণ করুন' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Secret Admin Key Generator Modal */}
      {showAdminGenerator && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-neutral-300 bg-white p-5 text-black dark:border-neutral-800 dark:bg-neutral-950 dark:text-white">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3 dark:border-neutral-800">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4" />
                <h2 className="text-sm font-bold">Admin Key Generator</h2>
              </div>
              <button type="button" onClick={() => setShowAdminGenerator(false)}>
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
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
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
                  className="w-full rounded-xl bg-black py-2 text-xs font-bold text-white dark:bg-white dark:text-black"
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
                      className="rounded-xl border border-neutral-300 py-2 text-xs font-bold hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                {generatedKey && (
                  <div className="flex items-center justify-between rounded-xl border border-black bg-neutral-100 px-3 py-2 dark:border-white/40 dark:bg-neutral-900">
                    <span className="font-mono text-sm font-bold">{generatedKey}</span>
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
