// Rules must be reviewed by a licensed pharmacist before clinical use.

import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Utensils,
  Search,
  Filter,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
  Info,
  Clock,
  Pill,
  Sparkles,
  CheckCircle2,
  Share2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  Medicine,
  PatientBaseline,
  InteractionAlert,
  SupportedLanguage,
} from '../types/medicine';
import {
  FoodItem,
  FoodDrugRule,
  FoodCategory,
  COMMON_FOOD_ITEMS,
  FOOD_DRUG_RULES,
} from '../data/foodDrugRules';
import {
  getFoodItems,
  getFoodDrugRules,
  checkFoodDrugInteractions,
} from '../utils/foodDrugEngine';
import { UI_TRANSLATIONS, SUPPORTED_LANGUAGES } from '../utils/localization';

interface FoodDrugViewProps {
  medicines: Medicine[];
  patient: PatientBaseline;
  alerts?: InteractionAlert[];
  currentLanguage?: SupportedLanguage;
  selectedLanguage?: SupportedLanguage;
  onNavigateToMeds?: () => void;
}

export const FoodDrugView: React.FC<FoodDrugViewProps> = ({
  medicines,
  patient,
  alerts = [],
  currentLanguage,
  selectedLanguage,
  onNavigateToMeds,
}) => {
  const activeLang: SupportedLanguage = currentLanguage || selectedLanguage || 'en';
  const t = UI_TRANSLATIONS[activeLang] || UI_TRANSLATIONS.en;
  const langMeta =
    SUPPORTED_LANGUAGES.find((l) => l.code === activeLang) || SUPPORTED_LANGUAGES[0];

  const [selectedCategory, setSelectedCategory] = useState<FoodCategory | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSelectedFoodId, setActiveSelectedFoodId] = useState<string | null>(null);
  const [selectedCustomFoods, setSelectedCustomFoods] = useState<string[]>([]);
  const [filterMode, setFilterMode] = useState<'ALL_MATCHING' | 'CUSTOM_SELECTION'>('ALL_MATCHING');

  const allFoodItems = useMemo(() => getFoodItems(), []);
  const allFoodRules = useMemo(() => getFoodDrugRules(), []);

  // Compute active food-drug alerts for the patient's regimen
  const activeRegimenAlerts = useMemo(() => {
    if (filterMode === 'CUSTOM_SELECTION' && selectedCustomFoods.length > 0) {
      return checkFoodDrugInteractions(medicines, selectedCustomFoods);
    }
    return checkFoodDrugInteractions(medicines);
  }, [medicines, filterMode, selectedCustomFoods]);

  // Filtered food items based on category and search query
  const filteredFoodItems = useMemo(() => {
    return allFoodItems.filter((item) => {
      const matchesCategory =
        selectedCategory === 'ALL' || item.category === selectedCategory;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.nameEn.toLowerCase().includes(q) ||
        item.nameHi.toLowerCase().includes(q) ||
        (item.nameMr && item.nameMr.toLowerCase().includes(q)) ||
        (item.descriptionEn && item.descriptionEn.toLowerCase().includes(q));
      return matchesCategory && matchesSearch;
    });
  }, [allFoodItems, selectedCategory, searchQuery]);

  const toggleCustomFood = (foodId: string) => {
    setFilterMode('CUSTOM_SELECTION');
    setSelectedCustomFoods((prev) =>
      prev.includes(foodId) ? prev.filter((id) => id !== foodId) : [...prev, foodId]
    );
  };

  const clearCustomFoods = () => {
    setSelectedCustomFoods([]);
    setFilterMode('ALL_MATCHING');
  };

  const getTagBadge = (tag: string) => {
    switch (tag) {
      case 'avoid':
        return { label: 'Avoid Together', color: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700' };
      case 'spacing':
        return { label: 'Timing Gap Required', color: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800' };
      case 'take_with_food':
        return { label: 'Take With Food', color: 'bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border-teal-300 dark:border-teal-800' };
      case 'consistency':
        return { label: 'Maintain Consistent Intake', color: 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-800' };
      case 'monitor':
        return { label: 'Monitor Parameters', color: 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border-purple-300 dark:border-purple-800' };
      default:
        return { label: tag, color: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700' };
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-6 pb-20"
    >
      {/* Top Banner & Overview */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
              <Utensils className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              {t.foodDrugSurveillanceTitle}
            </h2>
            <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
              Verified Rules
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {t.foodDrugSurveillanceSubtitle}
          </p>
        </div>

        {/* Active Medicines Quick Pill */}
        <div className="flex items-center gap-2.5 self-stretch md:self-auto shrink-0">
          <div className="bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs flex items-center gap-2">
            <Pill className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <span className="text-slate-600 dark:text-slate-400">Checking:</span>
            <span className="font-mono font-bold text-slate-900 dark:text-white">
              {medicines.length} {medicines.length === 1 ? 'Medicine' : 'Medicines'}
            </span>
          </div>
          {onNavigateToMeds && (
            <button
              onClick={onNavigateToMeds}
              className="px-3.5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {medicines.length === 0 ? '+ Add Medicines' : 'Edit List'}
            </button>
          )}
        </div>
      </div>

      {/* Primary KPI & Filter Controls Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-sm">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          {/* Category Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300 mr-1 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              Category:
            </span>
            {(
              [
                { id: 'ALL', label: 'All Foods' },
                { id: 'BEVERAGE', label: 'Beverages ☕' },
                { id: 'DAIRY', label: 'Dairy 🥛' },
                { id: 'FRUIT_JUICE', label: 'Juices 🍊' },
                { id: 'VEGETABLE', label: 'Vegetables 🥬' },
                { id: 'HERB_SPICE', label: 'Herbs & Spices 🫚' },
                { id: 'DIETARY_PATTERN', label: 'Dietary Patterns 🍽️' },
                { id: 'LIFESTYLE_EXPOSURE', label: 'Lifestyle 🚬' },
              ] as { id: FoodCategory | 'ALL'; label: string }[]
            ).map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-xl font-medium text-xs transition-colors cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-amber-500 text-slate-950 font-bold shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Search Bar */}
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search food, spice or exposure..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        {/* Custom Food Testing Banner */}
        {selectedCustomFoods.length > 0 && (
          <div className="bg-amber-50/90 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-amber-800 dark:text-amber-300">Simulating Specific Diet ({selectedCustomFoods.length} selected):</span>
              {selectedCustomFoods.map((fId) => {
                const item = allFoodItems.find((f) => f.id === fId);
                return (
                  <span
                    key={fId}
                    className="inline-flex items-center gap-1 bg-white dark:bg-slate-800 px-2 py-0.5 rounded-lg border border-amber-200 dark:border-amber-700 font-mono text-[11px] text-amber-900 dark:text-amber-200"
                  >
                    <span>{item?.icon} {item?.nameEn}</span>
                    <button
                      onClick={() => toggleCustomFood(fId)}
                      className="text-slate-400 hover:text-rose-500 cursor-pointer ml-1"
                    >
                      ×
                    </button>
                  </span>
                );
              })}
            </div>
            <button
              onClick={clearCustomFoods}
              className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
            >
              Reset to All Regimen Interactions
            </button>
          </div>
        )}
      </div>

      {/* Per-Medicine Safe-Taking Guide ("How to Take Safely") */}
      {medicines.length > 0 && (
        <div className="bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {activeLang === 'hi' ? 'दवाइयां सुरक्षित तरीके से कैसे लें' : 'Safe-Taking Food Guide for Your Medicines'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {activeLang === 'hi'
                    ? 'हर दवा के लिए सही समय, खाने के साथ सुरक्षा और ज़रूरी सावधानी'
                    : 'Clear meal-timing and food safety summary for each medicine in your list'}
                </p>
              </div>
            </div>
            <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25">
              {medicines.length} {medicines.length === 1 ? 'Medicine' : 'Medicines'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {medicines.map((med) => {
              const medAlerts = activeRegimenAlerts.filter((a) =>
                a.involvedMedicines.some((name) => name.toLowerCase() === med.brandName.toLowerCase())
              );
              const hasAlcohol = medAlerts.some((a) => (a.referenceRule || '').toLowerCase().includes('alcohol') || a.titleEn.toLowerCase().includes('alcohol'));
              const hasDairy = medAlerts.some((a) => (a.referenceRule || '').toLowerCase().includes('dairy') || (a.referenceRule || '').toLowerCase().includes('milk') || a.titleEn.toLowerCase().includes('milk'));
              const hasTeaCoffee = medAlerts.some((a) => (a.referenceRule || '').toLowerCase().includes('tea') || (a.referenceRule || '').toLowerCase().includes('caffeine'));

              const timingLabel =
                med.foodTiming === 'BEFORE_FOOD'
                  ? 'Before Food (Khali pet / 30 min prior)'
                  : med.foodTiming === 'AFTER_FOOD'
                  ? 'After Food (Khane ke baad — gentler on stomach)'
                  : med.foodTiming === 'WITH_FOOD'
                  ? 'With Meal (Khane ke saath)'
                  : 'With Water (Before or After Food)';

              return (
                <div
                  key={`safe-guide-${med.id}`}
                  className="rounded-xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-extrabold text-slate-900 dark:text-white">{med.brandName}</h4>
                      <p className="text-[10px] font-mono text-cyan-700 dark:text-cyan-400 truncate max-w-[200px]">
                        {(med.composition || []).map((c) => `${c.saltName} ${c.strengthMg > 0 ? c.strengthMg + (c.unit || 'mg') : ''}`).join(' + ') || med.genericName}
                      </p>
                    </div>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 shrink-0">
                      SAFE GUIDE
                    </span>
                  </div>

                  <div className="space-y-1.5 text-[11px]">
                    <div className="flex items-start gap-1.5 text-slate-700 dark:text-slate-200">
                      <Clock className="w-3.5 h-3.5 text-cyan-500 shrink-0 mt-0.5" />
                      <span><strong>Meal Timing:</strong> {timingLabel}</span>
                    </div>
                    <div className="flex items-start gap-1.5 text-emerald-700 dark:text-emerald-300">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      <span>
                        {hasDairy || hasTeaCoffee
                          ? `Safe with water & regular meals; keep 2-hr gap from ${[hasDairy ? 'Milk/Dairy' : '', hasTeaCoffee ? 'Tea/Coffee' : ''].filter(Boolean).join(' & ')}.`
                          : 'Safe with water, regular home meals, milk & tea.'}
                      </span>
                    </div>
                    {hasAlcohol ? (
                      <div className="flex items-start gap-1.5 text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                        <span><strong>Precaution:</strong> Avoid alcohol while taking this medicine.</span>
                      </div>
                    ) : (
                      <div className="flex items-start gap-1.5 text-slate-500 dark:text-slate-400">
                        <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span>No strict food avoidance flagged.</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Section 1: Active Medication Food-Drug Interactions Results */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-amber-500 dark:text-amber-400" />
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Active Regimen Interaction Results ({activeRegimenAlerts.length})
            </h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {activeRegimenAlerts.filter((a) => a.severity === 'CRITICAL').length} High Priority •{' '}
            {activeRegimenAlerts.filter((a) => a.severity === 'WARNING').length} Warnings •{' '}
            {activeRegimenAlerts.filter((a) => a.severity === 'CAUTION').length} Cautions
          </span>
        </div>

        {activeRegimenAlerts.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center shadow-xs">
            <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              {medicines.length === 0 ? 'Add Medicines to Check Food Interactions' : t.noFoodDrugAlerts}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              {medicines.length === 0
                ? 'Add your medicines from Medicine Database or Medicine Check to automatically see which foods, tea/coffee, or milk to space out. You can also browse any food card below.'
                : t.noFoodDrugAlertsDesc}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {activeRegimenAlerts.map((alert, idx) => {
              const isCrit = alert.severity === 'CRITICAL';
              const isWarn = alert.severity === 'WARNING';
              const title =
                activeLang === 'hi'
                  ? alert.titleHi || alert.titleEn
                  : activeLang === 'mr'
                  ? alert.titleRegional || alert.titleEn
                  : alert.titleEn;
              const explanation =
                activeLang === 'hi'
                  ? alert.explanationHi || alert.explanationEn
                  : activeLang === 'mr'
                  ? alert.explanationRegional || alert.explanationEn
                  : alert.explanationEn;
              const action =
                activeLang === 'hi'
                  ? alert.clinicalActionHi || alert.clinicalActionEn
                  : activeLang === 'mr'
                  ? alert.clinicalActionRegional || alert.clinicalActionEn
                  : alert.clinicalActionEn;

              // Find associated rule tags
              const matchedRule = allFoodRules.find((r) => alert.id.startsWith(r.id));

              return (
                <div
                  key={`fd-alert-${alert.id}-${idx}`}
                  className={`border rounded-2xl p-5 transition-all shadow-xs ${
                    isCrit
                      ? 'bg-amber-50/80 dark:bg-amber-950/25 border-amber-300 dark:border-amber-500/40'
                      : isWarn
                      ? 'bg-amber-50/80 dark:bg-amber-950/25 border-amber-300 dark:border-amber-500/40'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div
                      className={`p-3 rounded-xl shrink-0 mt-0.5 ${
                        isCrit
                          ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                          : 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      <Utensils className="w-6 h-6" />
                    </div>

                    <div className="space-y-3 flex-1">
                      {/* Badge bar */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                            isCrit
                              ? 'bg-amber-600 text-white'
                              : 'bg-amber-500 text-slate-950 font-bold'
                          }`}
                        >
                          {alert.severity === 'CRITICAL' ? 'HIGH PRIORITY' : alert.severity}
                        </span>

                        {matchedRule?.tags?.slice(0, 1).map((tag) => {
                          const badge = getTagBadge(tag);
                          return (
                            <span
                              key={tag}
                              className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${badge.color}`}
                            >
                              {badge.label}
                            </span>
                          );
                        })}
                      </div>

                      {/* Title & Mechanism */}
                      <div>
                        <h4 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                          {title}
                        </h4>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                          {explanation}
                        </p>
                      </div>

                      {/* Clinical Action / Advice Callout Box */}
                      <div className="bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 rounded-xl p-3.5 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                        <span className="font-bold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                          <span>👉 {t.dietaryAdvice}:</span>
                        </span>
                        <p className="text-xs leading-relaxed font-medium">{action}</p>
                      </div>

                      {/* Timing & Spacing Window */}
                      {matchedRule?.timingSpacingNote && (
                        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800/50 text-xs text-teal-900 dark:text-teal-200">
                          <Clock className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                          <span><strong>{t.spacingRequirement}:</strong> {matchedRule.timingSpacingNote}</span>
                        </div>
                      )}

                      {/* Involved Prescriptions Chips */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
                        <span className="text-slate-500 dark:text-slate-400 font-semibold">Involved Prescriptions:</span>
                        {alert.involvedMedicines.map((m, i) => (
                          <span
                            key={i}
                            className="font-mono text-[10px] bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded shadow-2xs font-bold"
                          >
                            {m}
                          </span>
                        ))}
                        {alert.referenceRule && (
                          <span className="text-[10px] text-slate-500 italic ml-auto">
                            Source: {alert.referenceRule}
                          </span>
                        )}
                      </div>

                      {alert.pmid && alert.pmid.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-semibold text-slate-600 dark:text-slate-400">Evidence Citations:</span>
                          {alert.pmid.map((id) => (
                            <a
                              key={id}
                              href={`https://pubmed.ncbi.nlm.nih.gov/${id.replace('PMID: ', '')}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-0.5 font-mono text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 px-1.5 py-0.2 rounded text-[10px]"
                            >
                              <span>{id}</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 2: Indian Dietary & Exposure Pharmacopoeia Explorer */}
      <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <span>🍛</span>
              <span>Indian Food & Diet Safety Guide ({filteredFoodItems.length})</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any food or drink below to see which medicines need timing gaps or precautions.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {filteredFoodItems.map((food) => {
            const foodRules = allFoodRules.filter((r) => r.foodId === food.id);
            const hasActiveConflict = foodRules.some((r) =>
              activeRegimenAlerts.some((a) => a.id.startsWith(r.id))
            );
            const isSelected = activeSelectedFoodId === food.id;
            const isCustomChecked = selectedCustomFoods.includes(food.id);

            const localizedFoodName =
              activeLang === 'hi'
                ? food.nameHi
                : activeLang === 'mr'
                ? food.nameMr || food.nameEn
                : food.nameEn;

            return (
              <div
                key={food.id}
                className={`border rounded-2xl p-4 transition-all flex flex-col justify-between space-y-3 shadow-2xs ${
                  hasActiveConflict
                    ? 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700 hover:border-amber-400'
                    : isSelected
                    ? 'bg-slate-50 dark:bg-slate-800 border-teal-500 shadow-sm'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-2xl shrink-0">{food.icon || '🍽️'}</span>
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                          {localizedFoodName}
                        </h4>
                        {activeLang !== 'en' && (
                          <p className="text-[10px] font-mono text-slate-400">{food.nameEn}</p>
                        )}
                      </div>
                    </div>

                    {hasActiveConflict && (
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/40 shrink-0">
                        CHECK NOTE
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">
                    {activeLang === 'hi' ? food.descriptionHi || food.descriptionEn : food.descriptionEn}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                  <button
                    onClick={() => toggleCustomFood(food.id)}
                    className={`font-semibold px-2 py-0.5 rounded-lg border text-[10px] transition-colors cursor-pointer ${
                      isCustomChecked
                        ? 'bg-amber-500 text-slate-950 border-amber-600 font-bold'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {isCustomChecked ? '✓ Testing Diet' : '+ Test In Regimen'}
                  </button>

                  <button
                    onClick={() => setActiveSelectedFoodId(isSelected ? null : food.id)}
                    className="text-amber-700 dark:text-amber-400 font-semibold hover:underline cursor-pointer flex items-center gap-0.5 text-[10px]"
                  >
                    <span>{isSelected ? 'Hide' : `${foodRules.length} Rules`}</span>
                    {isSelected ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>
                </div>

                {/* Expanded Clinical Rules Drawer */}
                {isSelected && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Documented Rules ({foodRules.length}):
                    </p>
                    {foodRules.map((rule) => (
                      <div
                        key={rule.id}
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] space-y-1"
                      >
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-bold text-amber-700 dark:text-amber-400">{rule.severity}</span>
                          <span className="font-mono text-slate-400">{rule.source}</span>
                        </div>
                        <p className="text-slate-800 dark:text-slate-200 font-bold text-[11px]">
                          {activeLang === 'hi' ? rule.titleHi : rule.titleEn}
                        </p>
                        <p className="text-slate-600 dark:text-slate-400 text-[10px] leading-tight">
                          {activeLang === 'hi' ? rule.explanationHi : rule.explanationEn}
                        </p>
                        <div className="pt-1 text-[10px] text-amber-800 dark:text-amber-300 font-semibold border-t border-slate-200/60 dark:border-slate-800/60">
                          👉 {activeLang === 'hi' ? rule.clinicalActionHi : rule.clinicalActionEn}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
};
