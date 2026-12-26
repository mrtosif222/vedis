import { ScheduleSlot, SupportedLanguage } from '../types/medicine';

/**
 * Native Browser Speech Synthesis Service for VEDIS
 * Zero external dependencies. Uses window.speechSynthesis.
 */

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

export function stopSpeaking(): void {
  if (isSpeechSynthesisSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch (err) {
      console.warn('speechSynthesis cancel error:', err);
    }
  }
}

/**
 * Composes a clinical, empathetic natural language script from the 4-slot daily routine
 */
export function buildRoutineSpokenText(
  schedule: ScheduleSlot[],
  language: SupportedLanguage
): string {
  const hasThyroidAndCalcium = schedule.some(
    (slot) => slot.spacingNotes && slot.spacingNotes.length > 0
  );

  const totalMedicines = schedule.reduce((sum, s) => sum + s.items.length, 0);

  if (totalMedicines === 0) {
    if (language === 'hi') {
      return 'आपकी दैनिक समय-सारणी में वर्तमान में कोई दवा निर्धारित नहीं है।';
    }
    if (language === 'mr') {
      return 'तुमच्या दैनंदिन वेळापत्रकात सध्या कोणतेही औषध निर्धारित केलेले नाही.';
    }
    return 'No active medications are currently scheduled in your daily routine.';
  }

  const morningSlot = schedule.find((s) => s.slotId === 'MORNING');
  const afternoonSlot = schedule.find((s) => s.slotId === 'AFTERNOON');
  const eveningSlot = schedule.find((s) => s.slotId === 'EVENING');
  const nightSlot = schedule.find((s) => s.slotId === 'NIGHT');

  if (language === 'hi') {
    const parts: string[] = ['नमस्ते! यहाँ आपकी दैनिक दवाइयों का सुरक्षित समय-सारणी है।'];

    if (morningSlot && morningSlot.items.length > 0) {
      const names = morningSlot.items.map((i) => i.brandName).join(', ');
      const hasEmpty = morningSlot.items.some((i) => i.foodTiming === 'EMPTY_STOMACH');
      let text = `सुबह साढ़े सात से साढ़े आठ बजे के बीच: आपको ${names} लेना है।`;
      if (hasEmpty) {
        text += ' इसे सुबह उठते ही खाली पेट, एक पूरे गिलास सादे पानी के साथ लें।';
      } else {
        text += ' इसे नाश्ते के बाद लें।';
      }
      parts.push(text);
    }

    if (afternoonSlot && afternoonSlot.items.length > 0) {
      const names = afternoonSlot.items.map((i) => i.brandName).join(', ');
      parts.push(`दोपहर डेढ़ से ढाई बजे: आपको ${names} लेना है। इसे दोपहर के खाने के बाद लें।`);
    }

    if (eveningSlot && eveningSlot.items.length > 0) {
      const names = eveningSlot.items.map((i) => i.brandName).join(', ');
      parts.push(`शाम छह से साढ़े छह बजे: आपको ${names} लेना है।`);
    }

    if (nightSlot && nightSlot.items.length > 0) {
      const names = nightSlot.items.map((i) => i.brandName).join(', ');
      parts.push(`रात को सोते समय साढ़े नौ से दस बजे: आपको ${names} लेना है। इसे रात के भोजन के बाद लें।`);
    }

    if (hasThyroidAndCalcium) {
      parts.push('ज़रूरी सुरक्षा सूचना: कृपया थायरॉइड और कैल्शियम की दवा के बीच कम से कम 4 घंटे का अंतर रखें।');
    }

    parts.push('कृपया अपनी दवाइयाँ समय पर लें और स्वस्थ रहें। धन्यवाद।');
    return parts.join(' ');
  }

  if (language === 'mr') {
    const parts: string[] = ['नमस्कार! हे तुमचे दैनंदिन औषधांचे सुरक्षित वेळापत्रक आहे.'];

    if (morningSlot && morningSlot.items.length > 0) {
      const names = morningSlot.items.map((i) => i.brandName).join(', ');
      const hasEmpty = morningSlot.items.some((i) => i.foodTiming === 'EMPTY_STOMACH');
      let text = `सकाळी साडेसात ते साडेआठ दरम्यान: तुम्हाला ${names} घ्यायचे आहे.`;
      if (hasEmpty) {
        text += ' हे सकाळी उठल्यावर उपाशीपोटी, एका ग्लास साध्या पाण्यासोबत घ्या.';
      } else {
        text += ' हे नाश्त्यानंतर घ्या.';
      }
      parts.push(text);
    }

    if (afternoonSlot && afternoonSlot.items.length > 0) {
      const names = afternoonSlot.items.map((i) => i.brandName).join(', ');
      parts.push(`दुपारी दीड ते अडीच दरम्यान: तुम्हाला ${names} घ्यायचे आहे. हे दुपारच्या जेवणानंतर घ्या.`);
    }

    if (eveningSlot && eveningSlot.items.length > 0) {
      const names = eveningSlot.items.map((i) => i.brandName).join(', ');
      parts.push(`संध्याकाळी सहा वाजता: तुम्हाला ${names} घ्यायचे आहे.`);
    }

    if (nightSlot && nightSlot.items.length > 0) {
      const names = nightSlot.items.map((i) => i.brandName).join(', ');
      parts.push(`रात्री साडेनऊ ते दहा दरम्यान: तुम्हाला ${names} घ्यायचे आहे. हे रात्रीच्या जेवणानंतर झोपण्यापूर्वी घ्या.`);
    }

    if (hasThyroidAndCalcium) {
      parts.push('महत्त्वाची सुरक्षा सूचना: कृपया थायरॉईड आणि कॅल्शियमच्या औषधांमध्ये ४ तासांचे अंतर ठेवा.');
    }

    parts.push('आपली काळजी घ्या आणि औषधे वेळेवर घ्या. धन्यवाद.');
    return parts.join(' ');
  }

  // Default: English
  const parts: string[] = ['Hello. Here is your personalized daily medication routine.'];

  if (morningSlot && morningSlot.items.length > 0) {
    const names = morningSlot.items.map((i) => i.brandName).join(', ');
    const hasEmpty = morningSlot.items.some((i) => i.foodTiming === 'EMPTY_STOMACH');
    let text = `In the morning, between 7:30 and 8:30 AM: Please take ${names}.`;
    if (hasEmpty) {
      text += ' Take immediately upon waking on an empty stomach with a full glass of plain water.';
    } else {
      text += ' Take after breakfast.';
    }
    parts.push(text);
  }

  if (afternoonSlot && afternoonSlot.items.length > 0) {
    const names = afternoonSlot.items.map((i) => i.brandName).join(', ');
    parts.push(`In the afternoon, between 1:30 and 2:30 PM: Please take ${names}. Take after lunch.`);
  }

  if (eveningSlot && eveningSlot.items.length > 0) {
    const names = eveningSlot.items.map((i) => i.brandName).join(', ');
    parts.push(`In the evening, around 6:00 to 6:30 PM: Please take ${names}.`);
  }

  if (nightSlot && nightSlot.items.length > 0) {
    const names = nightSlot.items.map((i) => i.brandName).join(', ');
    parts.push(`At bedtime, between 9:30 and 10:00 PM: Please take ${names} after dinner before sleeping.`);
  }

  if (hasThyroidAndCalcium) {
    parts.push(
      'Important safety reminder: Please maintain at least a 4-hour separation buffer between your Thyroid medicine and Calcium supplement to ensure proper absorption.'
    );
  }

  parts.push('Take your medicines on time and stay healthy.');
  return parts.join(' ');
}

