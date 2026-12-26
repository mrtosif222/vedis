# VEDIS - Indian Medicine Safety Platform (100% Local / No-API-Key Edition)

VEDIS (Vedic & Empirical Drug Interaction Surveillance) is a 100% local, offline-capable clinical decision-support engine built for the Indian pharmaceutical formulary. **No external APIs or API keys are required.**

## Features

- **2,46,068+ Indian Medicine Catalog**: 662 curated clinical brand profiles + 2,46,068 active Indian medicines indexed in-memory with sub-millisecond search and salt normalization (`Amoxycillin` → `Amoxicillin`, ester stripping, and 37 extended high-volume Indian salt profiles).
- **Deterministic Clinical Safety Engine**: Cumulative 24-hour dose ceilings, duplicate active salt detection, biological DDI rules, renal clearance (eGFR) alerts, geriatric Beers criteria, pediatric checks, pregnancy/lactation contraindications, SMILES ECFP4/Tanimoto molecular cross-reactivity, and 56 food-drug interaction rules.
- **Barcode / GS1 Scanner & Daily Routine Timetable**: Local GS1 expiry/batch parsing, chelation spacing (e.g. Levothyroxine + Calcium/Iron), PDF report export, and English / Hindi / Marathi localization.

## Quick Start (Zero API Keys Needed)

```bash
# 1. Install dependencies
npm install

# 2. Start the local server (no .env setup required)
npm run dev
```

Open **`http://localhost:3000`** in your browser.

## Scripts

```bash
# Run unit tests
npm test

# Type-check
npm run lint

# Build production bundle
npm run build

# Start production server
npm start
```
