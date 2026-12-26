/**
 * Salt Name Normalization, Indian/British Spelling Aliasing,
 * Pharmaceutical Ester Stripping, and Non-Mass Unit Classification.
 *
 * Bridges raw Indian catalog composition strings (e.g., "Amoxycillin",
 * "Tazobactum", "Metoprolol Succinate", "Cefpodoxime Proxetil") to
 * canonical clinical salt names used across VEDIS safety rules.
 */

export const SALT_SPELLING_ALIASES: Record<string, string> = {
  // British / Indian Pharmacopoeia spelling variants & common CSV typos
  amoxycillin: 'amoxicillin',
  amoxicilin: 'amoxicillin',
  tazobactum: 'tazobactam',
  clavulanate: 'clavulanic acid',
  potassiumclavulanate: 'clavulanic acid',
  acetaminophen: 'paracetamol',
  frusemide: 'furosemide',
  lignocaine: 'lidocaine',
  phenobarbitone: 'phenobarbital',
  oestradiol: 'estradiol',
  salbutamol: 'salbutamol',
  albuterol: 'salbutamol',
  adrenaline: 'epinephrine',
  noradrenaline: 'norepinephrine',
  cyclosporin: 'cyclosporine',
  ciclosporin: 'cyclosporine',
  cefalexin: 'cephalexin',
  cephadroxil: 'cefadroxil',
  cefradine: 'cephradine',
  metronidazol: 'metronidazole',
  pantoprazol: 'pantoprazole',
  omeprazol: 'omeprazole',
  rabeprazol: 'rabeprazole',
  esomeprazol: 'esomeprazole',
  azithromicin: 'azithromycin',
  ciprofloxacine: 'ciprofloxacin',
  levocetrizine: 'levocetirizine',
  cetrizine: 'cetirizine',
  chlorpheneramine: 'chlorpheniramine',
  chlorpheniramin: 'chlorpheniramine',
  cholecalciferol: 'vitamin d3',
  colecalciferol: 'vitamin d3',
  methylcobalamin: 'vitamin b12',
  mecobalamin: 'vitamin b12',
  cyanocobalamin: 'vitamin b12',
  pyridoxine: 'vitamin b6',
  thiamine: 'vitamin b1',
  riboflavin: 'vitamin b2',
  ascorbicacid: 'vitamin c',
  'ascorbic acid': 'vitamin c',
  'folic acid': 'folic acid',
  sulbactum: 'sulbactam',
  drotaverin: 'drotaverine',
  montelucast: 'montelukast',
  telmisartin: 'telmisartan',
  glimepirid: 'glimepiride',
  metformine: 'metformin',
  atorvastatine: 'atorvastatin',
  rosuvastatine: 'rosuvastatin',
  domperidon: 'domperidone',
  diclofenac: 'diclofenac',
  aceclofenac: 'aceclofenac',
  // Common compound aliases
  'amoxycillin + clavulanic acid': 'amoxicillin + clavulanic acid',
};

/**
 * Pharmaceutical salt/ester/hydrate suffixes stripped during canonical fallback matching.
 * Ordered from multi-word / longer suffixes to shorter ones.
 */
const ESTER_AND_SALT_SUFFIXES: string[] = [
  'potassium clavulanate',
  'dihydrochloride',
  'hydrochloride',
  'hydrobromide',
  'dipropionate',
  'monohydrate',
  'hemihydrate',
  'trihydrate',
  'dihydrate',
  'tromethamine',
  'bisulfate',
  'bisulphate',
  'phosphate',
  'propionate',
  'succinate',
  'decanoate',
  'medoxomil',
  'gluconate',
  'fumarate',
  'tartrate',
  'valerate',
  'stearate',
  'palmitate',
  'benzoate',
  'besylate',
  'besilate',
  'mesylate',
  'mesilate',
  'ascorbate',
  'carbonate',
  'sulphate',
  'sulfate',
  'proxetil',
  'disodium',
  'magnesium',
  'potassium',
  'maleate',
  'oxalate',
  'nitrate',
  'acetate',
  'furoate',
  'citrate',
  'lactate',
  'bromide',
  'chloride',
  'olamine',
  'pamoate',
  'tosylate',
  'esylate',
  'laurate',
  'calcium',
  'sodium',
  'axetil',
  'hcl',
  'usp',
  'bp',
  'ip',
];

