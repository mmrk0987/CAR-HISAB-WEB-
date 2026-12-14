# Car Hisab — Fleet & Driver Financial System

Modern monochrome (Pure Black & White) React + Vite + TypeScript web application for vehicle income, expense, advance booking, and maintenance tracking.

## Features
- **Dashboard & Analytics**: Monthly navigation, KPI cards, interactive calculator, expandable income/expense charts, ratio split, and cumulative profit curve.
- **Trip Accounting**: Add, edit, delete, and search trips across Year → Month → Trips folders, with Bangla/English digit matching and PDF/CSV export.
- **Advance Booking Diary**: Track passenger bookings, deposits, due balances, call/copy confirmations, and one-tap conversion into completed trips.
- **Vehicle Docs & Maintenance**: Track document expiry dates (Tax Token, Fitness, Route Permit, Insurance, Driving License) and engine oil (Mobil) / odometer / parts service history.
- **Multi-language & Monochrome Theme**: Supports Bangla, English, Hindi, Tamil, and Urdu, with Pure Black (Dark), Pure White (Light), and System Default theme modes.
- **Local Backup & Restore**: Export/import complete JSON backups locally in the browser.

## Development & Build
```bash
npm install
npm run dev      # Runs Vite dev server on http://0.0.0.0:3000
npm run lint     # ESLint + TypeScript typecheck
npm run build    # Outputs production static bundle to dist/
```

## Free-Tier Spark Firebase Hosting Deployment
The production build (`npm run build`) generates a static `dist/` directory compatible with the **Firebase Spark (free) plan** without any Cloud Functions or paid billing:
```bash
firebase init hosting   # Choose dist/ as public directory, single-page app = Yes
npm run build
firebase deploy --only hosting
```
