import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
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

type DocKey = 'TAX' | 'FITNESS' | 'ROUTE' | 'INSURANCE' | 'LICENSE';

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
      key: 'ROUTE',
      title: AppStrings.routePermit(language),
      num: documents.routePermitNumber,
      expiry: documents.routePermitExpiryMillis,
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
    const d = new Date(currentExpiry > 0 ? currentExpiry : now);
    setDocDateInput(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate(),
      ).padStart(2, '0')}`,
    );
  };

  const saveEditDoc = () => {
    if (!editingDoc) return;
    const ms = parseDateStringToMillis(docDateInput);
    const num = docNumberInput.trim();
    const updated = { ...documents };
    if (editingDoc === 'TAX') {
      updated.taxTokenNumber = num;
      updated.taxTokenExpiryMillis = ms;
    } else if (editingDoc === 'FITNESS') {
      updated.fitnessNumber = num;
      updated.fitnessExpiryMillis = ms;
    } else if (editingDoc === 'ROUTE') {
      updated.routePermitNumber = num;
      updated.routePermitExpiryMillis = ms;
    } else if (editingDoc === 'INSURANCE') {
      updated.insuranceNumber = num;
      updated.insuranceExpiryMillis = ms;
    } else if (editingDoc === 'LICENSE') {
      updated.drivingLicenseNumber = num;
      updated.drivingLicenseExpiryMillis = ms;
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
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="text-lg font-extrabold">{AppStrings.vehicleDocsTitle(language)}</h1>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-neutral-200 bg-neutral-100 p-1 dark:border-neutral-800 dark:bg-neutral-900">
        <button
          type="button"
          onClick={() => setActiveTab('DOCS')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
            activeTab === 'DOCS'
              ? 'bg-black text-white dark:bg-white dark:text-black'
              : 'text-neutral-600 dark:text-neutral-400'
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          <span>{AppStrings.vehicleDocsTab(language)}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('MOBIL')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
            activeTab === 'MOBIL'
              ? 'bg-black text-white dark:bg-white dark:text-black'
              : 'text-neutral-600 dark:text-neutral-400'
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
                    ? 'border-black bg-neutral-100 dark:border-white dark:bg-neutral-900'
                    : 'border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-extrabold">{row.title}</h3>
                    <div className="mt-1 text-xs text-neutral-500">
                      {row.num ? `#${row.num}` : isBn ? 'নম্বর যুক্ত করা হয়নি' : 'Number not set'} •{' '}
                      {formatDateDdMmmYyyy(row.expiry)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                        expired || soon
                          ? 'bg-black text-white dark:bg-white dark:text-black'
                          : 'border border-neutral-300 dark:border-neutral-700'
                      }`}
                    >
                      {expired ? (
                        <AlertCircle className="h-3 w-3" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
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
                      className="rounded-lg border border-neutral-300 p-1.5 hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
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
          <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Gauge className="h-5 w-5" />
                <div>
                  <div className="text-xs text-neutral-500">
                    {isBn ? 'বর্তমান ওডোমিটার' : 'Current Odometer'}
                  </div>
                  <div className="text-xl font-black tabular-nums">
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
                className="rounded-xl border border-neutral-300 px-3 py-2 text-xs font-bold hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
              >
                {AppStrings.updateOdometerTitle(language)}
              </button>
            </div>
          </div>

          {/* Mobil Status Card */}
          <div className="rounded-2xl border-2 border-black bg-neutral-50 p-4 dark:border-white dark:bg-neutral-950">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold">{AppStrings.mobilStatus(language)}</h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  {mobilService.mobilBrandGrade} • {isBn ? 'ইন্টারভ্যাল:' : 'Interval:'}{' '}
                  {mobilService.mobilChangeIntervalKm} KM
                </p>
              </div>
              <span className="rounded-lg bg-black px-2.5 py-1 text-xs font-extrabold text-white tabular-nums dark:bg-white dark:text-black">
                {mobilRemaining <= 0
                  ? isBn
                    ? 'পরিবর্তন জরুরি!'
                    : 'Change Due!'
                  : `${Math.round(mobilRemaining)} KM ${isBn ? 'বাকি' : 'left'}`}
              </span>
            </div>

            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
              <div
                style={{ width: `${mobilProgress}%` }}
                className="h-full bg-black transition-all dark:bg-white"
              />
            </div>

            <div className="mt-2 flex justify-between text-[11px] text-neutral-500 tabular-nums">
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
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-black py-3 text-xs font-bold text-white dark:bg-white dark:text-black"
            >
              <Droplets className="h-4 w-4" />
              <span>{AppStrings.logMobilChange(language)}</span>
            </button>
          </div>

          {/* Parts Checklist */}
          <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold">
              <Wrench className="h-4 w-4" />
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
                  className="flex items-center justify-between rounded-xl border border-neutral-200 p-3 dark:border-neutral-800"
                >
                  <div>
                    <div className="text-xs font-bold">{item.label}</div>
                    <div className="text-[11px] text-neutral-500 tabular-nums">
                      {isBn ? 'সর্বশেষ:' : 'Last:'} {Math.round(item.lastKm)} KM
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={item.onMark}
                    className="rounded-lg border border-neutral-300 px-2.5 py-1 text-[11px] font-bold hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-neutral-300 bg-white p-5 text-black dark:border-neutral-800 dark:bg-neutral-950 dark:text-white">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3 dark:border-neutral-800">
              <h2 className="text-sm font-bold">{isBn ? 'কাগজের তথ্য আপডেট' : 'Update Document'}</h2>
              <button type="button" onClick={() => setEditingDoc(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  {isBn ? 'ডকুমেন্ট নম্বর' : 'Document Number'}
                </label>
                <input
                  type="text"
                  value={docNumberInput}
                  onChange={(e) => setDocNumberInput(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold">
                  <Calendar className="h-3.5 w-3.5" />
                  {isBn ? 'মেয়াদ শেষের তারিখ' : 'Expiry Date'}
                </label>
                <input
                  type="date"
                  value={docDateInput}
                  onChange={(e) => setDocDateInput(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
                />
              </div>
              <button
                type="button"
                onClick={saveEditDoc}
                className="w-full rounded-xl bg-black py-2.5 text-sm font-bold text-white dark:bg-white dark:text-black"
              >
                {isBn ? 'সংরক্ষণ করুন' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Log Mobil Change Modal */}
      {showMobilModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-neutral-300 bg-white p-5 text-black dark:border-neutral-800 dark:bg-neutral-950 dark:text-white">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3 dark:border-neutral-800">
              <h2 className="text-sm font-bold">{AppStrings.logMobilChange(language)}</h2>
              <button type="button" onClick={() => setShowMobilModal(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <input
                type="number"
                value={mobilKmInput}
                onChange={(e) => setMobilKmInput(e.target.value)}
                placeholder={isBn ? 'বর্তমান কিমি (Odometer KM)' : 'Current KM'}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
              />
              <input
                type="text"
                value={mobilBrandInput}
                onChange={(e) => setMobilBrandInput(e.target.value)}
                placeholder={isBn ? 'মবিল ব্র্যান্ড ও গ্রেড' : 'Brand & Grade (e.g. 10W-40)'}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
              />
              <input
                type="number"
                value={mobilCostInput}
                onChange={(e) => setMobilCostInput(e.target.value)}
                placeholder={isBn ? 'খরচ (৳) - ঐচ্ছিক' : 'Cost (৳) - Optional'}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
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
                className="w-full rounded-xl bg-black py-2.5 text-sm font-bold text-white dark:bg-white dark:text-black"
              >
                {isBn ? 'নিশ্চিত করুন' : 'Save Mobil Change'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Update Odometer Modal */}
      {showOdoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-neutral-300 bg-white p-5 text-black dark:border-neutral-800 dark:bg-neutral-950 dark:text-white">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3 dark:border-neutral-800">
              <h2 className="text-sm font-bold">{AppStrings.updateOdometerTitle(language)}</h2>
              <button type="button" onClick={() => setShowOdoModal(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <input
                type="number"
                value={odoInput}
                onChange={(e) => setOdoInput(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
              />
              <button
                type="button"
                onClick={() => {
                  onUpdateOdometer(Number.parseFloat(odoInput) || 0);
                  setShowOdoModal(false);
                }}
                className="w-full rounded-xl bg-black py-2.5 text-sm font-bold text-white dark:bg-white dark:text-black"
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
