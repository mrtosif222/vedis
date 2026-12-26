import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { FormulationType, FrequencyType, FoodTiming } from '../types/medicine';
import { VERIFIED_INDIAN_MEDICINES, VerifiedIndianBrand } from '../data/indianMedicines';
import { EXTENDED_INDIAN_SALT_META } from '../data/extendedSaltMeta';
import { SALT_SMILES_MAP } from '../data/saltSmiles';
import {
  getSaltLookupKeys,
  isNonMassUnit,
  normalizeSaltKey,
  toTitleCaseSalt,
} from '../utils/saltNormalizer';

// Compact tuple row: [name, priceInr, manufacturer, packSize, comp1, comp2, formCode]
type CatalogRow = [string, number, string, string, string, string, string];

interface CatalogFile {
  version: number;
  source: string;
  count: number;
  fields: string[];
  rows: CatalogRow[];
}

interface SaltClinicalMeta {
  canonical: string;
  category: VerifiedIndianBrand['category'];
  defaultFrequency: FrequencyType;
  defaultFoodTiming: FoodTiming;
  maxDailyDoseMg: number;
  janAushadhiEquivalent: string;
  indicationsEn: string;
  indicationsHi: string;
  smiles?: string;
}

interface IndexedRowSearchFields {
  nameLower: string;
  c1Lower: string;
  c2Lower: string;
  mfgLower: string;
}

const CATALOG_COMPOSITION_WARNING =
  'Catalog-only entry (2-salt schema): Verify full strip label for 3+ salt FDCs, topical concentrations, or recent CDSCO updates.';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let catalogRows: CatalogRow[] | null = null;
let catalogSource = 'A_Z_medicines_dataset_of_India.csv';
let exactBrandIndex: Map<string, number> | null = null;
let normBrandIndex: Map<string, number> | null = null;
let tokenIndex: Map<string, number[]> | null = null;
let prefix3Index: Map<string, number[]> | null = null;
let compositionKeyIndex: Map<string, number[]> | null = null;
let searchFields: IndexedRowSearchFields[] | null = null;

function buildCompSignature(c1Raw: string, c2Raw: string): string {
  const parts: string[] = [];
  for (const raw of [c1Raw, c2Raw]) {
    if (!raw || !raw.trim()) continue;
    const parsed = parseCompString(raw);
    if (!parsed) continue;
    const normSalt = normalizeSaltKey(parsed.saltName);
    const doseKey = parsed.rawDose
      ? parsed.rawDose.toLowerCase().replace(/\s+/g, '')
      : String(parsed.strengthMg || 0);
    parts.push(`${normSalt}:${doseKey}`);
  }
  parts.sort();
  return parts.join('|');
}
let saltMetaMap: Map<string, SaltClinicalMeta> | null = null;
let smilesLowerMap: Map<string, string> | null = null;

function normalizeKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function tokenizeForIndex(text: string): string[] {
  if (!text) return [];
  const rawTokens = text.toLowerCase().split(/[^a-z0-9]+/);
  const unique = new Set<string>();
  for (const t of rawTokens) {
    if (t.length >= 2) {
      unique.add(t);
    }
  }
  return Array.from(unique);
}

