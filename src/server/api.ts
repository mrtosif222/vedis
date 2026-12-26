import express, { Request, Response } from 'express';
import { VERIFIED_INDIAN_MEDICINES } from '../data/indianMedicines';
import {
  Medicine,
  PatientBaseline,
  SupportedLanguage,
  PrescriptionExtractionResult,
} from '../types/medicine';
import { evaluateRegimenRules } from '../utils/clinicalEngine';
import { resolveCache, evalCache } from './localCache';
import {
  findExactOrBestInCatalog,
  searchFullCatalog,
  getCatalogStats,
  findCheaperAlternatives,
} from './catalogService';

export const apiRouter = express.Router();

// 1. RESOLVE MEDICINES (100% Local: 662 Curated + 246,068 Indian Medicine Catalog)
apiRouter.post(['/ai/resolve-medicines', '/api/ai/resolve-medicines'], async (req: Request, res: Response): Promise<void> => {
  try {
    const { query } = req.body;
    if (!query || typeof query !== 'string' || query.trim().length === 0) {
      res.status(400).json({ error: 'Search query is required' });
      return;
    }

    const cleanQuery = query.trim();
    const cacheKey = cleanQuery.toLowerCase();

    // 1. Check LRU Cache
    const cached = resolveCache.get(cacheKey);
    if (cached) {
      res.json({ source: 'lru-cache', data: cached });
      return;
    }

    const qLower = cleanQuery.toLowerCase();

    // 2. Check Local Verified Indian Medicines Database (662 curated brands)
    let matchedLocal = VERIFIED_INDIAN_MEDICINES.find(
      (m) => m.brandName.toLowerCase() === qLower
    );

    if (!matchedLocal && qLower.length >= 3) {
      const candidates = VERIFIED_INDIAN_MEDICINES.filter(
        (m) =>
          qLower.includes(m.brandName.toLowerCase()) ||
          m.brandName.toLowerCase().includes(qLower)
      );
      if (candidates.length > 0) {
        candidates.sort((a, b) => b.brandName.length - a.brandName.length);
        matchedLocal = candidates[0];
      }
    }

    if (!matchedLocal && qLower.length >= 3) {
      const qNorm = qLower.replace(/[^a-z0-9]/g, '');
      const candidates = VERIFIED_INDIAN_MEDICINES.filter((m) => {
        const bNorm = m.brandName.toLowerCase().replace(/[^a-z0-9]/g, '');
        return qNorm.includes(bNorm) || bNorm.includes(qNorm);
      });
      if (candidates.length > 0) {
        candidates.sort((a, b) => b.brandName.length - a.brandName.length);
        matchedLocal = candidates[0];
      }
    }

    if (matchedLocal) {
      const result = {
        brandName: matchedLocal.brandName,
        genericName: matchedLocal.genericName,
        form: matchedLocal.form,
        isFDC: matchedLocal.isFDC,
        composition: matchedLocal.composition,
        maxDailyDoseMg: matchedLocal.maxDailyDoseMg,
        category: matchedLocal.category,
        janAushadhiEquivalent: matchedLocal.janAushadhiEquivalent,
        defaultFrequency: matchedLocal.defaultFrequency,
        defaultFoodTiming: matchedLocal.defaultFoodTiming,
        dataSource: 'VERIFIED_CURATED' as const,
      };
      resolveCache.set(cacheKey, result);
      res.json({ source: 'verified-database', data: result });
      return;
    }

    // 3. Check Full 246,068-Brand Indian Medicine Local Catalog
    const catalogMatch =
      findExactOrBestInCatalog(cleanQuery) ||
      searchFullCatalog(cleanQuery, { limit: 1 })[0] ||
      null;

    if (catalogMatch) {
      const result = {
        brandName: catalogMatch.brandName,
        genericName: catalogMatch.genericName,
        form: catalogMatch.form,
        isFDC: catalogMatch.isFDC,
        composition: catalogMatch.composition,
        maxDailyDoseMg: catalogMatch.maxDailyDoseMg,
        category: catalogMatch.category,
        janAushadhiEquivalent: catalogMatch.janAushadhiEquivalent,
        manufacturer: catalogMatch.manufacturer,
        priceInr: catalogMatch.priceInr,
        packSize: catalogMatch.packSize,
        defaultFrequency: catalogMatch.defaultFrequency,
        defaultFoodTiming: catalogMatch.defaultFoodTiming,
        dataSource: catalogMatch.dataSource,
        compositionWarning: catalogMatch.compositionWarning,
      };
      resolveCache.set(cacheKey, result);
      res.json({ source: 'indian-catalog-db', data: result });
      return;
    }

    res.status(404).json({
      error: 'not_recognized',
      message: `"${cleanQuery}" was not found in the local VEDIS Indian medicine catalog (2,46,068 brands). Try searching by brand name or active salt.`,
    });
  } catch (error: any) {
    console.error('Error in /api/ai/resolve-medicines:', error);
    res.status(500).json({ error: error?.message || 'Internal server error resolving medicine' });
  }
});

