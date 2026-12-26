import { describe, it, expect } from 'vitest';
import { Medicine } from '../../types/medicine';
import { checkFoodDrugInteractions } from '../foodDrugEngine';

describe('foodDrugEngine - Positive Clinical Interaction Rules', () => {
  it('triggers Warfarin + Leafy Greens rule', () => {
    const warfarin: Medicine = {
      id: 'm-warfarin',
      brandName: 'Uniwarfin 5mg',
      genericName: 'Warfarin Sodium 5mg',
      form: 'TABLET',
      isFDC: false,
      composition: [{ saltName: 'Warfarin', strengthMg: 5 }],
      maxDailyDoseMg: { Warfarin: 10 },
      frequency: 'OD',
      dailyFrequencyCount: 1,
      foodTiming: 'AFTER_FOOD',
    };

    const alerts = checkFoodDrugInteractions([warfarin]);
    const leafyAlert = alerts.find((a) => a.id.includes('warfarin-leafy-greens'));
    expect(leafyAlert).toBeDefined();
    expect(leafyAlert?.severity).toBe('WARNING');
    expect(leafyAlert?.category).toBe('FOOD_DRUG_INTERACTION');
  });

  it('triggers Levothyroxine + Milk / Dairy chelation rule', () => {
    const thyronorm: Medicine = {
      id: 'm-thyro',
      brandName: 'Thyronorm 100 mcg',
      genericName: 'Levothyroxine Sodium 100 mcg',
      form: 'TABLET',
      isFDC: false,
      composition: [{ saltName: 'Levothyroxine', strengthMg: 0.1 }],
      maxDailyDoseMg: { Levothyroxine: 0.3 },
      frequency: 'OD',
      dailyFrequencyCount: 1,
      foodTiming: 'EMPTY_STOMACH',
    };

    const alerts = checkFoodDrugInteractions([thyronorm]);
    const milkAlert = alerts.find((a) => a.id.includes('thyroid-calcium-milk'));
    expect(milkAlert).toBeDefined();
    expect(milkAlert?.severity).toBe('WARNING');
  });

  it('triggers Metronidazole + Alcohol disulfiram-like reaction rule (CRITICAL)', () => {
    const flagyl: Medicine = {
      id: 'm-flagyl',
      brandName: 'Metrogyl 400',
      genericName: 'Metronidazole 400mg',
      form: 'TABLET',
      isFDC: false,
      composition: [{ saltName: 'Metronidazole', strengthMg: 400 }],
      maxDailyDoseMg: { Metronidazole: 2000 },
      frequency: 'TDS',
      dailyFrequencyCount: 3,
      foodTiming: 'AFTER_FOOD',
    };

    const alerts = checkFoodDrugInteractions([flagyl]);
    const alcAlert = alerts.find((a) => a.id.includes('metronidazole-alcohol'));
    expect(alcAlert).toBeDefined();
    expect(alcAlert?.severity).toBe('CRITICAL');
  });

  it('triggers Atorvastatin + Grapefruit Juice CYP3A4 inhibition rule', () => {
    const atorva: Medicine = {
      id: 'm-atorva',
      brandName: 'Atorva 20',
      genericName: 'Atorvastatin Calcium 20mg',
      form: 'TABLET',
      isFDC: false,
      composition: [{ saltName: 'Atorvastatin', strengthMg: 20 }],
      maxDailyDoseMg: { Atorvastatin: 80 },
      frequency: 'HS',
      dailyFrequencyCount: 1,
      foodTiming: 'AFTER_FOOD',
    };

    const alerts = checkFoodDrugInteractions([atorva]);
    const gfAlert = alerts.find((a) => a.id.includes('statin-grapefruit'));
    expect(gfAlert).toBeDefined();
    expect(gfAlert?.severity).toBe('WARNING');
  });

  it('triggers Ciprofloxacin + Dairy chelation rule', () => {
    const cifran: Medicine = {
      id: 'm-cifran',
      brandName: 'Cifran 500',
      genericName: 'Ciprofloxacin 500mg',
      form: 'TABLET',
      isFDC: false,
      composition: [{ saltName: 'Ciprofloxacin', strengthMg: 500 }],
      maxDailyDoseMg: { Ciprofloxacin: 1500 },
      frequency: 'BD',
      dailyFrequencyCount: 2,
      foodTiming: 'AFTER_FOOD',
    };

    const alerts = checkFoodDrugInteractions([cifran]);
    const dairyAlert = alerts.find((a) => a.id.includes('fluoroquinolone-dairy'));
    expect(dairyAlert).toBeDefined();
    expect(dairyAlert?.severity).toBe('WARNING');
  });

  it('triggers Paracetamol + Alcohol hepatotoxicity caution rule', () => {
    const dolo: Medicine = {
      id: 'm-dolo',
      brandName: 'Dolo 650',
      genericName: 'Paracetamol 650mg',
      form: 'TABLET',
      isFDC: false,
      composition: [{ saltName: 'Paracetamol', strengthMg: 650 }],
      maxDailyDoseMg: { Paracetamol: 4000 },
      frequency: 'TDS',
      dailyFrequencyCount: 3,
      foodTiming: 'AFTER_FOOD',
    };

    const alerts = checkFoodDrugInteractions([dolo]);
    const alcAlert = alerts.find((a) => a.id.includes('paracetamol-alcohol'));
    expect(alcAlert).toBeDefined();
    expect(alcAlert?.severity).toBe('CAUTION');
  });

  it('triggers MAOI + Tyramine fermented food hypertensive crisis rule (CRITICAL)', () => {
    const selegiline: Medicine = {
      id: 'm-selegiline',
      brandName: 'Eldepryl 5mg',
      genericName: 'Selegiline HCl 5mg',
      form: 'TABLET',
      isFDC: false,
      composition: [{ saltName: 'Selegiline', strengthMg: 5 }],
      maxDailyDoseMg: { Selegiline: 10 },
      frequency: 'BD',
      dailyFrequencyCount: 2,
      foodTiming: 'AFTER_FOOD',
    };

    const alerts = checkFoodDrugInteractions([selegiline]);
    const tyramineAlert = alerts.find((a) => a.id.includes('maoi-tyramine-cheese'));
    expect(tyramineAlert).toBeDefined();
    expect(tyramineAlert?.severity).toBe('CRITICAL');
  });
});

