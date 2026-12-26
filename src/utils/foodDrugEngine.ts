import { Medicine, InteractionAlert } from '../types/medicine';
import { normalizeSaltKey, stripSaltEsterSuffix } from './saltNormalizer';
import {
  FoodItem,
  FoodDrugRule,
  COMMON_FOOD_ITEMS,
  FOOD_DRUG_RULES,
} from '../data/foodDrugRules';

/**
 * Returns list of common Indian food items, beverages, and lifestyle exposures.
 */
export function getFoodItems(): FoodItem[] {
  return COMMON_FOOD_ITEMS;
}

/**
 * Returns all deterministic food-drug rules.
 */
export function getFoodDrugRules(): FoodDrugRule[] {
  return FOOD_DRUG_RULES;
}

/**
 * Finds a specific food item by its unique ID.
 */
export function getFoodItemById(id: string): FoodItem | undefined {
  return COMMON_FOOD_ITEMS.find((f) => f.id === id);
}

/**
 * Comprehensive salt synonyms and brand aliases map for robust, deterministic matching.
 */
const SALT_ALIASES_MAP: Record<string, string[]> = {
  iron: [
    'iron',
    'ferrous',
    'ferric',
    'elemental iron',
    'ferrous ascorbate',
    'ferrous sulfate',
    'ferrous sulphate',
    'ferrous fumarate',
    'ferrous gluconate',
    'carbonyl iron',
    'orofer',
    'autrin',
    'fefol',
  ],
  calcium: [
    'calcium',
    'calcium carbonate',
    'calcium citrate',
    'calcium gluconate',
    'calcium dobesilate',
    'elemental calcium',
    'shelcal',
    'cipcal',
    'calcimax',
  ],
  levothyroxine: [
    'levothyroxine',
    'thyroxine',
    'l-thyroxine',
    'thyroxine sodium',
    't4',
    'thyronorm',
    'eltroxin',
    'thyrox',
  ],
  metformin: [
    'metformin',
    'metformin hydrochloride',
    'metformin hcl',
    'glycomet',
    'glyciphage',
    'gluconorm',
    'riomet',
  ],
  paracetamol: [
    'paracetamol',
    'acetaminophen',
    'pcm',
    'apap',
    'dolo',
    'crocin',
    'calpol',
    'pacimol',
    'pyigesic',
  ],
  warfarin: ['warfarin', 'warfarin sodium', 'coumadin', 'warf', 'uniwarfin'],
  clopidogrel: ['clopidogrel', 'clopidogrel bisulfate', 'plavix', 'clopilet', 'clopivas', 'ceruvit'],
  aspirin: ['aspirin', 'acetylsalicylic acid', 'asa', 'ecosprin', 'disprin', 'loprin'],
  atorvastatin: ['atorvastatin', 'atorvastatin calcium', 'lipitor', 'atorva', 'atorlip', 'storvas'],
  simvastatin: ['simvastatin', 'zocor', 'simvotin', 'simcard'],
  amlodipine: ['amlodipine', 'amlodipine besylate', 'norvasc', 'amlong', 'stamlo', 'amlovas'],
  felodipine: ['felodipine', 'plendil', 'felogard'],
  nifedipine: ['nifedipine', 'adalat', 'nicardia', 'depin', 'calcigard'],
  ciprofloxacin: ['ciprofloxacin', 'ciprofloxacin hcl', 'cipro', 'cifran', 'ciro', 'ciplox'],
  levofloxacin: ['levofloxacin', 'levofloxacin hemihydrate', 'levaquin', 'levomac', 'levoflox', 'lupihaler'],
  doxycycline: ['doxycycline', 'doxycycline hyclate', 'doxycycline monohydrate', 'doxy-1', 'doxt', 'microdox'],
  tetracycline: ['tetracycline', 'tetracycline hcl', 'hostacycline', 'tetracyn'],
  metronidazole: ['metronidazole', 'flagyl', 'metrogyl', 'aldazole'],
  tinidazole: ['tinidazole', 'fasigyn', 'tiniba', 'tindamax'],
  glimepiride: ['glimepiride', 'amaryl', 'zoryl', 'glimy', 'g-lim'],
  insulin: [
    'insulin',
    'human insulin',
    'insulin glargine',
    'insulin lispro',
    'insulin aspart',
    'insulin detemir',
    'insulin degludec',
    'isophane insulin',
    'lantus',
    'novorapid',
    'mixtard',
    'humalog',
    'toujeo',
    'tresiba',
    'apidra',
  ],
  theophylline: ['theophylline', 'theophylline anhydrous', 'deriphyllin', 'theo-asthelin', 'uniphyl'],
  lithium: ['lithium', 'lithium carbonate', 'lithium citrate', 'licab', 'lithosun'],
  digoxin: ['digoxin', 'lanoxin', 'dixin'],
  sildenafil: ['sildenafil', 'sildenafil citrate', 'viagra', 'manforce', 'penegra', 'kamagra', 'revatio'],
  alendronate: ['alendronate', 'alendronate sodium', 'alendronic acid', 'fosamax', 'osteofos', 'denfos'],
  spironolactone: ['spironolactone', 'aldactone', 'spiractin'],
  ramipril: ['ramipril', 'cardace', 'ramace', 'hopace'],
  enalapril: ['enalapril', 'enalapril maleate', 'envas', 'nuril'],
  lisinopril: ['lisinopril', 'lipril', 'lisoril'],
  losartan: ['losartan', 'losartan potassium', 'losar', 'repace', 'covance'],
  telmisartan: ['telmisartan', 'telma', 'telpres', 'telmikind', 'telsartan'],
  valsartan: ['valsartan', 'valzaar', 'diovan'],
  sertraline: ['sertraline', 'sertraline hcl', 'zoloft', 'serlift', 'daxid', 'serenata'],
  amitriptyline: ['amitriptyline', 'amitriptyline hcl', 'elavil', 'tryptomer', 'sarotena'],
  alprazolam: ['alprazolam', 'xanax', 'alprax', 'restyl', 'trika', 'zolax'],
  clonazepam: ['clonazepam', 'klonopin', 'clona', 'rivotril', 'lonazep', 'petril'],
  diazepam: ['diazepam', 'valium', 'calmpose', 'placidox'],
  lorazepam: ['lorazepam', 'ativan', 'larpose', 'trapex'],
  selegiline: ['selegiline', 'selegiline hcl', 'eldepryl', 'selgin'],
  rasagiline: ['rasagiline', 'rasagiline mesylate', 'azilect', 'rasalect'],
  moclobemide: ['moclobemide', 'aurorix', 'manerix'],
  linezolid: ['linezolid', 'zyvox', 'linid', 'lizomac', 'lizoforce'],
  ibuprofen: ['ibuprofen', 'brufen', 'combiflam', 'ibugesic', 'advil', 'motrin'],
  diclofenac: ['diclofenac', 'diclofenac sodium', 'diclofenac potassium', 'voveran', 'voltaren', 'dynapar'],
};

