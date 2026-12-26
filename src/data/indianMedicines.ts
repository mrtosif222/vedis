// NOTE: This dataset should be reviewed by a licensed pharmacist before production use, since it directly drives dosage-safety calculations.

import { FrequencyType, FoodTiming } from '../types/medicine';
import { VerifiedIndianBrand } from './types';
import { ANALGESIC_MEDICINES } from './medicines/analgesics';
import { ANTIBIOTIC_MEDICINES } from './medicines/antibiotics';
import { GASTROINTESTINAL_MEDICINES } from './medicines/gastrointestinal';
import { CARDIOVASCULAR_MEDICINES } from './medicines/cardiovascular';
import { ANTIDIABETIC_MEDICINES } from './medicines/antidiabetic';
import { RESPIRATORY_MEDICINES } from './medicines/respiratory';
import { NUTRITIONAL_AND_THYROID_MEDICINES } from './medicines/nutritionalAndThyroid';
import { PSYCHIATRIC_AND_NEURO_MEDICINES } from './medicines/psychiatricAndNeuro';

export type { VerifiedIndianBrand };

/**
 * Curated repository of 175+ of the most commonly prescribed pharmaceutical formulations in India.
 * Includes Indian Pharmacopoeia / CDSCO standard compositions, Jan Aushadhi generic equivalents,
 * and conservative adult 24-hour maximum safe dosage ceilings for pharmacovigilance calculations.
 */
export const VERIFIED_INDIAN_MEDICINES: VerifiedIndianBrand[] = [
  ...ANALGESIC_MEDICINES,
  ...ANTIBIOTIC_MEDICINES,
  ...GASTROINTESTINAL_MEDICINES,
  ...CARDIOVASCULAR_MEDICINES,
  ...ANTIDIABETIC_MEDICINES,
  ...RESPIRATORY_MEDICINES,
  ...NUTRITIONAL_AND_THYROID_MEDICINES,
  ...PSYCHIATRIC_AND_NEURO_MEDICINES,
];

export const FREQUENCY_MAP: Record<FrequencyType, number> = {
  OD: 1,
  BD: 2,
  TDS: 3,
  QID: 4,
  HS: 1,
  PRN: 1,
  ONCE: 1,
};

export const FREQUENCY_LABELS: Record<FrequencyType, { en: string; hi: string }> = {
  OD: { en: 'Once daily (OD)', hi: 'दिन में 1 बार' },
  BD: { en: 'Twice daily (BD)', hi: 'दिन में 2 बार (सुबह-शाम)' },
  TDS: { en: 'Three times daily (TDS)', hi: 'दिन में 3 बार (सुबह-दोपहर-रात)' },
  QID: { en: 'Four times daily (QID)', hi: 'दिन में 4 बार' },
  HS: { en: 'At bedtime (HS)', hi: 'रात को सोते समय' },
  PRN: { en: 'As needed (SOS / PRN)', hi: 'ज़रूरत पड़ने पर' },
  ONCE: { en: 'Single dose', hi: 'केवल एक बार' },
};

export const FOOD_TIMING_LABELS: Record<FoodTiming, { en: string; hi: string }> = {
  BEFORE_FOOD: { en: 'Before Food (a/c)', hi: 'खाली पेट / खाने से 30 मिनट पहले' },
  AFTER_FOOD: { en: 'After Food (p/c)', hi: 'खाने के बाद' },
  WITH_FOOD: { en: 'With Food / Mid-Meal', hi: 'भोजन के साथ' },
  EMPTY_STOMACH: { en: 'Strictly Empty Stomach', hi: 'सुबह खाली पेट (भरपूर पानी के साथ)' },
  ANYTIME: { en: 'Anytime / Fixed Time', hi: 'किसी भी समय (नियमित अंतराल)' },
};