// 2. EVALUATE REGIMEN (100% Local Deterministic Clinical Engine — Zero External APIs)
apiRouter.post(['/ai/evaluate-regimen', '/api/ai/evaluate-regimen'], async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      medicines,
      patient,
      preferredLanguage = 'en',
      selectedFoods = [],
    } = req.body as {
      medicines: Medicine[];
      patient: PatientBaseline;
      preferredLanguage?: SupportedLanguage;
      selectedFoods?: string[];
    };

    if (!Array.isArray(medicines) || medicines.length === 0) {
      res.status(400).json({ error: 'Valid medicines array is required' });
      return;
    }

    const sig = JSON.stringify({
      meds: medicines.map((m) => ({
        b: m.brandName,
        f: m.frequency,
        c: m.composition.map((s) => `${s.saltName}:${s.strengthMg}`),
      })),
      p: {
        age: patient?.age,
        g: patient?.gender,
        egfr: patient?.eGfrLabReported,
        preg: patient?.isPregnant,
        bf: patient?.isBreastfeeding,
        alg: patient?.allergies,
      },
      foods: selectedFoods,
      lang: preferredLanguage,
    });

    const cached = evalCache.get(sig);
    if (cached) {
      res.json({ source: 'lru-cache', alerts: cached });
      return;
    }

    const deterministicAlerts = evaluateRegimenRules(
      medicines,
      patient,
      preferredLanguage,
      selectedFoods
    );

    evalCache.set(sig, deterministicAlerts);
    res.json({ source: 'local-clinical-engine', alerts: deterministicAlerts });
  } catch (error: any) {
    console.error('Error in /api/ai/evaluate-regimen:', error);
    res.status(500).json({ error: error?.message || 'Internal server error evaluating regimen' });
  }
});

// 3. LOCAL PRESCRIPTION TEXT PARSER (Zero External Vision APIs)
apiRouter.post(['/prescriptions/parse', '/api/prescriptions/parse'], async (req: Request, res: Response): Promise<void> => {
  try {
    const { prescriptionText, imageBase64 } = req.body as {
      prescriptionText?: string;
      imageBase64?: string;
    };

    if (typeof prescriptionText === 'string' && prescriptionText.trim().length > 0) {
      const lines = prescriptionText
        .split(/[\n,;]+/)
        .map((l) => l.trim())
        .filter((l) => l.length >= 3);

      const extractedMedicines: PrescriptionExtractionResult['extractedMedicines'] = [];
      const seen = new Set<string>();

      for (const line of lines) {
        const match =
          VERIFIED_INDIAN_MEDICINES.find(
            (m) => line.toLowerCase().includes(m.brandName.toLowerCase())
          ) ||
          findExactOrBestInCatalog(line) ||
          searchFullCatalog(line, { limit: 1 })[0];

        if (match && !seen.has(match.brandName.toLowerCase())) {
          seen.add(match.brandName.toLowerCase());
          extractedMedicines.push({
            brandName: match.brandName,
            form: match.form,
            strength: match.genericName,
            frequency: match.defaultFrequency,
            foodTiming: match.defaultFoodTiming,
            confidenceScore: 0.9,
          });
        }
      }

      const result: PrescriptionExtractionResult = {
        extractedMedicines,
        rawTextNotes: `Parsed locally from text (${extractedMedicines.length} matched brands).`,
      };
      res.json({ source: 'local-text-parser', data: result });
      return;
    }

    if (imageBase64) {
      res.status(501).json({
        error: 'offline_mode_no_vision_api',
        message:
          'Cloud Vision OCR is disabled because VEDIS is running in 100% offline/no-API-key mode. Please add medicines via the Medicine Search, Barcode Scanner, or local text entry.',
      });
      return;
    }

    res.status(400).json({ error: 'prescriptionText is required in offline mode' });
  } catch (error: any) {
    console.error('Error in /api/prescriptions/parse:', error);
    res.status(500).json({ error: error?.message || 'Failed to parse prescription locally' });
  }
});

