import { SALT_SMILES_MAP } from './saltSmiles';

export interface PharmaSmilesEntry {
  canonicalName: string;
  class: string;
  smiles: string;
}

export const PHARMA_SMILES_DATABASE: Record<string, PharmaSmilesEntry> = {
  Paracetamol: {
    canonicalName: 'Paracetamol',
    class: 'Analgesic / Antipyretic',
    smiles: SALT_SMILES_MAP['Paracetamol'],
  },
  Ibuprofen: {
    canonicalName: 'Ibuprofen',
    class: 'NSAID (Arylpropionic Acid)',
    smiles: SALT_SMILES_MAP['Ibuprofen'],
  },
  Aspirin: {
    canonicalName: 'Aspirin',
    class: 'Salicylate / Antiplatelet',
    smiles: SALT_SMILES_MAP['Aspirin'],
  },
  Diclofenac: {
    canonicalName: 'Diclofenac',
    class: 'NSAID (Arylacetic Acid)',
    smiles: SALT_SMILES_MAP['Diclofenac'],
  },
  Penicillin: {
    canonicalName: 'Penicillin',
    class: 'Beta-Lactam Antibiotic',
    smiles: SALT_SMILES_MAP['Penicillin'],
  },
  Amoxicillin: {
    canonicalName: 'Amoxicillin',
    class: 'Aminopenicillin (Beta-Lactam)',
    smiles: SALT_SMILES_MAP['Amoxicillin'],
  },
  Cephalexin: {
    canonicalName: 'Cephalexin',
    class: '1st Gen Cephalosporin (Beta-Lactam)',
    smiles: SALT_SMILES_MAP['Cephalexin'],
  },
  Cefixime: {
    canonicalName: 'Cefixime',
    class: '3rd Gen Cephalosporin (Beta-Lactam)',
    smiles: SALT_SMILES_MAP['Cefixime'],
  },
  Cefuroxime: {
    canonicalName: 'Cefuroxime',
    class: '2nd Gen Cephalosporin (Beta-Lactam)',
    smiles: SALT_SMILES_MAP['Cefuroxime'],
  },
  Sulfamethoxazole: {
    canonicalName: 'Sulfamethoxazole',
    class: 'Arylsulfonamide Antibacterial',
    smiles: SALT_SMILES_MAP['Sulfamethoxazole'],
  },
  Hydrochlorothiazide: {
    canonicalName: 'Hydrochlorothiazide',
    class: 'Thiazide / Sulfonamide Diuretic',
    smiles: SALT_SMILES_MAP['Hydrochlorothiazide'],
  },
  Warfarin: {
    canonicalName: 'Warfarin',
    class: '4-Hydroxycoumarin Anticoagulant',
    smiles: SALT_SMILES_MAP['Warfarin'],
  },
  Omeprazole: {
    canonicalName: 'Omeprazole',
    class: 'Proton Pump Inhibitor (Benzimidazole)',
    smiles: SALT_SMILES_MAP['Omeprazole'],
  },
  Pantoprazole: {
    canonicalName: 'Pantoprazole',
    class: 'Proton Pump Inhibitor (Benzimidazole)',
    smiles: SALT_SMILES_MAP['Pantoprazole'],
  },
  Ciprofloxacin: {
    canonicalName: 'Ciprofloxacin',
    class: 'Fluoroquinolone',
    smiles: SALT_SMILES_MAP['Ciprofloxacin'],
  },
  Azithromycin: {
    canonicalName: 'Azithromycin',
    class: 'Macrolide Antibiotic',
    smiles: SALT_SMILES_MAP['Azithromycin'],
  },
  Atorvastatin: {
    canonicalName: 'Atorvastatin',
    class: 'HMG-CoA Reductase Inhibitor',
    smiles: SALT_SMILES_MAP['Atorvastatin'],
  },
  Metformin: {
    canonicalName: 'Metformin',
    class: 'Biguanide Antidiabetic',
    smiles: SALT_SMILES_MAP['Metformin'],
  },
};
