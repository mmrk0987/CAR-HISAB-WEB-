import { FolderOpen, LayoutDashboard, PlusCircle, Settings } from 'lucide-react';
import type { AppLanguage, AppScreen } from '../types/carHisab';

interface BottomNavProps {
  currentScreen: AppScreen;
  language: AppLanguage;
  onNavigate: (screen: AppScreen) => void;
}

export function BottomNav({ currentScreen, language, onNavigate }: BottomNavProps) {
  const isBn = language === 'BANGLA';

  const items: Array<{ screen: AppScreen; label: string; icon: typeof LayoutDashboard }> = [
    { screen: 'DASHBOARD', label: isBn ? 'ড্যাশবোর্ড' : 'Dashboard', icon: LayoutDashboard },
    { screen: 'ADD_TRIP', label: isBn ? 'ট্রিপ যোগ' : 'Add Trip', icon: PlusCircle },
    { screen: 'ALL_TRIPS', label: isBn ? 'All Trip ফোল্ডার' : 'All Trips', icon: FolderOpen },
    { screen: 'SETTINGS', label: isBn ? 'সেটিংস' : 'Settings', icon: Settings },
  ];

  return (
    <nav
      aria-label="Primary Navigation"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-neutral-200 bg-white/95 backdrop-blur-md dark:border-neutral-800 dark:bg-black/95"
    >
      <div className="mx-auto flex max-w-4xl items-center justify-around px-2 py-2">
        {items.map(({ screen, label, icon: Icon }) => {
          const active = currentScreen === screen;
          return (
            <button
              key={screen}
              type="button"
              onClick={() => onNavigate(screen)}
              className={`flex flex-1 flex-col items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                active
                  ? 'bg-black text-white dark:bg-white dark:text-black'
                  : 'text-neutral-600 hover:bg-neutral-100 hover:text-black dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" strokeWidth={active ? 2.4 : 1.9} />
              <span className="truncate max-w-[90px]">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
