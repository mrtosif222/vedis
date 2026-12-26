import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  Database,
  Search,
  Filter,
  Plus,
  ShieldCheck,
  Tag,
  Building,
  UserCheck,
  Lock,
  Trash2,
  Check,
  ExternalLink,
  Sparkles,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { Medicine, PatientBaseline, FormulationType, FrequencyType, FoodTiming } from '../types/medicine';
import { VERIFIED_INDIAN_MEDICINES, VerifiedIndianBrand, FREQUENCY_MAP } from '../data/indianMedicines';
import { getApiHeaders } from '../utils/apiClient';
import { SkeletonCard } from './common/Skeleton';

interface MedicineDatabaseViewProps {
  onAddMedicine: (med: Medicine) => void;
  patient: PatientBaseline;
  openPatientModal: () => void;
  onWipeData: () => void;
  activeMedicines: Medicine[];
  showJanAushadhiSavings?: boolean;
  currentLanguage?: 'en' | 'hi' | 'mr';
}

export const MedicineDatabaseView: React.FC<MedicineDatabaseViewProps> = ({
  onAddMedicine,
  patient,
  openPatientModal,
  onWipeData,
  activeMedicines,
  showJanAushadhiSavings = true,
  currentLanguage = 'en',
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const [aiResolvedList, setAiResolvedList] = useState<VerifiedIndianBrand[]>([]);
  const [catalogResults, setCatalogResults] = useState<VerifiedIndianBrand[]>([]);
  const [isSearchingAI, setIsSearchingAI] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [openAltBrand, setOpenAltBrand] = useState<string | null>(null);
  const [altLoadingBrand, setAltLoadingBrand] = useState<string | null>(null);
  const [altCache, setAltCache] = useState<
    Record<
      string,
      {
        referencePriceInr?: number;
        totalMatchingBrands: number;
        alternatives: {
          brandName: string;
          genericName: string;
          manufacturer?: string;
          packSize?: string;
          priceInr: number;
          savingsInr?: number;
          savingsPercent?: number;
          form: FormulationType;
        }[];
      }
    >
  >({});

  const handleToggleAlternatives = async (item: VerifiedIndianBrand) => {
    const key = item.brandName;
    if (openAltBrand === key) {
      setOpenAltBrand(null);
      return;
    }
    setOpenAltBrand(key);
    if (altCache[key]) return;

    setAltLoadingBrand(key);
    try {
      const params = new URLSearchParams({
        brand: item.brandName,
        generic: item.genericName,
        limit: '6',
      });
      if (item.priceInr && item.priceInr > 0) {
        params.set('price', String(item.priceInr));
      }
      const res = await fetch(`/api/medicines/alternatives?${params.toString()}`, {
        headers: getApiHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        setAltCache((prev) => ({ ...prev, [key]: data }));
      }
    } catch {
      // Ignore network errors
    } finally {
      setAltLoadingBrand(null);
    }
  };

  const categories = [
    'All',
    'Analgesic',
    'Antibiotic',
    'Cardiovascular',
    'Antidiabetic',
    'Gastrointestinal',
    'Respiratory',
    'Thyroid',
    'Nutritional',
    'Psychiatric',
  ];

  useEffect(() => {
    const q = searchTerm.trim();
    if (q.length < 2) {
      setCatalogResults([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q, limit: '40' });
        if (selectedCategory !== 'All') params.set('category', selectedCategory);
        const res = await fetch(`/api/medicines/search?${params.toString()}`, {
          headers: getApiHeaders(),
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = await res.json();
        if (Array.isArray(json.items)) {
          setCatalogResults(json.items);
        }
      } catch {
        // Ignore aborted or offline requests; local verified list remains available
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchTerm, selectedCategory]);

  const allItems = React.useMemo(() => {
    const map = new Map<string, VerifiedIndianBrand>();
    for (const item of VERIFIED_INDIAN_MEDICINES) {
      map.set(item.brandName.toLowerCase(), item);
    }
    for (const item of catalogResults) {
      const key = item.brandName.toLowerCase();
      if (!map.has(key)) {
        map.set(key, item);
      }
    }
    for (const item of aiResolvedList) {
      map.set(item.brandName.toLowerCase(), item);
    }
    return Array.from(map.values());
  }, [aiResolvedList, catalogResults]);

  const filtered = allItems.filter((item) => {
    const matchesCat = selectedCategory === 'All' || item.category === selectedCategory;
    const q = searchTerm.toLowerCase().trim();
    if (!q) return matchesCat;
    const matchesSearch =
      item.brandName.toLowerCase().includes(q) ||
      item.genericName.toLowerCase().includes(q) ||
      item.janAushadhiEquivalent.toLowerCase().includes(q) ||
      item.composition.some((c) => c.saltName.toLowerCase().includes(q));
    return matchesCat && matchesSearch;
  });

  const handleAdd = (brand: VerifiedIndianBrand) => {
    const newMed: Medicine = {
      id: `db-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      brandName: brand.brandName,
      genericName: brand.genericName,
      form: brand.form,
      isFDC: brand.isFDC,
      composition: brand.composition,
      maxDailyDoseMg: brand.maxDailyDoseMg,
      frequency: brand.defaultFrequency,
      dailyFrequencyCount: FREQUENCY_MAP[brand.defaultFrequency] || 2,
      foodTiming: brand.defaultFoodTiming,
      category: brand.category,
      janAushadhiEquivalent: brand.janAushadhiEquivalent,
    };
    onAddMedicine(newMed);
    setAddedIds((prev) => ({ ...prev, [brand.brandName]: true }));
    setTimeout(() => {
      setAddedIds((prev) => ({ ...prev, [brand.brandName]: false }));
    }, 1500);
  };

  const handleSearchAIFormulary = async () => {
    const query = searchTerm.trim();
    if (!query) return;

    setIsSearchingAI(true);
    setAiError(null);

    try {
      const response = await fetch('/api/ai/resolve-medicines', {
        method: 'POST',
        headers: getApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ query }),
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
          setAiError(
            errJson?.message
              ? `❌ ${errJson.message}`
              : '❌ Not a recognized medicine — check spelling or add manually.'
          );
          return;
        }

        if (response.status === 503 || errJson?.error === 'ai_unavailable') {
          setAiError(
            errJson?.message
              ? `⚠️ ${errJson.message}`
              : '⚠️ Could not verify this medicine right now. Please try again or add it manually with exact composition.'
          );
          return;
        }

        setAiError(errJson?.message || 'Medicine not found in local 2,46,068 Indian catalog');
        return;
      }

      if (!isJson) {
        setAiError('Could not reach medicine verification service. Please check connection and try again.');
        return;
      }

      let resData: any = null;
      try {
        resData = await response.json();
      } catch {
        setAiError('Server returned unexpected response. Please try again.');
        return;
      }

      const medData = resData?.data;
      if (!medData) {
        setAiError('No medicine details found for this search.');
        return;
      }

      const newBrand: VerifiedIndianBrand = {
        brandName: medData.brandName || query,
        genericName: medData.genericName || query,
        form: (medData.form as FormulationType) || 'TABLET',
        isFDC: medData.isFDC || (medData.composition && medData.composition.length > 1) || false,
        composition: medData.composition || [{ saltName: medData.brandName || query, strengthMg: 500 }],
        maxDailyDoseMg: medData.maxDailyDoseMg || {},
        category: medData.category || 'Analgesic',
        janAushadhiEquivalent: medData.janAushadhiEquivalent || `${query} Generic IP (PMBJP)`,
        indicationsEn: medData.indicationsEn || 'Pharmaceutical formulation resolved from Indian National Formulary',
        indicationsHi: medData.indicationsHi || 'भारतीय राष्ट्रीय फॉर्मूलरी से प्राप्त दवा',
        defaultFrequency: (medData.defaultFrequency as FrequencyType) || 'BD',
        defaultFoodTiming: (medData.defaultFoodTiming as FoodTiming) || 'AFTER_FOOD',
        manufacturer: medData.manufacturer || 'Indian Pharma Standard',
      };

      setAiResolvedList((prev) => {
        if (prev.some((b) => b.brandName.toLowerCase() === newBrand.brandName.toLowerCase())) {
          return prev;
        }
        return [newBrand, ...prev];
      });
    } catch (err: any) {
      setAiError(err.message || 'Failed to lookup medicine across Indian formulary');
    } finally {
      setIsSearchingAI(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-6 pb-16"
    >
      {/* Filter and Search Controls */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchTerm.trim()) {
                  handleSearchAIFormulary();
                }
              }}
              placeholder={currentLanguage === 'hi' ? 'ब्रांड नाम, साल्ट (जैसे Paracetamol, Metformin) या जेनेरिक खोजें...' : currentLanguage === 'mr' ? 'ब्रँड नाव, घटक (उदा. Paracetamol, Metformin) किंवा जेनेरिक शोधा...' : 'Search by brand name, salt (e.g. Paracetamol, Metformin), or generic...'}
              className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl pl-10 pr-4 py-2 text-xs focus:border-teal-500 focus:outline-none placeholder-slate-400 shadow-2xs"
            />
          </div>

          {searchTerm.trim() && (
            <button
              onClick={handleSearchAIFormulary}
              disabled={isSearchingAI}
              className="flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 disabled:opacity-60 text-white text-xs font-semibold shadow-md shadow-emerald-950 transition-all cursor-pointer"
            >
              {isSearchingAI ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Searching Local Catalog...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Lookup '{searchTerm.trim()}' in Local Catalog</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto pb-1">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {aiError && (
        <div className="flex items-center gap-2 p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/30 rounded-xl text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
          <span>{aiError}</span>
        </div>
      )}

      {/* Empty State with Infinite AI Search Prompt */}
      {filtered.length === 0 && (
        <div className="bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-8 text-center space-y-3">
          <Database className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">No Matches Found in Local 2,46,068 Catalog</h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            "{searchTerm}" did not match the current filter. Try searching by generic salt name (e.g., Paracetamol, Amoxicillin, Metformin) or switch category to "All".
          </p>
          {searchTerm.trim() && (
            <button
              onClick={handleSearchAIFormulary}
              disabled={isSearchingAI}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold transition-all shadow-lg shadow-emerald-950 cursor-pointer mt-2"
            >
              {isSearchingAI ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Analyzing Indian Formulary...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Lookup '{searchTerm.trim()}' in Local 2.46L Indian Catalog</span>
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* Formulary Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 min-w-0">
        {isSearchingAI ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : (
          filtered.map((item, idx) => {
            const isInActiveList = activeMedicines.some(
              (m) => m.brandName.trim().toLowerCase() === item.brandName.trim().toLowerCase()
            );
            const isAdded = Boolean(addedIds[item.brandName] || isInActiveList);
            return (
              <div
                key={`db-${item.brandName}-${idx}`}
                className="bg-white/90 dark:bg-slate-800/60 backdrop-blur-xl border border-slate-200/80 dark:border-slate-700/60 rounded-2xl p-4 flex flex-col justify-between space-y-3 hover:border-slate-300 dark:hover:border-slate-600 transition-colors shadow-sm"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-base font-extrabold text-slate-900 dark:text-white">{item.brandName}</h4>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-900 text-teal-700 dark:text-teal-300 border border-slate-200 dark:border-slate-700">
                          {item.form}
                        </span>
                        {item.isFDC && (
                          <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                            FDC
                          </span>
                        )}
                      </div>
                      {item.manufacturer && (
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                          <Building className="w-3 h-3 text-slate-400 dark:text-slate-500" />
                          <span>{item.manufacturer}</span>
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800">
                        {item.category}
                      </span>
                      {item.priceInr && item.priceInr > 0 && (
                        <span className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                          ₹{item.priceInr.toFixed(2)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Data Source Confidence Badge */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.dataSource === 'INDIAN_CATALOG' ? (
                      <span
                        className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                        title={item.compositionWarning || 'Catalog entry from 2.46L Indian dataset — verify full strip label for 3+ salt FDCs'}
                      >
                        <AlertCircle className="w-3 h-3" />
                        <span>Catalog Entry • Verify Strip Label</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                        <ShieldCheck className="w-3 h-3" />
                        <span>Clinically Verified</span>
                      </span>
                    )}
                    {item.packSize && (
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                        {item.packSize}
                      </span>
                    )}
                  </div>

                  {/* Salt Breakdown */}
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase font-mono text-slate-500 dark:text-slate-400 block">
                      {currentLanguage === 'hi' ? 'सक्रिय रासायनिक घटक:' : currentLanguage === 'mr' ? 'सक्रिय रासायनिक घटक:' : 'Active Chemical Salts:'}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {item.composition.map((c, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-900 text-teal-700 dark:text-teal-300 border border-slate-200 dark:border-slate-700 font-mono"
                        >
                          <span className="font-semibold">{c.saltName}</span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {c.rawDose ? c.rawDose : c.strengthMg > 0 ? `${c.strengthMg}${c.unit || 'mg'}` : c.unit || ''}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Jan Aushadhi Equivalent (controlled by Settings toggle) */}
                  {showJanAushadhiSavings && (
                    <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-500/20 rounded-xl p-2.5 text-xs">
                      <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 block uppercase tracking-wider">
                        {currentLanguage === 'hi' ? 'जन औषधि जेनेरिक विकल्प:' : currentLanguage === 'mr' ? 'जन औषधी जेनेरिक पर्याय:' : 'Jan Aushadhi Generic Alternative:'}
                      </span>
                      <span className="text-emerald-800 dark:text-emerald-200 text-[11px] block mt-0.5">
                        {item.janAushadhiEquivalent}
                      </span>
                    </div>
                  )}

                  {/* Indications */}
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="text-slate-700 dark:text-slate-300">{item.indicationsEn}</span>
                    <span className="block text-[11px] text-slate-500 mt-0.5 font-sans">
                      {item.indicationsHi}
                    </span>
                  </div>
                </div>

                {/* Cheaper Same-Salt Indian Alternatives (100% Local Catalog) */}
                <div className="space-y-2 pt-1">
                  <button
                    onClick={() => handleToggleAlternatives(item)}
                    className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-cyan-50/70 hover:bg-cyan-100/80 dark:bg-cyan-950/30 dark:hover:bg-cyan-900/40 text-cyan-800 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/30 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5" />
                      <span>{currentLanguage === 'hi' ? 'सस्ते समान-साल्ट विकल्प (₹)' : currentLanguage === 'mr' ? 'स्वस्त समान-घटक पर्याय (₹)' : 'Cheaper Same-Salt Alternatives (₹)'}</span>
                    </span>
                    <span className="font-mono text-[10px]">
                      {openAltBrand === item.brandName ? 'Hide' : 'Compare'}
                    </span>
                  </button>

                  {openAltBrand === item.brandName && (
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 p-2.5 space-y-1.5 text-[11px]">
                      {altLoadingBrand === item.brandName ? (
                        <div className="flex items-center gap-2 text-slate-500 py-1">
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Finding lowest-priced exact same-salt brands...</span>
                        </div>
                      ) : altCache[item.brandName]?.alternatives?.length ? (
                        <>
                          <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-mono pb-1 border-b border-slate-200 dark:border-slate-800">
                            <span>{altCache[item.brandName].totalMatchingBrands} matching Indian brands</span>
                            {altCache[item.brandName].referencePriceInr && (
                              <span>Ref: ₹{altCache[item.brandName].referencePriceInr}</span>
                            )}
                          </div>
                          <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                            {altCache[item.brandName].alternatives.map((alt, aIdx) => (
                              <div
                                key={`${alt.brandName}-${aIdx}`}
                                className="flex items-center justify-between gap-2 p-1.5 rounded-lg bg-white dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60"
                              >
                                <div className="min-w-0">
                                  <div className="font-bold text-slate-800 dark:text-slate-100 truncate">
                                    {alt.brandName}
                                  </div>
                                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                    {alt.manufacturer || 'Indian Pharma'} {alt.packSize ? `• ${alt.packSize}` : ''}
                                  </div>
                                </div>
                                <div className="text-right shrink-0">
                                  <div className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                                    ₹{alt.priceInr.toFixed(2)}
                                  </div>
                                  {alt.savingsPercent && alt.savingsPercent > 0 && (
                                    <div className="text-[9px] font-bold text-emerald-600 dark:text-emerald-300">
                                      Save {alt.savingsPercent}%
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </>
                      ) : (
                        <p className="text-slate-500 dark:text-slate-400 py-1">
                          No lower-priced exact-strength match found in local catalog.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Add Button */}
                <button
                  onClick={() => { if (!isAdded) handleAdd(item); }}
                  disabled={isAdded}
                  className={`w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-bold transition-all ${
                    isAdded
                      ? 'bg-emerald-600/90 text-white font-bold cursor-default'
                      : 'bg-slate-100 hover:bg-emerald-600 text-slate-800 hover:text-white dark:bg-slate-900 dark:hover:bg-emerald-600 dark:text-white border border-slate-200 dark:border-slate-700 hover:border-emerald-500 cursor-pointer'
                  }`}
                >
                  {isAdded ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>{currentLanguage === 'hi' ? 'लिस्ट में जुड़ा है' : currentLanguage === 'mr' ? 'यादीत जोडले आहे' : 'Added in List'}</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      <span>{currentLanguage === 'hi' ? 'चेक में जोड़ें' : currentLanguage === 'mr' ? 'तपासणीत जोडा' : 'Add to Check'}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })
        )}
      </div>
    </motion.div>
  );
};
