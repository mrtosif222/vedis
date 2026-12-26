import React from 'react';
import { LayoutDashboard, Pill, Database, History, FileText, CalendarClock, Activity, Settings, X, Utensils, QrCode } from 'lucide-react';
import { motion } from 'motion/react';
import { VedisLogo } from '../common/VedisLogo';
import { AppTab, SupportedLanguage } from '../../types/medicine';
import { UI_TRANSLATIONS } from '../../utils/localization';

interface SidebarProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  isOpen: boolean;
  onClose: () => void;
  criticalAlertCount?: number;
  currentLanguage?: SupportedLanguage;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  isOpen,
  onClose,
  criticalAlertCount = 0,
  currentLanguage = 'en',
}) => {
  const t = UI_TRANSLATIONS[currentLanguage] || UI_TRANSLATIONS.en;

  const navGroups = [
    {
      label: t.navOverview,
      items: [
        { id: 'dashboard' as AppTab, label: t.tabDashboard, icon: LayoutDashboard },
      ],
    },
    {
      label: t.navClinicalTools,
      items: [
        { id: 'database' as AppTab, label: t.tabMedicineDatabase, icon: Database },
        {
          id: 'safety-lab' as AppTab,
          label: t.tabMedicineCheck,
          icon: Pill,
          badge: criticalAlertCount > 0 ? `${criticalAlertCount} Note${criticalAlertCount > 1 ? 's' : ''}` : undefined,
          isCritical: criticalAlertCount > 0,
        },
        { id: 'food-drug' as AppTab, label: t.tabFoodDrug, icon: Utensils },
        { id: 'timetable' as AppTab, label: t.tabDailyTimetable, icon: CalendarClock },
      ],
    },
    {
      label: currentLanguage === 'hi' ? 'त्वरित जोड़ें' : currentLanguage === 'mr' ? 'त्वरित जोडा' : 'Quick Add',
      items: [
        { id: 'scan' as AppTab, label: t.tabScan, icon: QrCode },
        { id: 'ocr' as AppTab, label: t.tabPrescriptionOcr, icon: FileText },
      ],
    },
    {
      label: t.navRecords,
      items: [
        { id: 'history' as AppTab, label: t.tabClinicalHistory, icon: History },
        { id: 'reports' as AppTab, label: t.tabReportsAudit, icon: FileText },
        { id: 'settings' as AppTab, label: t.tabSettings, icon: Settings },
      ],
    },
  ];

  const handleItemClick = (tab: AppTab) => {
    onTabChange(tab);
    onClose();
  };

  return (
    <>
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-40 lg:hidden transition-opacity duration-200"
        />
      )}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-white/85 dark:bg-[#080d1a]/90 backdrop-blur-xl border-r border-slate-200/80 dark:border-cyan-500/20 flex flex-col transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200/70 dark:border-slate-800/70 shrink-0">
          <button
            onClick={() => handleItemClick('dashboard')}
            className="flex items-center text-left cursor-pointer focus:outline-none"
          >
            <VedisLogo size="md" showSubtitle={true} />
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/50 lg:hidden transition-colors cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          {navGroups.map((group) => (
            <div key={group.label} className="space-y-1">
              <span className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 select-none">
                {group.label}
              </span>
              <div className="space-y-0.5 pt-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleItemClick(item.id)}
                      className={`relative w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all duration-150 cursor-pointer ${
                        isActive
                          ? 'text-cyan-800 dark:text-cyan-200 font-extrabold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      {isActive && (
                        <motion.div
                          layoutId="sidebar-active-indicator"
                          className="absolute inset-0 bg-gradient-to-r from-cyan-500/15 via-blue-500/10 to-indigo-500/15 dark:from-cyan-500/25 dark:via-blue-500/20 dark:to-indigo-500/25 border border-cyan-400/40 rounded-xl shadow-xs"
                          transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                        />
                      )}
                      <div className="relative z-10 flex items-center gap-2.5">
                        <Icon
                          className={`w-4 h-4 transition-transform duration-200 ${
                            isActive
                              ? 'text-cyan-600 dark:text-cyan-400 scale-110'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        />
                        <span>{item.label}</span>
                      </div>
                      {item.badge && (
                        <span
                          className={`relative z-10 text-[9px] font-bold px-1.5 py-0.5 rounded-md uppercase tracking-wider border ${
                            item.isCritical
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25'
                              : 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/20'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        <div className="p-3 border-t border-slate-200/70 dark:border-slate-800/70 shrink-0">
          <div className="p-2.5 rounded-xl bg-slate-100/70 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <div className="truncate">
                <span className="font-bold text-slate-800 dark:text-slate-200 block truncate">
                  {t.coreEngineTitle}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                  {t.coreEngineSubtitle}
                </span>
              </div>
            </div>
            <Activity className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
          </div>
        </div>
      </aside>
    </>
  );
};
