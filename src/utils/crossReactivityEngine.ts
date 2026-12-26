import { computeMorganECFP4, calculateTanimotoSimilarity, parseSmiles } from './chemEngine';

export interface CrossReactivityAssessment {
  tanimotoScore: number;
  sharedStructuralMotifs: string[];
  predictedCrossReactivityRisk: 'HIGH' | 'MODERATE' | 'LOW' | 'NEGLIGIBLE';
  clinicalExplanation: string;
}

function identifyPharmacophores(smiles: string) {
  const mol = parseSmiles(smiles);
  const upper = smiles.toUpperCase();
  const motifs: string[] = [];
  const hasBetaLactam = mol.hasBetaLactam || smiles.includes('C1C(=O)N') || upper.includes('N1C(=O)C');
  if (hasBetaLactam) motifs.push('Beta-Lactam Ring Core (IgE Cross-Hypersensitivity Risk)');
  const hasSulfonamide = mol.hasSulfonamide || upper.includes('S(=O)(=O)N') || upper.includes('NS(=O)(=O)');
  if (hasSulfonamide) motifs.push('Arylsulfonamide Pharmacophore (Sulfonamide Allergy Risk)');
  const hasHerqMotif = mol.hasTertiaryAmine && mol.aromaticRingCount >= 2;
  if (hasHerqMotif) motifs.push('hERG Channel Pore-Blocking Motif (QTc Prolongation Liability)');
  const hasCoumarin = mol.hasCoumarinOrLactone;
  if (hasCoumarin) motifs.push('4-Hydroxycoumarin Anticoagulant Scaffold');
  const hasAzole = mol.hasAzoleRing;
  if (hasAzole) motifs.push('Azole CYP450-Binding Heterocycle');
  const hasNsaidCarboxylic = mol.hasCarboxylicAcid && mol.aromaticRingCount >= 1;
  if (hasNsaidCarboxylic) motifs.push('Arylalkanoic Acid Scaffold (NSAID-class)');
  return { motifs, hasBetaLactam, hasSulfonamide, hasHerqMotif, hasCoumarin, hasAzole, hasNsaidCarboxylic };
}

export function assessCrossReactivity(smilesA: string, smilesB: string): CrossReactivityAssessment {
  const fpA = computeMorganECFP4(smilesA, 1024);
  const fpB = computeMorganECFP4(smilesB, 1024);
  const tanimotoScore = calculateTanimotoSimilarity(fpA, fpB);
  const pharmA = identifyPharmacophores(smilesA);
  const pharmB = identifyPharmacophores(smilesB);
  const sharedMotifs: string[] = [];
  if (pharmA.hasBetaLactam && pharmB.hasBetaLactam) sharedMotifs.push('Shared Beta-Lactam Core (High IgE Cross-Reactivity Risk)');
  if (pharmA.hasSulfonamide && pharmB.hasSulfonamide) sharedMotifs.push('Shared Arylsulfonamide Group');
  if (pharmA.hasHerqMotif && pharmB.hasHerqMotif) sharedMotifs.push('Shared hERG-Blocking Feature (Additive QTc Risk)');
  if (pharmA.hasCoumarin && pharmB.hasCoumarin) sharedMotifs.push('Shared Coumarin Scaffold (Duplicate Anticoagulation)');
  if (pharmA.hasAzole && pharmB.hasAzole) sharedMotifs.push('Shared Azole Heterocycle (Cumulative CYP Inhibition)');
  if (pharmA.hasNsaidCarboxylic && pharmB.hasNsaidCarboxylic) sharedMotifs.push('Shared NSAID Scaffold (Additive GI/Renal Toxicity)');

  let predictedCrossReactivityRisk: 'HIGH' | 'MODERATE' | 'LOW' | 'NEGLIGIBLE' = 'NEGLIGIBLE';
  let clinicalExplanation = '';
  if (tanimotoScore >= 0.75 || (pharmA.hasBetaLactam && pharmB.hasBetaLactam) || (pharmA.hasSulfonamide && pharmB.hasSulfonamide)) {
    predictedCrossReactivityRisk = 'HIGH';
    clinicalExplanation = `High structural similarity (${(tanimotoScore * 100).toFixed(1)}%) or shared high-risk pharmacophore. Real potential for cross-reactivity.`;
  } else if (tanimotoScore >= 0.45 || sharedMotifs.length > 0) {
    predictedCrossReactivityRisk = 'MODERATE';
    clinicalExplanation = `Moderate structural overlap (${(tanimotoScore * 100).toFixed(1)}%). Shared motifs: ${sharedMotifs.join('; ') || 'moderate resemblance'}.`;
  } else if (tanimotoScore >= 0.25) {
    predictedCrossReactivityRisk = 'LOW';
    clinicalExplanation = `Low structural similarity (${(tanimotoScore * 100).toFixed(1)}%). No major shared risk motifs.`;
  } else {
    clinicalExplanation = `Negligible structural homology (${(tanimotoScore * 100).toFixed(1)}%).`;
  }

  return { tanimotoScore, sharedStructuralMotifs: sharedMotifs, predictedCrossReactivityRisk, clinicalExplanation };
}
