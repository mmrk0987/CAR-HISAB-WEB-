import { useState } from 'react';
import {
  Calendar,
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
import type { AppLanguage } from '../types/carHisab';
import { AppStrings } from '../i18n/appStrings';
import { localStorageRepo } from '../services/storage';

interface LoginScreenProps {
  language: AppLanguage;
  savedEmail: string;
  rememberEmail: boolean;
  isCloudSyncing?: boolean;
  onRememberEmailChange: (email: string, remember: boolean) => void;
  onLoginSuccess: (email: string, remember: boolean, name?: string) => void;
  onSignUpSuccess: (email: string, phone: string) => void;
  onGoogleSignIn: () => void;
  onGuestSignIn: () => void;
  onToast: (msg: string) => void;
}

export function LoginScreen({
  language,
  savedEmail,
  rememberEmail,
  isCloudSyncing = false,
  onRememberEmailChange,
  onLoginSuccess,
  onSignUpSuccess,
  onGoogleSignIn,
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
  const [forgotDob, setForgotDob] = useState('');
  const [forgotNewPass, setForgotNewPass] = useState('');
  const [forgotConfirmPass, setForgotConfirmPass] = useState('');
  const [forgotError, setForgotError] = useState<string | null>(null);

  const handleSignIn = (e: React.FormEvent) => {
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
    const existing = localStorageRepo.getLocalAccount(cleanEmail);
    if (existing && existing.password !== loginPassword) {
      setLoginError(isBn ? 'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়' : 'Invalid email or password');
      return;
    }
    if (!existing) {
      localStorageRepo.saveLocalAccount(cleanEmail, loginPassword, '');
    }
    onRememberEmailChange(rememberChecked ? cleanEmail : '', rememberChecked);
    onLoginSuccess(cleanEmail, rememberChecked);
  };

  const handleSignUp = (e: React.FormEvent) => {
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
    localStorageRepo.saveLocalAccount(cleanEmail, signUpPass, phone, signUpDob.trim());
    onToast(isBn ? 'একাউন্ট সফলভাবে তৈরি হয়েছে!' : 'Account created successfully!');
    onSignUpSuccess(cleanEmail, phone);
  };

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = forgotEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setForgotError(isBn ? 'সঠিক ইমেইল দিন' : 'Enter valid email');
      return;
    }
    if (forgotNewPass.length < 6) {
      setForgotError(isBn ? 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে' : 'New password must be >= 6 chars');
      return;
    }
    if (forgotNewPass !== forgotConfirmPass) {
      setForgotError(isBn ? 'পাসওয়ার্ড মিলছে না' : 'Passwords do not match');
      return;
    }
    const existing = localStorageRepo.getLocalAccount(cleanEmail);
    if (!existing) {
      setForgotError(isBn ? 'এই ইমেইলে কোনো একাউন্ট পাওয়া যায়নি' : 'Account not found for this email');
      return;
    }
    if (existing.birthDate && forgotDob.trim() && existing.birthDate !== forgotDob.trim()) {
      setForgotError(isBn ? 'প্রদত্ত তথ্য মিলছে না' : 'Provided birth date does not match');
      return;
    }
    localStorageRepo.saveLocalAccount(cleanEmail, forgotNewPass, existing.phone, existing.birthDate);
    setShowForgotModal(false);
    setForgotError(null);
    onToast(
      isBn
        ? 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে! নতুন পাসওয়ার্ড দিয়ে প্রবেশ করুন।'
        : 'Password reset successful! Please sign in.',
    );
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-white px-5 py-8 text-black dark:bg-black dark:text-white">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-black text-white dark:bg-white dark:text-black">
            <Car className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold">{AppStrings.loginTitle(language)}</h1>
          <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
            {AppStrings.loginSubtitle(language)}
          </p>
        </div>

        {/* Tab Toggle */}
        <div className="mb-5 grid grid-cols-2 rounded-xl border border-neutral-200 bg-neutral-100 p-1 dark:border-neutral-800 dark:bg-neutral-900">
          <button
            type="button"
            onClick={() => {
              setSelectedTab('SIGN_IN');
              setLoginError(null);
            }}
            className={`rounded-lg py-2 text-xs font-bold transition ${
              selectedTab === 'SIGN_IN'
                ? 'bg-black text-white dark:bg-white dark:text-black'
                : 'text-neutral-600 dark:text-neutral-400'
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
                ? 'bg-black text-white dark:bg-white dark:text-black'
                : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            {isBn ? 'সাইন আপ (নতুন)' : 'Sign Up'}
          </button>
        </div>

        {selectedTab === 'SIGN_IN' ? (
          <form onSubmit={handleSignIn} className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                {isBn ? 'ইমেইল (Gmail)' : 'Email Address'}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                <input
                  type="email"
                  value={loginEmail}
                  onChange={(e) => {
                    setLoginEmail(e.target.value);
                    setLoginError(null);
                  }}
                  placeholder="driver@gmail.com"
                  className="w-full rounded-xl border border-neutral-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                {isBn ? 'পাসওয়ার্ড' : 'Password'}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                <input
                  type={showLoginPass ? 'text' : 'password'}
                  value={loginPassword}
                  onChange={(e) => {
                    setLoginPassword(e.target.value);
                    setLoginError(null);
                  }}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-neutral-300 bg-white py-2.5 pl-10 pr-10 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500"
                >
                  {showLoginPass ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="flex cursor-pointer items-center gap-2 text-neutral-700 dark:text-neutral-300">
                <input
                  type="checkbox"
                  checked={rememberChecked}
                  onChange={(e) => setRememberChecked(e.target.checked)}
                  className="h-4 w-4 accent-black dark:accent-white"
                />
                <span>{isBn ? 'ইমেইল মনে রাখুন' : 'Remember email'}</span>
              </label>
              <button
                type="button"
                onClick={() => setShowForgotModal(true)}
                className="font-semibold underline underline-offset-2"
              >
                {isBn ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot password?'}
              </button>
            </div>

            {loginError && (
              <div className="rounded-xl border border-black bg-neutral-100 px-3 py-2 text-xs font-semibold dark:border-white/40 dark:bg-neutral-900">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-black py-3 text-sm font-bold text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
            >
              {isBn ? 'লগইন করুন' : 'Sign In'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSignUp} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                {isBn ? 'জিমেইল (@gmail.com)' : 'Gmail Address (@gmail.com)'}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                <input
                  type="email"
                  value={signUpEmail}
                  onChange={(e) => {
                    setSignUpEmail(e.target.value);
                    setSignUpError(null);
                  }}
                  placeholder="example@gmail.com"
                  className="w-full rounded-xl border border-neutral-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  {isBn ? 'মোবাইল নম্বর' : 'Mobile Number'}
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                  <input
                    type="tel"
                    value={signUpPhone}
                    onChange={(e) => {
                      setSignUpPhone(e.target.value);
                      setSignUpError(null);
                    }}
                    placeholder="017XXXXXXXX"
                    className="w-full rounded-xl border border-neutral-300 bg-white py-2.5 pl-9 pr-2 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  {isBn ? 'জন্ম তারিখ' : 'Birth Date'}
                </label>
                <input
                  type="text"
                  value={signUpDob}
                  onChange={(e) => setSignUpDob(e.target.value)}
                  placeholder="DD-MM-YYYY"
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                {isBn ? 'পাসওয়ার্ড দিন' : 'Password'}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                <input
                  type={showSignUpPass ? 'text' : 'password'}
                  value={signUpPass}
                  onChange={(e) => {
                    setSignUpPass(e.target.value);
                    setSignUpError(null);
                  }}
                  placeholder={isBn ? 'কমপক্ষে ৬ অক্ষর' : 'Minimum 6 characters'}
                  className="w-full rounded-xl border border-neutral-300 bg-white py-2.5 pl-10 pr-10 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
                />
                <button
                  type="button"
                  onClick={() => setShowSignUpPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500"
                >
                  {showSignUpPass ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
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
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
              />
            </div>

            {signUpError && (
              <div className="rounded-xl border border-black bg-neutral-100 px-3 py-2 text-xs font-semibold dark:border-white/40 dark:bg-neutral-900">
                {signUpError}
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-black py-3 text-sm font-bold text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
            >
              {isBn ? 'একাউন্ট খুলুন' : 'Register'}
            </button>
          </form>
        )}

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-neutral-200 dark:bg-neutral-800" />
          <span className="text-[11px] font-medium text-neutral-500">
            {isBn ? 'অথবা' : 'OR'}
          </span>
          <div className="h-px flex-1 bg-neutral-200 dark:bg-neutral-800" />
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={isCloudSyncing}
            onClick={onGoogleSignIn}
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-black bg-white py-2.5 text-xs font-extrabold text-black hover:bg-neutral-100 disabled:opacity-60 dark:border-white dark:bg-black dark:text-white dark:hover:bg-neutral-900"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81"
              />
            </svg>
            <span>
              {isCloudSyncing
                ? isBn
                  ? 'সংযোগ হচ্ছে...'
                  : 'Connecting...'
                : isBn
                  ? 'Google দিয়ে লগইন ও ক্লাউড সিঙ্ক'
                  : 'Continue with Google (Cloud Sync)'}
            </span>
          </button>

          <button
            type="button"
            onClick={onGuestSignIn}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 py-2.5 text-xs font-bold hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
          >
            <UserCheck className="h-4 w-4" />
            <span>{AppStrings.guestSignIn(language)}</span>
          </button>
        </div>
      </div>

      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-neutral-300 bg-white p-5 text-black shadow-2xl dark:border-neutral-800 dark:bg-neutral-950 dark:text-white">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3 dark:border-neutral-800">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5" />
                <h2 className="text-sm font-bold">
                  {isBn ? 'পাসওয়ার্ড পুনরুদ্ধার' : 'Reset Password'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                className="rounded-lg p-1 hover:bg-neutral-100 dark:hover:bg-neutral-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleResetPassword} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  {isBn ? 'নিবন্ধিত ইমেইল' : 'Registered Email'}
                </label>
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="driver@gmail.com"
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold">
                  <Calendar className="h-3.5 w-3.5" />
                  {isBn ? 'জন্ম তারিখ (যদি দেওয়া থাকে)' : 'Birth Date (if set)'}
                </label>
                <input
                  type="text"
                  value={forgotDob}
                  onChange={(e) => setForgotDob(e.target.value)}
                  placeholder="DD-MM-YYYY"
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  {isBn ? 'নতুন পাসওয়ার্ড' : 'New Password'}
                </label>
                <input
                  type="password"
                  value={forgotNewPass}
                  onChange={(e) => setForgotNewPass(e.target.value)}
                  placeholder="******"
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  {isBn ? 'পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm Password'}
                </label>
                <input
                  type="password"
                  value={forgotConfirmPass}
                  onChange={(e) => setForgotConfirmPass(e.target.value)}
                  placeholder="******"
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
                />
              </div>
              {forgotError && (
                <div className="rounded-lg border border-black bg-neutral-100 px-3 py-2 text-xs font-semibold dark:border-white/30 dark:bg-neutral-900">
                  {forgotError}
                </div>
              )}
              <button
                type="submit"
                className="w-full rounded-xl bg-black py-2.5 text-sm font-bold text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
              >
                {isBn ? 'পাসওয়ার্ড পরিবর্তন করুন' : 'Update Password'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
