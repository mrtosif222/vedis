// DEMO DATA ONLY.
// These example codes are intentionally synthetic and must not be presented as real product GTINs.
// Production GTIN/product-code data must come from a licensed/authorized source.

export interface DemoBarcodeEntry {
  code: string; // Synthetic GTIN-13 / EAN-13 / DataMatrix code
  brandName: string;
  category: string;
  demoBatch?: string;
  demoExpiry?: string; // YYMMDD or ISO format for demo testing
  isExpiredDemo?: boolean;
}

/**
 * Synthetic Demo GTIN/EAN to Brand Name Mapping.
 * Prefix 8909999000000 series is dedicated specifically for VEDIS synthetic demonstration.
 */
export const DEMO_BARCODE_MAP: Record<string, DemoBarcodeEntry> = {
  // Synthetic Demo Code 1: Dolo 650
  '8909999000018': {
    code: '8909999000018',
    brandName: 'Dolo 650',
    category: 'Analgesic & Antipyretic',
    demoBatch: 'VEDIS-DL24A',
    demoExpiry: '261231', // Dec 31, 2026
  },
  // Synthetic Demo Code 2: Combiflam
  '8909999000025': {
    code: '8909999000025',
    brandName: 'Combiflam',
    category: 'NSAID Combination',
    demoBatch: 'VEDIS-CB25B',
    demoExpiry: '270630', // Jun 30, 2027
  },
  // Synthetic Demo Code 3: Thyronorm 100 mcg
  '8909999000032': {
    code: '8909999000032',
    brandName: 'Thyronorm 100 mcg',
    category: 'Thyroid Hormone',
    demoBatch: 'VEDIS-TH24K',
    demoExpiry: '261015', // Oct 15, 2026
  },
  // Synthetic Demo Code 4: Ecosprin 75
  '8909999000049': {
    code: '8909999000049',
    brandName: 'Ecosprin 75',
    category: 'Antiplatelet',
    demoBatch: 'VEDIS-EC24Z',
    demoExpiry: '260820', // Aug 20, 2026
  },
  // Synthetic Demo Code 5: Pan-D
  '8909999000056': {
    code: '8909999000056',
    brandName: 'Pan-D',
    category: 'Gastrointestinal',
    demoBatch: 'VEDIS-PD25M',
    demoExpiry: '270415',
  },
  // Synthetic Demo Code 6: Augmentin 625 Duo
  '8909999000063': {
    code: '8909999000063',
    brandName: 'Augmentin 625 Duo',
    category: 'Antibacterial Penicillin',
    demoBatch: 'VEDIS-AG24R',
    demoExpiry: '261130',
  },
  // Synthetic Demo Code 7: Glycomet 500 SR
  '8909999000070': {
    code: '8909999000070',
    brandName: 'Glycomet 500 SR',
    category: 'Antidiabetic Biguanide',
    demoBatch: 'VEDIS-GL25P',
    demoExpiry: '270110',
  },
  // Synthetic Demo Code 8: EXPIRED DEMO - Shelcal 500 (Used to test expired date detection)
  '8909999000995': {
    code: '8909999000995',
    brandName: 'Shelcal 500',
    category: 'Nutritional Supplement',
    demoBatch: 'VEDIS-EXP23',
    demoExpiry: '230101', // Jan 01, 2023 - Expired
    isExpiredDemo: true,
  },
};

/**
 * Resolves a barcode string against the synthetic demo map.
 */
export function lookupDemoBarcode(rawCode: string): DemoBarcodeEntry | undefined {
  const clean = rawCode.trim().replace(/^0+/, ''); // strip leading zeros for comparison
  for (const [key, entry] of Object.entries(DEMO_BARCODE_MAP)) {
    const keyClean = key.replace(/^0+/, '');
    if (rawCode.trim() === key || clean === keyClean) {
      return entry;
    }
  }
  return undefined;
}