function buildSaltMetaMap(): Map<string, SaltClinicalMeta> {
  if (saltMetaMap) return saltMetaMap;
  saltMetaMap = new Map();
  smilesLowerMap = new Map();

  for (const [k, v] of Object.entries(SALT_SMILES_MAP)) {
    const norm = normalizeSaltKey(k);
    smilesLowerMap.set(k.toLowerCase().trim(), v);
    if (norm && !smilesLowerMap.has(norm)) {
      smilesLowerMap.set(norm, v);
    }
  }

  // 1. Primary curated tier (662 verified Indian brands)
  for (const med of VERIFIED_INDIAN_MEDICINES) {
    for (const c of med.composition) {
      const keys = getSaltLookupKeys(c.saltName);
      const smiles = c.smiles || keys.map((k) => smilesLowerMap?.get(k)).find(Boolean);
      const meta: SaltClinicalMeta = {
        canonical: c.saltName,
        category: med.category,
        defaultFrequency: med.defaultFrequency,
        defaultFoodTiming: med.defaultFoodTiming,
        maxDailyDoseMg: med.maxDailyDoseMg?.[c.saltName] ?? 2000,
        janAushadhiEquivalent: med.janAushadhiEquivalent,
        indicationsEn: med.indicationsEn,
        indicationsHi: med.indicationsHi,
        smiles,
      };
      for (const key of keys) {
        if (!saltMetaMap.has(key)) {
          saltMetaMap.set(key, meta);
        }
      }
    }
  }

  // 2. Extended high-volume Indian salt metadata (fills top missing salts)
  for (const [key, ext] of Object.entries(EXTENDED_INDIAN_SALT_META)) {
    const norm = normalizeSaltKey(key);
    if (!saltMetaMap.has(norm)) {
      saltMetaMap.set(norm, {
        ...ext,
        smiles: smilesLowerMap.get(norm),
      });
    }
  }

  return saltMetaMap;
}

function resolveSaltMeta(rawSaltName: string): {
  meta?: SaltClinicalMeta;
  smiles?: string;
  canonicalName: string;
} {
  const metaMap = buildSaltMetaMap();
  const keys = getSaltLookupKeys(rawSaltName);

  let meta: SaltClinicalMeta | undefined;
  let smiles: string | undefined;

  for (const k of keys) {
    if (!meta) meta = metaMap.get(k);
    if (!smiles) smiles = smilesLowerMap?.get(k);
    if (meta && smiles) break;
  }

  const canonicalName =
    meta?.canonical ||
    (keys.length > 0 ? toTitleCaseSalt(keys[0]) : rawSaltName.trim());

  return {
    meta,
    smiles: meta?.smiles || smiles,
    canonicalName,
  };
}

export function parseCompString(raw: string): {
  saltName: string;
  strengthMg: number;
  unit?: string;
  rawDose: string;
} | null {
  if (!raw || !raw.trim()) return null;
  const s = raw.trim();
  const match = s.match(/^([^\(]+?)\s*\(([^)]+)\)/);
  if (!match) {
    return { saltName: s, strengthMg: 0, rawDose: '' };
  }
  const saltName = match[1].replace(/\s+/g, ' ').trim();
  const rawDose = match[2].trim();
  const numMatch = rawDose.match(/([0-9]+(?:\.[0-9]+)?)/);
  const val = numMatch ? parseFloat(numMatch[1]) : 0;
  const dl = rawDose.toLowerCase();

  let strengthMg = 0;
  let unit: string | undefined;

  if (isNonMassUnit(undefined, rawDose)) {
    // Non-mass units (%, w/v, w/w, IU, million spores, CFU, ml) MUST NOT pollute strengthMg
    strengthMg = 0;
    if (dl.includes('%') || dl.includes('w/v') || dl.includes('w/w')) {
      unit = '%';
    } else if (/\biu\b/.test(dl)) {
      unit = 'IU';
    } else if (dl.includes('million') || dl.includes('spores') || dl.includes('cfu')) {
      unit = 'spores';
    } else if (/\bml\b/.test(dl)) {
      unit = 'ml';
    } else {
      unit = rawDose;
    }
  } else if (dl.includes('mcg')) {
    unit = dl.includes('/') ? rawDose.replace(/[0-9.]+\s*/g, '').trim() || 'mcg' : 'mcg';
    strengthMg = Math.round((val / 1000) * 1e6) / 1e6;
  } else if (/(?<![mc])g(?:m)?(?![a-z])/.test(dl)) {
    unit = dl.includes('/') ? rawDose.replace(/[0-9.]+\s*/g, '').trim() : undefined;
    strengthMg = Math.round(val * 1000 * 1e4) / 1e4;
  } else if (dl.includes('mg')) {
    unit = dl.includes('/') ? rawDose.replace(/[0-9.]+\s*/g, '').trim() : undefined;
    strengthMg = val;
  } else {
    strengthMg = 0;
    unit = rawDose || undefined;
  }

  return { saltName, strengthMg, unit, rawDose };
}

