import { useState } from 'react';
import {
  Car,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Phone,
  UserCheck,
  X,
} from 'lucide-react';
import type { AppLanguage, GoogleAuthErrorState } from '../types/carHisab';
import { AppStrings } from '../i18n/appStrings';
import { GoogleAuthDiagnosticCard } from '../components/GoogleAuthDiagnosticCard';

interface LoginScreenProps {
  language: AppLanguage;
  savedEmail: string;
  rememberEmail: boolean;
  isGoogleSigningIn?: boolean;
  isEmailAuthBusy?: boolean;
  emailVerificationEmail?: string | null;
  googleAuthError?: GoogleAuthErrorState | null;
  onRememberEmailChange: (email: string, remember: boolean) => void;
  onEmailSignIn: (email: string, password: string) => Promise<string | null>;
  onEmailSignUp: (
    email: string,
    password: string,
    phone: string,
    birthDate: string,
  ) => Promise<string | null>;
  onResendEmailVerification: () => Promise<string | null>;
  onRefreshEmailVerification: () => Promise<boolean>;
  onSendPasswordReset: (email: string) => Promise<string | null>;
  onGoogleSignIn: () => void;
  onGoogleRedirectSignIn?: () => void;
  onClearGoogleAuthError?: () => void;
  onGuestSignIn: () => void;
  onToast: (msg: string) => void;
}