/**
 * Finds the best matching voice installed on the client machine
 */
function findBestVoice(
  voices: SpeechSynthesisVoice[],
  language: SupportedLanguage
): SpeechSynthesisVoice | null {
  if (!voices || voices.length === 0) return null;

  if (language === 'hi') {
    const hiVoice = voices.find(
      (v) =>
        v.lang === 'hi-IN' ||
        v.lang.startsWith('hi') ||
        v.name.toLowerCase().includes('hindi')
    );
    if (hiVoice) return hiVoice;
  }

  if (language === 'mr') {
    // Check for Marathi voice first
    const mrVoice = voices.find(
      (v) =>
        v.lang === 'mr-IN' ||
        v.lang.startsWith('mr') ||
        v.name.toLowerCase().includes('marathi')
    );
    if (mrVoice) return mrVoice;

    // Fall back to Hindi voice (Devanagari phonetics engine)
    const hiFallback = voices.find(
      (v) =>
        v.lang === 'hi-IN' ||
        v.lang.startsWith('hi') ||
        v.name.toLowerCase().includes('hindi')
    );
    if (hiFallback) return hiFallback;
  }

  if (language === 'en') {
    const enInVoice = voices.find((v) => v.lang === 'en-IN');
    if (enInVoice) return enInVoice;

    const enVoice = voices.find((v) => v.lang.startsWith('en'));
    if (enVoice) return enVoice;
  }

  return voices[0] || null;
}

/**
 * Initiates text-to-speech recitation of the daily routine
 */
export function speakDailyRoutine(
  schedule: ScheduleSlot[],
  language: SupportedLanguage,
  onStart?: () => void,
  onEnd?: () => void
): void {
  if (!isSpeechSynthesisSupported()) {
    console.warn('Speech synthesis is not supported on this browser.');
    if (onEnd) onEnd();
    return;
  }

  // Cancel any existing active speech
  stopSpeaking();

  const textToSpeak = buildRoutineSpokenText(schedule, language);
  const utterance = new SpeechSynthesisUtterance(textToSpeak);

  // Configure speech characteristics
  utterance.pitch = 1.0;
  utterance.rate = 0.92; // Slightly measured pace for clear patient comprehension

  if (language === 'hi') {
    utterance.lang = 'hi-IN';
  } else if (language === 'mr') {
    utterance.lang = 'mr-IN';
  } else {
    utterance.lang = 'en-IN';
  }

  const voices = window.speechSynthesis.getVoices();
  const matchedVoice = findBestVoice(voices, language);
  if (matchedVoice) {
    utterance.voice = matchedVoice;
  }

  utterance.onstart = () => {
    if (onStart) onStart();
  };

  utterance.onend = () => {
    if (onEnd) onEnd();
  };

  utterance.onerror = (e) => {
    console.warn('SpeechSynthesis error:', e);
    if (onEnd) onEnd();
  };

  window.speechSynthesis.speak(utterance);
}
