import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Settings,
  Palette,
  Globe,
  Sliders,
  Shield,
  ShieldCheck,
  Database,
  Info,
  Check,
  AlertTriangle,
  Trash2,
  Download,
  Upload,
  RefreshCw,
  Sun,
  Moon,
  Clock,
  Laptop,
  CheckCircle2,
  HardDrive,
  Cpu,
  Lock,
  Sparkles,
  HeartHandshake,
  Activity,
  X,
  FileCheck,
} from 'lucide-react';
import {
  Medicine,
  PatientBaseline,
  SupportedLanguage,
  AuditSessionRecord,
  VedisSettings,
} from '../types/medicine';
import { SUPPORTED_LANGUAGES, UI_TRANSLATIONS } from '../utils/localization';
import { getApiHeaders } from '../utils/apiClient';

interface SettingsViewProps {
  settings: VedisSettings;
  onUpdateSettings: (newSettings: Partial<VedisSettings>) => void;
  currentLanguage: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  patient: PatientBaseline;
  medicines: Medicine[];
  historySessions: AuditSessionRecord[];
  onClearHistory: () => void;
  onClearRegimenAndPatient: () => void;
  onResetAllData: () => void;
  onImportFullBackup: (importedData: {
    medicines?: Medicine[];
    patient?: PatientBaseline;
    history?: AuditSessionRecord[];
    settings?: Partial<VedisSettings>;
  }) => void;
}