describe('foodDrugEngine - False-Positive Prevention & Exact Matching', () => {
  it('does NOT trigger grapefruit rules for mosambi juice', () => {
    const atorva: Medicine = {
      id: 'm-atorva',
      brandName: 'Atorva 20',
      genericName: 'Atorvastatin 20mg',
      form: 'TABLET',
      isFDC: false,
      composition: [{ saltName: 'Atorvastatin', strengthMg: 20 }],
      maxDailyDoseMg: { Atorvastatin: 80 },
      frequency: 'HS',
      dailyFrequencyCount: 1,
      foodTiming: 'AFTER_FOOD',
    };

    // Filter specifically for mosambi_juice
    const mosambiAlerts = checkFoodDrugInteractions([atorva], ['mosambi_juice']);
    expect(mosambiAlerts.length).toBe(0);

    // Filter for grapefruit_juice -> should trigger
    const gfAlerts = checkFoodDrugInteractions([atorva], ['grapefruit_juice']);
    expect(gfAlerts.length).toBe(1);
  });

  it('does NOT trigger alcohol interaction for Paracetamol + Milk/Dairy', () => {
    const dolo: Medicine = {
      id: 'm-dolo',
      brandName: 'Dolo 650',
      genericName: 'Paracetamol 650mg',
      form: 'TABLET',
      isFDC: false,
      composition: [{ saltName: 'Paracetamol', strengthMg: 650 }],
      maxDailyDoseMg: { Paracetamol: 4000 },
      frequency: 'TDS',
      dailyFrequencyCount: 3,
      foodTiming: 'AFTER_FOOD',
    };

    const milkAlerts = checkFoodDrugInteractions([dolo], ['milk']);
    expect(milkAlerts.length).toBe(0);
  });

  it('does NOT trigger iron interaction for unrelated salts containing letters "iron" (e.g. ondansetron)', () => {
    const emeset: Medicine = {
      id: 'm-emeset',
      brandName: 'Emeset 4',
      genericName: 'Ondansetron 4mg',
      form: 'TABLET',
      isFDC: false,
      composition: [{ saltName: 'Ondansetron', strengthMg: 4 }],
      maxDailyDoseMg: { Ondansetron: 16 },
      frequency: 'BD',
      dailyFrequencyCount: 2,
      foodTiming: 'AFTER_FOOD',
    };

    const teaAlerts = checkFoodDrugInteractions([emeset], ['chai_tea']);
    expect(teaAlerts.length).toBe(0);
  });

  it('filters strictly by selectedFoods when array is provided', () => {
    const warfarin: Medicine = {
      id: 'm-warfarin',
      brandName: 'Uniwarfin 5mg',
      genericName: 'Warfarin 5mg',
      form: 'TABLET',
      isFDC: false,
      composition: [{ saltName: 'Warfarin', strengthMg: 5 }],
      maxDailyDoseMg: { Warfarin: 10 },
      frequency: 'OD',
      dailyFrequencyCount: 1,
      foodTiming: 'AFTER_FOOD',
    };

    // Only test papaya
    const papayaAlerts = checkFoodDrugInteractions([warfarin], ['papaya']);
    expect(papayaAlerts.length).toBe(1);
    expect(papayaAlerts[0].id).toContain('papaya');
    expect(papayaAlerts.some((a) => a.id.includes('leafy-greens'))).toBe(false);
  });

  it('returns empty array for empty regimen', () => {
    expect(checkFoodDrugInteractions([])).toEqual([]);
  });
});
