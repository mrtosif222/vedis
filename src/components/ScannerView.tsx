import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  QrCode,
  Camera,
  CameraOff,
  Upload,
  Keyboard,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  RefreshCw,
  Plus,
  Check,
  Zap,
  Volume2,
  VolumeX,
  History,
  Sparkles,
  Info,
  Layers,
  Clock,
  Pill,
  ExternalLink,
  ChevronRight,
  Maximize2,
  RotateCcw,
  Copy,
  CheckCircle2,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  Medicine,
  PatientBaseline,
  SupportedLanguage,
  VedisSettings,
  ScanHistoryRecord,
  AppTab,
} from '../types/medicine';
import { UI_TRANSLATIONS } from '../utils/localization';
import {
  resolveScannedBarcode,
  ResolvedScanResult,
  parseGS1ExpiryDate,
} from '../utils/scanResolver';
import { DEMO_BARCODE_MAP } from '../data/barcodeMap';

const SCAN_HISTORY_KEY = 'vedis_scan_history';
const SCAN_COOLDOWN_MS = 2000;

interface ScannerViewProps {
  onAddMedicine: (medicine: Medicine) => void;
  activeMedicines: Medicine[];
  patient: PatientBaseline;
  settings?: VedisSettings;
  onNavigate?: (tab: AppTab) => void;
  currentLanguage?: SupportedLanguage;
  selectedLanguage?: SupportedLanguage;
}

interface DemoQRItem {
  id: string;
  label: string;
  payload: string;
  description: string;
  qrDataUrl?: string;
  isExpired?: boolean;
}