function mapFormCode(code: string): FormulationType {
  switch (code) {
    case 'C':
      return 'CAPSULE';
    case 'S':
      return 'SYRUP';
    case 'I':
      return 'INJECTION';
    default:
      return 'TABLET';
  }
}

function rowToVerifiedBrand(row: CatalogRow): VerifiedIndianBrand {
  const [name, priceInr, manufacturer, packSize, c1Raw, c2Raw, formCode] = row;

  const parsed1 = parseCompString(c1Raw);
  const parsed2 = parseCompString(c2Raw);

  const composition: VerifiedIndianBrand['composition'] = [];
  const maxDailyDoseMg: Record<string, number> = {};
  const genericParts: string[] = [];

  let primaryMeta: SaltClinicalMeta | undefined;

  for (const p of [parsed1, parsed2]) {
    if (!p) continue;
    const { meta, smiles, canonicalName } = resolveSaltMeta(p.saltName);
    if (!primaryMeta && meta) {
      primaryMeta = meta;
    }
    const entry: VerifiedIndianBrand['composition'][number] = {
      saltName: canonicalName,
      strengthMg: p.strengthMg,
    };
    if (p.unit) entry.unit = p.unit;
    if (p.rawDose) entry.rawDose = p.rawDose;
    if (smiles) entry.smiles = smiles;
    composition.push(entry);

    if (meta?.maxDailyDoseMg && !isNonMassUnit(p.unit, p.rawDose)) {
      maxDailyDoseMg[canonicalName] = meta.maxDailyDoseMg;
    }
    genericParts.push(p.rawDose ? `${canonicalName} ${p.rawDose}` : canonicalName);
  }

  if (composition.length === 0) {
    composition.push({ saltName: name, strengthMg: 0 });
  }

  const genericName = genericParts.length > 0 ? genericParts.join(' + ') : name;
  const isFDC = composition.length > 1;

  return {
    brandName: name,
    genericName,
    form: mapFormCode(formCode),
    isFDC,
    composition,
    maxDailyDoseMg,
    defaultFrequency: primaryMeta?.defaultFrequency || 'BD',
    defaultFoodTiming: primaryMeta?.defaultFoodTiming || 'AFTER_FOOD',
    category: primaryMeta?.category || 'Other',
    janAushadhiEquivalent:
      !isFDC && primaryMeta?.janAushadhiEquivalent
        ? primaryMeta.janAushadhiEquivalent
        : `${genericName} Generic (PMBJP)`,
    manufacturer: manufacturer || undefined,
    priceInr: priceInr > 0 ? priceInr : undefined,
    packSize: packSize || undefined,
    indicationsEn:
      primaryMeta?.indicationsEn || `Indian allopathy formulation containing ${genericName}`,
    indicationsHi:
      primaryMeta?.indicationsHi || `${genericName} युक्त भारतीय एलोपैथी दवा`,
    dataSource: 'INDIAN_CATALOG',
    compositionWarning: CATALOG_COMPOSITION_WARNING,
  };
}

