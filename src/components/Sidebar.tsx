import React, { useState } from 'react';
import {
  LayoutDashboard,
  Clock,
  Utensils,
  Landmark,
  Wallet,
  Users,
  Settings,
  LogOut,
  FileText,
  CalendarDays,
  UserCircle,
  X,
  ArrowLeftRight,
  ReceiptText,
  MessageSquareWarning,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { AuthSession, UserRole } from '../types/hris';
import { getInitials } from '../utils/format';
import { BrandMark } from './shared/BrandMark';
import { PWAInstallButton } from './shared/PWAInstallButton';

export type AdminTab =
  | 'dashboard'
  | 'attendance'
  | 'meals'
  | 'payroll'
  | 'tax'
  | 'kasbon'
  | 'employees'
  | 'settings';

export type EmployeeTab =
  | 'overview'
  | 'attendance'
  | 'requests'
  | 'payslip'
  | 'kasbon'
  | 'profile';

interface SidebarProps {
  companyName: string;
  session: AuthSession;
  activeTab: string;
  onSelectTab: (tab: string) => void;
  onLogout: () => void;
  onSwitchRolePreview: () => void;
  canSwitchRole?: boolean;
  pendingKasbonCount?: number;
  pendingTaxCount?: number;
  pendingAttendanceCount?: number;
  pendingRequestsCount?: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavGroup {
  label: string;
  items: { id: string; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const ADMIN_GROUPS: NavGroup[] = [
  {
    label: 'Utama',
    items: [{ id: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard }],
  },
  {
    label: 'Absensi',
    items: [
      { id: 'attendance', label: 'Absensi & X105', icon: Clock },
      { id: 'meals', label: 'Uang Makan', icon: Utensils },
    ],
  },
  {
    label: 'Keuangan',
    items: [
      { id: 'payroll', label: 'Gaji & Bank', icon: Landmark },
      { id: 'tax', label: 'Pajak & BPJS', icon: ReceiptText },
      { id: 'kasbon', label: 'Kasbon', icon: Wallet },
    ],
  },
  {
    label: 'Lainnya',
    items: [
      { id: 'employees', label: 'Karyawan', icon: Users },
      { id: 'settings', label: 'Pengaturan', icon: Settings },
    ],
  },
];

const EMPLOYEE_GROUPS: NavGroup[] = [
  {
    label: 'Menu',
    items: [
      { id: 'overview', label: 'Beranda', icon: LayoutDashboard },
      { id: 'attendance', label: 'Absensi', icon: CalendarDays },
      { id: 'requests', label: 'Izin & Komplain', icon: MessageSquareWarning },
      { id: 'payslip', label: 'Slip Gaji', icon: FileText },
      { id: 'kasbon', label: 'Kasbon', icon: Wallet },
      { id: 'profile', label: 'Profil', icon: UserCircle },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  companyName,
  session,
  activeTab,
  onSelectTab,
  onLogout,
  onSwitchRolePreview,
  canSwitchRole = false,
  pendingKasbonCount = 0,
  pendingTaxCount = 0,
  pendingAttendanceCount = 0,
  pendingRequestsCount = 0,
  mobileOpen,
  onCloseMobile,
}) => {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ajp_hris_sidebar_collapsed_v1') === '1';
    } catch {
      return false;
    }
  });

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('ajp_hris_sidebar_collapsed_v1', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const isAdmin = session.role === UserRole.ADMIN;
  const groups = isAdmin ? ADMIN_GROUPS : EMPLOYEE_GROUPS;

  const getBadgeCount = (id: string) => {
    if (isAdmin) {
      if (id === 'attendance') return pendingAttendanceCount;
      if (id === 'kasbon') return pendingKasbonCount;
      if (id === 'tax') return pendingTaxCount;
    } else if (id === 'requests') {
      return pendingRequestsCount;
    }
    return 0;
  };

  const renderContent = (isCompact: boolean) => (
    <div
      className={`flex flex-col h-full bg-white text-slate-700 shrink-0 border-r border-slate-200/80 transition-[width] duration-200 ${
        isCompact ? 'w-[72px]' : 'w-[232px]'
      }`}
    >
      {/* Brand Header */}
      <div
        className={`h-14 border-b border-slate-100 flex items-center shrink-0 ${
          isCompact ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        {!isCompact && (
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark variant="light" size="sm" />
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-slate-900 tracking-tight truncate leading-tight">
                HRIS Pro
              </p>
              <p className="text-[11px] text-slate-400 truncate leading-tight">{companyName}</p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={isCompact ? 'Lebarkan menu' : 'Ciutkan menu'}
          title={isCompact ? 'Lebarkan menu' : 'Ciutkan menu'}
          className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
        >
          {isCompact ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu"
          className="lg:hidden p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation (ALL menus kept, calm minimalist styling) */}
      <nav
        className={`flex-1 py-4 overflow-y-auto ${isCompact ? 'px-2 space-y-3' : 'px-3 space-y-5'}`}
        aria-label="Menu utama"
      >
        {groups.map((group) => (
          <div key={group.label}>
            {!isCompact && (
              <p className="px-2.5 mb-1.5 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                const badge = getBadgeCount(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={isCompact ? item.label : undefined}
                    onClick={() => {
                      onSelectTab(item.id);
                      onCloseMobile();
                    }}
                    className={`relative w-full flex items-center rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap ${
                      isCompact
                        ? 'justify-center h-10 w-10 mx-auto'
                        : 'justify-between gap-2.5 px-2.5 py-2'
                    } ${
                      active
                        ? 'bg-teal-50 text-teal-800'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span className={`flex items-center min-w-0 ${isCompact ? '' : 'gap-2.5'}`}>
                      <Icon
                        className={`w-[17px] h-[17px] shrink-0 ${
                          active ? 'text-teal-700' : 'text-slate-400'
                        }`}
                      />
                      {!isCompact && <span className="truncate">{item.label}</span>}
                    </span>
                    {!isCompact && badge > 0 && (
                      <span className="text-[11px] tabular-nums font-medium text-slate-400 shrink-0">
                        {badge}
                      </span>
                    )}
                    {isCompact && badge > 0 && (
                      <span
                        className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-500"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Quiet Footer */}
      <div
        className={`border-t border-slate-100 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:pb-3 pt-3 space-y-2 ${
          isCompact ? 'px-2' : 'px-3'
        }`}
      >
        {!isCompact && <PWAInstallButton variant="sidebar" />}

        {canSwitchRole && (
          <button
            type="button"
            onClick={() => {
              onSwitchRolePreview();
              onCloseMobile();
            }}
            title={isAdmin ? 'Buka Portal Karyawan' : 'Kembali ke Admin'}
            className={`w-full rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors flex items-center whitespace-nowrap ${
              isCompact ? 'justify-center h-9' : 'gap-2 px-2.5 py-2'
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5 shrink-0 text-slate-400" />
            {!isCompact && (
              <span className="truncate">
                {isAdmin ? 'Portal Karyawan' : 'Kembali ke Admin'}
              </span>
            )}
          </button>
        )}

        <div
          className={`flex items-center pt-1.5 border-t border-slate-100 ${
            isCompact ? 'justify-center' : 'gap-2.5 px-1'
          }`}
        >
          {!isCompact && (
            <>
              <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold flex items-center justify-center shrink-0">
                {getInitials(session.displayName)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-800 truncate leading-tight">
                  {session.displayName}
                </p>
                <p className="text-[10px] text-slate-400 truncate leading-tight">
                  {isAdmin ? 'Admin HR' : session.employeeId}
                </p>
              </div>
            </>
          )}
          <button
            type="button"
            onClick={onLogout}
            title="Keluar / Ganti Akun"
            aria-label="Keluar atau ganti akun"
            className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex lg:sticky lg:top-0 lg:h-screen no-print">
        {renderContent(collapsed)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden no-print flex">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full">{renderContent(false)}</div>
        </div>
      )}
    </>
  );
};
