import { describe, it, expect, vi } from 'vitest';
import {
  parseGS1ExpiryDate,
  parseGS1Payload,
  parseRawScan,
  validateAiMedicineResponse,
  resolveScannedBarcode,
} from '../scanResolver';

describe('scanResolver - GS1 Expiry Date Parser', () => {
  it('parses valid GS1 YYMMDD format', () => {
    const result = parseGS1ExpiryDate('261231');
    expect(result.isValid).toBe(true);
    expect(result.expiryFormatted).toBe('31 Dec 2026');
    expect(result.expiryIso).toBe('2026-12-31');
    expect(result.isExpired).toBe(false);
  });

  it('handles day 00 as last day of the given month', () => {
    // Feb 2028 is a leap year (29 days)
    const leapFeb = parseGS1ExpiryDate('280200');
    expect(leapFeb.isValid).toBe(true);
    expect(leapFeb.expiryFormatted).toBe('29 Feb 2028');
    expect(leapFeb.expiryIso).toBe('2028-02-29');

    // April has 30 days
    const apr = parseGS1ExpiryDate('260400');
    expect(apr.isValid).toBe(true);
    expect(apr.expiryFormatted).toBe('30 Apr 2026');
    expect(apr.expiryIso).toBe('2026-04-30');
  });

  it('correctly marks past dates as expired', () => {
    const expired = parseGS1ExpiryDate('220101'); // Jan 01, 2022
    expect(expired.isValid).toBe(true);
    expect(expired.isExpired).toBe(true);
  });

  it('rejects invalid dates without silent normalization (e.g. Feb 31, Month 13)', () => {
    const invalidMonth = parseGS1ExpiryDate('261301');
    expect(invalidMonth.isValid).toBe(false);

    const invalidDayFeb = parseGS1ExpiryDate('260231');
    expect(invalidDayFeb.isValid).toBe(false);

    const nonNumeric = parseGS1ExpiryDate('invalid-date');
    expect(nonNumeric.isValid).toBe(false);
  });

  it('parses standard ISO YYYY-MM-DD dates', () => {
    const iso = parseGS1ExpiryDate('2027-08-15');
    expect(iso.isValid).toBe(true);
    expect(iso.expiryFormatted).toBe('15 Aug 2027');
    expect(iso.isExpired).toBe(false);
  });
});

describe('scanResolver - GS1 Payload Parser', () => {
  it('parses parenthesized GS1 syntax with GTIN, Expiry, and Batch', () => {
    const raw = '(01)08909999000018(17)261231(10)VEDIS-DL24A';
    const parsed = parseGS1Payload(raw);
    expect(parsed.gtin).toBe('08909999000018');
    expect(parsed.expiry).toBe('261231');
    expect(parsed.batch).toBe('VEDIS-DL24A');
  });

  it('correctly isolates variable-length batch (10) when followed by serial (21)', () => {
    const raw = '(01)08909999000018(10)LOT-ABC99(17)261231(21)SN12345';
    const parsed = parseGS1Payload(raw);
    expect(parsed.gtin).toBe('08909999000018');
    expect(parsed.batch).toBe('LOT-ABC99');
    expect(parsed.expiry).toBe('261231');
  });

  it('parses unparenthesized concatenated GS1 DataMatrix string with group separators', () => {
    const raw = '01089099990000181726123110BATCH777\x1D21SN999';
    const parsed = parseGS1Payload(raw);
    expect(parsed.gtin).toBe('08909999000018');
    expect(parsed.expiry).toBe('261231');
    expect(parsed.batch).toBe('BATCH777');
  });
});

describe('scanResolver - Raw Scan Ingestion & Classification', () => {
  it('identifies JSON payloads', () => {
    const jsonStr = JSON.stringify({ brand: 'Dolo 650', batch: 'B1', expiry: '2027-01-01' });
    const parsed = parseRawScan(jsonStr);
    expect(parsed.payloadType).toBe('JSON');
    expect(parsed.brandName).toBe('Dolo 650');
    expect(parsed.batch).toBe('B1');
  });

  it('identifies EAN-13 numeric barcodes', () => {
    const parsed = parseRawScan('8909999000018');
    expect(parsed.payloadType).toBe('BARCODE_EAN');
    expect(parsed.gtin).toBe('8909999000018');
  });

  it('identifies plain text search strings', () => {
    const parsed = parseRawScan('Combiflam');
    expect(parsed.payloadType).toBe('TEXT');
    expect(parsed.brandName).toBe('Combiflam');
  });
});

