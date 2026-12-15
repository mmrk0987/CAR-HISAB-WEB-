import { FolderOpen, LayoutDashboard, Navigation, PlusCircle, Settings, ShieldCheck } from 'lucide-react';
import type { AppLanguage, AppScreen } from '../types/carHisab';

interface BottomNavProps {
  currentScreen: AppScreen;
  language: AppLanguage;
  driveModeActive?: boolean;
  isAdminUser?: boolean;
  onNavigate: (screen: AppScreen) => void;
}

export function BottomNav({
  currentScreen,
  language,
  driveModeActive = false,
  isAdminUser = false,
  onNavigate,
}: BottomNavProps) {
  const isBn = language === 'BANGLA';

  const items: Array<{ screen: AppScreen; label: string; icon: typeof LayoutDashboard }> = [
    { screen: 'DASHBOARD', label: isBn ? 'ড্যাশবোর্ড' : 'Dashboard', icon: LayoutDashboard },
    { screen: 'LIVE_TRAFFIC', label: isBn ? 'ট্রাফিক' : 'Traffic', icon: Navigation },
    { screen: 'ADD_TRIP', label: isBn ? 'ট্রিপ যোগ' : 'Add Trip', icon: PlusCircle },
    { screen: 'ALL_TRIPS', label: isBn ? 'All Trips' : 'All Trips', icon: FolderOpen },
    { screen: 'SETTINGS', label: isBn ? 'সেটিংস' : 'Settings', icon: Settings },
    ...(isAdminUser
      ? [{ screen: 'ADMIN_PANEL' as AppScreen, label: isBn ? 'এডমিন' : 'Admin', icon: ShieldCheck }]
      : []),
  ];

  return (
    <nav
      aria-label="Primary Navigation"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-neutral-200 bg-white/95 backdrop-blur-md dark:border-neutral-800 dark:bg-black/95"
    >
      <div className="mx-auto flex max-w-4xl items-center justify-around gap-1 px-1.5 py-1.5">
        {items.map(({ screen, label, icon: Icon }) => {
          const active = currentScreen === screen;
          const showLiveDot = screen === 'LIVE_TRAFFIC' && driveModeActive;
          return (
            <button
              key={screen}
              type="button"
              onClick={() => onNavigate(screen)}
              className={`relative flex min-h-[44px] flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-1.5 text-[11px] font-semibold transition-colors ${
                active
                  ? 'bg-black text-white dark:bg-white dark:text-black'
                  : 'text-neutral-600 hover:bg-neutral-100 hover:text-black dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-white'
              }`}
            >
              <span className="relative">
                <Icon className="h-4 w-4" strokeWidth={active ? 2.4 : 1.9} />
                {showLiveDot && (
                  <span
                    aria-label="Drive Mode Active"
                    className="absolute -right-1.5 -top-1 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-black"
                  />
                )}
              </span>
              <span className="max-w-[70px] truncate whitespace-nowrap">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
