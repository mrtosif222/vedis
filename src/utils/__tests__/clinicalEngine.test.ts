import { describe, it, expect } from 'vitest';
import {
  checkPregnancyLactationContraindications,
  checkCrossReactivityRisk,
  evaluateRegimenRules,
  auditCumulativeDoses,
  calculateSafetyScore,
  generateDailySchedule,
} from '../clinicalEngine';
import { checkFoodDrugInteractions } from '../foodDrugEngine';
import { Medicine, PatientBaseline, InteractionAlert } from '../../types/medicine';

// Helper Factories
function createPatient(overrides: Partial<PatientBaseline> = {}): PatientBaseline {
  return {
    patientId: 'TEST-PT-001',
    age: 40,
    gender: 'FEMALE',
    weightKg: 60,
    systolicBp: 120,
    diastolicBp: 80,
    eGfrLabReported: 90,
    allergies: [],
    isPregnant: false,
    isBreastfeeding: false,
    ...overrides,
  };
}

function createMedicine(overrides: Partial<Medicine> = {}): Medicine {
  return {
    id: 'med-default',
    brandName: 'DefaultMed',
    genericName: 'DefaultMed 500mg',
    form: 'TABLET',
    isFDC: false,
    composition: [{ saltName: 'DefaultSalt', strengthMg: 500 }],
    maxDailyDoseMg: { DefaultSalt: 2000 },
    frequency: 'OD',
    dailyFrequencyCount: 1,
    foodTiming: 'AFTER_FOOD',
    ...overrides,
  };
}

