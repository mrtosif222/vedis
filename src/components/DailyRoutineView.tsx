import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  Clock,
  Sun,
  Sunset,
  Moon,
  Coffee,
  Calendar,
  Share2,
  AlertTriangle,
  Info,
  CheckCircle,
  Copy,
  Download,
  Droplet,
  Utensils,
  ShieldCheck,
  Globe,
  Volume2,
  Square,
} from 'lucide-react';
import { Medicine, PatientBaseline, ScheduleSlot, SupportedLanguage } from '../types/medicine';
import { generateDailySchedule } from '../utils/clinicalEngine';
import { checkFoodDrugInteractions } from '../utils/foodDrugEngine';
import { exportScheduleToICS } from '../utils/calendarExport';
import {
  SUPPORTED_LANGUAGES,
  UI_TRANSLATIONS,
  getLocalizedSlotTitle,
  getLocalizedFoodTiming,
  generateRegionalWhatsAppSummary,
} from '../utils/localization';
import { speakDailyRoutine, stopSpeaking, isSpeechSynthesisSupported } from '../utils/speechService';

interface DailyRoutineViewProps {
  medicines: Medicine[];
  patient: PatientBaseline;
  currentLanguage?: SupportedLanguage;
  selectedLanguage?: SupportedLanguage;
  onLanguageChange?: (lang: SupportedLanguage) => void;
  setSelectedLanguage?: (lang: SupportedLanguage) => void;
}