describe('scanResolver - AI Medicine Response Validator', () => {
  it('validates and converts well-formed AI deconvolution response', () => {
    const rawAiData = {
      brandName: 'Augmentin 625 Duo',
      genericName: 'Amoxicillin 500mg + Clavulanic Acid 125mg',
      form: 'TABLET',
      isFDC: true,
      composition: [
        { saltName: 'Amoxicillin', strengthMg: 500 },
        { saltName: 'Clavulanic Acid', strengthMg: 125 },
      ],
      maxDailyDoseMg: { Amoxicillin: 3000, 'Clavulanic Acid': 750 },
      defaultFrequency: 'BD',
      defaultFoodTiming: 'WITH_FOOD',
      category: 'Antibacterial',
      janAushadhiEquivalent: 'Amoxicillin + Clavulanic Acid Tablets',
    };

    const validated = validateAiMedicineResponse(rawAiData);
    expect(validated).not.toBeNull();
    expect(validated?.brandName).toBe('Augmentin 625 Duo');
    expect(validated?.composition.length).toBe(2);
    expect(validated?.composition[0].strengthMg).toBe(500);
  });

  it('rejects responses with empty or missing compositions without inventing numbers', () => {
    expect(validateAiMedicineResponse({ brandName: 'TestMed', composition: [] })).toBeNull();
    expect(validateAiMedicineResponse({ brandName: 'TestMed' })).toBeNull();
  });

  it('rejects responses with zero, negative, NaN or Infinity strengths', () => {
    const invalidZero = {
      brandName: 'BadMed',
      composition: [{ saltName: 'SaltA', strengthMg: 0 }],
    };
    expect(validateAiMedicineResponse(invalidZero)).toBeNull();

    const invalidNeg = {
      brandName: 'BadMed',
      composition: [{ saltName: 'SaltA', strengthMg: -500 }],
    };
    expect(validateAiMedicineResponse(invalidNeg)).toBeNull();

    const invalidNaN = {
      brandName: 'BadMed',
      composition: [{ saltName: 'SaltA', strengthMg: 'not_a_number' }],
    };
    expect(validateAiMedicineResponse(invalidNaN)).toBeNull();
  });

  it('rejects notAMedicine payload responses', () => {
    expect(validateAiMedicineResponse({ notAMedicine: true, reason: 'unrecognized' })).toBeNull();
  });
});

describe('scanResolver - End-to-End Resolution Pipeline', () => {
  it('resolves synthetic demo barcode with DEMO_MAP provenance', async () => {
    const result = await resolveScannedBarcode('8909999000018'); // Dolo 650 Demo
    expect(result.status).toBe('RESOLVED');
    expect(result.source).toBe('DEMO_MAP');
    expect(result.brandName).toBe('Dolo 650');
    expect(result.medicine).toBeDefined();
    expect(result.medicine?.brandName).toBe('Dolo 650');
  });

  it('correctly marks expired demo barcode', async () => {
    const result = await resolveScannedBarcode('8909999000995'); // Expired Shelcal 500 Demo
    expect(result.status).toBe('RESOLVED');
    expect(result.source).toBe('DEMO_MAP');
    expect(result.isExpired).toBe(true);
  });

  it('resolves verified brand name with LOCAL_VERIFIED provenance', async () => {
    const result = await resolveScannedBarcode('Combiflam');
    expect(result.status).toBe('RESOLVED');
    expect(result.source).toBe('LOCAL_VERIFIED');
    expect(result.medicine?.brandName).toBe('Combiflam');
  });

  it('returns NOT_IN_DATABASE for unknown numeric barcode without guessing', async () => {
    const unknownBarcode = '8901234567890';
    const result = await resolveScannedBarcode(unknownBarcode);
    expect(result.status).toBe('NOT_IN_DATABASE');
    expect(result.source).toBe('NONE');
    expect(result.medicine).toBeUndefined();
    expect(result.errorMessage).toBe('Barcode not in database');
  });
});
