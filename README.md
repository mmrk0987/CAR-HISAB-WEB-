# Car Hisab — Fleet & Driver Financial System

Modern monochrome (Pure Black & White) React + Vite + TypeScript web application for vehicle income, expense, advance booking, and maintenance tracking.

## Features
- **Dashboard & Analytics**: Monthly navigation, KPI cards, interactive calculator, expandable income/expense charts, ratio split, and cumulative profit curve.
- **Trip Accounting**: Add, edit, delete, and search trips across Year → Month → Trips folders, with Bangla/English digit matching and PDF/CSV export.
- **Advance Booking Diary**: Track passenger bookings, deposits, due balances, call/copy confirmations, and one-tap conversion into completed trips.
- **Vehicle Docs & Maintenance**: Track document expiry dates (Tax Token, Fitness, Route Permit, Insurance, Driving License) and engine oil (Mobil) / odometer / parts service history.
- **Multi-language & Monochrome Theme**: Supports Bangla, English, Hindi, Tamil, and Urdu, with Pure Black (Dark), Pure White (Light), and System Default theme modes.
- **Local Backup & Restore**: Export/import complete JSON backups locally in the browser.
- **Firebase Email/Password Sign-Up**: Email verification is required before account data can be written to Firestore. Password reset uses Firebase email links; new passwords are never saved in browser storage.
- **Legacy Sign-Up Migration**: Existing local-only accounts can sign in with their existing credentials in the same browser to create a Firebase account and migrate their local profile and data after email verification.
- **Firestore-Backed Admin Directory**: Registered Users shows accounts with saved Firestore profiles. Google sign-in seeds the cloud profile, and verified Email/Password users are added after their profile is saved. Refresh the directory to load new registrations.

## Development & Build
```bash
npm install
npm run dev      # Runs Vite dev server on http://0.0.0.0:3000
npm run lint     # ESLint + TypeScript typecheck
npm run build    # Outputs production static bundle to dist/
```

## Firebase Authentication Setup (Spark Plan)
In Firebase Console, enable **Authentication → Sign-in method → Email/Password** and Google if Google sign-in is used. Set the app's deployed domain under **Authentication → Settings → Authorized domains**. New email/password users must open the Firebase verification email before Firestore writes and Admin Directory registration are enabled. These flows use Firebase Authentication and Firestore on the Spark plan; they do not require Cloud Functions or Blaze billing.

## Free-Tier Spark Firebase Hosting Deployment
The production build (`npm run build`) generates a static `dist/` directory compatible with the **Firebase Spark (free) plan** without any Cloud Functions or paid billing. The Firestore rules target the named database used by the app, so deploy the rules together with hosting:
```bash
firebase init hosting   # Choose dist/ as public directory, single-page app = Yes
npm run build
firebase deploy --only firestore,hosting
```
