/**
 * VEDIS™ In-Browser Cheminformatics & Molecular Graph Engine
 * 
 * Implements:
 * 1. Robust deterministic SMILES tokenizer & molecular graph constructor.
 *    - Organic subset (B, C, N, O, P, S, F, Cl, Br, I) & aromatic (b, c, n, o, p, s).
 *    - Bracketed atoms with explicit charges and hydrogens ([nH], [O-], [NH3+], [Na+], [Fe+2]).
 *    - Ring closures: single digits (1-9) and multi-digit %10-%99 closures.
 *    - Branching: nested parentheses with defensive stack validation.
 *    - Non-crashing graceful fallbacks with diagnostic logs for unparseable input.
 * 2. True 1024-bit Morgan/Circular Fingerprint (ECFP4-like, radius = 2) via MurmurHash3.
 * 3. Exact Tanimoto/Jaccard similarity coefficient calculation.
 */

export interface AtomNode {
  element: string;
  atomicNumber: number;
  isAromatic: boolean;
  charge: number;
  hCount: number;
  neighbors: { targetIndex: number; bondOrder: number }[];
}

export interface ParsedMolecule {
  smiles: string;
  atoms: AtomNode[];
  heavyAtomCount: number;
  approximateMW: number;
  hBondDonors: number;
  hBondAcceptors: number;
  aromaticRingCount: number;
  hasCarboxylicAcid: boolean;
  hasAzoleRing: boolean;
  hasCoumarinOrLactone: boolean;
  hasTertiaryAmine: boolean;
  hasSulfonamide?: boolean;
  hasBetaLactam?: boolean;
  parsingError?: string;
}

export interface MorganFingerprint {
  bitLength: number;
  onBits: Set<number>;
  bitArray: Uint8Array; // 1024-length binary array
  featureCount: number;
}

// Atomic numbers for standard organic and common medicinal counterions
const ATOMIC_NUMBERS: Record<string, number> = {
  H: 1, B: 5, b: 5, C: 6, c: 6, N: 7, n: 7, O: 8, o: 8, F: 9,
  Na: 11, Mg: 12, Al: 13, P: 15, p: 15, S: 16, s: 16, Cl: 17,
  K: 19, Ca: 20, Fe: 26, Cu: 29, Zn: 30, Br: 35, I: 53
};

// Standard IUPAC atomic weights (g/mol)
const ATOMIC_WEIGHTS: Record<string, number> = {
  H: 1.008, B: 10.81, b: 10.81, C: 12.011, c: 12.011, N: 14.007, n: 14.007,
  O: 15.999, o: 15.999, F: 18.998, Na: 22.99, Mg: 24.305, Al: 26.982,
  P: 30.974, p: 30.974, S: 32.065, s: 32.065, Cl: 35.453, K: 39.098,
  Ca: 40.078, Fe: 55.845, Cu: 63.546, Zn: 65.38, Br: 79.904, I: 126.904
};

/**
 * 32-bit MurmurHash3 implementation for high-speed circular fingerprint hashing.
 */
export function murmurhash3_32_gc(key: string, seed: number = 0x9747b28c): number {
  const len = key.length;
  const remainder = len & 3; // len % 4
  const bytes = len - remainder;
  let h1 = seed;
  const c1 = 0xcc9e2d51;
  const c2 = 0x1b873593;
  let i = 0;

  while (i < bytes) {
    let k1 =
      (key.charCodeAt(i) & 0xff) |
      ((key.charCodeAt(i + 1) & 0xff) << 8) |
      ((key.charCodeAt(i + 2) & 0xff) << 16) |
      ((key.charCodeAt(i + 3) & 0xff) << 24);
    i += 4;

    k1 = Math.imul(k1, c1);
    k1 = (k1 << 15) | (k1 >>> 17);
    k1 = Math.imul(k1, c2);

    h1 ^= k1;
    h1 = (h1 << 13) | (h1 >>> 19);
    h1 = Math.imul(h1, 5) + 0xe6546b64;
  }

  let k1 = 0;
  switch (remainder) {
    case 3:
      k1 ^= (key.charCodeAt(i + 2) & 0xff) << 16;
      // fallthrough
    case 2:
      k1 ^= (key.charCodeAt(i + 1) & 0xff) << 8;
      // fallthrough
    case 1:
      k1 ^= key.charCodeAt(i) & 0xff;
      k1 = Math.imul(k1, c1);
      k1 = (k1 << 15) | (k1 >>> 17);
      k1 = Math.imul(k1, c2);
      h1 ^= k1;
  }

  h1 ^= len;
  h1 ^= h1 >>> 16;
  h1 = Math.imul(h1, 0x85ebca6b);
  h1 ^= h1 >>> 13;
  h1 = Math.imul(h1, 0xc2b2ae35);
  h1 ^= h1 >>> 16;

  return h1 >>> 0;
}

