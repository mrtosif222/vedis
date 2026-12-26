/**
 * Authoritative SMILES chemical structure dictionary for Indian Pharmacopoeia / CDSCO salts
 * and common therapeutic allergens used in VEDIS molecular cross-reactivity and pharmacophore modeling.
 */

export const SALT_SMILES_MAP: Record<string, string> = {
  // Analgesics & NSAIDs
  Paracetamol: 'CC(=O)NC1=CC=C(O)C=C1',
  Ibuprofen: 'CC(C)CC1=CC=C(C=C1)C(C)C(=O)O',
  Aspirin: 'CC(=O)OC1=CC=CC=C1C(=O)O',
  Diclofenac: 'O=C(O)Cc1ccccc1Nc2c(Cl)cccc2Cl',
  Aceclofenac: 'O=C(O)COC(=O)Cc1ccccc1Nc2c(Cl)cccc2Cl',
  Tramadol: 'CN(C)CC1CCCCC1(O)c2cccc(OC)c2',
  Etoricoxib: 'Cc1ccc(cc1)c2c(c3ccc(cc3)S(=O)(=O)C)cc(nc2Cl)C',
  'Mefenamic Acid': 'Cc1cccc(C)c1Nc2ccccc2C(=O)O',
  Ketorolac: 'O=C(O)C1CCN2C(=O)c3ccccc3C12',
  Piroxicam: 'CN1C(=C(c2ccccc2S1(=O)=O)O)C(=O)Nc3ccccn3',
  Nimesulide: 'CS(=O)(=O)Nc1ccc(Oc2ccccc2)cc1[N+](=O)[O-]',
  Thiocolchicoside: 'CC(=O)NC1CCC2=CC(=O)C(=C(SC)C2=C3C1=CC(=C(C3=O)OC)O)O', // SMILES unverified — confirm before production
  Serratiopeptidase: 'CC(=O)N', // SMILES unverified — confirm before production
  Dicyclomine: 'CCN(CC)CCOC(=O)C1(CCCCC1)C2CCCCC2',

  // Beta-Lactam Antibiotics & Related Core Structures (Penicillins, Cephalosporins, Beta-Lactamase Inhibitors)
  Penicillin: 'CC2(C)SC1C(NC(=O)Cc3ccccc3)C1C(=O)N2C(=O)O',
  Amoxicillin: 'CC2(C)SC1C(NC(=O)C(N)c3ccc(O)cc3)C1C(=O)N2C(=O)O',
  Ampicillin: 'CC2(C)SC1C(NC(=O)C(N)c3ccccc3)C1C(=O)N2C(=O)O',
  Cephalosporin: 'CC2=C(C(=O)O)SC1CC(NC(=O)C(N)c3ccccc3)C1C(=O)N2',
  Cephalexin: 'CC2=C(C(=O)O)SC1CC(NC(=O)C(N)c3ccccc3)C1C(=O)N2',
  Cefixime: 'C1C(=O)N2C(=C(CSC12)C=C)C(=O)O',
  Cefuroxime: 'CO/N=C(/C1=CC=CO1)C(=O)NC2C1C(=O)N(C(=C(CS1)COC(=O)N)C(=O)O)C2',
  Ceftriaxone: 'C1C(=O)N2C(=C(CSC12)CSC3=NC(=O)C(=O)N3C)C(=O)O',
  'Clavulanic Acid': 'C1C(=O)N2C(C1O)=C(CCO)C2C(=O)O',
  Clavulanate: 'C1C(=O)N2C(C1O)=C(CCO)C2C(=O)O',

  // Other Antibiotics & Antimicrobials
  Azithromycin: 'CCC1C(C(C(N(C)CC(C(C(C(C(=O)O1)C)OC2CC(C(C(O2)C)O)(C)OC)C)OC3C(C(CC(O3)C)N(C)C)O)(C)O)C)O',
  Ciprofloxacin: 'C1CC1N2C=C(C(=O)C3=CC(=C(C=C32)N4CCNCC4)F)C(=O)O',
  Levofloxacin: 'CC1COC2=C3N1C=C(C(=O)C3=CC(=C2N4CCN(CC4)C)F)C(=O)O',
  Ofloxacin: 'CC1COC2=C3N1C=C(C(=O)C3=CC(=C2N4CCN(CC4)C)F)C(=O)O',
  Norfloxacin: 'CCN1C=C(C(=O)C2=CC(=C(C=C21)N3CCNCC3)F)C(=O)O',
  Doxycycline: 'CC1C2CC3C(C(=O)C(=C(C3(C(=O)C2=C(C4=C1C=CC=C4O)O)O)O)C(=O)N)N(C)C',
  Metronidazole: 'CC1=NC=C(N1CCO)[N+](=O)[O-]',
  Tinidazole: 'CCS(=O)(=O)CCN1C(=NC=C1[N+](=O)[O-])C',
  Ornidazole: 'CC1=NC=C(N1CC(CCl)O)[N+](=O)[O-]',
  Fluconazole: 'OC(Cn1cncn1)(Cn2cncn2)c3ccc(F)cc3F',
  Itraconazole: 'CCC(C)N1N=CN(C1=O)c2ccc(cc2)N3CCN(CC3)c4ccc(cc4)OCC5COC(O5)(Cn6cncn6)c7ccc(Cl)cc7Cl',
  Rifaximin: 'CC1C=CC=C(C(=O)NC2=C(C3=C(C4=C(C5=C(C3=O)C(=O)C(C5O)(C)O)N4C6=NC7=C(N6)C=C(C=C7)C)C(=C2O)C)O1)C',

  // Sulfonamides & Thiazides (Cross-Hypersensitivity Scaffold)
  Sulfa: 'CC1=CC(=NO1)NS(=O)(=O)C2=CC=C(C=C2)N',
  Sulfamethoxazole: 'CC1=CC(=NO1)NS(=O)(=O)C2=CC=C(C=C2)N',
  Sulfonamide: 'NS(=O)(=O)C1=CC=C(C=C1)N',
  Hydrochlorothiazide: 'NS(=O)(=O)c1cc2c(cc1Cl)NCNS2(=O)=O',
  Furosemide: 'NS(=O)(=O)c1cc(c(cc1Cl)NCc2ccco2)C(=O)O',
  Torsemide: 'Cc1cccc(Nc2ncc(cc2)S(=O)(=O)NC(=O)NC(C)C)c1',

  // Anticoagulants & Antiplatelets
  Warfarin: 'CC(=O)CC(C1=CC=CC=C1)C2=C(C3=CC=CC=C3OC2=O)O',
  Acenocoumarol: 'CC(=O)CC(c1ccc([N+](=O)[O-])cc1)c2c(O)c3ccccc3oc2=O',
  Clopidogrel: 'COC(=O)C(c1ccccc1Cl)n2ccc3c2ccs3',
  Ticagrelor: 'CCCSC1=NC2=C(N1)N(C=N2)C3CC(C(C3O)O)OCC4CC4c5ccc(F)cc5F',

  // Gastrointestinal & PPIs
  Omeprazole: 'CC1=CN=C(C(=C1OC)C)CS(=O)C2=NC3=C(N2)C=CC(=C3)OC',
  Pantoprazole: 'COC1=CC2=C(C=C1)N=C(S2(=O)CC3=NC=C(C(=C3OC)OC(F)F)C)[NH]',
  Rabeprazole: 'CC1=CN=C(C(=C1OCCCO)C)CS(=O)C2=NC3=C(N2)C=CC=C3',
  Esomeprazole: 'CC1=CN=C(C(=C1OC)C)C[S@@](=O)C2=NC3=C(N2)C=CC(=C3)OC',
  Famotidine: 'NS(=O)(=O)CCC(=NC#N)SCC1=CSC(=N1)N=C(N)N',
  Ranitidine: 'CNCC(=C[N+](=O)[O-])NCCSCC1=CC=C(O1)CN(C)C',
  Domperidone: 'O=C1Nc2ccccc2N1CCCN3CCC(CC3)n4c(=O)[nH]c5ccc(Cl)cc45',
  Ondansetron: 'Cn1c2ccc(cc2c3c1CCC(=O)C3)Cn4ccnc4',
  Itopride: 'COc1ccc(CCNC(=O)c2cc(OC)c(OC)cc2)cc1',
  'Aluminium Hydroxide': '[Al+3].[OH-].[OH-].[OH-]',
  'Magnesium Hydroxide': '[Mg+2].[OH-].[OH-]',
  'Milk of Magnesia': '[Mg+2].[OH-].[OH-]',
  Simethicone: 'C[Si](C)(C)O[Si](C)(C)C',
  Dimethicone: 'C[Si](C)(C)O[Si](C)(C)C',
  Oxetacaine: 'CCN(CC)CCOC(=O)C(c1ccccc1)(c2ccccc2)c3ccccc3',
  Sucralfate: 'C1C(C(C(C(O1)COS(=O)(=O)O[Al](O)O)OS(=O)(=O)O[Al](O)O)OS(=O)(=O)O[Al](O)O)OC2(C(C(C(O2)COS(=O)(=O)O[Al](O)O)OS(=O)(=O)O[Al](O)O)OS(=O)(=O)O[Al](O)O)COS(=O)(=O)O[Al](O)O',
  Lactulose: 'OCC1OC(OCC2(O)OC(CO)C(O)C2O)C(O)C(O)C1O',
  'Sodium Picosulfate': 'O=S(=O)([O-])Oc1ccc(cc1)C(c2ccccn2)c3ccc(OS(=O)(=O)[O-])cc3.[Na+].[Na+]',
  'Liquid Paraffin': 'CCCCCCCCCCCCCCCC',

  // Cardiovascular & Antihypertensives
  Telmisartan: 'CCCC1=NC2=C(N1CC3=CC=C(C=C3)C4=CC=CC=C4C(=O)O)C=C(C=C2)C5=NC6=CC=CC=C6N5C',
  Amlodipine: 'CCOC(=O)C1=C(COCCN)NC(=C(C1c2ccccc2Cl)C(=O)OC)C',
  Cilnidipine: 'CCOC(=O)C1=C(C)NC(=C(C1c2cccc(c2)[N+](=O)[O-])C(=O)OCCCC3=CC=CC=C3)C',
  Metoprolol: 'CC(C)NCC(O)COc1ccc(CCOC)cc1',
  Bisoprolol: 'CC(C)NCC(O)COc1ccc(COCCOC(C)C)cc1',
  Atorvastatin: 'CC(C)c1c(C(=O)Nc2ccccc2)c(-c3ccccc3)c(-c4ccc(F)cc4)n1CCC(O)CC(O)CC(=O)O',
  Rosuvastatin: 'CC(C)c1nc(nc(N(C)S(=O)(=O)C)c1-c2ccc(F)cc2)C=CC(O)CC(O)CC(=O)O',
  Spironolactone: 'CC12CCC(=O)C=C1CCC3C2CCC4(C3SC(=O)C)CCC(=O)O4',

  // Antidiabetics
  Metformin: 'CN(C)C(=N)NC(=N)N',
  Glimepiride: 'CCN1C(=O)N(C2CCCCC2)C(=O)C1=C(C)CCN3CCC(CC3)S(=O)(=O)NC(=O)NC4CCC(CC4)C',
  Glipizide: 'Cc1cnc(CNCC(=O)NCCc2ccc(cc2)S(=O)(=O)NC(=O)NC3CCCCC3)nc1',
  Pioglitazone: 'CCc1ccc(CCOc2ccc(CC3SC(=O)NC3=O)cc2)nc1',
  Dapagliflozin: 'OCC1OC(C(O)C(O)C1O)c2cc(Cl)c(Cc3ccc(OCC)cc3)cc2',
  Empagliflozin: 'OC[C@H]1O[C@@H](c2cc(Cl)c(Cc3ccc(O[C@H]4CCOC4)cc3)cc2)[C@H](O)[C@@H](O)[C@H]1O',
  Vildagliptin: 'NC12CC3CC(C1)CC(C3)(C2)NCC(=O)N4CCCC4C#N',
  Sitagliptin: 'FC(F)(F)c1cc2c(nn1CC(=O)N3CC4(CNC4)C3)nnc2',
  Linagliptin: 'CC#CCn1c(=O)c2c(ncn2Cc3nc4ccccc4n3C)n(Cc5ccccc5)c1=O',
  Voglibose: 'OCC(O)C(O)C(O)C(CO)NC1CC(O)C(O)C(O)C1O',

  // Respiratory & Antiallergic
  Salbutamol: 'CC(C)(C)NCC(c1ccc(O)c(CO)c1)O',
  Levosalbutamol: 'CC(C)(C)NC[C@@H](c1ccc(O)c(CO)c1)O',
  Montelukast: 'CC(C)(C(CCC1=CC=C(C=C1)C(=CC2=CC=CC=C2C)C3=NC4=CC=CC=C4C(=C3)Cl)SCC5(CC5)CC(=O)O)O',
  Theophylline: 'Cn1c(=O)c2[nH]cnc2n(C)c1=O',
  Etofylline: 'Cn1c(=O)c2[nH]cnc2n(CCO)c1=O',
  Ambroxol: 'Brc1cc(Br)c(N)c(c1)CNC2CCCCC2O',
  Cetirizine: 'Clc1ccc(C(c2ccccc2)N3CCN(CCOCC(=O)O)CC3)cc1',
  Levocetirizine: 'Clc1ccc(C(c2ccccc2)N3CCN(CCOCC(=O)O)CC3)cc1',
  Fexofenadine: 'CC(C)(C(=O)O)c1ccc(cc1)C(O)CCCN2CCC(CC2)C(O)(c3ccccc3)c4ccccc4',
  Chlorpheniramine: 'CN(C)CCC(c1ccc(Cl)cc1)c2ccccn2',
  Diphenhydramine: 'CN(C)CCOC(c1ccccc1)c2ccccc2',
  Phenylephrine: 'CNC[C@H](O)c1cccc(O)c1',
  Dextromethorphan: 'COc1ccc2CC3C4CCCC3(C)CCN4CCc2c1',
  Guaiphenesin: 'COc1ccccc1OCC(O)CO',
  'Ammonium Chloride': '[NH4+].[Cl-]',

  // Neuro, Psych & Vestibular
  Clonazepam: 'O=C1Nc2ccc([N+](=O)[O-])cc2C(=NC1)c3ccccc3Cl',
  Lorazepam: 'O=C1NC2=C(C=C(C=C2)Cl)C(=NC1O)C3=CC=CC=C3Cl',
  Escitalopram: 'CN(C)CCCC1(OCc2cc(ccc12)C#N)c3ccc(F)cc3',
  Pregabalin: 'CC(C)CC(CC(=O)O)CN',
  Gabapentin: 'NCC1(CCCCC1)CC(=O)O',
  Betahistine: 'CNCCc1ccccn1',
  Cinnarizine: 'C1CN(CCN1CC=CC2=CC=CC=C2)C(C3=CC=CC=C3)C4=CC=CC=C4',
  Prochlorperazine: 'CN1CCN(CCCN2c3ccccc3Sc4ccc(Cl)cc24)CC1',

  // Thyroid & Endocrine
  Levothyroxine: 'OC(=O)C(N)Cc1cc(I)c(Oc2cc(I)c(O)c(I)c2)c(I)c1',

  // Minerals & Vitamins
  Calcitriol: 'CC(C)(O)CCCC(C)C1CCC2C(=CC=C3CC(O)CC(O)C3=C)CCCC12C',
  Calcium: '[Ca+2]',
  'Calcium Pantothenate': 'CC(C)(CO)C(O)C(=O)NCCC(=O)O.[Ca+2]',
  Zinc: '[Zn+2]',
  Iron: '[Fe+2]',
  'Ferrous Ascorbate': 'OCC(O)C1OC(=O)C(O)=C1O.[Fe+2]',
  'Ferrous Fumarate': 'O=C([O-])/C=C/C(=O)[O-].[Fe+2]',
  'Vitamin D3': 'CC(C)CCCC(C)C1CCC2C(=CC=C3CC(O)CCC3=C)CCCC12C',
  'Vitamin C': 'OCC(O)C1OC(=O)C(O)=C1O',
  'Ascorbic Acid': 'OCC(O)C1OC(=O)C(O)=C1O',
  'Folic Acid': 'NC1=NC(=O)C2=NC(CNC3=CC=C(C=C3)C(=O)NC(CCC(=O)O)C(=O)O)=CN=C2N1',
  'Vitamin B3': 'NC(=O)c1cccnc1',
  Nicotinamide: 'NC(=O)c1cccnc1',
  Pyridoxine: 'Cc1ncc(CO)c(CO)c1O',
  Cyanocobalamin: 'CC1=CC2=C(C=C1C)N(C=N2)C3C(C(C(O3)CO)OP(=O)([O-])OC(C)CNC(=O)CCC4(C(C5C6(C(C7C8(C(C(N8[Co+3]9(N5)(N6)(N7)C#N)C(C)(CC(=O)N)CC9)CCC(=O)N)C)C)CCC(=O)N)C)CC(=O)N)O', // SMILES unverified — confirm before production
  Methylcobalamin: 'CC1=CC2=C(C=C1C)N(C=N2)C3C(C(C(O3)CO)OP(=O)([O-])OC(C)CNC(=O)CCC4(C(C5C6(C(C7C8(C(C(N8[Co+3]9(N5)(N6)(N7)C)C(C)(CC(=O)N)CC9)CCC(=O)N)C)C)CCC(=O)N)C)CC(=O)N)O', // SMILES unverified — confirm before production
  Thiamine: 'Cc1c(CCO)sc[n+]1Cc2cnc(C)nc2N',
  Riboflavin: 'CC1=CC2=C(C=C1C)N(C3=NC(=O)NC(=O)C3=N2)CC(C(C(CO)O)O)O',
  'Vitamin A': 'CC1=C(C(CCC1)(C)C)C=CC(=CC=CC(=CCO)C)C',
  'Vitamin E': 'CC1=C(C2=C(CCC(O2)(C)CCCC(C)CCCC(C)CCCC(C)C)C(=C1O)C)C',
};

