import React from 'react';
import { motion } from 'motion/react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Pill,
  Droplets,
  Activity,
  FlaskConical,
  Sparkles,
  ChevronRight,
  Stethoscope,
  HeartCrack,
  ExternalLink,
  ArrowRight,
  Clock,
  Database,
  Volume2,
  Split,
  Atom,
  Utensils,
} from 'lucide-react';
import { Medicine, PatientBaseline, InteractionAlert, SupportedLanguage, AppTab } from '../types/medicine';
import { auditCumulativeDoses } from '../utils/clinicalEngine';
import { UI_TRANSLATIONS } from '../utils/localization';
import { HeroScientificVisual } from './dashboard/HeroScientificVisual';
import { SafetyScoreGauge } from './common/SafetyScoreGauge';

interface DashboardViewProps {
  medicines: Medicine[];
  patient: PatientBaseline;
  alerts: InteractionAlert[];
  safetyScore: number;
  setActiveTab: (tab: AppTab) => void;
  onNavigate?: (tab: AppTab) => void;
  loadPresetCase: (presetId: string) => void;
  openPatientModal: () => void;
  currentLanguage?: SupportedLanguage;
  selectedLanguage?: SupportedLanguage;
}

const DASHBOARD_STRINGS: Record<
  SupportedLanguage,
  {
    bannerTitle: string;
    bannerSub: string;
    bannerBadge: string;
    exportPdf: string;
    caseStudiesLabel: string;
    presetParacetamol: string;
    presetBleeding: string;
    presetSpacing: string;
    presetRenal: string;
    totalMedicinesTitle: string;
    totalMedicinesSub: string;
    criticalAlertsTitle: string;
    criticalAlertsSubDanger: string;
    criticalAlertsSubSafe: string;
    duplicateSaltsTitle: string;
    duplicateSaltsSub: string;
    renalCrclTitle: string;
    renalEdit: string;
    renalSevere: string;
    renalModerate: string;
    renalNormal: string;
    safetyIndexLabel: string;
    scoreSafeTitle: string;
    scoreSafeDesc: string;
    scoreModerateTitle: string;
    scoreModerateDesc: string;
    scoreActionTitle: string;
    scoreActionDesc: string;
    diagnosisTitle: string;
    duplicateCheckTitle: string;
    duplicateCheckOk: string;
    duplicateCheckBreached: string;
    renalCheckTitle: string;
    renalCheckOk: string;
    renalCheckImpaired: string;
    openLabBtn: string;
    viewRoutineBtn: string;
    alertsSectionTitle: string;
    alertsSectionSub: string;
    zeroAlertsTitle: string;
    zeroAlertsDesc: string;
    clinicalActionLabel: string;
    involvedBrandsLabel: string;
    totalDoseLabel: string;
    safeCeilingLabel: string;
    alertSourceAi: string;
    alertSourceRule: string;
  }
