import { Medicine, InteractionAlert } from '../types/medicine';

export function buildMedicineSummaryText(
  medicines: Medicine[],
  alerts: InteractionAlert[]
): string {
  const lines: string[] = [];
  lines.push('VEDIS - Medicine Safety Summary');
  lines.push('--------------------------------');

  if (medicines.length === 0) {
    lines.push('No medicines added yet.');
  } else {
    lines.push(`Active Medicines (${medicines.length}):`);
    medicines.forEach((m, idx) => {
      const salts = (m.composition || [])
        .map((c) => `${c.saltName}${c.strengthMg > 0 ? ` ${c.strengthMg}${c.unit || 'mg'}` : ''}`)
        .join(' + ');
      const timing =
        m.foodTiming === 'BEFORE_FOOD'
          ? 'Before Food'
          : m.foodTiming === 'AFTER_FOOD'
          ? 'After Food'
          : m.foodTiming === 'WITH_FOOD'
          ? 'With Food'
          : 'Anytime';
      lines.push(`${idx + 1}. ${m.brandName} (${salts || m.genericName}) - ${m.frequency}, ${timing}`);
    });
  }

  lines.push('');
  if (alerts.length === 0) {
    lines.push('Safety Check: No major interaction or duplicate salt notes found.');
  } else {
    lines.push(`Safety Notes (${alerts.length}):`);
    alerts.slice(0, 6).forEach((a, idx) => {
      lines.push(`${idx + 1}. ${a.titleEn}`);
      if (a.clinicalActionEn) {
        lines.push(`   Tip: ${a.clinicalActionEn}`);
      }
    });
  }

  lines.push('');
  lines.push('Note: Informational summary only. Please confirm with your doctor or pharmacist.');
  return lines.join('\n');
}

export async function copyMedicineSummary(
  medicines: Medicine[],
  alerts: InteractionAlert[]
): Promise<boolean> {
  const text = buildMedicineSummaryText(medicines, alerts);
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    return true;
  } catch {
    return false;
  }
}

export function openWhatsAppSummary(
  medicines: Medicine[],
  alerts: InteractionAlert[]
): void {
  const text = buildMedicineSummaryText(medicines, alerts);
  const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}