function ensureLoaded(): CatalogRow[] {
  if (catalogRows !== null) return catalogRows;

  const candidatePaths = [
    path.resolve(__dirname, '../../data/indian_medicines_catalog.json.gz'),
    path.resolve(process.cwd(), 'data/indian_medicines_catalog.json.gz'),
  ];

  const filePath = candidatePaths.find((p) => fs.existsSync(p));
  if (!filePath) {
    console.warn('[VEDIS Catalog] indian_medicines_catalog.json.gz not found. Full catalog search disabled.');
    catalogRows = [];
    exactBrandIndex = new Map();
    normBrandIndex = new Map();
    tokenIndex = new Map();
    prefix3Index = new Map();
    compositionKeyIndex = new Map();
    searchFields = [];
    return catalogRows;
  }

  try {
    const startMs = Date.now();
    const compressed = fs.readFileSync(filePath);
    const jsonStr = zlib.gunzipSync(compressed).toString('utf-8');
    const parsed = JSON.parse(jsonStr) as CatalogFile;
    catalogRows = parsed.rows || [];
    catalogSource = parsed.source || catalogSource;

    exactBrandIndex = new Map();
    normBrandIndex = new Map();
    tokenIndex = new Map();
    prefix3Index = new Map();
    compositionKeyIndex = new Map();
    searchFields = new Array(catalogRows.length);

    for (let i = 0; i < catalogRows.length; i++) {
      const row = catalogRows[i];
      const name = row[0] || '';
      const nameLower = name.toLowerCase();
      const c1Lower = (row[4] || '').toLowerCase();
      const c2Lower = (row[5] || '').toLowerCase();
      const mfgLower = (row[2] || '').toLowerCase();

      searchFields[i] = { nameLower, c1Lower, c2Lower, mfgLower };

      if (nameLower && !exactBrandIndex.has(nameLower)) {
        exactBrandIndex.set(nameLower, i);
      }
      const norm = normalizeKey(nameLower);
      if (norm && !normBrandIndex.has(norm)) {
        normBrandIndex.set(norm, i);
      }

      // Exact normalized salt+strength signature index for Cheaper Same-Salt Alternatives
      const compSig = buildCompSignature(row[4] || '', row[5] || '');
      if (compSig) {
        let compBucket = compositionKeyIndex.get(compSig);
        if (!compBucket) {
          compBucket = [];
          compositionKeyIndex.set(compSig, compBucket);
        }
        compBucket.push(i);
      }

      // 3-char brand prefix bucket for fast prefix lookups
      if (nameLower.length >= 3) {
        const p3 = nameLower.slice(0, 3);
        let bucket = prefix3Index.get(p3);
        if (!bucket) {
          bucket = [];
          prefix3Index.set(p3, bucket);
        }
        bucket.push(i);
      }

      // Tokenized inverted index across brand, salts (raw + normalized), and manufacturer
      const combinedTokens = tokenizeForIndex(`${nameLower} ${c1Lower} ${c2Lower} ${mfgLower}`);
      for (const tok of combinedTokens) {
        let list = tokenIndex.get(tok);
        if (!list) {
          list = [];
          tokenIndex.set(tok, list);
        }
        list.push(i);
      }

      // Also index normalized canonical salt alias tokens (e.g. "amoxicillin" finds "Amoxycillin")
      for (const rawC of [c1Lower, c2Lower]) {
        if (!rawC) continue;
        const saltPart = rawC.split('(')[0].trim();
        if (!saltPart) continue;
        const normSalt = normalizeSaltKey(saltPart);
        if (normSalt && normSalt !== saltPart) {
          for (const tok of tokenizeForIndex(normSalt)) {
            let list = tokenIndex.get(tok);
            if (!list) {
              list = [];
              tokenIndex.set(tok, list);
            }
            if (list[list.length - 1] !== i) {
              list.push(i);
            }
          }
        }
      }
    }

    console.log(
      `[VEDIS Catalog] Loaded & indexed ${catalogRows.length.toLocaleString()} active Indian medicines (${tokenIndex.size.toLocaleString()} tokens) in ${Date.now() - startMs}ms`
    );
  } catch (err) {
    console.error('[VEDIS Catalog] Failed to load catalog:', err);
    catalogRows = [];
    exactBrandIndex = new Map();
    normBrandIndex = new Map();
    tokenIndex = new Map();
    prefix3Index = new Map();
    compositionKeyIndex = new Map();
    searchFields = [];
  }

  return catalogRows;
}

