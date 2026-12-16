import type { AppLanguage } from '../types/carHisab';

export const BENGALI_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export const ENGLISH_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const ENGLISH_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export const AppStrings = {
  appTitle: () => 'Car Hisab',
  mmrkBranding: (lang: AppLanguage) => (lang === 'BANGLA' ? 'MMRK ইনোভেশনস' : 'MMRK Innovations'),
  appTagline: (lang: AppLanguage) =>
    lang === 'BANGLA'
      ? 'নিরাপদ এবং নির্ভরযোগ্য আয় ব্যয়ের ডিজিটাল হিসাব'
      : 'Secure & reliable income-expense digital accounts',

  selectLanguage: (lang: AppLanguage) => {
    switch (lang) {
      case 'BANGLA':
        return 'ভাষা নির্বাচন (Language)';
      case 'HINDI':
        return 'भाषा चयन (Language)';
      case 'TAMIL':
        return 'மொழி தேர்வு (Language)';
      case 'URDU':
        return 'زبان کا انتخاب (Language)';
      default:
        return 'Language Selection (Language)';
    }
  },

  languageSubtitle: (lang: AppLanguage) => {
    switch (lang) {
      case 'BANGLA':
        return 'পরবর্তীতে সেটিংস থেকে যে কোনো সময় পরিবর্তন করতে পারবেন';
      case 'HINDI':
        return 'सेटिंग्स से कभी भी भाषा बदल सकते हैं';
      case 'TAMIL':
        return 'அமைப்புகளில் எந்த நேரத்திலும் மாற்றலாம்';
      case 'URDU':
        return 'سیٹنگز سے کسی بھی وقت تبدیل کر سکتے ہیں';
      default:
        return 'You can change this anytime later in Settings';
    }
  },

  banglaLabel: (lang: AppLanguage) => (lang === 'BANGLA' ? 'বাংলা (ডিফল্ট)' : 'Bangla (বাংলা)'),
  englishLabel: (lang: AppLanguage) => (lang === 'BANGLA' ? 'English (ইংরেজি)' : 'English'),
  hindiLabel: () => 'हिन्दी (Hindi)',
  tamilLabel: () => 'தமிழ் (Tamil)',
  urduLabel: () => 'اردو (Urdu)',

  continueBtn: (lang: AppLanguage) => {
    switch (lang) {
      case 'BANGLA':
        return 'এগিয়ে যান';
      case 'HINDI':
        return 'आगे बढ़ें';
      case 'TAMIL':
        return 'தொடரவும்';
      case 'URDU':
        return 'آگے بڑھیں';
      default:
        return 'Continue';
    }
  },

  loginTitle: (lang: AppLanguage) => (lang === 'BANGLA' ? 'ড্রাইভার লগইন' : 'Driver Login'),
  loginSubtitle: (lang: AppLanguage) =>
    lang === 'BANGLA'
      ? 'আপনার হিসাব সুরক্ষিত রাখতে সাইন ইন করুন'
      : 'Sign in to keep your records safe and synced',
  guestSignIn: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'সরাসরি অ্যাপে প্রবেশ করুন (লগইন ছাড়া)' : 'Continue as Guest',

  nidTitle: (lang: AppLanguage) => (lang === 'BANGLA' ? 'এনআইডি ভেরিফিকেশন' : 'NID Verification'),
  nidSubtitle: (lang: AppLanguage) =>
    lang === 'BANGLA'
      ? 'নিরাপত্তার স্বার্থে জাতীয় পরিচয়পত্র ও সেলফি আপলোড করুন'
      : 'Attach your National ID & driver selfie for verification',
  nidFront: (lang: AppLanguage) => (lang === 'BANGLA' ? 'এনআইডি সামনের ছবি' : 'NID Front Side'),
  nidBack: (lang: AppLanguage) => (lang === 'BANGLA' ? 'এনআইডি পেছনের ছবি' : 'NID Back Side'),
  driverSelfie: (lang: AppLanguage) => (lang === 'BANGLA' ? 'ড্রাইভারের লাইভ সেলফি' : 'Driver Live Selfie'),
  submitNid: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'এনআইডি যাচাইয়ের জন্য পাঠান' : 'Submit NID for Verification',
  skipNid: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'পরে যাচাই করব (এগিয়ে যান)' : 'Verify Later (Skip)',

  profileTitle: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'গাড়ি ও প্রোফাইল সেটআপ' : 'Car & Profile Setup',
  profileSubtitle: (lang: AppLanguage) =>
    lang === 'BANGLA'
      ? 'সঠিক হিসাব ও রসিদের জন্য আপনার গাড়ির তথ্য দিন'
      : 'Enter your vehicle and driver information',
  carName: (lang: AppLanguage) => (lang === 'BANGLA' ? 'গাড়ির নাম' : 'Car Name'),
  carNamePlaceholder: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'যেমন: টয়োটা নোয়া / এলিয়ন' : 'e.g. Toyota Noah / Allion',
  carModel: (lang: AppLanguage) => (lang === 'BANGLA' ? 'গাড়ির মডেল / সাল' : 'Car Model / Year'),
  carNumber: (lang: AppLanguage) => (lang === 'BANGLA' ? 'গাড়ির নম্বর' : 'Car Number Plate'),
  driverName: (lang: AppLanguage) => (lang === 'BANGLA' ? 'ড্রাইভারের নাম' : 'Driver Name'),
  phone: (lang: AppLanguage) => (lang === 'BANGLA' ? 'মোবাইল নম্বর' : 'Phone Number'),
  email: (lang: AppLanguage) => (lang === 'BANGLA' ? 'ইমেইল (ঐচ্ছিক)' : 'Email (Optional)'),
  saveProfile: (lang: AppLanguage) => (lang === 'BANGLA' ? 'প্রোফাইল সংরক্ষণ করুন' : 'Save Profile'),
  editCarInfo: (lang: AppLanguage) => (lang === 'BANGLA' ? 'প্রোফাইল ও গাড়ির তথ্য' : 'Edit Profile & Car Info'),

  dashboard: (lang: AppLanguage) => {
    switch (lang) {
      case 'BANGLA':
        return 'ড্যাশবোর্ড';
      case 'HINDI':
        return 'डैशबोर्ड';
      case 'TAMIL':
        return 'டாஷ்போர்டு';
      case 'URDU':
        return 'ڈیش بورڈ';
      default:
        return 'Dashboard';
    }
  },
  todayIncome: (lang: AppLanguage) => {
    switch (lang) {
      case 'BANGLA':
        return 'আজকের আয়';
      case 'HINDI':
        return 'आज की आय';
      case 'TAMIL':
        return 'இன்றைய வருமானம்';
      case 'URDU':
        return 'آج کی آمدنی';
      default:
        return "Today's Income";
    }
  },
  monthIncome: (lang: AppLanguage) => {
    switch (lang) {
      case 'BANGLA':
        return 'চলতি মাসের আয়';
      case 'HINDI':
        return 'इस महीने की आय';
      case 'TAMIL':
        return 'இந்த மாத வருமானம்';
      case 'URDU':
        return 'اس ماہ کی آمدنی';
      default:
        return "This Month's Income";
    }
  },
  monthProfit: (lang: AppLanguage) => {
    switch (lang) {
      case 'BANGLA':
        return 'চলতি মাসের লাভ';
      case 'HINDI':
        return 'इस महीने का लाभ';
      case 'TAMIL':
        return 'இந்த மாத லாபம்';
      case 'URDU':
        return 'اس ماہ کا منافع';
      default:
        return "This Month's Profit";
    }
  },
  totalTrips: (lang: AppLanguage) => {
    switch (lang) {
      case 'BANGLA':
        return 'মোট ট্রিপ';
      case 'HINDI':
        return 'कुल ट्रिप्स';
      case 'TAMIL':
        return 'மொத்த பயணங்கள்';
      case 'URDU':
        return 'کل ٹرپس';
      default:
        return 'Total Trips';
    }
  },
  addNewTrip: (lang: AppLanguage) => {
    switch (lang) {
      case 'BANGLA':
        return 'নতুন ট্রিপ যোগ করুন';
      case 'HINDI':
        return 'नया ट्रिप जोड़ें';
      case 'TAMIL':
        return 'புதிய பயணம் சேர்க்க';
      case 'URDU':
        return 'نیا ٹرپ شامل کریں';
      default:
        return 'Add New Trip';
    }
  },

  addTripTitle: (lang: AppLanguage) => (lang === 'BANGLA' ? 'ট্রিপ যুক্ত করুন' : 'Add Trip'),
  dateLabel: (lang: AppLanguage) => (lang === 'BANGLA' ? 'তারিখ' : 'Date'),
  placeLabel: (lang: AppLanguage) => {
    switch (lang) {
      case 'BANGLA':
        return 'জায়গার নাম লিখুন';
      case 'HINDI':
        return 'स्थान का नाम दर्ज करें';
      case 'TAMIL':
        return 'இடத்தின் பெயரை உள்ளிடவும்';
      case 'URDU':
        return 'جگہ کا نام درج کریں';
      default:
        return 'Enter Place Name';
    }
  },
  placePlaceholder: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'যেমন: ঢাকা টু গাজীপুর' : 'e.g. Dhaka to Gazipur',
  passengerNameLabel: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'যাত্রীর নাম (ঐচ্ছিক)' : 'Passenger Name (Optional)',
  passengerPhoneLabel: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'যাত্রীর মোবাইল নম্বর (ঐচ্ছিক)' : 'Passenger Phone (Optional)',
  rentLabel: (lang: AppLanguage) => (lang === 'BANGLA' ? 'ভাড়া (Rent)' : 'Rent'),
  driverCommissionLabel: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'ড্রাইভার কমিশন (%)' : 'Driver Commission (%)',
  driverCommissionAmountLabel: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'কমিশনের পরিমাণ' : 'Commission Amount',
  gratuityLabel: (lang: AppLanguage) => (lang === 'BANGLA' ? 'ট্রিপ খরচ' : 'Trip Expense'),
  maintenanceLabel: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'মেইনটেন্যান্স / সার্ভিস খরচ (৳)' : 'Maintenance / Service Cost (৳)',
  kmLabel: (lang: AppLanguage) => (lang === 'BANGLA' ? 'দূরত্ব (KM)' : 'Distance (KM)'),
  descLabel: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'কাজের বিবরণ / নোট (ঐচ্ছিক)' : 'Work Description / Notes (Optional)',
  descPlaceholder: (lang: AppLanguage) =>
    lang === 'BANGLA'
      ? 'যেমন: ইঞ্জিন অয়েল বদল, ব্রেক প্যাড, পার্টস মেরামত...'
      : 'e.g. Engine oil change, brake pad, repair notes...',
  liveCalculation: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'রিয়েল-টাইম হিসাব' : 'Real-time Calculation',
  formulaIncome: (lang: AppLanguage) =>
    lang === 'BANGLA'
      ? 'আয় = ভাড়া − কমিশন − ট্রিপ খরচ'
      : 'Income = Rent − Commission − Trip Expense',
  formulaProfit: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'লাভ = আয় − মেইনটেন্যান্স খরচ' : 'Profit = Income − Maintenance Cost',
  calculatedIncome: (lang: AppLanguage) => (lang === 'BANGLA' ? 'মোট আয় (Income)' : 'Net Income'),
  calculatedProfit: (lang: AppLanguage) => (lang === 'BANGLA' ? 'নীট লাভ (Profit)' : 'Net Profit'),
  calculatedLoss: (lang: AppLanguage) => (lang === 'BANGLA' ? 'লোকসান (Loss)' : 'Net Loss'),
  saveTripBtn: (lang: AppLanguage) => (lang === 'BANGLA' ? 'ট্রিপ সংরক্ষণ করুন' : 'Save Trip'),
  tripSavedSuccess: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'ট্রিপ সফলভাবে সংরক্ষিত হয়েছে!' : 'Trip saved successfully!',

  allTripsTitle: (lang: AppLanguage) => (lang === 'BANGLA' ? 'সকল ট্রিপ' : 'All Trips'),
  searchPlaceholder: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'স্থান বা বিবরণ দিয়ে খুঁজুন...' : 'Search by place or description...',
  noTripsFound: (lang: AppLanguage) => (lang === 'BANGLA' ? 'কোন ট্রিপ পাওয়া যায়নি' : 'No trips found'),
  noTripsSub: (lang: AppLanguage) =>
    lang === 'BANGLA'
      ? 'নতুন ট্রিপ যোগ করে আপনার হিসাব শুরু করুন'
      : 'Add a trip to start tracking your earnings',

  subscriptionTitle: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'সাবস্ক্রিপশন ও পেমেন্ট' : 'Subscription & Payment',
  subStatus: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'সাবস্ক্রিপশন স্ট্যাটাস' : 'Subscription Status',
  freeTrialStatus: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'ফ্রি ট্রায়াল সক্রিয় (৬ মাস বাকি)' : 'Free Trial Active (6 Months Left)',
  expiredStatus: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'মেয়াদ শেষ হয়েছে - রিনিউ করুন' : 'Expired - Please Renew',
  paymentMethodsTitle: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'পেমেন্ট পদ্ধতিসমূহ' : 'Payment Methods',
  paymentNotice: (lang: AppLanguage) =>
    lang === 'BANGLA'
      ? "নিচের যেকোনো নম্বরে 'Send Money' করুন এবং TrxID ও স্ক্রিনশট দিন:"
      : 'Send money to any number below and submit TrxID with screenshot:',
  bankAsiaDetails: (lang: AppLanguage) =>
    lang === 'BANGLA'
      ? 'হিসাব নম্বর: 10234567890 | হিসাবের নাম: Car Hisab Ltd | শাখা: ধানমন্ডি, ঢাকা'
      : 'A/C: 10234567890 | Name: Car Hisab Ltd | Branch: Dhanmondi, Dhaka',
  copiedToast: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'নম্বর ক্লিপবোর্ডে কপি হয়েছে' : 'Copied to clipboard',
  trxIdLabel: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'ট্রানজেকশন আইডি (TrxID)' : 'Transaction ID (TrxID)',
  trxIdPlaceholder: (lang: AppLanguage) => (lang === 'BANGLA' ? 'যেমন: 9J3K8LM2P' : 'e.g. 9J3K8LM2P'),
  uploadScreenshot: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'পেমেন্ট স্ক্রিনশট আপলোড করুন' : 'Upload Payment Screenshot',
  screenshotSelected: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'স্ক্রিনশট সিলেক্ট হয়েছে ✓' : 'Screenshot Attached ✓',
  submitVerificationBtn: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'যাচাইয়ের জন্য জমা দিন' : 'Submit for Verification',
  verificationSuccess: (lang: AppLanguage) =>
    lang === 'BANGLA'
      ? 'আপনার পেমেন্ট রিকোয়েস্ট সফলভাবে জমা হয়েছে! ২৪ ঘণ্টার মধ্যে যাচাই করা হবে।'
      : 'Payment request submitted! Verification will be completed within 24 hours.',
  packagesSectionTitle: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'সাবস্ক্রিপশন প্যাকেজসমূহ' : 'Subscription Packages',
  packageMonthlyTitle: (lang: AppLanguage) => (lang === 'BANGLA' ? '১ মাসের প্ল্যান' : '1 Month Regular'),
  packageMonthlyPrice: () => '৳১০০',
  packageMonthlyDesc: (lang: AppLanguage) =>
    lang === 'BANGLA'
      ? 'স্বল্পমেয়াদী ব্যবহারের জন্য (৩০ দিন আনলিমিটেড ট্রিপ)'
      : 'Short-term usage (30 days unlimited trips)',
  packageHalfYearlyTitle: (lang: AppLanguage) =>
    lang === 'BANGLA' ? '৬ মাসের হাফ-ইয়ারলি প্ল্যান' : '6 Months Plan',
  packageHalfYearlyPrice: () => '৳৫০০',
  packageHalfYearlyDesc: (lang: AppLanguage) =>
    lang === 'BANGLA'
      ? 'সবচেয়ে জনপ্রিয়! ৳১০০ সাশ্রয়ী প্যাকেজ (১৮০ দিন)'
      : 'Most Popular! Save ৳100 (180 days unlimited)',
  packageYearlyTitle: (lang: AppLanguage) =>
    lang === 'BANGLA' ? '১ বছরের মেগা সেভার প্ল্যান' : '1 Year Mega Saver',
  packageYearlyPrice: () => '৳৯৫০',
  packageYearlyDesc: (lang: AppLanguage) =>
    lang === 'BANGLA'
      ? 'সেরা মান! ২৫% মেগা ছাড়ে ৩৬৫ দিন নিশ্চিন্ত হিসাব'
      : 'Best Value! 25% Mega Discount for full 365 days',
  adminActivationTitle: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'এডমিন অ্যাক্টিভেশন কোড বা পিন' : 'Admin Secret Activation Key',
  adminActivationSubtitle: (lang: AppLanguage) =>
    lang === 'BANGLA'
      ? 'বিকাশ বা নগদে পেমেন্ট সম্পন্ন করার পর এডমিন থেকে প্রাপ্ত গোপন আনলক কোডটি এখানে বসান:'
      : 'Enter the unlock key received from Admin after your bKash/Nagad payment:',
  adminKeyLabel: (lang: AppLanguage) =>
    lang === 'BANGLA'
      ? 'অ্যাক্টিভেশন কোড (যেমন: CH-180-H500)'
      : 'Activation Key (e.g. CH-180-H500)',
  activateKeyBtn: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'কোড যাচাই ও আনলক করুন' : 'Verify & Unlock App',

  settingsTitle: (lang: AppLanguage) => (lang === 'BANGLA' ? 'সেটিংস' : 'Settings'),
  themeSystem: (lang: AppLanguage) => (lang === 'BANGLA' ? 'সিস্টেম ডিফল্ট' : 'System Default'),
  themeLight: (lang: AppLanguage) => (lang === 'BANGLA' ? 'লাইট (White)' : 'Light (White)'),
  themeDark: (lang: AppLanguage) => (lang === 'BANGLA' ? 'ডার্ক (Black)' : 'Dark (Black)'),

  exportTitle: (lang: AppLanguage) => (lang === 'BANGLA' ? 'ট্রিপ হিসাব এক্সপোর্ট' : 'Export Trip Logs'),
  exportSubtitle: (lang: AppLanguage) =>
    lang === 'BANGLA'
      ? 'হিসাব ও অডিটের জন্য ট্রিপ লগ PDF বা Excel CSV ফাইল হিসেবে ডাউনলোড করুন'
      : 'Export your accounting records as a printable PDF or Excel CSV spreadsheet',
  exportFormatLabel: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'ফাইলের ফরম্যাট নির্বাচন করুন' : 'Select File Format',
  exportPdf: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'PDF স্টেটমেন্ট ডকুমেন্ট (.pdf)' : 'PDF Accounting Statement (.pdf)',
  exportPdfSub: (lang: AppLanguage) =>
    lang === 'BANGLA'
      ? 'গাড়ির ও ড্রাইভার তথ্যসহ পেশাদার প্রিন্টযোগ্য অডিট রিপোর্ট'
      : 'Professional printable statement with driver details & totals',
  exportCsv: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'Excel / CSV স্প্রেডশিট (.csv)' : 'Excel / CSV Spreadsheet (.csv)',
  exportCsvSub: (lang: AppLanguage) =>
    lang === 'BANGLA'
      ? 'Excel বা Google Sheets-এ ওপেন ও এডিটের উপযোগী সম্পূর্ণ টেবিল'
      : 'Raw tabular dataset formatted for Excel, Google Sheets, or tax software',
  exportScopeLabel: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'রেকর্ডের পরিধি' : 'Records to Include',
  exportScopeFiltered: (lang: AppLanguage, count: IntLike) =>
    lang === 'BANGLA' ? `বর্তমান ফোল্ডার (${count} টি)` : `Current Folder (${count})`,
  exportBtn: (lang: AppLanguage) => (lang === 'BANGLA' ? 'এক্সপোর্ট ও ডাউনলোড' : 'Export & Download'),

  monthlySummaryTitle: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'চলতি মাসের হিসাব ও ট্রেন্ড' : 'Monthly Summary & Trends',
  monthlySummarySubtitle: (lang: AppLanguage) =>
    lang === 'BANGLA'
      ? 'আয়, ব্যয় এবং নীট লাভের বিশ্লেষণমূলক ভিজ্যুয়াল চার্ট'
      : 'Visual trend charts aggregating income, expenses & net profit',
  monthlyTrendsTab: (lang: AppLanguage) => (lang === 'BANGLA' ? 'আয় বনাম ব্যয়' : 'Income vs Expense'),
  monthlyBreakdownTab: (lang: AppLanguage) => (lang === 'BANGLA' ? 'অনুপাত' : 'Ratio Split'),
  monthlyProfitCurveTab: (lang: AppLanguage) => (lang === 'BANGLA' ? 'লাভের প্রবৃদ্ধি' : 'Profit Curve'),
  totalGrossIncome: (lang: AppLanguage) => (lang === 'BANGLA' ? 'মোট আয়' : 'Total Income'),
  totalExpensesAggregate: (lang: AppLanguage) => (lang === 'BANGLA' ? 'মোট খরচ' : 'Total Expenses'),
  netProfitMargin: (lang: AppLanguage) => (lang === 'BANGLA' ? 'লাভের মার্জিন' : 'Profit Margin'),
  peakDayLabel: (lang: AppLanguage) => (lang === 'BANGLA' ? 'শীর্ষ আয়ের দিন' : 'Peak Day'),
  avgProfitPerTripLabel: (lang: AppLanguage) => (lang === 'BANGLA' ? 'গড় লাভ / ট্রিপ' : 'Avg Profit/Trip'),
  maintenanceExpense: (lang: AppLanguage) => (lang === 'BANGLA' ? 'রক্ষণাবেক্ষণ ও তেল' : 'Maintenance & Fuel'),
  driverCommissionExpense: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'ড্রাইভার কমিশন' : 'Driver Commission',
  gratuityExpense: (lang: AppLanguage) => (lang === 'BANGLA' ? 'ট্রিপ খরচ' : 'Trip Expense'),
  netProfitShare: (lang: AppLanguage) => (lang === 'BANGLA' ? 'নীট মুনাফা' : 'Net Profit'),
  noTripsThisMonth: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'এই মাসে কোনো ট্রিপ নেই' : 'No trips recorded this month',
  noTripsThisMonthDesc: (lang: AppLanguage) =>
    lang === 'BANGLA'
      ? 'ট্রিপ যুক্ত করলে এখানে স্বয়ংক্রিয় চার্ট ও ট্রেন্ড দেখা যাবে।'
      : 'Log trips to automatically generate visual trends and financial reports.',

  vehicleDocsTitle: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'গাড়ির কাগজপত্র ও সার্ভিসিং' : 'Vehicle Docs & Maintenance',
  vehicleDocsTab: (lang: AppLanguage) => (lang === 'BANGLA' ? 'কাগজপত্রের মেয়াদ' : 'Documents Expiry'),
  mobilServiceTab: (lang: AppLanguage) => (lang === 'BANGLA' ? 'মবিল ও সার্ভিসিং' : 'Mobil & Service'),
  taxToken: (lang: AppLanguage) => (lang === 'BANGLA' ? 'ট্যাক্স টোকেন (Tax Token)' : 'Tax Token'),
  fitnessCertificate: (lang: AppLanguage) => (lang === 'BANGLA' ? 'ফিটনেস সনদ (Fitness)' : 'Fitness Certificate'),
  routePermit: (lang: AppLanguage) => (lang === 'BANGLA' ? 'রুট পারমিট (Route Permit)' : 'Route Permit'),
  insurancePolicy: (lang: AppLanguage) => (lang === 'BANGLA' ? 'ইন্স্যুরেন্স (Insurance)' : 'Insurance'),
  drivingLicense: (lang: AppLanguage) => (lang === 'BANGLA' ? 'ড্রাইভিং লাইসেন্স (License)' : 'Driving License'),
  mobilStatus: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'ইঞ্জিন অয়েল (মবিল) স্থিতি' : 'Engine Oil (Mobil) Status',
  logMobilChange: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'মবিল পরিবর্তন এন্ট্রি করুন' : 'Log Mobil Change',
  updateOdometerTitle: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'ওডোমিটার কিমি আপডেট' : 'Update Odometer KM',

  bookingsTitle: (lang: AppLanguage) => (lang === 'BANGLA' ? 'অগ্রিম বুকিং ডায়েরি' : 'Advance Booking Diary'),
  addBookingTitle: (lang: AppLanguage) => (lang === 'BANGLA' ? 'নতুন অগ্রিম বুকিং' : 'New Advance Booking'),
  passengerName: (lang: AppLanguage) => (lang === 'BANGLA' ? 'যাত্রীর নাম' : 'Passenger Name'),
  passengerPhone: (lang: AppLanguage) => (lang === 'BANGLA' ? 'মোবাইল নম্বর' : 'Phone Number'),
  pickupPoint: (lang: AppLanguage) => (lang === 'BANGLA' ? 'পিকআপ পয়েন্ট' : 'Pickup Location'),
  destinationPoint: (lang: AppLanguage) => (lang === 'BANGLA' ? 'গন্তব্য / ড্রপ পয়েন্ট' : 'Destination'),
  totalFareLabel: (lang: AppLanguage) => (lang === 'BANGLA' ? 'মোট নির্ধারিত ভাড়া' : 'Agreed Total Fare'),
  advancePaidLabel: (lang: AppLanguage) => (lang === 'BANGLA' ? 'অগ্রিম জমা গ্রহণ' : 'Advance Received'),
  dueFareLabel: (lang: AppLanguage) => (lang === 'BANGLA' ? 'বাকি পাওনা' : 'Due Balance'),
  completeAndAddTrip: (lang: AppLanguage) =>
    lang === 'BANGLA' ? 'ট্রিপ হিসেবে যোগ করুন' : 'Convert to Trip',
};

type IntLike = number;

export function formatTaka(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = abs.toLocaleString('en-US');
  return amount < 0 ? `-৳${formatted}` : `৳${formatted}`;
}

export function formatDateDdMmmYyyy(millis: number): string {
  const d = new Date(millis);
  const day = String(d.getDate()).padStart(2, '0');
  const mon = ENGLISH_MONTHS_SHORT[d.getMonth()] || 'Jan';
  const yr = d.getFullYear();
  return `${day} ${mon} ${yr}`;
}

export function formatDateTimeReadable(millis: number): string {
  const d = new Date(millis);
  const day = String(d.getDate()).padStart(2, '0');
  const mon = ENGLISH_MONTHS_SHORT[d.getMonth()] || 'Jan';
  const yr = d.getFullYear();
  let hours = d.getHours();
  const mins = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${day} ${mon} ${yr}, ${String(hours).padStart(2, '0')}:${mins} ${ampm}`;
}