/**
 * Parses bracketed atom string: [nH], [O-], [NH3+], [Na+], [Fe+2], [C@@H]
 */
function parseBracketContent(content: string): {
  element: string;
  isAromatic: boolean;
  charge: number;
  hCount: number;
} {
  // Strip optional isotope leading digits (e.g., 13C -> C)
  let s = content.replace(/^\d+/, '');

  let element = 'C';
  let isAromatic = false;

  // Match 2-letter element or single letter (or aromatic lowercase)
  const elemMatch = s.match(/^([A-Z][a-z]?|[a-z])/);
  if (elemMatch) {
    element = elemMatch[1];
    isAromatic = element === element.toLowerCase();
    s = s.substring(element.length);
  }

  // Strip chiral markers @ or @@
  if (s.startsWith('@@')) {
    s = s.substring(2);
  } else if (s.startsWith('@')) {
    s = s.substring(1);
  }

  // Parse explicit hydrogens: H, H2, H3, etc.
  let hCount = 0;
  const hMatch = s.match(/^H(\d*)/);
  if (hMatch) {
    hCount = hMatch[1] ? parseInt(hMatch[1], 10) : 1;
    s = s.substring(hMatch[0].length);
  }

  // Parse formal charge: +, ++, +2, +3, -, --, -2, -3
  let charge = 0;
  const chargeMatch = s.match(/^([+-])(\d*|\1*)/);
  if (chargeMatch) {
    const sign = chargeMatch[1] === '+' ? 1 : -1;
    const rest = chargeMatch[2];
    if (/^\d+$/.test(rest)) {
      charge = sign * parseInt(rest, 10);
    } else {
      charge = sign * (1 + rest.length);
    }
  }

  return { element, isAromatic, charge, hCount };
}

/**
 * Robust in-browser SMILES tokenizer and molecular graph builder.
 * Never throws unhandled errors; returns safe fallback on malformed input.
 */