export function getCatalogStats(): {
  loaded: boolean;
  totalActiveBrands: number;
  verifiedFrontendBrands: number;
  indexedTokens: number;
  source: string;
} {
  const rows = ensureLoaded();
  return {
    loaded: rows.length > 0,
    totalActiveBrands: rows.length,
    verifiedFrontendBrands: VERIFIED_INDIAN_MEDICINES.length,
    indexedTokens: tokenIndex?.size || 0,
    source: catalogSource,
  };
}

export function findExactOrBestInCatalog(query: string): VerifiedIndianBrand | null {
  const rows = ensureLoaded();
  if (rows.length === 0) return null;

  const qLower = query.trim().toLowerCase();
  if (!qLower) return null;

  // 1. O(1) exact brand name match
  const exactIdx = exactBrandIndex?.get(qLower);
  if (exactIdx !== undefined) {
    return rowToVerifiedBrand(rows[exactIdx]);
  }

  // 2. O(1) normalized punctuation/space-insensitive match
  const qNorm = normalizeKey(qLower);
  if (qNorm.length >= 3) {
    const normIdx = normBrandIndex?.get(qNorm);
    if (normIdx !== undefined) {
      return rowToVerifiedBrand(rows[normIdx]);
    }
  }

  // 3. Fast 3-char prefix bucket scan (e.g., "Augmentin 625 Duo" -> "Augmentin 625 Duo Tablet")
  if (qLower.length >= 3 && prefix3Index && searchFields) {
    const bucket = prefix3Index.get(qLower.slice(0, 3));
    if (bucket) {
      for (const idx of bucket) {
        if (searchFields[idx].nameLower.startsWith(qLower)) {
          return rowToVerifiedBrand(rows[idx]);
        }
      }
    }
  }

  return null;
}

function intersectSortedArrays(a: number[], b: number[]): number[] {
  const out: number[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      out.push(a[i]);
      i++;
      j++;
    } else if (a[i] < b[j]) {
      i++;
    } else {
      j++;
    }
  }
  return out;
}

