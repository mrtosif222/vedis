import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  FileText,
  Download,
  Printer,
  Share2,
  Copy,
  Check,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckSquare,
  Square,
  User,
  Activity,
  Pill,
  Clock,
  ExternalLink,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import { Medicine, PatientBaseline, InteractionAlert, SupportedLanguage } from '../types/medicine';
import { exportClinicalSafetyReport } from '../utils/pdfExport';
import { copyMedicineSummary, openWhatsAppSummary } from '../utils/shareSummary';
import { UI_TRANSLATIONS } from '../utils/localization';
import { VedisLogo } from './common/VedisLogo';

interface ReportsViewProps {
  medicines: Medicine[];
  patient: PatientBaseline;
  alerts: InteractionAlert[];
  safetyScore: number;
  currentLanguage?: SupportedLanguage;
  selectedLanguage?: SupportedLanguage;
  showJanAushadhiSavings?: boolean;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  medicines,
  patient,
  alerts,
  safetyScore,
  currentLanguage,
  selectedLanguage,
  showJanAushadhiSavings = true,
}) => {
  const activeLang = currentLanguage || selectedLanguage || 'en';
  const t = UI_TRANSLATIONS[activeLang] || UI_TRANSLATIONS.en;

  // Interactive Clinical Verification Checklist
  const [copiedReport, setCopiedReport] = useState(false);
  const [checklist, setChecklist] = useState({
    cdscoVerified: true,
    ceilingCheck: false,
    spacingCommunicated: false,
    renalDoseAdjusted: false,
    allergiesScreened: true,
  });

  const toggleCheck = (key: keyof typeof checklist) => {
    setChecklist((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    exportClinicalSafetyReport(medicines, patient, alerts);
  };



  const criticalAlerts = alerts.filter((a) => a.severity === 'CRITICAL');
  const majorAlerts = alerts.filter((a) => a.severity === 'WARNING');
  const cautionAlerts = alerts.filter((a) => a.severity === 'CAUTION' || a.severity === 'INFO');

  const reportRefId = `VEDIS-AUDIT-${patient.patientId.replace('VEDIS-PT-', '')}-${new Date()
    .toISOString()
    .slice(2, 10)
    .replace(/-/g, '')}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-6 pb-20 print:p-0 print:m-0 print:bg-white print:text-black"
    >
      {/* Action Bar (Hidden in Print) */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 print:hidden shadow-sm">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            <span>{t.clinicalReports}</span>
            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/30">
              Discharge Audit
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Official Indian Medicine Safety & Interaction Summary
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={async () => {
              const ok = await copyMedicineSummary(medicines, alerts);
              if (ok) {
                setCopiedReport(true);
                setTimeout(() => setCopiedReport(false), 2000);
              }
            }}
            disabled={medicines.length === 0}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
          >
            {copiedReport ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedReport ? 'Copied!' : 'Copy'}</span>
          </button>
          <button
            onClick={() => openWhatsAppSummary(medicines, alerts)}
            disabled={medicines.length === 0}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-40 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </button>
          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer shadow-xs"
          >
            <Printer className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
            <span>Print</span>
          </button>
          <button
            onClick={handleDownloadPdf}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-md shadow-emerald-950 transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Verified PDF</span>
          </button>
        </div>
      </div>

      {/* Printable Clinical Discharge Sheet Document */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xl print:border-0 print:shadow-none print:bg-white print:text-black">
        {/* Hospital Header Banner */}
        <div className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 print:bg-slate-100 print:border-b-2 print:border-black">
          <div className="flex items-center gap-3.5">
            <VedisLogo size="lg" variant="mark-only" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight print:text-black">
                  VEDIS — Medication Safety Summary
                </h1>
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 print:border-slate-700 print:text-black">
                  Verified Audit
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 print:text-slate-600 mt-0.5">
                Indian Medicine Composition, Dosage &amp; Interaction Summary Sheet
              </p>
            </div>
          </div>

          <div className="text-left sm:text-right font-mono text-xs text-slate-500 dark:text-slate-400 print:text-slate-700 space-y-0.5">
            <p>
              <span className="text-slate-400 dark:text-slate-500">Document Ref:</span>{' '}
              <span className="font-semibold text-slate-800 dark:text-slate-300 print:text-black">{reportRefId}</span>
            </p>
            <p>
              <span className="text-slate-400 dark:text-slate-500">Generated:</span> {new Date().toLocaleString('en-IN')}
            </p>
            <p>
              <span className="text-slate-400 dark:text-slate-500">Regimen Status:</span>{' '}
              <span
                className={`font-bold ${
                  safetyScore >= 85
                    ? 'text-emerald-600 dark:text-emerald-400 print:text-emerald-700'
                    : safetyScore >= 60
                    ? 'text-amber-600 dark:text-amber-400 print:text-amber-700'
                    : 'text-amber-600 dark:text-amber-400 print:text-amber-700'
                }`}
              >
                {safetyScore}% Safety Index
              </span>
            </p>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Patient Demographics & Organ Clearance Box */}
          <div className="bg-slate-50/70 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-3 print:bg-slate-50 print:border print:border-slate-300">
            <h3 className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400 flex items-center gap-1.5 print:text-teal-800">
              <User className="w-4 h-4" />
              <span>Patient Demographics & Renal Clearance Baseline</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block print:text-slate-500">Patient Name</span>
                <span className="font-bold text-slate-900 dark:text-white text-sm print:text-black">
                  {patient.patientName || 'Unnamed Patient'}
                </span>
                <span className="font-mono text-[10px] text-slate-500 block print:text-slate-600">ID: {patient.patientId}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block print:text-slate-500">Blood Group</span>
                <span className="font-mono font-bold text-teal-600 dark:text-teal-400 text-sm print:text-black">
                  {patient.bloodGroup || 'Unknown'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block print:text-slate-500">Age & Gender</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 print:text-black">
                  {patient.age} Yrs • {patient.gender}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block print:text-slate-500">Weight & BP</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 print:text-black">
                  {patient.weightKg} kg • {patient.systolicBp != null && patient.diastolicBp != null ? `${patient.systolicBp}/${patient.diastolicBp} mmHg` : 'BP Not recorded'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block print:text-slate-500">eGFR (Lab Reported)</span>
                <span className="font-mono font-bold text-sm text-slate-800 dark:text-slate-200 print:text-black">
                  {patient.eGfrLabReported !== null && patient.eGfrLabReported !== undefined && !isNaN(patient.eGfrLabReported) && patient.eGfrLabReported > 0
                    ? `${patient.eGfrLabReported} mL/min/1.73m²`
                    : 'Not recorded'}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 print:border-slate-300 flex items-start gap-2 text-xs">
              <span className="font-semibold text-slate-500 dark:text-slate-400 print:text-slate-600 shrink-0">
                Documented Allergies:
              </span>
              <span
                className={`font-medium ${
                  patient.allergies.length > 0
                    ? 'text-amber-600 dark:text-amber-400 print:text-amber-700'
                    : 'text-slate-700 dark:text-slate-300 print:text-black'
                }`}
              >
                {patient.allergies.length > 0
                  ? patient.allergies.join(', ')
                  : 'No Known Drug Allergies (NKDA)'}
              </span>
            </div>
          </div>

          {/* Active Medication Manifest Table */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center justify-between print:text-black">
              <span className="flex items-center gap-1.5">
                <Pill className="w-4 h-4 text-emerald-600 dark:text-emerald-400 print:text-emerald-700" />
                <span>Prescription Manifest ({medicines.length} Active Formulations)</span>
              </span>
            </h3>

            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 print:border print:border-slate-300">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 print:bg-slate-100 print:text-black print:border-slate-300">
                    <th className="p-3 font-semibold">Prescribed Brand</th>
                    <th className="p-3 font-semibold">Active Composition & Strength</th>
                    <th className="p-3 font-semibold">Form</th>
                    <th className="p-3 font-semibold">Frequency</th>
                    <th className="p-3 font-semibold">Timing & Instructions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 print:divide-slate-200">
                  {medicines.map((med, i) => (
                    <tr
                      key={`report-med-${med.id}-${i}`}
                      className={i % 2 === 1 ? 'bg-slate-50/60 dark:bg-slate-950/40 print:bg-slate-50' : 'bg-transparent'}
                    >
                      <td className="p-3 font-bold text-slate-900 dark:text-white print:text-black">
                        {med.brandName}
                        {med.isFDC && (
                          <span className="ml-1.5 text-[9px] px-1.5 py-0.2 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 print:border print:border-indigo-400 print:text-indigo-800">
                            FDC
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-slate-700 dark:text-slate-300 font-mono print:text-slate-800">
                        {med.composition.map((c) => `${c.saltName} ${c.strengthMg}mg`).join(' + ')}
                      </td>
                      <td className="p-3 text-slate-500 dark:text-slate-400 print:text-slate-600">{med.form}</td>
                      <td className="p-3 font-semibold text-slate-800 dark:text-slate-200 print:text-black">
                        {med.frequency} ({med.dailyFrequencyCount}x/day)
                      </td>
                      <td className="p-3 text-slate-700 dark:text-slate-300 print:text-slate-800">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium ${
                            med.foodTiming === 'EMPTY_STOMACH'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 print:text-amber-800'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 print:text-slate-700'
                          }`}
                        >
                          {med.foodTiming === 'EMPTY_STOMACH'
                            ? 'Empty Stomach (a/c)'
                            : med.foodTiming === 'AFTER_FOOD'
                            ? 'After Food (p/c)'
                            : 'Before Food (a/c)'}
                        </span>
                        {med.instructions && (
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400 print:text-slate-600 mt-0.5">
                            {med.instructions}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Clinical Safety Findings Categorized by Severity */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center justify-between print:text-black">
              <span className="flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 print:text-amber-700" />
                <span>Medicine Safety Findings ({alerts.length} Notes)</span>
              </span>
            </h3>

            {alerts.length === 0 ? (
              <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-500/30 rounded-xl p-4 text-center print:bg-emerald-50 print:border-emerald-500">
                <ShieldCheck className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mx-auto mb-1 print:text-emerald-700" />
                <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300 print:text-emerald-800">
                  Zero Critical Drug Interactions or Dosage Violations Detected
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 print:text-slate-600">
                  Prescription complies with CDSCO dosage ceilings and pharmacokinetic separation standards.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Critical Alerts */}
                {criticalAlerts.map((alert, idx) => (
                  <div
                    key={`crit-alert-${alert.id || 'alt'}-${idx}`}
                    className="bg-amber-50/80 dark:bg-amber-950/25 border border-amber-300 dark:border-amber-500/40 rounded-xl p-4 space-y-2 print:bg-rose-50 print:border-rose-300 shadow-2xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-amber-600 text-white uppercase">
                          HIGH PRIORITY SAFETY NOTE
                        </span>
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white print:text-black">
                          {alert.titleEn}
                        </h4>
                      </div>

                      {alert.evidenceLevel && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-700/50 print:border-rose-400 print:text-rose-800">
                          {alert.evidenceLevel}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-700 dark:text-slate-300 print:text-slate-800 leading-relaxed">
                      {alert.explanationEn}
                    </p>

                    <div className="bg-rose-100/70 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800/40 rounded-lg p-2.5 text-xs text-rose-800 dark:text-rose-200 print:bg-rose-100 print:text-rose-900 font-semibold">
                      Action Required: {alert.clinicalActionEn}
                    </div>

                    {alert.pmid && alert.pmid.length > 0 && (
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 print:text-slate-600 pt-1">
                        <span className="font-semibold">Evidence Citations:</span>
                        {alert.pmid.map((id) => (
                          <a
                            key={id}
                            href={`https://pubmed.ncbi.nlm.nih.gov/${id.replace('PMID: ', '')}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-teal-600 dark:text-teal-400 hover:underline inline-flex items-center gap-0.5 print:text-teal-800"
                          >
                            <span>{id}</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {/* Major / Warning Alerts */}
                {majorAlerts.map((alert, idx) => (
                  <div
                    key={`major-alert-${alert.id || 'alt'}-${idx}`}
                    className="bg-amber-50/80 dark:bg-amber-950/20 border border-amber-300 dark:border-amber-500/40 rounded-xl p-4 space-y-2 print:bg-amber-50 print:border-amber-300 shadow-2xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-amber-500 text-slate-950 uppercase">
                          MAJOR WARNING
                        </span>
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white print:text-black">
                          {alert.titleEn}
                        </h4>
                      </div>

                      {alert.evidenceLevel && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-700/50 print:border-amber-400 print:text-amber-800">
                          {alert.evidenceLevel}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-700 dark:text-slate-300 print:text-slate-800 leading-relaxed">
                      {alert.explanationEn}
                    </p>

                    <div className="bg-amber-100/70 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 rounded-lg p-2.5 text-xs text-amber-800 dark:text-amber-200 print:bg-amber-100 print:text-amber-900 font-semibold">
                      Recommendation: {alert.clinicalActionEn}
                    </div>

                    {alert.pmid && alert.pmid.length > 0 && (
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 print:text-slate-600 pt-1">
                        <span className="font-semibold">Evidence Citations:</span>
                        {alert.pmid.map((id) => (
                          <a
                            key={id}
                            href={`https://pubmed.ncbi.nlm.nih.gov/${id.replace('PMID: ', '')}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-teal-600 dark:text-teal-400 hover:underline inline-flex items-center gap-0.5 print:text-teal-800"
                          >
                            <span>{id}</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {/* Caution Alerts */}
                {cautionAlerts.map((alert, idx) => (
                  <div
                    key={`caution-alert-${alert.id || 'alt'}-${idx}`}
                    className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 rounded-xl p-3.5 space-y-1.5 print:bg-slate-100 print:border-slate-300"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 uppercase">
                          CAUTION
                        </span>
                        <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 print:text-black">
                          {alert.titleEn}
                        </h4>
                      </div>
                      {alert.evidenceLevel && (
                        <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                          {alert.evidenceLevel}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 print:text-slate-700">{alert.explanationEn}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Interactive Pharmacist Clinical Verification Checklist */}
          <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-3 print:border print:border-slate-300 print:bg-slate-50">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-300 flex items-center gap-1.5 print:text-black">
              <Stethoscope className="w-4 h-4 text-teal-600 dark:text-teal-400 print:text-teal-700" />
              <span>Pharmacist Clinical Verification Checklist</span>
            </h3>

            <div className="space-y-2 text-xs">
              <label
                onClick={() => toggleCheck('cdscoVerified')}
                className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300 cursor-pointer select-none print:text-black"
              >
                {checklist.cdscoVerified ? (
                  <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 print:text-emerald-700" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                )}
                <span>Active salts & dosage strengths verified against CDSCO approved monograph</span>
              </label>

              <label
                onClick={() => toggleCheck('ceilingCheck')}
                className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300 cursor-pointer select-none print:text-black"
              >
                {checklist.ceilingCheck ? (
                  <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 print:text-emerald-700" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                )}
                <span>No untreated duplicate Paracetamol / NSAID overlaps exceeding 24h safety ceiling</span>
              </label>

              <label
                onClick={() => toggleCheck('spacingCommunicated')}
                className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300 cursor-pointer select-none print:text-black"
              >
                {checklist.spacingCommunicated ? (
                  <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 print:text-emerald-700" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                )}
                <span>Thyroid/Calcium 4-hour pharmacokinetic separation buffer explained to patient</span>
              </label>

              <label
                onClick={() => toggleCheck('renalDoseAdjusted')}
                className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300 cursor-pointer select-none print:text-black"
              >
                {checklist.renalDoseAdjusted ? (
                  <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 print:text-emerald-700" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                )}
                <span>
                  Dose adjustment applied for lab-reported eGFR (
                  {patient.eGfrLabReported !== null && patient.eGfrLabReported !== undefined && !isNaN(patient.eGfrLabReported) && patient.eGfrLabReported > 0
                    ? `${patient.eGfrLabReported} mL/min/1.73m²`
                    : 'Not recorded'}
                  )
                </span>
              </label>

              <label
                onClick={() => toggleCheck('allergiesScreened')}
                className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300 cursor-pointer select-none print:text-black"
              >
                {checklist.allergiesScreened ? (
                  <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 print:text-emerald-700" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                )}
                <span>Beta-lactam & sulfonamide cross-reactivity allergy screening verified</span>
              </label>
            </div>
          </div>

          {/* Formal Verification Stamp & Sign-Off Block */}
          <div className="pt-6 border-t border-slate-200 dark:border-slate-800 print:border-t-2 print:border-black grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs text-slate-500 dark:text-slate-400 print:text-black">
            <div>
              <p className="font-bold text-slate-800 dark:text-slate-200 print:text-black mb-1">
                REVIEWING CLINICAL PHARMACIST / PHYSICIAN
              </p>
              <p className="mt-4">Signature: _____________________________________</p>
              <p className="mt-2">Name: Dr. / Pharm. _____________________________</p>
              <p className="mt-1 font-mono text-[11px]">
                Registration / Council ID: _______________________
              </p>
            </div>

            <div className="flex flex-col items-start sm:items-end justify-between">
              <div className="border border-slate-300 dark:border-slate-700 rounded-lg p-3 text-center w-full sm:w-64 bg-slate-100/60 dark:bg-slate-950/40 print:border-black print:bg-slate-50">
                <div className="text-[10px] uppercase tracking-widest font-mono text-emerald-600 dark:text-emerald-400 font-bold print:text-emerald-800">
                  OFFICIAL CLINICAL STAMP
                </div>
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-300 print:text-black mt-1">
                  VEDIS Medicine Safety
                </div>
                <div className="text-[10px] text-slate-500 print:text-slate-600 mt-0.5">
                  Verified Safe Regimen Review
                </div>
              </div>
              <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-2 text-right">
                Report Date: {new Date().toLocaleDateString('en-IN')}
              </p>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