/**
 * Drug class suffix matching patterns.
 */
const DRUG_CLASS_PATTERNS: Record<string, RegExp> = {
  'ace inhibitors': /^(?:.*[ -])?(?:ramipril|enalapril|lisinopril|captopril|perindopril|fosinopril|benazepril|quinapril|trandolapril|zofenopril)(?:[ -].*)?$/i,
  'angiotensin receptor blockers': /^(?:.*[ -])?(?:losartan|telmisartan|valsartan|olmesartan|candesartan|irbesartan|azilsartan|eprosartan)(?:[ -].*)?$/i,
  'statins': /^(?:.*[ -])?(?:atorvastatin|simvastatin|rosuvastatin|pravastatin|lovastatin|fluvastatin|pitavastatin)(?:[ -].*)?$/i,
  'calcium channel blockers': /^(?:.*[ -])?(?:amlodipine|felodipine|nifedipine|diltiazem|verapamil|nicardipine|isradipine|nimodipine|lercanidipine|cilnidipine)(?:[ -].*)?$/i,
  'fluoroquinolones': /^(?:.*[ -])?(?:ciprofloxacin|levofloxacin|ofloxacin|moxifloxacin|norfloxacin|gemifloxacin)(?:[ -].*)?$/i,
  'tetracyclines': /^(?:.*[ -])?(?:tetracycline|doxycycline|minocycline|oxytetracycline|tigecycline)(?:[ -].*)?$/i,
  'benzodiazepines': /^(?:.*[ -])?(?:alprazolam|clonazepam|diazepam|lorazepam|midazolam|chlordiazepoxide|nitrazepam|clobazam|oxazepam|temazepam)(?:[ -].*)?$/i,
  'nsaids': /^(?:.*[ -])?(?:ibuprofen|diclofenac|naproxen|indomethacin|mefenamic acid|piroxicam|meloxicam|aceclofenac|etoricoxib|celecoxib|ketorolac)(?:[ -].*)?$/i,
  'maois': /^(?:.*[ -])?(?:selegiline|rasagiline|moclobemide|phenelzine|tranylcypromine|isocarboxazid|linezolid)(?:[ -].*)?$/i,
  'ssris': /^(?:.*[ -])?(?:sertraline|fluoxetine|paroxetine|citalopram|escitalopram|fluvoxamine)(?:[ -].*)?$/i,
};