export function searchFullCatalog(
  query: string,
  options: { limit?: number; category?: string; excludeBrands?: Set<string> } = {}
): VerifiedIndianBrand[] {
  const rows = ensureLoaded();
  const limit = Math.min(Math.max(options.limit || 30, 1), 100);
  const q = query.trim().toLowerCase();
  if (!q || rows.length === 0 || !searchFields || !tokenIndex) return [];

  const categoryFilter =
    options.category && options.category !== 'All' ? options.category : null;

  const qTokens = tokenizeForIndex(q);
  const normalizedQuery = normalizeSaltKey(q);
  const normTokens =
    normalizedQuery !== q ? tokenizeForIndex(normalizedQuery) : [];

  // Gather candidate row indices via inverted token index & 3-char prefix bucket
  let candidateIndices: number[] | null = null;

  const lookupTokens = qTokens.length > 0 ? qTokens : normTokens;
  if (lookupTokens.length > 0) {
    const postingLists: number[][] = [];
    for (const tok of lookupTokens) {
      const exactList = tokenIndex.get(tok);
      if (exactList && exactList.length > 0) {
        postingLists.push(exactList);
      }
    }

    if (postingLists.length === lookupTokens.length && postingLists.length > 0) {
      // Sort shortest posting list first for fastest intersection
      postingLists.sort((a, b) => a.length - b.length);
      let acc = postingLists[0];
      for (let k = 1; k < postingLists.length && acc.length > 0; k++) {
        acc = intersectSortedArrays(acc, postingLists[k]);
      }
      candidateIndices = acc;
    }
  }

  // Merge prefix bucket hits for partial word typing (e.g., "augm" before full token "augmentin")
  if (q.length >= 3 && prefix3Index) {
    const pBucket = prefix3Index.get(q.slice(0, 3));
    if (pBucket && pBucket.length > 0) {
      if (!candidateIndices || candidateIndices.length === 0) {
        candidateIndices = pBucket;
      } else if (candidateIndices.length < limit * 2) {
        const merged = new Set<number>(candidateIndices);
        for (const idx of pBucket) {
          if (searchFields[idx].nameLower.startsWith(q)) {
            merged.add(idx);
            if (merged.size >= limit * 6) break;
          }
        }
        candidateIndices = Array.from(merged);
      }
    }
  }

  // Also check normalized salt alias token (e.g. searching "amoxicillin" matches "Amoxycillin")
  if ((!candidateIndices || candidateIndices.length === 0) && normTokens.length > 0) {
    const aliasList = tokenIndex.get(normTokens[0]);
    if (aliasList) {
      candidateIndices = aliasList;
    }
  }

  const exactMatches: CatalogRow[] = [];
  const prefixMatches: CatalogRow[] = [];
  const containsMatches: CatalogRow[] = [];
  const maxScanHits = limit * 5;

  const evaluateIdx = (idx: number): boolean => {
    const sf = searchFields![idx];
    const row = rows[idx];

    if (sf.nameLower === q) {
      exactMatches.push(row);
    } else if (sf.nameLower.startsWith(q)) {
      prefixMatches.push(row);
    } else if (
      sf.nameLower.includes(q) ||
      sf.c1Lower.includes(q) ||
      sf.c2Lower.includes(q) ||
      sf.mfgLower.includes(q) ||
      (normalizedQuery !== q &&
        (sf.c1Lower.includes(normalizedQuery) || sf.c2Lower.includes(normalizedQuery))) ||
      (normTokens.length > 0 &&
        (sf.c1Lower.includes(normTokens[0]) || sf.c2Lower.includes(normTokens[0])))
    ) {
      containsMatches.push(row);
    } else if (candidateIndices !== null && qTokens.length > 0) {
      // Token-matched via normalized alias index (e.g., "amoxicillin" -> "Amoxycillin")
      containsMatches.push(row);
    }

    return (
      exactMatches.length + prefixMatches.length >= limit &&
      containsMatches.length >= maxScanHits
    );
  };

  if (candidateIndices !== null && candidateIndices.length > 0) {
    for (let i = 0; i < candidateIndices.length; i++) {
      if (evaluateIdx(candidateIndices[i])) break;
    }
  } else {
    // Bounded fallback scan only for rare substring queries not starting on a token boundary
    const maxFallbackScan = Math.min(rows.length, 40000);
    for (let i = 0; i < maxFallbackScan; i++) {
      if (evaluateIdx(i)) break;
    }
  }

  const ordered = [...exactMatches, ...prefixMatches, ...containsMatches];
  const results: VerifiedIndianBrand[] = [];
  const seen = new Set<string>(options.excludeBrands ? Array.from(options.excludeBrands) : []);

  for (const row of ordered) {
    if (results.length >= limit) break;
    const key = row[0].toLowerCase();
    if (seen.has(key)) continue;

    const brand = rowToVerifiedBrand(row);
    if (categoryFilter && brand.category !== categoryFilter) {
      continue;
    }
    seen.add(key);
    results.push(brand);
  }

  return results;
}


export interface CheaperAlternativeItem {
  brandName: string;
  genericName: string;
  manufacturer?: string;
  packSize?: string;
  priceInr: number;
  savingsInr?: number;
  savingsPercent?: number;
  form: FormulationType;
}

/**
 * Finds exact same-salt + same-strength Indian brand alternatives sorted by lowest INR price.
 * Uses the pre-built compositionKeyIndex for O(1) bucket lookup across all 246,068 brands.
 */
