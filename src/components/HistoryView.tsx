import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  History,
  ShieldCheck,
  ShieldAlert,
  Clock,
  Trash2,
  Lock,
  Eye,
  ArrowRight,
  Database,
  Calendar,
  AlertTriangle,
  Flame,
  CheckCircle2,
} from 'lucide-react';
import {
  AuditSessionRecord,
  SupportedLanguage,
  Medicine,
  PatientBaseline,
} from '../types/medicine';
import { UI_TRANSLATIONS } from '../utils/localization';

interface HistoryViewProps {
  historySessions: AuditSessionRecord[];
  onLoadSession: (session: AuditSessionRecord) => void;
  onPurgeHistory: () => void;
  isVolatileMode: boolean;
  onToggleVolatileMode: () => void;
  currentLanguage?: SupportedLanguage;
  selectedLanguage?: SupportedLanguage;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  historySessions,
  onLoadSession,
  onPurgeHistory,
  isVolatileMode,
  onToggleVolatileMode,
  currentLanguage,
  selectedLanguage,
}) => {
  const activeLang = currentLanguage || selectedLanguage || 'en';
  const t = UI_TRANSLATIONS[activeLang] || UI_TRANSLATIONS.en;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSessionForPreview, setSelectedSessionForPreview] =
    useState<AuditSessionRecord | null>(null);

  const getRelativeTime = (timestamp: number) => {
    const diffMs = Date.now() - timestamp;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffMin < 1) return 'Just now';
    if (diffMin === 1) return '1 minute ago';
    if (diffMin < 60) return `${diffMin} mins ago`;
    if (diffHour === 1) return '1 hour ago';
    if (diffHour < 24) return `${diffHour} hours ago`;
    if (diffDay === 1) return 'Yesterday';
    return `${diffDay} days ago`;
  };

  const filteredSessions = historySessions.filter((s) => {
    const q = searchQuery.toLowerCase();
    return (
      s.patientPseudonym.toLowerCase().includes(q) ||
      s.medicines.some((m) => m.brandName.toLowerCase().includes(q))
    );
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-6 pb-20"
    >
      {/* Header Banner & Privacy Controls */}
      <div className="bg-white/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <History className="w-5 h-5 text-teal-600 dark:text-teal-400" />
              <span>{t.auditHistory}</span>
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                {historySessions.length} Encounters Recorded
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              De-identified clinical session audit trail & retrospective safety surveillance
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Volatile Mode Toggle */}
            <button
              onClick={onToggleVolatileMode}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                isVolatileMode
                  ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-500/50 text-rose-700 dark:text-rose-300'
                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
              title="Volatile Mode clears audit history and active encounter"
            >
              <Lock className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
              <span>Volatile Mode: {isVolatileMode ? 'ACTIVE' : 'OFF'}</span>
            </button>

            {/* Purge All */}
            {historySessions.length > 0 && (
              <button
                onClick={onPurgeHistory}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/50 text-slate-600 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-300 text-xs font-semibold border border-slate-200 hover:border-rose-300 dark:border-slate-700 dark:hover:border-rose-500/40 transition-colors cursor-pointer"
                title="Wipe all historical session audit logs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Purge History</span>
              </button>
            )}
          </div>
        </div>

        {/* Privacy & TTL Status Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
          <div className="bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 rounded-xl p-3 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <p className="font-semibold text-slate-800 dark:text-slate-200">7-Day Local History</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Saved locally for 7 days, auto-clears after</p>
            </div>
          </div>

          <div className="bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 rounded-xl p-3 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <p className="font-semibold text-slate-800 dark:text-slate-200">100% Private on Device</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Stays on your device — never uploaded anywhere</p>
            </div>
          </div>

          <div className="bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 rounded-xl p-3 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Flame className="w-4 h-4" />
            </div>
            <div>
              <p className="font-semibold text-slate-800 dark:text-slate-200">One-Click Reload</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Re-open any past medicine list anytime</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Session Timeline Cards (7 cols) */}
        <div className="lg:col-span-7 space-y-3">
          {historySessions.length === 0 ? (
            <div className="bg-white/90 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3 shadow-sm">
              <History className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">No Audited Sessions Yet</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                Whenever you analyze a regimen in the Interaction Engine or scan a prescription, a snapshot is safely recorded here for retrospective audit.
              </p>
            </div>
          ) : (
            filteredSessions.map((session) => {
              const isSelected = selectedSessionForPreview?.id === session.id;
              return (
                <div
                  key={session.id}
                  onClick={() => setSelectedSessionForPreview(session)}
                  className={`bg-white/90 dark:bg-slate-900/90 border rounded-xl p-4 transition-all cursor-pointer ${
                    isSelected
                      ? 'border-teal-500 shadow-md shadow-teal-500/10 bg-teal-50/40 dark:bg-slate-900'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50/80 dark:hover:bg-slate-900'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {session.patientBaseline.patientName || session.patientPseudonym}
                        </span>
                        <span className="text-[10px] text-slate-500 font-mono">
                          • {getRelativeTime(session.timestamp)}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-medium">
                          {session.source === 'PRESCRIPTION_OCR'
                            ? 'Rx Import'
                            : session.source === 'PRESET_CASE'
                            ? 'Clinical Preset'
                            : 'Manual Entry'}
                        </span>
                      </div>

                      {/* Drugs list */}
                      <p className="text-xs text-slate-700 dark:text-slate-300 font-medium truncate max-w-md">
                        {session.medicines.map((m) => m.brandName).join(', ')}
                      </p>

                      {/* Patient metadata snippet */}
                      <p className="text-[11px] text-slate-500">
                        {session.patientBaseline.age}y {session.patientBaseline.gender} • eGFR:{' '}
                        {session.patientBaseline.eGfrLabReported !== null && session.patientBaseline.eGfrLabReported !== undefined && !isNaN(session.patientBaseline.eGfrLabReported) && session.patientBaseline.eGfrLabReported > 0
                          ? `${session.patientBaseline.eGfrLabReported} mL/min/1.73m²`
                          : 'Not recorded'}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      {/* Safety Score badge */}
                      <span
                        className={`text-xs font-bold font-mono px-2 py-0.5 rounded-full ${
                          session.safetyScore >= 85
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                            : session.safetyScore >= 60
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        {session.safetyScore}%
                      </span>

                      {session.criticalCount > 0 ? (
                        <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          <span>{session.criticalCount} High Priority</span>
                        </span>
                      ) : session.safetyScore >= 85 ? (
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Safe</span>
                        </span>
                      ) : (
                        <span className="text-[10px] text-amber-600 dark:text-amber-400 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          <span>Review Notes</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500">
                      {session.medicines.length} Medicines • {session.alerts.length} Warnings
                    </span>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onLoadSession(session);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 hover:text-teal-700 dark:text-teal-400 dark:hover:text-teal-300 cursor-pointer"
                    >
                      <span>Load into Safety Lab</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right: Inspection Drawer (5 cols) */}
        <div className="lg:col-span-5">
          {selectedSessionForPreview ? (
            <div className="bg-white/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-4 sticky top-24 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Eye className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                    Audit Session Snapshot
                  </h3>
                </div>
                <span className="font-semibold text-xs text-slate-700 dark:text-slate-300">
                  {selectedSessionForPreview.patientBaseline.patientName || selectedSessionForPreview.patientPseudonym}
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800/60">
                  <span className="text-slate-500 dark:text-slate-400">Recorded:</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200">
                    {new Date(selectedSessionForPreview.timestamp).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800/60">
                  <span className="text-slate-500 dark:text-slate-400">Patient Profile:</span>
                  <span className="text-slate-800 dark:text-slate-200">
                    {selectedSessionForPreview.patientBaseline.age}y •{' '}
                    {selectedSessionForPreview.patientBaseline.gender} • eGFR:{' '}
                    {selectedSessionForPreview.patientBaseline.eGfrLabReported !== null && selectedSessionForPreview.patientBaseline.eGfrLabReported !== undefined && !isNaN(selectedSessionForPreview.patientBaseline.eGfrLabReported) && selectedSessionForPreview.patientBaseline.eGfrLabReported > 0
                      ? `${selectedSessionForPreview.patientBaseline.eGfrLabReported} mL/min/1.73m²`
                      : 'Not recorded'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800/60">
                  <span className="text-slate-500 dark:text-slate-400">Allergies:</span>
                  <span className="text-rose-600 dark:text-rose-300 font-medium">
                    {selectedSessionForPreview.patientBaseline.allergies.length > 0
                      ? selectedSessionForPreview.patientBaseline.allergies.join(', ')
                      : 'None'}
                  </span>
                </div>
              </div>

              {/* Medication details */}
              <div className="space-y-2">
                <span className="text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400 block">
                  Prescribed Regimen ({selectedSessionForPreview.medicines.length})
                </span>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {selectedSessionForPreview.medicines.map((m, idx) => (
                    <div
                      key={`preview-med-${m.id}-${idx}`}
                      className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 rounded-lg p-2 text-xs"
                    >
                      <div className="flex justify-between items-center font-semibold text-slate-900 dark:text-white">
                        <span>{m.brandName}</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">{m.frequency}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                        {m.composition.map((c) => `${c.saltName} ${c.strengthMg}mg`).join(' + ')}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Alerts summary */}
              <div className="space-y-2">
                <span className="text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400 block">
                  Identified Alerts ({selectedSessionForPreview.alerts.length})
                </span>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {selectedSessionForPreview.alerts.map((a, idx) => (
                    <div
                      key={`preview-alert-${a.id || 'alt'}-${idx}`}
                      className={`rounded-lg p-2 text-xs border ${
                        a.severity === 'CRITICAL'
                          ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-500/40 text-amber-800 dark:text-amber-200'
                          : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-500/40 text-amber-800 dark:text-amber-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span className="font-bold truncate">{a.titleEn}</span>
                        <span
                          className={`text-[9px] font-semibold px-1.5 py-0.2 rounded shrink-0 border ${
                            a.alertSource === 'AI_GENERATED'
                              ? 'border-dashed border-amber-400/80 bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                              : 'border-solid border-teal-500/50 bg-teal-100 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
                          }`}
                        >
                          {a.alertSource === 'AI_GENERATED' ? 'Catalog' : 'Rule'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                        {a.explanationEn}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <button
                onClick={() => onLoadSession(selectedSessionForPreview)}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold shadow-md shadow-teal-950/30 transition-all cursor-pointer"
              >
                <span>Restore & Re-Evaluate In Lab</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 rounded-2xl p-6 text-center text-xs text-slate-500">
              Select an encounter from the timeline to inspect full prescription composition and clinical findings.
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};