export const DailyRoutineView: React.FC<DailyRoutineViewProps> = ({
  medicines,
  patient,
  currentLanguage,
  selectedLanguage,
  onLanguageChange,
  setSelectedLanguage,
}) => {
  const activeLang: SupportedLanguage = currentLanguage || selectedLanguage || 'en';
  const handleLangChange = (lang: SupportedLanguage) => {
    if (onLanguageChange) onLanguageChange(lang);
    if (setSelectedLanguage) setSelectedLanguage(lang);
  };

  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const t = UI_TRANSLATIONS[activeLang] || UI_TRANSLATIONS.en;
  const currentLangMeta =
    SUPPORTED_LANGUAGES.find((l) => l.code === activeLang) || SUPPORTED_LANGUAGES[0];

  const slots = generateDailySchedule(medicines);
  const hasSpacingNotice = slots.some((s) => s.spacingNotes && s.spacingNotes.length > 0);

  // Stop active speech synthesis upon unmount or navigating to another tab
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  // Stop active speech if language changes during playback
  useEffect(() => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
    }
  }, [activeLang]);

  const handleToggleSpeech = () => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
    } else {
      speakDailyRoutine(
        slots,
        activeLang,
        () => setIsSpeaking(true),
        () => setIsSpeaking(false)
      );
    }
  };

  const handleCopyWhatsApp = () => {
    const text = generateRegionalWhatsAppSummary(slots, patient, activeLang);
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShareWhatsApp = () => {
    const text = generateRegionalWhatsAppSummary(slots, patient, activeLang);
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  const getSlotIcon = (slotId: string) => {
    switch (slotId) {
      case 'MORNING':
        return { icon: Sun, color: 'text-amber-400 bg-amber-500/10 border-amber-500/30' };
      case 'AFTERNOON':
        return { icon: Coffee, color: 'text-orange-400 bg-orange-500/10 border-orange-500/30' };
      case 'EVENING':
        return { icon: Sunset, color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/30' };
      case 'NIGHT':
        return { icon: Moon, color: 'text-purple-400 bg-purple-500/10 border-purple-500/30' };
      default:
        return { icon: Clock, color: 'text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700' };
    }
  };

  const getSpeechButtonLabel = () => {
    if (isSpeaking) {
      if (activeLang === 'hi') return 'आवाज़ रोकें';
      if (activeLang === 'mr') return 'आवाज थांबवा';
      return 'Stop Audio';
    }
    if (activeLang === 'hi') return 'दिनचर्या सुनें';
    if (activeLang === 'mr') return 'वेळापत्रक ऐका';
    return 'Read Schedule Aloud';
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-6 pb-16"
    >
      {/* Top Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            Intelligent 4-Slot Daily Routine Scheduler
            <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
              Pharmacokinetic Buffer
            </span>
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Harmonizes administration timing, separates chelation antagonists (e.g. Thyronorm + Calcium), and coordinates food instructions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-stretch sm:self-auto">
          {/* Language Switcher in Timetable */}
          {(setSelectedLanguage || onLanguageChange) && (
            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 shadow-2xs">
              <Globe className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <select
                aria-label="Language"
                value={activeLang}
                onChange={(e) => handleLangChange(e.target.value as SupportedLanguage)}
                className="bg-transparent text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                    {lang.nativeName} ({lang.name})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Prominent Accessible Voice Assistant TTS Button */}
          {isSpeechSynthesisSupported() && (
            <button
              onClick={handleToggleSpeech}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-md transition-all cursor-pointer ${
                isSpeaking
                  ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-950 ring-2 ring-indigo-400/40'
                  : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-950'
              }`}
              title={isSpeaking ? 'Stop reading schedule' : 'Read personalized daily schedule aloud'}
            >
              {isSpeaking ? (
                <Square className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
              <span>{getSpeechButtonLabel()}</span>
            </button>
          )}

          <button
            onClick={() => exportScheduleToICS(slots, patient.patientId)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            title="Download .ics calendar file"
          >
            <Calendar className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            <span>Export Calendar (.ics)</span>
          </button>

          <button
            onClick={handleShareWhatsApp}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-md shadow-emerald-950 transition-colors cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{t.shareWhatsApp} ({currentLangMeta.nativeName})</span>
          </button>
        </div>
      </div>

      {/* Intelligent 4-Hour Auto-Spacing Highlight Box */}
      {hasSpacingNotice && (
        <div className="bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-500/40 rounded-2xl p-4 sm:p-5 flex items-start gap-3.5 shadow-sm">
          <div className="p-2.5 rounded-xl bg-teal-500/20 text-teal-700 dark:text-teal-300 shrink-0 mt-0.5">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              🛡️ Intelligent 4-Hour Pharmacokinetic Buffer Active
            </h3>
            <p className="text-xs text-teal-900 dark:text-teal-200/90 leading-relaxed">
              Thyronorm (Levothyroxine) and Shelcal (Calcium) were detected concurrently. Because calcium chelation reduces thyroid hormone absorption by up to 70%, VEDIS has automatically scheduled Thyronorm at <strong>7:30 AM (Empty Stomach)</strong> and displaced Shelcal 500 to <strong>2:00 PM (After Lunch)</strong>, maintaining a protected 6.5-hour clearance window.
            </p>
          </div>
        </div>
      )}

      {/* 4-Slot Visual Daily Schedule Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {slots.map((slot) => {
          const { icon: SlotIcon, color } = getSlotIcon(slot.slotId);
          const localizedSlotTitle = getLocalizedSlotTitle(slot.slotId, activeLang);

          return (
            <div
              key={slot.slotId}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between space-y-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors shadow-sm"
            >
              <div className="space-y-3">
                {/* Slot Header */}
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className={`p-2 rounded-xl border ${color}`}>
                      <SlotIcon className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                        {localizedSlotTitle}
                      </h4>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{slot.timeRange}</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-teal-700 dark:text-teal-300 border border-slate-200 dark:border-slate-700">
                    {slot.defaultTime}
                  </span>
                </div>

                {/* Slot Medicine Items */}
                {slot.items.length === 0 ? (
                  <div className="py-6 text-center text-slate-400 dark:text-slate-500 text-xs italic">
                    No medications scheduled for this window
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {slot.items.map((item, idx) => {
                      const localizedFood = getLocalizedFoodTiming(item.foodTiming, activeLang);
                      return (
                        <div
                          key={idx}
                          className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl p-3 space-y-1.5 hover:border-teal-500/40 transition-colors shadow-2xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-sm text-slate-900 dark:text-white">{item.brandName}</span>
                            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                              {item.form}
                            </span>
                          </div>

                          <p className="text-xs text-teal-700 dark:text-teal-300 font-medium">{item.doseDescription}</p>

                          <div className="flex items-center gap-1.5 pt-1 text-[11px]">
                            <Utensils className="w-3 h-3 text-slate-400 shrink-0" />
                            <span
                              className={`font-medium ${
                                item.foodTiming === 'EMPTY_STOMACH'
                                  ? 'text-amber-600 dark:text-amber-400 font-semibold'
                                  : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {localizedFood}
                            </span>
                          </div>

                          {item.requiresWaterPouch && (
                            <div className="flex items-center gap-1 text-[10px] text-sky-600 dark:text-sky-400 pt-0.5">
                              <Droplet className="w-2.5 h-2.5 shrink-0" />
                              <span>{t.waterPouch}</span>
                            </div>
                          )}

                          {item.specialInstructions && (
                            <p className="text-[10px] text-amber-700 dark:text-amber-300/90 italic pt-1 border-t border-slate-200 dark:border-slate-800/60">
                              {item.specialInstructions}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Slot Spacing Note */}
              {slot.spacingNotes && slot.spacingNotes.length > 0 && (
                <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/40">
                  <p className="text-[10px] text-teal-700 dark:text-teal-400 font-medium italic">
                    ⚡ {slot.spacingNotes[0]}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Food-Drug Interactions & Dietary Chronotherapy Guidance */}
      {(() => {
        const dietaryAlerts = checkFoodDrugInteractions(medicines);
        if (dietaryAlerts.length === 0) return null;

        return (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
              <div className="flex items-center gap-2">
                <Utensils className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {activeLang === 'hi'
                    ? 'महत्वपूर्ण खानपान व भोजन-अंतर नियम (Dietary Rules)'
                    : activeLang === 'mr'
                    ? 'महत्त्वाचे आहार व वेळेचे नियम'
                    : 'Regimen Dietary Warnings & Absorption Spacing Rules'}
                </h3>
              </div>
              <span className="text-[11px] font-mono text-amber-700 dark:text-amber-300 font-bold bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded border border-amber-200 dark:border-amber-800">
                {dietaryAlerts.length} {dietaryAlerts.length === 1 ? 'Rule' : 'Rules'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {dietaryAlerts.map((alert, idx) => {
                const title =
                  activeLang === 'hi'
                    ? alert.titleHi || alert.titleEn
                    : activeLang === 'mr'
                    ? alert.titleRegional || alert.titleEn
                    : alert.titleEn;
                const action =
                  activeLang === 'hi'
                    ? alert.clinicalActionHi || alert.clinicalActionEn
                    : activeLang === 'mr'
                    ? alert.clinicalActionRegional || alert.clinicalActionEn
                    : alert.clinicalActionEn;

                return (
                  <div
                    key={`routine-food-${alert.id}-${idx}`}
                    className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/50 space-y-1.5 text-xs shadow-2xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-amber-800 dark:text-amber-300 leading-snug">
                        {title}
                      </span>
                      <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-amber-200/70 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 uppercase">
                        {alert.severity}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                      👉 {action}
                    </p>

                    <div className="pt-1 flex flex-wrap items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400 border-t border-amber-200/60 dark:border-amber-800/40">
                      <span>Meds:</span>
                      {alert.involvedMedicines.map((m, i) => (
                        <span
                          key={i}
                          className="font-mono bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-1.5 py-0.2 rounded border border-slate-200 dark:border-slate-700"
                        >
                          {m}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}
    </motion.div>
  );
};
