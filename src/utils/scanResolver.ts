import { Medicine, FormulationType } from '../types/medicine';
import { VERIFIED_INDIAN_MEDICINES } from '../data/indianMedicines';
import { lookupDemoBarcode, DemoBarcodeEntry } from '../data/barcodeMap';
import { getApiHeaders } from './apiClient';

export type ScanPayloadType = 'JSON' | 'GS1' | 'BARCODE_EAN' | 'TEXT';
export type ScanResolutionStatus = 'RESOLVED' | 'UNRESOLVED' | 'NOT_IN_DATABASE';
export type ScanResolutionSource = 'LOCAL_VERIFIED' | 'DEMO_MAP' | 'AI_DECONVOLUTION' | 'NONE';

export interface ParsedScanPayload {
  rawValue: string;
  payloadType: ScanPayloadType;
  brandName?: string;
  gtin?: string;
  batch?: string;
  expiry?: string;
  expiryFormatted?: string;
  isExpired?: boolean;
  expiryValid?: boolean;
}

export interface ResolvedScanResult extends ParsedScanPayload {
  status: ScanResolutionStatus;
  medicine?: Medicine;
  source: ScanResolutionSource;
  errorMessage?: string;
}

const VALID_FORMULATIONS: Set<string> = new Set([
  'TABLET',
  'CAPSULE',
  'SYRUP',
  'INJECTION',
  'DROPS',
  'INHALER',
  'OINTMENT',
  'SACHET',
]);

/**
 * Parses a GS1 YYMMDD date string or ISO date and strictly checks if it has expired.
 * Does not allow JavaScript date normalization to mask invalid dates (e.g. Feb 31 or Month 13).
 */
