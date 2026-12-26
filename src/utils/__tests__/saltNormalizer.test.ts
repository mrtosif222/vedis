import { describe, it, expect } from 'vitest';
import {
  normalizeSaltKey,
  stripSaltEsterSuffix,
  getSaltLookupKeys,
  isNonMassUnit,
} from '../saltNormalizer';

describe('saltNormalizer - Indian/British Spelling & Ester Normalization', () => {
  it('normalizes Indian/British spellings and common CSV typos', () => {
    expect(normalizeSaltKey('Amoxycillin')).toBe('amoxicillin');
    expect(normalizeSaltKey('Tazobactum')).toBe('tazobactam');
    expect(normalizeSaltKey('Acetaminophen')).toBe('paracetamol');
    expect(normalizeSaltKey('Frusemide')).toBe('furosemide');
    expect(normalizeSaltKey('Cholecalciferol')).toBe('vitamin d3');
    expect(normalizeSaltKey('Methylcobalamin')).toBe('vitamin b12');
    expect(normalizeSaltKey('Pyridoxine')).toBe('vitamin b6');
  });

  it('strips pharmaceutical ester and salt suffixes to base clinical molecule', () => {
    expect(stripSaltEsterSuffix('Metoprolol Succinate')).toBe('metoprolol');
    expect(stripSaltEsterSuffix('Escitalopram Oxalate')).toBe('escitalopram');
    expect(stripSaltEsterSuffix('Cefpodoxime Proxetil')).toBe('cefpodoxime');
    expect(stripSaltEsterSuffix('Olmesartan Medoxomil')).toBe('olmesartan');
    expect(stripSaltEsterSuffix('Chlorpheniramine Maleate')).toBe('chlorpheniramine');
    expect(stripSaltEsterSuffix('Diclofenac Sodium')).toBe('diclofenac');
    expect(stripSaltEsterSuffix('Amoxycillin Trihydrate')).toBe('amoxicillin');
  });

  it('preserves mineral/electrolyte names without over-stripping', () => {
    expect(stripSaltEsterSuffix('Calcium Carbonate')).toBe('calcium carbonate');
    expect(stripSaltEsterSuffix('Ferrous Ascorbate')).toBe('ferrous ascorbate');
  });

  it('produces ordered lookup keys from specific to base molecule', () => {
    expect(getSaltLookupKeys('Cefpodoxime Proxetil')).toEqual([
      'cefpodoxime proxetil',
      'cefpodoxime',
    ]);
    expect(getSaltLookupKeys('Amoxycillin')).toEqual(['amoxicillin']);
  });

  it('correctly classifies non-mass units vs mass/liquid units', () => {
    expect(isNonMassUnit('%', '0.05% w/w')).toBe(true);
    expect(isNonMassUnit('IU', '1000 IU')).toBe(true);
    expect(isNonMassUnit('spores', '120 million spores')).toBe(true);
    expect(isNonMassUnit('ml', '5ml')).toBe(true);
    expect(isNonMassUnit(undefined, '500mg')).toBe(false);
    expect(isNonMassUnit('mg/5ml', '30mg/5ml')).toBe(false);
    expect(isNonMassUnit('mcg', '50mcg')).toBe(false);
  });
});
