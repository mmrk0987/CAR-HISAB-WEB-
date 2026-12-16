import type { AppLanguage, GoogleAuthErrorState } from '../types/carHisab';

export function isEmbeddedIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function extractFirebaseErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const match = /\((auth\/[a-z0-9-]+)\)/i.exec(msg);
  if (match) return match[1];
  return 'auth/unknown';
}

export function isBenignGoogleAuthCancellation(err: unknown): boolean {
  const code = extractFirebaseErrorCode(err);
  return code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request';
}

export function formatEmailAuthError(err: unknown, language: AppLanguage): string {
  const isBn = language === 'BANGLA';
  const code = extractFirebaseErrorCode(err);

  switch (code) {
    case 'auth/invalid-email':
      return isBn ? 'সঠিক ইমেইল ঠিকানা দিন।' : 'Enter a valid email address.';
    case 'auth/weak-password':
      return isBn ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' : 'Password must be at least 6 characters.';
    case 'auth/email-already-in-use':
    case 'auth/account-exists-with-different-credential':
      return isBn
        ? 'এই ইমেইলে অ্যাকাউন্ট আছে। আগে Google দিয়ে লগইন করুন, চাইলে সেটিংস থেকে পাসওয়ার্ড যুক্ত করুন।'
        : 'An account already uses this email. Sign in with Google, then optionally add a password in Settings.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return isBn
        ? 'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।'
        : 'Email or password is incorrect.';
    case 'auth/operation-not-allowed':
      return isBn
        ? 'Firebase-এ Email/Password লগইন চালু নেই। Firebase Console থেকে এটি চালু করুন।'
        : 'Email/Password sign-in is disabled. Enable it in Firebase Console.';
    case 'auth/too-many-requests':
      return isBn
        ? 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।'
        : 'Too many attempts. Please try again later.';
    case 'auth/network-request-failed':
      return isBn
        ? 'ইন্টারনেট সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন।'
        : 'Network error. Check your connection and try again.';
    case 'auth/requires-recent-login':
      return isBn
        ? 'নিরাপত্তার জন্য আবার Google দিয়ে লগইন করে চেষ্টা করুন।'
        : 'For security, sign in with Google again and retry.';
    default:
      return isBn
        ? 'অ্যাকাউন্টে লগইন করা যায়নি। তথ্য যাচাই করে আবার চেষ্টা করুন।'
        : 'Could not complete account sign-in. Check your details and try again.';
  }
}

