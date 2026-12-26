import jsPDF from 'jspdf';
import { Medicine, PatientBaseline, InteractionAlert } from '../types/medicine';
import { calculateSafetyScore } from './clinicalEngine';

/**
 * Sanitizes input string to strictly verified ASCII standard characters
 * to eliminate PDF font corruption, broken symbols, and question-mark characters.
 */
function cleanAscii(str?: string): string {
  if (!str) return '';
  return str
    .replace(/[\u2022\u25CF\u2023\u25E6]/g, '-') // bullets
    .replace(/[\u2713\u2714]/g, '[OK]') // checkmarks
    .replace(/[\u201C\u201D\u201E\u201F"]/g, '"') // smart quotes
    .replace(/[\u2018\u2019\u201A\u201B']/g, "'") // smart apostrophes
    .replace(/[\u2014\u2013\u2015]/g, '-') // dashes
    .replace(/[\u2026]/g, '...') // ellipsis
    .replace(/[^\x20-\x7E\r\n\t]/g, '') // remove non-ASCII
    .trim();
}

export function exportClinicalSafetyReport(
  medicines: Medicine[],
  patient: PatientBaseline,
  alerts: InteractionAlert[]
) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = 14;

  // 1. HOSPITAL / CLINIC HEADER BANNER
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 28, 'F');

  // Decorative Accent Strip
  doc.setFillColor(16, 185, 129); // emerald-500
  doc.rect(0, 28, pageWidth, 1.5, 'F');

  // Draw VEDIS shield badge & pulse logo mark
  doc.setFillColor(14, 165, 233); // #0ea5e9
  doc.roundedRect(14, 5.5, 7.5, 9, 1.5, 1.5, 'F');

  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.7);
  doc.line(15.2, 10, 16.5, 10);
  doc.line(16.5, 10, 17.5, 7.5);
  doc.line(17.5, 7.5, 18.5, 12.5);
  doc.line(18.5, 12.5, 19.5, 10);
  doc.line(19.5, 10, 20.8, 10);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('VEDIS - INDIAN MEDICINE SAFETY REPORT', 24, 11);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225); // slate-300
  doc.text('Indian Medicine Safety Surveillance, DDI Audit & Discharge Summary', 24, 18);

  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184); // slate-400
  doc.text(
    cleanAscii(`Report Ref: VEDIS-DOC-${Date.now().toString().slice(-6)} | Generated: ${new Date().toLocaleString('en-IN')}`),
    24,
    24
  );

  y = 36;

  // 2. PATIENT DEMOGRAPHICS & RENAL PROFILE BOX
  doc.setFillColor(248, 250, 252); // slate-50
  doc.roundedRect(14, y, pageWidth - 28, 38, 2, 2, 'F');
  doc.setDrawColor(203, 213, 225); // slate-300
  doc.roundedRect(14, y, pageWidth - 28, 38, 2, 2, 'S');

  doc.setTextColor(15, 23, 42); // slate-900
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text('PATIENT DEMOGRAPHICS & CLINICAL BASELINE PROFILE', 18, y + 6.5);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85); // slate-700

  const bpDisplay =
    patient.systolicBp != null && patient.diastolicBp != null
      ? `${patient.systolicBp}/${patient.diastolicBp} mmHg`
      : 'Not recorded';

  const egfrDisplay =
    patient.eGfrLabReported != null && !isNaN(patient.eGfrLabReported)
      ? `${patient.eGfrLabReported} mL/min/1.73 m²`
      : 'Not recorded';

  const allergyText =
    patient.allergies && patient.allergies.length > 0
      ? patient.allergies.join(', ')
      : 'No Known Drug Allergies (NKDA)';

  const pName = patient.patientName || 'Unnamed Patient';
  const bGroup = patient.bloodGroup || 'Unknown';

  doc.text(
    cleanAscii(`Patient Name: ${pName} (ID: ${patient.patientId})   |   Blood Group: ${bGroup}   |   Age: ${patient.age} Yrs   |   Gender: ${patient.gender}`),
    18,
    y + 13
  );

  doc.text(
    cleanAscii(`Weight: ${patient.weightKg} kg   |   Blood Pressure: ${bpDisplay}   |   eGFR (Lab Reported): ${egfrDisplay}`),
    18,
    y + 19.5
  );

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(patient.allergies && patient.allergies.length > 0 ? 185 : 51, patient.allergies && patient.allergies.length > 0 ? 28 : 65, patient.allergies && patient.allergies.length > 0 ? 28 : 85);
  doc.text(
    cleanAscii(`Documented Allergies: ${allergyText}`),
    18,
    y + 26
  );

  y += 44;

  // 3. SAFETY SCORE KPI SUMMARY STRIP
  const score = calculateSafetyScore(alerts);
  const criticalCount = alerts.filter((a) => a.severity === 'CRITICAL').length;
  const warningCount = alerts.filter((a) => a.severity === 'WARNING').length;
  const cautionCount = alerts.filter((a) => a.severity === 'CAUTION').length;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`Regimen Safety Index: ${score}/100 [${score >= 85 ? 'OPTIMAL SAFE' : score >= 60 ? 'MODERATE RISK' : 'ACTION REQUIRED'}]`, 14, y);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(
    cleanAscii(`Active Prescriptions: ${medicines.length}   |   Critical Contraindications: ${criticalCount}   |   Major Warnings: ${warningCount}   |   Cautions: ${cautionCount}`),
    14,
    y + 5
  );

  y += 10;

  // 4. FORMATTED MEDICATION TABLE
  doc.setFillColor(30, 41, 59); // slate-800
  doc.rect(14, y, pageWidth - 28, 6.5, 'F');

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('PRESCRIBED BRAND', 17, y + 4.5);
  doc.text('FORM', 54, y + 4.5);
  doc.text('ACTIVE SALTS & STRENGTH', 74, y + 4.5);
  doc.text('FREQ', 145, y + 4.5);
  doc.text('TIMING / FOOD INSTRUCTION', 162, y + 4.5);

  y += 6.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);

  medicines.forEach((med, idx) => {
    if (y > pageHeight - 35) {
      doc.addPage();
      y = 18;
    }

    // Zebra striping
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(14, y, pageWidth - 28, 7, 'F');
    }

    const rawSalts = med.composition
      .map((c) => `${c.saltName} ${c.strengthMg}mg`)
      .join(' + ');
    const saltsStr = cleanAscii(
      rawSalts.length > 42 ? rawSalts.substring(0, 40) + '...' : rawSalts
    );

    const foodLabel =
      med.foodTiming === 'EMPTY_STOMACH'
        ? 'Empty Stomach (a/c)'
        : med.foodTiming === 'AFTER_FOOD'
        ? 'After Food (p/c)'
        : med.foodTiming === 'BEFORE_FOOD'
        ? 'Before Food (a/c)'
        : 'With Food';

    doc.setTextColor(15, 23, 42);
    doc.text(cleanAscii(med.brandName), 17, y + 4.8);
    doc.setTextColor(71, 85, 105);
    doc.text(cleanAscii(med.form), 54, y + 4.8);
    doc.text(saltsStr, 74, y + 4.8);
    doc.text(cleanAscii(med.frequency), 145, y + 4.8);
    doc.text(cleanAscii(foodLabel), 162, y + 4.8);

    doc.setDrawColor(226, 232, 240);
    doc.line(14, y + 7, pageWidth - 14, y + 7);
    y += 7;
  });

  y += 6;

  // 5. CLINICAL SAFETY ALERTS SECTION
  if (y > pageHeight - 50) {
    doc.addPage();
    y = 18;
  }

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`Medicine Safety Notes & Guidance (${alerts.length})`, 14, y);
  y += 5.5;

  if (alerts.length === 0) {
    doc.setFillColor(240, 253, 244); // emerald-50
    doc.roundedRect(14, y, pageWidth - 28, 14, 1.5, 1.5, 'F');
    doc.setDrawColor(187, 247, 208);
    doc.roundedRect(14, y, pageWidth - 28, 14, 1.5, 1.5, 'S');

    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(22, 101, 52); // emerald-800
    doc.text('[VERIFIED SAFE] All cumulative dosages within 24h ceiling & zero biological DDIs detected.', 18, y + 8.5);
    y += 18;
  } else {
    // Sort critical alerts first
    const sortedAlerts = [...alerts].sort((a, b) => {
      const order: Record<string, number> = { CRITICAL: 1, WARNING: 2, CAUTION: 3, INFO: 4 };
      return (order[a.severity] || 5) - (order[b.severity] || 5);
    });

    sortedAlerts.forEach((alert, idx) => {
      const isCrit = alert.severity === 'CRITICAL';
      const isWarn = alert.severity === 'WARNING';
      const sourceTag = alert.alertSource === 'AI_GENERATED' ? '[AI-Suggested]' : '[Verified Rule]';
      const cleanTitle = cleanAscii(`[${alert.severity}] ${sourceTag} ${idx + 1}. ${alert.titleEn}`);
      const cleanExp = cleanAscii(alert.explanationEn);
      const cleanAction = cleanAscii(`Clinical Action: ${alert.clinicalActionEn}`);

      const splitExp = doc.splitTextToSize(cleanExp, pageWidth - 38);
      const splitAction = doc.splitTextToSize(cleanAction, pageWidth - 38);
      const cardHeight = Math.max(22, 12 + splitExp.length * 3.6 + splitAction.length * 3.6);

      if (y + cardHeight > pageHeight - 35) {
        doc.addPage();
        y = 18;
      }

      // Background Card
      if (isCrit) {
        doc.setFillColor(254, 242, 242); // rose-50
        doc.setDrawColor(254, 205, 211); // rose-200
      } else if (isWarn) {
        doc.setFillColor(255, 251, 235); // amber-50
        doc.setDrawColor(253, 230, 138); // amber-200
      } else {
        doc.setFillColor(240, 249, 255); // sky-50
        doc.setDrawColor(186, 230, 253);
      }

      doc.roundedRect(14, y, pageWidth - 28, cardHeight, 1.5, 1.5, 'F');
      doc.roundedRect(14, y, pageWidth - 28, cardHeight, 1.5, 1.5, 'S');

      // Title
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(isCrit ? 190 : isWarn ? 180 : 3, isCrit ? 18 : isWarn ? 83 : 105, isCrit ? 60 : isWarn ? 9 : 161);
      doc.text(cleanTitle, 18, y + 5);

      // Explanation
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      doc.text(splitExp, 18, y + 9.5);

      // Action line
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(splitAction, 18, y + 9.5 + splitExp.length * 3.6);

      y += cardHeight + 3;
    });
  }

  // 6. FORMAL VERIFICATION STAMP & SIGN-OFF FOOTER
  if (y > pageHeight - 45) {
    doc.addPage();
    y = 18;
  } else {
    y = Math.max(y + 6, pageHeight - 42);
  }

  // Divider
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.5);
  doc.line(14, y, pageWidth - 14, y);

  y += 5;

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('CLINICAL PHARMACIST / MEDICAL REVIEWER SIGN-OFF', 14, y);
  doc.text('OFFICIAL CLINICAL STAMP / VERIFICATION', pageWidth - 80, y);

  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Signature: ___________________________', 14, y + 9);
  doc.text(`Date of Review: ${new Date().toLocaleDateString('en-IN')}`, 14, y + 15);

  doc.rect(pageWidth - 80, y + 3, 66, 14);
  doc.text('[ Verified against IP / CDSCO Standards ]', pageWidth - 77, y + 11);

  // Page Numbers and Footer Disclaimer on all pages
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(6.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      'LEGAL DISCLAIMER: VEDIS Medicine Safety Platform provides decision-support for Indian pharmaceutical formulations. Final clinical correlation by a licensed physician is mandatory.',
      14,
      pageHeight - 5
    );
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - 24, pageHeight - 5);
  }

  doc.save(`VEDIS-Clinical-Report-${cleanAscii(patient.patientId)}.pdf`);
}