type ModalType =
  | 'clear_ai_cache'
  | 'clear_history'
  | 'clear_regimen_patient'
  | 'clear_browser_cache'
  | 'factory_reset'
  | null;

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  currentLanguage,
  onLanguageChange,
  patient,
  medicines,
  historySessions,
  onClearHistory,
  onClearRegimenAndPatient,
  onResetAllData,
  onImportFullBackup,
}) => {
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [isProcessingAction, setIsProcessingAction] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Storage estimate state
  const [storageUsage, setStorageUsage] = useState<{ usedMb: number; quotaMb: number } | null>(null);

  // Server health state
  const [serverHealth, setServerHealth] = useState<{
    status: 'checking' | 'online' | 'offline';
    models: string[];
    timestamp?: string;
    latencyMs?: number;
  }>({
    status: 'checking',
    models: [],
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load storage usage
  const refreshStorageEstimate = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
        const estimate = await navigator.storage.estimate();
        const usedMb = Math.round(((estimate.usage || 0) / (1024 * 1024)) * 100) / 100;
        const quotaMb = Math.round(((estimate.quota || 0) / (1024 * 1024)) * 100) / 100;
        setStorageUsage({ usedMb, quotaMb });
      }
    } catch (e) {
      console.warn('Storage estimate failed:', e);
    }
  };

  // Check server health
  const checkServerHealth = async () => {
    setServerHealth((prev) => ({ ...prev, status: 'checking' }));
    const startTime = Date.now();
    try {
      const res = await fetch('/api/health');
      const latencyMs = Date.now() - startTime;
      if (res.ok) {
        const data = await res.json();
        setServerHealth({
          status: 'online',
          models: ['Local 10-Layer Clinical Engine (Offline)'],
          timestamp: data.timestamp || new Date().toISOString(),
          latencyMs,
        });
      } else {
        setServerHealth({ status: 'offline', models: [], latencyMs });
      }
    } catch {
      setServerHealth({ status: 'offline', models: [] });
    }
  };

  useEffect(() => {
    refreshStorageEstimate();
    checkServerHealth();
  }, []);

  const handleModalConfirm = async () => {
    if (!activeModal) return;
    setIsProcessingAction(true);
    setFeedbackMessage(null);

    try {
      if (activeModal === 'clear_ai_cache') {
        const res = await fetch('/api/cache/clear', {
          method: 'POST',
          headers: getApiHeaders({ 'Content-Type': 'application/json' }),
        });
        if (!res.ok) throw new Error('Failed to clear local server cache');
        setFeedbackMessage({
          type: 'success',
          text: currentLanguage === 'hi' ? 'लोकल सर्वर कैशे साफ़ कर दिया गया।' : 'Local server query cache cleared.',
        });
      } else if (activeModal === 'clear_history') {
        onClearHistory();
        setFeedbackMessage({
          type: 'success',
          text: currentLanguage === 'hi' ? 'सभी क्लिनिकल ऑडिट सत्र इतिहास हटा दिए गए हैं।' : 'All audit history records have been deleted.',
        });
      } else if (activeModal === 'clear_regimen_patient') {
        onClearRegimenAndPatient();
        setFeedbackMessage({
          type: 'success',
          text: currentLanguage === 'hi' ? 'सक्रिय मरीज और दवा सूची साफ़ कर दी गई है।' : 'Current active patient and medicine regimen cleared.',
        });
      } else if (activeModal === 'clear_browser_cache') {
        try {
          localStorage.removeItem('vedis_scan_history');
          if (typeof window !== 'undefined' && 'caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
          }
          sessionStorage.clear();
        } catch (e) {
          console.warn('Browser cache purge:', e);
        }
        setFeedbackMessage({
          type: 'success',
          text: currentLanguage === 'hi' ? 'ब्राउज़र कैशे स्टोरेज, स्कैन इतिहास और सेशन डेटा खाली कर दिया गया है।' : 'Browser Cache Storage, scan logs and session data purged.',
        });
      } else if (activeModal === 'factory_reset') {
        try {
          // Clear server cache
          await fetch('/api/cache/clear', {
            method: 'POST',
            headers: getApiHeaders({ 'Content-Type': 'application/json' }),
          }).catch(() => {});

          // Clear localStorage vedis_*
          Object.keys(localStorage).forEach((key) => {
            if (key.startsWith('vedis')) {
              localStorage.removeItem(key);
            }
          });
          sessionStorage.clear();
          if (typeof window !== 'undefined' && 'caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
          }
        } catch (e) {
          console.warn('Factory reset clear error:', e);
        }
        onResetAllData();
        window.location.reload();
        return;
      }
      refreshStorageEstimate();
    } catch (err: any) {
      setFeedbackMessage({
        type: 'error',
        text: err?.message || (currentLanguage === 'hi' ? 'कार्रवाई निष्पादित करने में त्रुटि।' : 'Failed to execute requested action.'),
      });
    } finally {
      setIsProcessingAction(false);
      setActiveModal(null);
    }
  };

  // Export Data JSON
  const handleExportData = () => {
    try {
      let localScanHistory: any[] = [];
      try {
        const rawScan = localStorage.getItem('vedis_scan_history');
        if (rawScan) localScanHistory = JSON.parse(rawScan);
      } catch {}

      const exportPayload = {
        exportedAt: new Date().toISOString(),
        version: '2.4.0',
        platform: 'VEDIS Clinical Decision Support',
        settings,
        patient,
        medicines,
        history: historySessions,
        scanHistory: Array.isArray(localScanHistory) ? localScanHistory.slice(0, 10) : [],
      };

      const jsonStr = JSON.stringify(exportPayload, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vedis-clinical-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setFeedbackMessage({
        type: 'success',
        text: currentLanguage === 'hi' ? 'बैकअप JSON फ़ाइल सफलतापूर्वक डाउनलोड की गई।' : 'Clinical data backup downloaded successfully.',
      });
    } catch (err: any) {
      setFeedbackMessage({
        type: 'error',
        text: err?.message || 'Failed to export backup.',
      });
    }
  };

  // Import Data JSON
  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);

        if (!parsed || typeof parsed !== 'object') {
          throw new Error('Invalid JSON backup structure');
        }

        onImportFullBackup({
          medicines: Array.isArray(parsed.medicines) ? parsed.medicines : undefined,
          patient: parsed.patient && typeof parsed.patient === 'object' ? parsed.patient : undefined,
          history: Array.isArray(parsed.history) ? parsed.history : undefined,
          settings: parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : undefined,
        });

        if (Array.isArray(parsed.scanHistory)) {
          try {
            const validScans = parsed.scanHistory
              .slice(0, 10)
              .filter((s: any) => s && typeof s === 'object' && typeof s.rawValue === 'string');
            localStorage.setItem('vedis_scan_history', JSON.stringify(validScans));
          } catch {}
        }

        setFeedbackMessage({
          type: 'success',
          text: currentLanguage === 'hi' ? 'बैकअप डेटा सफलतापूर्वक लोड और सत्यापित किया गया।' : 'Backup restored successfully into active session.',
        });
      } catch (err: any) {
        setFeedbackMessage({
          type: 'error',
          text: currentLanguage === 'hi' ? 'अमान्य बैकअप फ़ाइल। कृपया वैध VEDIS JSON फ़ाइल चुनें।' : `Invalid backup file: ${err.message}`,
        });
      } finally {
        if (e.target) e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  const isHindi = currentLanguage === 'hi';
  const isMarathi = currentLanguage === 'mr';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="max-w-5xl mx-auto space-y-6 pb-20"
    >
      {/* Page Title & Breadcrumb */}
      <div className="bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
            <span>{isHindi ? 'सिस्टम प्राथमिकताएं व सेटिंग्स' : 'System Preferences & Settings'}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isHindi
              ? 'दिखावट, भाषा, लोकल सेफ्टी सेटिंग्स, प्राइवेसी और डेटा बैकअप को अपनी पसंद से सेट करें।'
              : 'Customize appearance, language, local safety preferences, privacy, and storage management.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-500/20 font-bold">
            VEDIS v2.0
          </span>
        </div>
      </div>

      {/* Global Feedback Alert */}
      {feedbackMessage && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className={`p-4 rounded-xl text-xs font-semibold flex items-center justify-between gap-3 shadow-sm ${
            feedbackMessage.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-600/40 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-600/40 text-rose-800 dark:text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedbackMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            )}
            <span>{feedbackMessage.text}</span>
          </div>
          <button
            onClick={() => setFeedbackMessage(null)}
            className="p-1 hover:bg-black/5 dark:hover:bg-white/10 rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </motion.div>
      )}

      {/* Section 1: Appearance */}
      <section className="bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-200/70 dark:border-slate-800/70">
          <Palette className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
            1. {isHindi ? 'दिखावट व थीम (Appearance)' : 'Appearance & Theme'}
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Theme Selector */}
          <div className="space-y-2.5">
            <label className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
              {isHindi ? 'थीम मोड (Theme Mode)' : 'Theme Mode'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'light', label: isHindi ? 'लाइट (Day)' : 'Light (Day)', icon: Sun },
                { id: 'dark', label: isHindi ? 'डार्क (Night)' : 'Dark (Night)', icon: Moon },
                { id: 'auto_time', label: isHindi ? 'समय अनुसार (Auto 6am-6pm)' : 'Auto by Time', icon: Clock },
                { id: 'system', label: isHindi ? 'सिस्टम अनुसार (System)' : 'Follow System', icon: Laptop },
              ].map((item) => {
                const Icon = item.icon;
                const isSelected = settings.themeMode === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => onUpdateSettings({ themeMode: item.id as any })}
                    className={`flex items-center gap-2 p-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-cyan-50 dark:bg-cyan-950/40 border-cyan-500 text-cyan-800 dark:text-cyan-200 shadow-xs ring-1 ring-cyan-400/40'
                        : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isSelected ? 'text-cyan-600 dark:text-cyan-400' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Font Size Selector */}
          <div className="space-y-2.5">
            <label className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
              {isHindi ? 'फ़ॉन्ट का आकार (Font Size)' : 'Font Size Scale'}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'small', label: isHindi ? 'छोटा (Small)' : 'Small (14px)', desc: 'Compact' },
                { id: 'normal', label: isHindi ? 'सामान्य (Normal)' : 'Normal (16px)', desc: 'Default' },
                { id: 'large', label: isHindi ? 'बड़ा (Large)' : 'Large (18px)', desc: 'Accessible' },
              ].map((item) => {
                const isSelected = settings.fontSize === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => onUpdateSettings({ fontSize: item.id as any })}
                    className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-cyan-50 dark:bg-cyan-950/40 border-cyan-500 text-cyan-800 dark:text-cyan-200 shadow-xs ring-1 ring-cyan-400/40'
                        : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                    }`}
                  >
                    <span className="block text-xs font-bold">{item.label}</span>
                    <span className="block text-[10px] text-slate-400 mt-0.5">{item.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Language & Regional Localization */}
      <section className="bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-200/70 dark:border-slate-800/70">
          <Globe className="w-4 h-4 text-teal-500 dark:text-teal-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
            2. {isHindi ? 'भाषा व क्षेत्रीय सेटिंग (Language & Region)' : 'Language & Regional Localization'}
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {SUPPORTED_LANGUAGES.map((lang) => {
            const isSelected = currentLanguage === lang.code;
            return (
              <button
                key={lang.code}
                onClick={() => {
                  onLanguageChange(lang.code);
                  onUpdateSettings({ defaultLanguage: lang.code });
                }}
                className={`p-4 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-500 text-teal-900 dark:text-teal-200 ring-1 ring-teal-400/40 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                }`}
              >
                <div>
                  <span className="text-sm font-bold block">{lang.nativeName}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">{lang.name}</span>
                </div>
                {isSelected && <Check className="w-4 h-4 text-teal-600 dark:text-teal-400" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 3: Clinical & Pharmacology Preferences */}
      <section className="bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-200/70 dark:border-slate-800/70">
          <Sliders className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
            3. {isHindi ? 'क्लिनिकल प्राथमिकताएं (Clinical Preferences)' : 'Clinical Preferences & Local Safety Engine'}
          </h3>
        </div>

        <div className="space-y-4">
          {/* Jan Aushadhi Savings Toggle */}
          <div className="flex items-start justify-between p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <HeartHandshake className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {isHindi ? 'प्रधानमंत्री जन औषधि जेनेरिक बचत दिखाएं' : 'Show Pradhan Mantri Jan Aushadhi Generic Savings'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isHindi
                  ? 'ब्रांडेड दवाओं के बदले सस्ती व गुणवत्तापूर्ण भारतीय जन औषधि (PMBJP) जेनेरिक समकक्ष दवाएं प्रदर्शित करें।'
                  : 'Display affordable PMBJP government generic formulation equivalents and cost savings estimate.'}
              </p>
            </div>

            <button
              onClick={() => onUpdateSettings({ showJanAushadhiSavings: !settings.showJanAushadhiSavings })}
              className={`w-12 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors shrink-0 ${
                settings.showJanAushadhiSavings ? 'bg-emerald-600 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
              }`}
            >
              <div className="bg-white w-4 h-4 rounded-full shadow-md" />
            </button>
          </div>

          {/* Barcode & QR Scanner Enabled Toggle */}
          <div className="flex items-start justify-between p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {isHindi ? 'बारकोड / QR कैमरा स्कैनर सक्षम करें' : 'Enable Barcode / QR Camera Scanner'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isHindi
                  ? 'तेजी से दवा जोड़ने के लिए लाइव कैमरा आधारित GS1 DataMatrix व EAN-13 बारकोड पहचान चालू रखें।'
                  : 'Activate live camera scanning for fast medicine packaging and GS1 barcode verification.'}
              </p>
            </div>

            <button
              onClick={() => onUpdateSettings({ scannerEnabled: settings.scannerEnabled === false ? true : false })}
              className={`w-12 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors shrink-0 ${
                settings.scannerEnabled !== false ? 'bg-cyan-600 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
              }`}
            >
              <div className="bg-white w-4 h-4 rounded-full shadow-md" />
            </button>
          </div>

          {/* Scanner Audio Beep Toggle */}
          <div className="flex items-start justify-between p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {isHindi ? 'स्कैनर बीप पुष्टि टोन (Beep Sound)' : 'Scanner Audio Confirmation Beep'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isHindi
                  ? 'सफल बारकोड डिकोडिंग और दवा पुष्टि पर हल्की ध्वनि बजाएं।'
                  : 'Play a subtle audio confirmation tone upon successful optical barcode verification.'}
              </p>
            </div>

            <button
              onClick={() => onUpdateSettings({ scannerBeepEnabled: settings.scannerBeepEnabled === false ? true : false })}
              className={`w-12 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors shrink-0 ${
                settings.scannerBeepEnabled !== false ? 'bg-teal-600 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
              }`}
            >
              <div className="bg-white w-4 h-4 rounded-full shadow-md" />
            </button>
          </div>

          {/* Default Patient Parameters for New Patient Creation */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-3">
            <span className="text-xs font-bold text-slate-900 dark:text-white block">
              {isHindi ? 'नये मरीज के लिए डिफ़ॉल्ट मान (Default Patient Parameters)' : 'Default Baseline for New Patient Encounters'}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                  {isHindi ? 'डिफ़ॉल्ट आयु (Age)' : 'Default Age (Years)'}
                </label>
                <input
                  type="number"
                  min="1"
                  max="120"
                  value={settings.defaultPatientAge}
                  onChange={(e) => onUpdateSettings({ defaultPatientAge: Number(e.target.value) || 45 })}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                  {isHindi ? 'डिफ़ॉल्ट वजन (Weight kg)' : 'Default Weight (kg)'}
                </label>
                <input
                  type="number"
                  min="10"
                  max="250"
                  value={settings.defaultPatientWeight}
                  onChange={(e) => onUpdateSettings({ defaultPatientWeight: Number(e.target.value) || 65 })}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                  {isHindi ? 'डिफ़ॉल्ट लिंग (Gender)' : 'Default Gender'}
                </label>
                <select
                  value={settings.defaultPatientGender}
                  onChange={(e) => onUpdateSettings({ defaultPatientGender: e.target.value as 'MALE' | 'FEMALE' })}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-white cursor-pointer"
                >
                  <option value="MALE">Male (पुरुष)</option>
                  <option value="FEMALE">Female (महिला)</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Privacy, Security & Auto-lock */}
      <section className="bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-200/70 dark:border-slate-800/70">
          <Shield className="w-4 h-4 text-purple-500 dark:text-purple-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
            4. {isHindi ? 'गोपनीयता व सुरक्षा (Privacy & Security)' : 'Privacy & Shared Clinic Security'}
          </h3>
        </div>

        <div className="space-y-4">
          {/* Volatile Privacy Mode Toggle */}
          <div className="flex items-start justify-between p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {isHindi ? 'वोलेटाइल / गोपनीयता मोड (Volatile Privacy Mode)' : 'Volatile Privacy Mode (Zero-Persistence)'}
                </span>
                {settings.isVolatileMode && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-500/30">
                    ACTIVE
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isHindi
                  ? 'सक्रिय करने पर मरीज का कोई भी डेटा या दवा इतिहास ब्राउज़र स्टोरेज में सुरक्षित नहीं होगा। टैब बंद करते ही सब नष्ट हो जाएगा।'
                  : 'Never persist active prescriptions or patient records to localStorage. All data lives strictly in RAM and vanishes on tab close.'}
              </p>
            </div>

            <button
              onClick={() => onUpdateSettings({ isVolatileMode: !settings.isVolatileMode })}
              className={`w-12 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors shrink-0 ${
                settings.isVolatileMode ? 'bg-purple-600 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
              }`}
            >
              <div className="bg-white w-4 h-4 rounded-full shadow-md" />
            </button>
          </div>

          {/* Auto-Lock Inactivity Selector */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-2.5">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500 dark:text-amber-400" />
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                {isHindi ? 'ऑटो-लॉक निष्क्रियता समय (Auto-Lock Inactivity Timeout)' : 'Workstation Auto-Lock Timeout'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isHindi
                ? 'साझा ओपीडी/क्लीनिक कंप्यूटर पर निष्क्रियता के बाद मरीज डेटा को छिपाने की समय सीमा चुनें।'
                : 'Automatically mask active patient data and open safety shield on shared hospital workstations.'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              {[
                { min: 5, label: '5 min' },
                { min: 10, label: '10 min' },
                { min: 20, label: '20 min' },
                { min: 0, label: isHindi ? 'कभी नहीं (Never)' : 'Never' },
              ].map((tOpt) => {
                const isSelected = settings.autoLockTimeoutMinutes === tOpt.min;
                return (
                  <button
                    key={tOpt.min}
                    onClick={() => onUpdateSettings({ autoLockTimeoutMinutes: tOpt.min as any })}
                    className={`py-2 px-3 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-purple-50 dark:bg-purple-950/40 border-purple-500 text-purple-800 dark:text-purple-200 shadow-xs'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {tOpt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Data Management, Cache & Backup */}
      <section className="bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 dark:border-slate-800/70">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
              5. {isHindi ? 'डेटा, कैशे व बैकअप प्रबंधन (Data & Cache)' : 'Data, Cache & Backup Controls'}
            </h3>
          </div>

          {storageUsage && (
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-slate-400" />
              <span>
                {storageUsage.usedMb} MB / {storageUsage.quotaMb > 0 ? `${storageUsage.quotaMb} MB` : 'Available'}
              </span>
            </div>
          )}
        </div>

        {/* Export & Import Backup */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-3">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-slate-900 dark:text-white block">
                {isHindi ? 'क्लिनिकल डेटा बैकअप (JSON Backup & Restore)' : 'JSON Backup & Restore'}
              </span>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isHindi
                  ? 'सक्रिय दवाइयाँ, मरीज रिकॉर्ड और ऑडिट इतिहास को JSON फ़ाइल में डाउनलोड या रीस्टोर करें।'
                  : 'Export all patient records, active regimens, audit history, and custom settings as JSON.'}
              </p>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                onClick={handleExportData}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold cursor-pointer shadow-xs transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isHindi ? 'बैकअप डाउनलोड' : 'Export JSON'}</span>
              </button>

              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImportFile}
                accept=".json"
                className="hidden"
              />

              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 text-xs font-semibold cursor-pointer transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isHindi ? 'बैकअप लोड करें' : 'Import JSON'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Targeted Cache Deletion Buttons */}
        <div className="space-y-3 pt-2">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
            {isHindi ? 'विशिष्ट कैशे और डेटा साफ़ करें (Targeted Purge Actions)' : 'Targeted Purge Actions'}
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Clear History */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-slate-900 dark:text-white block">
                  {isHindi ? 'ऑडिट इतिहास खाली करें' : 'Clear Audit History'}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {historySessions.length} {isHindi ? 'सत्र रिकॉर्ड' : 'stored sessions'}
                </span>
              </div>
              <button
                onClick={() => setActiveModal('clear_history')}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer transition-colors"
              >
                {isHindi ? 'हटाएं' : 'Delete'}
              </button>
            </div>

            {/* Clear Current Regimen & Patient */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-slate-900 dark:text-white block">
                  {isHindi ? 'सक्रिय मरीज व दवाएं साफ़ करें' : 'Clear Current Regimen'}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {medicines.length} {isHindi ? 'सक्रिय दवाइयाँ' : 'active medicines'}
                </span>
              </div>
              <button
                onClick={() => setActiveModal('clear_regimen_patient')}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer transition-colors"
              >
                {isHindi ? 'रीसेट' : 'Reset'}
              </button>
            </div>

          </div>

          {/* Danger Zone: Factory Reset */}
          <div className="pt-2">
            <div className="p-4 rounded-xl border border-amber-300/70 dark:border-amber-800/50 bg-amber-50/50 dark:bg-slate-800/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-xs font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                  <Trash2 className="w-4 h-4 text-rose-600" />
                  {isHindi ? 'फ़ैक्टरी रीसेट (Clean Everything / Factory Reset)' : 'Factory Reset (Clean Everything)'}
                </span>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  {isHindi
                    ? 'सभी स्थानीय कुकीज़, लोकल स्टोरेज, ऑडिट इतिहास, सेटिंग्स और सर्वर कैशे को हटाकर ऐप को मूल स्थिति में रीलोड करता है।'
                    : 'Wipes all local storage keys, session cache, history, active regimens, and resets app to pristine state.'}
                </p>
              </div>

              <button
                onClick={() => setActiveModal('factory_reset')}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition-colors cursor-pointer shadow-sm"
              >
                {isHindi ? 'पूर्ण फ़ैक्टरी रीसेट' : 'Factory Reset'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 6: About VEDIS & Medical Disclaimer */}
      <section className="bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-200/70 dark:border-slate-800/70">
          <Info className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
            6. {isHindi ? 'VEDIS के बारे में (About)' : isMarathi ? 'VEDIS बद्दल माहिती (About)' : 'About VEDIS'}
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-1">
            <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-mono">
              {isHindi ? 'ऐप संस्करण' : isMarathi ? 'अ‍ॅप आवृत्ती' : 'App Version'}
            </span>
            <span className="font-bold text-slate-900 dark:text-white">VEDIS v2.0</span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-1">
            <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-mono">
              {isHindi ? 'भारतीय दवा डेटाबेस' : isMarathi ? 'भारतीय औषध डेटाबेस' : 'Indian Medicine Catalog'}
            </span>
            <span className="font-bold text-slate-900 dark:text-white">2,46,068 Brands &amp; Salts</span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-1">
            <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-mono">
              {isHindi ? 'डेटा गोपनीयता' : isMarathi ? 'डेटा गोपनीयता' : 'Data Privacy'}
            </span>
            <span className="font-bold text-emerald-700 dark:text-emerald-400">Stored Locally on Device</span>
          </div>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          {isHindi
            ? 'VEDIS एक भारतीय दवा सुरक्षा प्लेटफॉर्म है — जहाँ आप ब्रांड्स के असली साल्ट, जन औषधि जेनेरिक विकल्प, सस्ते समान-साल्ट ब्रांड (₹), दवाओं का आपसी प्रभाव, खाने के साथ समय और दैनिक टाइमटेबल एक ही जगह देख सकते हैं।'
            : isMarathi
            ? 'VEDIS हे भारतीय औषध सुरक्षितता प्लॅटफॉर्म आहे — येथे तुम्ही ब्रँड्सचे मूळ घटक, जन औषधी जेनेरिक पर्याय, स्वस्त समान-घटक ब्रँड (₹), औषध परस्परसंवाद, अन्न सुरक्षितता आणि दैनिक वेळापत्रक एकाच ठिकाणी पाहू शकता.'
            : 'VEDIS is an Indian medicine safety platform designed to help patients and families look up brand compositions, compare Jan Aushadhi and lower-cost same-salt alternatives, check duplicate salts and interactions, follow safe meal timing, and build a clear daily schedule.'}
        </p>

        {/* Medical Disclaimer Banner */}
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold block">
              {isHindi ? 'चिकित्सीय अस्वीकरण (Medical Disclaimer)' : isMarathi ? 'वैद्यकीय अस्वीकरण (Medical Disclaimer)' : 'Medical Disclaimer'}
            </span>
            <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
              {isHindi
                ? 'VEDIS केवल जानकारी और दवा सुरक्षा सहायता के लिए है। यह डॉक्टर या फार्मासिस्ट के परामर्श का विकल्प नहीं है।'
                : isMarathi
                ? 'VEDIS केवळ माहिती आणि औषध सुरक्षितता मदतीसाठी आहे. हा डॉक्टर किंवा फार्मासिस्टच्या सल्ल्याचा पर्याय नाही.'
                : 'VEDIS is an informational medicine safety assistant and does not replace advice from a licensed doctor or pharmacist.'}
            </p>
          </div>
        </div>
      </section>

      {/* Confirmation Modals */}
      <AnimatePresence>
        {activeModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
                <AlertTriangle className="w-5 h-5" />
                <h4 className="font-bold text-base text-slate-900 dark:text-white">
                  {activeModal === 'clear_ai_cache' && (isHindi ? 'लोकल कैशे खाली करें?' : 'Clear Local Server Cache?')}
                  {activeModal === 'clear_history' && (isHindi ? 'ऑडिट इतिहास हटाएं?' : 'Delete Audit History?')}
                  {activeModal === 'clear_regimen_patient' && (isHindi ? 'सक्रिय दवाइयाँ व मरीज हटाएं?' : 'Clear Current Patient & Regimen?')}
                  {activeModal === 'clear_browser_cache' && (isHindi ? 'ब्राउज़र स्टोरेज खाली करें?' : 'Purge Browser Cache?')}
                  {activeModal === 'factory_reset' && (isHindi ? 'फ़ैक्टरी रीसेट की पुष्टि करें' : 'Confirm Complete Factory Reset')}
                </h4>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {activeModal === 'clear_ai_cache' &&
                  (isHindi
                    ? 'यह सर्वर पर मौजूद सभी दवा डीकन्वोल्यूशन और इंटरैक्शन कैश रिकॉर्ड को तुरंत मिटा देगा।'
                    : 'This action will wipe the server-side LRU cache for resolved brand formulations and interaction evaluations.')}
                {activeModal === 'clear_history' &&
                  (isHindi
                    ? 'यह आपके सभी पिछले ऑडिट सत्रों और रिकॉर्ड्स को हमेशा के लिए हटा देगा। यह कार्रवाई अपरिवर्तनीय है।'
                    : 'This will permanently remove all past patient audit records and interaction history. This action cannot be undone.')}
                {activeModal === 'clear_regimen_patient' &&
                  (isHindi
                    ? 'यह वर्तमान में लोड की गई सभी सक्रिय दवाइयों और मरीज के विवरण को रीसेट कर देगा।'
                    : 'This will reset the currently active prescription list and patient parameters without deleting your audit history.')}
                {activeModal === 'clear_browser_cache' &&
                  (isHindi
                    ? 'यह Cache Storage और सेशन डेटा को खाली कर देगा।'
                    : 'This will purge all CacheStorage keys and sessionStorage entries in your browser.')}
                {activeModal === 'factory_reset' &&
                  (isHindi
                    ? 'चेतावनी: यह ऐप का सारा डेटा, सभी vedis_* स्टोरेज कुंजियां, ऑडिट इतिहास, सेटिंग्स और सर्वर कैशे मिटाकर ऐप को रीलोड कर देगा।'
                    : 'WARNING: This will wipe ALL localStorage keys starting with vedis_*, clear cache storage, clear session data, call the server cache clear endpoint, and reload the application to factory default settings.')}
              </p>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  onClick={() => setActiveModal(null)}
                  disabled={isProcessingAction}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer transition-colors"
                >
                  {isHindi ? 'रद्द करें' : 'Cancel'}
                </button>
                <button
                  onClick={handleModalConfirm}
                  disabled={isProcessingAction}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer transition-colors flex items-center gap-1.5 shadow-sm"
                >
                  {isProcessingAction && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isHindi ? 'हाँ, जारी रखें' : 'Yes, Confirm'}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