describe('Clinical Safety Rule Engine (clinicalEngine.ts)', () => {

  // =========================================================================
  // 2. Paracetamol Overdose Surveillance
  // =========================================================================
  describe('Paracetamol Overdose Surveillance', () => {
    it('flags CRITICAL overdose when cumulative paracetamol exceeds 4000mg/day', () => {
      const patient = createPatient({ age: 35, gender: 'MALE', eGfrLabReported: 95 });
      const meds: Medicine[] = [
        createMedicine({
          id: 'med-dolo',
          brandName: 'Dolo 650',
          composition: [{ saltName: 'Paracetamol', strengthMg: 650 }],
          frequency: 'QID',
          dailyFrequencyCount: 4, // 2600mg
          maxDailyDoseMg: { Paracetamol: 4000 },
        }),
        createMedicine({
          id: 'med-combiflam',
          brandName: 'Combiflam',
          composition: [
            { saltName: 'Ibuprofen', strengthMg: 400 },
            { saltName: 'Paracetamol', strengthMg: 325 },
          ],
          frequency: 'QID',
          dailyFrequencyCount: 4, // 1300mg
          maxDailyDoseMg: { Paracetamol: 4000, Ibuprofen: 2400 },
        }),
        createMedicine({
          id: 'med-calpol',
          brandName: 'Calpol 500',
          composition: [{ saltName: 'Paracetamol', strengthMg: 500 }],
          frequency: 'BD',
          dailyFrequencyCount: 2, // 1000mg -> Total = 2600 + 1300 + 1000 = 4900mg
          maxDailyDoseMg: { Paracetamol: 4000 },
        }),
      ];

      const alerts = evaluateRegimenRules(meds, patient);
      const criticalOverdoseAlert = alerts.find(
        (a) => a.category === 'OVERDOSE_CEILING' && a.severity === 'CRITICAL' && a.involvedSalts.includes('Paracetamol')
      );

      expect(criticalOverdoseAlert).toBeDefined();
      expect(criticalOverdoseAlert?.cumulativeDoseMg).toBe(4900);
      expect(criticalOverdoseAlert?.maxSafeDoseMg).toBe(4000);
    });

    it('does NOT flag OVERDOSE_CEILING when combined paracetamol stays under 4000mg/day', () => {
      const patient = createPatient({ age: 35, gender: 'MALE', eGfrLabReported: 95 });
      const meds: Medicine[] = [
        createMedicine({
          id: 'med-dolo',
          brandName: 'Dolo 650',
          composition: [{ saltName: 'Paracetamol', strengthMg: 650 }],
          frequency: 'BD',
          dailyFrequencyCount: 2, // 1300mg
          maxDailyDoseMg: { Paracetamol: 4000 },
        }),
        createMedicine({
          id: 'med-combiflam',
          brandName: 'Combiflam',
          composition: [
            { saltName: 'Ibuprofen', strengthMg: 400 },
            { saltName: 'Paracetamol', strengthMg: 325 },
          ],
          frequency: 'BD',
          dailyFrequencyCount: 2, // 650mg -> Total = 1950mg < 4000mg
          maxDailyDoseMg: { Paracetamol: 4000, Ibuprofen: 2400 },
        }),
      ];

      const alerts = evaluateRegimenRules(meds, patient);
      const criticalOverdose = alerts.find((a) => a.category === 'OVERDOSE_CEILING' && a.severity === 'CRITICAL');
      expect(criticalOverdose).toBeUndefined();

      // Duplicate salt warning should be issued because 2 brands share Paracetamol, but severity is WARNING, not OVERDOSE_CEILING
      const duplicateSaltWarning = alerts.find((a) => a.category === 'DUPLICATE_SALT');
      expect(duplicateSaltWarning).toBeDefined();
      expect(duplicateSaltWarning?.severity).toBe('WARNING');
    });
  });

  // =========================================================================
  // 3. Bleeding Risk (Anticoagulant / Antiplatelet + NSAID)
  // =========================================================================
  describe('Bleeding Risk Concomitant Surveillance', () => {
    it('flags CRITICAL bleeding risk when antiplatelet/anticoagulant is combined with an NSAID', () => {
      const patient = createPatient();
      const meds: Medicine[] = [
        createMedicine({
          id: 'med-ecosprin',
          brandName: 'Ecosprin 75',
          composition: [{ saltName: 'Aspirin', strengthMg: 75 }],
          frequency: 'OD',
          dailyFrequencyCount: 1,
        }),
        createMedicine({
          id: 'med-combiflam',
          brandName: 'Combiflam',
          composition: [
            { saltName: 'Ibuprofen', strengthMg: 400 },
            { saltName: 'Paracetamol', strengthMg: 325 },
          ],
          frequency: 'BD',
          dailyFrequencyCount: 2,
        }),
      ];

      const alerts = evaluateRegimenRules(meds, patient);
      const bleedingAlert = alerts.find((a) => a.id === 'ddi-bleeding');

      expect(bleedingAlert).toBeDefined();
      expect(bleedingAlert?.category).toBe('DRUG_DRUG_INTERACTION');
      expect(bleedingAlert?.severity).toBe('CRITICAL');
      expect(bleedingAlert?.involvedMedicines).toContain('Ecosprin 75');
      expect(bleedingAlert?.involvedMedicines).toContain('Combiflam');
    });

    it('flags bleeding risk when Warfarin is prescribed alongside Zerodol (Aceclofenac)', () => {
      const patient = createPatient();
      const meds: Medicine[] = [
        createMedicine({
          id: 'med-warf',
          brandName: 'Warf 5',
          composition: [{ saltName: 'Warfarin', strengthMg: 5 }],
          frequency: 'OD',
          dailyFrequencyCount: 1,
        }),
        createMedicine({
          id: 'med-zerodol',
          brandName: 'Zerodol-P',
          composition: [
            { saltName: 'Aceclofenac', strengthMg: 100 },
            { saltName: 'Paracetamol', strengthMg: 325 },
          ],
          frequency: 'BD',
          dailyFrequencyCount: 2,
        }),
      ];

      const alerts = evaluateRegimenRules(meds, patient);
      const bleedingAlert = alerts.find((a) => a.id === 'ddi-bleeding');
      expect(bleedingAlert).toBeDefined();
      expect(bleedingAlert?.severity).toBe('CRITICAL');
    });
  });

  // =========================================================================
  // 4. Thyroid - Calcium Chelation Interaction
  // =========================================================================
  describe('Levothyroxine + Polyvalent Cation Chelation', () => {
    it('flags WARNING absorption interference when Levothyroxine is co-prescribed with Calcium Carbonate', () => {
      const patient = createPatient();
      const meds: Medicine[] = [
        createMedicine({
          id: 'med-thyro',
          brandName: 'Thyronorm 100mcg',
          composition: [{ saltName: 'Levothyroxine', strengthMg: 0.1 }],
          frequency: 'OD',
          dailyFrequencyCount: 1,
          foodTiming: 'EMPTY_STOMACH',
        }),
        createMedicine({
          id: 'med-shelcal',
          brandName: 'Shelcal 500',
          composition: [{ saltName: 'Calcium Carbonate', strengthMg: 500 }],
          frequency: 'BD',
          dailyFrequencyCount: 2,
          foodTiming: 'AFTER_FOOD',
        }),
      ];

      const alerts = evaluateRegimenRules(meds, patient);
      const chelationAlert = alerts.find((a) => a.id === 'ddi-chelation-thyroid');

      expect(chelationAlert).toBeDefined();
      expect(chelationAlert?.category).toBe('DRUG_DRUG_INTERACTION');
      expect(chelationAlert?.severity).toBe('WARNING');
      expect(chelationAlert?.clinicalActionEn).toContain('4 HOURS');
    });
  });

  // =========================================================================
  // 5. Renal Clearance Surveillance (Metformin in CKD)
  // =========================================================================
  describe('Renal Clearance Surveillance', () => {
    it('flags CRITICAL contraindication for Metformin when eGFR is below 30 mL/min/1.73m²', () => {
      const patient = createPatient({ eGfrLabReported: 22 }); // Stage 4 CKD
      const meds: Medicine[] = [
        createMedicine({
          id: 'med-glycomet',
          brandName: 'Glycomet 500',
          composition: [{ saltName: 'Metformin', strengthMg: 500 }],
          frequency: 'BD',
          dailyFrequencyCount: 2,
        }),
      ];

      const alerts = evaluateRegimenRules(meds, patient);
      const renalAlert = alerts.find((a) => a.id === 'renal-metformin-contraindicated');

      expect(renalAlert).toBeDefined();
      expect(renalAlert?.category).toBe('RENAL_CLEARANCE');
      expect(renalAlert?.severity).toBe('CRITICAL');
      expect(renalAlert?.explanationEn).toContain('Lactic Acidosis');
    });

    it('does NOT flag renal contraindication for Metformin when eGFR is 90 mL/min/1.73m²', () => {
      const patient = createPatient({ eGfrLabReported: 90 });
      const meds: Medicine[] = [
        createMedicine({
          id: 'med-glycomet',
          brandName: 'Glycomet 500',
          composition: [{ saltName: 'Metformin', strengthMg: 500 }],
          frequency: 'BD',
          dailyFrequencyCount: 2,
        }),
      ];

      const alerts = evaluateRegimenRules(meds, patient);
      const renalAlert = alerts.find((a) => a.category === 'RENAL_CLEARANCE');
      expect(renalAlert).toBeUndefined();
    });
  });

  // =========================================================================
  // 6. Geriatric Beers Criteria (Age >= 65)
  // =========================================================================
  describe('Geriatric Beers Criteria Surveillance', () => {
    it('flags GERIATRIC_BEERS warning for elderly patient (age 72) prescribed a benzodiazepine', () => {
      const elderlyPatient = createPatient({ age: 72 });
      const meds: Medicine[] = [
        createMedicine({
          id: 'med-restyl',
          brandName: 'Restyl 0.5',
          composition: [{ saltName: 'Alprazolam', strengthMg: 0.5 }],
          frequency: 'HS',
          dailyFrequencyCount: 1,
        }),
      ];

      const alerts = evaluateRegimenRules(meds, elderlyPatient);
      const beersAlert = alerts.find((a) => a.category === 'GERIATRIC_BEERS');

      expect(beersAlert).toBeDefined();
      expect(beersAlert?.severity).toBe('WARNING');
      expect(beersAlert?.titleEn).toContain('BEERS CRITERIA');
      expect(beersAlert?.titleEn).toContain('Fall');
      expect(beersAlert?.explanationEn).toContain('hip fractures');
    });

    it('does NOT flag GERIATRIC_BEERS warning for young adult (age 30) prescribed the same medicine', () => {
      const youngPatient = createPatient({ age: 30 });
      const meds: Medicine[] = [
        createMedicine({
          id: 'med-restyl',
          brandName: 'Restyl 0.5',
          composition: [{ saltName: 'Alprazolam', strengthMg: 0.5 }],
          frequency: 'HS',
          dailyFrequencyCount: 1,
        }),
      ];

      const alerts = evaluateRegimenRules(meds, youngPatient);
      const beersAlert = alerts.find((a) => a.category === 'GERIATRIC_BEERS');
      expect(beersAlert).toBeUndefined();
    });
  });

  // =========================================================================
  // 7. Known Allergy Cross-Reactivity
  // =========================================================================
  describe('Patient Allergy Surveillance', () => {
    it('flags CRITICAL ALLERGY_RISK when a prescribed medicine matches documented allergies', () => {
      const allergicPatient = createPatient({
        allergies: ['Penicillin', 'Sulfa'],
      });
      const meds: Medicine[] = [
        createMedicine({
          id: 'med-augmentin',
          brandName: 'Augmentin 625 Duo',
          composition: [
            { saltName: 'Amoxicillin', strengthMg: 500 },
            { saltName: 'Clavulanate', strengthMg: 125 },
          ],
          frequency: 'BD',
          dailyFrequencyCount: 2,
        }),
      ];

      const alerts = evaluateRegimenRules(meds, allergicPatient);
      const allergyAlert = alerts.find((a) => a.category === 'ALLERGY_RISK');

      expect(allergyAlert).toBeDefined();
      expect(allergyAlert?.severity).toBe('CRITICAL');
      expect(allergyAlert?.titleEn).toContain('Penicillin/Amoxicillin Contraindication');
      expect(allergyAlert?.explanationEn).toContain('anaphylactic');
    });

    it('does NOT flag ALLERGY_RISK when prescribed medicines do not match patient allergies', () => {
      const allergicPatient = createPatient({
        allergies: ['Sulfa'],
      });
      const meds: Medicine[] = [
        createMedicine({
          id: 'med-dolo',
          brandName: 'Dolo 650',
          composition: [{ saltName: 'Paracetamol', strengthMg: 650 }],
          frequency: 'OD',
          dailyFrequencyCount: 1,
        }),
      ];

      const alerts = evaluateRegimenRules(meds, allergicPatient);
      const allergyAlert = alerts.find((a) => a.category === 'ALLERGY_RISK');
      expect(allergyAlert).toBeUndefined();
    });
  });

  // =========================================================================
  // 8. Pregnancy Contraindications (Newly Added Feature)
  // =========================================================================
  describe('Pregnancy Contraindications Surveillance', () => {
    const pregnantPatient = createPatient({ gender: 'FEMALE', isPregnant: true });
    const nonPregnantPatient = createPatient({ gender: 'FEMALE', isPregnant: false });

    // Test Table for the 8 contraindicated drug classes
    const contraindicationCases = [
      {
        drugClass: 'NSAIDs (Third Trimester / Ductus Arteriosus Closure)',
        med: createMedicine({
          id: 'med-combiflam',
          brandName: 'Combiflam',
          composition: [
            { saltName: 'Ibuprofen', strengthMg: 400 },
            { saltName: 'Paracetamol', strengthMg: 325 },
          ],
        }),
        expectedSubId: 'pregnancy-nsaid',
      },
      {
        drugClass: 'ACE Inhibitors / ARBs (Renal Dysgenesis Fetopathy)',
        med: createMedicine({
          id: 'med-cardace',
          brandName: 'Cardace 5',
          composition: [{ saltName: 'Ramipril', strengthMg: 5 }],
        }),
        expectedSubId: 'pregnancy-ace-arb',
      },
      {
        drugClass: 'Warfarin (Fetal Warfarin Syndrome / Intracranial Hemorrhage)',
        med: createMedicine({
          id: 'med-warf',
          brandName: 'Warf 5',
          composition: [{ saltName: 'Warfarin', strengthMg: 5 }],
        }),
        expectedSubId: 'pregnancy-warfarin',
      },
      {
        drugClass: 'Isotretinoin (Potent Teratogen / Craniofacial Malformations)',
        med: createMedicine({
          id: 'med-sotret',
          brandName: 'Sotret 20',
          composition: [{ saltName: 'Isotretinoin', strengthMg: 20 }],
        }),
        expectedSubId: 'pregnancy-isotretinoin',
      },
      {
        drugClass: 'Methotrexate (Abortifacient / Embryotoxicity)',
        med: createMedicine({
          id: 'med-folitrax',
          brandName: 'Folitrax 10',
          composition: [{ saltName: 'Methotrexate', strengthMg: 10 }],
        }),
        expectedSubId: 'pregnancy-methotrexate',
      },
      {
        drugClass: 'Statins (Embryonic Sterol Biosynthesis Blockade)',
        med: createMedicine({
          id: 'med-atorva',
          brandName: 'Atorva 20',
          composition: [{ saltName: 'Atorvastatin', strengthMg: 20 }],
        }),
        expectedSubId: 'pregnancy-statin',
      },
      {
        drugClass: 'Tetracyclines (Tooth Discoloration & Bone Hypoplasia)',
        med: createMedicine({
          id: 'med-dox',
          brandName: 'Dox-SL',
          composition: [{ saltName: 'Doxycycline', strengthMg: 100 }],
        }),
        expectedSubId: 'pregnancy-tetracycline',
      },
      {
        drugClass: 'Fluoroquinolones (Articular Cartilage Toxicity / Arthropathy)',
        med: createMedicine({
          id: 'med-ciplox',
          brandName: 'Ciplox 500',
          composition: [{ saltName: 'Ciprofloxacin', strengthMg: 500 }],
        }),
        expectedSubId: 'pregnancy-fluoroquinolone',
      },
    ];

    contraindicationCases.forEach(({ drugClass, med, expectedSubId }) => {
      it(`flags CRITICAL PREGNANCY_LACTATION_RISK for ${drugClass} when patient is pregnant`, () => {
        // Direct call to checkPregnancyLactationContraindications
        const directAlerts = checkPregnancyLactationContraindications([med], pregnantPatient);
        expect(directAlerts.length).toBeGreaterThan(0);
        const alert = directAlerts.find((a) => a.id.includes(expectedSubId));
        expect(alert).toBeDefined();
        expect(alert?.category).toBe('PREGNANCY_LACTATION_RISK');
        expect(alert?.severity).toBe('CRITICAL');
        expect(alert?.titleHi).toBeDefined();

        // Through evaluateRegimenRules pipeline
        const regimenAlerts = evaluateRegimenRules([med], pregnantPatient);
        const regimenAlert = regimenAlerts.find((a) => a.id.includes(expectedSubId));
        expect(regimenAlert).toBeDefined();
        expect(regimenAlert?.category).toBe('PREGNANCY_LACTATION_RISK');
        expect(regimenAlert?.severity).toBe('CRITICAL');
      });

      it(`does NOT flag PREGNANCY_LACTATION_RISK for ${drugClass} when patient is not pregnant`, () => {
        const directAlerts = checkPregnancyLactationContraindications([med], nonPregnantPatient);
        const pregDirect = directAlerts.filter((a) => a.category === 'PREGNANCY_LACTATION_RISK');
        expect(pregDirect.length).toBe(0);

        const regimenAlerts = evaluateRegimenRules([med], nonPregnantPatient);
        const pregRegimen = regimenAlerts.filter((a) => a.category === 'PREGNANCY_LACTATION_RISK');
        expect(pregRegimen.length).toBe(0);
      });
    });

    it('does NOT flag pregnancy alerts when isPregnant is omitted from PatientBaseline', () => {
      const patientWithoutPregnancyField = createPatient();
      delete patientWithoutPregnancyField.isPregnant;

      const meds = [
        createMedicine({
          brandName: 'Combiflam',
          composition: [{ saltName: 'Ibuprofen', strengthMg: 400 }],
        }),
        createMedicine({
          brandName: 'Ciplox 500',
          composition: [{ saltName: 'Ciprofloxacin', strengthMg: 500 }],
        }),
      ];

      const alerts = evaluateRegimenRules(meds, patientWithoutPregnancyField);
      const pregAlerts = alerts.filter((a) => a.category === 'PREGNANCY_LACTATION_RISK');
      expect(pregAlerts.length).toBe(0);
    });
  });

  // =========================================================================
  // 9. Composite Safety Score (calculateSafetyScore)
  // =========================================================================
  describe('calculateSafetyScore', () => {
    it('returns maximum 100% when there are zero interaction alerts', () => {
      const score = calculateSafetyScore([]);
      expect(score).toBe(100);
    });

    it('deducts appropriately for CRITICAL alerts and returns a lower score than empty alerts', () => {
      const criticalAlert: InteractionAlert = {
        id: 'test-crit',
        category: 'PREGNANCY_LACTATION_RISK',
        severity: 'CRITICAL',
        titleEn: 'Critical Alert',
        titleHi: 'गंभीर चेतावनी',
        explanationEn: 'Explanation',
        explanationHi: 'विवरण',
        clinicalActionEn: 'Action',
        clinicalActionHi: 'कार्रवाई',
        involvedMedicines: ['TestMed'],
        involvedSalts: ['TestSalt'],
      };

      const score = calculateSafetyScore([criticalAlert]);
      expect(score).toBe(72); // 100 - 28
      expect(score).toBeLessThan(100);
    });

    it('clamps the lowest safety score to 0 and never goes negative', () => {
      const manyAlerts: InteractionAlert[] = Array(10).fill({
        id: 'test-crit',
        category: 'DRUG_DRUG_INTERACTION',
        severity: 'CRITICAL',
        titleEn: 'Crit',
        titleHi: 'गंभीर',
        explanationEn: 'Exp',
        explanationHi: 'विवरण',
        clinicalActionEn: 'Act',
        clinicalActionHi: 'कार्रवाई',
        involvedMedicines: ['Med'],
        involvedSalts: ['Salt'],
      });

      const score = calculateSafetyScore(manyAlerts);
      expect(score).toBe(0);
    });
  });

  // =========================================================================
  // 10. No False Positives on a Safe Routine Regimen
  // =========================================================================
  describe('Negative Testing (No False Positives)', () => {
    it('produces zero CRITICAL and zero WARNING alerts for a safe monotherapy regimen in a healthy adult', () => {
      const healthyPatient = createPatient({
        age: 32,
        gender: 'MALE',
        eGfrLabReported: 105,
        allergies: [],
        isPregnant: false,
        isBreastfeeding: false,
      });

      const safeMed: Medicine = createMedicine({
        id: 'med-paracetamol-single',
        brandName: 'Paracetamol 500',
        genericName: 'Paracetamol 500mg',
        form: 'TABLET',
        composition: [{ saltName: 'Paracetamol', strengthMg: 500 }],
        maxDailyDoseMg: { Paracetamol: 4000 },
        frequency: 'OD',
        dailyFrequencyCount: 1, // 500 mg/day (Safe limit is 4000 mg/day)
        foodTiming: 'AFTER_FOOD',
      });

      const alerts = evaluateRegimenRules([safeMed], healthyPatient);
      const criticalOrWarnings = alerts.filter(
        (a) => a.severity === 'CRITICAL' || a.severity === 'WARNING'
      );

      expect(criticalOrWarnings).toHaveLength(0);
    });
  });

  // =========================================================================
  // 11. Daily Schedule 4-Hour Spacing (generateDailySchedule)
  // =========================================================================
  describe('generateDailySchedule Spacing Guard', () => {
    it('displaces Calcium to Afternoon slot away from Morning Thyroid to protect 4-hour absorption buffer', () => {
      const meds: Medicine[] = [
        createMedicine({
          id: 'med-thyro',
          brandName: 'Thyronorm 100',
          composition: [{ saltName: 'Levothyroxine', strengthMg: 0.1 }],
          frequency: 'OD',
          dailyFrequencyCount: 1,
          foodTiming: 'EMPTY_STOMACH',
        }),
        createMedicine({
          id: 'med-shelcal',
          brandName: 'Shelcal 500',
          composition: [{ saltName: 'Calcium Carbonate', strengthMg: 500 }],
          frequency: 'OD',
          dailyFrequencyCount: 1,
          foodTiming: 'AFTER_FOOD',
        }),
      ];

      const schedule = generateDailySchedule(meds);

      const morningSlot = schedule.find((s) => s.slotId === 'MORNING');
      const afternoonSlot = schedule.find((s) => s.slotId === 'AFTERNOON');

      expect(morningSlot).toBeDefined();
      expect(afternoonSlot).toBeDefined();

      // Thyronorm should be in the morning slot
      const morningThyroid = morningSlot?.items.find((item) =>
        item.brandName.toLowerCase().includes('thyronorm')
      );
      expect(morningThyroid).toBeDefined();

      // Shelcal (Calcium) should NOT be in the morning slot with thyroid
      const morningCalcium = morningSlot?.items.find((item) =>
        item.brandName.toLowerCase().includes('shelcal')
      );
      expect(morningCalcium).toBeUndefined();

      // Shelcal must be placed in the afternoon slot
      const afternoonCalcium = afternoonSlot?.items.find((item) =>
        item.brandName.toLowerCase().includes('shelcal')
      );
      expect(afternoonCalcium).toBeDefined();

      // Spacing note must explain the 4-hour protection
      expect(afternoonSlot?.spacingNotes).toBeDefined();
      expect(afternoonSlot?.spacingNotes?.[0]).toContain('4-HOUR');
    });
  });

  // =========================================================================
  // 12. 24-Hour Cumulative Dose Auditor (auditCumulativeDoses)
  // =========================================================================
  describe('auditCumulativeDoses', () => {
    it('calculates total daily milligram intake and flags status correctly', () => {
      const meds: Medicine[] = [
        createMedicine({
          brandName: 'Dolo 650',
          composition: [{ saltName: 'Paracetamol', strengthMg: 650 }],
          frequency: 'BD',
          dailyFrequencyCount: 2, // 1300mg
          maxDailyDoseMg: { Paracetamol: 4000 },
        }),
        createMedicine({
          brandName: 'Combiflam',
          composition: [
            { saltName: 'Ibuprofen', strengthMg: 400 },
            { saltName: 'Paracetamol', strengthMg: 325 },
          ],
          frequency: 'BD',
          dailyFrequencyCount: 2, // Paracetamol: 650mg, Ibuprofen: 800mg
          maxDailyDoseMg: { Paracetamol: 4000, Ibuprofen: 2400 },
        }),
      ];

      const audits = auditCumulativeDoses(meds);
      const paracetamolAudit = audits.find((a) => a.saltName === 'Paracetamol');

      expect(paracetamolAudit).toBeDefined();
      expect(paracetamolAudit?.totalDailyMg).toBe(1950); // 1300 + 650
      expect(paracetamolAudit?.maxSafeMg).toBe(4000);
      expect(paracetamolAudit?.percentOfCeiling).toBe(49);
      expect(paracetamolAudit?.status).toBe('SAFE');

      const ibuprofenAudit = audits.find((a) => a.saltName === 'Ibuprofen');
      expect(ibuprofenAudit).toBeDefined();
      expect(ibuprofenAudit?.totalDailyMg).toBe(800);
      expect(ibuprofenAudit?.status).toBe('SAFE');
    });

    it('marks status as EXCEEDED when cumulative dose reaches or surpasses 100% of ceiling', () => {
      const meds: Medicine[] = [
        createMedicine({
          brandName: 'Dolo 650',
          composition: [{ saltName: 'Paracetamol', strengthMg: 650 }],
          frequency: 'QID',
          dailyFrequencyCount: 4, // 2600mg
          maxDailyDoseMg: { Paracetamol: 4000 },
        }),
        createMedicine({
          brandName: 'Calpol 500',
          composition: [{ saltName: 'Paracetamol', strengthMg: 500 }],
          frequency: 'QID',
          dailyFrequencyCount: 4, // 2000mg -> Total = 4600mg (115%)
          maxDailyDoseMg: { Paracetamol: 4000 },
        }),
      ];

      const audits = auditCumulativeDoses(meds);
      const paracetamolAudit = audits.find((a) => a.saltName === 'Paracetamol');

      expect(paracetamolAudit?.totalDailyMg).toBe(4600);
      expect(paracetamolAudit?.status).toBe('EXCEEDED');
      expect(paracetamolAudit?.percentOfCeiling).toBeGreaterThanOrEqual(100);
    });
  });

  // =========================================================================
  // 13. Alert Provenance & Origin Tagging (alertSource: RULE_ENGINE)
  // =========================================================================
  describe('Alert Provenance & Source Tagging', () => {
    it('tags every alert evaluated by the rule engine with alertSource: RULE_ENGINE', () => {
      const patient = createPatient({
        eGfrLabReported: 25, // Triggers renal contraindication
        allergies: ['Penicillin'], // Triggers allergy contraindication
      });

      const meds: Medicine[] = [
        createMedicine({
          id: 'med-glycomet',
          brandName: 'Glycomet 500',
          composition: [{ saltName: 'Metformin', strengthMg: 500 }],
        }),
        createMedicine({
          id: 'med-augmentin',
          brandName: 'Augmentin 625 Duo',
          composition: [
            { saltName: 'Amoxicillin', strengthMg: 500 },
            { saltName: 'Clavulanate', strengthMg: 125 },
          ],
        }),
      ];

      const alerts = evaluateRegimenRules(meds, patient);
      expect(alerts.length).toBeGreaterThan(0);
      alerts.forEach((alert) => {
        expect(alert.alertSource).toBe('RULE_ENGINE');
      });
    });

    it('tags pregnancy contraindication alerts directly evaluated with alertSource: RULE_ENGINE', () => {
      const pregnantPatient = createPatient({ gender: 'FEMALE', isPregnant: true });
      const nsaidMed = createMedicine({
        id: 'med-combiflam',
        brandName: 'Combiflam',
        composition: [
          { saltName: 'Ibuprofen', strengthMg: 400 },
          { saltName: 'Paracetamol', strengthMg: 325 },
        ],
      });

      const alerts = checkPregnancyLactationContraindications([nsaidMed], pregnantPatient);
      expect(alerts.length).toBeGreaterThan(0);
      alerts.forEach((alert) => {
        expect(alert.alertSource).toBe('RULE_ENGINE');
      });
    });
  });

  // =========================================================================
  // 14. Molecular Cross-Reactivity Detection (Cheminformatics ECFP4 / Tanimoto)
  // =========================================================================
  describe('Molecular Cross-Reactivity Surveillance', () => {
    it('flags CRITICAL CROSS_REACTIVITY_RISK when a Penicillin-allergic patient is prescribed a Cephalosporin', () => {
      const patient = createPatient({
        allergies: ['Penicillin'],
      });

      const cephalexinMed = createMedicine({
        id: 'med-cephalexin',
        brandName: 'Phexin 500',
        composition: [
          {
            saltName: 'Cephalexin',
            strengthMg: 500,
            smiles: 'CC2=C(C(=O)O)SC1CC(NC(=O)C(N)c3ccccc3)C1C(=O)N2',
          },
        ],
      });

      const alerts = checkCrossReactivityRisk([cephalexinMed], patient);
      const crossAlert = alerts.find((a) => a.category === 'CROSS_REACTIVITY_RISK');

      expect(crossAlert).toBeDefined();
      expect(crossAlert?.severity).toBe('CRITICAL');
      expect(crossAlert?.alertSource).toBe('RULE_ENGINE');
      expect(crossAlert?.titleEn).toContain('Penicillin');
      expect(crossAlert?.explanationEn).toContain('Beta-Lactam');
      expect(crossAlert?.clinicalActionEn).toContain('Cross-reactivity risk is a structural-similarity heuristic');
      expect(crossAlert?.sharedStructuralMotifs).toEqual(
        expect.arrayContaining([expect.stringContaining('Beta-Lactam')])
      );
    });

    it('flags CRITICAL CROSS_REACTIVITY_RISK for Sulfa allergy and prescribed Sulfonamide / Thiazide', () => {
      const patient = createPatient({
        allergies: ['Sulfa'],
      });

      const hctzMed = createMedicine({
        id: 'med-telma-h',
        brandName: 'Telma-H',
        composition: [
          {
            saltName: 'Telmisartan',
            strengthMg: 40,
            smiles: 'CCCC1=NC2=C(N1CC3=CC=C(C=C3)C4=CC=CC=C4C(=O)O)C=C(C=C2)C5=NC6=CC=CC=C6N5C',
          },
          {
            saltName: 'Hydrochlorothiazide',
            strengthMg: 12.5,
            smiles: 'NS(=O)(=O)c1cc2c(cc1Cl)NCNS2(=O)=O',
          },
        ],
      });

      const alerts = checkCrossReactivityRisk([hctzMed], patient);
      const crossAlert = alerts.find((a) => a.category === 'CROSS_REACTIVITY_RISK');

      expect(crossAlert).toBeDefined();
      expect(crossAlert?.severity).toBe('CRITICAL');
      expect(crossAlert?.explanationEn).toContain('Arylsulfonamide');
    });

    it('does NOT flag CROSS_REACTIVITY_RISK when prescribed drug has no structural cross-reactivity to allergen', () => {
      const patient = createPatient({
        allergies: ['Penicillin'],
      });

      const paracetamolMed = createMedicine({
        id: 'med-dolo',
        brandName: 'Dolo 650',
        composition: [
          {
            saltName: 'Paracetamol',
            strengthMg: 650,
            smiles: 'CC(=O)NC1=CC=C(O)C=C1',
          },
        ],
      });

      const alerts = checkCrossReactivityRisk([paracetamolMed], patient);
      const crossAlert = alerts.find((a) => a.category === 'CROSS_REACTIVITY_RISK');
      expect(crossAlert).toBeUndefined();
    });

    it('integrates cross-reactivity alerts through evaluateRegimenRules alongside other clinical rules', () => {
      const patient = createPatient({
        allergies: ['Penicillin'],
      });

      const cefuroximeMed = createMedicine({
        id: 'med-ceftum',
        brandName: 'Ceftum 500',
        composition: [
          {
            saltName: 'Cefuroxime',
            strengthMg: 500,
            smiles: 'CO/N=C(/C1=CC=CO1)C(=O)NC2C1C(=O)N(C(=C(CS1)COC(=O)N)C(=O)O)C2',
          },
        ],
      });

      const allAlerts = evaluateRegimenRules([cefuroximeMed], patient);
      const crossAlert = allAlerts.find((a) => a.category === 'CROSS_REACTIVITY_RISK');

      expect(crossAlert).toBeDefined();
      expect(crossAlert?.alertSource).toBe('RULE_ENGINE');
      expect(crossAlert?.severity).toBe('CRITICAL');
    });
  });

  // =========================================================================
  // 11. Deterministic Food-Drug Interaction Engine (foodDrugEngine.ts)
  // =========================================================================
  describe('Food-Drug Interaction Engine (checkFoodDrugInteractions)', () => {
    it('flags CRITICAL interaction for Metronidazole and Alcohol', () => {
      const metronidazoleMed = createMedicine({
        id: 'med-metrogyl',
        brandName: 'Metrogyl 400',
        composition: [{ saltName: 'Metronidazole', strengthMg: 400 }],
      });

      const alerts = checkFoodDrugInteractions([metronidazoleMed]);
      const alcoholAlert = alerts.find((a) => a.id.includes('metronidazole-alcohol'));

      expect(alcoholAlert).toBeDefined();
      expect(alcoholAlert?.category).toBe('FOOD_DRUG_INTERACTION');
      expect(alcoholAlert?.severity).toBe('CRITICAL');
      expect(alcoholAlert?.alertSource).toBe('RULE_ENGINE');
      expect(alcoholAlert?.titleEn).toContain('Metronidazole');
    });

    it('flags WARNING interaction for Warfarin and Leafy Greens (Palak/Methi)', () => {
      const warfarinMed = createMedicine({
        id: 'med-warf',
        brandName: 'Warf 5',
        composition: [{ saltName: 'Warfarin', strengthMg: 5 }],
      });

      const alerts = checkFoodDrugInteractions([warfarinMed]);
      const leafyAlert = alerts.find((a) => a.id.includes('warfarin-leafy-greens'));

      expect(leafyAlert).toBeDefined();
      expect(leafyAlert?.category).toBe('FOOD_DRUG_INTERACTION');
      expect(leafyAlert?.severity).toBe('WARNING');
    });

    it('triggers grapefruit interaction for Atorvastatin but NOT for mosambi juice', () => {
      const atorvaMed = createMedicine({
        id: 'med-atorva',
        brandName: 'Atorva 20',
        composition: [{ saltName: 'Atorvastatin', strengthMg: 20 }],
      });

      // When checking only grapefruit
      const gfAlerts = checkFoodDrugInteractions([atorvaMed], ['grapefruit_juice']);
      expect(gfAlerts.some((a) => a.id.includes('statin-grapefruit'))).toBe(true);

      // When checking only mosambi
      const mosambiAlerts = checkFoodDrugInteractions([atorvaMed], ['mosambi_juice']);
      expect(mosambiAlerts.some((a) => a.id.includes('statin-grapefruit'))).toBe(false);
    });

    it('flags absorption chelation warning for Levothyroxine and Milk/Chai', () => {
      const thyronormMed = createMedicine({
        id: 'med-thyronorm',
        brandName: 'Thyronorm 100 mcg',
        composition: [{ saltName: 'Levothyroxine', strengthMg: 0.1 }],
      });

      const alerts = checkFoodDrugInteractions([thyronormMed]);
      const milkAlert = alerts.find((a) => a.id.includes('thyroid-calcium-milk'));
      const chaiAlert = alerts.find((a) => a.id.includes('thyroid-chai-coffee'));

      expect(milkAlert).toBeDefined();
      expect(chaiAlert).toBeDefined();
      expect(milkAlert?.category).toBe('FOOD_DRUG_INTERACTION');
    });

    it('integrates food-drug alerts seamlessly into evaluateRegimenRules without AI', () => {
      const patient = createPatient();
      const med = createMedicine({
        id: 'med-flagyl',
        brandName: 'Flagyl 400',
        composition: [{ saltName: 'Metronidazole', strengthMg: 400 }],
      });

      const regimenAlerts = evaluateRegimenRules([med], patient);
      const foodAlert = regimenAlerts.find((a) => a.category === 'FOOD_DRUG_INTERACTION');

      expect(foodAlert).toBeDefined();
      expect(foodAlert?.alertSource).toBe('RULE_ENGINE');
      expect(foodAlert?.severity).toBe('CRITICAL');
    });
  });
});