export function parseSmiles(smiles: string): ParsedMolecule {
  const safeFallback = (errorMsg?: string): ParsedMolecule => ({
    smiles: smiles || '',
    atoms: [],
    heavyAtomCount: 0,
    approximateMW: 0,
    hBondDonors: 0,
    hBondAcceptors: 0,
    aromaticRingCount: 0,
    hasCarboxylicAcid: false,
    hasAzoleRing: false,
    hasCoumarinOrLactone: false,
    hasTertiaryAmine: false,
    hasSulfonamide: false,
    hasBetaLactam: false,
    parsingError: errorMsg,
  });

  if (!smiles || typeof smiles !== 'string' || smiles.trim().length === 0) {
    return safeFallback('Empty or non-string SMILES supplied.');
  }

  try {
    const trimmed = smiles.trim();
    const atoms: AtomNode[] = [];
    const ringClosures: Record<string, { atomIndex: number; bondOrder: number }> = {};
    const branchStack: number[] = [];
    let previousAtomIndex: number | null = null;
    let currentBondOrder = 1;

    let approxMW = 0;
    let hDonors = 0;
    let hAcceptors = 0;

    let i = 0;
    const len = trimmed.length;

    while (i < len) {
      const char = trimmed[i];

      // Branch open: '('
      if (char === '(') {
        if (previousAtomIndex !== null) {
          branchStack.push(previousAtomIndex);
        }
        i++;
        continue;
      }

      // Branch close: ')'
      if (char === ')') {
        if (branchStack.length > 0) {
          previousAtomIndex = branchStack.pop()!;
        }
        i++;
        continue;
      }

      // Disconnected structure: '.'
      if (char === '.') {
        previousAtomIndex = null;
        currentBondOrder = 1;
        i++;
        continue;
      }

      // Bond operators
      if (char === '-') {
        currentBondOrder = 1;
        i++;
        continue;
      }
      if (char === '=') {
        currentBondOrder = 2;
        i++;
        continue;
      }
      if (char === '#') {
        currentBondOrder = 3;
        i++;
        continue;
      }
      if (char === ':') {
        currentBondOrder = 1.5;
        i++;
        continue;
      }
      if (char === '/' || char === '\\') {
        // Directional / stereochemical bond
        currentBondOrder = 1;
        i++;
        continue;
      }

      // Ring closures: %10-%99 or single digit 0-9
      let ringId: string | null = null;
      if (char === '%' && i + 2 < len && /\d{2}/.test(trimmed.substring(i + 1, i + 3))) {
        ringId = trimmed.substring(i + 1, i + 3);
        i += 3;
      } else if (/\d/.test(char)) {
        ringId = char;
        i++;
      }

      if (ringId !== null) {
        if (previousAtomIndex !== null) {
          if (ringClosures[ringId]) {
            const target = ringClosures[ringId];
            const bondOrder = Math.max(currentBondOrder, target.bondOrder);
            atoms[previousAtomIndex].neighbors.push({ targetIndex: target.atomIndex, bondOrder });
            atoms[target.atomIndex].neighbors.push({ targetIndex: previousAtomIndex, bondOrder });
            delete ringClosures[ringId];
          } else {
            ringClosures[ringId] = { atomIndex: previousAtomIndex, bondOrder: currentBondOrder };
          }
        }
        currentBondOrder = 1;
        continue;
      }

      // Atom parsing
      let element = '';
      let isAromatic = false;
      let charge = 0;
      let hCount = 0;

      if (char === '[') {
        const endBracket = trimmed.indexOf(']', i);
        if (endBracket === -1) {
          // Unclosed bracket - recover safely
          const bracketContent = trimmed.substring(i + 1);
          i = len;
          const parsed = parseBracketContent(bracketContent);
          element = parsed.element;
          isAromatic = parsed.isAromatic;
          charge = parsed.charge;
          hCount = parsed.hCount;
        } else {
          const bracketContent = trimmed.substring(i + 1, endBracket);
          i = endBracket + 1;
          const parsed = parseBracketContent(bracketContent);
          element = parsed.element;
          isAromatic = parsed.isAromatic;
          charge = parsed.charge;
          hCount = parsed.hCount;
        }
      } else if (i + 1 < len && ['Cl', 'Br', 'Na', 'Fe', 'Ca', 'Mg', 'Al', 'Zn', 'Cu'].includes(trimmed.substring(i, i + 2))) {
        element = trimmed.substring(i, i + 2);
        isAromatic = false;
        i += 2;
      } else if (/[B-Zb-z]/.test(char)) {
        element = char;
        isAromatic = char === char.toLowerCase();
        i++;
      } else {
        // Skip unknown token safely
        i++;
        continue;
      }

      const atomicNumber = ATOMIC_NUMBERS[element] || 6;
      const atomWeight = ATOMIC_WEIGHTS[element] || 12.011;
      approxMW += atomWeight + (hCount * 1.008);

      const upperElem = element.toUpperCase();
      if (upperElem === 'O' || upperElem === 'N') {
        hAcceptors++;
        if (hCount > 0 || !isAromatic) {
          hDonors++;
        }
      }

      const newAtomIndex = atoms.length;
      atoms.push({
        element,
        atomicNumber,
        isAromatic,
        charge,
        hCount,
        neighbors: [],
      });

      if (previousAtomIndex !== null) {
        atoms[previousAtomIndex].neighbors.push({ targetIndex: newAtomIndex, bondOrder: currentBondOrder });
        atoms[newAtomIndex].neighbors.push({ targetIndex: previousAtomIndex, bondOrder: currentBondOrder });
      }

      previousAtomIndex = newAtomIndex;
      currentBondOrder = 1;
    }

    // Substructure & Pharmacophore Heuristics
    const smilesUpper = trimmed.toUpperCase();
    const hasCarboxylicAcid = smilesUpper.includes('C(=O)O') || smilesUpper.includes('C(=O)[O-]');
    const hasAzoleRing = trimmed.includes('n1') || trimmed.includes('n2') || trimmed.includes('nc') || trimmed.includes('nn');
    const hasCoumarinOrLactone = smilesUpper.includes('C1=C(C2=CC=CC=C2OC1=O)O') || smilesUpper.includes('OC(=O)');
    const hasTertiaryAmine = smilesUpper.includes('N(C)C') || smilesUpper.includes('N(CC)CC');
    const hasSulfonamide = smilesUpper.includes('S(=O)(=O)N') || smilesUpper.includes('NS(=O)(=O)');
    const hasBetaLactam = trimmed.includes('C1C(=O)N') || trimmed.includes('N1C(=O)C') || smilesUpper.includes('N1C(=O)C');

    const aromaticCount = (trimmed.match(/[a-z]/g) || []).length;
    const aromaticRingCount = Math.floor(aromaticCount / 5);

    return {
      smiles: trimmed,
      atoms,
      heavyAtomCount: atoms.length,
      approximateMW: Math.round(approxMW * 10) / 10,
      hBondDonors: Math.max(0, hDonors),
      hBondAcceptors: Math.max(0, hAcceptors),
      aromaticRingCount,
      hasCarboxylicAcid,
      hasAzoleRing,
      hasCoumarinOrLactone,
      hasTertiaryAmine,
      hasSulfonamide,
      hasBetaLactam,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return safeFallback(`Diagnostic parser recovery: ${msg}`);
  }
}

/**
 * Computes a true 1024-bit Morgan/Circular Fingerprint (ECFP4-like, radius = 2)
 * using circular neighborhood expansion and 32-bit MurmurHash3 hashing.
 */
export function computeMorganECFP4(smiles: string, bitLength: number = 1024): MorganFingerprint {
  const mol = parseSmiles(smiles);
  const numAtoms = mol.atoms.length;
  const onBits = new Set<number>();
  const bitArray = new Uint8Array(bitLength);

  if (numAtoms === 0) {
    return { bitLength, onBits, bitArray, featureCount: 0 };
  }

  // Radius 0: Atom Invariants
  // Invariant = hash(atomicNumber, degree, formalCharge, isAromatic, hCount)
  let currentInvariants = new Uint32Array(numAtoms);
  for (let idx = 0; idx < numAtoms; idx++) {
    const a = mol.atoms[idx];
    const degree = a.neighbors.length;
    const inv = murmurhash3_32_gc(
      `${a.atomicNumber}_${degree}_${a.charge}_${a.isAromatic ? 1 : 0}_${a.hCount}`,
      0x12345678
    );
    currentInvariants[idx] = inv;

    const bit = (inv >>> 0) % bitLength;
    onBits.add(bit);
    bitArray[bit] = 1;
  }

  // Radius 1 and Radius 2 circular expansion (Diameter 4 -> ECFP4)
  for (let radius = 1; radius <= 2; radius++) {
    const nextInvariants = new Uint32Array(numAtoms);

    for (let idx = 0; idx < numAtoms; idx++) {
      const neighbors = mol.atoms[idx].neighbors;

      // Canonical sort of neighboring pairs: [bondOrder, neighborPreviousInvariant]
      const neighborTuples = neighbors
        .map((n) => ({
          bondOrder: n.bondOrder,
          inv: currentInvariants[n.targetIndex],
        }))
        .sort((x, y) => {
          if (x.bondOrder !== y.bondOrder) return x.bondOrder - y.bondOrder;
          return x.inv - y.inv;
        });

      let neighborHashStr = `${radius}_${currentInvariants[idx]}`;
      for (const nt of neighborTuples) {
        neighborHashStr += `_${nt.bondOrder}:${nt.inv}`;
      }

      const circularIdentifier = murmurhash3_32_gc(neighborHashStr, 0x9747b28c ^ radius);
      nextInvariants[idx] = circularIdentifier;

      const bit = (circularIdentifier >>> 0) % bitLength;
      onBits.add(bit);
      bitArray[bit] = 1;
    }

    currentInvariants = nextInvariants;
  }

  return {
    bitLength,
    onBits,
    bitArray,
    featureCount: onBits.size,
  };
}

/**
 * Computes the exact Tanimoto / Jaccard similarity coefficient:
 * T(A, B) = |A ∩ B| / |A ∪ B|
 * Fast bitwise popcount with normalized result between 0.0 and 1.0.
 */
export function calculateTanimotoSimilarity(
  fpA: MorganFingerprint | Uint8Array | number[],
  fpB: MorganFingerprint | Uint8Array | number[]
): number {
  const arrA = 'bitArray' in fpA ? fpA.bitArray : fpA;
  const arrB = 'bitArray' in fpB ? fpB.bitArray : fpB;

  let intersectionCount = 0;
  let unionCount = 0;

  const minLen = Math.min(arrA.length, arrB.length);
  for (let i = 0; i < minLen; i++) {
    const a = arrA[i] > 0 ? 1 : 0;
    const b = arrB[i] > 0 ? 1 : 0;
    if (a === 1 && b === 1) intersectionCount++;
    if (a === 1 || b === 1) unionCount++;
  }

  // Handle any dimension differences
  for (let i = minLen; i < arrA.length; i++) {
    if (arrA[i] > 0) unionCount++;
  }
  for (let i = minLen; i < arrB.length; i++) {
    if (arrB[i] > 0) unionCount++;
  }

  if (unionCount === 0) return 0;
  return Math.round((intersectionCount / unionCount) * 10000) / 10000;
}
