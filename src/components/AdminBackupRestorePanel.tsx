import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  FileJson,
  HardDriveUpload,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AdminUserBackupRecord,
  AdminUserBundle,
  AppLanguage,
  BackupRestoreMode,
  HydratedBackupPayload,
  RestoreExecutionSummary,
} from '../types/carHisab';
import { formatDateTimeReadable } from '../i18n/appStrings';
import {
  downloadCompactBackupJson,
  hydratePayloadFromSnapshot,
  parseAndHydrateBackupJson,
  serializeCompactBackupFromBundle,
} from '../services/backupRestore';
import { ADMIN_EMAIL, adminFirestore } from '../services/adminFirestore';

interface AdminBackupRestorePanelProps {
  language: AppLanguage;
  adminEmail: string;
  bundle: AdminUserBundle;
  onToast: (msg: string) => void;
  onRequestConfirm: (opts: {
    title: string;
    message: string;
    confirmLabel: string;
    variant: 'primary' | 'danger';
    onConfirm: () => Promise<void>;
  }) => void;
  onAfterRestore: () => Promise<void>;
}

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function AdminBackupRestorePanel({
  language,
  adminEmail,
  bundle,
  onToast,
  onRequestConfirm,
  onAfterRestore,
}: AdminBackupRestorePanelProps) {
  const isBn = language === 'BANGLA';
  const uid = bundle.user.uid;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Pull Up: Cloud Snapshots state
  const [snapshots, setSnapshots] = useState<AdminUserBackupRecord[]>([]);
  const [loadingSnapshots, setLoadingSnapshots] = useState(true);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [savingSnapshot, setSavingSnapshot] = useState(false);

  // Push In: JSON & Staging state
  const [rawJsonInput, setRawJsonInput] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);
  const [stagedPayload, setStagedPayload] = useState<HydratedBackupPayload | null>(null);
  const [restoreMode, setRestoreMode] = useState<BackupRestoreMode>('MERGE_UPDATE');
  const [lastResult, setLastResult] = useState<RestoreExecutionSummary | null>(null);

  const compactStats = useMemo(() => serializeCompactBackupFromBundle(bundle), [bundle]);

  const loadSnapshots = useCallback(async () => {
    setLoadingSnapshots(true);
    setSnapshotError(null);
    try {
      const list = await adminFirestore.fetchUserBackups(uid, 25);
      setSnapshots(list);
    } catch (err) {
      console.error(err);
      setSnapshotError(
        isBn
          ? 'ক্লাউড স্ন্যাপশট লোড করা যায়নি।'
          : 'Failed to load Firestore cloud snapshots.',
      );
    } finally {
      setLoadingSnapshots(false);
    }
  }, [isBn, uid]);

  useEffect(() => {
    setRawJsonInput('');
    setParseError(null);
    setStagedPayload(null);
    setLastResult(null);
    void loadSnapshots();
  }, [loadSnapshots, uid]);

  // Pre-restore diff / impact calculation against current user bundle
  const restoreImpact = useMemo(() => {
    if (!stagedPayload) return null;
    const existingTripIds = new Set(bundle.trips.map((t) => t.id));
    const existingBookingIds = new Set(bundle.bookings.map((b) => b.id));
    const incomingTripIds = new Set(stagedPayload.trips.map((t) => t.id));
    const incomingBookingIds = new Set(stagedPayload.bookings.map((b) => b.id));

    let tripsNew = 0;
    let tripsMatching = 0;
    for (const id of incomingTripIds) {
      if (existingTripIds.has(id)) tripsMatching += 1;
      else tripsNew += 1;
    }
    const tripsToDelete =
      restoreMode === 'REPLACE'
        ? bundle.trips.filter((t) => !incomingTripIds.has(t.id)).length
        : 0;

    let bookingsNew = 0;
    let bookingsMatching = 0;
    for (const id of incomingBookingIds) {
      if (existingBookingIds.has(id)) bookingsMatching += 1;
      else bookingsNew += 1;
    }
    const bookingsToDelete =
      restoreMode === 'REPLACE'
        ? bundle.bookings.filter((b) => !incomingBookingIds.has(b.id)).length
        : 0;

    return {
      tripsNew,
      tripsMatching,
      tripsToDelete,
      bookingsNew,
      bookingsMatching,
      bookingsToDelete,
      targetMismatch:
        Boolean(stagedPayload.meta.targetUserId) && stagedPayload.meta.targetUserId !== uid,
    };
  }, [bundle.bookings, bundle.trips, restoreMode, stagedPayload, uid]);

  const handleDownloadJson = () => {
    const { filename, byteSize } = downloadCompactBackupJson(bundle);
    onToast(
      isBn
        ? `কম্প্যাক্ট JSON ডাউনলোড হয়েছে (${formatByteSize(byteSize)})`
        : `Downloaded ${filename} (${formatByteSize(byteSize)})`,
    );
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(compactStats.json);
      onToast(
        isBn
          ? `কম্প্যাক্ট JSON কপি হয়েছে (${formatByteSize(compactStats.byteSize)})`
          : `Copied compact JSON (${formatByteSize(compactStats.byteSize)})`,
      );
    } catch {
      onToast(isBn ? 'ক্লিপবোর্ডে কপি করা যায়নি' : 'Clipboard copy failed');
    }
  };

  const handleCreateSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSnapshot(true);
    try {
      const created = await adminFirestore.createUserCloudSnapshot(
        bundle,
        snapshotLabel.trim() || 'Admin Restore Point',
        adminEmail || ADMIN_EMAIL,
      );
      setSnapshotLabel('');
      setSnapshots((prev) => [created, ...prev]);
      onToast(
        isBn ? 'ফায়ারস্টোর ক্লাউড স্ন্যাপশট সেভ হয়েছে!' : 'Cloud snapshot saved to Firestore!',
      );
    } catch (err) {
      console.error(err);
      onToast(isBn ? 'স্ন্যাপশট সেভ ব্যর্থ হয়েছে' : 'Failed to save cloud snapshot');
    } finally {
      setSavingSnapshot(false);
    }
  };

  const handleParseJsonText = (text: string) => {
    setLastResult(null);
    const result = parseAndHydrateBackupJson(text, uid, bundle.user.profile);
    if (!result.ok) {
      setParseError(result.error);
      setStagedPayload(null);
      return;
    }
    setParseError(null);
    setStagedPayload(result.payload);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setRawJsonInput(text);
      handleParseJsonText(text);
    } catch {
      setParseError(isBn ? 'ফাইলটি পড়া যায়নি।' : 'Could not read the selected JSON file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleLoadSnapshot = (snap: AdminUserBackupRecord) => {
    setLastResult(null);
    setParseError(null);
    const hydrated = hydratePayloadFromSnapshot(snap, uid, bundle.user.profile);
    setStagedPayload(hydrated);
    onToast(
      isBn
        ? `"${snap.label}" রিস্টোরের জন্য লোড হয়েছে`
        : `Loaded snapshot "${snap.label}" for preview`,
    );
  };

  const handleDownloadSnapshotAsJson = (snap: AdminUserBackupRecord) => {
    const syntheticBundle: AdminUserBundle = {
      user: {
        uid: snap.targetUserId,
        profile: snap.profile,
        language: snap.language,
        themeMode: snap.themeMode,
        createdAtMillis: snap.createdAtMillis,
        updatedAtMillis: snap.updatedAtMillis,
      },
      trips: snap.trips,
      bookings: snap.bookings,
      documents: snap.documents,
      mobilService: snap.mobilService,
      paymentRequests: [],
      messages: [],
    };
    const { filename, byteSize } = downloadCompactBackupJson(syntheticBundle);
    onToast(`Downloaded ${filename} (${formatByteSize(byteSize)})`);
  };

  const handleExecuteRestore = () => {
    if (!stagedPayload || !restoreImpact) return;

    const modeTitle =
      restoreMode === 'REPLACE'
        ? isBn
          ? 'সম্পূর্ণ রিপ্লেস নিশ্চিত করুন'
          : 'Confirm Full Replace Restore'
        : restoreMode === 'MERGE_SKIP'
          ? isBn
            ? 'মার্জ (বিদ্যমান স্কিপ) নিশ্চিত করুন'
            : 'Confirm Merge (Skip Existing IDs)'
          : isBn
            ? 'মার্জ (ম্যাচিং আপডেট) নিশ্চিত করুন'
            : 'Confirm Merge (Update Matching IDs)';

    const tripSummary =
      restoreMode === 'REPLACE'
        ? `${stagedPayload.trips.length} trips written, ${restoreImpact.tripsToDelete} existing trips deleted`
        : restoreMode === 'MERGE_SKIP'
          ? `${restoreImpact.tripsNew} new trips added, ${restoreImpact.tripsMatching} existing trips skipped`
          : `${restoreImpact.tripsNew} new trips added, ${restoreImpact.tripsMatching} matching trips updated`;

    const bookingSummary =
      restoreMode === 'REPLACE'
        ? `${stagedPayload.bookings.length} bookings written, ${restoreImpact.bookingsToDelete} existing bookings deleted`
        : restoreMode === 'MERGE_SKIP'
          ? `${restoreImpact.bookingsNew} new bookings added, ${restoreImpact.bookingsMatching} existing bookings skipped`
          : `${restoreImpact.bookingsNew} new bookings added, ${restoreImpact.bookingsMatching} matching bookings updated`;

    onRequestConfirm({
      title: modeTitle,
      message: `Target user: ${bundle.user.profile.driverName || uid} (${uid}). ${tripSummary}; ${bookingSummary}.${
        restoreMode === 'REPLACE'
          ? ' This will permanently overwrite and remove unbacked records.'
          : ''
      }`,
      confirmLabel:
        restoreMode === 'REPLACE'
          ? isBn
            ? 'রিপ্লেস ও রিস্টোর করুন'
            : 'Replace & Restore'
          : isBn
            ? 'রিস্টোর চালান'
            : 'Execute Restore',
      variant: restoreMode === 'REPLACE' ? 'danger' : 'primary',
      onConfirm: async () => {
        try {
          const result = await adminFirestore.restoreUserFromBackup({
            targetUid: uid,
            payload: stagedPayload,
            mode: restoreMode,
          });
          setLastResult(result);
          await onAfterRestore();
          onToast(
            isBn
              ? `রিস্টোর সম্পন্ন: ${result.tripsWritten} ট্রিপ, ${result.bookingsWritten} বুকিং আপডেট হয়েছে`
              : `Restore complete: ${result.tripsWritten} trips, ${result.bookingsWritten} bookings written`,
          );
        } catch (err) {
          console.error(err);
          onToast(
            isBn
              ? 'রিস্টোর ব্যর্থ হয়েছে। ফায়ারস্টোর অনুমতি বা ডাটা যাচাই করুন।'
              : 'Restore failed. Please check Firestore permissions or payload data.',
          );
        }
      },
    });
  };

  return (
    <div className="space-y-4">
      {/* Top Split: Pull Up (Export & Snapshots) | Push In (JSON & Restore) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* LEFT: PULL UP (EXPORT & CLOUD SNAPSHOTS) */}
        <div className="space-y-4 border-b border-x-border pb-4 xl:col-span-5 xl:border-b-0 xl:border-r xl:pb-0 xl:pr-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileJson className="h-4 w-4 text-x-accent-fg" />
                <h3 className="text-sm font-extrabold text-x-text">
                  {isBn ? 'ডাটা ব্যাকআপ (Pull Up)' : 'Pull Up Backup'}
                </h3>
              </div>
              <span className="font-mono text-[11px] text-x-muted tabular-nums">
                v1 · {formatByteSize(compactStats.byteSize)}
              </span>
            </div>
            <p className="mt-1 text-xs text-x-muted tabular-nums">
              <span>{bundle.trips.length} {isBn ? 'ট্রিপ' : 'trips'}</span>
              <span aria-hidden="true"> · </span>
              <span>{bundle.bookings.length} {isBn ? 'বুকিং' : 'bookings'}</span>
              <span aria-hidden="true"> · </span>
              <span>{bundle.documents ? (isBn ? 'কাগজ আছে' : 'Docs') : (isBn ? 'কাগজ নেই' : 'No docs')}</span>
              <span aria-hidden="true"> · </span>
              <span>{bundle.mobilService ? (isBn ? 'মবিল আছে' : 'Mobil') : (isBn ? 'মবিল নেই' : 'No mobil')}</span>
            </p>
          </div>

          {/* Compact JSON File Actions */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadJson}
              className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-x-accent px-3.5 py-2 text-xs font-bold text-white transition hover:bg-x-accent-hover"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span>{isBn ? 'JSON ডাউনলোড' : 'Download JSON'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyJson()}
              className="flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-x-border-strong bg-x-bg px-3.5 py-2 text-xs font-bold text-x-text transition hover:bg-x-hover"
            >
              <Copy className="h-3.5 w-3.5 shrink-0" />
              <span>{isBn ? 'কপি JSON' : 'Copy JSON'}</span>
            </button>
          </div>

          {/* Save Firestore Cloud Snapshot */}
          <form
            onSubmit={handleCreateSnapshot}
            className="space-y-2 border-t border-x-border pt-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-x-text">
                <Cloud className="h-3.5 w-3.5 text-x-accent-fg" />
                <span>{isBn ? 'ফায়ারস্টোর ক্লাউড স্ন্যাপশট' : 'Firestore Cloud Snapshots'}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadSnapshots()}
                disabled={loadingSnapshots}
                className="rounded-lg p-1 text-x-muted transition hover:bg-x-hover hover:text-x-text"
                aria-label="Refresh Snapshots"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingSnapshots ? 'animate-spin text-x-accent-fg' : ''}`} />
              </button>
            </div>

            <div className="flex gap-2">
              <input
                value={snapshotLabel}
                onChange={(e) => setSnapshotLabel(e.target.value)}
                maxLength={100}
                placeholder={isBn ? 'স্ন্যাপশট নোট (যেমন: মাসিক ব্যাকআপ)' : 'Snapshot label (optional)'}
                className="min-w-0 flex-1 rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
              <button
                type="submit"
                disabled={savingSnapshot}
                className="flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-x-accent px-3 py-2 text-xs font-bold text-white transition hover:bg-x-accent-hover disabled:bg-x-toggle-off disabled:text-x-muted"
              >
                <Cloud className="h-3.5 w-3.5" />
                <span>{savingSnapshot ? '...' : isBn ? 'সেভ স্ন্যাপশট' : 'Save Snapshot'}</span>
              </button>
            </div>
          </form>

          {/* Saved Cloud Snapshots List */}
          <div className="max-h-[340px] divide-y divide-x-border overflow-y-auto border-t border-x-border">
            {loadingSnapshots ? (
              <div className="space-y-2 py-3">
                {[1, 2].map((n) => (
                  <div key={n} className="h-12 animate-pulse rounded-lg bg-x-bg" />
                ))}
              </div>
            ) : snapshotError ? (
              <div className="py-4 text-xs text-red-500">{snapshotError}</div>
            ) : snapshots.length === 0 ? (
              <div className="py-6 text-center text-xs text-x-muted">
                {isBn
                  ? 'এই ইউজারের কোনো ক্লাউড স্ন্যাপশট এখনো নেই।'
                  : 'No Firestore cloud snapshots saved for this user yet.'}
              </div>
            ) : (
              snapshots.map((snap) => (
                <div key={snap.backupId} className="flex items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-x-text">{snap.label}</div>
                    <div className="mt-0.5 text-[11px] text-x-muted tabular-nums">
                      <span>{formatDateTimeReadable(snap.createdAtMillis)}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{snap.counts.trips}T / {snap.counts.bookings}B</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleLoadSnapshot(snap)}
                      className="whitespace-nowrap rounded-lg bg-x-accent px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-x-accent-hover"
                    >
                      {isBn ? 'লোড' : 'Load'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadSnapshotAsJson(snap)}
                      className="rounded-lg border border-x-border-strong bg-x-bg p-1.5 text-x-text transition hover:bg-x-hover"
                      aria-label="Download snapshot as JSON"
                      title="Download snapshot as compact JSON"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onRequestConfirm({
                          title: isBn ? 'স্ন্যাপশট মুছবেন?' : 'Delete Cloud Snapshot?',
                          message: `"${snap.label}" (${formatDateTimeReadable(snap.createdAtMillis)})`,
                          confirmLabel: isBn ? 'মুছে ফেলুন' : 'Delete',
                          variant: 'danger',
                          onConfirm: async () => {
                            await adminFirestore.deleteUserCloudSnapshot(snap.backupId);
                            setSnapshots((prev) => prev.filter((s) => s.backupId !== snap.backupId));
                            onToast(isBn ? 'স্ন্যাপশট মুছে ফেলা হয়েছে' : 'Snapshot deleted');
                          },
                        })
                      }
                      className="rounded-lg border border-red-500/30 p-1.5 text-red-500 transition hover:bg-red-500/10"
                      aria-label="Delete snapshot"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* RIGHT: PUSH IN (IMPORT JSON & RESTORE) */}
        <div className="space-y-4 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <HardDriveUpload className="h-4 w-4 text-x-accent-fg" />
              <h3 className="text-sm font-extrabold text-x-text">
                {isBn ? 'ডাটা রিস্টোর (Push In)' : 'Push In & Restore'}
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleFileUpload(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-x-border-strong bg-x-bg px-3 py-1.5 text-xs font-bold text-x-text transition hover:bg-x-hover"
              >
                <Upload className="h-3.5 w-3.5 text-x-accent-fg" />
                <span>{isBn ? 'JSON ফাইল আপলোড' : 'Upload .json'}</span>
              </button>
            </div>
          </div>

          {/* Paste Compact JSON Input */}
          <div className="space-y-2">
            <textarea
              rows={4}
              value={rawJsonInput}
              onChange={(e) => {
                setRawJsonInput(e.target.value);
                if (!e.target.value.trim()) {
                  setParseError(null);
                  setStagedPayload(null);
                }
              }}
              placeholder={
                isBn
                  ? 'এখানে ব্যাকআপ JSON পেস্ট করুন অথবা উপরে থেকে .json ফাইল / বাম দিক থেকে ক্লাউড স্ন্যাপশট লোড করুন...'
                  : 'Paste compact backup JSON here, upload a .json file above, or Load a cloud snapshot from the left...'
              }
              className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 font-mono text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-x-muted">
                {isBn
                  ? 'ফাঁকা/অনুপস্থিত ফিল্ডগুলো স্বয়ংক্রিয়ভাবে ডিফল্ট মানে পূর্ণ হবে।'
                  : 'Missing blank fields are safely re-hydrated to typed defaults before restore.'}
              </span>
              <div className="flex shrink-0 items-center gap-2">
                {rawJsonInput.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setRawJsonInput('');
                      setParseError(null);
                      setStagedPayload(null);
                    }}
                    className="whitespace-nowrap rounded-lg border border-x-border-strong bg-x-bg px-2.5 py-1.5 text-xs font-semibold text-x-text transition hover:bg-x-hover"
                  >
                    {isBn ? 'মুছুন' : 'Clear'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleParseJsonText(rawJsonInput)}
                  disabled={!rawJsonInput.trim()}
                  className="whitespace-nowrap rounded-xl bg-x-accent px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-x-accent-hover disabled:bg-x-toggle-off disabled:text-x-muted"
                >
                  {isBn ? 'যাচাই ও প্রিভিউ' : 'Validate JSON'}
                </button>
              </div>
            </div>
          </div>

          {/* Safe Parse / Version Error Display */}
          {parseError && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs font-semibold text-red-500">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{parseError}</span>
            </div>
          )}

          {/* Staged Restore Preview & Mode Controls */}
          {stagedPayload && restoreImpact && (
            <div className="space-y-3 rounded-xl border border-x-border bg-x-bg p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-x-border pb-2.5">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-x-text">
                    {stagedPayload.sourceKind === 'CLOUD_SNAPSHOT'
                      ? `${isBn ? 'ক্লাউড স্ন্যাপশট' : 'Cloud Snapshot'}: ${stagedPayload.sourceLabel}`
                      : isBn
                        ? 'যাচাইকৃত JSON ব্যাকআপ'
                        : 'Validated JSON Backup'}
                  </div>
                  <div className="mt-0.5 text-[11px] text-x-muted tabular-nums">
                    <span>Schema v{stagedPayload.meta.version}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{new Date(stagedPayload.meta.exportedAt).toLocaleString()}</span>
                    {stagedPayload.meta.targetUserId && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono">Source: {stagedPayload.meta.targetUserId}</span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStagedPayload(null)}
                  className="text-xs font-semibold text-x-muted transition hover:text-x-text"
                >
                  {isBn ? 'বাতিল' : 'Dismiss'}
                </button>
              </div>

              {restoreImpact.targetMismatch && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] font-semibold text-amber-500">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    {isBn
                      ? `সতর্কতা: এই ব্যাকআপটি অন্য ইউজার (${stagedPayload.meta.targetUserId}) থেকে নেওয়া হয়েছে। রিস্টোর করলে তা বর্তমান ইউজার (${uid})-এ লেখা হবে।`
                      : `Notice: Backup originates from user "${stagedPayload.meta.targetUserId}". Restoring will write records into selected user "${uid}".`}
                  </span>
                </div>
              )}

              {/* Hydrated Record Summary */}
              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <div className="rounded-lg border border-x-border bg-x-surface px-2.5 py-2">
                  <div className="text-[11px] text-x-muted">{isBn ? 'প্রোফাইল' : 'Profile'}</div>
                  <div className="mt-0.5 font-bold text-x-text">
                    {stagedPayload.profile ? (stagedPayload.profile.driverName || 'Included') : 'Omitted'}
                  </div>
                </div>
                <div className="rounded-lg border border-x-border bg-x-surface px-2.5 py-2">
                  <div className="text-[11px] text-x-muted">{isBn ? 'ট্রিপ' : 'Trips'}</div>
                  <div className="mt-0.5 font-mono font-bold text-x-text tabular-nums">{stagedPayload.trips.length}</div>
                </div>
                <div className="rounded-lg border border-x-border bg-x-surface px-2.5 py-2">
                  <div className="text-[11px] text-x-muted">{isBn ? 'বুকিং' : 'Bookings'}</div>
                  <div className="mt-0.5 font-mono font-bold text-x-text tabular-nums">{stagedPayload.bookings.length}</div>
                </div>
                <div className="rounded-lg border border-x-border bg-x-surface px-2.5 py-2">
                  <div className="text-[11px] text-x-muted">{isBn ? 'কাগজ ও মবিল' : 'Docs & Mobil'}</div>
                  <div className="mt-0.5 font-bold text-x-text">
                    {stagedPayload.documents || stagedPayload.mobilService
                      ? `${stagedPayload.documents ? 'Docs' : ''}${stagedPayload.documents && stagedPayload.mobilService ? ' + ' : ''}${stagedPayload.mobilService ? 'Mobil' : ''}`
                      : 'None'}
                  </div>
                </div>
              </div>

              {/* Restore Mode Picker */}
              <div className="space-y-1.5">
                <div className="text-xs font-extrabold text-x-text">
                  {isBn ? 'রিস্টোর মোড নির্বাচন করুন' : 'Restore Strategy'}
                </div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                  {(
                    [
                      [
                        'MERGE_UPDATE',
                        isBn ? 'মার্জ (আপডেট)' : 'Merge · Update IDs',
                        isBn ? 'একই ID আপডেট + নতুন যোগ' : 'Update matching IDs & add new',
                      ],
                      [
                        'MERGE_SKIP',
                        isBn ? 'মার্জ (স্কিপ)' : 'Merge · Skip IDs',
                        isBn ? 'বিদ্যমান রাখুন, শুধু নতুন যোগ' : 'Keep existing, add missing IDs',
                      ],
                      [
                        'REPLACE',
                        isBn ? 'সম্পূর্ণ রিপ্লেস' : 'Full Replace',
                        isBn ? 'পুরনো মুছে সম্পূর্ণ প্রতিস্থাপন' : 'Overwrite & prune extra records',
                      ],
                    ] as Array<[BackupRestoreMode, string, string]>
                  ).map(([modeKey, title, desc]) => {
                    const active = restoreMode === modeKey;
                    const isDanger = modeKey === 'REPLACE';
                    return (
                      <button
                        key={modeKey}
                        type="button"
                        onClick={() => setRestoreMode(modeKey)}
                        className={`rounded-xl border px-3 py-2 text-left transition ${
                          active
                            ? isDanger
                              ? 'border-red-600 bg-red-600 text-white'
                              : 'border-x-accent-border bg-x-accent text-white'
                            : 'border-x-border bg-x-surface text-x-text hover:bg-x-hover'
                        }`}
                      >
                        <div className="whitespace-nowrap text-xs font-bold">{title}</div>
                        <div
                          className={`mt-0.5 text-[11px] ${
                            active ? 'text-white/90' : 'text-x-muted'
                          }`}
                        >
                          {desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live Impact Line & Execute Button */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-x-border pt-2.5">
                <div className="text-[11px] text-x-muted tabular-nums">
                  {restoreMode === 'MERGE_UPDATE' && (
                    <span>
                      +{restoreImpact.tripsNew} new trips · {restoreImpact.tripsMatching} updated · +
                      {restoreImpact.bookingsNew} new bookings · {restoreImpact.bookingsMatching} updated
                    </span>
                  )}
                  {restoreMode === 'MERGE_SKIP' && (
                    <span>
                      +{restoreImpact.tripsNew} new trips ({restoreImpact.tripsMatching} skipped) · +
                      {restoreImpact.bookingsNew} new bookings ({restoreImpact.bookingsMatching} skipped)
                    </span>
                  )}
                  {restoreMode === 'REPLACE' && (
                    <span className="font-semibold text-red-500">
                      Writes {stagedPayload.trips.length} trips / {stagedPayload.bookings.length} bookings ·
                      Deletes {restoreImpact.tripsToDelete} trips / {restoreImpact.bookingsToDelete} bookings
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleExecuteRestore}
                  className={`flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold text-white transition ${
                    restoreMode === 'REPLACE'
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-x-accent hover:bg-x-accent-hover'
                  }`}
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  <span>{isBn ? 'রিস্টোর নিশ্চিত করুন' : 'Restore to User'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Last Restore Result Banner */}
          {lastResult && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-500 tabular-nums">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <div>
                  {isBn ? 'রিস্টোর সফলভাবে সম্পন্ন হয়েছে' : 'Restore completed successfully'} ({lastResult.mode})
                </div>
                <div className="mt-0.5 text-[11px] opacity-90">
                  Trips: {lastResult.tripsWritten} written, {lastResult.tripsSkipped} skipped,{' '}
                  {lastResult.tripsDeleted} deleted · Bookings: {lastResult.bookingsWritten} written,{' '}
                  {lastResult.bookingsSkipped} skipped, {lastResult.bookingsDeleted} deleted
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