const NON_MASS_UNIT_REGEX = /(%|w\/v|w\/w|v\/v|\biu\b|million|spores|\bcfu\b|\bml\b|units|drops|puffs|actuations)/i;

/**
 * Returns true if the unit or raw dose string represents a non-mass / concentration / biological
 * unit (such as %, IU, spores, CFU, w/v, ml) that MUST NOT be summed into a 24h mg ceiling.
 * Note: "mg/5ml" or "mcg/ml" ARE mass-per-volume liquids and are handled separately by parseCompString.
 */
export function isNonMassUnit(unit?: string, rawDose?: string): boolean {
  const combined = `${unit || ''} ${rawDose || ''}`.trim().toLowerCase();
  if (!combined) return false;
  // Mass-per-volume syrups like "30mg/5ml" or "100mcg/5ml" have an explicit mass numerator
  if (/\b\d+(?:\.\d+)?\s*(?:mg|mcg|gm|g)\s*\//i.test(combined)) {
    return false;
  }
  return NON_MASS_UNIT_REGEX.test(combined);
}

/**
 * Cleans whitespace, British spelling tokens (e.g. "sulphate" -> "sulfate"),
 * and resolves direct spelling aliases to a canonical lowercase lookup key.
 */
export function normalizeSaltKey(rawSalt: string): string {
  if (!rawSalt) return '';
  let s = rawSalt
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/\bsulphate\b/g, 'sulfate')
    .replace(/\baluminium\b/g, 'aluminum')
    .trim();

  if (SALT_SPELLING_ALIASES[s]) {
    return SALT_SPELLING_ALIASES[s];
  }

  const compact = s.replace(/[^a-z0-9]/g, '');
  if (SALT_SPELLING_ALIASES[compact]) {
    return SALT_SPELLING_ALIASES[compact];
  }

  return s;
}

/**
 * Strips trailing pharmaceutical ester/salt/hydrate descriptors
 * (e.g., "metoprolol succinate" -> "metoprolol", "cefpodoxime proxetil" -> "cefpodoxime").
 * Preserves standalone minerals/electrolytes like "calcium carbonate" when stripping would leave empty.
 */
export function stripSaltEsterSuffix(normalizedSalt: string): string {
  const base = normalizeSaltKey(normalizedSalt);
  if (!base) return '';

  // Do not strip electrolytes/minerals where the salt form IS the primary name
  if (/^(calcium|potassium|sodium|magnesium|ferrous|ferric|zinc|aluminum|aluminium)\b/.test(base)) {
    return base;
  }

  let current = base;
  let changed = true;
  while (changed) {
    changed = false;
    for (const suffix of ESTER_AND_SALT_SUFFIXES) {
      const pattern = new RegExp(`\\s+${suffix}$`, 'i');
      if (pattern.test(current)) {
        const candidate = current.replace(pattern, '').trim();
        if (candidate.length >= 3) {
          current = normalizeSaltKey(candidate);
          changed = true;
          break;
        }
      }
    }
  }

  return current;
}

/**
 * Generates ordered lookup keys from most-specific to base-molecule:
 * 1. Direct normalized salt key (with spelling alias applied)
 * 2. Ester-stripped base molecule key
 */
export function getSaltLookupKeys(rawSalt: string): string[] {
  const primary = normalizeSaltKey(rawSalt);
  if (!primary) return [];
  const stripped = stripSaltEsterSuffix(primary);
  if (stripped && stripped !== primary) {
    return [primary, stripped];
  }
  return [primary];
}

/**
 * Formats a normalized salt key back to clean Title Case if no canonical display name exists.
 */
export function toTitleCaseSalt(salt: string): string {
  return salt
    .trim()
    .split(/\s+/)
    .map((word) => {
      if (!word) return word;
      if (/^(b1|b2|b6|b12|d3|k2|ip|bp|usp|sr|xr|er)$/i.test(word)) {
        return word.toUpperCase();
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}
