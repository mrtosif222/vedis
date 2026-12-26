import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Medicine,
  PatientBaseline,
  InteractionAlert,
  FrequencyType,
  FoodTiming,
  SupportedLanguage,
  AuditSessionRecord,
  AppTab,
  VedisSettings,
} from './types/medicine';
import { FREQUENCY_MAP } from './data/indianMedicines';
import {
  evaluateRegimenRules,
  calculateSafetyScore,
} from './utils/clinicalEngine';
import { AmbientBackground } from './components/common/AmbientBackground';
import { Sidebar } from './components/navigation/Sidebar';
import { TopHeader } from './components/navigation/TopHeader';
import { DashboardView } from './components/DashboardView';
import { InteractionEngineView } from './components/InteractionEngineView';
import { ScannerView } from './components/ScannerView';
import { FoodDrugView } from './components/FoodDrugView';
import { PrescriptionOCRView } from './components/PrescriptionOCRView';
import { DailyRoutineView } from './components/DailyRoutineView';
import { MedicineDatabaseView } from './components/MedicineDatabaseView';
import { ReportsView } from './components/ReportsView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { PatientModal } from './components/PatientModal';
import { UserPlus, Clock, Lock, RefreshCw } from 'lucide-react';
import { getApiHeaders } from './utils/apiClient';

const STORAGE_KEY_MEDS = 'vedis_active_medicines';
const STORAGE_KEY_PATIENT = 'vedis_patient_baseline';
const STORAGE_KEY_LANGUAGE = 'vedis_selected_language';
const STORAGE_KEY_HISTORY = 'vedis_audit_history';
const STORAGE_KEY_VOLATILE = 'vedis_volatile_mode';
const STORAGE_KEY_SETTINGS = 'vedis_settings';
const SESSION_KEY_ENCOUNTER = 'vedis_active_encounter_v3';

const DEFAULT_SETTINGS: VedisSettings = {
  themeMode: 'dark',
  fontSize: 'normal',
  defaultLanguage: 'en',
  aiDeepAnalysisEnabled: false,
  defaultPatientAge: 45,
  defaultPatientWeight: 65,
  defaultPatientGender: 'MALE',
  showJanAushadhiSavings: true,
  scannerEnabled: true,
  scannerBeepEnabled: true,
  isVolatileMode: false,
  autoLockTimeoutMinutes: 20,
};

const INITIAL_PATIENT: PatientBaseline = {
  patientId: 'VEDIS-PT-0001',
  patientName: 'Patient Profile',
  bloodGroup: '',
  age: 45,
  gender: 'MALE',
  weightKg: 65,
  systolicBp: null,
  diastolicBp: null,
  eGfrLabReported: null,
  eGfrLabDate: null,
  allergies: [],
};