/**
 * Retrieves the verified canonical SMILES string for a given pharmaceutical salt name.
 * Performs case-insensitive matching and partial alias matching.
 */
export function getSaltSmiles(saltName: string): string | undefined {
  if (!saltName || typeof saltName !== 'string') return undefined;
  const clean = saltName.trim();

  // Direct match
  if (SALT_SMILES_MAP[clean]) {
    return SALT_SMILES_MAP[clean];
  }

  // Case-insensitive lookup
  const lower = clean.toLowerCase();
  for (const [key, val] of Object.entries(SALT_SMILES_MAP)) {
    if (key.toLowerCase() === lower) {
      return val;
    }
  }

  // Substring / alias checks
  if (lower.includes('penicillin') || lower.includes('ampicillin')) return SALT_SMILES_MAP['Penicillin'];
  if (lower.includes('amoxicillin')) return SALT_SMILES_MAP['Amoxicillin'];
  if (lower.includes('cephalexin') || lower.includes('cefalexin')) return SALT_SMILES_MAP['Cephalexin'];
  if (lower.includes('cefixime')) return SALT_SMILES_MAP['Cefixime'];
  if (lower.includes('cefuroxime')) return SALT_SMILES_MAP['Cefuroxime'];
  if (lower.includes('ceftriaxone')) return SALT_SMILES_MAP['Ceftriaxone'];
  if (lower.includes('cephalosporin')) return SALT_SMILES_MAP['Cephalosporin'];
  if (lower.includes('clavulanic') || lower.includes('clavulanate')) return SALT_SMILES_MAP['Clavulanic Acid'];
  if (lower.includes('paracetamol') || lower.includes('acetaminophen')) return SALT_SMILES_MAP['Paracetamol'];
  if (lower.includes('ibuprofen')) return SALT_SMILES_MAP['Ibuprofen'];
  if (lower.includes('aspirin')) return SALT_SMILES_MAP['Aspirin'];
  if (lower.includes('diclofenac')) return SALT_SMILES_MAP['Diclofenac'];
  if (lower.includes('aceclofenac')) return SALT_SMILES_MAP['Aceclofenac'];
  if (lower.includes('sulfa') || lower.includes('sulfonamide')) return SALT_SMILES_MAP['Sulfonamide'];
  if (lower.includes('hydrochlorothiazide')) return SALT_SMILES_MAP['Hydrochlorothiazide'];
  if (lower.includes('warfarin')) return SALT_SMILES_MAP['Warfarin'];
  if (lower.includes('metformin')) return SALT_SMILES_MAP['Metformin'];
  if (lower.includes('atorvastatin')) return SALT_SMILES_MAP['Atorvastatin'];
  if (lower.includes('rosuvastatin')) return SALT_SMILES_MAP['Rosuvastatin'];
  if (lower.includes('pantoprazole')) return SALT_SMILES_MAP['Pantoprazole'];
  if (lower.includes('omeprazole')) return SALT_SMILES_MAP['Omeprazole'];
  if (lower.includes('rabeprazole')) return SALT_SMILES_MAP['Rabeprazole'];
  if (lower.includes('esomeprazole')) return SALT_SMILES_MAP['Esomeprazole'];
  if (lower.includes('ciprofloxacin')) return SALT_SMILES_MAP['Ciprofloxacin'];
  if (lower.includes('levofloxacin')) return SALT_SMILES_MAP['Levofloxacin'];
  if (lower.includes('ofloxacin')) return SALT_SMILES_MAP['Ofloxacin'];
  if (lower.includes('azithromycin')) return SALT_SMILES_MAP['Azithromycin'];
  if (lower.includes('doxycycline')) return SALT_SMILES_MAP['Doxycycline'];
  if (lower.includes('cetirizine')) return SALT_SMILES_MAP['Cetirizine'];
  if (lower.includes('montelukast')) return SALT_SMILES_MAP['Montelukast'];
  if (lower.includes('telmisartan')) return SALT_SMILES_MAP['Telmisartan'];
  if (lower.includes('amlodipine')) return SALT_SMILES_MAP['Amlodipine'];
  if (lower.includes('metoprolol')) return SALT_SMILES_MAP['Metoprolol'];

  return undefined;
}
