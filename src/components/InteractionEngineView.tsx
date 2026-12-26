import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Search,
  Plus,
  Trash2,
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  Download,
  Share2,
  Sparkles,
  Layers,
  Pill,
  Clock,
  Utensils,
  RefreshCw,
  ExternalLink,
  ChevronDown,
  Atom,
  FlaskConical,
  Activity,
  Copy,
  Check,
  Zap,
  Filter,
  Info,
  QrCode,
} from 'lucide-react';
import {
  Medicine,
  PatientBaseline,
  InteractionAlert,
  FrequencyType,
  FoodTiming,
  FormulationType,
  SupportedLanguage,
  AppTab,
} from '../types/medicine';
import {
  VERIFIED_INDIAN_MEDICINES,
  FREQUENCY_MAP,
  FREQUENCY_LABELS,
  FOOD_TIMING_LABELS,
} from '../data/indianMedicines';
import { exportClinicalSafetyReport } from '../utils/pdfExport';
import { copyMedicineSummary, openWhatsAppSummary } from '../utils/shareSummary';
import { SUPPORTED_LANGUAGES, UI_TRANSLATIONS } from '../utils/localization';
import {
  assessCrossReactivity,
  CrossReactivityAssessment,
} from '../utils/crossReactivityEngine';
import { PHARMA_SMILES_DATABASE } from '../data/pharmaSmiles';
import { getSaltSmiles, SALT_SMILES_MAP } from '../data/saltSmiles';
import { auditCumulativeDoses, SaltDoseAudit } from '../utils/clinicalEngine';
import {
  getFoodItems,
  getFoodDrugRules,
  getInteractionsForMedicine,
} from '../utils/foodDrugEngine';
import { FoodItem, FoodDrugRule, FoodCategory } from '../data/foodDrugRules';
import { getApiHeaders } from '../utils/apiClient';
import { SkeletonMedicineCard } from './common/Skeleton';

interface InteractionEngineViewProps {
  medicines: Medicine[];
  patient: PatientBaseline;
  alerts: InteractionAlert[];
  onAddMedicine: (medicine: Medicine) => void;
  onRemoveMedicine: (id: string) => void;
  onUpdateFrequency: (id: string, frequency: FrequencyType) => void;
  onUpdateFoodTiming: (id: string, timing: FoodTiming) => void;
  onClearRegimen: () => void;
  onNavigate?: (tab: AppTab) => void;
  currentLanguage?: SupportedLanguage;
  selectedLanguage?: SupportedLanguage;
  showJanAushadhiSavings?: boolean;
  onUpdatePatient?: (patch: Partial<PatientBaseline>) => void;
}

