export type AppLanguage = 'BANGLA' | 'ENGLISH' | 'HINDI' | 'TAMIL' | 'URDU';

export type AppThemeMode = 'DARK' | 'LIGHT' | 'SYSTEM';

export type AppScreen =
  | 'SPLASH'
  | 'LANGUAGE_SELECT'
  | 'LOGIN'
  | 'NID_VERIFY'
  | 'PROFILE_SETUP'
  | 'DASHBOARD'
  | 'LIVE_TRAFFIC'
  | 'ADD_TRIP'
  | 'ALL_TRIPS'
  | 'SUBSCRIPTION'
  | 'SETTINGS'
  | 'LANGUAGE_SETTINGS'
  | 'THEME_SETTINGS'
  | 'DOCUMENTS_SERVICES'
  | 'BOOKINGS'
  | 'ADMIN_PANEL';

export type TrafficSeverity = 'LOW' | 'MODERATE' | 'HEAVY';

export interface DriverPosition {
  lat: number;
  lng: number;
  heading?: number | null;
  speedKmh?: number | null;
  label?: string;
}

export interface DriveTrafficPreferences {
  voiceEnabled: boolean;
  notificationsEnabled: boolean;
  avoidTolls: boolean;
  radiusKm: number;
}

export interface CorridorTrafficStatus {
  id: string;
  bearingDeg: number;
  directionLabelBn: string;
  directionLabelEn: string;
  targetLatLng: { lat: number; lng: number };
  distanceKm: number;
  normalMinutes: number;
  liveMinutes: number;
  delayMinutes: number;
  congestionRatio: number;
  severity: TrafficSeverity;
}

export interface EvaluatedRouteLane {
  routeIndex: number;
  label: string;
  description: string;
  distanceKm: number;
  durationMinutes: number;
  staticMinutes: number;
  delayMinutes: number;
  minutesSavedVsWorst: number;
  severity: TrafficSeverity;
  clearPercent: number;
  slowPercent: number;
  jamPercent: number;
  isRecommendedEscape: boolean;
  warnings: string[];
  routeObj: google.maps.routes.Route;
}

export interface TrafficAlertItem {
  id: string;
  signature: string;
  severity: TrafficSeverity;
  headline: string;
  escapeAdvice: string;
  spokenText: string;
  createdAtMillis: number;
}

export type TripFilter = 'ALL' | 'TODAY' | 'THIS_MONTH' | 'PROFIT' | 'LOSS';

export type ExportFormat = 'PDF' | 'CSV';

export type ExportScope = 'ALL' | 'CURRENT_MONTH' | 'FILTERED';

export interface TripEntity {
  id: number;
  userId: string;
  vehicleId: string;
  dateMillis: number;
  dateString: string;
  place: string;
  rent: number;
  driverCommissionPercent: number;
  driverCommissionAmount: number;
  gratuity: number;
  maintenanceCost: number;
  kmDriven: number;
  description: string;
  passengerName: string;
  passengerPhone: string;
  income: number;
  profit: number;
}

export type BookingStatus = 'CONFIRMED' | 'PENDING' | 'COMPLETED' | 'CANCELLED';

export interface BookingEntity {
  id: number;
  passengerName: string;
  passengerPhone: string;
  pickupLocation: string;
  dropLocation: string;
  tripDateMillis: number;
  tripDateString: string;
  tripTimeString: string;
  totalFare: number;
  advancePaid: number;
  dueFare: number;
  status: BookingStatus;
  notes: string;
  createdAtMillis: number;
}

export interface DayTrend {
  dayOfMonth: number;
  dateLabel: string;
  income: number;
  expense: number;
  profit: number;
  tripsCount: number;
}

export interface WeekTrend {
  weekNumber: number;
  weekLabel: string;
  dateRangeLabel: string;
  income: number;
  expense: number;
  profit: number;
  tripsCount: number;
}

export interface MonthlySummaryData {
  year: number;
  month: number;
  monthName: string;
  totalGrossRent: number;
  totalDriverCommission: number;
  totalIncome: number;
  totalMaintenance: number;
  totalGratuity: number;
  totalExpense: number;
  totalProfit: number;
  profitMargin: number;
  totalTrips: number;
  totalKm: number;
  avgProfitPerTrip: number;
  peakEarningDate: string;
  peakEarningAmount: number;
  dailyTrends: DayTrend[];
  weeklyTrends: WeekTrend[];
  cumulativeProfits: Array<{ label: string; value: number }>;
  hasTrips: boolean;
}

export interface VehicleDocuments {
  taxTokenExpiryMillis: number;
  taxTokenNumber: string;
  taxTokenPhotoUri: string;
  fitnessExpiryMillis: number;
  fitnessNumber: string;
  fitnessPhotoUri: string;
  insuranceExpiryMillis: number;
  insuranceNumber: string;
  insurancePhotoUri: string;
  drivingLicenseExpiryMillis: number;
  drivingLicenseNumber: string;
  drivingLicensePhotoUri: string;
}