// 4. AUTOCOMPLETE & HYBRID FULL-CATALOG SEARCH (662 Verified + 246,068 Active Indian Brands)
apiRouter.get(['/medicines/search', '/api/medicines/search'], (req: Request, res: Response) => {
  const q = (req.query.q as string || '').toLowerCase().trim();
  const category = (req.query.category as string || '').trim();
  const limitParam = parseInt(String(req.query.limit || '30'), 10);
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 100) : 30;
  const stats = getCatalogStats();

  if (!q) {
    const base =
      category && category !== 'All'
        ? VERIFIED_INDIAN_MEDICINES.filter((m) => m.category === category)
        : VERIFIED_INDIAN_MEDICINES;
    res.json({
      items: base.slice(0, limit),
      totalCatalogCount: stats.totalActiveBrands,
      verifiedCount: stats.verifiedFrontendBrands,
    });
    return;
  }

  const localMatches = VERIFIED_INDIAN_MEDICINES.filter((m) => {
    const catOk = !category || category === 'All' || m.category === category;
    if (!catOk) return false;
    return (
      m.brandName.toLowerCase().includes(q) ||
      m.genericName.toLowerCase().includes(q) ||
      (m.manufacturer && m.manufacturer.toLowerCase().includes(q)) ||
      m.composition.some((c) => c.saltName.toLowerCase().includes(q))
    );
  });

  const combined = localMatches.slice(0, limit);
  if (combined.length < limit) {
    const exclude = new Set(combined.map((m) => m.brandName.toLowerCase()));
    const catalogMatches = searchFullCatalog(q, {
      limit: limit - combined.length,
      category: category || undefined,
      excludeBrands: exclude,
    });
    combined.push(...catalogMatches);
  }

  res.json({
    items: combined,
    totalCatalogCount: stats.totalActiveBrands,
    verifiedCount: stats.verifiedFrontendBrands,
  });
});

// 4.5 CHEAPER SAME-SALT INDIAN ALTERNATIVES (100% Local Catalog Price Comparison)
apiRouter.get(['/medicines/alternatives', '/api/medicines/alternatives'], (req: Request, res: Response) => {
  const brand = (req.query.brand as string || '').trim();
  const genericName = (req.query.generic as string || '').trim();
  const priceNum = parseFloat(String(req.query.price || ''));
  const limitNum = parseInt(String(req.query.limit || '8'), 10);

  if (!brand && !genericName) {
    res.status(400).json({ error: 'brand or generic query parameter is required' });
    return;
  }

  const result = findCheaperAlternatives({
    brandName: brand || undefined,
    genericName: genericName || undefined,
    currentPriceInr: Number.isFinite(priceNum) && priceNum > 0 ? priceNum : undefined,
    limit: Number.isFinite(limitNum) ? limitNum : 8,
  });

  res.json(result);
});

// 5. LOCAL CACHE CLEAR
apiRouter.post(['/cache/clear', '/api/cache/clear'], (_req: Request, res: Response) => {
  try {
    resolveCache.clear();
    evalCache.clear();
    res.json({
      success: true,
      message: 'Local lookup and evaluation caches cleared successfully',
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    res.status(500).json({ error: 'failed_to_clear_cache', message: err?.message || 'Unknown error' });
  }
});

// 6. HEALTH CHECK
apiRouter.get(['/health', '/api/health'], (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    mode: 'offline-local',
    externalApisEnabled: false,
    service: 'VEDIS Local Clinical Intelligence Server',
    cacheStatus: {
      resolvedMedicinesCache: 'active',
      regimenEvaluationsCache: 'active',
    },
    catalogStatus: getCatalogStats(),
    timestamp: new Date().toISOString(),
  });
});