export const InteractionEngineView: React.FC<InteractionEngineViewProps> = ({
  medicines,
  patient,
  alerts,
  onAddMedicine,
  onRemoveMedicine,
  onUpdateFrequency,
  onUpdateFoodTiming,
  onClearRegimen,
  onNavigate,
  currentLanguage,
  selectedLanguage,
  showJanAushadhiSavings = true,
  onUpdatePatient,
}) => {
  const activeLang: SupportedLanguage = currentLanguage || selectedLanguage || 'en';
  const [activeSubTab, setActiveSubTab] = useState<'surveillance' | 'food-drug' | 'molecular-similarity'>('surveillance');

  const [searchQuery, setSearchQuery] = useState('');
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Food-Drug interaction state
  const [selectedFoodCategory, setSelectedFoodCategory] = useState<FoodCategory | 'ALL'>('ALL');
  const [foodSearchQuery, setFoodSearchQuery] = useState('');
  const [activeSelectedFoodId, setActiveSelectedFoodId] = useState<string | null>(null);

  // Molecular similarity pair selection
  const [selectedDrugA, setSelectedDrugA] = useState<string>('Paracetamol');
  const [selectedDrugB, setSelectedDrugB] = useState<string>('Ibuprofen');
  const [copiedSmiles, setCopiedSmiles] = useState<string | null>(null);

  const t = UI_TRANSLATIONS[activeLang] || UI_TRANSLATIONS.en;
  const langMeta =
    SUPPORTED_LANGUAGES.find((l) => l.code === activeLang) || SUPPORTED_LANGUAGES[0];

  // Food-Drug alerts for active regimen
  const foodDrugAlerts = useMemo(() => {
    return alerts.filter((a) => a.category === 'FOOD_DRUG_INTERACTION');
  }, [alerts]);

  const allFoodItems = useMemo(() => getFoodItems(), []);
  const allFoodRules = useMemo(() => getFoodDrugRules(), []);

  // Filtered food items based on category and search query
  const filteredFoodItems = useMemo(() => {
    return allFoodItems.filter((item) => {
      const matchesCategory =
        selectedFoodCategory === 'ALL' || item.category === selectedFoodCategory;
      const q = foodSearchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.nameEn.toLowerCase().includes(q) ||
        item.nameHi.toLowerCase().includes(q) ||
        (item.nameMr && item.nameMr.toLowerCase().includes(q)) ||
        (item.descriptionEn && item.descriptionEn.toLowerCase().includes(q));
      return matchesCategory && matchesSearch;
    });
  }, [allFoodItems, selectedFoodCategory, foodSearchQuery]);

  // Compute 24-hour cumulative doses
  const cumulativeDoseAudits = useMemo(() => auditCumulativeDoses(medicines), [medicines]);

  const resolveSmilesForDrug = (drugName: string): string => {
    const med = medicines.find((m) => m.brandName.toLowerCase() === drugName.toLowerCase());
    if (med) {
      const firstWithSmiles = med.composition.find((c) => c.smiles);
      if (firstWithSmiles?.smiles) return firstWithSmiles.smiles;
      const lookup = getSaltSmiles(med.composition[0]?.saltName || med.brandName);
      if (lookup) return lookup;
    }
    if (PHARMA_SMILES_DATABASE[drugName]?.smiles) {
      return PHARMA_SMILES_DATABASE[drugName].smiles;
    }
    return getSaltSmiles(drugName) || SALT_SMILES_MAP['Paracetamol'];
  };

  // Compute molecular comparison
  const comparisonResult = useMemo(() => {
    const smilesA = resolveSmilesForDrug(selectedDrugA);
    const smilesB = resolveSmilesForDrug(selectedDrugB);
    const assessment = assessCrossReactivity(smilesA, smilesB);

    return {
      drugA: selectedDrugA,
      drugB: selectedDrugB,
      smilesA,
      smilesB,
      tanimotoScore: assessment.tanimotoScore,
      similarityLevel: assessment.predictedCrossReactivityRisk,
      clinicalImplication: assessment.clinicalExplanation,
      sharedMotifs: assessment.sharedStructuralMotifs,
      hasCrossAllergyRisk: assessment.sharedStructuralMotifs.some((m) =>
        m.toLowerCase().includes('beta-lactam') || m.toLowerCase().includes('sulfonamide')
      ),
      hasQTcSynergyRisk: assessment.sharedStructuralMotifs.some((m) =>
        m.toLowerCase().includes('herg')
      ),
      hasChelationRisk: false,
    };
  }, [selectedDrugA, selectedDrugB, medicines]);

  // Sync drug selectors when medicines change
  useEffect(() => {
    if (medicines.length >= 2) {
      setSelectedDrugA(medicines[0].brandName);
      setSelectedDrugB(medicines[1].brandName);
    } else if (medicines.length === 1) {
      setSelectedDrugA(medicines[0].brandName);
      setSelectedDrugB('Ibuprofen');
    }
  }, [medicines]);

  // Filter local database or query local 2.46L Indian catalog
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setShowDropdown(false);
      return;
    }

    const q = searchQuery.toLowerCase().trim();
    const localMatches = VERIFIED_INDIAN_MEDICINES.filter(
      (m) =>
        m.brandName.toLowerCase().includes(q) ||
        m.genericName.toLowerCase().includes(q) ||
        m.composition.some((c) => c.saltName.toLowerCase().includes(q))
    ).slice(0, 25);

    setSearchResults(localMatches);
    setShowDropdown(true);

    if (q.length < 2) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/medicines/search?q=${encodeURIComponent(q)}&limit=25`,
          {
            headers: getApiHeaders(),
            signal: controller.signal,
          }
        );
        if (!res.ok) return;
        const json = await res.json();
        if (Array.isArray(json.items) && json.items.length > 0) {
          const merged = new Map<string, (typeof VERIFIED_INDIAN_MEDICINES)[number]>();
          for (const item of localMatches) merged.set(item.brandName.toLowerCase(), item);
          for (const item of json.items) {
            const key = String(item.brandName || '').toLowerCase();
            if (key && !merged.has(key)) merged.set(key, item);
          }
          setSearchResults(Array.from(merged.values()).slice(0, 25));
        }
      } catch {
        // Fallback silently to local verified matches
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  // Handle resolving brand from local catalog or verified list
  const handleResolveAndAdd = async (queryText?: string) => {
    const targetQuery = queryText || searchQuery;
    if (!targetQuery.trim()) return;

    setIsSearching(true);
    setErrorMsg(null);
    try {
      const response = await fetch('/api/ai/resolve-medicines', {
        method: 'POST',
        headers: getApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ query: targetQuery.trim() }),
      });

      const contentType = response.headers.get('content-type') || '';
      const isJson = contentType.includes('application/json');

      if (!response.ok) {
        let errJson: any = null;
        if (isJson) {
          try {
            errJson = await response.json();
          } catch {}
        }

        if (response.status === 404 || errJson?.error === 'not_recognized') {
          setErrorMsg(
            errJson?.message
              ? `❌ ${errJson.message}`
              : '❌ Not a recognized medicine — check spelling or add manually.'
          );
          return;
        }

        if (response.status === 503 || errJson?.error === 'ai_unavailable') {
          setErrorMsg(
            errJson?.message
              ? `⚠️ ${errJson.message}`
              : '⚠️ Could not verify this medicine right now. Please try again or add it manually with exact composition.'
          );
          return;
        }

        setErrorMsg(errJson?.message || `Failed to resolve medicine: ${response.statusText}`);
        return;
      }

      if (!isJson) {
        setErrorMsg('Could not reach medicine verification service. Please check connection and try again.');
        return;
      }

      let resData: any = null;
      try {
        resData = await response.json();
      } catch {
        setErrorMsg('Server returned unexpected response. Please try again.');
        return;
      }

      const medData = resData?.data;
      if (!medData) {
        setErrorMsg('No medicine details found for this search.');
        return;
      }

      const newMedicine: Medicine = {
        id: `med-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        brandName: medData.brandName,
        genericName: medData.genericName || medData.brandName,
        form: (medData.form as FormulationType) || 'TABLET',
        isFDC: medData.isFDC || (medData.composition && medData.composition.length > 1),
        composition: medData.composition || [{ saltName: medData.brandName, strengthMg: 500 }],
        maxDailyDoseMg: medData.maxDailyDoseMg || {},
        frequency: (medData.defaultFrequency as FrequencyType) || 'BD',
        dailyFrequencyCount: FREQUENCY_MAP[(medData.defaultFrequency as FrequencyType) || 'BD'] || 2,
        foodTiming: (medData.defaultFoodTiming as FoodTiming) || 'AFTER_FOOD',
        janAushadhiEquivalent: medData.janAushadhiEquivalent,
        category: medData.category || 'Analgesic',
      };

      onAddMedicine(newMedicine);
      setSearchQuery('');
      setShowDropdown(false);
    } catch (err: any) {
      console.error('Resolve error:', err);
      setErrorMsg(err.message || 'Medicine not found in local 2,46,068 Indian catalog');
    } finally {
      setIsSearching(false);
    }
  };

  const handleCopySmiles = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSmiles(label);
    setTimeout(() => setCopiedSmiles(null), 2000);
  };

  const quickPillPicks = [
    'Dolo 650',
    'Combiflam',
    'Augmentin 625 Duo',
    'Pan-D',
    'Shelcal 500',
    'Thyronorm 100 mcg',
    'Telma-H',
    'Glycomet 500 SR',
    'Warf 5',
    'Restyl 0.25',
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-6 pb-16"
    >
      {/* Top Banner & Sub-View Switcher */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <span>{t.interactionEngine}</span>
            <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
              Live Real-Time
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Add your medicines to check duplicate salts, interactions, and personal health or allergy precautions.
          </p>
        </div>

        <div className="flex items-center gap-2 self-stretch sm:self-auto">
          {activeLang !== 'en' && (
            <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
              🗣️ {langMeta.nativeName} ({langMeta.name})
            </span>
          )}

          <button
            onClick={async () => {
              const ok = await copyMedicineSummary(medicines, alerts);
              if (ok) {
                setCopiedSummary(true);
                setTimeout(() => setCopiedSummary(false), 2000);
              }
            }}
            disabled={medicines.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            title="Copy clean text summary"
          >
            {copiedSummary ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedSummary ? 'Copied!' : 'Copy'}</span>
          </button>

          <button
            onClick={() => openWhatsAppSummary(medicines, alerts)}
            disabled={medicines.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 disabled:opacity-40 text-white text-xs font-semibold transition-colors cursor-pointer"
            title="Share summary on WhatsApp"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </button>

          <button
            onClick={() => exportClinicalSafetyReport(medicines, patient, alerts)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-md shadow-emerald-950 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>
        </div>
      </div>

      {/* Compact Live Summary Strip (Visible without scrolling) */}
      {medicines.length > 0 && (() => {
        const dupCount = alerts.filter((a) => a.category === 'DUPLICATE_SALT' || a.category === 'OVERDOSE_CEILING').length;
        const interCount = alerts.filter((a) => a.category !== 'DUPLICATE_SALT' && a.category !== 'OVERDOSE_CEILING').length;
        return (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-white/90 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-2xs text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-bold text-slate-800 dark:text-white">
                {medicines.length} {activeLang === 'hi' ? 'दवाइयाँ' : activeLang === 'mr' ? 'औषधे' : 'Medicines'}
              </span>
              <span className="text-slate-300 dark:text-slate-700">•</span>
              <span className={`font-semibold ${dupCount > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-400'}`}>
                {dupCount > 0 ? `${dupCount} Duplicate Salt` : 'No Duplicate Salts'}
              </span>
              <span className="text-slate-300 dark:text-slate-700">•</span>
              <span className={`font-semibold ${interCount > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-400'}`}>
                {interCount > 0 ? `${interCount} Safety Notes` : 'All Clear'}
              </span>
            </div>
            {alerts.length > 0 && (
              <button
                type="button"
                onClick={() => document.getElementById('vedis-safety-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className="text-[11px] font-bold text-cyan-700 dark:text-cyan-400 hover:underline cursor-pointer"
              >
                {activeLang === 'hi' ? 'रिजल्ट देखें ↓' : activeLang === 'mr' ? 'निकाल पहा ↓' : 'View Safety Notes ↓'}
              </button>
            )}
          </div>
        );
      })()}

      {/* Quick Health & Allergy Checkboxes (Simple 1-Click Toggles) */}
      {onUpdatePatient && (
        <div className="bg-white/90 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3 flex flex-wrap items-center gap-2 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mr-1">
            {activeLang === 'hi' ? 'स्वास्थ्य / एलर्जी जाँच:' : activeLang === 'mr' ? 'आरोग्य / अ‍ॅलर्जी तपासणी:' : 'Health & Allergy Check:'}
          </span>
          {[
            {
              key: 'pregnant',
              label: activeLang === 'hi' ? 'गर्भावस्था (Pregnant)' : activeLang === 'mr' ? 'गर्भधारणा (Pregnant)' : 'Pregnant',
              active: Boolean(patient.isPregnant),
              toggle: () => onUpdatePatient({ isPregnant: !patient.isPregnant, gender: !patient.isPregnant ? 'FEMALE' : patient.gender }),
            },
            {
              key: 'breastfeeding',
              label: activeLang === 'hi' ? 'स्तनपान (Breastfeeding)' : activeLang === 'mr' ? 'स्तनपान (Breastfeeding)' : 'Breastfeeding',
              active: Boolean(patient.isBreastfeeding),
              toggle: () => onUpdatePatient({ isBreastfeeding: !patient.isBreastfeeding, gender: !patient.isBreastfeeding ? 'FEMALE' : patient.gender }),
            },
            {
              key: 'kidney',
              label: activeLang === 'hi' ? 'किडनी समस्या (Kidney Care)' : activeLang === 'mr' ? 'किडनी काळजी (Kidney Care)' : 'Kidney Care',
              active: typeof patient.eGfrLabReported === 'number' && patient.eGfrLabReported > 0 && patient.eGfrLabReported < 45,
              toggle: () =>
                onUpdatePatient({
                  eGfrLabReported:
                    typeof patient.eGfrLabReported === 'number' && patient.eGfrLabReported > 0 && patient.eGfrLabReported < 45
                      ? null
                      : 28,
                }),
            },
            {
              key: 'penicillin',
              label: 'Penicillin Allergy',
              active: (patient.allergies || []).some((a) => a.toLowerCase() === 'penicillin'),
              toggle: () => {
                const has = (patient.allergies || []).some((a) => a.toLowerCase() === 'penicillin');
                onUpdatePatient({
                  allergies: has
                    ? (patient.allergies || []).filter((a) => a.toLowerCase() !== 'penicillin')
                    : [...(patient.allergies || []), 'Penicillin'],
                });
              },
            },
            {
              key: 'sulfa',
              label: 'Sulfa Allergy',
              active: (patient.allergies || []).some((a) => a.toLowerCase() === 'sulfa'),
              toggle: () => {
                const has = (patient.allergies || []).some((a) => a.toLowerCase() === 'sulfa');
                onUpdatePatient({
                  allergies: has
                    ? (patient.allergies || []).filter((a) => a.toLowerCase() !== 'sulfa')
                    : [...(patient.allergies || []), 'Sulfa'],
                });
              },
            },
            {
              key: 'aspirin',
              label: 'Aspirin / NSAID Allergy',
              active: (patient.allergies || []).some((a) => a.toLowerCase() === 'aspirin'),
              toggle: () => {
                const has = (patient.allergies || []).some((a) => a.toLowerCase() === 'aspirin');
                onUpdatePatient({
                  allergies: has
                    ? (patient.allergies || []).filter((a) => a.toLowerCase() !== 'aspirin')
                    : [...(patient.allergies || []), 'Aspirin'],
                });
              },
            },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={item.toggle}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                item.active
                  ? 'bg-cyan-500/20 text-cyan-800 dark:text-cyan-200 border-cyan-500/50 shadow-2xs'
                  : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
              }`}
            >
              {item.active ? '✓ ' : '+ '}
              {item.label}
            </button>
          ))}
        </div>
      )}

          {/* Search & Deconstruct Bar */}
          <div className="relative">
            <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200 dark:border-slate-700/90 rounded-2xl p-3 shadow-lg flex items-center gap-2">
              <div className="p-2 text-slate-400">
                <Search className="w-5 h-5 text-emerald-500 dark:text-emerald-400" />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleResolveAndAdd();
                }}
                placeholder="Type any Indian commercial brand or FDC (e.g. 'Combiflam', 'Dolo 650', 'Telma-H', 'Pan-D', 'Zerodol-SP')..."
                className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none"
              />

              <button
                onClick={() => handleResolveAndAdd()}
                disabled={isSearching || !searchQuery.trim()}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 disabled:opacity-50 text-white text-xs font-semibold transition-all shadow-md shadow-emerald-950 cursor-pointer"
              >
                {isSearching ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Adding...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Add Medicine</span>
                  </>
                )}
              </button>

              {onNavigate && (
                <button
                  onClick={() => onNavigate('scan')}
                  title="Scan medicine packaging barcode or QR code"
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0"
                >
                  <QrCode className="w-4 h-4 text-cyan-500 dark:text-cyan-400" />
                  <span className="hidden sm:inline">Scan</span>
                </button>
              )}
            </div>

            {errorMsg && (
              <div className="mt-2 text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/30 p-2.5 rounded-xl">
                {errorMsg}
              </div>
            )}

            {/* Live Autocomplete Dropdown */}
            {showDropdown && searchResults.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl z-50 max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {searchResults.map((item, idx) => (
                  <div
                    key={idx}
                    onClick={() => handleResolveAndAdd(item.brandName)}
                    className="p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/80 cursor-pointer transition-colors flex items-center justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-white text-sm">{item.brandName}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-teal-700 dark:text-teal-300 border border-slate-200 dark:border-teal-500/30">
                          {item.form}
                        </span>
                        {item.isFDC && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/30">
                            FDC
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {item.composition.map((c: any) => `${c.saltName} ${c.strengthMg}mg`).join(' + ')}
                      </p>
                      <p className="text-[11px] text-emerald-400/80 mt-0.5 font-mono">
                        Jan Aushadhi: {item.janAushadhiEquivalent}
                      </p>
                    </div>
                    <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
                      <Plus className="w-4 h-4" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Add Pills Chips */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium mr-1">Quick Add:</span>
            {quickPillPicks.map((brand, idx) => {
              const alreadyAdded = medicines.some((m) => m.brandName.trim().toLowerCase() === brand.trim().toLowerCase());
              return (
                <button
                  key={`quick-pill-${brand}-${idx}`}
                  onClick={() => { if (!alreadyAdded) handleResolveAndAdd(brand); }}
                  disabled={alreadyAdded}
                  className={`px-2.5 py-1 rounded-lg border text-xs transition-colors ${
                    alreadyAdded
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 cursor-default font-semibold'
                      : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white border-slate-200 dark:border-slate-700 cursor-pointer'
                  }`}
                >
                  {alreadyAdded ? `✓ ${brand}` : `+ ${brand}`}
                </button>
              );
            })}
          </div>

          {/* Active Regimen Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
            <div className="p-4 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Pill className="w-5 h-5 text-teal-600 dark:text-teal-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {activeLang === 'hi' ? `आपकी दवाइयाँ (${medicines.length})` : activeLang === 'mr' ? `तुमची औषधे (${medicines.length})` : `Your Medicines (${medicines.length})`}
                </h3>
              </div>
              {medicines.length > 0 && (
                <button
                  onClick={onClearRegimen}
                  className="text-xs text-rose-500 hover:text-rose-600 dark:text-rose-400 dark:hover:text-rose-300 font-medium cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            {isSearching ? (
              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SkeletonMedicineCard />
                <SkeletonMedicineCard />
              </div>
            ) : medicines.length === 0 ? (
              <div className="p-8 text-center text-slate-500 dark:text-slate-400 text-xs">
                No medicines in active regimen. Search above or click a quick pick to start safety surveillance.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                  <thead className="bg-slate-100/70 dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 uppercase font-mono text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="p-3">Brand & Salt Breakdown</th>
                      <th className="p-3">Form</th>
                      <th className="p-3">Frequency</th>
                      <th className="p-3">Food Relationship</th>
                      <th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                    {medicines.map((med, idx) => (
                      <tr key={`regimen-${med.id}-${idx}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="p-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-slate-900 dark:text-white text-sm">{med.brandName}</span>
                            {med.isFDC && (
                              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                FDC
                              </span>
                            )}
                            {(med.isUnverified || (med.composition || []).length === 0) && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                UNVERIFIED - composition unknown
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                            {(med.composition && med.composition.length > 0)
                              ? med.composition.map((c) => `${c.saltName} ${c.strengthMg}mg`).join(' + ')
                              : '⚠️ No verified chemical salts — please verify manually'}
                          </div>
                          {showJanAushadhiSavings && med.janAushadhiEquivalent && (
                            <div className="text-[10px] text-emerald-600 dark:text-emerald-400/80 mt-0.5">
                              Generic PMBJP: {med.janAushadhiEquivalent}
                            </div>
                          )}
                        </td>
                        <td className="p-3 text-slate-500 dark:text-slate-400">{med.form}</td>
                        <td className="p-3">
                          <select
                            value={med.frequency}
                            onChange={(e) => onUpdateFrequency(med.id, e.target.value as FrequencyType)}
                            className="bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-900 dark:text-white focus:outline-none cursor-pointer"
                          >
                            <option value="OD">OD (1x daily)</option>
                            <option value="BD">BD (2x daily)</option>
                            <option value="TDS">TDS (3x daily)</option>
                            <option value="QID">QID (4x daily)</option>
                            <option value="HS">HS (Bedtime)</option>
                            <option value="PRN">PRN (As Needed)</option>
                          </select>
                        </td>
                        <td className="p-3">
                          <select
                            value={med.foodTiming}
                            onChange={(e) => onUpdateFoodTiming(med.id, e.target.value as FoodTiming)}
                            className="bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-900 dark:text-white focus:outline-none cursor-pointer"
                          >
                            <option value="EMPTY_STOMACH">Empty Stomach (a/c)</option>
                            <option value="BEFORE_FOOD">Before Food (a/c)</option>
                            <option value="AFTER_FOOD">After Food (p/c)</option>
                            <option value="WITH_FOOD">With Food</option>
                            <option value="ANYTIME">Anytime</option>
                          </select>
                        </td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => onRemoveMedicine(med.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                            title="Remove medication"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* 24-HOUR CUMULATIVE DOSE AUDITOR SECTION */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400">
                  <Activity className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t.cumulativeDoseAuditor}</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Audits active ingredients against safe 24-hour therapeutic ceilings to prevent acute hepatotoxicity and organ damage.
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                {cumulativeDoseAudits.length} Monitored Salts
              </span>
            </div>

            {cumulativeDoseAudits.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                Add active formulations to begin cumulative active salt surveillance.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {cumulativeDoseAudits.map((audit) => {
                  const isExceeded = audit.status === 'EXCEEDED';
                  const isWarning = audit.status === 'WARNING';
                  return (
                    <div
                      key={audit.saltName}
                      className={`border rounded-xl p-4 space-y-2.5 transition-all ${
                        isExceeded
                          ? 'bg-amber-50/80 dark:bg-amber-950/25 border-amber-300 dark:border-amber-500/40 shadow-sm'
                          : isWarning
                          ? 'bg-amber-50 dark:bg-amber-950/20 border-amber-300 dark:border-amber-500/40'
                          : 'bg-slate-50/80 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-slate-900 dark:text-white">{audit.saltName}</span>
                          {isExceeded && (
                            <span className="text-[9px] uppercase font-bold px-1.5 py-0.2 rounded bg-amber-600 text-white">
                              Toxicity Threshold Exceeded
                            </span>
                          )}
                          {isWarning && !isExceeded && (
                            <span className="text-[9px] uppercase font-bold px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                              Approaching Limit
                            </span>
                          )}
                        </div>

                        <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-200">
                          {audit.totalDailyMg.toLocaleString()} / {audit.maxSafeMg.toLocaleString()} mg
                        </span>
                      </div>

                      {/* Interactive Progress Bar */}
                      <div className="space-y-1">
                        <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden relative">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              isExceeded
                                ? 'bg-amber-500 shadow-sm shadow-amber-400'
                                : isWarning
                                ? 'bg-amber-500 dark:bg-amber-400'
                                : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.min(audit.percentOfCeiling, 100)}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400">
                          <span>{audit.percentOfCeiling}% of Safe Ceiling</span>
                          <span>Max: {audit.maxSafeMg} mg/day</span>
                        </div>
                      </div>

                      {/* Contributing Formulations */}
                      <div className="pt-1 text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                        <span className="text-slate-500">Contributing Brands:</span>
                        {audit.contributingMedicines.map((item, idx) => (
                          <span
                            key={`${audit.saltName}-contrib-${item.brandName}-${idx}`}
                            className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800"
                          >
                            {item.brandName} ({item.dailyMg} mg)
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Clinical Surveillance & Toxicology Alerts */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Medicine Interaction & Safety Check ({alerts.length})
                </h3>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {alerts.filter((a) => a.severity === 'CRITICAL').length} High Priority,{' '}
                {alerts.filter((a) => a.severity === 'WARNING').length} Warnings
              </span>
            </div>

            {alerts.length === 0 ? (
              <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-500/30 rounded-2xl p-6 text-center">
                <ShieldCheck className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">All Safety Checks Passed</h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  Active regimen has no dangerous DDIs, cumulative duplicate overdoses, or renal clearance contraindications.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {alerts.map((alert, alertIdx) => {
                  const isCrit = alert.severity === 'CRITICAL';
                  return (
                    <div
                      key={`alert-${alert.id || 'alt'}-${alertIdx}`}
                      className={`border rounded-2xl p-5 transition-all ${
                        isCrit
                          ? 'bg-amber-50/75 dark:bg-amber-950/25 border-amber-300 dark:border-amber-500/40 shadow-sm'
                          : alert.severity === 'WARNING'
                          ? 'bg-amber-50/80 dark:bg-amber-950/25 border-amber-300 dark:border-amber-500/40'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-xs'
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <div
                          className={`p-2.5 rounded-xl shrink-0 mt-0.5 ${
                            isCrit
                              ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                              : alert.severity === 'WARNING'
                              ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400'
                              : 'bg-sky-100 dark:bg-sky-500/20 text-sky-700 dark:text-sky-400'
                          }`}
                        >
                          {isCrit ? <ShieldAlert className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
                        </div>

                        <div className="space-y-2 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                                isCrit
                                  ? 'bg-amber-600 text-white'
                                  : alert.severity === 'WARNING'
                                  ? 'bg-amber-500 text-slate-950 font-bold'
                                  : 'bg-sky-500 text-slate-950 font-bold'
                              }`}
                            >
                              {alert.severity}
                            </span>

                            {/* Alert Provenance Badge: AI-Suggested vs Verified Clinical Rule */}
                            {alert.alertSource === 'AI_GENERATED' ? (
                              <span
                                className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full border border-dashed border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 flex items-center gap-1.5 shadow-2xs"
                                title="Generated by VEDIS Local Clinical Safety Engine. Please confirm with your healthcare provider."
                              >
                                <Sparkles className="w-3 h-3 text-amber-600 dark:text-amber-400 animate-pulse" />
                                <span>{t.alertSourceAi}</span>
                              </span>
                            ) : (
                              <span
                                className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full border border-solid border-teal-400 dark:border-teal-500/50 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 flex items-center gap-1.5 shadow-2xs"
                                title="Deterministic clinical rule from CDSCO, CPIC, or Stockley's Drug Interactions."
                              >
                                <ShieldCheck className="w-3 h-3 text-teal-600 dark:text-teal-400" />
                                <span>{t.alertSourceRule}</span>
                              </span>
                            )}

                            <span className="text-[11px] font-mono text-slate-700 dark:text-slate-300 uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                              {alert.category.replace(/_/g, ' ')}
                            </span>

                            {/* Food-Drug Interaction Badge */}
                            {alert.category === 'FOOD_DRUG_INTERACTION' && (
                              <span
                                className="text-[10px] font-bold px-2.5 py-0.5 rounded-full border border-amber-300 dark:border-amber-500/50 bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 flex items-center gap-1.5 shadow-2xs"
                                title="Deterministic Food-Drug interaction verified by clinical pharmacovigilance rules."
                              >
                                <Utensils className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                                <span>Food-Drug Interaction</span>
                              </span>
                            )}

                            {/* Molecular Cross-Reactivity Badge */}
                            {alert.category === 'CROSS_REACTIVITY_RISK' && (
                              <span
                                className="text-[10px] font-bold px-2.5 py-0.5 rounded-full border border-purple-300 dark:border-purple-500/50 bg-purple-50 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 flex items-center gap-1.5 shadow-2xs"
                                title="Molecular cross-reactivity predicted via Morgan circular fingerprint (ECFP4) and Tanimoto similarity."
                              >
                                <Atom className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                                <span>Molecular Cross-Reactivity</span>
                              </span>
                            )}

                            {alert.category === 'CROSS_REACTIVITY_RISK' && alert.tanimotoScore !== undefined && (
                              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-purple-100 dark:bg-purple-500/20 text-purple-800 dark:text-purple-300 border border-purple-300 dark:border-purple-500/40">
                                Tanimoto: {(alert.tanimotoScore * 100).toFixed(1)}%
                              </span>
                            )}

                            {/* Evidence Level Badge */}
                            {alert.evidenceLevel && (
                              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-500/20 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
                                {alert.evidenceLevel}
                              </span>
                            )}

                            {alert.cumulativeDoseMg && (
                              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/40">
                                Cumulative: {alert.cumulativeDoseMg} mg / Limit: {alert.maxSafeDoseMg} mg
                              </span>
                            )}
                          </div>

                          <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                            {activeLang !== 'en'
                              ? alert.titleRegional || alert.titleHi || alert.titleEn
                              : alert.titleEn}
                          </h4>

                          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            {activeLang !== 'en'
                              ? alert.explanationRegional || alert.explanationHi || alert.explanationEn
                              : alert.explanationEn}
                          </p>

                          {/* Molecular Cross-Reactivity Heuristic Disclaimer & Motifs Box */}
                          {alert.category === 'CROSS_REACTIVITY_RISK' && (
                            <div className="bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-500/40 rounded-xl p-3 text-xs space-y-1.5 text-purple-900 dark:text-purple-200">
                              <div className="flex items-center gap-1.5 font-bold text-purple-800 dark:text-purple-300">
                                <Atom className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                                <span>Cheminformatics Pharmacophore Heuristic</span>
                              </div>
                              {alert.sharedStructuralMotifs && alert.sharedStructuralMotifs.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                                  <span className="text-[11px] text-purple-700 dark:text-purple-300/80 mr-1">Shared Motifs:</span>
                                  {alert.sharedStructuralMotifs.map((motif, i) => (
                                    <span
                                      key={i}
                                      className="text-[10px] font-mono bg-purple-100 dark:bg-purple-900/50 text-purple-800 dark:text-purple-200 border border-purple-200 dark:border-purple-500/40 px-2 py-0.5 rounded"
                                    >
                                      {motif}
                                    </span>
                                  ))}
                                </div>
                              )}
                              <p className="text-[11px] text-purple-800 dark:text-purple-200/90 italic pt-0.5 border-t border-purple-200 dark:border-purple-500/20">
                                ⚠️ Cross-reactivity risk is a structural-similarity heuristic, not a confirmed clinical fact — always verify with the prescribing doctor.
                              </p>
                            </div>
                          )}

                          {/* PubMed citations */}
                          {alert.pmid && alert.pmid.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                              <span className="font-semibold text-slate-600 dark:text-slate-400">Verified Citations:</span>
                              {alert.pmid.map((pmid) => (
                                <a
                                  key={pmid}
                                  href={`https://pubmed.ncbi.nlm.nih.gov/${pmid.replace('PMID: ', '')}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-0.5 font-mono text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 hover:underline bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-500/30 px-1.5 py-0.2 rounded"
                                >
                                  <span>{pmid}</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              ))}
                            </div>
                          )}

                          {/* Regional Patient Plain Language Explanation Box */}
                          {activeLang !== 'en' && alert.patientPlainLanguageExplanation?.regional && (
                            <div className="bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-500/30 rounded-xl p-3 text-xs space-y-1">
                              <span className="font-bold text-teal-800 dark:text-teal-300 block">
                                🗣️ {alert.patientPlainLanguageExplanation.languageName || langMeta.name} (Patient Friendly Summary):
                              </span>
                              <p className="text-teal-900 dark:text-teal-100/90 leading-relaxed">
                                {alert.patientPlainLanguageExplanation.regional}
                              </p>
                            </div>
                          )}

                          {/* Clinical Action Box */}
                          <div className="bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-xl p-3 text-xs">
                            <span className="font-bold text-emerald-700 dark:text-emerald-400">Clinical Action: </span>
                            <span className="text-slate-800 dark:text-slate-200">
                              {activeLang !== 'en'
                                ? alert.clinicalActionRegional || alert.clinicalActionHi || alert.clinicalActionEn
                                : alert.clinicalActionEn}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                            <span className="text-slate-500 dark:text-slate-400 font-medium">Involved Medications:</span>
                            {Array.from(new Set(alert.involvedMedicines || [])).map((m, idx) => (
                              <span
                                key={`${alert.id || 'alert'}-inv-${m}-${idx}`}
                                className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-teal-300 border border-slate-200 dark:border-teal-500/30"
                              >
                                {m}
                              </span>
                            ))}
                            {alert.referenceRule && (
                              <span className="text-[10px] text-slate-500 italic ml-auto">
                                Ref: {alert.referenceRule}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

    </motion.div>
  );
};
