import React from 'react';
import {
  Menu,
  Sun,
  Moon,
  UserCheck,
  UserPlus,
  Globe,
  ShieldAlert,
  ShieldCheck,
  Pill,
  Settings,
  Sparkles,
  Cpu,
  RefreshCw,
} from 'lucide-react';
import { AppTab, PatientBaseline, SupportedLanguage } from '../../types/medicine';
import { SUPPORTED_LANGUAGES, UI_TRANSLATIONS } from '../../utils/localization';
import { VedisLogo } from '../common/VedisLogo';

interface TopHeaderProps {
  activeTab: AppTab;
  onMenuToggle: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  patient: PatientBaseline;
  openPatientModal: () => void;
  onNewPatient?: () => void;
  medicineCount: number;
  safetyScore: number;
  currentLanguage: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  aiStatus?: 'online' | 'rules_only' | 'running';
  onOpenSettings?: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  activeTab,
  onMenuToggle,
  theme,
  onToggleTheme,
  patient,
  openPatientModal,
  onNewPatient,
  medicineCount,
  safetyScore,
  currentLanguage,
  onLanguageChange,
  aiStatus = 'online',
  onOpenSettings,
}) => {
  const t = UI_TRANSLATIONS[currentLanguage] || UI_TRANSLATIONS.en;
  const currentMeta = t.tabTitles[activeTab] || UI_TRANSLATIONS.en.tabTitles[activeTab] || {
    title: 'Settings',
    subtitle: 'Preferences, clinical customization & data privacy',
  };

  const getScoreColor = (score: number) => {
    if (score >= 85) return 'text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
    if (score >= 60) return 'text-amber-700 dark:text-amber-400 bg-amber-500/10 border-amber-500/30';
    return 'text-rose-700 dark:text-rose-400 bg-rose-500/10 border-rose-500/30';
  };

  const ScoreIcon = safetyScore >= 85 ? ShieldCheck : ShieldAlert;

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/80 dark:bg-[#070b16]/80 backdrop-blur-xl border-b border-slate-200/80 dark:border-cyan-500/20 px-4 sm:px-6 flex items-center justify-between transition-colors duration-200">
      {/* Left: Mobile Menu Toggle & Page Context */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onMenuToggle}
          className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/60 lg:hidden transition-colors cursor-pointer shrink-0"
          aria-label="Open sidebar navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <h1 className="font-display font-extrabold text-base sm:text-lg text-slate-900 dark:text-white tracking-tight truncate leading-tight">
            {currentMeta.title}
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate hidden sm:block">
            {currentMeta.subtitle}
          </p>
        </div>
      </div>

      {/* Right: Quick Patient Chip, Metrics, Language, Theme & Logo Mark */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {/* Medicine Count Pill (Medium+ Screens) */}
        <div
          className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300"
          title={`${medicineCount} active medicines in regimen`}
        >
          <Pill className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
          <span className="font-bold text-slate-900 dark:text-white">{medicineCount}</span>
          <span className="text-slate-500 text-[11px]">{t.medsSuffix}</span>
        </div>

        {/* Patient Baseline Chip */}
        <button
          onClick={openPatientModal}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-900/80 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 text-xs text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          title="Click to view & edit patient baseline parameters"
        >
          <UserCheck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[110px] sm:max-w-none">
            {patient.patientName || patient.patientId}
          </span>
        </button>

        {/* Language Selector Dropdown */}
        <div className="relative flex items-center">
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 transition-colors">
            <Globe className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
            <select
              aria-label="Select Regional Language"
              value={currentLanguage}
              onChange={(e) => onLanguageChange(e.target.value as SupportedLanguage)}
              className="bg-transparent text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer pr-0.5"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option
                  key={lang.code}
                  value={lang.code}
                  className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white py-1"
                >
                  {lang.nativeName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Theme Toggle (Light / Dark) */}
        <button
          onClick={onToggleTheme}
          className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-900/80 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
          aria-label="Toggle visual theme"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-indigo-600" />
          )}
        </button>

        {/* Settings Button */}
        {onOpenSettings && (
          <button
            onClick={onOpenSettings}
            className={`p-1.5 rounded-lg border text-slate-700 dark:text-slate-300 transition-colors cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border-cyan-500/40'
                : 'bg-slate-100 dark:bg-slate-900/80 hover:bg-slate-200 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-800'
            }`}
            title="Settings & System Preferences"
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        )}

      </div>
    </header>
  );
};
