import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Camera,
  CheckCircle2,
  Droplets,
  Edit3,
  FileText,
  Gauge,
  Wrench,
  X,
} from 'lucide-react';
import type { AppLanguage, MobilServiceInfo, VehicleDocuments } from '../types/carHisab';
import { AppStrings, formatDateDdMmmYyyy } from '../i18n/appStrings';
import { parseDateStringToMillis } from '../hooks/useCarHisabStore';

function normalizeBengaliDigits(value: string): string {
  const digits: Record<string, string> = {
    '০': '0',
    '১': '1',
    '২': '2',
    '৩': '3',
    '৪': '4',
    '৫': '5',
    '৬': '6',
    '৭': '7',
    '৮': '8',
    '৯': '9',
  };
  return value.replace(/[০-৯]/g, (digit) => digits[digit] || digit);
}

function extractDocumentExpiry(text: string): string {
  const normalized = normalizeBengaliDigits(text);
  const matches = normalized.match(/(?:\b\d{1,2}(?:\/|-|\.)\d{1,2}(?:\/|-|\.)\d{2,4}\b|\b\d{4}(?:\/|-|\.)\d{1,2}(?:\/|-|\.)\d{1,2}\b)/g) || [];
  for (const match of matches.reverse()) {
    const parts = match.replace(/\./g, '/').replace(/-/g, '/').split('/').map((part) => Number(part));
    if (parts.length !== 3) continue;
    let year: number;
    let month: number;
    let day: number;
    if (parts[0] > 31) {
      [year, month, day] = parts;
    } else {
      [day, month, year] = parts;
      if (year < 100) year += 2000;
    }
    if (year >= 2000 && year <= 2100 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }
  return '';
}

function extractDocumentNumber(text: string): string {
  const normalized = normalizeBengaliDigits(text);
  const lines = normalized.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  for (const line of lines) {
    if (!/(নম্বর|নং|number|no[.:])/i.test(line)) continue;
    const candidate = line
      .replace(/.*?(?:নম্বর|নং|number|no[.:])/i, '')
      .replace(/[^A-Za-z0-9-]/g, '')
      .trim();
    if (candidate.length >= 4) return candidate;
  }
  return '';
}

async function compressDocumentImage(file: File): Promise<string> {
  const source = await new Promise<HTMLImageElement>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Unable to read image'));
      image.src = String(reader.result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

  const maxDimension = 1600;
  const scale = Math.min(1, maxDimension / Math.max(source.width, source.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Image processing is unavailable');
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}

interface VehicleDocumentsScreenProps {
  language: AppLanguage;
  documents: VehicleDocuments;
  mobilService: MobilServiceInfo;
  onUpdateDocuments: (docs: VehicleDocuments) => void;
  onUpdateMobilService: (service: MobilServiceInfo) => void;
  onLogMobilChanged: (newKm: number, brand: string, cost: number) => void;
  onUpdateOdometer: (newKm: number) => void;
  onBack: () => void;
}

type DocKey = 'TAX' | 'FITNESS' | 'INSURANCE' | 'LICENSE';

export function VehicleDocumentsScreen({
  language,
  documents,
  mobilService,
  onUpdateDocuments,
  onUpdateMobilService,
  onLogMobilChanged,
  onUpdateOdometer,
  onBack,
}: VehicleDocumentsScreenProps) {
  const isBn = language === 'BANGLA';
  const [activeTab, setActiveTab] = useState<'DOCS' | 'MOBIL'>('DOCS');

  const [editingDoc, setEditingDoc] = useState<DocKey | null>(null);
  const [docNumberInput, setDocNumberInput] = useState('');
  const [docDateInput, setDocDateInput] = useState('');
  const [docPhotoUri, setDocPhotoUri] = useState('');
  const [isScanningDoc, setIsScanningDoc] = useState(false);

  const [showMobilModal, setShowMobilModal] = useState(false);
  const [mobilKmInput, setMobilKmInput] = useState('');
  const [mobilBrandInput, setMobilBrandInput] = useState(mobilService.mobilBrandGrade);
  const [mobilCostInput, setMobilCostInput] = useState('');

  const [showOdoModal, setShowOdoModal] = useState(false);
  const [odoInput, setOdoInput] = useState(String(Math.round(mobilService.currentOdometerKm)));

  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  const docRows: Array<{
    key: DocKey;
    title: string;
    num: string;
    expiry: number;
  }> = [
    {
      key: 'TAX',
      title: AppStrings.taxToken(language),
      num: documents.taxTokenNumber,
      expiry: documents.taxTokenExpiryMillis,
    },
    {
      key: 'FITNESS',
      title: AppStrings.fitnessCertificate(language),
      num: documents.fitnessNumber,
      expiry: documents.fitnessExpiryMillis,
    },
    {
      key: 'INSURANCE',
      title: AppStrings.insurancePolicy(language),
      num: documents.insuranceNumber,
      expiry: documents.insuranceExpiryMillis,
    },
    {
      key: 'LICENSE',
      title: AppStrings.drivingLicense(language),
      num: documents.drivingLicenseNumber,
      expiry: documents.drivingLicenseExpiryMillis,
    },
  ];

  const openEditDoc = (key: DocKey, currentNum: string, currentExpiry: number) => {
    setEditingDoc(key);
    setDocNumberInput(currentNum);
    setDocPhotoUri(
      key === 'TAX'
        ? documents.taxTokenPhotoUri || ''
        : key === 'FITNESS'
          ? documents.fitnessPhotoUri || ''
          : key === 'INSURANCE'
            ? documents.insurancePhotoUri || ''
            : documents.drivingLicensePhotoUri || '',
    );
    setIsScanningDoc(false);
    const d = new Date(currentExpiry > 0 ? currentExpiry : now);
    setDocDateInput(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate(),
      ).padStart(2, '0')}`,
    );
  };

  const handleDocumentPhoto = async (file: File | undefined) => {
    if (!file) return;
    setIsScanningDoc(true);
    try {
      const photoUri = await compressDocumentImage(file);
      setDocPhotoUri(photoUri);

      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('eng');
      const { data } = await worker.recognize(photoUri);
      await worker.terminate();

      const detectedNumber = extractDocumentNumber(data.text);
      const detectedExpiry = extractDocumentExpiry(data.text);
      if (detectedNumber) setDocNumberInput(detectedNumber);
      if (detectedExpiry) setDocDateInput(detectedExpiry);
    } catch {
      // The photo remains saved even if OCR is unavailable or cannot read it.
    } finally {
      setIsScanningDoc(false);
    }
  };

  const saveEditDoc = () => {
    if (!editingDoc) return;
    const ms = parseDateStringToMillis(docDateInput);
    const num = docNumberInput.trim();
    const updated = { ...documents };
    if (editingDoc === 'TAX') {
      updated.taxTokenNumber = num;
      updated.taxTokenExpiryMillis = ms;
      updated.taxTokenPhotoUri = docPhotoUri;
    } else if (editingDoc === 'FITNESS') {
      updated.fitnessNumber = num;
      updated.fitnessExpiryMillis = ms;
      updated.fitnessPhotoUri = docPhotoUri;
    } else if (editingDoc === 'INSURANCE') {
      updated.insuranceNumber = num;
      updated.insuranceExpiryMillis = ms;
      updated.insurancePhotoUri = docPhotoUri;
    } else if (editingDoc === 'LICENSE') {
      updated.drivingLicenseNumber = num;
      updated.drivingLicenseExpiryMillis = ms;
      updated.drivingLicensePhotoUri = docPhotoUri;
    }
    onUpdateDocuments(updated);
    setEditingDoc(null);
  };

  const kmSinceMobil = Math.max(0, mobilService.currentOdometerKm - mobilService.lastMobilChangeKm);
  const mobilProgress = Math.min(
    100,
    Math.round((kmSinceMobil / Math.max(1, mobilService.mobilChangeIntervalKm)) * 100),
  );
  const mobilRemaining = mobilService.mobilChangeIntervalKm - kmSinceMobil;

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 pb-12 pt-4">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-x-border-strong bg-x-surface text-x-text transition hover:bg-x-hover"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="text-lg font-extrabold text-x-text">{AppStrings.vehicleDocsTitle(language)}</h1>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-x-border bg-x-surface p-1">
        <button
          type="button"
          onClick={() => setActiveTab('DOCS')}
          className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
            activeTab === 'DOCS'
              ? 'bg-x-accent text-white'
              : 'text-x-muted hover:text-x-text'
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          <span>{AppStrings.vehicleDocsTab(language)}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('MOBIL')}
          className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
            activeTab === 'MOBIL'
              ? 'bg-x-accent text-white'
              : 'text-x-muted hover:text-x-text'
          }`}
        >
          <Droplets className="h-3.5 w-3.5" />
          <span>{AppStrings.mobilServiceTab(language)}</span>
        </button>
      </div>

      {activeTab === 'DOCS' ? (
        <div className="space-y-3">
          {docRows.map((row) => {
            const daysLeft = Math.ceil((row.expiry - now) / dayMs);
            const expired = daysLeft <= 0;
            const soon = daysLeft > 0 && daysLeft <= 30;
            return (
              <div
                key={row.key}
                className={`rounded-2xl border p-4 ${
                  expired
                    ? 'border-red-500/40 bg-red-500/5'
                    : soon
                      ? 'border-amber-500/40 bg-x-surface'
                      : 'border-x-border bg-x-surface'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-x-text">{row.title}</h3>
                    <div className="mt-1 text-xs text-x-muted">
                      {row.num ? `#${row.num}` : isBn ? 'নম্বর যুক্ত করা হয়নি' : 'Number not set'} ·{' '}
                      {formatDateDdMmmYyyy(row.expiry)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-bold tabular-nums ${
                        expired
                          ? 'text-red-500'
                          : soon
                            ? 'text-amber-500'
                            : 'text-emerald-500'
                      }`}
                    >
                      {expired ? (
                        <AlertCircle className="h-3.5 w-3.5" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      {expired
                        ? isBn
                          ? `মেয়াদ শেষ (${Math.abs(daysLeft)} দিন)`
                          : `Expired (${Math.abs(daysLeft)}d)`
                        : isBn
                          ? `${daysLeft} দিন বাকি`
                          : `${daysLeft} days left`}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditDoc(row.key, row.num, row.expiry)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-x-border-strong bg-x-bg text-x-text transition hover:border-x-accent-border hover:text-x-accent-fg"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Odometer Card */}
          <div className="rounded-2xl border border-x-border bg-x-surface p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Gauge className="h-5 w-5 text-x-accent-fg" />
                <div>
                  <div className="text-xs text-x-muted">
                    {isBn ? 'বর্তমান ওডোমিটার' : 'Current Odometer'}
                  </div>
                  <div className="text-xl font-black text-x-text tabular-nums">
                    {Math.round(mobilService.currentOdometerKm).toLocaleString('en-US')} KM
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOdoInput(String(Math.round(mobilService.currentOdometerKm)));
                  setShowOdoModal(true);
                }}
                className="min-h-[38px] rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-xs font-bold text-x-text transition hover:bg-x-hover"
              >
                {AppStrings.updateOdometerTitle(language)}
              </button>
            </div>
          </div>

          {/* Mobil Status Card */}
          <div
            className={`rounded-2xl border p-4 ${
              mobilRemaining <= 0
                ? 'border-red-500/50 bg-x-surface'
                : 'border-x-border bg-x-surface'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold text-x-text">{AppStrings.mobilStatus(language)}</h3>
                <p className="text-xs text-x-muted">
                  {mobilService.mobilBrandGrade} · {isBn ? 'ইন্টারভ্যাল:' : 'Interval:'}{' '}
                  {mobilService.mobilChangeIntervalKm} KM
                </p>
              </div>
              <span
                className={`text-xs font-extrabold tabular-nums ${
                  mobilRemaining <= 0 ? 'text-red-500' : 'text-x-accent-fg'
                }`}
              >
                {mobilRemaining <= 0
                  ? isBn
                    ? 'পরিবর্তন জরুরি!'
                    : 'Change Due!'
                  : `${Math.round(mobilRemaining)} KM ${isBn ? 'বাকি' : 'left'}`}
              </span>
            </div>

            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-x-toggle-off">
              <div
                style={{ width: `${mobilProgress}%` }}
                className={`h-full transition-all ${
                  mobilRemaining <= 0 ? 'bg-red-500' : 'bg-x-chart-primary'
                }`}
              />
            </div>

            <div className="mt-2 flex justify-between text-[11px] text-x-muted tabular-nums">
              <span>
                {isBn ? 'সর্বশেষ পরিবর্তন:' : 'Last Change:'}{' '}
                {Math.round(mobilService.lastMobilChangeKm)} KM
              </span>
              <span>
                {isBn ? 'চলেছে:' : 'Driven:'} {Math.round(kmSinceMobil)} KM ({mobilProgress}%)
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setMobilKmInput(String(Math.round(mobilService.currentOdometerKm)));
                setMobilBrandInput(mobilService.mobilBrandGrade);
                setMobilCostInput('');
                setShowMobilModal(true);
              }}
              className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-x-accent py-3 text-xs font-bold text-white transition hover:bg-x-accent-hover"
            >
              <Droplets className="h-4 w-4" />
              <span>{AppStrings.logMobilChange(language)}</span>
            </button>
          </div>

          {/* Parts Checklist */}
          <div className="rounded-2xl border border-x-border bg-x-surface p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-x-text">
              <Wrench className="h-4 w-4 text-x-accent-fg" />
              <span>{isBn ? 'অন্যান্য পার্টস চেকআপ' : 'Service Checkpoints'}</span>
            </h3>
            <div className="space-y-2.5">
              {[
                {
                  label: isBn ? 'এয়ার ফিল্টার (৫,০০০ কিমি)' : 'Air Filter (5,000 km)',
                  lastKm: mobilService.lastAirFilterKm,
                  onMark: () =>
                    onUpdateMobilService({
                      ...mobilService,
                      lastAirFilterKm: mobilService.currentOdometerKm,
                    }),
                },
                {
                  label: isBn ? 'ব্রেক প্যাড চেক (১০,০০০ কিমি)' : 'Brake Check (10,000 km)',
                  lastKm: mobilService.lastBrakeCheckKm,
                  onMark: () =>
                    onUpdateMobilService({
                      ...mobilService,
                      lastBrakeCheckKm: mobilService.currentOdometerKm,
                    }),
                },
                {
                  label: isBn ? 'গিয়ার অয়েল (২০,০০০ কিমি)' : 'Gear Oil (20,000 km)',
                  lastKm: mobilService.lastGearOilKm,
                  onMark: () =>
                    onUpdateMobilService({
                      ...mobilService,
                      lastGearOilKm: mobilService.currentOdometerKm,
                    }),
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between rounded-xl border border-x-border bg-x-bg p-3"
                >
                  <div>
                    <div className="text-xs font-bold text-x-text">{item.label}</div>
                    <div className="text-[11px] text-x-muted tabular-nums">
                      {isBn ? 'সর্বশেষ:' : 'Last:'} {Math.round(item.lastKm)} KM
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={item.onMark}
                    className="min-h-[34px] rounded-lg border border-x-border-strong bg-x-surface px-2.5 py-1 text-[11px] font-bold text-x-text transition hover:border-x-accent-border hover:text-x-accent-fg"
                  >
                    {isBn ? 'আপডেট' : 'Mark Done'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Edit Document Modal */}
      {editingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-x-border-strong bg-x-bg p-5 text-x-text">
            <div className="flex items-center justify-between border-b border-x-border pb-3">
              <h2 className="text-sm font-bold text-x-text">{isBn ? 'কাগজের তথ্য আপডেট' : 'Update Document'}</h2>
              <button
                type="button"
                onClick={() => setEditingDoc(null)}
                className="rounded-lg p-1 text-x-muted transition hover:bg-x-hover hover:text-x-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div className="space-y-2">
                {docPhotoUri && (
                  <img
                    src={docPhotoUri}
                    alt={isBn ? 'ডকুমেন্টের ছবি' : 'Document photo'}
                    className="h-32 w-full rounded-xl border border-x-border object-cover"
                  />
                )}
                <label className="flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-xs font-bold text-x-text transition hover:border-x-accent-border">
                  <Camera className="h-4 w-4 text-x-accent-fg" />
                  <span>
                    {isScanningDoc
                      ? isBn
                        ? 'ছবি পড়া হচ্ছে...'
                        : 'Scanning document...'
                      : isBn
                        ? 'ক্যামেরা / ছবি যোগ করুন'
                        : 'Capture or add photo'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(event) => void handleDocumentPhoto(event.target.files?.[0])}
                  />
                </label>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-x-text">
                  {isBn ? 'ডকুমেন্ট নম্বর' : 'Document Number'}
                </label>
                <input
                  type="text"
                  value={docNumberInput}
                  onChange={(e) => setDocNumberInput(e.target.value)}
                  className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-x-text">
                  <Calendar className="h-3.5 w-3.5 text-x-accent-fg" />
                  {isBn ? 'মেয়াদ শেষের তারিখ' : 'Expiry Date'}
                </label>
                <input
                  type="date"
                  value={docDateInput}
                  onChange={(e) => setDocDateInput(e.target.value)}
                  className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                />
              </div>
              <button
                type="button"
                onClick={saveEditDoc}
                className="min-h-[42px] w-full rounded-xl bg-x-accent py-2.5 text-sm font-bold text-white transition hover:bg-x-accent-hover"
              >
                {isBn ? 'সংরক্ষণ করুন' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Log Mobil Change Modal */}
      {showMobilModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-x-border-strong bg-x-bg p-5 text-x-text">
            <div className="flex items-center justify-between border-b border-x-border pb-3">
              <h2 className="text-sm font-bold text-x-text">{AppStrings.logMobilChange(language)}</h2>
              <button
                type="button"
                onClick={() => setShowMobilModal(false)}
                className="rounded-lg p-1 text-x-muted transition hover:bg-x-hover hover:text-x-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <input
                type="number"
                value={mobilKmInput}
                onChange={(e) => setMobilKmInput(e.target.value)}
                placeholder={isBn ? 'বর্তমান কিমি (Odometer KM)' : 'Current KM'}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
              <input
                type="text"
                value={mobilBrandInput}
                onChange={(e) => setMobilBrandInput(e.target.value)}
                placeholder={isBn ? 'মবিল ব্র্যান্ড ও গ্রেড' : 'Brand & Grade (e.g. 10W-40)'}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
              <input
                type="number"
                value={mobilCostInput}
                onChange={(e) => setMobilCostInput(e.target.value)}
                placeholder={isBn ? 'খরচ (৳) - ঐচ্ছিক' : 'Cost (৳) - Optional'}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
              <button
                type="button"
                onClick={() => {
                  onLogMobilChanged(
                    Number.parseFloat(mobilKmInput) || mobilService.currentOdometerKm,
                    mobilBrandInput,
                    Number.parseFloat(mobilCostInput) || 0,
                  );
                  setShowMobilModal(false);
                }}
                className="min-h-[42px] w-full rounded-xl bg-x-accent py-2.5 text-sm font-bold text-white transition hover:bg-x-accent-hover"
              >
                {isBn ? 'নিশ্চিত করুন' : 'Save Mobil Change'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Update Odometer Modal */}
      {showOdoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-x-border-strong bg-x-bg p-5 text-x-text">
            <div className="flex items-center justify-between border-b border-x-border pb-3">
              <h2 className="text-sm font-bold text-x-text">{AppStrings.updateOdometerTitle(language)}</h2>
              <button
                type="button"
                onClick={() => setShowOdoModal(false)}
                className="rounded-lg p-1 text-x-muted transition hover:bg-x-hover hover:text-x-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <input
                type="number"
                value={odoInput}
                onChange={(e) => setOdoInput(e.target.value)}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
              <button
                type="button"
                onClick={() => {
                  onUpdateOdometer(Number.parseFloat(odoInput) || 0);
                  setShowOdoModal(false);
                }}
                className="min-h-[42px] w-full rounded-xl bg-x-accent py-2.5 text-sm font-bold text-white transition hover:bg-x-accent-hover"
              >
                {isBn ? 'আপডেট করুন' : 'Update'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