export const ScannerView: React.FC<ScannerViewProps> = ({
  onAddMedicine,
  activeMedicines,
  patient,
  settings,
  onNavigate,
  currentLanguage,
  selectedLanguage,
}) => {
  const activeLang: SupportedLanguage = currentLanguage || selectedLanguage || 'en';
  const t = UI_TRANSLATIONS[activeLang] || UI_TRANSLATIONS.en;

  // Scanner configuration
  const isScannerEnabled = settings?.scannerEnabled !== false;
  const isBeepEnabled = settings?.scannerBeepEnabled !== false;
  const isVolatileMode = Boolean(settings?.isVolatileMode);

  // Camera states
  const [cameraState, setCameraState] = useState<
    'IDLE' | 'STARTING' | 'STREAMING' | 'PERMISSION_DENIED' | 'NO_CAMERA' | 'INSECURE_CONTEXT' | 'ERROR'
  >('IDLE');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Device & capabilities
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [hasTorch, setHasTorch] = useState(false);
  const [isTorchOn, setIsTorchOn] = useState(false);

  // Scan result state
  const [isResolving, setIsResolving] = useState(false);
  const [scanResult, setScanResult] = useState<ResolvedScanResult | null>(null);
  const [justAdded, setJustAdded] = useState(false);
  const [allowDuplicateAdd, setAllowDuplicateAdd] = useState(false);

  // Input mode tabs
  const [activeInputMode, setActiveInputMode] = useState<'CAMERA' | 'UPLOAD' | 'MANUAL'>('CAMERA');
  const [manualCodeInput, setManualCodeInput] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Scan History
  const [scanHistory, setScanHistory] = useState<ScanHistoryRecord[]>(() => {
    try {
      const stored = localStorage.getItem(SCAN_HISTORY_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed.slice(0, 10);
      }
    } catch {}
    return [];
  });

  // Demo QR codes
  const [demoQRs, setDemoQRs] = useState<DemoQRItem[]>([
    {
      id: 'demo-dolo',
      label: 'Dolo 650 (GS1 DataMatrix)',
      payload: '(01)08909999000018(17)261231(10)VEDIS-DL24A',
      description: 'Paracetamol 650mg • Analgesic & Antipyretic',
    },
    {
      id: 'demo-combiflam',
      label: 'Combiflam (JSON QR)',
      payload: JSON.stringify({ demo: true, brand: 'Combiflam', batch: 'VEDIS-CB25B', expiry: '2027-06-30' }),
      description: 'Ibuprofen 400mg + Paracetamol 325mg (FDC)',
    },
    {
      id: 'demo-thyronorm',
      label: 'Thyronorm 100 mcg (EAN-13)',
      payload: '8909999000032',
      description: 'Levothyroxine Sodium 100 mcg • Empty stomach',
    },
    {
      id: 'demo-shelcal-exp',
      label: 'Shelcal 500 (EXPIRED DEMO)',
      payload: '(01)08909999000995(17)230101(10)VEDIS-EXP23',
      description: 'Calcium 500mg • Expired Jan 2023 for testing safety signals',
      isExpired: true,
    },
  ]);

  // Session token to prevent async startup race conditions
  const cameraSessionTokenRef = useRef<number>(0);

  // DOM and stream refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const isScanningActiveRef = useRef<boolean>(false);
  const lastScannedPayloadRef = useRef<{ text: string; time: number }>({ text: '', time: 0 });
  const zxingReaderRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Audio confirmation beep using Web Audio API
  const playScanBeep = useCallback(() => {
    if (!isBeepEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
      }
    } catch {}
  }, [isBeepEnabled]);

  // Haptic feedback
  const triggerHaptic = useCallback(() => {
    try {
      if (navigator.vibrate) {
        navigator.vibrate([60, 40, 60]);
      }
    } catch {}
  }, []);

  // Save scan to history (respects volatile mode)
  const recordScanHistory = useCallback(
    (result: ResolvedScanResult) => {
      const record: ScanHistoryRecord = {
        id: `scan-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        timestamp: Date.now(),
        rawValue: result.rawValue,
        payloadType: result.payloadType,
        resolvedBrand: result.brandName || result.medicine?.brandName,
        gtin: result.gtin,
        batch: result.batch,
        expiry: result.expiryFormatted || result.expiry,
        isExpired: result.isExpired,
        status: result.status,
        medicine: result.medicine,
      };

      setScanHistory((prev) => {
        const updated = [record, ...prev.filter((r) => r.rawValue !== result.rawValue)].slice(0, 10);
        if (!isVolatileMode) {
          try {
            localStorage.setItem(SCAN_HISTORY_KEY, JSON.stringify(updated));
          } catch {}
        }
        return updated;
      });
    },
    [isVolatileMode]
  );

  // Generate QR images for demo cards
  useEffect(() => {
    let isMounted = true;
    const renderDemoQRs = async () => {
      const rendered = await Promise.all(
        demoQRs.map(async (item) => {
          try {
            const url = await QRCode.toDataURL(item.payload, {
              margin: 1,
              width: 140,
              color: {
                dark: '#0f172a',
                light: '#ffffff',
              },
            });
            return { ...item, qrDataUrl: url };
          } catch {
            return item;
          }
        })
      );
      if (isMounted) {
        setDemoQRs(rendered);
      }
    };
    renderDemoQRs();
    return () => {
      isMounted = false;
    };
  }, []);

  // Complete and safe camera track cleanup
  const stopCameraStream = useCallback(() => {
    isScanningActiveRef.current = false;
    cameraSessionTokenRef.current += 1; // Invalidate any in-flight startup

    if (animationFrameRef.current != null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (zxingReaderRef.current) {
      try {
        zxingReaderRef.current.reset?.();
      } catch {}
      zxingReaderRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {}
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsTorchOn(false);
    setHasTorch(false);
  }, []);

  // Check if medicine is duplicate of an existing medicine in the active regimen
  const checkIsDuplicate = useCallback(
    (med?: Medicine): { isDuplicate: boolean; matchedBrand?: string } => {
      if (!med) return { isDuplicate: false };
      const newBrand = med.brandName.toLowerCase().trim();
      const newSalts = (med.composition || [])
        .map((c) => c.saltName.toLowerCase().trim())
        .sort()
        .join('+');

      for (const existing of activeMedicines) {
        const existBrand = existing.brandName.toLowerCase().trim();
        if (existBrand === newBrand) {
          return { isDuplicate: true, matchedBrand: existing.brandName };
        }
        const existSalts = (existing.composition || [])
          .map((c) => c.saltName.toLowerCase().trim())
          .sort()
          .join('+');
        if (newSalts.length > 0 && existSalts === newSalts) {
          return { isDuplicate: true, matchedBrand: existing.brandName };
        }
      }
      return { isDuplicate: false };
    },
    [activeMedicines]
  );

  // Process a detected raw string
  const handleDetectedCode = useCallback(
    async (detectedRaw: string) => {
      if (!detectedRaw || detectedRaw.trim().length === 0) return;
      const clean = detectedRaw.trim();

      // Debounce duplicate scans within cooldown window
      const now = Date.now();
      if (
        lastScannedPayloadRef.current.text === clean &&
        now - lastScannedPayloadRef.current.time < SCAN_COOLDOWN_MS
      ) {
        return;
      }

      lastScannedPayloadRef.current = { text: clean, time: now };
      playScanBeep();
      triggerHaptic();

      setIsResolving(true);
      setJustAdded(false);
      setAllowDuplicateAdd(false);

      try {
        const resolved = await resolveScannedBarcode(clean);
        setScanResult(resolved);
        recordScanHistory(resolved);
      } catch (err: any) {
        console.error('Scan resolution failure:', err);
        setScanResult({
          rawValue: clean,
          payloadType: 'TEXT',
          status: 'UNRESOLVED',
          source: 'NONE',
          errorMessage: 'Medicine could not be verified',
        });
      } finally {
        setIsResolving(false);
      }
    },
    [playScanBeep, triggerHaptic, recordScanHistory]
  );

  // Initialize BarcodeDetector or ZXing loop on video element
  const startDetectionLoop = useCallback(async () => {
    if (!videoRef.current || !isScanningActiveRef.current) return;

    // First choice: Native BarcodeDetector
    if ('BarcodeDetector' in window) {
      try {
        const formats = ['qr_code', 'ean_13', 'ean_8', 'code_128', 'upc_a', 'data_matrix'];
        const detector = new (window as any).BarcodeDetector({ formats });

        const detectFrame = async () => {
          if (!isScanningActiveRef.current || !videoRef.current) return;

          if (videoRef.current.readyState >= 2 && !videoRef.current.paused) {
            try {
              const barcodes = await detector.detect(videoRef.current);
              if (barcodes && barcodes.length > 0) {
                const rawVal = barcodes[0].rawValue;
                if (rawVal) {
                  handleDetectedCode(rawVal);
                }
              }
            } catch {}
          }

          if (isScanningActiveRef.current) {
            animationFrameRef.current = requestAnimationFrame(detectFrame);
          }
        };

        animationFrameRef.current = requestAnimationFrame(detectFrame);
        return;
      } catch (nativeErr) {
        console.warn('Native BarcodeDetector error, falling back to ZXing:', nativeErr);
      }
    }

    // Fallback: Lazy loaded @zxing/browser
    try {
      const { BrowserMultiFormatReader } = await import('@zxing/browser');
      if (!isScanningActiveRef.current || !videoRef.current) return;

      const codeReader = new BrowserMultiFormatReader();
      zxingReaderRef.current = codeReader;

      codeReader.decodeFromVideoElement(videoRef.current, (result) => {
        if (!isScanningActiveRef.current) return;
        if (result) {
          const text = result.getText();
          if (text) {
            handleDetectedCode(text);
          }
        }
      });
    } catch (zxingErr) {
      console.error('ZXing fallback failed to load:', zxingErr);
    }
  }, [handleDetectedCode]);

  // Request camera and stream to video element
  const startCamera = useCallback(
    async (deviceId?: string) => {
      stopCameraStream();

      if (!isScannerEnabled) {
        setCameraState('IDLE');
        return;
      }

      // Check secure context
      if (typeof window !== 'undefined' && !window.isSecureContext && window.location.hostname !== 'localhost') {
        setCameraState('INSECURE_CONTEXT');
        return;
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraState('NO_CAMERA');
        return;
      }

      const sessionToken = ++cameraSessionTokenRef.current;
      setCameraState('STARTING');
      setErrorMessage(null);

      try {
        const constraints: MediaStreamConstraints = {
          audio: false,
          video: deviceId
            ? { deviceId: { exact: deviceId } }
            : {
                facingMode: { ideal: 'environment' },
                width: { ideal: 1280 },
                height: { ideal: 720 },
              },
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);

        // Verify session has not been superseded while waiting for user prompt
        if (sessionToken !== cameraSessionTokenRef.current) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.setAttribute('playsinline', 'true');
          await videoRef.current.play();
        }

        // Check capabilities safely
        const track = stream.getVideoTracks()[0];
        if (track && typeof track.getCapabilities === 'function') {
          const capabilities = track.getCapabilities() as { torch?: boolean };
          setHasTorch(Boolean(capabilities?.torch));
        }

        // Enumerate video devices
        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const videoInputs = devices.filter((d) => d.kind === 'videoinput');
          setVideoDevices(videoInputs);
          if (!selectedDeviceId && videoInputs.length > 0) {
            const activeTrack = stream.getVideoTracks()[0];
            if (activeTrack && typeof activeTrack.getSettings === 'function') {
              const activeSettings = activeTrack.getSettings();
              if (activeSettings?.deviceId) {
                setSelectedDeviceId(activeSettings.deviceId);
              }
            }
          }
        } catch {}

        isScanningActiveRef.current = true;
        setCameraState('STREAMING');
        startDetectionLoop();
      } catch (err: any) {
        if (sessionToken !== cameraSessionTokenRef.current) return;
        stopCameraStream();

        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          setCameraState('PERMISSION_DENIED');
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
          setCameraState('NO_CAMERA');
        } else {
          setCameraState('ERROR');
          setErrorMessage(err.message || 'Unable to access camera');
        }
      }
    },
    [isScannerEnabled, stopCameraStream, startDetectionLoop, selectedDeviceId]
  );

  // Toggle flashlight safely
  const toggleTorch = useCallback(async () => {
    if (!streamRef.current || !hasTorch) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (track && typeof (track as any).applyConstraints === 'function') {
      try {
        const nextState = !isTorchOn;
        await (track as any).applyConstraints({
          advanced: [{ torch: nextState }],
        });
        setIsTorchOn(nextState);
      } catch (err) {
        console.warn('Could not toggle torch:', err);
      }
    }
  }, [hasTorch, isTorchOn]);

  // Switch camera when multiple devices exist
  const handleSwitchCamera = useCallback(() => {
    if (videoDevices.length <= 1) return;
    const currentIndex = videoDevices.findIndex((d) => d.deviceId === selectedDeviceId);
    const nextIndex = (currentIndex + 1) % videoDevices.length;
    const nextDevice = videoDevices[nextIndex];
    setSelectedDeviceId(nextDevice.deviceId);
    startCamera(nextDevice.deviceId);
  }, [videoDevices, selectedDeviceId, startCamera]);

  // Handle visibility change: Stop camera when tab is hidden, restart when visible
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        stopCameraStream();
      } else if (
        document.visibilityState === 'visible' &&
        activeInputMode === 'CAMERA' &&
        isScannerEnabled
      ) {
        startCamera(selectedDeviceId || undefined);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [activeInputMode, isScannerEnabled, selectedDeviceId, startCamera, stopCameraStream]);

  // Auto-start camera on mount or mode change, and cleanup on unmount
  useEffect(() => {
    if (activeInputMode === 'CAMERA' && isScannerEnabled) {
      startCamera();
    } else {
      stopCameraStream();
    }

    return () => {
      stopCameraStream();
    };
  }, [activeInputMode, isScannerEnabled, startCamera, stopCameraStream]);

  // Handle local image file upload decode with guaranteed memory revocation
  const handleImageUpload = async (file: File) => {
    if (!file) return;
    setIsUploading(true);
    setUploadError(null);

    let objectUrl: string | null = null;
    try {
      const img = new Image();
      objectUrl = URL.createObjectURL(file);

      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Image could not be loaded'));
        img.src = objectUrl!;
      });

      let detectedText: string | null = null;

      // 1. Native BarcodeDetector
      if ('BarcodeDetector' in window) {
        try {
          const detector = new (window as any).BarcodeDetector({
            formats: ['qr_code', 'ean_13', 'ean_8', 'code_128', 'upc_a', 'data_matrix'],
          });
          const barcodes = await detector.detect(img);
          if (barcodes && barcodes.length > 0) {
            detectedText = barcodes[0].rawValue;
          }
        } catch {}
      }

      // 2. Fallback to ZXing
      if (!detectedText) {
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        const reader = new BrowserMultiFormatReader();
        try {
          const result = await reader.decodeFromImageElement(img);
          if (result) {
            detectedText = result.getText();
          }
        } catch {}
      }

      if (detectedText) {
        handleDetectedCode(detectedText);
      } else {
        setUploadError(
          'No recognizable barcode or QR code found in this image. Please ensure good lighting and contrast, or enter the code manually.'
        );
      }
    } catch (err: any) {
      setUploadError(err.message || 'Failed to process image file');
    } finally {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
      setIsUploading(false);
    }
  };

  // Add resolved medicine to regimen
  const handleAddToRegimen = () => {
    if (scanResult && scanResult.medicine && !scanResult.isExpired) {
      onAddMedicine(scanResult.medicine);
      setJustAdded(true);
    }
  };

  // Reset scan and resume camera
  const handleScanAnother = () => {
    setScanResult(null);
    setJustAdded(false);
    setAllowDuplicateAdd(false);
    lastScannedPayloadRef.current = { text: '', time: 0 };
    if (activeInputMode === 'CAMERA') {
      startCamera(selectedDeviceId || undefined);
    }
  };

  // Check duplicate status for current result
  const duplicateInfo = scanResult?.medicine ? checkIsDuplicate(scanResult.medicine) : { isDuplicate: false };

  // Provenance metadata tag
  const getProvenanceBadge = (source: ResolvedScanResult['source']) => {
    switch (source) {
      case 'LOCAL_VERIFIED':
        return {
          label: 'VERIFIED — VEDIS Medicine Database',
          classes: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-700',
          icon: ShieldCheck,
        };
      case 'DEMO_MAP':
        return {
          label: 'DEMO DATA',
          classes: 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700',
          icon: Sparkles,
        };
      case 'AI_DECONVOLUTION':
        return {
          label: 'CATALOG MATCH — VERIFY STRIP',
          classes: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700',
          icon: Sparkles,
        };
      default:
        return {
          label: 'UNVERIFIED',
          classes: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700',
          icon: AlertTriangle,
        };
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6 pb-20 max-w-5xl mx-auto"
    >
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
              <QrCode className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              {t.scanTitle}
            </h2>
            <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30">
              Optical GS1 & QR
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {t.scanSubtitle}
          </p>
        </div>

        {/* Mode Switcher Buttons */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
          <button
            onClick={() => setActiveInputMode('CAMERA')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
              activeInputMode === 'CAMERA'
                ? 'bg-cyan-500 text-slate-950 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Camera</span>
          </button>
          <button
            onClick={() => setActiveInputMode('UPLOAD')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
              activeInputMode === 'UPLOAD'
                ? 'bg-cyan-500 text-slate-950 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload</span>
          </button>
          <button
            onClick={() => setActiveInputMode('MANUAL')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
              activeInputMode === 'MANUAL'
                ? 'bg-cyan-500 text-slate-950 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span>Manual</span>
          </button>
        </div>
      </div>

      {/* Main Scanner Section / Input Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left / Top Column: Scanner Preview or Active Input View */}
        <div className="lg:col-span-7 space-y-4">
          {/* CAMERA MODE */}
          {activeInputMode === 'CAMERA' && (
            <div className="bg-slate-950 border border-slate-800 rounded-3xl overflow-hidden shadow-xl relative min-h-[340px] flex flex-col justify-between">
              {/* Camera disabled in settings check */}
              {!isScannerEnabled ? (
                <div className="p-8 text-center my-auto space-y-3">
                  <div className="w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
                    <CameraOff className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-white">{t.scannerDisabled}</h3>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">{t.scannerDisabledDesc}</p>
                  <button
                    onClick={() => setActiveInputMode('MANUAL')}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    {t.typeCodeManually}
                  </button>
                </div>
              ) : cameraState === 'PERMISSION_DENIED' ? (
                <div className="p-8 text-center my-auto space-y-3">
                  <div className="w-12 h-12 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
                    <CameraOff className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-white">{t.cameraPermissionDenied}</h3>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">{t.cameraPermissionDeniedDesc}</p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                    <button
                      onClick={() => setActiveInputMode('UPLOAD')}
                      className="px-3.5 py-2 rounded-xl bg-cyan-500 text-slate-950 text-xs font-bold hover:bg-cyan-400 cursor-pointer"
                    >
                      {t.uploadBarcodeImage}
                    </button>
                    <button
                      onClick={() => setActiveInputMode('MANUAL')}
                      className="px-3.5 py-2 rounded-xl bg-slate-800 text-white text-xs font-semibold hover:bg-slate-700 cursor-pointer"
                    >
                      {t.typeCodeManually}
                    </button>
                  </div>
                </div>
              ) : cameraState === 'NO_CAMERA' ? (
                <div className="p-8 text-center my-auto space-y-3">
                  <div className="w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
                    <CameraOff className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-white">{t.cameraUnavailable}</h3>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">{t.cameraUnavailableDesc}</p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                    <button
                      onClick={() => setActiveInputMode('UPLOAD')}
                      className="px-3.5 py-2 rounded-xl bg-cyan-500 text-slate-950 text-xs font-bold hover:bg-cyan-400 cursor-pointer"
                    >
                      {t.uploadBarcodeImage}
                    </button>
                    <button
                      onClick={() => setActiveInputMode('MANUAL')}
                      className="px-3.5 py-2 rounded-xl bg-slate-800 text-white text-xs font-semibold hover:bg-slate-700 cursor-pointer"
                    >
                      {t.typeCodeManually}
                    </button>
                  </div>
                </div>
              ) : cameraState === 'INSECURE_CONTEXT' ? (
                <div className="p-8 text-center my-auto space-y-3">
                  <div className="w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-white">{t.secureConnectionRequired}</h3>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">{t.secureConnectionRequiredDesc}</p>
                  <button
                    onClick={() => setActiveInputMode('MANUAL')}
                    className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 text-xs font-bold hover:bg-cyan-400 cursor-pointer"
                  >
                    {t.typeCodeManually}
                  </button>
                </div>
              ) : (
                <>
                  {/* Live Video Feed Element */}
                  <div className="relative w-full h-[360px] sm:h-[400px] overflow-hidden bg-black flex items-center justify-center">
                    <video
                      ref={videoRef}
                      className="w-full h-full object-cover"
                      playsInline
                      muted
                      autoPlay
                    />

                    {/* Scan Reticle Overlay Frame */}
                    <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                      <div className="relative w-64 h-64 sm:w-72 sm:h-72 border-2 border-cyan-400/40 rounded-3xl backdrop-brightness-110 shadow-2xl">
                        {/* Target Reticle Corners */}
                        <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-cyan-400 rounded-tl-xl -mt-1 -ml-1" />
                        <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-cyan-400 rounded-tr-xl -mt-1 -mr-1" />
                        <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-cyan-400 rounded-bl-xl -mb-1 -ml-1" />
                        <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-cyan-400 rounded-br-xl -mb-1 -mr-1" />

                        {/* Animated Laser Scanning Line */}
                        <motion.div
                          animate={{
                            y: [0, 250, 0],
                          }}
                          transition={{
                            duration: 2.2,
                            repeat: Infinity,
                            ease: 'easeInOut',
                          }}
                          className="w-full h-0.5 bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_12px_#22d3ee]"
                        />
                      </div>
                    </div>

                    {/* Top Floating Control Bar */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-auto">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/80 backdrop-blur-md border border-slate-700/60 text-[11px] font-mono text-cyan-300">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        <span>Optical Engine Active</span>
                      </span>

                      <div className="flex items-center gap-1.5">
                        {hasTorch && (
                          <button
                            onClick={toggleTorch}
                            title={t.toggleTorch}
                            aria-label={t.toggleTorch}
                            className={`p-2 rounded-xl backdrop-blur-md border transition-all cursor-pointer ${
                              isTorchOn
                                ? 'bg-amber-400 text-slate-950 border-amber-300'
                                : 'bg-slate-900/80 text-slate-300 border-slate-700/60 hover:bg-slate-800'
                            }`}
                          >
                            <Zap className="w-4 h-4" />
                          </button>
                        )}
                        {videoDevices.length > 1 && (
                          <button
                            onClick={handleSwitchCamera}
                            title={t.switchCamera}
                            aria-label={t.switchCamera}
                            className="p-2 rounded-xl bg-slate-900/80 text-slate-300 border border-slate-700/60 hover:bg-slate-800 backdrop-blur-md cursor-pointer transition-colors"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Bottom Status Bar */}
                    <div className="absolute bottom-3 left-3 right-3 text-center">
                      <p className="text-xs text-white/90 bg-slate-900/85 backdrop-blur-md py-1.5 px-4 rounded-xl border border-slate-700/60 inline-block font-medium">
                        {isResolving ? t.verifyingCode : t.scanningStatus}
                      </p>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* UPLOAD IMAGE MODE */}
          {activeInputMode === 'UPLOAD' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 text-center space-y-4 shadow-sm">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    handleImageUpload(e.target.files[0]);
                  }
                }}
              />
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-cyan-400/50 hover:border-cyan-400 rounded-2xl p-8 transition-colors cursor-pointer bg-cyan-50/20 dark:bg-cyan-950/10 space-y-3"
              >
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-600 dark:text-cyan-400 flex items-center justify-center mx-auto">
                  <Upload className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {t.uploadBarcodeImage}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                    {t.uploadBarcodeImageDesc}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isUploading}
                  className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isUploading ? 'Decoding Image...' : 'Choose File'}
                </button>
              </div>

              {uploadError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 text-left">
                  <span className="font-bold">Decoding Notice:</span> {uploadError}
                </div>
              )}
            </div>
          )}

          {/* MANUAL CODE ENTRY MODE */}
          {activeInputMode === 'MANUAL' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 space-y-4 shadow-sm">
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {t.typeCodeManually}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enter full GTIN-13 barcode, GS1 string, or brand name to resolve its verified pharmaceutical composition.
                </p>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualCodeInput}
                  onChange={(e) => setManualCodeInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleDetectedCode(manualCodeInput);
                  }}
                  placeholder={t.manualCodePlaceholder}
                  className="flex-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-cyan-500"
                />
                <button
                  onClick={() => handleDetectedCode(manualCodeInput)}
                  disabled={isResolving || !manualCodeInput.trim()}
                  className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold transition-all disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {isResolving ? 'Resolving...' : 'Lookup Code'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Scan Verification Result Card */}
        <div className="lg:col-span-5 space-y-4">
          <AnimatePresence mode="wait">
            {scanResult ? (
              <motion.div
                key={scanResult.rawValue}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className={`border rounded-3xl p-5 sm:p-6 shadow-md transition-all ${
                  scanResult.status === 'RESOLVED'
                    ? scanResult.isExpired
                      ? 'bg-amber-50/80 dark:bg-amber-950/20 border-amber-300 dark:border-amber-500/40'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                    : 'bg-amber-50/80 dark:bg-amber-950/20 border-amber-300 dark:border-amber-500/40'
                }`}
              >
                {/* Result Header Badges */}
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3.5">
                  <div className="space-y-1">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Payload: {scanResult.payloadType}
                    </span>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      {scanResult.brandName || scanResult.medicine?.brandName || 'Scanned Payload'}
                    </h3>
                  </div>

                  {(() => {
                    const badge = getProvenanceBadge(scanResult.source);
                    const IconComp = badge.icon;
                    return (
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border flex items-center gap-1 shadow-2xs ${badge.classes}`}>
                        <IconComp className="w-3.5 h-3.5" />
                        <span>{badge.label}</span>
                      </span>
                    );
                  })()}
                </div>

                {/* Expired Notification Warning */}
                {scanResult.isExpired && (
                  <div className="mt-3.5 p-3 rounded-2xl bg-amber-600 text-white flex items-center gap-2.5 shadow-md shadow-amber-950/30">
                    <AlertTriangle className="w-5 h-5 shrink-0 animate-bounce" />
                    <div>
                      <h4 className="text-xs font-black tracking-wide">{t.expiredBadge}</h4>
                      <p className="text-[11px] opacity-90 leading-tight">
                        This batch exceeded its expiry date ({scanResult.expiryFormatted || scanResult.expiry}). Do not administer.
                      </p>
                    </div>
                  </div>
                )}

                {/* Duplicate Medicine Warning Banner */}
                {duplicateInfo.isDuplicate && !justAdded && (
                  <div className="mt-3.5 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs space-y-2">
                    <div className="flex items-center gap-2 font-bold text-amber-800 dark:text-amber-300">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                      <span>Already in Regimen ({duplicateInfo.matchedBrand})</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      An equivalent medicine or identical active salt composition is already part of your active patient prescription list.
                    </p>
                  </div>
                )}

                {/* Resolved Medicine Details */}
                {scanResult.status === 'RESOLVED' && scanResult.medicine ? (
                  <div className="space-y-3.5 mt-3.5">
                    <div>
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Generic Composition:
                      </span>
                      <p className="text-xs font-bold text-teal-700 dark:text-teal-300">
                        {scanResult.medicine.genericName}
                      </p>
                    </div>

                    {/* Salt breakdown list */}
                    <div className="bg-slate-50 dark:bg-slate-950/60 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-1.5 text-xs">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                        Active Salts & Dosage Ceilings:
                      </span>
                      {scanResult.medicine.composition.map((c, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {c.saltName}
                          </span>
                          <span className="font-mono text-cyan-600 dark:text-cyan-400 font-bold">
                            {c.strengthMg} mg
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Batch & Expiry Metadata */}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                        <span className="text-[10px] text-slate-400 block">{t.batchLabel}:</span>
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                          {scanResult.batch || 'Not in barcode'}
                        </span>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                        <span className="text-[10px] text-slate-400 block">{t.expiryLabel}:</span>
                        <span
                          className={`font-mono font-bold ${
                            scanResult.isExpired
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {scanResult.expiryFormatted || 'Not in barcode'}
                        </span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="pt-2 space-y-2">
                      {scanResult.isExpired ? (
                        <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 text-center text-xs font-bold border border-rose-300 dark:border-rose-800">
                          Cannot add expired medication to active regimen
                        </div>
                      ) : (
                        <>
                          {duplicateInfo.isDuplicate && !allowDuplicateAdd && !justAdded ? (
                            <div className="space-y-2">
                              {onNavigate && (
                                <button
                                  onClick={() => onNavigate('safety-lab')}
                                  className="w-full py-2.5 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition-all cursor-pointer shadow-sm"
                                >
                                  View Existing Medicine in Regimen
                                </button>
                              )}
                              <button
                                onClick={() => setAllowDuplicateAdd(true)}
                                className="w-full py-2 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                              >
                                Add Duplicate Anyway
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={handleAddToRegimen}
                              disabled={justAdded}
                              className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md ${
                                justAdded
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-white'
                              }`}
                            >
                              {justAdded ? (
                                <>
                                  <Check className="w-4 h-4" />
                                  <span>{t.addedToRegimen}</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="w-4 h-4" />
                                  <span>{t.addToRegimen}</span>
                                </>
                              )}
                            </button>
                          )}
                        </>
                      )}

                      <button
                        onClick={handleScanAnother}
                        className="w-full py-2 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        {t.scanAnother}
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Unresolved or Not in database Notice */
                  <div className="space-y-3 mt-3.5">
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {scanResult.status === 'NOT_IN_DATABASE'
                        ? t.barcodeNotInDatabaseDesc
                        : t.medicineCouldNotBeVerifiedDesc}
                    </p>
                    <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-mono text-[11px] text-slate-700 dark:text-slate-300 break-all">
                      Raw Code: {scanResult.rawValue}
                    </div>

                    <div className="pt-2 space-y-2">
                      {onNavigate && (
                        <button
                          onClick={() => onNavigate('database')}
                          className="w-full py-2.5 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold transition-all cursor-pointer shadow-sm"
                        >
                          {t.searchManually}
                        </button>
                      )}
                      <button
                        onClick={handleScanAnother}
                        className="w-full py-2 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                      >
                        {t.scanAnother}
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            ) : (
              /* Awaiting Scan State Placeholder */
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 text-center space-y-3 shadow-sm">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
                  <QrCode className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Ready for Scanning</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                  Hold a medicine box or strip in front of the camera, or click any synthetic Demo QR code below to test verification.
                </p>
              </div>
            )}
          </AnimatePresence>

          {/* Active Regimen Quick Counter */}
          <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <Pill className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span className="text-slate-600 dark:text-slate-400 font-semibold">Active Regimen:</span>
            </div>
            <span className="font-bold text-slate-900 dark:text-white font-mono">
              {activeMedicines.length} {activeMedicines.length === 1 ? 'Medicine' : 'Medicines'}
            </span>
          </div>
        </div>
      </div>

      {/* Demo QR Codes Section */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="space-y-0.5">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>{t.demoQRCodes}</span>
            </h3>
            <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
              Demo only — synthetic VEDIS data, not an official product barcode.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {demoQRs.map((demo) => (
            <div
              key={demo.id}
              onClick={() => handleDetectedCode(demo.payload)}
              className={`border rounded-2xl p-3.5 flex flex-col items-center text-center space-y-2.5 transition-all cursor-pointer group shadow-2xs hover:shadow-md ${
                demo.isExpired
                  ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900 hover:border-rose-400'
                  : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:border-cyan-400 dark:hover:border-cyan-500'
              }`}
            >
              {/* QR Image */}
              {demo.qrDataUrl ? (
                <div className="p-1.5 bg-white rounded-xl shadow-xs">
                  <img src={demo.qrDataUrl} alt={demo.label} className="w-24 h-24 object-contain" />
                </div>
              ) : (
                <div className="w-24 h-24 bg-white rounded-xl flex items-center justify-center">
                  <QrCode className="w-8 h-8 text-slate-300" />
                </div>
              )}

              <div className="space-y-1 w-full">
                <span className="text-xs font-bold text-slate-900 dark:text-white block group-hover:text-cyan-600 dark:group-hover:text-cyan-400 transition-colors truncate">
                  {demo.label}
                </span>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-2">
                  {demo.description}
                </p>
              </div>

              <span className="text-[10px] font-bold text-cyan-700 dark:text-cyan-400 group-hover:underline pt-1">
                Click to Test Scan →
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Scan History */}
      {scanHistory.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 space-y-3.5 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <History className="w-4 h-4 text-slate-400" />
              <span>{t.scanHistory} ({scanHistory.length})</span>
            </h3>
            <span className="text-[11px] text-slate-400">Stored locally (last 10 scans)</span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {scanHistory.map((item) => (
              <div
                key={item.id}
                onClick={() => handleDetectedCode(item.rawValue)}
                className="py-2.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 px-2 rounded-xl cursor-pointer transition-colors text-xs"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`p-1.5 rounded-lg ${
                      item.status === 'RESOLVED'
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    <QrCode className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      {item.resolvedBrand || item.rawValue}
                    </span>
                    <div className="flex items-center gap-2 text-[10px] text-slate-400">
                      <span>{new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      {item.batch && <span>• Batch: {item.batch}</span>}
                      {item.expiry && <span>• Exp: {item.expiry}</span>}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {item.isExpired && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-600 text-white">
                      EXPIRED
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
};