export function LoginScreen({
  language,
  savedEmail,
  rememberEmail,
  isGoogleSigningIn = false,
  isEmailAuthBusy = false,
  emailVerificationEmail = null,
  googleAuthError = null,
  onRememberEmailChange,
  onEmailSignIn,
  onEmailSignUp,
  onResendEmailVerification,
  onRefreshEmailVerification,
  onSendPasswordReset,
  onGoogleSignIn,
  onGoogleRedirectSignIn,
  onClearGoogleAuthError,
  onGuestSignIn,
  onToast,
}: LoginScreenProps) {
  const isBn = language === 'BANGLA';
  const [selectedTab, setSelectedTab] = useState<'SIGN_IN' | 'SIGN_UP'>('SIGN_IN');

  // Sign In state
  const [loginEmail, setLoginEmail] = useState(savedEmail || '');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [rememberChecked, setRememberChecked] = useState(rememberEmail);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Sign Up state
  const [signUpEmail, setSignUpEmail] = useState('');
  const [signUpPhone, setSignUpPhone] = useState('');
  const [signUpDob, setSignUpDob] = useState('');
  const [signUpPass, setSignUpPass] = useState('');
  const [signUpRetype, setSignUpRetype] = useState('');
  const [showSignUpPass, setShowSignUpPass] = useState(false);
  const [signUpError, setSignUpError] = useState<string | null>(null);

  // Forgot Password Dialog
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState(savedEmail || '');
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [verificationNotice, setVerificationNotice] = useState<string | null>(null);
  const [verificationActionBusy, setVerificationActionBusy] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = loginEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setLoginError(isBn ? 'সঠিক ইমেইল ঠিকানা দিন' : 'Enter a valid email address');
      return;
    }
    if (!loginPassword) {
      setLoginError(isBn ? 'পাসওয়ার্ড দেওয়া আবশ্যক' : 'Password is required');
      return;
    }
    onRememberEmailChange(rememberChecked ? cleanEmail : '', rememberChecked);
    setLoginError(await onEmailSignIn(cleanEmail, loginPassword));
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = signUpEmail.trim().toLowerCase();
    const phone = signUpPhone.trim();
    if (!cleanEmail.endsWith('@gmail.com') || cleanEmail.length <= 10) {
      setSignUpError(
        isBn ? 'শুধুমাত্র বৈধ Gmail (@gmail.com) দিয়ে সাইন আপ সম্ভব' : 'Only valid Gmail (@gmail.com) allowed',
      );
      return;
    }
    if (phone.length < 11) {
      setSignUpError(isBn ? 'সঠিক ১১-সংখ্যার মোবাইল নম্বর দিন' : 'Enter valid 11-digit phone number');
      return;
    }
    if (signUpPass.length < 6) {
      setSignUpError(isBn ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে' : 'Password must be at least 6 characters');
      return;
    }
    if (signUpPass !== signUpRetype) {
      setSignUpError(isBn ? 'উভয় পাসওয়ার্ড মিলছে না' : 'Passwords do not match');
      return;
    }
    const error = await onEmailSignUp(cleanEmail, signUpPass, phone, signUpDob.trim());
    setSignUpError(error);
    if (!error) {
      onToast(
        isBn
          ? 'যাচাইকরণ ইমেইল পাঠানো হয়েছে। ইমেইল যাচাই করে ক্লাউড সিঙ্ক চালু করুন।'
          : 'Verification email sent. Verify your email to enable cloud sync.',
      );
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = forgotEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setForgotError(isBn ? 'সঠিক ইমেইল দিন' : 'Enter valid email');
      return;
    }
    const error = await onSendPasswordReset(cleanEmail);
    if (error) {
      setForgotError(error);
      return;
    }
    setShowForgotModal(false);
    setForgotError(null);
    onToast(
      isBn
        ? 'যদি এই ইমেইলে Firebase অ্যাকাউন্ট থাকে, পাসওয়ার্ড রিসেট লিংক পাঠানো হবে।'
        : 'If a Firebase account exists for this email, a password reset link will be sent.',
    );
  };

  const handleResendVerification = async () => {
    setVerificationActionBusy(true);
    setVerificationError(null);
    setVerificationNotice(null);
    const error = await onResendEmailVerification();
    if (error) {
      setVerificationError(error);
    } else {
      setVerificationNotice(
        isBn ? 'যাচাইকরণ ইমেইল আবার পাঠানো হয়েছে।' : 'Verification email sent again.',
      );
    }
    setVerificationActionBusy(false);
  };

  const handleCheckVerification = async () => {
    setVerificationActionBusy(true);
    setVerificationError(null);
    setVerificationNotice(null);
    const verified = await onRefreshEmailVerification();
    if (!verified) {
      setVerificationError(
        isBn
          ? 'ইমেইল এখনো যাচাই হয়নি। ইনবক্সে লিংকটি খুলে আবার চেষ্টা করুন।'
          : 'Email is not verified yet. Open the link in your inbox, then try again.',
      );
    }
    setVerificationActionBusy(false);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-x-bg px-5 py-8 text-x-text">
      <div className="w-full max-w-md rounded-2xl border border-x-border bg-x-surface p-6">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-x-accent text-white">
            <Car className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold text-x-text">{AppStrings.loginTitle(language)}</h1>
          <p className="mt-1 text-xs text-x-muted">
            {AppStrings.loginSubtitle(language)}
          </p>
        </div>

        {emailVerificationEmail && (
          <div className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
            <div className="text-sm font-bold text-x-text">
              {isBn ? 'ইমেইল যাচাই করুন' : 'Verify your email'}
            </div>
            <p className="mt-1 text-xs text-x-muted">
              {isBn
                ? `${emailVerificationEmail}-এ পাঠানো লিংকটি খুলুন। যাচাই না হওয়া পর্যন্ত Firestore-এ ডেটা সেভ হবে না।`
                : `Open the verification link sent to ${emailVerificationEmail}. Firestore saves are unavailable until verification.`}
            </p>
            {verificationError && (
              <div className="mt-2 rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-2 text-xs font-semibold text-red-600 dark:text-red-400">
                {verificationError}
              </div>
            )}
            {verificationNotice && (
              <div className="mt-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {verificationNotice}
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={verificationActionBusy}
                onClick={() => void handleCheckVerification()}
                className="min-h-[38px] flex-1 rounded-lg bg-x-accent px-3 py-2 text-xs font-bold text-white disabled:opacity-60"
              >
                {isBn ? 'যাচাই সম্পন্ন করেছি' : "I've verified"}
              </button>
              <button
                type="button"
                disabled={verificationActionBusy}
                onClick={() => void handleResendVerification()}
                className="min-h-[38px] flex-1 rounded-lg border border-x-border-strong bg-x-bg px-3 py-2 text-xs font-bold text-x-text disabled:opacity-60"
              >
                {isBn ? 'ইমেইল আবার পাঠান' : 'Resend email'}
              </button>
            </div>
          </div>
        )}

        {/* Tab Toggle */}
        <div className="mb-5 grid grid-cols-2 rounded-xl border border-x-border bg-x-bg p-1">
          <button
            type="button"
            onClick={() => {
              setSelectedTab('SIGN_IN');
              setLoginError(null);
            }}
            className={`rounded-lg py-2 text-xs font-bold transition ${
              selectedTab === 'SIGN_IN'
                ? 'bg-x-accent text-white'
                : 'text-x-muted hover:text-x-text'
            }`}
          >
            {isBn ? 'সাইন ইন (Login)' : 'Sign In'}
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedTab('SIGN_UP');
              setSignUpError(null);
            }}
            className={`rounded-lg py-2 text-xs font-bold transition ${
              selectedTab === 'SIGN_UP'
                ? 'bg-x-accent text-white'
                : 'text-x-muted hover:text-x-text'
            }`}
          >
            {isBn ? 'সাইন আপ (নতুন)' : 'Sign Up'}
          </button>
        </div>

        {selectedTab === 'SIGN_IN' ? (
          <form onSubmit={handleSignIn} className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-x-text">
                {isBn ? 'ইমেইল (Gmail)' : 'Email Address'}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
                <input
                  type="email"
                  value={loginEmail}
                  onChange={(e) => {
                    setLoginEmail(e.target.value);
                    setLoginError(null);
                  }}
                  placeholder="driver@gmail.com"
                  className="w-full rounded-xl border border-x-border-strong bg-x-surface py-2.5 pl-10 pr-3 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-x-text">
                {isBn ? 'পাসওয়ার্ড' : 'Password'}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
                <input
                  type={showLoginPass ? 'text' : 'password'}
                  value={loginPassword}
                  onChange={(e) => {
                    setLoginPassword(e.target.value);
                    setLoginError(null);
                  }}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-x-border-strong bg-x-surface py-2.5 pl-10 pr-10 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-x-muted hover:text-x-text"
                >
                  {showLoginPass ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="flex cursor-pointer items-center gap-2 text-x-muted">
                <input
                  type="checkbox"
                  checked={rememberChecked}
                  onChange={(e) => setRememberChecked(e.target.checked)}
                  className="h-4 w-4 accent-x-accent"
                />
                <span>{isBn ? 'ইমেইল মনে রাখুন' : 'Remember email'}</span>
              </label>
              <button
                type="button"
                onClick={() => setShowForgotModal(true)}
                className="font-semibold text-x-accent-fg hover:underline underline-offset-2"
              >
                {isBn ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot password?'}
              </button>
            </div>

            {loginError && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={isEmailAuthBusy}
              className="w-full rounded-xl bg-x-accent py-3 text-sm font-bold text-white transition hover:bg-x-accent-hover disabled:opacity-60"
            >
              {isEmailAuthBusy
                ? isBn
                  ? 'অপেক্ষা করুন...'
                  : 'Please wait...'
                : isBn
                  ? 'লগইন করুন'
                  : 'Sign In'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSignUp} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-x-text">
                {isBn ? 'জিমেইল (@gmail.com)' : 'Gmail Address (@gmail.com)'}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
                <input
                  type="email"
                  value={signUpEmail}
                  onChange={(e) => {
                    setSignUpEmail(e.target.value);
                    setSignUpError(null);
                  }}
                  placeholder="example@gmail.com"
                  className="w-full rounded-xl border border-x-border-strong bg-x-surface py-2.5 pl-10 pr-3 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-x-text">
                  {isBn ? 'মোবাইল নম্বর' : 'Mobile Number'}
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
                  <input
                    type="tel"
                    value={signUpPhone}
                    onChange={(e) => {
                      setSignUpPhone(e.target.value);
                      setSignUpError(null);
                    }}
                    placeholder="017XXXXXXXX"
                    className="w-full rounded-xl border border-x-border-strong bg-x-surface py-2.5 pl-9 pr-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-x-text">
                  {isBn ? 'জন্ম তারিখ' : 'Birth Date'}
                </label>
                <input
                  type="text"
                  value={signUpDob}
                  onChange={(e) => setSignUpDob(e.target.value)}
                  placeholder="DD-MM-YYYY"
                  className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-x-text">
                {isBn ? 'পাসওয়ার্ড দিন' : 'Password'}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
                <input
                  type={showSignUpPass ? 'text' : 'password'}
                  value={signUpPass}
                  onChange={(e) => {
                    setSignUpPass(e.target.value);
                    setSignUpError(null);
                  }}
                  placeholder={isBn ? 'কমপক্ষে ৬ অক্ষর' : 'Minimum 6 characters'}
                  className="w-full rounded-xl border border-x-border-strong bg-x-surface py-2.5 pl-10 pr-10 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                />
                <button
                  type="button"
                  onClick={() => setShowSignUpPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-x-muted hover:text-x-text"
                >
                  {showSignUpPass ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-x-text">
                {isBn ? 'পুনরায় পাসওয়ার্ড দিন' : 'Retype Password'}
              </label>
              <input
                type={showSignUpPass ? 'text' : 'password'}
                value={signUpRetype}
                onChange={(e) => {
                  setSignUpRetype(e.target.value);
                  setSignUpError(null);
                }}
                placeholder={isBn ? 'একই পাসওয়ার্ড পুনরায় লিখুন' : 'Retype password'}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>

            {signUpError && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400">
                {signUpError}
              </div>
            )}

            <button
              type="submit"
              disabled={isEmailAuthBusy}
              className="w-full rounded-xl bg-x-accent py-3 text-sm font-bold text-white transition hover:bg-x-accent-hover disabled:opacity-60"
            >
              {isEmailAuthBusy
                ? isBn
                  ? 'অপেক্ষা করুন...'
                  : 'Please wait...'
                : isBn
                  ? 'একাউন্ট খুলুন'
                  : 'Register'}
            </button>
          </form>
        )}

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-x-border" />
          <span className="text-[11px] font-medium text-x-muted">
            {isBn ? 'অথবা' : 'OR'}
          </span>
          <div className="h-px flex-1 bg-x-border" />
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={isGoogleSigningIn || isEmailAuthBusy}
            onClick={onGoogleSignIn}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-x-border-strong bg-x-bg py-2.5 text-xs font-extrabold text-x-text transition hover:border-x-accent-border hover:bg-x-hover disabled:opacity-60"
          >
            <svg className="h-4 w-4 shrink-0 text-x-accent-fg" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81"
              />
            </svg>
            <span className="whitespace-nowrap">
              {isGoogleSigningIn
                ? isBn
                  ? 'সংযোগ হচ্ছে...'
                  : 'Connecting...'
                : isBn
                  ? 'Google দিয়ে লগইন ও ক্লাউড সিঙ্ক'
                  : 'Continue with Google (Cloud Sync)'}
            </span>
          </button>

          {googleAuthError && (
            <GoogleAuthDiagnosticCard
              language={language}
              error={googleAuthError}
              isSigningIn={isGoogleSigningIn}
              onRetry={onGoogleSignIn}
              onTryRedirect={onGoogleRedirectSignIn}
              onDismiss={() => {
                onClearGoogleAuthError?.();
              }}
            />
          )}

          <button
            type="button"
            onClick={onGuestSignIn}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-x-border bg-x-bg py-2.5 text-xs font-bold text-x-text transition hover:bg-x-hover"
          >
            <UserCheck className="h-4 w-4 text-x-muted" />
            <span>{AppStrings.guestSignIn(language)}</span>
          </button>
        </div>
      </div>

      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-x-border bg-x-surface p-5 text-x-text">
            <div className="flex items-center justify-between border-b border-x-border pb-3">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-x-accent-fg" />
                <h2 className="text-sm font-bold">
                  {isBn ? 'পাসওয়ার্ড পুনরুদ্ধার' : 'Reset Password'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                className="rounded-lg p-1 text-x-muted hover:bg-x-hover hover:text-x-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleResetPassword} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-x-text">
                  {isBn ? 'নিবন্ধিত ইমেইল' : 'Registered Email'}
                </label>
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="driver@gmail.com"
                  className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                />
              </div>
              <p className="text-xs text-x-muted">
                {isBn
                  ? 'আপনার ইমেইলে পাসওয়ার্ড রিসেট লিংক পাঠানো হবে।'
                  : 'A password reset link will be sent to your email.'}
              </p>
              {forgotError && (
                <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400">
                  {forgotError}
                </div>
              )}
              <button
                type="submit"
                disabled={isEmailAuthBusy}
                className="w-full rounded-xl bg-x-accent py-2.5 text-sm font-bold text-white transition hover:bg-x-accent-hover disabled:opacity-60"
              >
                {isEmailAuthBusy
                  ? isBn
                    ? 'অপেক্ষা করুন...'
                    : 'Please wait...'
                  : isBn
                    ? 'রিসেট লিংক পাঠান'
                    : 'Send Reset Link'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
