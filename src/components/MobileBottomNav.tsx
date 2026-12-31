import React from 'react';
import {
  CalendarDays,
  Clock,
  FileText,
  Landmark,
  LayoutDashboard,
  Menu,
  UserCircle,
  Utensils,
  Wallet,
} from 'lucide-react';
import { AdminTab, EmployeeTab } from './Sidebar';

interface MobileBottomNavProps {
  isAdmin: boolean;
  activeTab: string;
  pendingKasbonCount?: number;
  onSelectTab: (tab: string) => void;
  onOpenMenu: () => void;
}

interface NavSlot {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  isMenuAction?: boolean;
}

const ADMIN_SLOTS: NavSlot[] = [
  { id: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'attendance', label: 'Absensi', icon: Clock },
  { id: 'meals', label: 'Makan', icon: Utensils },
  { id: 'payroll', label: 'Gaji', icon: Landmark },
  { id: 'menu', label: 'Menu', icon: Menu, isMenuAction: true },
];

const EMPLOYEE_SLOTS: NavSlot[] = [
  { id: 'overview', label: 'Beranda', icon: LayoutDashboard },
  { id: 'attendance', label: 'Absensi', icon: CalendarDays },
  { id: 'payslip', label: 'Slip PDF', icon: FileText },
  { id: 'kasbon', label: 'Kasbon', icon: Wallet },
  { id: 'profile', label: 'Profil', icon: UserCircle },
];

const SECONDARY_ADMIN_TABS: AdminTab[] = ['tax', 'kasbon', 'employees', 'settings'];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  isAdmin,
  activeTab,
  pendingKasbonCount = 0,
  onSelectTab,
  onOpenMenu,
}) => {
  const slots = isAdmin ? ADMIN_SLOTS : EMPLOYEE_SLOTS;

  return (
    <nav
      aria-label="Navigasi bawah seluler"
      className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-white/95 backdrop-blur border-t border-slate-200/90 pb-[env(safe-area-inset-bottom)] no-print"
    >
      <div className="grid grid-cols-5 h-16">
        {slots.map((slot) => {
          const Icon = slot.icon;
          const isActive = slot.isMenuAction
            ? SECONDARY_ADMIN_TABS.includes(activeTab as AdminTab)
            : activeTab === (slot.id as AdminTab | EmployeeTab);
          const showKasbonDot =
            slot.isMenuAction && isAdmin && pendingKasbonCount > 0;

          return (
            <button
              key={slot.id}
              type="button"
              onClick={() => {
                if (slot.isMenuAction) onOpenMenu();
                else onSelectTab(slot.id);
              }}
              aria-current={isActive ? 'page' : undefined}
              className="relative flex flex-col items-center justify-center gap-1 min-h-[44px] active:bg-slate-100/80 transition-colors"
            >
              <span
                className={`relative flex items-center justify-center w-12 h-7 rounded-full transition-colors ${
                  isActive ? 'bg-teal-50 text-teal-700' : 'text-slate-500'
                }`}
              >
                <Icon className="w-[19px] h-[19px]" />
                {showKasbonDot && (
                  <span
                    className="absolute -top-0.5 right-1 min-w-[16px] h-4 px-1 rounded-full bg-amber-600 text-white text-[10px] font-mono tabular-nums font-semibold flex items-center justify-center leading-none"
                    aria-label={`${pendingKasbonCount} kasbon menunggu`}
                  >
                    {pendingKasbonCount > 9 ? '9+' : pendingKasbonCount}
                  </span>
                )}
              </span>
              <span
                className={`text-[11px] leading-none whitespace-nowrap ${
                  isActive ? 'font-semibold text-teal-800' : 'font-medium text-slate-600'
                }`}
              >
                {slot.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