export function findCheaperAlternatives(params: {
  brandName?: string;
  genericName?: string;
  currentPriceInr?: number;
  limit?: number;
}): {
  referencePriceInr?: number;
  compositionSignature: string;
  totalMatchingBrands: number;
  alternatives: CheaperAlternativeItem[];
} {
  const rows = ensureLoaded();
  const limit = Math.min(Math.max(params.limit || 8, 1), 25);
  if (rows.length === 0 || !compositionKeyIndex) {
    return { compositionSignature: '', totalMatchingBrands: 0, alternatives: [] };
  }

  let targetSig = '';
  let refPrice = params.currentPriceInr && params.currentPriceInr > 0 ? params.currentPriceInr : undefined;
  const excludeLower = (params.brandName || '').trim().toLowerCase();

  if (excludeLower) {
    const exactIdx = exactBrandIndex?.get(excludeLower);
    const normIdx = exactIdx ?? normBrandIndex?.get(normalizeKey(excludeLower));
    if (normIdx !== undefined) {
      const refRow = rows[normIdx];
      targetSig = buildCompSignature(refRow[4] || '', refRow[5] || '');
      if (!refPrice && refRow[1] > 0) refPrice = refRow[1];
    } else if (excludeLower.length >= 3 && prefix3Index && searchFields) {
      const pBucket = prefix3Index.get(excludeLower.slice(0, 3));
      if (pBucket) {
        for (const idx of pBucket) {
          if (searchFields[idx].nameLower.startsWith(excludeLower)) {
            const refRow = rows[idx];
            targetSig = buildCompSignature(refRow[4] || '', refRow[5] || '');
            if (!refPrice && refRow[1] > 0) refPrice = refRow[1];
            break;
          }
        }
      }
    }
  }

  if (!targetSig && params.genericName) {
    const rawParts = params.genericName.split('+').map((p) => p.trim()).filter(Boolean);
    const formatted: string[] = [];
    for (const part of rawParts.slice(0, 2)) {
      const m = part.match(/^(.+?)\s+([0-9]+(?:\.[0-9]+)?\s*(?:mg|mcg|gm|g|iu|%|ml)[^\s]*)$/i);
      if (m) {
        formatted.push(`${m[1].trim()} (${m[2].trim()})`);
      } else {
        formatted.push(part);
      }
    }
    targetSig = buildCompSignature(formatted[0] || '', formatted[1] || '');
  }

  if (!targetSig) {
    return { referencePriceInr: refPrice, compositionSignature: '', totalMatchingBrands: 0, alternatives: [] };
  }

  const bucket = compositionKeyIndex.get(targetSig) || [];
  if (bucket.length === 0) {
    return { referencePriceInr: refPrice, compositionSignature: targetSig, totalMatchingBrands: 0, alternatives: [] };
  }

  const candidates: CatalogRow[] = [];
  const seenNames = new Set<string>();
  if (excludeLower) seenNames.add(excludeLower);

  for (const idx of bucket) {
    const row = rows[idx];
    const price = row[1];
    if (!price || price <= 0) continue;
    const key = (row[0] || '').toLowerCase();
    if (!key || seenNames.has(key)) continue;
    seenNames.add(key);
    candidates.push(row);
  }

  candidates.sort((a, b) => a[1] - b[1]);

  if (!refPrice && candidates.length > 0) {
    refPrice = candidates[Math.floor(candidates.length / 2)][1];
  }

  const alternatives: CheaperAlternativeItem[] = candidates.slice(0, limit).map((row) => {
    const priceInr = Math.round(row[1] * 100) / 100;
    const savingsInr =
      refPrice && refPrice > priceInr ? Math.round((refPrice - priceInr) * 100) / 100 : undefined;
    const savingsPercent =
      refPrice && refPrice > priceInr ? Math.round(((refPrice - priceInr) / refPrice) * 100) : undefined;
    const genericName = [row[4], row[5]].filter(Boolean).join(' + ');

    return {
      brandName: row[0],
      genericName,
      manufacturer: row[2] || undefined,
      packSize: row[3] || undefined,
      priceInr,
      savingsInr,
      savingsPercent,
      form: mapFormCode(row[6]),
    };
  });

  return {
    referencePriceInr: refPrice ? Math.round(refPrice * 100) / 100 : undefined,
    compositionSignature: targetSig,
    totalMatchingBrands: bucket.length,
    alternatives,
  };
}
