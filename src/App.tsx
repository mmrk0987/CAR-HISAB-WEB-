import { useCallback, useEffect, useState } from 'react';
import { useCarHisabStore } from './hooks/useCarHisabStore';
import { BottomNav } from './components/BottomNav';
import { SplashScreen } from './screens/SplashScreen';
import { LanguageSelectScreen } from './screens/LanguageSelectScreen';
import { LoginScreen } from './screens/LoginScreen';
import { ProfileSetupScreen } from './screens/ProfileSetupScreen';
import { NidVerifyScreen } from './screens/NidVerifyScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { LiveTrafficScreen } from './screens/LiveTrafficScreen';
import { AddTripScreen } from './screens/AddTripScreen';
import { AllTripsScreen } from './screens/AllTripsScreen';
import { BookingsScreen } from './screens/BookingsScreen';
import { VehicleDocumentsScreen } from './screens/VehicleDocumentsScreen';
import { SubscriptionScreen } from './screens/SubscriptionScreen';
import { ThemeSettingsScreen } from './screens/ThemeSettingsScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { AdminPanelScreen } from './screens/AdminPanelScreen';
import { OfflineIndicator } from './components/PWAInstallButton';

export function App() {
  const store = useCarHisabStore();
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  const handleSplashFinished = useCallback(() => {
    if (store.userProfile.isLoggedIn) {
      store.navigateTo('DASHBOARD');
    } else if (store.userProfile.isProfileCompleted) {
      store.navigateTo('LOGIN');
    } else {
      store.navigateTo('LANGUAGE_SELECT');
    }
  }, [store]);

  const showBottomNav =
    store.currentScreen === 'DASHBOARD' ||
    store.currentScreen === 'LIVE_TRAFFIC' ||
    store.currentScreen === 'ADD_TRIP' ||
    store.currentScreen === 'ALL_TRIPS' ||
    store.currentScreen === 'SETTINGS' ||
    (store.currentScreen === 'ADMIN_PANEL' && store.isAdminUser);

  return (
    <div className="min-h-screen bg-x-bg text-x-text transition-colors">
      {mapsQuotaExceeded && (
        <div className="sticky top-0 z-50 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-center text-xs text-amber-800 dark:text-amber-300 md:text-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-x-accent-fg underline hover:opacity-80"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {store.currentScreen === 'SPLASH' && (
        <SplashScreen language={store.language} onFinished={handleSplashFinished} />
      )}

      {store.currentScreen === 'LANGUAGE_SELECT' && (
        <LanguageSelectScreen
          selectedLanguage={store.language}
          onSelectLanguage={store.setLanguage}
          onContinue={() => store.navigateTo('LOGIN')}
        />
      )}

      {store.currentScreen === 'LANGUAGE_SETTINGS' && (
        <LanguageSelectScreen
          selectedLanguage={store.language}
          isSettingsMode
          onSelectLanguage={store.setLanguage}
          onContinue={() => store.navigateTo('SETTINGS')}
        />
      )}

      {store.currentScreen === 'LOGIN' && (
        <LoginScreen
          language={store.language}
          savedEmail={store.userProfile.savedEmail}
          rememberEmail={store.userProfile.rememberEmail}
          isGoogleSigningIn={store.isGoogleSigningIn}
          isEmailAuthBusy={store.isEmailAuthBusy}
          emailVerificationEmail={store.pendingEmailVerification}
          googleAuthError={store.googleAuthError}
          onRememberEmailChange={store.updateRememberEmail}
          onEmailSignIn={store.loginSuccess}
          onEmailSignUp={store.signUpWithEmail}
          onResendEmailVerification={store.resendEmailVerification}
          onRefreshEmailVerification={store.refreshEmailVerification}
          onSendPasswordReset={store.sendPasswordReset}
          onGoogleSignIn={() => {
            void store.signInWithGoogle();
          }}
          onGoogleRedirectSignIn={() => {
            void store.signInWithGoogle({ useRedirect: true });
          }}
          onClearGoogleAuthError={store.clearGoogleAuthError}
          onGuestSignIn={() => {
            if (store.userProfile.isProfileCompleted) {
              store.navigateTo('DASHBOARD');
            } else {
              store.navigateTo('PROFILE_SETUP');
            }
          }}
          onToast={store.showToast}
        />
      )}

      {store.currentScreen === 'NID_VERIFY' && (
        <NidVerifyScreen
          language={store.language}
          initialFront={store.userProfile.nidFrontAttached}
          initialBack={store.userProfile.nidBackAttached}
          initialSelfie={store.userProfile.selfieAttached}
          onVerificationSubmitted={(f, b, s) => {
            store.updateNidStatus(f, b, s);
            store.navigateTo('PROFILE_SETUP');
          }}
          onSkip={() => store.navigateTo('PROFILE_SETUP')}
        />
      )}

      {store.currentScreen === 'PROFILE_SETUP' && (
        <ProfileSetupScreen
          language={store.language}
          initialProfile={store.userProfile}
          onSaveProfile={(carName, carModel, carNumber, driverName, phone, email) => {
            void store.updateProfile(carName, carModel, carNumber, driverName, phone, email).then((saved) => {
              if (!saved) {
                store.showToast(
                  store.language === 'BANGLA'
                    ? 'প্রোফাইল ক্লাউডে সেভ হয়নি। সেটিংস থেকে আবার সিঙ্ক করুন।'
                    : 'Profile was not saved to the cloud. Retry sync from Settings.',
                );
              }
            });
            store.navigateTo('DASHBOARD');
          }}
        />
      )}

      {store.currentScreen === 'DASHBOARD' && (
        <DashboardScreen
          language={store.language}
          userProfile={store.userProfile}
          allTrips={store.allTrips}
          selectedMonthOffset={store.selectedMonthOffset}
          monthlySummary={store.monthlySummary}
          driveModeActive={store.driveModeActive}
          onChangeMonthOffset={store.changeMonthOffset}
          onSelectMonthYear={store.selectMonthYear}
          onResetToCurrentMonth={store.resetToCurrentMonth}
          onAddTripClick={() => store.navigateTo('ADD_TRIP')}
          onOpenLiveTraffic={() => store.navigateTo('LIVE_TRAFFIC')}
          onOpenSettings={() => store.navigateTo('SETTINGS')}
          onOpenBookings={() => store.navigateTo('BOOKINGS')}
          onOpenVehicleDocs={() => store.navigateTo('DOCUMENTS_SERVICES')}
          onOpenMonthTrips={store.navigateToAllTripsMonth}
          onUpdateTrip={(t) => {
            const res = store.updateTrip(t);
            if (res.ok) store.showToast(store.language === 'BANGLA' ? 'ট্রিপ আপডেট হয়েছে' : 'Trip updated');
            else if (res.error) store.showToast(res.error);
          }}
          onSaveQuickProfile={(driverName, carNumber, carModel) => {
            void store
              .updateProfile(
                store.userProfile.carName,
                carModel,
                carNumber,
                driverName,
                store.userProfile.driverPhone,
                store.userProfile.driverEmail,
              )
              .then((saved) => {
                store.showToast(
                  saved
                    ? store.language === 'BANGLA'
                      ? 'প্রোফাইল আপডেট হয়েছে'
                      : 'Profile updated'
                    : store.language === 'BANGLA'
                      ? 'প্রোফাইল ক্লাউডে সেভ হয়নি। সেটিংস থেকে আবার সিঙ্ক করুন।'
                      : 'Profile was not saved to the cloud. Retry sync from Settings.',
                );
              });
          }}
          isAdminUser={store.isAdminUser}
          isCloudSynced={Boolean(store.firebaseUser && store.firebaseUser.emailVerified)}
          adminMessages={store.adminMessages}
          unreadAdminMessagesCount={store.unreadAdminMessagesCount}
          onMarkAdminMessagesRead={store.markAdminMessagesRead}
          onReplyToAdmin={store.replyToAdminMessage}
          onOpenAdminPanel={() => store.navigateTo('ADMIN_PANEL')}
        />
      )}

      {store.currentScreen === 'LIVE_TRAFFIC' && (
        <LiveTrafficScreen
          language={store.language}
          isDark={store.isDark}
          bookings={store.allBookings}
          driveModeActive={store.driveModeActive}
          onToggleDriveMode={store.setDriveModeActive}
          preferences={store.driveTrafficPrefs}
          onUpdatePreferences={store.updateDriveTrafficPrefs}
          onToast={store.showToast}
          onBack={() => store.navigateTo('DASHBOARD')}
        />
      )}

      {store.currentScreen === 'ADD_TRIP' && (
        <AddTripScreen
          language={store.language}
          tripDate={store.tripDate}
          tripPlace={store.tripPlace}
          rentInput={store.rentInput}
          commissionPercentInput={store.commissionPercentInput}
          gratuityInput={store.gratuityInput}
          maintenanceInput={store.maintenanceInput}
          kmInput={store.kmInput}
          descInput={store.descInput}
          calculatedCommissionAmount={store.calculatedCommissionAmount}
          calculatedIncome={store.calculatedIncome}
          calculatedProfit={store.calculatedProfit}
          onDateChange={store.setTripDate}
          onPlaceChange={store.setTripPlace}
          onRentChange={store.setRentInput}
          onCommissionPercentChange={store.setCommissionPercentInput}
          onGratuityChange={store.setGratuityInput}
          onMaintenanceChange={store.setMaintenanceInput}
          onKmChange={store.setKmInput}
          onDescChange={store.setDescInput}
          onSaveTrip={() => {
            const res = store.saveTrip();
            if (res.ok) {
              store.showToast(
                store.language === 'BANGLA'
                  ? 'ট্রিপ সফলভাবে সংরক্ষিত হয়েছে!'
                  : 'Trip saved successfully!',
              );
            } else if (res.error) {
              store.showToast(res.error);
            }
            return res.ok;
          }}
          onBack={() => store.navigateTo('DASHBOARD')}
        />
      )}

      {store.currentScreen === 'ALL_TRIPS' && (
        <AllTripsScreen
          language={store.language}
          allTrips={store.allTrips}
          initialFolder={store.allTripsTargetFolder}
          onClearInitialFolder={store.clearAllTripsTargetFolder}
          onUpdateTrip={(t) => {
            const res = store.updateTrip(t);
            if (res.ok) store.showToast(store.language === 'BANGLA' ? 'ট্রিপ আপডেট হয়েছে' : 'Trip updated');
            else if (res.error) store.showToast(res.error);
          }}
          onDeleteTrip={(t) => {
            store.deleteTrip(t);
            store.showToast(store.language === 'BANGLA' ? 'ট্রিপ মুছে ফেলা হয়েছে' : 'Trip deleted');
          }}
          onExportTrips={store.performExport}
        />
      )}

      {store.currentScreen === 'BOOKINGS' && (
        <BookingsScreen
          language={store.language}
          bookings={store.allBookings}
          onAddBooking={store.addBooking}
          onUpdateStatus={store.updateBookingStatus}
          onDeleteBooking={store.deleteBooking}
          onConvertToTrip={(b, g, m, km, cPct) => {
            const res = store.convertBookingToTrip(b, g, m, km, cPct);
            if (res.ok) {
              store.showToast(
                store.language === 'BANGLA'
                  ? 'বুকিং ট্রিপ হিসেবে সংরক্ষিত হয়েছে!'
                  : 'Booking converted to trip!',
              );
            } else if (res.error) {
              store.showToast(res.error);
            }
          }}
          onToast={store.showToast}
          onBack={() => store.navigateTo('DASHBOARD')}
        />
      )}

      {store.currentScreen === 'DOCUMENTS_SERVICES' && (
        <VehicleDocumentsScreen
          language={store.language}
          documents={store.vehicleDocuments}
          mobilService={store.mobilServiceInfo}
          onUpdateDocuments={store.updateVehicleDocuments}
          onUpdateMobilService={store.updateMobilService}
          onLogMobilChanged={store.logMobilChanged}
          onUpdateOdometer={store.updateOdometer}
          onBack={() => store.navigateTo('DASHBOARD')}
        />
      )}

      {store.currentScreen === 'SUBSCRIPTION' && (
        <SubscriptionScreen
          language={store.language}
          isFreeTrialActive={store.userProfile.isFreeTrialActive}
          userUniqueId={store.userProfile.userUniqueKey}
          currentPlanName={store.userProfile.currentPlanName}
          expiryDateMillis={store.userProfile.subscriptionExpiryMillis}
          trxId={store.trxId}
          screenshotAttached={store.screenshotAttached}
          onTrxIdChange={store.setTrxId}
          onScreenshotToggle={() => store.setScreenshotAttached((v) => !v)}
          onSubmitVerification={store.submitPaymentVerification}
          onActivateWithKey={store.activateWithAdminKey}
          onToggleStatusDemo={store.toggleSubscriptionDemo}
          onToast={store.showToast}
          onBack={() => store.navigateTo('SETTINGS')}
        />
      )}

      {store.currentScreen === 'THEME_SETTINGS' && (
        <ThemeSettingsScreen
          language={store.language}
          themeMode={store.themeMode}
          onThemeModeChange={store.setThemeMode}
          onBack={() => store.navigateTo('SETTINGS')}
        />
      )}

      {store.currentScreen === 'SETTINGS' && (
        <SettingsScreen
          language={store.language}
          themeMode={store.themeMode}
          userProfile={store.userProfile}
          trips={store.allTrips}
          lastBackupTime={store.lastBackupTime}
          onLanguageChange={store.setLanguage}
          onThemeModeChange={store.setThemeMode}
          onUpdateProfile={(cn, cm, cnum, dn, ph, em) => {
            void store.updateProfile(cn, cm, cnum, dn, ph, em).then((saved) => {
              store.showToast(
                saved
                  ? store.language === 'BANGLA'
                    ? 'প্রোফাইল সংরক্ষিত হয়েছে'
                    : 'Profile saved'
                  : store.language === 'BANGLA'
                    ? 'প্রোফাইল ক্লাউডে সেভ হয়নি। সেটিংস থেকে আবার সিঙ্ক করুন।'
                    : 'Profile was not saved to the cloud. Retry sync from Settings.',
              );
            });
          }}
          onUpdateProfilePhoto={store.updateProfilePhoto}
          onExportTrips={store.performExport}
          onExportBackupJson={store.exportLocalBackupJson}
          onRestoreBackupJson={store.restoreLocalBackupJson}
          onOpenBookings={() => store.navigateTo('BOOKINGS')}
          onOpenVehicleDocs={() => store.navigateTo('DOCUMENTS_SERVICES')}
          onOpenSubscription={() => store.navigateTo('SUBSCRIPTION')}
          onOpenLanguageSettings={() => store.navigateTo('LANGUAGE_SETTINGS')}
          cloudUserEmail={store.firebaseUser?.email ?? null}
          googlePhotoUrl={store.googlePhotoUrl}
          isCloudSyncing={store.isCloudSyncing}
          isGoogleSigningIn={store.isGoogleSigningIn}
          isGoogleAccount={Boolean(
            store.firebaseUser?.providerData.some((provider) => provider.providerId === 'google.com'),
          )}
          hasPasswordProvider={Boolean(
            store.firebaseUser?.providerData.some((provider) => provider.providerId === 'password'),
          )}
          isLinkingPassword={store.isLinkingPassword}
          googleAuthError={store.googleAuthError}
          cloudSyncWarning={store.cloudSyncWarning}
          isAdminUser={store.isAdminUser}
          onOpenAdminPanel={() => store.navigateTo('ADMIN_PANEL')}
          onSyncToCloud={() => {
            void store.syncNowToCloud();
          }}
          onSwitchGoogleAccount={() => {
            void store.signInWithGoogle();
          }}
          onDisconnectGoogleAccount={() => {
            void store.disconnectGoogleAccount();
          }}
          onLinkPassword={store.linkPasswordToGoogleAccount}
          onGoogleRedirectSignIn={() => {
            void store.signInWithGoogle({ useRedirect: true });
          }}
          onClearGoogleAuthError={store.clearGoogleAuthError}
          onLogout={store.logout}
          onToast={store.showToast}
        />
      )}

      {store.currentScreen === 'ADMIN_PANEL' && store.isAdminUser && (
        <AdminPanelScreen
          language={store.language}
          adminEmail={store.firebaseUser?.email ?? ''}
          onBack={() => store.navigateTo('DASHBOARD')}
          onToast={store.showToast}
        />
      )}

      {showBottomNav && (
        <BottomNav
          currentScreen={store.currentScreen}
          language={store.language}
          driveModeActive={store.driveModeActive}
          isAdminUser={store.isAdminUser}
          onNavigate={store.navigateTo}
        />
      )}

      {store.toastMessage && (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-x-accent-border/40 bg-x-accent px-4 py-2.5 text-xs font-bold text-white shadow-lg">
          {store.toastMessage}
        </div>
      )}

      <OfflineIndicator language={store.language} />
    </div>
  );
}

export default App;
