import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  UserCheck,
  Droplets,
  Heart,
  Save,
  Lock,
  User,
  Activity,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { PatientBaseline } from '../types/medicine';

interface PatientModalProps {
  isOpen: boolean;
  onClose: () => void;
  patient: PatientBaseline;
  onUpdatePatient: (updated: PatientBaseline) => void;
  onWipeData: () => void;
  onNewPatient?: () => void;
  currentLanguage?: 'en' | 'hi' | 'mr';
}

export const PatientModal: React.FC<PatientModalProps> = ({
  isOpen,
  onClose,
  patient,
  onUpdatePatient,
  onWipeData,
  onNewPatient,
  currentLanguage = 'en',
}) => {
  const [patientName, setPatientName] = useState(patient.patientName || '');
  const [bloodGroup, setBloodGroup] = useState(patient.bloodGroup || 'O+');
  const [age, setAge] = useState(patient.age);
  const [gender, setGender] = useState<'MALE' | 'FEMALE'>(patient.gender);
  const [weightKg, setWeightKg] = useState(patient.weightKg);

  const [systolicBp, setSystolicBp] = useState<string>(
    patient.systolicBp !== null && patient.systolicBp !== undefined ? String(patient.systolicBp) : ''
  );
  const [diastolicBp, setDiastolicBp] = useState<string>(
    patient.diastolicBp !== null && patient.diastolicBp !== undefined ? String(patient.diastolicBp) : ''
  );

  const [eGfrLabReported, setEGfrLabReported] = useState<string>(
    patient.eGfrLabReported !== null && patient.eGfrLabReported !== undefined ? String(patient.eGfrLabReported) : ''
  );
  const [eGfrLabDate, setEGfrLabDate] = useState<string>(patient.eGfrLabDate || '');

  const [allergiesText, setAllergiesText] = useState((patient.allergies || []).join(', '));
  const [isPregnant, setIsPregnant] = useState<boolean>(patient.isPregnant ?? false);
  const [isBreastfeeding, setIsBreastfeeding] = useState<boolean>(patient.isBreastfeeding ?? false);
  const [showLabDetails, setShowLabDetails] = useState<boolean>(
    Boolean(patient.systolicBp || patient.diastolicBp || patient.eGfrLabReported)
  );

  const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'];

  useEffect(() => {
    setPatientName(patient.patientName || '');
    setBloodGroup(patient.bloodGroup || 'O+');
    setAge(patient.age);
    setGender(patient.gender);
    setWeightKg(patient.weightKg);
    setSystolicBp(patient.systolicBp !== null && patient.systolicBp !== undefined ? String(patient.systolicBp) : '');
    setDiastolicBp(patient.diastolicBp !== null && patient.diastolicBp !== undefined ? String(patient.diastolicBp) : '');
    setEGfrLabReported(
      patient.eGfrLabReported !== null && patient.eGfrLabReported !== undefined ? String(patient.eGfrLabReported) : ''
    );
    setEGfrLabDate(patient.eGfrLabDate || '');
    setAllergiesText((patient.allergies || []).join(', '));
    setIsPregnant(patient.isPregnant ?? false);
    setIsBreastfeeding(patient.isBreastfeeding ?? false);
    setShowLabDetails(Boolean(patient.systolicBp || patient.diastolicBp || patient.eGfrLabReported));
  }, [patient, isOpen]);

  if (!isOpen) return null;

  const handleSave = () => {
    const cleanAllergies = allergiesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const sysNum = systolicBp.trim() === '' ? null : Number(systolicBp);
    const diaNum = diastolicBp.trim() === '' ? null : Number(diastolicBp);
    const egfrNum = eGfrLabReported.trim() === '' ? null : Number(eGfrLabReported);

    const updated: PatientBaseline = {
      ...patient,
      patientName: patientName.trim() || undefined,
      bloodGroup,
      age: Number(age) || 45,
      gender,
      weightKg: Number(weightKg) || 65,
      systolicBp: sysNum !== null && !isNaN(sysNum) ? sysNum : null,
      diastolicBp: diaNum !== null && !isNaN(diaNum) ? diaNum : null,
      eGfrLabReported: egfrNum !== null && !isNaN(egfrNum) ? egfrNum : null,
      eGfrLabDate: eGfrLabDate.trim() || null,
      allergies: cleanAllergies,
      isPregnant: gender === 'FEMALE' ? Boolean(isPregnant) : false,
      isBreastfeeding: gender === 'FEMALE' ? Boolean(isBreastfeeding) : false,
    };

    onUpdatePatient(updated);
    onClose();
  };

  const sysVal = systolicBp.trim() !== '' ? Number(systolicBp) : null;
  const diaVal = diastolicBp.trim() !== '' ? Number(diastolicBp) : null;
  const bpDisplay = sysVal !== null && diaVal !== null ? `${sysVal} / ${diaVal} mmHg` : 'Not recorded';
  const bpStatus = sysVal !== null || diaVal !== null ? 'Recorded' : 'Not recorded';

  const displayName = patientName.trim() || 'New Patient';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl max-w-xl w-full p-6 sm:p-7 shadow-2xl space-y-5 my-8 backdrop-blur-xl relative overflow-hidden"
      >
        {/* Decorative background glow */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-4 relative z-10">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-gradient-to-tr from-indigo-600 to-teal-400 text-white shadow-lg shadow-indigo-500/20">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-lg text-slate-900 dark:text-white tracking-tight">
                {displayName}
              </h3>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                  ID: {patient.patientId}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Personal Health Profile
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Sections */}
        <div className="space-y-4 text-xs relative z-10 max-h-[70vh] overflow-y-auto pr-1">
          {/* Section 1: Patient Identity */}
          <div className="bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-xs">
              <User className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>01. Basic Details</span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">
                  Patient Full Name
                </label>
                <input
                  type="text"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="e.g. Rajesh Kumar"
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3.5 py-2.5 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all font-medium"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">Age (Years)</label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={age}
                    onChange={(e) => setAge(Number(e.target.value))}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2.5 focus:border-indigo-500 focus:outline-none"
                  />
                  {age >= 65 && (
                    <span className="text-[10px] text-amber-600 dark:text-amber-400 block mt-1">
                      ⚠️ Age ≥ 65 triggers Beers Criteria audit
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">Gender</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as 'MALE' | 'FEMALE')}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2.5 focus:border-indigo-500 focus:outline-none cursor-pointer"
                  >
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">Blood Group</label>
                  <select
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2.5 focus:border-indigo-500 focus:outline-none cursor-pointer font-mono"
                  >
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>{bg}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">Body Weight (kg)</label>
                <input
                  type="number"
                  min={10}
                  max={250}
                  value={weightKg}
                  onChange={(e) => setWeightKg(Number(e.target.value))}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2.5 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Maternal Status (Female only) */}
          {gender === 'FEMALE' && (
            <div className="p-4 bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/40 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Heart className="w-4 h-4 text-rose-500 dark:text-rose-400" />
                  <span className="font-bold text-rose-900 dark:text-rose-200 text-xs">Pregnancy & Breastfeeding</span>
                </div>
                <span className="text-[10px] text-rose-600 dark:text-rose-400 font-medium bg-rose-100 dark:bg-rose-950/60 px-2.5 py-0.5 rounded-full border border-rose-200 dark:border-rose-500/30">
                  Safety Check Active
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 hover:border-rose-400 cursor-pointer transition-colors shadow-2xs">
                  <input
                    type="checkbox"
                    checked={isPregnant}
                    onChange={(e) => setIsPregnant(e.target.checked)}
                    className="w-4 h-4 rounded text-rose-500 focus:ring-rose-400 border-slate-300 dark:border-slate-600 cursor-pointer accent-rose-500"
                  />
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-white block">Pregnant</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Check pregnancy safety</span>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 hover:border-rose-400 cursor-pointer transition-colors shadow-2xs">
                  <input
                    type="checkbox"
                    checked={isBreastfeeding}
                    onChange={(e) => setIsBreastfeeding(e.target.checked)}
                    className="w-4 h-4 rounded text-rose-500 focus:ring-rose-400 border-slate-300 dark:border-slate-600 cursor-pointer accent-rose-500"
                  />
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-white block">Breastfeeding</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Check nursing safety</span>
                  </div>
                </label>
              </div>
            </div>
          )}

          {/* Section 3: Allergies */}
          <div className="bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-xs">
              <AlertTriangle className="w-4 h-4 text-amber-500 dark:text-amber-400" />
              <span>02. Known Drug Allergies</span>
            </div>
            <input
              type="text"
              value={allergiesText}
              onChange={(e) => setAllergiesText(e.target.value)}
              placeholder="e.g. Penicillin, Sulfa, Aspirin (comma separated)"
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2.5 focus:border-indigo-500 focus:outline-none"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Common allergies: Penicillin (Amoxicillin / Augmentin), Sulfa, Aspirin / NSAIDs.
            </p>
          </div>

          {/* Section 4: Optional Lab Details (BP & Kidney eGFR) - Collapsible */}
          <div className="bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowLabDetails((prev) => !prev)}
              className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-slate-100/80 dark:hover:bg-slate-900/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Droplets className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
                <span className="font-bold text-slate-900 dark:text-white text-xs">
                  03. Optional Lab Details (BP &amp; Kidney eGFR)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                  {bpStatus === 'Recorded' || eGfrLabReported ? 'Added' : 'Optional'}
                </span>
                {showLabDetails ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
              </div>
            </button>

            {showLabDetails && (
              <div className="px-4 pb-4 pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    <span className="flex items-center gap-1.5"><Activity className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" /> Blood Pressure</span>
                    <span className="font-mono text-slate-500 dark:text-slate-400">{bpDisplay}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="number"
                      min={50}
                      max={260}
                      value={systolicBp}
                      onChange={(e) => setSystolicBp(e.target.value)}
                      placeholder="Systolic (e.g. 120)"
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 focus:border-indigo-500 focus:outline-none font-mono"
                    />
                    <input
                      type="number"
                      min={30}
                      max={160}
                      value={diastolicBp}
                      onChange={(e) => setDiastolicBp(e.target.value)}
                      placeholder="Diastolic (e.g. 80)"
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 focus:border-indigo-500 focus:outline-none font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold text-[11px]">
                    Kidney Lab eGFR (mL/min/1.73 m²) — from lab report
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="number"
                      step="1"
                      min={1}
                      max={200}
                      value={eGfrLabReported}
                      onChange={(e) => setEGfrLabReported(e.target.value)}
                      placeholder="e.g. 52"
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 focus:border-indigo-500 focus:outline-none font-mono"
                    />
                    <input
                      type="date"
                      value={eGfrLabDate}
                      onChange={(e) => setEGfrLabDate(e.target.value)}
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 focus:border-indigo-500 focus:outline-none text-xs"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Privacy Notice */}
          <div className="p-3.5 rounded-2xl bg-slate-100/70 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400 text-[11px]">
              <Lock className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <span>Active encounter stored in current browser session</span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Wipe all patient session data and reset regimen?')) {
                  onWipeData();
                  onClose();
                }
              }}
              className="text-[11px] text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 font-semibold cursor-pointer"
            >
              Wipe Session Data
            </button>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800 relative z-10">
          <div>
            {onNewPatient && (
              <button
                type="button"
                onClick={onNewPatient}
                className="px-3.5 py-2 rounded-xl bg-cyan-50 dark:bg-cyan-950/40 hover:bg-cyan-100 dark:hover:bg-cyan-900/40 border border-cyan-200 dark:border-cyan-800 text-xs font-semibold text-cyan-700 dark:text-cyan-300 cursor-pointer transition-colors"
              >
                {currentLanguage === 'hi' ? '+ नया मरीज शुरू करें' : currentLanguage === 'mr' ? '+ नवीन रुग्ण सुरू करा' : '+ Start New Patient'}
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 hover:from-indigo-500 hover:to-teal-500 text-white text-xs font-bold shadow-lg shadow-indigo-950/30 transition-all cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{currentLanguage === 'hi' ? 'सेव करें' : currentLanguage === 'mr' ? 'जतन करा' : 'Save Profile'}</span>
          </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