const INITIAL_MEDICINES: Medicine[] = [];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // 1. Settings State (Persisted in 'vedis_settings')
  const [settings, setSettings] = useState<VedisSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SETTINGS);
      if (saved) {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
      }
    } catch (e) {
      console.warn('Failed to load vedis_settings:', e);
    }
    return DEFAULT_SETTINGS;
  });

  const handleUpdateSettings = (partial: Partial<VedisSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      if (!next.isVolatileMode) {
        try {
          localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(next));
        } catch (e) {
          console.warn('Failed to save vedis_settings:', e);
        }
      }
      return next;
    });
  };

  // 2. System theme preference detection
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return true;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, []);

  // Compute effective theme (light / dark)
  const effectiveTheme = useMemo<'light' | 'dark'>(() => {
    if (settings.themeMode === 'light') return 'light';
    if (settings.themeMode === 'dark') return 'dark';
    if (settings.themeMode === 'auto_time') {
      const hour = new Date().getHours();
      return hour >= 6 && hour < 18 ? 'light' : 'dark';
    }
    if (settings.themeMode === 'system') {
      return systemPrefersDark ? 'dark' : 'light';
    }
    return 'dark';
  }, [settings.themeMode, systemPrefersDark]);

  // Apply dark mode class to root HTML element
  useEffect(() => {
    if (effectiveTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [effectiveTheme]);

  // Apply font size class to root HTML element
  useEffect(() => {
    document.documentElement.classList.remove('font-size-small', 'font-size-normal', 'font-size-large');
    document.documentElement.classList.add(`font-size-${settings.fontSize || 'normal'}`);
  }, [settings.fontSize]);

  const [currentLanguage, setCurrentLanguage] = useState<SupportedLanguage>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_LANGUAGE);
      if (saved === 'en' || saved === 'hi' || saved === 'mr') {
        return saved;
      }
      return settings.defaultLanguage || 'en';
    } catch {
      return 'en';
    }
  });

  const selectedLanguage = currentLanguage;
  const setSelectedLanguage = setCurrentLanguage;

  const [patient, setPatient] = useState<PatientBaseline>(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_KEY_ENCOUNTER);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.patient) {
          return {
            patientId: parsed.patient.patientId || INITIAL_PATIENT.patientId,
            patientName: parsed.patient.patientName,
            bloodGroup: parsed.patient.bloodGroup,
            age: typeof parsed.patient.age === 'number' ? parsed.patient.age : INITIAL_PATIENT.age,
            gender: parsed.patient.gender === 'FEMALE' ? 'FEMALE' : 'MALE',
            weightKg: typeof parsed.patient.weightKg === 'number' ? parsed.patient.weightKg : INITIAL_PATIENT.weightKg,
            systolicBp: parsed.patient.systolicBp ?? null,
            diastolicBp: parsed.patient.diastolicBp ?? null,
            eGfrLabReported: parsed.patient.eGfrLabReported ?? null,
            eGfrLabDate: parsed.patient.eGfrLabDate ?? null,
            allergies: Array.isArray(parsed.patient.allergies) ? parsed.patient.allergies : [],
            isPregnant: parsed.patient.isPregnant,
            isBreastfeeding: parsed.patient.isBreastfeeding,
          };
        }
      }
      const oldPatient = localStorage.getItem(STORAGE_KEY_PATIENT);
      if (oldPatient) {
        const op = JSON.parse(oldPatient);
        if (op?.patientName === 'Rajesh Kumar' && op?.patientId === 'VEDIS-PT-8492') {
          localStorage.removeItem(STORAGE_KEY_PATIENT);
          localStorage.removeItem(STORAGE_KEY_MEDS);
          return INITIAL_PATIENT;
        }
        return {
          patientId: op.patientId || INITIAL_PATIENT.patientId,
          patientName: op.patientName,
          bloodGroup: op.bloodGroup,
          age: op.age || INITIAL_PATIENT.age,
          gender: op.gender || INITIAL_PATIENT.gender,
          weightKg: op.weightKg || INITIAL_PATIENT.weightKg,
          systolicBp: null,
          diastolicBp: null,
          eGfrLabReported: null,
          eGfrLabDate: null,
          allergies: op.allergies || [],
          isPregnant: op.isPregnant,
          isBreastfeeding: op.isBreastfeeding,
        };
      }
    } catch {}
    return INITIAL_PATIENT;
  });

  const [medicines, setMedicines] = useState<Medicine[]>(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_KEY_ENCOUNTER);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.medicines)) {
          return parsed.medicines;
        }
      }
      const oldMeds = localStorage.getItem(STORAGE_KEY_MEDS);
      if (oldMeds) {
        const om = JSON.parse(oldMeds);
        if (Array.isArray(om)) return om;
      }
    } catch {}
    return INITIAL_MEDICINES;
  });

  const [alerts, setAlerts] = useState<InteractionAlert[]>([]);
  const [aiStatus, setAiStatus] = useState<'online' | 'rules_only' | 'running'>('rules_only');
  const [isPatientModalOpen, setIsPatientModalOpen] = useState(false);
  const [isNewPatientModalOpen, setIsNewPatientModalOpen] = useState(false);
  const [isInactivityModalOpen, setIsInactivityModalOpen] = useState(false);

  const isVolatileMode = settings.isVolatileMode;

  const [historySessions, setHistorySessions] = useState<AuditSessionRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_HISTORY);
      if (saved) {
        const parsed: AuditSessionRecord[] = JSON.parse(saved);
        const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
        return parsed.filter(
          (s) =>
            s.timestamp >= sevenDaysAgo &&
            s.id !== 'init-audit-1' &&
            s.patientBaseline?.patientName !== 'Rajesh Kumar'
        );
      }
    } catch (e) {
      console.warn('Failed to load history:', e);
    }
    return [];
  });

  // Sync History with localStorage (unless Volatile Mode active)
  useEffect(() => {
    if (isVolatileMode) {
      try {
        localStorage.removeItem(STORAGE_KEY_HISTORY);
      } catch {}
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(historySessions.slice(0, 30)));
    } catch (e) {
      console.warn('Failed to persist history:', e);
    }
  }, [historySessions, isVolatileMode]);

  // Sync Language with localStorage and settings
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_LANGUAGE, currentLanguage);
    } catch (e) {
      console.warn('LocalStorage language save failed:', e);
    }
  }, [currentLanguage]);

  // Sync active encounter to sessionStorage
  useEffect(() => {
    if (isVolatileMode) {
      try {
        sessionStorage.removeItem(SESSION_KEY_ENCOUNTER);
      } catch {}
      return;
    }
    try {
      const encounter = {
        version: 2,
        updatedAt: Date.now(),
        patient,
        medicines,
      };
      sessionStorage.setItem(SESSION_KEY_ENCOUNTER, JSON.stringify(encounter));
      localStorage.removeItem(STORAGE_KEY_PATIENT);
      localStorage.removeItem(STORAGE_KEY_MEDS);
    } catch (e) {
      console.warn('Failed to persist active encounter to sessionStorage:', e);
    }
  }, [patient, medicines, isVolatileMode]);

  // Inactivity surveillance for shared clinic workstations
  const lastActivityRef = useRef<number>(Date.now());

  useEffect(() => {
    if (!settings.autoLockTimeoutMinutes || settings.autoLockTimeoutMinutes <= 0) {
      return; // Never auto-lock
    }

    const handleUserActivity = () => {
      lastActivityRef.current = Date.now();
    };

    window.addEventListener('mousemove', handleUserActivity);
    window.addEventListener('mousedown', handleUserActivity);
    window.addEventListener('keydown', handleUserActivity);
    window.addEventListener('touchstart', handleUserActivity);
    window.addEventListener('scroll', handleUserActivity);

    const timeoutMs = settings.autoLockTimeoutMinutes * 60 * 1000;

    const interval = setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      if (elapsed >= timeoutMs && !isInactivityModalOpen) {
        setMedicines([]);
        setPatient({
          patientId: `VEDIS-PT-${Math.floor(1000 + Math.random() * 9000)}`,
          age: settings.defaultPatientAge || 45,
          gender: settings.defaultPatientGender || 'MALE',
          weightKg: settings.defaultPatientWeight || 65,
          systolicBp: null,
          diastolicBp: null,
          eGfrLabReported: null,
          eGfrLabDate: null,
          allergies: [],
          isPregnant: false,
          isBreastfeeding: false,
        });
        try {
          sessionStorage.removeItem(SESSION_KEY_ENCOUNTER);
        } catch {}
        setIsInactivityModalOpen(true);
      }
    }, 15000);

    return () => {
      window.removeEventListener('mousemove', handleUserActivity);
      window.removeEventListener('mousedown', handleUserActivity);
      window.removeEventListener('keydown', handleUserActivity);
      window.removeEventListener('touchstart', handleUserActivity);
      window.removeEventListener('scroll', handleUserActivity);
      clearInterval(interval);
    };
  }, [isInactivityModalOpen, settings.autoLockTimeoutMinutes]);

  // Compute live clinical evaluation alerts
  useEffect(() => {
    // 1. Instant deterministic local rules
    const localAlerts = evaluateRegimenRules(medicines, patient, currentLanguage);
    setAlerts(localAlerts);

    // If AI deep analysis is disabled by user in Settings, use rule engine only
    if (!settings.aiDeepAnalysisEnabled) {
      setAiStatus('rules_only');
      return;
    }

    // If less than 2 medicines, rule engine alone is sufficient
    if (medicines.length < 2) {
      setAiStatus('online');
      return;
    }

    // 2. Query server for deep biological DDI / Gemini deconvolution if 2+ medicines (debounced)
    setAiStatus('running');
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch('/api/ai/evaluate-regimen', {
        method: 'POST',
        headers: getApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          medicines,
          patientBaseline: patient,
          preferredLanguage: currentLanguage,
        }),
        signal: controller.signal,
      })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then((data) => {
          if (data?.alerts && Array.isArray(data.alerts)) {
            setAlerts(data.alerts);
            setAiStatus('online');
          } else {
            setAiStatus('rules_only');
          }
        })
        .catch((err) => {
          if (err.name !== 'AbortError') {
            console.warn('Backend regimen evaluation fallback:', err);
            setAiStatus('rules_only');
          }
        });
    }, 700);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [medicines, patient, currentLanguage, settings.aiDeepAnalysisEnabled]);

  // Derived safety score
  const safetyScore = useMemo(() => calculateSafetyScore(alerts), [alerts]);
  const criticalCount = useMemo(
    () => alerts.filter((a) => a.severity === 'CRITICAL').length,
    [alerts]
  );

  // Auto-record session in history
  useEffect(() => {
    if (medicines.length === 0) return;
    const timer = setTimeout(() => {
      setHistorySessions((prev) => {
        const existingIdx = prev.findIndex((s) => s.patientPseudonym === patient.patientId);
        const newRecord: AuditSessionRecord = {
          id: `audit-${Date.now()}`,
          patientPseudonym: patient.patientId,
          timestamp: Date.now(),
          patientBaseline: { ...patient },
          medicines: [...medicines],
          alerts: [...alerts],
          safetyScore,
          criticalCount,
          warningCount: alerts.filter((a) => a.severity === 'WARNING').length,
          source: 'MANUAL_ENTRY',
        };
        if (existingIdx !== -1) {
          const updated = [...prev];
          updated[existingIdx] = newRecord;
          return updated;
        }
        return [newRecord, ...prev].slice(0, 30);
      });
    }, 2000);

    return () => clearTimeout(timer);
  }, [medicines, alerts, safetyScore, patient, criticalCount]);

  // Regimen Mutation Handlers
  const handleAddMedicine = (newMed: Medicine) => {
    setMedicines((prev) => {
      const targetName = newMed.brandName.trim().toLowerCase();
      if (prev.some((m) => m.id === newMed.id || m.brandName.trim().toLowerCase() === targetName)) {
        return prev;
      }
      return [...prev, newMed];
    });
  };

  const handleImportMedicines = (importedMeds: Medicine[]) => {
    setMedicines((prev) => {
      const existingNames = new Set(prev.map((m) => m.brandName.toLowerCase()));
      const filteredNew = importedMeds.filter((m) => !existingNames.has(m.brandName.toLowerCase()));
      return [...prev, ...filteredNew];
    });
  };

  const handleRemoveMedicine = (id: string) => {
    setMedicines((prev) => prev.filter((m) => m.id !== id));
  };

  const handleUpdateFrequency = (id: string, frequency: FrequencyType) => {
    setMedicines((prev) =>
      prev.map((m) =>
        m.id === id
          ? {
              ...m,
              frequency,
              dailyFrequencyCount: FREQUENCY_MAP[frequency] || 1,
            }
          : m
      )
    );
  };

  const handleUpdateFoodTiming = (id: string, foodTiming: FoodTiming) => {
    setMedicines((prev) =>
      prev.map((m) => (m.id === id ? { ...m, foodTiming } : m))
    );
  };

  const handleClearRegimen = () => {
    setMedicines([]);
  };

  const handleWipeData = () => {
    try {
      sessionStorage.removeItem(SESSION_KEY_ENCOUNTER);
      localStorage.removeItem(STORAGE_KEY_MEDS);
      localStorage.removeItem(STORAGE_KEY_PATIENT);
    } catch {}
    setMedicines([]);
    const defaultAge = settings.defaultPatientAge || 45;
    const defaultWeight = settings.defaultPatientWeight || 65;
    const defaultGender = settings.defaultPatientGender || 'MALE';
    setPatient({
      patientId: `VEDIS-PT-${Math.floor(1000 + Math.random() * 9000)}`,
      age: defaultAge,
      gender: defaultGender,
      weightKg: defaultWeight,
      systolicBp: null,
      diastolicBp: null,
      eGfrLabReported: null,
      eGfrLabDate: null,
      allergies: [],
      isPregnant: false,
      isBreastfeeding: false,
    });
    setIsNewPatientModalOpen(false);
    setIsInactivityModalOpen(false);
    lastActivityRef.current = Date.now();
  };

  const handleClearRegimenAndPatient = () => {
    setMedicines([]);
    const defaultAge = settings.defaultPatientAge || 45;
    const defaultWeight = settings.defaultPatientWeight || 65;
    const defaultGender = settings.defaultPatientGender || 'MALE';
    setPatient({
      patientId: `VEDIS-PT-${Math.floor(1000 + Math.random() * 9000)}`,
      age: defaultAge,
      gender: defaultGender,
      weightKg: defaultWeight,
      systolicBp: null,
      diastolicBp: null,
      eGfrLabReported: null,
      eGfrLabDate: null,
      allergies: [],
      isPregnant: false,
      isBreastfeeding: false,
    });
  };

  const handleResetAllData = () => {
    setMedicines([]);
    setHistorySessions([]);
    setSettings(DEFAULT_SETTINGS);
    setPatient(INITIAL_PATIENT);
  };

  const handleUpdatePatient = (updated: PatientBaseline) => {
    setPatient(updated);
  };

  const handleLanguageChange = (lang: SupportedLanguage) => {
    setCurrentLanguage(lang);
    handleUpdateSettings({ defaultLanguage: lang });
  };

  // History handlers
  const handleLoadHistoricalSession = (session: AuditSessionRecord) => {
    setMedicines(session.medicines);
    setPatient(session.patientBaseline);
    setActiveTab('safety-lab');
  };

  const handlePurgeHistory = () => {
    setHistorySessions([]);
    try {
      localStorage.removeItem(STORAGE_KEY_HISTORY);
    } catch {}
  };

  const handleToggleVolatileMode = () => {
    handleUpdateSettings({ isVolatileMode: !isVolatileMode });
    if (!isVolatileMode) {
      try {
        localStorage.removeItem(STORAGE_KEY_HISTORY);
        localStorage.removeItem(STORAGE_KEY_MEDS);
        localStorage.removeItem(STORAGE_KEY_PATIENT);
      } catch {}
    }
  };

  const handleImportFullBackup = (importedData: {
    medicines?: Medicine[];
    patient?: PatientBaseline;
    history?: AuditSessionRecord[];
    settings?: Partial<VedisSettings>;
    scanHistory?: any[];
  }) => {
    if (importedData.medicines && Array.isArray(importedData.medicines)) {
      setMedicines(importedData.medicines);
    }
    if (importedData.patient && typeof importedData.patient === 'object') {
      setPatient(importedData.patient);
    }
    if (importedData.history && Array.isArray(importedData.history)) {
      setHistorySessions(importedData.history);
    }
    if (importedData.settings && typeof importedData.settings === 'object') {
      handleUpdateSettings(importedData.settings);
    }
    if (importedData.scanHistory && Array.isArray(importedData.scanHistory)) {
      try {
        const validScans = importedData.scanHistory
          .slice(0, 10)
          .filter((s: any) => s && typeof s === 'object' && typeof s.rawValue === 'string');
        localStorage.setItem('vedis_scan_history', JSON.stringify(validScans));
      } catch {}
    }
  };

  // Preset Clinical Case Studies
  const handleLoadPresetCase = (presetId: string) => {
    switch (presetId) {
      case 'paracetamol-overdose': {
        setPatient((prev) => ({
          ...prev,
          age: 42,
          eGfrLabReported: 90,
        }));
        setMedicines([
          {
            id: 'preset-dolo',
            brandName: 'Dolo 650',
            genericName: 'Paracetamol 650mg',
            form: 'TABLET',
            isFDC: false,
            composition: [{ saltName: 'Paracetamol', strengthMg: 650 }],
            maxDailyDoseMg: { Paracetamol: 4000 },
            frequency: 'QID',
            dailyFrequencyCount: 4,
            foodTiming: 'AFTER_FOOD',
            category: 'Analgesic',
          },
          {
            id: 'preset-combiflam',
            brandName: 'Combiflam',
            genericName: 'Ibuprofen 400mg + Paracetamol 325mg',
            form: 'TABLET',
            isFDC: true,
            composition: [
              { saltName: 'Ibuprofen', strengthMg: 400 },
              { saltName: 'Paracetamol', strengthMg: 325 },
            ],
            maxDailyDoseMg: { Ibuprofen: 2400, Paracetamol: 4000 },
            frequency: 'TDS',
            dailyFrequencyCount: 3,
            foodTiming: 'AFTER_FOOD',
            category: 'Analgesic',
          },
          {
            id: 'preset-calpol',
            brandName: 'Calpol 650',
            genericName: 'Paracetamol 650mg',
            form: 'TABLET',
            isFDC: false,
            composition: [{ saltName: 'Paracetamol', strengthMg: 650 }],
            maxDailyDoseMg: { Paracetamol: 4000 },
            frequency: 'BD',
            dailyFrequencyCount: 2,
            foodTiming: 'AFTER_FOOD',
            category: 'Analgesic',
          },
        ]);
        setActiveTab('safety-lab');
        break;
      }
      case 'bleeding-ddi': {
        setMedicines([
          {
            id: 'preset-ecosprin',
            brandName: 'Ecosprin 75',
            genericName: 'Aspirin Gastro-resistant 75mg',
            form: 'TABLET',
            isFDC: false,
            composition: [{ saltName: 'Aspirin', strengthMg: 75 }],
            maxDailyDoseMg: { Aspirin: 325 },
            frequency: 'OD',
            dailyFrequencyCount: 1,
            foodTiming: 'AFTER_FOOD',
            category: 'Antiplatelet',
          },
          {
            id: 'preset-warf',
            brandName: 'Warf 5',
            genericName: 'Warfarin Sodium 5mg',
            form: 'TABLET',
            isFDC: false,
            composition: [{ saltName: 'Warfarin', strengthMg: 5 }],
            maxDailyDoseMg: { Warfarin: 10 },
            frequency: 'OD',
            dailyFrequencyCount: 1,
            foodTiming: 'AFTER_FOOD',
            category: 'Anticoagulant',
          },
          {
            id: 'preset-combiflam',
            brandName: 'Combiflam',
            genericName: 'Ibuprofen 400mg + Paracetamol 325mg',
            form: 'TABLET',
            isFDC: true,
            composition: [
              { saltName: 'Ibuprofen', strengthMg: 400 },
              { saltName: 'Paracetamol', strengthMg: 325 },
            ],
            maxDailyDoseMg: { Ibuprofen: 2400, Paracetamol: 4000 },
            frequency: 'BD',
            dailyFrequencyCount: 2,
            foodTiming: 'AFTER_FOOD',
            category: 'Analgesic',
          },
          {
            id: 'preset-pan-d',
            brandName: 'Pan-D',
            genericName: 'Pantoprazole 40mg + Domperidone 30mg SR',
            form: 'CAPSULE',
            isFDC: true,
            composition: [
              { saltName: 'Pantoprazole', strengthMg: 40 },
              { saltName: 'Domperidone', strengthMg: 30 },
            ],
            maxDailyDoseMg: { Pantoprazole: 80, Domperidone: 30 },
            frequency: 'OD',
            dailyFrequencyCount: 1,
            foodTiming: 'EMPTY_STOMACH',
            category: 'Gastrointestinal',
          },
        ]);
        setActiveTab('safety-lab');
        break;
      }
      case 'thyroid-calcium': {
        setMedicines([
          {
            id: 'preset-thyro',
            brandName: 'Thyronorm 100 mcg',
            genericName: 'Levothyroxine Sodium 100 mcg',
            form: 'TABLET',
            isFDC: false,
            composition: [{ saltName: 'Levothyroxine', strengthMg: 0.1 }],
            maxDailyDoseMg: { Levothyroxine: 0.3 },
            frequency: 'OD',
            dailyFrequencyCount: 1,
            foodTiming: 'EMPTY_STOMACH',
            category: 'Thyroid',
          },
          {
            id: 'preset-shelcal',
            brandName: 'Shelcal 500',
            genericName: 'Elemental Calcium 500mg + Vitamin D3',
            form: 'TABLET',
            isFDC: true,
            composition: [{ saltName: 'Calcium', strengthMg: 500 }],
            maxDailyDoseMg: { Calcium: 2000 },
            frequency: 'OD',
            dailyFrequencyCount: 1,
            foodTiming: 'AFTER_FOOD',
            category: 'Nutritional',
          },
          {
            id: 'preset-atorva',
            brandName: 'Atorva 20',
            genericName: 'Atorvastatin 20mg',
            form: 'TABLET',
            isFDC: false,
            composition: [{ saltName: 'Atorvastatin', strengthMg: 20 }],
            maxDailyDoseMg: { Atorvastatin: 80 },
            frequency: 'HS',
            dailyFrequencyCount: 1,
            foodTiming: 'AFTER_FOOD',
            category: 'Cardiovascular',
          },
        ]);
        setActiveTab('timetable');
        break;
      }
      case 'renal-metformin': {
        const updatedCrCl = 22.4;
        setPatient((prev) => ({
          ...prev,
          age: 72,
          weightKg: 58,
          serumCreatinineMgDl: 2.8,
          crcl: updatedCrCl,
        }));
        setMedicines([
          {
            id: 'preset-glycomet',
            brandName: 'Glycomet 500 SR',
            genericName: 'Metformin Hydrochloride 500mg',
            form: 'TABLET',
            isFDC: false,
            composition: [{ saltName: 'Metformin', strengthMg: 500 }],
            maxDailyDoseMg: { Metformin: 2000 },
            frequency: 'BD',
            dailyFrequencyCount: 2,
            foodTiming: 'WITH_FOOD',
            category: 'Antidiabetic',
          },
          {
            id: 'preset-cifran',
            brandName: 'Cifran 500',
            genericName: 'Ciprofloxacin 500mg',
            form: 'TABLET',
            isFDC: false,
            composition: [{ saltName: 'Ciprofloxacin', strengthMg: 500 }],
            maxDailyDoseMg: { Ciprofloxacin: 1000 },
            frequency: 'BD',
            dailyFrequencyCount: 2,
            foodTiming: 'AFTER_FOOD',
            category: 'Antibiotic',
          },
        ]);
        setActiveTab('safety-lab');
        break;
      }
    }
  };

  return (
    <div className="relative min-h-screen text-slate-900 dark:text-slate-100 flex flex-col font-sans selection:bg-cyan-500 selection:text-white">
      {/* Animated Ambient Background */}
      <AmbientBackground />

      {/* Modern Left Navigation Sidebar */}
      <Sidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        criticalAlertCount={criticalCount}
        currentLanguage={currentLanguage}
      />

      {/* Main Content Area offset by Sidebar on lg screens */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0 relative z-10">
        {/* Top Header */}
        <TopHeader
          activeTab={activeTab}
          onMenuToggle={() => setIsSidebarOpen((prev) => !prev)}
          theme={effectiveTheme}
          onToggleTheme={() =>
            handleUpdateSettings({
              themeMode: effectiveTheme === 'dark' ? 'light' : 'dark',
            })
          }
          patient={patient}
          openPatientModal={() => setIsPatientModalOpen(true)}
          onNewPatient={() => setIsNewPatientModalOpen(true)}
          medicineCount={medicines.length}
          safetyScore={safetyScore}
          currentLanguage={currentLanguage}
          onLanguageChange={handleLanguageChange}
          aiStatus={aiStatus}
          onOpenSettings={() => setActiveTab('settings')}
        />

        {/* Main Content Area */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {activeTab === 'dashboard' && (
            <DashboardView
              medicines={medicines}
              patient={patient}
              alerts={alerts}
              safetyScore={safetyScore}
              setActiveTab={setActiveTab}
              onNavigate={setActiveTab}
              loadPresetCase={handleLoadPresetCase}
              openPatientModal={() => setIsPatientModalOpen(true)}
              currentLanguage={currentLanguage}
              selectedLanguage={selectedLanguage}
            />
          )}

          {activeTab === 'safety-lab' && (
            <InteractionEngineView
              medicines={medicines}
              patient={patient}
              alerts={alerts}
              onAddMedicine={handleAddMedicine}
              onRemoveMedicine={handleRemoveMedicine}
              onUpdateFrequency={handleUpdateFrequency}
              onUpdateFoodTiming={handleUpdateFoodTiming}
              onClearRegimen={handleClearRegimen}
              onNavigate={setActiveTab}
              currentLanguage={currentLanguage}
              selectedLanguage={selectedLanguage}
              showJanAushadhiSavings={settings.showJanAushadhiSavings}
              onUpdatePatient={(patch) => setPatient((prev) => ({ ...prev, ...patch }))}
            />
          )}

          {activeTab === 'scan' && (
            <ScannerView
              onAddMedicine={handleAddMedicine}
              activeMedicines={medicines}
              patient={patient}
              settings={settings}
              onNavigate={setActiveTab}
              currentLanguage={currentLanguage}
              selectedLanguage={selectedLanguage}
            />
          )}

          {activeTab === 'food-drug' && (
            <FoodDrugView
              medicines={medicines}
              patient={patient}
              alerts={alerts}
              currentLanguage={currentLanguage}
              selectedLanguage={selectedLanguage}
              onNavigateToMeds={() => setActiveTab('safety-lab')}
            />
          )}

          {activeTab === 'ocr' && (
            <PrescriptionOCRView
              onImportMedicines={handleImportMedicines}
              setActiveTab={setActiveTab}
              selectedLanguage={selectedLanguage}
            />
          )}

          {activeTab === 'timetable' && (
            <DailyRoutineView
              medicines={medicines}
              patient={patient}
              currentLanguage={currentLanguage}
              selectedLanguage={selectedLanguage}
              onLanguageChange={handleLanguageChange}
              setSelectedLanguage={setSelectedLanguage}
            />
          )}

          {activeTab === 'database' && (
            <MedicineDatabaseView
              onAddMedicine={handleAddMedicine}
              patient={patient}
              openPatientModal={() => setIsPatientModalOpen(true)}
              onWipeData={handleWipeData}
              activeMedicines={medicines}
              showJanAushadhiSavings={settings.showJanAushadhiSavings}
              currentLanguage={currentLanguage}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              medicines={medicines}
              patient={patient}
              alerts={alerts}
              safetyScore={safetyScore}
              currentLanguage={currentLanguage}
              selectedLanguage={selectedLanguage}
              showJanAushadhiSavings={settings.showJanAushadhiSavings}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              historySessions={historySessions}
              onLoadSession={handleLoadHistoricalSession}
              onPurgeHistory={handlePurgeHistory}
              isVolatileMode={isVolatileMode}
              onToggleVolatileMode={handleToggleVolatileMode}
              currentLanguage={currentLanguage}
              selectedLanguage={selectedLanguage}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              currentLanguage={currentLanguage}
              onLanguageChange={handleLanguageChange}
              patient={patient}
              medicines={medicines}
              historySessions={historySessions}
              onClearHistory={handlePurgeHistory}
              onClearRegimenAndPatient={handleClearRegimenAndPatient}
              onResetAllData={handleResetAllData}
              onImportFullBackup={handleImportFullBackup}
            />
          )}
        </main>
      </div>

      {/* Patient Baseline Configuration Modal */}
      <PatientModal
        currentLanguage={currentLanguage}
        isOpen={isPatientModalOpen}
        onClose={() => setIsPatientModalOpen(false)}
        onNewPatient={() => {
          setIsPatientModalOpen(false);
          setIsNewPatientModalOpen(true);
        }}
        patient={patient}
        onUpdatePatient={handleUpdatePatient}
        onWipeData={handleWipeData}
      />

      {/* New Patient Confirmation Modal */}
      {isNewPatientModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-indigo-600 dark:text-indigo-400">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center shrink-0">
                <UserPlus className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Start New Patient Encounter?</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Initialize a fresh clinical session</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              This action will reset the active medicine list and generate a new anonymous patient pseudonym (<span className="font-mono text-indigo-600 dark:text-indigo-300 font-semibold">VEDIS-PT-XXXX</span>) with clean baseline parameters.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => setIsNewPatientModalOpen(false)}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleWipeData}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-950/30 transition-all cursor-pointer flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Confirm & Reset</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 20-Minute Inactivity Auto-Clear Privacy Modal */}
      {isInactivityModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-500/40 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
              <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
                <Clock className="w-6 h-6 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Shared Clinic Privacy Auto-Timeout</span>
                  <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
                    20 Min Inactive
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">20-Minute Inactivity Auto-Clear • Active browser session</p>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 text-xs text-slate-700 dark:text-slate-300 space-y-2">
              <p className="font-semibold text-amber-800 dark:text-amber-300">
                Patient data cleared after inactivity. Start a new encounter to continue.
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                No workstation interaction was detected for over <span className="font-semibold text-slate-900 dark:text-white">20 minutes</span>. Active encounter data has been automatically cleared.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => {
                  lastActivityRef.current = Date.now();
                  setIsInactivityModalOpen(false);
                }}
                className="w-full sm:w-auto px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-950/30 transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>Start New Encounter</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