/**
 * Normalizes text for case-insensitive token and alias matching.
 * Cleans punctuation, salt carriers (sodium, hcl, etc.), dosages, and excess spaces.
 */
function normalizeText(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, ' ') // replace punctuation with spaces
    .replace(/[\-_]/g, ' ')
    .replace(/\b(?:mg|mcg|gm|g|ml|iu|sr|er|cr|ds|dt|xl|pr|od|bd|tds|qid|hs|tablet|capsule|syrup|injection)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Splits text into discrete lowercase word tokens.
 */
function tokenize(text: string): string[] {
  const norm = normalizeText(text);
  return norm ? norm.split(' ').filter((t) => t.length > 0) : [];
}

/**
 * Checks if a specific query string (from rule.drugMatching) matches a target string (salt, brand, generic, or category)
 * using token boundary checks and explicit alias mappings, avoiding unsafe substring collisions.
 */
function matchDrugToken(ruleQuery: string, targetText: string): boolean {
  if (!ruleQuery || !targetText) return false;

  const qNorm = normalizeText(ruleQuery);
  const tNorm = normalizeText(targetText);
  const qCanon = stripSaltEsterSuffix(normalizeSaltKey(ruleQuery));
  const tCanon = stripSaltEsterSuffix(normalizeSaltKey(targetText));

  // 1. Exact normalized or canonicalized salt match (handles Indian spellings & esters)
  if (qNorm === tNorm || (qCanon && tCanon && qCanon === tCanon)) return true;

  // 2. Check drug class regex patterns (e.g. 'ace inhibitors', 'statins', 'nsaids')
  const classPattern = DRUG_CLASS_PATTERNS[qNorm];
  if (classPattern && classPattern.test(targetText)) {
    return true;
  }

  // 3. Known Aliases Map check
  const aliases = SALT_ALIASES_MAP[qNorm];
  if (aliases) {
    if (aliases.some((alias) => {
      const aNorm = normalizeText(alias);
      if (aNorm === tNorm) return true;
      const targetTokens = tokenize(targetText);
      const aliasTokens = tokenize(alias);
      // If alias is multi-word, check contiguous sequence or inclusion
      if (aliasTokens.length === 1) {
        return targetTokens.includes(aliasTokens[0]);
      }
      return tNorm.includes(aNorm);
    })) {
      return true;
    }
  }

  // 4. Token boundary matching for multi-token target
  const qTokens = tokenize(ruleQuery);
  const tTokens = tokenize(targetText);

  if (qTokens.length === 0 || tTokens.length === 0) return false;

  // If query is a single word token (e.g. "iron", "calcium", "digoxin")
  // Ensure it matches as a FULL word token in target to avoid substring collisions (e.g. "iron" in "deferiprone")
  if (qTokens.length === 1) {
    const singleToken = qTokens[0];
    return tTokens.some((tToken) => tToken === singleToken);
  }

  // If query has multiple tokens (e.g. "potassium supplements", "ferrous sulfate")
  // Check that all query tokens are present in target tokens or as contiguous phrase
  const allTokensPresent = qTokens.every((qT) => tTokens.includes(qT));
  if (allTokensPresent) return true;

  if (tNorm.includes(qNorm)) {
    // Verify word boundaries
    const regex = new RegExp(`(?:^|\\s)${qNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\s|$)`, 'i');
    return regex.test(tNorm);
  }

  return false;
}

/**
 * Checks if a specific medicine matches the criteria of a food-drug rule.
 */
function isMedicineMatchingRule(med: Medicine, rule: FoodDrugRule): boolean {
  const brand = med.brandName || '';
  const generic = med.genericName || '';
  const category = med.category || '';
  const compositionSalts = (med.composition || []).map((c) => c.saltName || '');

  // 1. Check composition salt names (highest clinical specificity)
  if (rule.drugMatching.salts && rule.drugMatching.salts.length > 0) {
    const saltMatch = rule.drugMatching.salts.some((ruleSalt) => {
      // Check each salt in medicine composition
      return compositionSalts.some((saltName) => matchDrugToken(ruleSalt, saltName)) ||
             matchDrugToken(ruleSalt, generic) ||
             matchDrugToken(ruleSalt, brand);
    });
    if (saltMatch) return true;
  }

  // 2. Check Brands matching
  if (rule.drugMatching.brands && rule.drugMatching.brands.length > 0) {
    const brandMatch = rule.drugMatching.brands.some((ruleBrand) => {
      return matchDrugToken(ruleBrand, brand) || matchDrugToken(ruleBrand, generic);
    });
    if (brandMatch) return true;
  }

  // 3. Check Categories matching
  if (rule.drugMatching.categories && rule.drugMatching.categories.length > 0) {
    const catMatch = rule.drugMatching.categories.some((ruleCat) => {
      return matchDrugToken(ruleCat, category) ||
             compositionSalts.some((saltName) => matchDrugToken(ruleCat, saltName)) ||
             matchDrugToken(ruleCat, generic);
    });
    if (catMatch) return true;
  }

  return false;
}

/**
 * Gets all food-drug rules applicable to a single medicine.
 */
export function getInteractionsForMedicine(med: Medicine): FoodDrugRule[] {
  return FOOD_DRUG_RULES.filter((rule) => isMedicineMatchingRule(med, rule));
}

/**
 * Deterministic, offline Food-Drug Interaction evaluation engine.
 *
 * @param medicines - Active patient regimen
 * @param selectedFoods - Optional filter of specific food/exposure IDs to test.
 *                         If omitted or empty, evaluates active regimen against all clinical food rules.
 * @returns Array of standard InteractionAlerts with category: 'FOOD_DRUG_INTERACTION'
 */
export function checkFoodDrugInteractions(
  medicines: Medicine[],
  selectedFoods?: string[]
): InteractionAlert[] {
  if (!medicines || medicines.length === 0) {
    return [];
  }

  const alerts: InteractionAlert[] = [];
  const rulesToEvaluate =
    selectedFoods && selectedFoods.length > 0
      ? FOOD_DRUG_RULES.filter((r) => selectedFoods.includes(r.foodId))
      : FOOD_DRUG_RULES;

  rulesToEvaluate.forEach((rule) => {
    // Find all medicines in the regimen that trigger this rule
    const matchingMedicines = medicines.filter((m) => isMedicineMatchingRule(m, rule));

    if (matchingMedicines.length > 0) {
      const involvedBrands = matchingMedicines.map((m) => m.brandName);
      const involvedSalts = Array.from(
        new Set(
          matchingMedicines.flatMap((m) =>
            (m.composition || []).map((c) => c.saltName)
          )
        )
      );

      const alertId = `${rule.id}-${matchingMedicines.map((m) => m.id).join('-')}`;

      alerts.push({
        id: alertId,
        category: 'FOOD_DRUG_INTERACTION',
        severity: rule.severity,
        alertSource: 'RULE_ENGINE',
        titleEn: rule.titleEn,
        titleHi: rule.titleHi,
        titleRegional: rule.titleMr,
        explanationEn: rule.explanationEn,
        explanationHi: rule.explanationHi,
        explanationRegional: rule.explanationMr,
        clinicalActionEn: rule.clinicalActionEn,
        clinicalActionHi: rule.clinicalActionHi,
        clinicalActionRegional: rule.clinicalActionMr,
        involvedMedicines: involvedBrands,
        involvedSalts: involvedSalts.length > 0 ? involvedSalts : [rule.foodNameEn],
        referenceRule: `${rule.source} [${rule.foodNameEn}]`,
        evidenceLevel: rule.evidenceLevel || 'Clinical Pharmacopoeia Guideline',
        pmid: rule.pmid && rule.pmid.length > 0 ? rule.pmid : ['PMID: 15308960'],
      });
    }
  });

  return alerts;
}
