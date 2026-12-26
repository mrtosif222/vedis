export type FormulationType = 'TABLET' | 'SYRUP' | 'CAPSULE' | 'INJECTION';

export type FrequencyType = 'OD' | 'BD' | 'TDS' | 'QID' | 'HS' | 'PRN' | 'ONCE';

export type FoodTiming =
  | 'BEFORE_FOOD' // Khaali Pet / a/c
  | 'AFTER_FOOD' // Khane ke Baad / p/c
  | 'WITH_FOOD'
  | 'EMPTY_STOMACH'
  | 'ANYTIME';

export interface SaltComposition {
  saltName: string;
  strengthMg: number;
  unit?: string;
  rawDose?: string;
  smiles?: string;
}

export interface Medicine {
  id: string;
  brandName: string;
  genericName: string;
  form: FormulationType;
  isFDC: boolean;
  composition: SaltComposition[];
  maxDailyDoseMg: Record<string, number>;
  frequency: FrequencyType;
  dailyFrequencyCount: number; // e.g. OD = 1, BD = 2, TDS = 3, QID = 4, HS = 1
  foodTiming: FoodTiming;
  instructions?: string;
  category?:
    | 'Analgesic'
    | 'Antibiotic'
    | 'Cardiovascular'
    | 'Antiplatelet'
    | 'Anticoagulant'
    | 'Antidiabetic'
    | 'Gastrointestinal'
    | 'Thyroid'
    | 'Respiratory'
    | 'Nutritional'
    | 'Psychiatric'
    | 'Other';
  janAushadhiEquivalent?: string;
  isUnverified?: boolean;
  dataSource?: 'VERIFIED_CURATED' | 'INDIAN_CATALOG' | 'AI_RESOLVED';
  compositionWarning?: string;
}

export interface PatientBaseline {
  patientId: string;
  patientName?: string;
  bloodGroup?: string;
  age: number;
  gender: 'MALE' | 'FEMALE';
  weightKg: number;
  systolicBp?: number | null;
  diastolicBp?: number | null;
  eGfrLabReported?: number | null;
  eGfrLabDate?: string | null;
  allergies: string[];
  isPregnant?: boolean;
  isBreastfeeding?: boolean;
}

export type AlertSeverity = 'CRITICAL' | 'WARNING' | 'CAUTION' | 'INFO';

export type AlertCategory =
  | 'DUPLICATE_SALT'
  | 'OVERDOSE_CEILING'
  | 'DRUG_DRUG_INTERACTION'
  | 'FOOD_DRUG_INTERACTION'
  | 'RENAL_CLEARANCE'
  | 'GERIATRIC_BEERS'
  | 'ALLERGY_RISK'
  | 'CROSS_REACTIVITY_RISK'
  | 'PREGNANCY_LACTATION_RISK';

export type SupportedLanguage = 'en' | 'hi' | 'mr';

export interface LanguageOption {
  code: SupportedLanguage;
  name: string;
  nativeName: string;
}

export interface PatientPlainLanguageExplanation {
  english: string;
  regional: string;
  languageName: string;
}

export type AlertSource = 'RULE_ENGINE' | 'AI_GENERATED';

export interface InteractionAlert {
  id: string;
  category: AlertCategory;
  severity: AlertSeverity;
  alertSource?: AlertSource;
  titleEn: string;
  titleHi: string;
  titleRegional?: string;
  explanationEn: string;
  explanationHi: string;
  explanationRegional?: string;
  clinicalActionEn: string;
  clinicalActionHi: string;
  clinicalActionRegional?: string;
  patientPlainLanguageExplanation?: PatientPlainLanguageExplanation;
  involvedMedicines: string[];
  involvedSalts: string[];
  tanimotoScore?: number;
  sharedStructuralMotifs?: string[];
  cumulativeDoseMg?: number;
  maxSafeDoseMg?: number;
  referenceRule?: string;
  evidenceLevel?:
    | 'CPIC Level A (High)'
    | 'Stockley Major'
    | 'CDSCO Black Box'
    | 'CredibleMeds QTc Known'
    | 'FDA Contraindication'
    | string;
  pmid?: string[];
}

export interface AuditSessionRecord {
  id: string;
  patientPseudonym: string;
  timestamp: number;
  patientBaseline: PatientBaseline;
  medicines: Medicine[];
  alerts: InteractionAlert[];
  safetyScore: number;
  criticalCount: number;
  warningCount: number;
  source: 'MANUAL_ENTRY' | 'PRESCRIPTION_OCR' | 'PRESET_CASE';
}

export interface ParsedPrescriptionItem {
  brandName: string;
  form: FormulationType;
  strength?: string;
  frequency: FrequencyType;
  duration?: string;
  foodTiming: FoodTiming;
  instructions?: string;
  confidenceScore: number;
}

export interface PrescriptionExtractionResult {
  doctorName?: string;
  clinicName?: string;
  date?: string;
  patientNotes?: string;
  extractedMedicines: ParsedPrescriptionItem[];
  rawTextNotes?: string;
}

export interface ScheduleSlot {
  slotId: 'MORNING' | 'AFTERNOON' | 'EVENING' | 'NIGHT';
  titleEn: string;
  titleHi: string;
  titleRegional?: string;
  timeRange: string;
  defaultTime: string;
  items: ScheduledMedicine[];
  spacingNotes?: string[];
}

export interface ScheduledMedicine {
  medicineId: string;
  brandName: string;
  form: FormulationType;
  doseDescription: string;
  foodTiming: FoodTiming;
  foodTimingLabelEn: string;
  foodTimingLabelHi: string;
  foodTimingLabelRegional?: string;
  specialInstructions?: string;
  requiresWaterPouch?: boolean;
}

export type AppTab =
  | 'dashboard'
  | 'safety-lab'
  | 'scan'
  | 'food-drug'
  | 'ocr'
  | 'timetable'
  | 'database'
  | 'reports'
  | 'history'
  | 'settings';

export interface ScanHistoryRecord {
  id: string;
  timestamp: number;
  rawValue: string;
  payloadType: 'JSON' | 'GS1' | 'TEXT' | 'BARCODE_EAN';
  resolvedBrand?: string;
  gtin?: string;
  batch?: string;
  expiry?: string;
  isExpired?: boolean;
  status: 'RESOLVED' | 'UNRESOLVED' | 'NOT_IN_DATABASE';
  medicine?: Medicine;
}

export interface VedisSettings {
  // Appearance
  themeMode: 'light' | 'dark' | 'auto_time' | 'system';
  fontSize: 'small' | 'normal' | 'large';
  // Language & Region
  defaultLanguage: SupportedLanguage;
  // Clinical Preferences
  aiDeepAnalysisEnabled: boolean;
  defaultPatientAge: number;
  defaultPatientWeight: number;
  defaultPatientGender: 'MALE' | 'FEMALE';
  showJanAushadhiSavings: boolean;
  // Scanner Preferences
  scannerEnabled?: boolean;
  scannerBeepEnabled?: boolean;
  // Privacy & Security
  isVolatileMode: boolean;
  autoLockTimeoutMinutes: 5 | 10 | 20 | 0; // 0 = never
}