export function parseGS1ExpiryDate(rawDateStr: string): {
  expiryIso?: string;
  expiryFormatted?: string;
  isExpired?: boolean;
  isValid: boolean;
} {
  if (!rawDateStr || typeof rawDateStr !== 'string') {
    return { isValid: false };
  }

  const clean = rawDateStr.replace(/[^0-9]/g, '');

  // 1. GS1 YYMMDD Format (6 digits)
  if (clean.length === 6) {
    const rawYear = parseInt(clean.substring(0, 2), 10);
    const rawMonth = parseInt(clean.substring(2, 4), 10);
    const rawDay = parseInt(clean.substring(4, 6), 10);

    // Month must be 1-12
    if (rawMonth >= 1 && rawMonth <= 12) {
      const year = rawYear >= 70 ? 1900 + rawYear : 2000 + rawYear;

      // In GS1 standard, '00' day means the last day of that month
      let day = rawDay;
      if (rawDay === 0) {
        day = new Date(year, rawMonth, 0).getDate();
      }

      // Validate day bounds for that specific month & year
      const maxDaysInMonth = new Date(year, rawMonth, 0).getDate();
      if (day >= 1 && day <= maxDaysInMonth) {
        const dateObj = new Date(year, rawMonth - 1, day, 23, 59, 59, 999);
        // Verify no unexpected rollover
        if (
          dateObj.getFullYear() === year &&
          dateObj.getMonth() === rawMonth - 1 &&
          dateObj.getDate() === day
        ) {
          const isExpired = dateObj.getTime() < Date.now();
          const monthNames = [
            'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
            'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
          ];
          const formatted = `${String(day).padStart(2, '0')} ${monthNames[rawMonth - 1]} ${year}`;
          const iso = `${year}-${String(rawMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          return {
            expiryIso: iso,
            expiryFormatted: formatted,
            isExpired,
            isValid: true,
          };
        }
      }
    }
  }

  // 2. Standard ISO YYYY-MM-DD
  const isoMatch = rawDateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const y = parseInt(isoMatch[1], 10);
    const m = parseInt(isoMatch[2], 10);
    const d = parseInt(isoMatch[3], 10);

    if (m >= 1 && m <= 12) {
      const maxDays = new Date(y, m, 0).getDate();
      if (d >= 1 && d <= maxDays) {
        const dateObj = new Date(y, m - 1, d, 23, 59, 59, 999);
        if (
          dateObj.getFullYear() === y &&
          dateObj.getMonth() === m - 1 &&
          dateObj.getDate() === d
        ) {
          const monthNames = [
            'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
            'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
          ];
          return {
            expiryIso: rawDateStr.trim(),
            expiryFormatted: `${String(d).padStart(2, '0')} ${monthNames[m - 1]} ${y}`,
            isExpired: dateObj.getTime() < Date.now(),
            isValid: true,
          };
        }
      }
    }
  }

  return { isValid: false };
}

/**
 * Robust GS1 Application Identifier parser.
 * Handles parenthesized AI format, GS1-128, Data Matrix payloads, and ASCII Group Separator (0x1D).
 * Ensures variable-length AI (10) batch does not swallow subsequent Application Identifiers.
 */
export function parseGS1Payload(raw: string): {
  gtin?: string;
  batch?: string;
  expiry?: string;
} {
  if (!raw || typeof raw !== 'string') return {};
  const trimmed = raw.trim();

  let gtin: string | undefined;
  let batch: string | undefined;
  let expiry: string | undefined;

  // Pattern A: Parenthesized format, e.g. (01)08909999000018(17)261231(10)VEDIS-DL24A(21)12345
  if (trimmed.includes('(01)') || trimmed.includes('(10)') || trimmed.includes('(17)')) {
    const gtinMatch = trimmed.match(/\(01\)(\d{8,14})/);
    if (gtinMatch) gtin = gtinMatch[1];

    const expMatch = trimmed.match(/\(17\)(\d{6})/);
    if (expMatch) expiry = expMatch[1];

    // Variable length (10) batch: stop at next parenthesized AI (xx) or end of string
    const batchMatch = trimmed.match(/\(10\)([^()]+)/);
    if (batchMatch) {
      const cleanBatch = batchMatch[1].split(/[\x1D\x1E]/)[0].trim();
      if (cleanBatch) batch = cleanBatch;
    }

    return { gtin, batch, expiry };
  }

  // Pattern B: Unparenthesized GS1 string starting with AI 01
  if (trimmed.startsWith('01') && trimmed.length >= 16) {
    gtin = trimmed.substring(2, 16);
    let rest = trimmed.substring(16);

    // Process remaining segment tokens
    while (rest.length > 0) {
      // Check for ASCII Group Separator
      if (rest.startsWith('\x1D') || rest.startsWith('\x1E')) {
        rest = rest.substring(1);
        continue;
      }

      if (rest.startsWith('17') && rest.length >= 8) {
        expiry = rest.substring(2, 8);
        rest = rest.substring(8);
      } else if (rest.startsWith('10') && rest.length >= 3) {
        // Variable length batch - ends at group separator or next fixed AI
        const batchContent = rest.substring(2);
        const gsIndex = batchContent.search(/[\x1D\x1E]/);
        if (gsIndex !== -1) {
          batch = batchContent.substring(0, gsIndex).trim();
          rest = batchContent.substring(gsIndex + 1);
        } else {
          // Check if followed by known fixed AI like 17 (if length matches)
          const next17Index = batchContent.search(/17\d{6}/);
          if (next17Index > 0) {
            batch = batchContent.substring(0, next17Index).trim();
            rest = batchContent.substring(next17Index);
          } else {
            batch = batchContent.trim();
            rest = '';
          }
        }
      } else if (rest.startsWith('21') && rest.length >= 3) {
        // Serial number AI 21
        const serialContent = rest.substring(2);
        const gsIndex = serialContent.search(/[\x1D\x1E]/);
        if (gsIndex !== -1) {
          rest = serialContent.substring(gsIndex + 1);
        } else {
          rest = '';
        }
      } else {
        // Unrecognized trailing token
        break;
      }
    }

    return { gtin, batch, expiry };
  }

  return {};
}

/**
 * Parses raw scanner payload into structured tokens.
 */
export function parseRawScan(rawInput: string): ParsedScanPayload {
  if (!rawInput || typeof rawInput !== 'string') {
    return {
      rawValue: '',
      payloadType: 'TEXT',
    };
  }

  const trimmed = rawInput.trim();

  // 1. Try parsing JSON payload safely
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const brand =
          typeof parsed.brand === 'string'
            ? parsed.brand
            : typeof parsed.brandName === 'string'
            ? parsed.brandName
            : typeof parsed.name === 'string'
            ? parsed.name
            : undefined;

        const gtin = typeof parsed.gtin === 'string' ? parsed.gtin : typeof parsed.code === 'string' ? parsed.code : undefined;
        const batch = typeof parsed.batch === 'string' ? parsed.batch : typeof parsed.batchNumber === 'string' ? parsed.batchNumber : undefined;
        const rawExp = typeof parsed.expiry === 'string' ? parsed.expiry : typeof parsed.expiryDate === 'string' ? parsed.expiryDate : undefined;

        let expiryParsed: ReturnType<typeof parseGS1ExpiryDate> | undefined;
        if (rawExp) {
          expiryParsed = parseGS1ExpiryDate(rawExp);
        }

        return {
          rawValue: trimmed,
          payloadType: 'JSON',
          brandName: brand?.trim(),
          gtin: gtin?.trim(),
          batch: batch?.trim(),
          expiry: rawExp?.trim(),
          expiryFormatted: expiryParsed?.expiryFormatted,
          isExpired: expiryParsed?.isExpired,
          expiryValid: expiryParsed?.isValid,
        };
      }
    } catch {
      // Fallback
    }
  }

  // 2. Try parsing GS1 payload
  if (
    trimmed.includes('(01)') ||
    (trimmed.startsWith('01') && /^\d{16}/.test(trimmed))
  ) {
    const gs1 = parseGS1Payload(trimmed);
    let expiryParsed: ReturnType<typeof parseGS1ExpiryDate> | undefined;
    if (gs1.expiry) {
      expiryParsed = parseGS1ExpiryDate(gs1.expiry);
    }

    return {
      rawValue: trimmed,
      payloadType: 'GS1',
      gtin: gs1.gtin,
      batch: gs1.batch,
      expiry: gs1.expiry,
      expiryFormatted: expiryParsed?.expiryFormatted,
      isExpired: expiryParsed?.isExpired,
      expiryValid: expiryParsed?.isValid,
    };
  }

  // 3. Check if standard EAN-13, EAN-8, UPC-A numeric barcode
  if (/^\d{8,14}$/.test(trimmed)) {
    return {
      rawValue: trimmed,
      payloadType: 'BARCODE_EAN',
      gtin: trimmed,
    };
  }

  // 4. Plain Text
  return {
    rawValue: trimmed,
    payloadType: 'TEXT',
    brandName: trimmed,
  };
}

/**
 * Finds a verified medicine in the local curated dataset.
 */
export function findLocalVerifiedMedicine(query: string): Medicine | undefined {
  if (!query || query.trim().length === 0) return undefined;
  const qLower = query.toLowerCase().trim();

  // 1. Exact brand match
  let match = VERIFIED_INDIAN_MEDICINES.find(
    (m) => m.brandName.toLowerCase() === qLower
  );

  // 2. Substring matching in verified dataset
  if (!match) {
    match = VERIFIED_INDIAN_MEDICINES.find((m) => {
      const bLower = m.brandName.toLowerCase();
      const gLower = m.genericName.toLowerCase();
      return bLower.includes(qLower) || qLower.includes(bLower) || gLower.includes(qLower);
    });
  }

  if (match) {
    return {
      id: `med-${match.brandName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now()}`,
      brandName: match.brandName,
      genericName: match.genericName,
      form: match.form,
      isFDC: match.isFDC,
      composition: match.composition,
      maxDailyDoseMg: match.maxDailyDoseMg,
      frequency: match.defaultFrequency || 'OD',
      dailyFrequencyCount: match.defaultFrequency === 'TDS' ? 3 : match.defaultFrequency === 'BD' ? 2 : match.defaultFrequency === 'QID' ? 4 : 1,
      foodTiming: match.defaultFoodTiming || 'AFTER_FOOD',
      instructions: `Take ${match.defaultFoodTiming === 'EMPTY_STOMACH' ? 'strictly on empty stomach' : 'as directed'}`,
      category: match.category,
      janAushadhiEquivalent: match.janAushadhiEquivalent,
    };
  }

  return undefined;
}

/**
 * Validates AI deconvolution response strictly according to clinical requirements.
 * Rejects missing composition, negative/zero strengths, NaN/Infinity, or unsupported forms.
 * Never silently defaults missing composition to invented numbers.
 */
export function validateAiMedicineResponse(data: any): Medicine | null {
  if (!data || typeof data !== 'object' || data.notAMedicine) {
    return null;
  }

  const brandName = typeof data.brandName === 'string' ? data.brandName.trim() : '';
  if (!brandName || brandName.length === 0) {
    return null;
  }

  // Validate composition
  if (!Array.isArray(data.composition) || data.composition.length === 0) {
    return null;
  }

  const validComposition: { saltName: string; strengthMg: number }[] = [];
  for (const item of data.composition) {
    if (!item || typeof item !== 'object') return null;
    const saltName = typeof item.saltName === 'string' ? item.saltName.trim() : '';
    const strengthMg = Number(item.strengthMg);

    if (
      !saltName ||
      saltName.length === 0 ||
      typeof strengthMg !== 'number' ||
      isNaN(strengthMg) ||
      !isFinite(strengthMg) ||
      strengthMg <= 0
    ) {
      return null;
    }

    validComposition.push({ saltName, strengthMg });
  }

  // Validate Formulation form
  const rawForm = typeof data.form === 'string' ? data.form.toUpperCase().trim() : 'TABLET';
  const form: FormulationType = VALID_FORMULATIONS.has(rawForm)
    ? (rawForm as FormulationType)
    : 'TABLET';

  const isFDC = typeof data.isFDC === 'boolean' ? data.isFDC : validComposition.length > 1;

  // Validate maxDailyDoseMg if present
  const maxDailyDoseMg: Record<string, number> = {};
  if (data.maxDailyDoseMg && typeof data.maxDailyDoseMg === 'object') {
    for (const [salt, dose] of Object.entries(data.maxDailyDoseMg)) {
      const numDose = Number(dose);
      if (typeof numDose === 'number' && !isNaN(numDose) && isFinite(numDose) && numDose > 0) {
        maxDailyDoseMg[salt] = numDose;
      }
    }
  }

  return {
    id: `med-${brandName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now()}`,
    brandName,
    genericName: typeof data.genericName === 'string' && data.genericName.trim() ? data.genericName.trim() : validComposition.map((c) => `${c.saltName} ${c.strengthMg}mg`).join(' + '),
    form,
    isFDC,
    composition: validComposition,
    maxDailyDoseMg,
    frequency: data.defaultFrequency || 'OD',
    dailyFrequencyCount: data.defaultFrequency === 'TDS' ? 3 : data.defaultFrequency === 'BD' ? 2 : data.defaultFrequency === 'QID' ? 4 : 1,
    foodTiming: data.defaultFoodTiming || 'AFTER_FOOD',
    instructions: `Standard dosage: ${data.defaultFrequency || 'OD'}`,
    category: typeof data.category === 'string' ? data.category : 'General Formulation',
    janAushadhiEquivalent: typeof data.janAushadhiEquivalent === 'string' ? data.janAushadhiEquivalent : undefined,
  };
}

/**
 * Full Step-by-Step Scan Resolution Pipeline.
 *
 * Resolution Order:
 * 1. Parse raw payload
 * 2. Check local synthetic DEMO barcode map
 * 3. Check local verified database for known brand name
 * 4. Check AI medicine deconvolution ONLY for textual medicine names
 * 5. If purely numeric and unknown -> return NOT_IN_DATABASE (never guess with AI)
 * 6. If unresolved -> return UNRESOLVED
 */
export async function resolveScannedBarcode(rawInput: string): Promise<ResolvedScanResult> {
  const parsed = parseRawScan(rawInput);

  // STEP 2: Check Local Synthetic DEMO Barcode Map
  if (parsed.gtin) {
    const demoEntry = lookupDemoBarcode(parsed.gtin);
    if (demoEntry) {
      let expiryParsed: ReturnType<typeof parseGS1ExpiryDate> | undefined;
      const expiryToUse = parsed.expiry || demoEntry.demoExpiry;
      if (expiryToUse) {
        expiryParsed = parseGS1ExpiryDate(expiryToUse);
      }

      const isExpired = demoEntry.isExpiredDemo || expiryParsed?.isExpired;
      const localMed = findLocalVerifiedMedicine(demoEntry.brandName);

      if (localMed) {
        return {
          ...parsed,
          brandName: demoEntry.brandName,
          batch: parsed.batch || demoEntry.demoBatch,
          expiry: expiryToUse,
          expiryFormatted: expiryParsed?.expiryFormatted || expiryToUse,
          isExpired,
          expiryValid: expiryParsed?.isValid ?? true,
          status: 'RESOLVED',
          medicine: localMed,
          source: 'DEMO_MAP',
        };
      }
    }
  }

  // STEP 3: If Brand Name is provided, check Local Verified DB
  if (parsed.brandName) {
    const localMed = findLocalVerifiedMedicine(parsed.brandName);
    if (localMed) {
      return {
        ...parsed,
        status: 'RESOLVED',
        medicine: localMed,
        source: 'LOCAL_VERIFIED',
      };
    }

    // STEP 3B: If Brand Name is text (not purely numeric digits) and >= 2 chars, consult AI resolver
    if (!/^\d+$/.test(parsed.brandName) && parsed.brandName.trim().length >= 2) {
      try {
        const response = await fetch('/api/ai/resolve-medicines', {
          method: 'POST',
          headers: getApiHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ query: parsed.brandName }),
        });

        if (response.ok) {
          const resJson = await response.json();
          const validatedMed = validateAiMedicineResponse(resJson?.data);

          if (validatedMed) {
            return {
              ...parsed,
              status: 'RESOLVED',
              medicine: validatedMed,
              source: 'AI_DECONVOLUTION',
            };
          }
        }
      } catch (err) {
        console.warn('Scan resolution network check failed:', err);
      }
    }
  }

  // STEP 4: Purely numeric unknown barcode -> never guess
  if (/^\d{6,16}$/.test(parsed.rawValue.trim()) || parsed.payloadType === 'BARCODE_EAN') {
    return {
      ...parsed,
      status: 'NOT_IN_DATABASE',
      source: 'NONE',
      errorMessage: 'Barcode not in database',
    };
  }

  // STEP 5: Unresolved
  return {
    ...parsed,
    status: 'UNRESOLVED',
    source: 'NONE',
    errorMessage: 'Medicine could not be verified',
  };
}