export interface MobilServiceInfo {
  currentOdometerKm: number;
  lastMobilChangeKm: number;
  mobilChangeIntervalKm: number;
  lastMobilChangeDateMillis: number;
  mobilBrandGrade: string;
  lastBrakeCheckKm: number;
  lastAirFilterKm: number;
  lastGearOilKm: number;
  generalNotes: string;
}

export type AvatarSourceMode = 'GOOGLE' | 'CUSTOM' | 'REMOVED';

export interface UserProfile {
  carName: string;
  carModel: string;
  carNumber: string;
  driverName: string;
  driverNameBangla: string;
  driverNameEnglish: string;
  birthDate: string;
  driverPhone: string;
  driverEmail: string;
  bKashNumber: string;
  nidNumber: string;
  address: string;
  emergencyContact: string;
  profileImageUri: string | null;
  avatarSourceMode?: AvatarSourceMode;
  rememberEmail: boolean;
  savedEmail: string;
  nidFrontAttached: boolean;
  nidBackAttached: boolean;
  selfieAttached: boolean;
  isProfileCompleted: boolean;
  isLoggedIn: boolean;
  isFreeTrialActive: boolean;
  trialMonthsRemaining: number;
  registrationDateMillis: number;
  subscriptionExpiryMillis: number;
  userUniqueKey: string;
  currentPlanName: string;
}

export interface DashboardStats {
  todayIncome: number;
  monthIncome: number;
  monthProfit: number;
  totalTrips: number;
  totalKm: number;
}

export type PaymentRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface PaymentRequestEntity {
  docId: string;
  ownerId: string;
  userUniqueKey: string;
  trxId: string;
  screenshotAttached: boolean;
  planName: string;
  status: PaymentRequestStatus;
  adminNote: string;
  reviewedByEmail: string;
  reviewedAtMillis: number;
  createdAtMillis: number;
}

export type AdminMessageSenderRole = 'ADMIN' | 'USER';

export interface AdminMessageEntity {
  docId: string;
  ownerId: string;
  senderRole: AdminMessageSenderRole;
  senderName: string;
  senderEmail: string;
  subject: string;
  body: string;
  isReadByUser: boolean;
  isReadByAdmin: boolean;
  createdAtMillis: number;
}

export interface AdminUserRecord {
  uid: string;
  profile: UserProfile;
  language: AppLanguage;
  themeMode: AppThemeMode;
  createdAtMillis: number;
  updatedAtMillis: number;
}

export interface AdminUserBundle {
  user: AdminUserRecord;
  trips: TripEntity[];
  bookings: BookingEntity[];
  documents: VehicleDocuments | null;
  mobilService: MobilServiceInfo | null;
  paymentRequests: PaymentRequestEntity[];
  messages: AdminMessageEntity[];
}

export type BackupRestoreMode = 'MERGE_UPDATE' | 'MERGE_SKIP' | 'REPLACE';

export interface BackupRecordCounts {
  trips: number;
  bookings: number;
  hasDocuments: boolean;
  hasMobilService: boolean;
}

export interface BackupMetaHeader {
  app: 'CarHisab';
  version: 1;
  exportedAt: string;
  targetUserId: string;
  counts: BackupRecordCounts;
}

export interface HydratedBackupPayload {
  meta: BackupMetaHeader;
  sourceLabel?: string;
  sourceKind: 'JSON' | 'CLOUD_SNAPSHOT';
  profile: UserProfile | null;
  language: AppLanguage;
  themeMode: AppThemeMode;
  trips: TripEntity[];
  bookings: BookingEntity[];
  documents: VehicleDocuments | null;
  mobilService: MobilServiceInfo | null;
}

export interface AdminUserBackupRecord {
  backupId: string;
  ownerId: string;
  targetUserId: string;
  targetUserName: string;
  targetUserUniqueKey: string;
  label: string;
  version: 1;
  createdByEmail: string;
  counts: BackupRecordCounts;
  profile: UserProfile;
  language: AppLanguage;
  themeMode: AppThemeMode;
  trips: TripEntity[];
  bookings: BookingEntity[];
  documents: VehicleDocuments | null;
  mobilService: MobilServiceInfo | null;
  createdAtMillis: number;
  updatedAtMillis: number;
}

export interface RestoreExecutionSummary {
  mode: BackupRestoreMode;
  profileUpdated: boolean;
  tripsWritten: number;
  tripsSkipped: number;
  tripsDeleted: number;
  bookingsWritten: number;
  bookingsSkipped: number;
  bookingsDeleted: number;
  documentsWritten: boolean;
  mobilServiceWritten: boolean;
}

export interface GoogleAuthErrorState {
  code: string;
  title: string;
  message: string;
  hint: string;
  hostname?: string;
  canTryRedirect: boolean;
  isIframe: boolean;
}