> = {
  en: {
    bannerTitle: 'Smarter medicine decisions,',
    bannerSub: 'Understand potential medicine interactions, duplicate ingredients and safety signals in one place.',
    bannerBadge: 'VEDIS 2.0 • Indian Medicine Safety Platform',
    exportPdf: 'Export PDF',
    caseStudiesLabel: 'Test Instant Clinical Case Studies:',
    presetParacetamol: '🚨 Paracetamol Overdose (Combiflam + Dolo)',
    presetBleeding: '🩸 Bleeding DDI (Warfarin + Zerodol)',
    presetSpacing: '⏱️ 4-Hr Spacing (Thyronorm + Shelcal)',
    presetRenal: '🧬 Renal Metformin (CrCl: 24 mL/min)',
    totalMedicinesTitle: 'Total Active Medicines',
    totalMedicinesSub: 'Prescribed commercial brands',
    criticalAlertsTitle: 'Safety Notes',
    criticalAlertsSubDanger: 'Review recommended',
    criticalAlertsSubSafe: 'All clear',
    duplicateSaltsTitle: 'Duplicate Salt Overlaps',
    duplicateSaltsSub: 'Overlapping active chemical salts',
    renalCrclTitle: 'Renal CrCl Status',
    renalEdit: 'edit',
    renalSevere: 'Stage 4/5 CKD Impairment',
    renalModerate: 'Moderate Clearance',
    renalNormal: 'Normal Clearance',
    safetyIndexLabel: 'Safety Index',
    scoreSafeTitle: 'Looks Good',
    scoreSafeDesc: 'No major overlaps or interaction concerns found in your current medicines.',
    scoreModerateTitle: 'Timing / Review Suggested',
    scoreModerateDesc: 'Some medicines may benefit from a timing gap or quick review.',
    scoreActionTitle: 'Doctor Review Recommended',
    scoreActionDesc: 'A few overlapping ingredients or interaction notes were found — check details below.',
    diagnosisTitle: 'Medicine Safety Overview',
    duplicateCheckTitle: 'Duplicate Salt Ceiling',
    duplicateCheckOk: 'All salt doses within safe 24h ceilings',
    duplicateCheckBreached: 'duplicate active ingredients',
    renalCheckTitle: 'Renal Excretion Filter',
    renalCheckOk: 'CrCl adequate for excretion',
    renalCheckImpaired: 'Contraindicated drugs flagged',
    openLabBtn: 'Check Medicines',
    viewRoutineBtn: 'Daily Timetable',
    alertsSectionTitle: 'Live Regimen Alerts',
    alertsSectionSub: 'Real-time surveillance',
    zeroAlertsTitle: 'Zero Active Safety Alerts',
    zeroAlertsDesc: 'Your active medicines passed all duplicate-salt, daily dose, interaction, and allergy checks with no safety issues found.',
    clinicalActionLabel: 'Clinical Action:',
    involvedBrandsLabel: 'Involved Brands:',
    totalDoseLabel: 'Total',
    safeCeilingLabel: 'Safe',
    alertSourceAi: 'Catalog note — confirm with doctor',
    alertSourceRule: 'Verified Clinical Rule',
  },
  hi: {
    bannerTitle: 'दवाइयों के सुरक्षित और समझदार निर्णय,',
    bannerSub: 'दवाइयों के परस्पर प्रभाव, समान सक्रिय घटक और सुरक्षा संकेतों को एक ही स्थान पर समझें।',
    bannerBadge: 'VEDIS 2.0 • भारतीय दवा सुरक्षा प्लेटफ़ॉर्म',
    exportPdf: 'पीडीएफ डाउनलोड',
    caseStudiesLabel: 'त्वरित क्लिनिकल केस टेस्ट करें:',
    presetParacetamol: '🚨 पेरासिटामोल ओवरडोज़ (Combiflam + Dolo)',
    presetBleeding: '🩸 रक्तस्राव जोखिम (Warfarin + Zerodol)',
    presetSpacing: '⏱️ 4 घंटे का अंतर (Thyronorm + Shelcal)',
    presetRenal: '🧬 किडनी मेटफॉर्मिन (CrCl: 24 mL/min)',
    totalMedicinesTitle: 'कुल सक्रिय दवाएं',
    totalMedicinesSub: 'निर्धारित ब्रांडेड दवाइयां',
    criticalAlertsTitle: 'गंभीर चेतावनियां',
    criticalAlertsSubDanger: 'तुरंत कार्रवाई आवश्यक',
    criticalAlertsSubSafe: 'शून्य गंभीर जोखिम',
    duplicateSaltsTitle: 'समान साल्ट ओवरलैप',
    duplicateSaltsSub: 'समान सक्रिय रासायनिक घटक',
    renalCrclTitle: 'किडनी CrCl स्थिति',
    renalEdit: 'बदलें',
    renalSevere: 'स्टेज 4/5 किडनी विकार',
    renalModerate: 'मध्यम क्लीयरेंस',
    renalNormal: 'सामान्य क्लीयरेंस',
    safetyIndexLabel: 'सुरक्षा सूचकांक',
    scoreSafeTitle: 'सुरक्षित दवा व्यवस्था (कोई गंभीर जोखिम नहीं)',
    scoreSafeDesc: 'सक्रिय दवाओं में कोई गंभीर विपरीत प्रभाव या अधिकतम सुरक्षित सीमा का उल्लंघन नहीं पाया गया।',
    scoreModerateTitle: 'मध्यम जोखिम (दवाओं के समय में अंतर आवश्यक)',
    scoreModerateDesc: 'दवाओं के बीच समय का अंतर आवश्यक है या हल्का प्रभाव पाया गया। क्लिनिकल सुझाव देखें।',
    scoreActionTitle: 'डॉक्टर से समीक्षा की सलाह',
    scoreActionDesc: 'कुछ दवाओं में समान घटक या इंटरैक्शन नोट मिले हैं — नीचे विवरण देखें।',
    diagnosisTitle: 'सक्रिय क्लिनिकल सुरक्षा निदान',
    duplicateCheckTitle: 'समान साल्ट सुरक्षा सीमा',
    duplicateCheckOk: 'सभी साल्ट खुराक 24 घंटे की सुरक्षित सीमा में',
    duplicateCheckBreached: 'समान सक्रिय घटक मिले',
    renalCheckTitle: 'किडनी विसर्जन फिल्टर',
    renalCheckOk: 'विसर्जन के लिए CrCl पर्याप्त',
    renalCheckImpaired: 'प्रतिबंधित दवाएं चिह्नित',
    openLabBtn: 'दवाइयां जांचें',
    viewRoutineBtn: 'दैनिक समय-सारणी',
    alertsSectionTitle: 'सक्रिय दवा सुरक्षा चेतावनियां',
    alertsSectionSub: 'रीअल-टाइम सुरक्षा निगरानी',
    zeroAlertsTitle: 'कोई सक्रिय चेतावनी नहीं',
    zeroAlertsDesc: 'आपकी सक्रिय दवाओं ने सभी रासायनिक विश्लेषण, दैनिक सुरक्षित खुराक सीमा, जैविक परस्परसंवाद व किडनी सुरक्षा जांच सफलतापूर्वक पास कर ली है।',
    clinicalActionLabel: 'क्लिनिकल सुझाव:',
    involvedBrandsLabel: 'संबंधित ब्रांड्स:',
    totalDoseLabel: 'कुल खुराक',
    safeCeilingLabel: 'सुरक्षित सीमा',
    alertSourceAi: 'कैटलॉग नोट — डॉक्टर से पुष्टि करें',
    alertSourceRule: 'सत्यापित नैदानिक नियम',
  },
  mr: {
    bannerTitle: 'औषध सुरक्षेचे अधिक हुशार निर्णय,',
    bannerSub: 'संभाव्य औषध परस्परसंवाद, समान घटक आणि सुरक्षितता संकेत एकाच ठिकाणी समजून घ्या.',
    bannerBadge: 'VEDIS 2.0 • भारतीय औषध सुरक्षा प्लॅटफॉर्म',
    exportPdf: 'पीडीएफ डाउनलोड',
    caseStudiesLabel: 'त्वरित क्लिनिकल केसेस तपासा:',
    presetParacetamol: '🚨 पॅरासिटामॉल ओव्हरडोज (Combiflam + Dolo)',
    presetBleeding: '🩸 रक्तस्राव धोका (Warfarin + Zerodol)',
    presetSpacing: '⏱️ ४ तासांचे अंतर (Thyronorm + Shelcal)',
    presetRenal: '🧬 मूत्रपिंड मेटफॉर्मिन (CrCl: 24 mL/min)',
    totalMedicinesTitle: 'एकूण सक्रिय औषधे',
    totalMedicinesSub: 'प्रिस्क्राइब केलेले ब्रँड्स',
    criticalAlertsTitle: 'गंभीर इशारे',
    criticalAlertsSubDanger: 'तात्काळ उपाय आवश्यक',
    criticalAlertsSubSafe: 'शून्य गंभीर धोके',
    duplicateSaltsTitle: 'समान घटक ओव्हरलॅप',
    duplicateSaltsSub: 'एकाच रासायनिक घटकाची पुनरावृत्ती',
    renalCrclTitle: 'मूत्रपिंड CrCl स्थिती',
    renalEdit: 'बदला',
    renalSevere: 'स्टेज ४/५ तीव्र मूत्रपिंड विकार',
    renalModerate: 'मध्यम क्लिअरन्स',
    renalNormal: 'सामान्य क्लिअरन्स',
    safetyIndexLabel: 'सुरक्षा निर्देशांक',
    scoreSafeTitle: 'सुरक्षित औषध योजना (कोणताही गंभीर धोका नाही)',
    scoreSafeDesc: 'सक्रिय औषधांमध्ये कोणताही गंभीर परस्परसंवाद किंवा कमाल मर्यादेचे उल्लंघन आढळले नाही.',
    scoreModerateTitle: 'मध्यम परस्परसंवाद धोका (वेळेत अंतर आवश्यक)',
    scoreModerateDesc: 'औषधांच्या वेळेत अंतर ठेवणे आवश्यक आहे किंवा सौम्य प्रभाव आढळला आहे. क्लिनिकल सूचना तपासा.',
    scoreActionTitle: 'डॉक्टरांचा सल्ला घ्या',
    scoreActionDesc: 'काही औषधांमध्ये समान घटक किंवा इंटरॲक्शन नोंदी आढळल्या आहेत — खाली तपशील पहा.',
    diagnosisTitle: 'सक्रिय क्लिनिकल सुरक्षा निदान',
    duplicateCheckTitle: 'समान घटक मर्यादा',
    duplicateCheckOk: 'सर्व औषध घटक २४ तासांच्या सुरक्षित मर्यादेत',
    duplicateCheckBreached: 'समान सक्रिय घटक आढळले',
    renalCheckTitle: 'मूत्रपिंड विसर्जन तपासणी',
    renalCheckOk: 'विसर्जनासाठी CrCl पुरेसे',
    renalCheckImpaired: 'वर्जित औषधे चिन्हांकित केली',
    openLabBtn: 'औषधे तपासा',
    viewRoutineBtn: 'दैनिक वेळापत्रक',
    alertsSectionTitle: 'सक्रिय औषध सूचना',
    alertsSectionSub: 'रीअल-टाइम सुरक्षितता देखरेख',
    zeroAlertsTitle: 'कोणतीही सक्रिय सुरक्षा सूचना नाही',
    zeroAlertsDesc: 'तुमच्या सक्रिय औषध योजनेने सर्व ब्रँड घटक विश्लेषण, दैनिक कमाल मर्यादा, जैविक परस्परसंवाद आणि मूत्रपिंड तपासण्या यशस्वीपणे उत्तीर्ण केल्या आहेत.',
    clinicalActionLabel: 'क्लिनिकल उपाय:',
    involvedBrandsLabel: 'संबंधित ब्रँड्स:',
    totalDoseLabel: 'एकूण',
    safeCeilingLabel: 'सुरक्षित',
    alertSourceAi: 'कॅटलॉग नोंद — डॉक्टरांशी खात्री करा',
    alertSourceRule: 'प्रमाणित क्लिनिकल नियम',
  },
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  medicines,
  patient,
  alerts,
  safetyScore,
  setActiveTab,
  onNavigate: onNavigateProp,
  loadPresetCase,
  openPatientModal,
  currentLanguage,
  selectedLanguage,
}) => {
  const onNavigate = onNavigateProp || setActiveTab;
  const lang: SupportedLanguage = currentLanguage || selectedLanguage || 'en';
  const str = DASHBOARD_STRINGS[lang] || DASHBOARD_STRINGS.en;
  const t = UI_TRANSLATIONS[lang] || UI_TRANSLATIONS.en;

  const criticalAlerts = alerts.filter((a) => a.severity === 'CRITICAL');
  const duplicateAlerts = alerts.filter(
    (a) => a.category === 'DUPLICATE_SALT' || a.category === 'OVERDOSE_CEILING'
  );
  const cumulativeDoseAudits = auditCumulativeDoses(medicines);

  const getScoreStatus = (score: number) => {
    if (medicines.length === 0) {
      return {
        title: 'Ready to Check',
        desc: 'Add medicines from Medicine Database or Medicine Check to see your personalized safety overview.',
        color: 'text-cyan-700 dark:text-cyan-300',
        border: 'border-slate-200/80 dark:border-cyan-500/25',
        bg: 'bg-white/90 dark:bg-slate-800/70',
      };
    }
    if (score >= 85) {
      return {
        title: str.scoreSafeTitle,
        desc: str.scoreSafeDesc,
        color: 'text-emerald-700 dark:text-emerald-300',
        border: 'border-emerald-200 dark:border-emerald-800/60',
        bg: 'bg-emerald-50/50 dark:bg-emerald-950/20',
      };
    }
    if (score >= 60) {
      return {
        title: str.scoreModerateTitle,
        desc: str.scoreModerateDesc,
        color: 'text-amber-800 dark:text-amber-300',
        border: 'border-amber-200 dark:border-amber-700/60',
        bg: 'bg-amber-50/40 dark:bg-slate-800/80',
      };
    }
    return {
      title: str.scoreActionTitle,
      desc: str.scoreActionDesc,
      color: 'text-amber-700 dark:text-amber-300',
      border: 'border-amber-300/80 dark:border-amber-600/50',
      bg: 'bg-white/90 dark:bg-slate-800/80',
    };
  };

  const status = getScoreStatus(safetyScore);

  const getAlertTitle = (alert: InteractionAlert) => {
    if (lang === 'mr' && alert.titleRegional) return alert.titleRegional;
    if (lang === 'hi' && alert.titleHi) return alert.titleHi;
    return alert.titleEn;
  };

  const getAlertExplanation = (alert: InteractionAlert) => {
    if (lang === 'mr' && alert.explanationRegional) return alert.explanationRegional;
    if (lang === 'hi' && alert.explanationHi) return alert.explanationHi;
    return alert.explanationEn;
  };

  const getAlertAction = (alert: InteractionAlert) => {
    if (lang === 'mr' && alert.clinicalActionRegional) return alert.clinicalActionRegional;
    if (lang === 'hi' && alert.clinicalActionHi) return alert.clinicalActionHi;
    return alert.clinicalActionEn;
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Animated VEDIS Hero Section */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white/90 via-sky-50/60 to-indigo-50/60 dark:from-[#0d1428] dark:via-[#090e1f] dark:to-[#121a38] border border-slate-200/80 dark:border-cyan-500/20 p-6 sm:p-10 lg:p-12 shadow-xl shadow-indigo-500/5 mb-6">
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-cyan-400/15 dark:bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-10 w-80 h-80 bg-purple-500/15 dark:bg-purple-600/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-cyan-500/15 via-indigo-500/15 to-purple-500/15 dark:from-cyan-400/20 dark:via-indigo-400/20 dark:to-purple-400/20 border border-cyan-200/80 dark:border-cyan-400/30 text-cyan-900 dark:text-cyan-200 text-xs font-semibold shadow-xs"
            >
              <div className="w-2 h-2 rounded-full bg-cyan-500 animate-ping" />
              <span className="font-display font-extrabold tracking-wide text-cyan-700 dark:text-cyan-300">VEDIS</span>
              <span className="text-slate-300 dark:text-slate-600">•</span>
              <span className="text-slate-700 dark:text-slate-300 font-medium">{t.heroBadge.replace('VEDIS • ', '')}</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="font-display text-4xl sm:text-5xl lg:text-[52px] font-extrabold text-slate-900 dark:text-white tracking-tight leading-[1.08]"
            >
              {t.heroTitle}{' '}
              <span className="bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 dark:from-cyan-400 dark:via-blue-400 dark:to-indigo-300 bg-clip-text text-transparent">
                {t.heroTitleHighlight}
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl"
            >
              {t.heroSubtitle}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="flex flex-wrap items-center gap-4 pt-2"
            >
              <button
                onClick={() => onNavigate('safety-lab')}
                className="group px-6 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold text-sm transition-all duration-200 flex items-center gap-2.5 shadow-lg shadow-cyan-500/25 hover:shadow-cyan-500/40 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
              >
                <span>{t.heroCheckMeds}</span>
              </button>
              <button
                onClick={() => onNavigate('database')}
                className="px-5 py-3.5 rounded-2xl bg-white/80 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-sm border border-slate-200 dark:border-slate-700 transition-all hover:-translate-y-0.5 shadow-sm flex items-center gap-2 cursor-pointer"
              >
                <span>{t.heroExploreVedis}</span>
              </button>
              <button
                onClick={() => onNavigate('timetable')}
                className="px-5 py-3.5 rounded-2xl bg-white/80 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-sm border border-slate-200 dark:border-slate-700 transition-all hover:-translate-y-0.5 shadow-sm flex items-center gap-2 cursor-pointer"
              >
                <span>{t.heroDailyTimetable}</span>
              </button>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.4 }}
              className="pt-2 flex items-center gap-4 flex-wrap text-xs text-slate-500 dark:text-slate-400 font-medium"
            >
              <span>{t.heroTagPregnancy}</span>
              <span>{t.heroTagRenal}</span>
              <span>{t.heroTagOverdose}</span>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="lg:col-span-5 flex items-center justify-center relative"
          >
            <HeroScientificVisual />
          </motion.div>
        </div>
      </section>

      {/* Quick App & Medicine Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          onClick={() => onNavigate('database')}
          className="text-left bg-white/90 dark:bg-slate-800/80 hover:border-cyan-500/50 backdrop-blur-xl border border-slate-200/80 dark:border-slate-700/80 rounded-2xl p-5 flex flex-col justify-between gap-3 transition-all hover:-translate-y-0.5 shadow-sm cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{lang === 'hi' ? 'भारतीय दवा डेटाबेस' : lang === 'mr' ? 'भारतीय औषध डेटाबेस' : 'Indian Medicine Catalog'}</span>
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-center text-cyan-600 dark:text-cyan-400">
              <Pill className="w-5 h-5" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-extrabold text-slate-900 dark:text-white font-mono">2,46,068</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Brands, active salts &amp; cheaper ₹ alternatives
            </p>
          </div>
        </button>

        <button
          onClick={() => onNavigate('safety-lab')}
          className="text-left bg-white/90 dark:bg-slate-800/80 hover:border-indigo-500/50 backdrop-blur-xl border border-slate-200/80 dark:border-slate-700/80 rounded-2xl p-5 flex flex-col justify-between gap-3 transition-all hover:-translate-y-0.5 shadow-sm cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{lang === 'hi' ? 'आपकी सक्रिय दवाइयां' : lang === 'mr' ? 'तुमची सक्रिय औषधे' : 'Your Active List'}</span>
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <FlaskConical className="w-5 h-5" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-extrabold text-slate-900 dark:text-white font-mono">
              {medicines.length} <span className="text-sm font-semibold text-slate-400">meds</span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Open Medicine Check for salt &amp; safety review
            </p>
          </div>
        </button>

        <button
          onClick={() => onNavigate('food-drug')}
          className="text-left bg-white/90 dark:bg-slate-800/80 hover:border-amber-500/50 backdrop-blur-xl border border-slate-200/80 dark:border-slate-700/80 rounded-2xl p-5 flex flex-col justify-between gap-3 transition-all hover:-translate-y-0.5 shadow-sm cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Food &amp; Diet Safety</span>
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div>
            <p className="text-lg font-extrabold text-slate-900 dark:text-white">Meal &amp; Timing Guide</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Safe-taking rules for meals, milk, tea &amp; diet
            </p>
          </div>
        </button>

        <button
          onClick={() => onNavigate('timetable')}
          className="text-left bg-white/90 dark:bg-slate-800/80 hover:border-emerald-500/50 backdrop-blur-xl border border-slate-200/80 dark:border-slate-700/80 rounded-2xl p-5 flex flex-col justify-between gap-3 transition-all hover:-translate-y-0.5 shadow-sm cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Daily Timetable</span>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <Volume2 className="w-5 h-5" />
            </div>
          </div>
          <div>
            <p className="text-lg font-extrabold text-slate-900 dark:text-white">Morning to Night</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Clear schedule with Hindi, Marathi &amp; English voice
            </p>
          </div>
        </button>
      </div>

      {/* About VEDIS & How It Helps */}
      <div className="bg-white/90 dark:bg-slate-900/75 backdrop-blur-xl border border-slate-200/80 dark:border-cyan-500/20 rounded-3xl p-6 sm:p-7 space-y-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/70 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              {lang === 'hi' ? 'भारतीय दवाइयों की पूरी जानकारी, एक ही जगह' : lang === 'mr' ? 'भारतीय औषधांची संपूर्ण माहिती, एकाच ठिकाणी' : 'Everything You Need for Indian Medicine Clarity'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Built for patients, families, and clinics — fast, simple, and private on your device.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 self-start sm:self-auto">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Private on Device • Made for India</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 p-4 space-y-2">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
              <Pill className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Compare Brands &amp; Save (₹)</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Search any Indian brand to see its exact active salts, Jan Aushadhi generic equivalent, and lower-cost same-salt alternatives.
            </p>
          </div>

          <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 p-4 space-y-2">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Catch Hidden Salt Overlaps</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Many Indian combination tablets share the same ingredient. VEDIS checks overlaps, food timing, and CDSCO-flagged combinations in one place.
            </p>
          </div>

          <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 p-4 space-y-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Private by Design</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Your medicine list and history stay privately on your own device — no account, no cloud tracking, and instant search.
            </p>
          </div>
        </div>

        {/* Quick Navigation Strip */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">Quick Access:</span>
          <button
            onClick={() => onNavigate('scan')}
            className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
          >
            Scan Barcode / QR
          </button>
          <button
            onClick={() => onNavigate('ocr')}
            className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
          >
            Prescription Import
          </button>
          <button
            onClick={() => onNavigate('history')}
            className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
          >
            Clinical History
          </button>
          <button
            onClick={() => onNavigate('reports')}
            className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
          >
            Reports &amp; Audit
          </button>
        </div>
      </div>
    </div>
  );
};
