import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  FileText,
  CheckCircle2,
  Trash2,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
  Stethoscope,
  ClipboardPaste,
  Sparkles,
} from 'lucide-react';
import {
  ParsedPrescriptionItem,
  Medicine,
  FrequencyType,
  FoodTiming,
  SupportedLanguage,
} from '../types/medicine';
import { FREQUENCY_MAP } from '../data/indianMedicines';
import { getLocalizedDosageInstruction } from '../utils/localization';
import { getApiHeaders } from '../utils/apiClient';

interface PrescriptionOCRViewProps {
  onImportMedicines: (medicines: Medicine[]) => void;
  setActiveTab: (tab: 'dashboard' | 'safety-lab' | 'ocr' | 'timetable' | 'database') => void;
  selectedLanguage?: SupportedLanguage;
}

const SAMPLE_INDIAN_RX = `Augmentin 625 Duo Tablet
Dolo 650
Pan 40
Telma 40
Ecosprin 75`;

export const PrescriptionOCRView: React.FC<PrescriptionOCRViewProps> = ({
  onImportMedicines,
  setActiveTab,
  selectedLanguage = 'en',
}) => {
  const [rxText, setRxText] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [parsedItems, setParsedItems] = useState<ParsedPrescriptionItem[]>([]);
  const [parseNotes, setParseNotes] = useState<string | null>(null);

  const isHindi = selectedLanguage === 'hi';

  const handleParseLocalText = async (inputOverride?: string) => {
    const textToParse = (inputOverride ?? rxText).trim();
    if (!textToParse) {
      setErrorMsg(
        isHindi
          ? 'कृपया दवाओं के नाम (प्रति लाइन एक) पेस्ट या टाइप करें।'
          : 'Please paste or type medicine names (one per line or comma-separated).'
      );
      return;
    }

    setIsParsing(true);
    setErrorMsg(null);
    setParseNotes(null);

    try {
      const response = await fetch('/api/prescriptions/parse', {
        method: 'POST',
        headers: getApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ prescriptionText: textToParse }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || data?.error || 'Failed to parse prescription text locally');
      }

      const items: ParsedPrescriptionItem[] = data?.data?.extractedMedicines || [];
      setParsedItems(items);
      setParseNotes(data?.data?.rawTextNotes || null);

      if (items.length === 0) {
        setErrorMsg(
          isHindi
            ? 'स्थानीय कैटलॉग में कोई मिलती-जुलती भारतीय दवा नहीं मिली। कृपया ब्रांड या साल्ट का नाम जांचें।'
            : 'No matching Indian medicines were found in the local 2,46,068 catalog. Check brand spelling or enter one brand per line.'
        );
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error parsing prescription text locally');
    } finally {
      setIsParsing(false);
    }
  };

  const handleLoadSample = () => {
    setRxText(SAMPLE_INDIAN_RX);
    handleParseLocalText(SAMPLE_INDIAN_RX);
  };

  const handleUpdateItem = (
    idx: number,
    patch: Partial<Pick<ParsedPrescriptionItem, 'frequency' | 'foodTiming'>>
  ) => {
    setParsedItems((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const handleRemoveItem = (idx: number) => {
    setParsedItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleImportAll = async () => {
    if (parsedItems.length === 0) return;
    setIsImporting(true);
    setErrorMsg(null);

    try {
      const resolvedMeds: Medicine[] = [];

      for (const item of parsedItems) {
        try {
          const res = await fetch('/api/ai/resolve-medicines', {
            method: 'POST',
            headers: getApiHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ query: item.brandName }),
          });

          if (res.ok) {
            const payload = await res.json();
            const d = payload.data;
            resolvedMeds.push({
              id: `rx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              brandName: d.brandName || item.brandName,
              genericName: d.genericName || item.strength || item.brandName,
              form: d.form || item.form || 'TABLET',
              isFDC: Boolean(d.isFDC),
              composition: Array.isArray(d.composition)
                ? d.composition
                : [{ saltName: item.brandName, strengthMg: 0 }],
              maxDailyDoseMg: d.maxDailyDoseMg || {},
              frequency: item.frequency || d.defaultFrequency || 'BD',
              dailyFrequencyCount: FREQUENCY_MAP[item.frequency || d.defaultFrequency || 'BD'] || 2,
              foodTiming: item.foodTiming || d.defaultFoodTiming || 'AFTER_FOOD',
              category: d.category || 'Other',
              janAushadhiEquivalent: d.janAushadhiEquivalent,
              dataSource: d.dataSource || 'INDIAN_CATALOG',
              compositionWarning: d.compositionWarning,
              isUnverified: d.dataSource !== 'VERIFIED_CURATED',
            });
            continue;
          }
        } catch {
          // Fall back to parsed item below
        }

        resolvedMeds.push({
          id: `rx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          brandName: item.brandName,
          genericName: item.strength || item.brandName,
          form: item.form || 'TABLET',
          isFDC: false,
          composition: [{ saltName: item.brandName, strengthMg: 0 }],
          maxDailyDoseMg: {},
          frequency: item.frequency || 'BD',
          dailyFrequencyCount: FREQUENCY_MAP[item.frequency || 'BD'] || 2,
          foodTiming: item.foodTiming || 'AFTER_FOOD',
          category: 'Other',
          isUnverified: true,
        });
      }

      if (resolvedMeds.length > 0) {
        onImportMedicines(resolvedMeds);
        setActiveTab('safety-lab');
      }
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6 pb-8"
    >
      {/* Header Banner */}
      <div className="bg-white/90 dark:bg-slate-900/70 backdrop-blur-xl border border-slate-200/80 dark:border-cyan-500/20 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Quick Prescription Text Importer</span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {isHindi ? 'प्रिस्क्रिप्शन टेक्स्ट इम्पोर्टर (ऑफ़लाइन)' : 'Local Prescription Text Importer'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl">
              {isHindi
                ? 'दवाओं की सूची पेस्ट करें — VEDIS तुरंत 2,46,068 भारतीय दवाओं के स्थानीय डेटाबेस से मिलान करके सेफ्टी ऑडिट के लिए तैयार कर देगा।'
                : 'Paste or type any Indian prescription list (one medicine per line or comma-separated). VEDIS matches every brand offline against 2,46,068 indexed Indian medicines.'}
            </p>
          </div>

          <button
            onClick={handleLoadSample}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-600/10 hover:bg-cyan-600/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>{isHindi ? 'सैंपल प्रिस्क्रिप्शन लोड करें' : 'Load Sample Indian Rx'}</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Text Input */}
        <div className="bg-white/90 dark:bg-slate-900/70 backdrop-blur-xl border border-slate-200/80 dark:border-slate-700/60 rounded-2xl p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-2">
              <ClipboardPaste className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              <span>{isHindi ? 'प्रिस्क्रिप्शन दवाएं लिखें / पेस्ट करें' : 'Enter or Paste Prescription Medicines'}</span>
            </label>
            {rxText && (
              <button
                onClick={() => {
                  setRxText('');
                  setParsedItems([]);
                  setErrorMsg(null);
                  setParseNotes(null);
                }}
                className="text-[11px] text-slate-500 hover:text-rose-500 font-semibold cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <textarea
            value={rxText}
            onChange={(e) => setRxText(e.target.value)}
            rows={9}
            placeholder={`Example:\nAugmentin 625 Duo Tablet\nDolo 650\nPan 40\nTelma 40\nEcosprin 75`}
            className="w-full rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-700 p-3.5 text-sm font-mono text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 resize-y"
          />

          <button
            onClick={() => handleParseLocalText()}
            disabled={isParsing || !rxText.trim()}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
          >
            {isParsing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Matching Local 2.46L Catalog...</span>
              </>
            ) : (
              <>
                <FileText className="w-4 h-4" />
                <span>{isHindi ? 'स्थानीय कैटलॉग से मिलान करें' : 'Match Against Local Indian Catalog'}</span>
              </>
            )}
          </button>

          {errorMsg && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Tip: Paste text from any prescription, discharge summary, or WhatsApp message. For physical medicine strips, you can also use the local Barcode / GS1 Scanner tab.
          </p>
        </div>

        {/* Right: Matched Medicines Preview */}
        <div className="bg-white/90 dark:bg-slate-900/70 backdrop-blur-xl border border-slate-200/80 dark:border-slate-700/60 rounded-2xl p-5 flex flex-col justify-between space-y-4 shadow-sm">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Matched Medicines ({parsedItems.length})</span>
              </h3>
              {parseNotes && (
                <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400">
                  {parseNotes}
                </span>
              )}
            </div>

            {parsedItems.length === 0 ? (
              <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-xl space-y-2">
                <FileText className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Matched Indian brands will appear here for review before running the clinical safety audit.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                {parsedItems.map((item, idx) => (
                  <div
                    key={`${item.brandName}-${idx}`}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span className="text-sm font-bold text-slate-900 dark:text-white">
                            {item.brandName}
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-900 text-slate-700 dark:text-slate-300">
                            {item.form}
                          </span>
                        </div>
                        {item.strength && (
                          <p className="text-[11px] font-mono text-teal-700 dark:text-teal-300 mt-0.5">
                            {item.strength}
                          </p>
                        )}
                      </div>

                      <button
                        onClick={() => handleRemoveItem(idx)}
                        className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <select
                        value={item.frequency}
                        onChange={(e) =>
                          handleUpdateItem(idx, { frequency: e.target.value as FrequencyType })
                        }
                        className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-mono text-[11px]"
                      >
                        {(['OD', 'BD', 'TDS', 'QID', 'HS', 'PRN', 'ONCE'] as FrequencyType[]).map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>

                      <select
                        value={item.foodTiming}
                        onChange={(e) =>
                          handleUpdateItem(idx, { foodTiming: e.target.value as FoodTiming })
                        }
                        className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px]"
                      >
                        <option value="AFTER_FOOD">After Food</option>
                        <option value="BEFORE_FOOD">Before Food</option>
                        <option value="EMPTY_STOMACH">Empty Stomach</option>
                        <option value="WITH_FOOD">With Food</option>
                        <option value="ANYTIME">Anytime</option>
                      </select>

                      <span className="text-slate-500 dark:text-slate-400 text-[10px]">
                        {getLocalizedDosageInstruction(item.frequency, item.foodTiming, selectedLanguage)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={handleImportAll}
            disabled={parsedItems.length === 0 || isImporting}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
          >
            {isImporting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Importing to Safety Engine...</span>
              </>
            ) : (
              <>
                <span>Import {parsedItems.length} Medicine(s) & Run Safety Audit</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </motion.div>
  );
};