export function formatGoogleAuthError(err: unknown, language: AppLanguage): GoogleAuthErrorState {
  const isBn = language === 'BANGLA';
  const code = extractFirebaseErrorCode(err);
  const iframe = isEmbeddedIframe();
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';

  switch (code) {
    case 'auth/popup-blocked':
      return {
        code,
        title: isBn ? 'পপ-আপ উইন্ডো ব্লক করা হয়েছে' : 'Sign-In Popup Was Blocked',
        message: isBn
          ? 'আপনার ব্রাউজার Google সাইন-ইন পপ-আপ উইন্ডো খুলতে দেয়নি।'
          : 'Your browser blocked the Google sign-in popup window.',
        hint: iframe
          ? isBn
            ? 'ব্রাউজার সেটিংস থেকে পপ-আপ অনুমতি দিন অথবা নতুন ট্যাবে অ্যাপটি খুলে লগইন করুন।'
            : 'Allow popups for this site in browser settings, or open the app in a new tab to sign in.'
          : isBn
            ? 'পপ-আপ অনুমতি দিয়ে আবার চেষ্টা করুন অথবা নিচের Redirect সাইন-ইন ব্যবহার করুন।'
            : 'Allow popups and try again, or use Redirect Sign-In below.',
        hostname,
        canTryRedirect: !iframe,
        isIframe: iframe,
      };

    case 'auth/popup-closed-by-user':
      return {
        code,
        title: isBn ? 'সাইন-ইন উইন্ডো বন্ধ করা হয়েছে' : 'Sign-In Popup Closed',
        message: isBn
          ? 'Google লগইন সম্পন্ন হওয়ার আগেই পপ-আপ উইন্ডো বন্ধ হয়ে গেছে।'
          : 'The Google sign-in window was closed before completing login.',
        hint: iframe
          ? isBn
            ? 'আবার চেষ্টা করুন এবং Google একাউন্ট নির্বাচন শেষ না হওয়া পর্যন্ত অপেক্ষা করুন।'
            : 'Try again and wait until Google account selection completes, or open in a new tab.'
          : isBn
            ? 'আবার চেষ্টা করুন অথবা মোবাইল ব্রাউজার হলে Redirect সাইন-ইন ব্যবহার করুন।'
            : 'Try again, or use Redirect Sign-In if your mobile browser closes popups.',
        hostname,
        canTryRedirect: !iframe,
        isIframe: iframe,
      };

    case 'auth/cancelled-popup-request':
      return {
        code,
        title: isBn ? 'পূর্ববর্তী সাইন-ইন অনুরোধ বাতিল হয়েছে' : 'Sign-In Request Replaced',
        message: isBn
          ? 'একসাথে একাধিকবার ক্লিক করায় আগের পপ-আপটি বাতিল হয়েছে।'
          : 'A previous sign-in popup was cancelled because another request started.',
        hint: isBn
          ? 'কয়েক সেকেন্ড অপেক্ষা করে একবার "Google দিয়ে লগইন" চাপুন।'
          : 'Wait a moment and tap Continue with Google once.',
        hostname,
        canTryRedirect: !iframe,
        isIframe: iframe,
      };

    case 'auth/unauthorized-domain':
      return {
        code,
        title: isBn ? 'এই ডোমেইনটি অনুমোদিত নয়' : 'Domain Not Authorized for Google Sign-In',
        message: isBn
          ? `বর্তমান ডোমেইন (${hostname || 'unknown'}) Firebase Authentication-এ অনুমোদিত ডোমেইন তালিকায় নেই।`
          : `The current domain (${hostname || 'unknown'}) is not allowlisted in Firebase Authentication Authorized Domains.`,
        hint: isBn
          ? 'Firebase Console → Authentication → Settings → Authorized domains-এ এই ডোমেইনটি যোগ করুন।'
          : 'Add this domain in Firebase Console → Authentication → Settings → Authorized domains.',
        hostname,
        canTryRedirect: false,
        isIframe: iframe,
      };

    case 'auth/operation-not-allowed':
      return {
        code,
        title: isBn ? 'Google Sign-In চালু নেই' : 'Google Sign-In Provider Disabled',
        message: isBn
          ? 'এই Firebase প্রোজেক্টে Google Sign-In প্রোভাইডারটি সক্রিয় করা নেই।'
          : 'Google Sign-In is currently disabled in this Firebase project.',
        hint: isBn
          ? 'Firebase Console → Authentication → Sign-in method থেকে Google চালু করুন।'
          : 'Enable Google under Firebase Console → Authentication → Sign-in method.',
        hostname,
        canTryRedirect: false,
        isIframe: iframe,
      };

    case 'auth/network-request-failed':
      return {
        code,
        title: isBn ? 'ইন্টারনেট সংযোগ পাওয়া যায়নি' : 'Network Connection Failed',
        message: isBn
          ? 'Google বা Firebase সার্ভারে সংযোগ করা যায়নি।'
          : 'Could not reach Google or Firebase authentication servers.',
        hint: isBn
          ? 'আপনার ইন্টারনেট সংযোগ, VPN বা অ্যাড-ব্লকার পরীক্ষা করে আবার চেষ্টা করুন।'
          : 'Check your internet connection, VPN, or content blocker and try again.',
        hostname,
        canTryRedirect: false,
        isIframe: iframe,
      };

    case 'auth/web-storage-unsupported':
      return {
        code,
        title: isBn ? 'ব্রাউজার স্টোরেজ বা কুকি বন্ধ আছে' : 'Browser Storage or Cookies Blocked',
        message: isBn
          ? 'Google সাইন-ইন সেশন সংরক্ষণের জন্য ব্রাউজারের লোকাল স্টোরেজ বা থার্ড-পার্টি কুকি প্রয়োজন।'
          : 'Browser storage or third-party cookies are disabled, preventing Google Sign-In.',
        hint: isBn
          ? 'প্রাইভেট/ইনকগনিটো মোড বন্ধ করুন অথবা নতুন ট্যাবে অ্যাপটি খুলে চেষ্টা করুন।'
          : 'Exit private browsing, allow site storage/cookies, or open the app in a new tab.',
        hostname,
        canTryRedirect: !iframe,
        isIframe: iframe,
      };

    case 'auth/account-exists-with-different-credential':
      return {
        code,
        title: isBn ? 'ভিন্ন লগইন পদ্ধতিতে একাউন্ট রয়েছে' : 'Account Uses Another Sign-In Method',
        message: isBn
          ? 'এই ইমেইলটি আগে থেকেই অন্য একটি সাইন-ইন পদ্ধতির সাথে যুক্ত আছে।'
          : 'An account already exists with this email using a different sign-in provider.',
        hint: isBn
          ? 'অন্য Google একাউন্ট দিয়ে চেষ্টা করুন অথবা Firebase Auth সেটিংস পরীক্ষা করুন।'
          : 'Try another Google account or check your Firebase Auth provider settings.',
        hostname,
        canTryRedirect: false,
        isIframe: iframe,
      };

    default: {
      const rawMessage = err instanceof Error ? err.message : String(err ?? '');
      return {
        code,
        title: isBn ? 'Google সাইন-ইন সম্পন্ন হয়নি' : 'Google Sign-In Failed',
        message:
          rawMessage && rawMessage.length < 180
            ? rawMessage
            : isBn
              ? 'Google একাউন্ট যাচাই করার সময় একটি ত্রুটি ঘটেছে।'
              : 'An error occurred while verifying your Google account.',
        hint: iframe
          ? isBn
            ? 'পপ-আপ ও কুকি অনুমতি দিন, অথবা নতুন ট্যাবে খুলে আবার চেষ্টা করুন।'
            : 'Ensure popups and cookies are allowed, or open the app in a new tab and try again.'
          : isBn
            ? 'আবার চেষ্টা করুন অথবা নিচের Redirect সাইন-ইন ব্যবহার করুন।'
            : 'Try again, or use Redirect Sign-In below.',
        hostname,
        canTryRedirect: !iframe,
        isIframe: iframe,
      };
    }
  }
}
