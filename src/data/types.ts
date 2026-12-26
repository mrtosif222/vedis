import { FormulationType, FrequencyType, FoodTiming } from '../types/medicine';

export interface VerifiedIndianBrand {
  brandName: string;
  genericName: string;
  form: FormulationType;
  isFDC: boolean;
  composition: {
    saltName: string;
    strengthMg: number;
    unit?: string;
    rawDose?: string;
    smiles?: string;
  }[];
  maxDailyDoseMg: Record<string, number>;
  defaultFrequency: FrequencyType;
  defaultFoodTiming: FoodTiming;
  category:
    | 'Analgesic'
    | 'Antibiotic'
    | 'Cardiovascular'
    | 'Antidiabetic'
    | 'Gastrointestinal'
    | 'Thyroid'
    | 'Respiratory'
    | 'Nutritional'
    | 'Psychiatric'
    | 'Other';
  janAushadhiEquivalent: string;
  manufacturer?: string;
  priceInr?: number;
  packSize?: string;
  indicationsEn: string;
  indicationsHi: string;
  dataSource?: 'VERIFIED_CURATED' | 'INDIAN_CATALOG' | 'AI_RESOLVED';
  compositionWarning?: string;
}
