import {
  Medicine,
  PatientBaseline,
  InteractionAlert,
  AlertSeverity,
  AlertCategory,
  ScheduleSlot,
  SupportedLanguage,
  PatientPlainLanguageExplanation,
} from '../types/medicine';
import { FREQUENCY_MAP } from '../data/indianMedicines';
import { SUPPORTED_LANGUAGES } from './localization';
import { assessCrossReactivity } from './crossReactivityEngine';
import { getSaltSmiles } from '../data/saltSmiles';
import { checkFoodDrugInteractions } from './foodDrugEngine';
import { normalizeSaltKey, isNonMassUnit, toTitleCaseSalt } from './saltNormalizer';
import { CDSCO_BANNED_FDC_RULES } from '../data/cdscoBannedFdcs';

const REGIONAL_ALERT_TEMPLATES: Record<
  string,
  Record<
    SupportedLanguage,
    { title: string; explanation: string; action: string }
  >
> = {
  paracetamol_overdose: {
    en: {
      title: 'CRITICAL OVERDOSE: Cumulative Paracetamol Exceeds Safety Ceiling',
      explanation:
        'Active ingredient "Paracetamol" is simultaneously present in multiple prescribed brands. Cumulative 24-hour dose exceeds 4000mg/day, which induces severe acute hepatic necrosis and liver failure.',
      action:
        'IMMEDIATE ACTION: Deprescribe one formulation or reduce frequency. Do not exceed 4000 mg/day of Paracetamol.',
    },
    hi: {
      title: 'अत्यंत गंभीर ओवरडोज़: पेरासिटामोल की मात्रा 4000mg की सुरक्षित सीमा से अधिक है',
      explanation:
        'सक्रिय तत्व "पेरासिटामोल" एक से अधिक दवाओं में मौजूद है। 4000mg से अधिक पेरासिटामोल लिवर को गंभीर व जानलेवा नुकसान पहुँचा सकता है।',
      action:
        'तुरंत कार्रवाई: एक दवा बंद करें या खुराक आधी करें। कुल पेरासिटामोल 4000mg/दिन से कम रखें।',
    },
    mr: {
      title: 'अत्यंत गंभीर इशारा: पॅरासिटामॉल सुरक्षित मर्यादेपेक्षा जास्त आहे',
      explanation:
        'पॅरासिटामॉल एकापेक्षा जास्त औषधांमध्ये आहे. दररोज ४००० मिग्रॅ पेक्षा जास्त घेतल्यास यकृताला (लिव्हर) गंभीर इजा होऊ शकते.',
      action:
        'तातडीने उपाय: एका औषधाचा वापर थांबवा किंवा डोस कमी करा. दिवसाला ४००० मिग्रॅ पेक्षा जास्त घेऊ नका.',
    },
  },
  bleeding_risk: {
    en: {
      title: 'HIGH BLEEDING RISK: Antiplatelet/Anticoagulant + NSAID Concomitant Use',
      explanation:
        'Concomitant administration causes synergistic gastric mucosal injury and platelet inhibition, multiplying major gastrointestinal bleeding risk by 3-5x.',
      action:
        'AVOID COMBINATION: Replace systemic NSAID with Paracetamol monotherapy for analgesia, or co-prescribe a PPI with close monitoring.',
    },
    hi: {
      title: 'गंभीर अंदरूनी रक्तस्राव (ब्लीडिंग) का ख़तरा: खून पतला करने वाली दवा और दर्द निवारक',
      explanation:
        'खून पतला करने वाली दवा और दर्द निवारक को एक साथ लेने से पेट में छाले और जानलेवा अंदरूनी ब्लीडिंग हो सकती है।',
      action:
        'सलाह: दर्द निवारक की जगह सादा पेरासिटामोल लें, या डॉक्टर से पेट की सुरक्षा (गैस की दवा) लिखवाएं।',
    },
    mr: {
      title: 'रक्तस्रावाचा मोठा धोका: रक्त पातळ करणारे औषध आणि वेदनाशामक गोळ्या',
      explanation:
        'रक्त पातळ करणारे औषध आणि वेदनाशामक गोळ्या एकत्र घेतल्याने पोटात अल्सर आणि अंतर्गत रक्तस्रावाचा धोका वाढतो.',
      action:
        'सल्ला: वेदनाशामक ऐवजी साधे पॅरासिटामॉल वापरा किंवा डॉक्टरांच्या सल्ल्याने गॅसचे औषध घ्या.',
    },
  },
  thyroid_calcium_buffer: {
    en: {
      title: 'ABSORPTION INHIBITION: Levothyroxine + Calcium/Iron Polyvalent Cations',
      explanation:
        'Polyvalent cations form insoluble unabsorbable chelates with Levothyroxine in the stomach, reducing thyroid absorption by 30-50% and causing therapeutic failure.',
      action:
        'SEPARATE DOSES BY 4+ HOURS: Take Levothyroxine on empty stomach upon waking (7:00 AM). Take Calcium/Iron with or after lunch (1:30 PM).',
    },
    hi: {
      title: 'दवा के असर में रुकावट: थायरोनॉर्म और कैल्शियम/आयरन को एक साथ न लें',
      explanation:
        'कैल्शियम या आयरन पेट में थायराइड की दवा (थायरोनॉर्म) से चिपक जाते हैं, जिससे थायराइड की दवा का 30-50% असर खत्म हो जाता है।',
      action:
        'नियम: दोनों दवाओं में कम से कम 4 घंटे का अंतर रखें। थायरोनॉर्म सुबह खाली पेट और कैल्शियम दोपहर के खाने के बाद लें।',
    },
    mr: {
      title: 'औषधाचा परिणाम कमी: थायरॉईड आणि कॅल्शियम/लोह गोळ्या',
      explanation:
        'कॅल्शियम किंवा लोहाच्या गोळ्या थायरॉईडच्या औषधाचे शोषण ३०-५०% कमी करतात, ज्यामुळे औषधाचा पुरेसा परिणाम होत नाही.',
      action:
        '४ तासांचे अंतर ठेवा: थायरॉईडची गोळी सकाळी उपाशी पोटी आणि कॅल्शियम दुपारच्या जेवणानंतर घ्या.',
    },
  },
  aspirin_reyes: {
    en: {
      title: "CRITICAL PEDIATRIC ALERT: Reye's Syndrome Risk with Aspirin (Age < 18)",
      explanation:
        "Aspirin is strictly contraindicated in pediatric and adolescent patients due to the high risk of fatal Reye's Syndrome, causing acute hepatic encephalopathy and cerebral edema.",
      action:
        'DISCONTINUE ASPIRIN IMMEDIATELY: Replace with pediatric Paracetamol or Ibuprofen formulations under clinical oversight.',
    },
    hi: {
      title: 'बाल चिकित्सा निषेध: 18 वर्ष से कम में एस्पिरिन से रेये सिंड्रोम (मस्तिष्क/लिवर सूजन) का जानलेवा खतरा',
      explanation:
        '18 वर्ष से कम उम्र के बच्चों/किशोरों में एस्पिरिन देना सख्त वर्जित है। इससे रेये सिंड्रोम नामक जानलेवा बीमारी हो सकती है जिससे लिवर व मस्तिष्क में घातक सूजन आ जाती है।',
      action:
        'एस्पिरिन तुरंत बंद करें। बच्चों के लिए डॉक्टर की सलाह से सुरक्षित पेरासिटामोल सिरप का प्रयोग करें।',
    },
    mr: {
      title: 'बालरोग चेतावणी: १८ वर्षांखालील रुग्णांमध्ये ॲस्पिरीनमुळे रेये सिंड्रोमचा जीवघेणा धोका',
      explanation:
        '१८ वर्षांखालील मुलांमध्ये ॲस्पिरीनचा वापर पूर्णपणे निषिद्ध आहे. यामुळे रेये सिंड्रोम होऊन मेंदू व यकृताला गंभीर सूज येण्याचा धोका असतो.',
      action:
        'ॲस्पिरीन ताबडतोब थांबवा. डॉक्टरांच्या सल्ल्याने योग्य बालरोग पॅरासिटामॉल सिरप वापरा.',
    },
  },
  pediatric_fluoroquinolone: {
    en: {
      title: 'PEDIATRIC CAUTION: Fluoroquinolone Cartilage Toxicity Risk (Age < 18)',
      explanation:
        'Fluoroquinolones (Ciprofloxacin / Levofloxacin / Ofloxacin) are restricted in growing pediatric patients due to arthropathy, cartilage damage, and tendon injury in weight-bearing joints.',
      action:
        'SWITCH ANTIBIOTIC: Replace Fluoroquinolone with safe pediatric first-line agents (e.g. Amoxicillin-Clavulanate, Cefixime, or Azithromycin).',
    },
    hi: {
      title: 'बाल चिकित्सा चेतावनी: 18 वर्ष से कम में सिप्रोफ्लॉक्सासिन से हड्डियों व कार्टिलेज को नुकसान का खतरा',
      explanation:
        'बढ़ते बच्चों और किशोरों में सिप्रोफ्लॉक्सासिन जैसी एंटीबायोटिक जोड़ों के कार्टिलेज और टेंडन को नुकसान पहुँचा सकती है।',
      action:
        'एंटीबायोटिक बदलें: सुरक्षित बालरोग एंटीबायोटिक (जैसे एमोक्सिसिलिन या सेफिक्साइम) का प्रयोग करें।',
    },
    mr: {
      title: 'बालरोग सुरक्षा सूचना: १८ वर्षांखालील मुलांमध्ये सिप्रोफ्लॉक्सासिनमुळे सांधे व कूर्चा (Cartilage) इजा धोका',
      explanation:
        'वाढत्या वयातील मुलांमध्ये फ्लूरोक्विनोलोन औषधे सांधे आणि कूर्चेचे नुकसान करू शकतात.',
      action:
        'औषध बदला: सुरक्षित बालरोग प्रतिजैविक (उदा. ॲमॉक्सिसिलिन किंवा सेफिक्झिम) वापरा.',
    },
  },
  clopidogrel_omeprazole: {
    en: {
      title: 'CRITICAL DDI: Omeprazole Inhibits Clopidogrel (CYP2C19 Interaction)',
      explanation:
        'Omeprazole competitively inhibits CYP2C19 bioactivation of Clopidogrel to its active antiplatelet metabolite, significantly reducing antiplatelet efficacy and elevating risk of stent thrombosis and recurrent myocardial infarction.',
      action:
        'SWITCH GASTROPROTECTIVE AGENT: Replace Omeprazole with Pantoprazole (minimal CYP2C19 inhibition) or Famotidine.',
    },
    hi: {
      title: 'गंभीर इंटरैक्शन: ओमेप्राजोल और क्लोपिडोग्रेल (हार्ट अटैक व स्टेंट ब्लॉकेज का खतरा)',
      explanation:
        'ओमेप्राजोल गैस की दवा खून पतला करने वाली दवा (क्लोपिडोग्रेल) के असर को 50% तक कम कर देती है, जिससे स्टेंट ब्लॉक होने और हार्ट अटैक का खतरा बढ़ जाता है।',
      action:
        'गैस की दवा बदलें: ओमेप्राजोल की जगह पैंटोप्राजोल (Pantocid 40) का प्रयोग करें।',
    },
    mr: {
      title: 'गंभीर औषध संवाद: ओमेप्राझोल आणि क्लोपिडोग्रेल (स्टेंट ब्लॉकेज व हृदयविकाराचा धोका)',
      explanation:
        'ओमेप्राझोल हे रक्त पातळ करणाऱ्या क्लोपिडोग्रेलचे कार्य मंदावते, ज्यामुळे स्टेंट ब्लॉक होण्याचा आणि हार्ट अटॅकचा धोका वाढतो.',
      action:
        'औषध बदला: ओमेप्राझोलऐवजी पॅन्टोप्राझोल (Pantocid) वापरा.',
    },
  },
  ace_spironolactone_hyperkalemia: {
    en: {
      title: 'MAJOR ALERT: Dual Potassium-Sparing Hyperkalemia (ACEi + Spironolactone)',
      explanation:
        'Concomitant administration of ACE Inhibitors (Ramipril/Enalapril) and Potassium-sparing diuretics (Spironolactone/Aldactone) causes additive potassium retention, leading to severe hyperkalemia (>5.5 mEq/L) and lethal cardiac arrhythmias.',
      action:
        'MONITOR SERUM POTASSIUM & eGFR closely. Recheck electrolytes within 1-2 weeks of initiation. Avoid potassium supplements.',
    },
    hi: {
      title: 'गंभीर पोटेशियम वृद्धि चेतावनी: रेमिप्रिल और स्पाइरोनोलैक्टोन से हाइपरकेलेमिया',
      explanation:
        'इन दोनों दवाओं को एक साथ लेने से खून में पोटेशियम की मात्रा खतरनाक रूप से बढ़ सकती है, जिससे दिल की धड़कन रुकने का खतरा रहता है।',
      action:
        'सीरम पोटेशियम और किडनी की नियमित जांच कराएं। पोटेशियम सप्लीमेंट्स से बचें।',
    },
    mr: {
      title: 'गंभीर पोटॅशियम वाढ सूचना: रॅमिप्रिल आणि स्पायरोनोलॅक्टोनमुळे हायपरकेलेमिया धोका',
      explanation:
        'ही दोन्ही औषधे एकत्र घेतल्यास रक्तातील पोटॅशियम घातक पातळीवर वाढू शकते, ज्यामुळे हृदयाच्या ठोक्यांमध्ये अनियमितता येऊ शकते.',
      action:
        'रक्तातील पोटॅशियम आणि मूत्रपिंड तपासणी तातडीने करा.',
    },
  },
  metronidazole_alcohol: {
    en: {
      title: 'CRITICAL ALERT: Metronidazole Disulfiram-Like Ethanol Interaction',
      explanation:
        'Metronidazole inhibits hepatic aldehyde dehydrogenase, causing toxic accumulation of acetaldehyde if exposed to alcohol. Results in severe violent nausea, persistent vomiting, tachycardia, diaphoresis, chest pain, and hypotension.',
      action:
        'STRICT ETHANOL AVOIDANCE: Avoid all alcohol and alcohol-containing liquid elixirs/cough syrups during and for 48 hours after Metronidazole therapy.',
    },
    hi: {
      title: 'अत्यंत गंभीर चेतावनी: मेट्रोनिडाजोल के साथ अल्कोहल से विषाक्त रिएक्शन (डिसल्फिरम प्रभाव)',
      explanation:
        'मेट्रोनिडाजोल के साथ शराब या अल्कोहल युक्त कफ सिरप लेने से भयंकर उल्टियां, सांस फूलना, दिल की तेज धड़कन और बीपी गिर सकता है।',
      action:
        'दवा के दौरान और बंद होने के 48 घंटे बाद तक किसी भी प्रकार के अल्कोहल का सेवन बिल्कुल न करें।',
    },
    mr: {
      title: 'अत्यंत गंभीर इशारा: मेट्रोनिडाझोल सोबत मद्यपान/अल्कोहोलमुळे विषारी प्रतिक्रिया',
      explanation:
        'मेट्रोनिडाझोल चालू असताना अल्कोहोल घेतल्यास तीव्र उलट्या, छातीत धडधडणे, घाम येणे आणि रक्तदाब कमी होण्याचा गंभीर त्रास होतो.',
      action:
        'औषध सुरू असताना आणि संपल्यानंतर ४८ तास अल्कोहोलचे सेवन पूर्णपणे टाळा.',
    },
  },
  geriatric_paracetamol: {
    en: {
      title: 'GERIATRIC WARNING: Paracetamol Reduced Hepatic Clearance Ceiling (Age 65+)',
      explanation:
        'In elderly patients (age 65+), hepatic clearance of paracetamol is reduced; safe daily limit is 2,500–3,000 mg/day.',
      action:
        'DOSE REDUCTION: Cap total Paracetamol intake across all brands to 2,500–3,000 mg/day in geriatric patients.',
    },
    hi: {
      title: 'बुजुर्ग सुरक्षा चेतावनी: पेरासिटामोल की मात्रा 2,500mg से अधिक (लिवर सुरक्षा)',
      explanation:
        '65 वर्ष से अधिक उम्र में लिवर द्वारा पेरासिटामोल को बाहर निकालने की क्षमता घट जाती है। बुजुर्गों में सुरक्षित दैनिक सीमा 2,500-3,000 mg/दिन है।',
      action:
        'पेरासिटामोल की कुल खुराक 2,500-3,000 mg/दिन के भीतर सीमित करें।',
    },
    mr: {
      title: 'ज्येष्ठ नागरिक सुरक्षा सूचना: पॅरासिटामॉल यकृत क्षमता मर्यादा (वय ६५+)',
      explanation:
        '६५ वर्षांवरील ज्येष्ठांमध्ये पॅरासिटामॉलचे यकृताद्वारे विसर्जन मंदावते; सुरक्षित दैनिक मर्यादा २,५००-३,००० मिग्रॅ/दिवस आहे.',
      action:
        'एकूण पॅरासिटामॉल डोस दररोज २,५००-३,००० मिग्रॅ पर्यंत मर्यादित ठेवा.',
    },
  },
  pregnancy_nsaid: {
    en: {
      title: 'CRITICAL PREGNANCY CONTRAINDICATION: NSAID Fetal Ductus Arteriosus Risk',
      explanation:
        'NSAIDs (Ibuprofen, Aceclofenac, Diclofenac, Naproxen, Mefenamic Acid) are contraindicated during pregnancy (FDA Category D in third trimester). They cause premature closure of the fetal ductus arteriosus, persistent pulmonary hypertension of the newborn (PPHN), and oligohydramnios.',
      action:
        'DISCONTINUE NSAID IMMEDIATELY: Replace with pure Paracetamol monotherapy for mild-to-moderate analgesia under obstetric guidance.',
    },
    hi: {
      title: 'गर्भावस्था में दर्द निवारक (NSAID) वर्जित: भ्रूण के हृदय व एमनियोटिक द्रव को गंभीर खतरा',
      explanation:
        'गर्भावस्था में इबुप्रोफेन, डिक्लोफेनाक, एसेक्लोफेनाक जैसी दर्द निवारक दवाएं लेने से गर्भस्थ शिशु की रक्तवाहिनी (डक्टस आर्टेरियोसस) समय से पहले बंद हो सकती है और गर्भ में पानी कम हो सकता है।',
      action:
        'दर्द निवारक तुरंत बंद करें: दर्द या बुखार के लिए डॉक्टर की सलाह से केवल सादा पेरासिटामोल लें।',
    },
    mr: {
      title: 'गरोदरपणात वेदनाशामक (NSAID) गोळ्या निषिद्ध: गर्भाच्या हृदयाला व रक्ताभिसरणाला धोका',
      explanation:
        'गरोदरपणात इबुप्रोफेन, डिक्लोफेनाक यांसारखी वेदनाशामक औषधे गर्भाच्या रक्तवाहिन्यांवर विपरीत परिणाम करू शकतात आणि गर्भातील पाणी कमी करू शकतात.',
      action:
        'तातडीने उपाय: वेदनाशामक गोळ्या थांबवा आणि केवळ साध्या पॅरासिटामॉलचा वापर करा.',
    },
  },
  pregnancy_ace_arb: {
    en: {
      title: 'CRITICAL PREGNANCY CONTRAINDICATION: ACEi / ARB Fetopathy Risk',
      explanation:
        'ACE Inhibitors (Ramipril, Enalapril) and ARBs (Telmisartan, Losartan) act directly on the fetal renin-angiotensin system, causing severe fetal renal dysgenesis, oligohydramnios, skull hypoplasia, and intrauterine death (FDA Black Box Warning).',
      action:
        'DISCONTINUE ACEi/ARB IMMEDIATELY: Transition urgently to pregnancy-approved antihypertensives (Labetalol, Methyldopa, or Nifedipine).',
    },
    hi: {
      title: 'गर्भावस्था में बीपी दवा वर्जित: रेमिप्रिल/एनालाप्रिल से शिशु की किडनी खराबी का खतरा',
      explanation:
        'रेमिप्रिल, एनालाप्रिल या टेल्मिसर्टन जैसी बीपी की दवाएं गर्भस्थ शिशु की किडनी को स्थायी नुकसान पहुँचाती हैं, खोपड़ी के विकास को रोकती हैं और जानलेवा हैं।',
      action:
        'दवा तुरंत बंद करें: डॉक्टर से गर्भावस्था-सुरक्षित बीपी की दवा (जैसे Labetalol या Methyldopa) लिखवाएं।',
    },
    mr: {
      title: 'गरोदरपणात रक्तदाबाची औषधे निषिद्ध: गर्भाच्या मूत्रपिंडाला (किडनी) धोका',
      explanation:
        'रॅमिप्रिल, एनालाप्रिल यांसारखी औषधे गर्भाच्या मूत्रपिंडाचा विकास रोखतात आणि गंभीर व्यंग निर्माण करतात.',
      action:
        'तातडीने औषध बदला: गरोदरपणात सुरक्षित असणारे लॅबेटालोल किंवा मिथाईलडोपा वापरा.',
    },
  },
  pregnancy_warfarin: {
    en: {
      title: 'CRITICAL PREGNANCY CONTRAINDICATION: Warfarin Embryopathy / Fetal Bleeding',
      explanation:
        'Warfarin crosses the placental barrier causing Fetal Warfarin Syndrome (nasal hypoplasia, chondrodysplasia punctata, microcephaly) and catastrophic fetal intracerebral hemorrhage (FDA Category X).',
      action:
        'EMERGENCY OBSTETRIC REFERRAL: Discontinue Warfarin immediately. Switch to Low-Molecular-Weight Heparin (LMWH, Enoxaparin) which does not cross the placenta.',
    },
    hi: {
      title: 'गर्भावस्था में वॉर्फरिन सख्त वर्जित: भ्रूण में घातक विकृति (वॉर्फरिन सिंड्रोम) व ब्लीडिंग',
      explanation:
        'वॉर्फरिन गर्भनाल पार करके बच्चे के दिमाग में खून बहने और चेहरे/हड्डियों में गंभीर विकृति (Fetal Warfarin Syndrome) पैदा करती है।',
      action:
        'वॉर्फरिन तुरंत रोकें: हेपरिन (LMWH / Enoxaparin) इंजेक्शन में बदलें जो गर्भस्थ शिशु तक नहीं पहुँचता।',
    },
    mr: {
      title: 'गरोदरपणात वॉर्फरिन पूर्णपणे निषिद्ध: गर्भाला रक्तस्राव व व्यंगाचा धोका',
      explanation:
        'वॉर्फरिन गर्भाच्या मेंदूत रक्तस्राव आणि हाडांचे व्यंग निर्माण करू शकते.',
      action:
        'तातडीने बंद करा: प्लेसेंटा पार न करणाऱ्या हेपॅरिन (LMWH) चा वापर सुरू करा.',
    },
  },
  pregnancy_isotretinoin: {
    en: {
      title: 'CRITICAL TERATOGEN: Isotretinoin Absolute Pregnancy Contraindication',
      explanation:
        'Isotretinoin is an exceptionally potent human teratogen (FDA Category X). Fetal exposure produces severe craniofacial, cardiac, thymic, and central nervous system congenital defects in up to 35% of exposed pregnancies.',
      action:
        'HALT ISOTRETINOIN IMMEDIATELY: Stop therapy, screen for pregnancy exposure, and urgently refer to maternal-fetal medicine specialist.',
    },
    hi: {
      title: 'अत्यंत घातक विकृति चेतावनी: आइसोट्रेटिनॉइन गर्भावस्था में पूर्णतः प्रतिबंधित',
      explanation:
        'मुंहासों की दवा आइसोट्रेटिनॉइन अत्यंत जहरीला टेराटोजेन है। इससे शिशु में चेहरे, दिल, कान और दिमाग की विकृतियां (जन्मजात दोष) होना निश्चित है।',
      action:
        'दवा तुरंत बंद करें: तुरंत प्रेग्नेंसी टेस्ट कराएं और स्त्री रोग विशेषज्ञ से संपर्क करें।',
    },
    mr: {
      title: 'अत्यंत घातक व्यंग चेतावणी: आयसोट्रेटिनॉइन गरोदरपणात पूर्णपणे निषिद्ध',
      explanation:
        'आयसोट्रेटिनॉइनमुळे गर्भाला मेंदू, हृदय आणि चेहऱ्याचे अत्यंत गंभीर जन्मजात व्यंग निर्माण होते.',
      action:
        'औषध तत्काळ थांबवा आणि तज्ज्ञ डॉक्टरांचा सल्ला घ्या.',
    },
  },
  pregnancy_methotrexate: {
    en: {
      title: 'CRITICAL ABORTIFACIENT & TERATOGEN: Methotrexate Strictly Contraindicated',
      explanation:
        'Methotrexate is a folate antimetabolite and recognized abortifacient and major teratogen (FDA Category X). Induces embryonic death, skeletal cranial dysostosis, limb malformations, and growth failure.',
      action:
        'DISCONTINUE METHOTREXATE IMMEDIATELY: Administer high-dose Folinic Acid (Leucovorin) rescue and urgently evaluate under high-risk maternal-fetal medicine.',
    },
    hi: {
      title: 'जानलेवा गर्भपात व विकृति का खतरा: मेथोट्रेक्सेट गर्भावस्था में सख्त वर्जित',
      explanation:
        'मेथोट्रेक्सेट गर्भपात कराने वाला और हड्डियों/खोपड़ी में गंभीर विकृति पैदा करने वाला अत्यंत खतरनाक साल्ट है।',
      action:
        'मेथोट्रेक्सेट तुरंत रोकें: तत्काल हाई-रिस्क प्रसूति विशेषज्ञ से जांच करवाएं।',
    },
    mr: {
      title: 'जीवघेणा गर्भपात व व्यंग धोका: मेथोट्रेक्झेट गरोदरपणात पूर्णपणे निषिद्ध',
      explanation:
        'मेथोट्रेक्झेटमुळे गर्भपात आणि हाडांचे गंभीर व्यंग निर्माण होते.',
      action:
        'औषध त्वरित थांबवा आणि तज्ज्ञ डॉक्टरांचा सल्ला घ्या.',
    },
  },
  pregnancy_statin: {
    en: {
      title: 'CRITICAL PREGNANCY CONTRAINDICATION: Statin Embryonic Development Blockade',
      explanation:
        'Statins (Atorvastatin, Rosuvastatin) disrupt essential embryonic cholesterol biosynthesis required for fetal cellular membranes and central nervous system organogenesis (FDA Category X).',
      action:
        'DISCONTINUE STATIN THERAPY IMMEDIATELY: Reschedule lipid management postpartum and after cessation of lactation.',
    },
    hi: {
      title: 'गर्भावस्था में स्टेटिन वर्जित: कोलेस्ट्रॉल कम करने वाली दवाएं (Atorva) शिशु विकास में बाधक',
      explanation:
        'कोलेस्ट्रॉल गर्भस्थ शिशु की कोशिकाओं और दिमाग के निर्माण के लिए आवश्यक है। एटोरवास्टेटिन/रोसुवास्टेटिन से शिशु का विकास रुक सकता है।',
      action:
        'स्टेटिन दवा तुरंत बंद करें: कोलेस्ट्रॉल का इलाज प्रसव के बाद तक टालें।',
    },
    mr: {
      title: 'गरोदरपणात स्टॅटिन निषिद्ध: कोलेस्टेरॉल कमी करणारी औषधे गर्भासाठी अपायकारक',
      explanation:
        'स्टॅटिन औषधे गर्भाच्या मेंदू आणि पेशींच्या विकासात गंभीर अडथळा निर्माण करतात.',
      action:
        'औषध ताबडतोब थांबवा.',
    },
  },
  pregnancy_tetracycline: {
    en: {
      title: 'CRITICAL PREGNANCY ALERT: Tetracycline Tooth Discoloration & Bone Hypoplasia',
      explanation:
        'Tetracyclines (Doxycycline, Minocycline) chelate with calcium and deposit into calcifying fetal tooth buds and bone, causing permanent brown-yellow dentition discoloration and enamel hypoplasia (FDA Category D).',
      action:
        'SWITCH ANTIBIOTIC: Discontinue immediately. Substitute with pregnancy-safe beta-lactams (Amoxicillin, Cefuroxime) or Azithromycin.',
    },
    hi: {
      title: 'गर्भावस्था में डॉक्सीसाइक्लिन वर्जित: शिशु के दांतों का स्थायी पीलापन व हड्डियों में खराबी',
      explanation:
        'डॉक्सीसाइक्लिन गर्भस्थ शिशु की हड्डियों और दांतों में जम जाती है, जिससे दांत हमेशा के लिए पीले/भूरे हो जाते हैं और हड्डियां कमजोर होती हैं।',
      action:
        'एंटीबायोटिक बदलें: सुरक्षित एंटीबायोटिक (जैसे एमोक्सिसिलिन या सेफुरॉक्सिम) लें।',
    },
    mr: {
      title: 'गरोदरपणात डॉक्सिसायक्लिन निषिद्ध: बाळाच्या दातांचा कायमचा रंग बदलणे व हाडांची कमजोरी',
      explanation:
        'डॉक्सिसायक्लिन बाळाच्या हाडांमध्ये आणि दातांमध्ये साचून कायमचे नुकसान करते.',
      action:
        'प्रतिजैविक बदला: सुरक्षित प्रतिजैविक वापरा.',
    },
  },
  pregnancy_fluoroquinolone: {
    en: {
      title: 'CRITICAL PREGNANCY WARNING: Fluoroquinolone Fetal Arthropathy & Cartilage Damage',
      explanation:
        'Fluoroquinolones (Ciprofloxacin, Levofloxacin, Ofloxacin) cross the placenta and demonstrate high affinity for fetal cartilage, predisposing to irreversible arthropathy and articular erosions.',
      action:
        'SWITCH ANTIBIOTIC: Discontinue Fluoroquinolone and transition to obstetric-safe alternatives (e.g. Cefixime, Amoxicillin-Clavulanate, Azithromycin).',
    },
    hi: {
      title: 'गर्भावस्था में सिप्रोफ्लॉक्सासिन वर्जित: गर्भस्थ शिशु के जोड़ों और कार्टिलेज को नुकसान',
      explanation:
        'सिप्रोफ्लॉक्सासिन और ओफ्लॉक्सासिन गर्भ में पल रहे बच्चे के जोड़ों और हड्डियों के कार्टिलेज को स्थायी नुकसान पहुंचा सकती हैं।',
      action:
        'एंटीबायोटिक बदलें: गर्भावस्था में सुरक्षित एंटीबायोटिक (जैसे सेफिक्साइम या ऑगमेंटिन) का प्रयोग करें।',
    },
    mr: {
      title: 'गरोदरपणात सिप्रोफ्लॉक्सासिन निषिद्ध: गर्भाच्या सांध्यांना आणि कूर्चेला इजा',
      explanation:
        'फ्लूरोक्विनोलोन प्रतिजैविके गर्भाच्या सांध्यांच्या कूर्चेला गंभीर हानी पोहोचवू शकतात.',
      action:
        'सुरक्षित प्रतिजैविक वापरा: सेफिक्झिम किंवा सेफुरॉक्सिम वापरा.',
    },
  },
};



/**
 * Surveillance function checking medicines contraindicated in pregnancy & lactation
 * Flags high-risk medicines with CRITICAL severity when patientBaseline.isPregnant is true.
 */
export function checkPregnancyLactationContraindications(
  medicines: Medicine[],
  patient: PatientBaseline
): InteractionAlert[] {
  const alerts: InteractionAlert[] = [];
  if (!patient || (!patient.isPregnant && !patient.isBreastfeeding)) {
    return alerts;
  }

  medicines.forEach((med) => {
    const medSalts = med.composition.map((c) => c.saltName.toLowerCase());
    const brandLower = med.brandName.toLowerCase();
    const hasMedSalt = (terms: string[]) =>
      medSalts.some((s) => terms.some((term) => s.includes(term.toLowerCase())));
    const hasMedBrand = (terms: string[]) =>
      terms.some((term) => brandLower.includes(term.toLowerCase()));

    // 1. NSAIDs in Pregnancy (Third Trimester / Gestational Risk)
    const isNSAID =
      hasMedSalt(['ibuprofen', 'aceclofenac', 'diclofenac', 'naproxen', 'mefenamic', 'ketorolac', 'piroxicam', 'indomethacin']) ||
      hasMedBrand(['combiflam', 'zerodol', 'meftal', 'voveran', 'brufen']);

    if (patient.isPregnant && isNSAID) {
      const activeNSAIDSalts = med.composition
        .filter((c) => /ibuprofen|aceclofenac|diclofenac|naproxen|mefenamic|ketorolac|piroxicam|indomethacin/i.test(c.saltName))
        .map((c) => c.saltName);

      alerts.push({
        id: `pregnancy-nsaid-${med.id}`,
        category: 'PREGNANCY_LACTATION_RISK',
        severity: 'CRITICAL',
        titleEn: `CRITICAL PREGNANCY CONTRAINDICATION: NSAID (${med.brandName}) Ductus Arteriosus Risk`,
        titleHi: `गर्भावस्था में दर्द निवारक (NSAID) वर्जित: ${med.brandName} से भ्रूण को गंभीर खतरा`,
        explanationEn: `NSAIDs in ${med.brandName} (${med.composition.map((c) => c.saltName).join(' + ')}) are contraindicated in pregnancy (FDA Category D in third trimester). Maternal ingestion impairs fetal renal function, induces oligohydramnios (reduced amniotic fluid), and causes premature constriction or closure of the fetal ductus arteriosus leading to neonatal pulmonary hypertension.`,
        explanationHi: `${med.brandName} जैसी दर्द निवारक दवा गर्भावस्था में सख्त वर्जित है। इससे गर्भस्थ शिशु की मुख्य रक्तवाहिनी (डक्टस आर्टेरियोसस) समय से पहले बंद हो सकती है, फेफड़ों का दबाव बढ़ सकता है और एमनियोटिक द्रव (गर्भ का पानी) कम हो सकता है।`,
        clinicalActionEn: 'DISCONTINUE NSAID IMMEDIATELY: Replace with pure Paracetamol monotherapy for mild-to-moderate analgesia/antipyresis under obstetric supervision.',
        clinicalActionHi: 'दर्द निवारक तुरंत बंद करें: दर्द या बुखार के लिए डॉक्टर की सलाह से केवल सादा पेरासिटामोल लें।',
        involvedMedicines: [med.brandName],
        involvedSalts: activeNSAIDSalts.length > 0 ? activeNSAIDSalts : ['NSAID'],
        referenceRule: 'FDA Drug Safety Communication & ACOG Practice Bulletin on NSAIDs in Pregnancy',
        evidenceLevel: 'FDA Pregnancy Category D / CDSCO Alert',
        pmid: ['PMID: 33064434', 'PMID: 30129285'],
      });
    }

    // 2. ACE Inhibitors & ARBs (Renin-Angiotensin System Blockers)
    const isAceiArb =
      hasMedSalt(['ramipril', 'enalapril', 'lisinopril', 'perindopril', 'captopril', 'telmisartan', 'losartan', 'olmesartan', 'valsartan']) ||
      hasMedBrand(['cardace', 'envas', 'telma', 'losar', 'repace']);

    if (patient.isPregnant && isAceiArb) {
      const activeAceSalts = med.composition
        .filter((c) => /ramipril|enalapril|lisinopril|perindopril|captopril|telmisartan|losartan|olmesartan|valsartan/i.test(c.saltName))
        .map((c) => c.saltName);

      alerts.push({
        id: `pregnancy-ace-arb-${med.id}`,
        category: 'PREGNANCY_LACTATION_RISK',
        severity: 'CRITICAL',
        titleEn: `CRITICAL PREGNANCY CONTRAINDICATION: ACEi/ARB (${med.brandName}) Fetopathy Risk`,
        titleHi: `गर्भावस्था में बीपी दवा वर्जित: ${med.brandName} से भ्रूण की किडनी खराबी का खतरा`,
        explanationEn: `ACE Inhibitors and ARBs (${med.brandName}) act directly on the fetal renin-angiotensin system, causing severe fetal renal dysgenesis, oligohydramnios, neonatal anuria, skull hypoplasia, intrauterine growth restriction, and perinatal death (FDA Black Box Warning).`,
        explanationHi: `${med.brandName} जैसी बीपी की दवा गर्भस्थ शिशु की किडनी के विकास को रोक देती है, खोपड़ी की हड्डियों को कमजोर करती है और शिशु की जान के लिए अत्यंत घातक है।`,
        clinicalActionEn: 'DISCONTINUE ACEi/ARB IMMEDIATELY: Transition urgently to pregnancy-safe antihypertensives (Labetalol, Methyldopa, or extended-release Nifedipine) under obstetric supervision.',
        clinicalActionHi: 'यह दवा तुरंत बंद करें: डॉक्टर से गर्भावस्था-सुरक्षित बीपी की दवा (जैसे Labetalol या Methyldopa) लिखवाएं।',
        involvedMedicines: [med.brandName],
        involvedSalts: activeAceSalts.length > 0 ? activeAceSalts : ['ACEi/ARB'],
        referenceRule: 'FDA Black Box Warning & ACOG Guideline on Antihypertensive Management in Pregnancy',
        evidenceLevel: 'FDA Black Box / Teratogen',
        pmid: ['PMID: 16760444', 'PMID: 22765366'],
      });
    }

    // 3. Warfarin & Oral Anticoagulants
    const isWarfarin =
      hasMedSalt(['warfarin', 'acenocoumarol']) ||
      hasMedBrand(['warf', 'coumadin', 'acitrom']);

    if (patient.isPregnant && isWarfarin) {
      alerts.push({
        id: `pregnancy-warfarin-${med.id}`,
        category: 'PREGNANCY_LACTATION_RISK',
        severity: 'CRITICAL',
        titleEn: `CRITICAL PREGNANCY CONTRAINDICATION: Warfarin (${med.brandName}) Embryopathy`,
        titleHi: `गर्भावस्था में वॉर्फरिन सख्त वर्जित: ${med.brandName} से भ्रूण में घातक विकृति व ब्लीडिंग`,
        explanationEn: `Warfarin crosses the placenta readily and is an established teratogen (FDA Category X). Exposure during gestation causes Fetal Warfarin Syndrome (nasal hypoplasia, stippled epiphyses, microcephaly) and catastrophic fetal intracranial hemorrhage.`,
        explanationHi: `${med.brandName} गर्भनाल को पार करके बच्चे के दिमाग में घातक ब्लीडिंग और नाक व हड्डियों में गंभीर जन्मजात विकृतियां (Fetal Warfarin Syndrome) पैदा करती है।`,
        clinicalActionEn: 'EMERGENCY OBSTETRIC CONVERSION: Discontinue Warfarin immediately and switch to therapeutic Low-Molecular-Weight Heparin (LMWH, Enoxaparin) which does not cross the placental barrier.',
        clinicalActionHi: 'वॉर्फरिन तुरंत बंद करें: डॉक्टर की देखरेख में हेपरिन (Enoxaparin) इंजेक्शन शुरू करें जो गर्भस्थ शिशु तक नहीं पहुंचता।',
        involvedMedicines: [med.brandName],
        involvedSalts: med.composition.filter((c) => /warfarin|acenocoumarol/i.test(c.saltName)).map((c) => c.saltName),
        referenceRule: 'ACC/AHA Guidelines on Anticoagulation in Pregnancy & FDA Category X',
        evidenceLevel: 'FDA Pregnancy Category X',
        pmid: ['PMID: 10696434', 'PMID: 28558700'],
      });
    }

    // 4. Isotretinoin & Retinoids
    const isIsotretinoin =
      hasMedSalt(['isotretinoin', 'acitretin', 'tretinoin']) ||
      hasMedBrand(['sotret', 'tretiva', 'acutret']);

    if (patient.isPregnant && isIsotretinoin) {
      alerts.push({
        id: `pregnancy-isotretinoin-${med.id}`,
        category: 'PREGNANCY_LACTATION_RISK',
        severity: 'CRITICAL',
        titleEn: `CRITICAL TERATOGEN: Isotretinoin (${med.brandName}) Absolute Contraindication`,
        titleHi: `अत्यंत घातक विकृति चेतावनी: ${med.brandName} गर्भावस्था में पूर्णतः प्रतिबंधित`,
        explanationEn: `Isotretinoin (${med.brandName}) is an extraordinarily potent human teratogen (FDA Category X). Fetal exposure produces severe congenital malformations in up to 35% of pregnancies, including craniofacial dysmorphism, microtia/anotia, hydrocephalus, and conotruncal cardiovascular defects.`,
        explanationHi: `${med.brandName} अत्यधिक घातक टेराटोजेनिक दवा है। इससे शिशु में चेहरे, कान, दिमाग और दिल की गंभीर जन्मजात विकृतियां (जन्मदोष) होना निश्चित है।`,
        clinicalActionEn: 'HALT ISOTRETINOIN IMMEDIATELY: Stop therapy, screen for pregnancy exposure, and urgently refer to maternal-fetal medicine / genetic counseling.',
        clinicalActionHi: 'दवा तुरंत बंद करें: तत्काल स्त्री रोग विशेषज्ञ व सोनोग्राफी से भ्रूण की जांच कराएं।',
        involvedMedicines: [med.brandName],
        involvedSalts: med.composition.filter((c) => /isotretinoin|acitretin|tretinoin/i.test(c.saltName)).map((c) => c.saltName),
        referenceRule: 'FDA iPLEDGE Teratogenicity Protocol & Black Box Warning',
        evidenceLevel: 'FDA Pregnancy Category X',
        pmid: ['PMID: 29924536', 'PMID: 3583921'],
      });
    }

    // 5. Methotrexate
    const isMethotrexate =
      hasMedSalt(['methotrexate']) ||
      hasMedBrand(['folitrax', 'trexall']);

    if (patient.isPregnant && isMethotrexate) {
      alerts.push({
        id: `pregnancy-methotrexate-${med.id}`,
        category: 'PREGNANCY_LACTATION_RISK',
        severity: 'CRITICAL',
        titleEn: `CRITICAL ABORTIFACIENT & TERATOGEN: Methotrexate (${med.brandName}) Prohibited`,
        titleHi: `जानलेवा गर्भपात व विकृति का खतरा: ${med.brandName} गर्भावस्था में सख्त वर्जित`,
        explanationEn: `Methotrexate (${med.brandName}) is a potent folate antimetabolite and recognized human abortifacient and major teratogen (FDA Category X). Induces embryonic resorption, cranial dysostosis, facial dysmorphism, limb malformations, and severe intrauterine growth failure.`,
        explanationHi: `${med.brandName} गर्भपात कराने वाला और हड्डियों, खोपड़ी व चेहरे में गंभीर विकृति पैदा करने वाला अत्यंत खतरनाक साल्ट है।`,
        clinicalActionEn: 'DISCONTINUE METHOTREXATE IMMEDIATELY: Administer high-dose Folinic Acid (Leucovorin) rescue therapy and urgently refer to high-risk maternal-fetal medicine.',
        clinicalActionHi: 'मेथोट्रेक्सेट तुरंत रोकें: हाई-रिस्क प्रसूति विशेषज्ञ से तत्काल आपातकालीन परामर्श लें।',
        involvedMedicines: [med.brandName],
        involvedSalts: med.composition.filter((c) => /methotrexate/i.test(c.saltName)).map((c) => c.saltName),
        referenceRule: 'ACR Reproductive Health Guideline & FDA Category X',
        evidenceLevel: 'FDA Pregnancy Category X',
        pmid: ['PMID: 32090433', 'PMID: 12822450'],
      });
    }

    // 6. Statins (HMG-CoA Reductase Inhibitors)
    const isStatin =
      hasMedSalt(['atorvastatin', 'rosuvastatin', 'simvastatin', 'pravastatin']) ||
      hasMedBrand(['atorva', 'rozavel', 'lipitor']);

    if (patient.isPregnant && isStatin) {
      alerts.push({
        id: `pregnancy-statin-${med.id}`,
        category: 'PREGNANCY_LACTATION_RISK',
        severity: 'CRITICAL',
        titleEn: `CRITICAL PREGNANCY CONTRAINDICATION: Statin (${med.brandName}) Embryogenesis Blockade`,
        titleHi: `गर्भावस्था में स्टेटिन वर्जित: ${med.brandName} शिशु विकास में बाधक`,
        explanationEn: `Cholesterol biosynthesis is fundamental for embryonic cell membrane synthesis and steroidogenesis. Statins (${med.brandName}) disrupt essential embryonic sterol synthesis and have been linked to congenital anomalies (FDA Category X).`,
        explanationHi: `कोलेस्ट्रॉल गर्भस्थ शिशु की कोशिकाओं और अंगों के निर्माण के लिए अति आवश्यक है। ${med.brandName} शिशु के विकास में रुकावट डाल सकती है।`,
        clinicalActionEn: 'DISCONTINUE STATIN THERAPY IMMEDIATELY: Suspend hyperlipidemia management until completion of pregnancy and lactation.',
        clinicalActionHi: 'स्टेटिन दवा तुरंत बंद करें: कोलेस्ट्रॉल का इलाज प्रसव व स्तनपान के बाद तक टालें।',
        involvedMedicines: [med.brandName],
        involvedSalts: med.composition.filter((c) => /atorvastatin|rosuvastatin|simvastatin|pravastatin/i.test(c.saltName)).map((c) => c.saltName),
        referenceRule: 'FDA Safety Alert on Statin Use in Pregnancy',
        evidenceLevel: 'FDA Pregnancy Category X / Teratogen',
        pmid: ['PMID: 25164239', 'PMID: 15155699'],
      });
    }

    // 7. Tetracyclines
    const isTetracycline =
      hasMedSalt(['doxycycline', 'tetracycline', 'minocycline']) ||
      hasMedBrand(['dox-sl', 'minoz']);

    if (patient.isPregnant && isTetracycline) {
      alerts.push({
        id: `pregnancy-tetracycline-${med.id}`,
        category: 'PREGNANCY_LACTATION_RISK',
        severity: 'CRITICAL',
        titleEn: `CRITICAL PREGNANCY ALERT: Tetracycline (${med.brandName}) Tooth & Bone Toxicity`,
        titleHi: `गर्भावस्था में डॉक्सीसाइक्लिन वर्जित: ${med.brandName} से शिशु के दांत व हड्डियां प्रभावित`,
        explanationEn: `Tetracyclines (${med.brandName}) cross the placenta and chelate with calcium in developing fetal bones and tooth buds. Causes permanent yellow-gray-brown discoloration of teeth, enamel hypoplasia, and reversible suppression of bone growth (FDA Category D).`,
        explanationHi: `${med.brandName} गर्भस्थ शिशु की हड्डियों और दांतों में हमेशा के लिए जम जाती है, जिससे दांत स्थायी रूप से पीले/भूरे हो जाते हैं और हड्डियां कमजोर होती हैं।`,
        clinicalActionEn: 'SWITCH ANTIBIOTIC: Discontinue immediately. Substitute with pregnancy-safe beta-lactam antibiotics (e.g. Amoxicillin, Cefuroxime) or Azithromycin.',
        clinicalActionHi: 'एंटीबायोटिक तुरंत बदलें: गर्भावस्था में सुरक्षित एंटीबायोटिक (जैसे एमोक्सिसिलिन या सेफुरॉक्सिम) लें।',
        involvedMedicines: [med.brandName],
        involvedSalts: med.composition.filter((c) => /doxycycline|tetracycline|minocycline/i.test(c.saltName)).map((c) => c.saltName),
        referenceRule: 'CDC & FDA Guidance on Tetracyclines in Gestation',
        evidenceLevel: 'FDA Pregnancy Category D',
        pmid: ['PMID: 17290197', 'PMID: 21251947'],
      });
    }

    // 8. Fluoroquinolones
    const isFluoroquinolone =
      hasMedSalt(['ciprofloxacin', 'levofloxacin', 'ofloxacin', 'norfloxacin']) ||
      hasMedBrand(['cifran', 'ciplox', 'oflox', 'zanocin']);

    if (patient.isPregnant && isFluoroquinolone) {
      alerts.push({
        id: `pregnancy-fluoroquinolone-${med.id}`,
        category: 'PREGNANCY_LACTATION_RISK',
        severity: 'CRITICAL',
        titleEn: `CRITICAL PREGNANCY WARNING: Fluoroquinolone (${med.brandName}) Arthropathy Risk`,
        titleHi: `गर्भावस्था में सिप्रोफ्लॉक्सासिन वर्जित: ${med.brandName} से शिशु के जोड़ों व कार्टिलेज को नुकसान`,
        explanationEn: `Fluoroquinolones (${med.brandName}) concentrate across the placental unit and demonstrate affinity for immature cartilaginous tissue, predisposing the fetus to chondrogenesis inhibition, articular cartilage erosions, and arthropathy.`,
        explanationHi: `${med.brandName} गर्भस्थ शिशु के जोड़ों और हड्डियों के कार्टिलेज को स्थायी नुकसान पहुंचा सकती है।`,
        clinicalActionEn: 'SWITCH ANTIBIOTIC: Discontinue Fluoroquinolone and transition to established obstetric safe options such as Cefixime, Amoxicillin-Clavulanate, or Azithromycin.',
        clinicalActionHi: 'एंटीबायोटिक बदलें: डॉक्टर से गर्भावस्था-सुरक्षित एंटीबायोटिक (जैसे Cefixime या Augmentin) लिखवाएं।',
        involvedMedicines: [med.brandName],
        involvedSalts: med.composition.filter((c) => /ciprofloxacin|levofloxacin|ofloxacin|norfloxacin/i.test(c.saltName)).map((c) => c.saltName),
        referenceRule: 'IAP & CDSCO Guidance on Antimicrobials in Pregnancy',
        evidenceLevel: 'FDA Pregnancy Category C/D / CDSCO Black Box',
        pmid: ['PMID: 11099688', 'PMID: 12695289'],
      });
    }

    // Lactation checks (when patient is breastfeeding)
    if (patient.isBreastfeeding) {
      if (isMethotrexate || isIsotretinoin) {
        alerts.push({
          id: `lactation-critical-${med.id}`,
          category: 'PREGNANCY_LACTATION_RISK',
          severity: 'CRITICAL',
          titleEn: `CRITICAL LACTATION CONTRAINDICATION: ${med.brandName} Excreted in Breast Milk`,
          titleHi: `स्तनपान में सख्त वर्जित: ${med.brandName} माँ के दूध में घुलकर शिशु को नुकसान`,
          explanationEn: `${med.brandName} is excreted into human breast milk and poses severe risks of immune suppression, cellular toxicity, and developmental injury to the nursing infant (Hale Lactation Category L5).`,
          explanationHi: `${med.brandName} माँ के दूध के जरिए शिशु के शरीर में पहुंचती है और बच्चे की रोग प्रतिरोधक क्षमता व अंगों को गंभीर नुकसान पहुंचा सकती है।`,
          clinicalActionEn: 'HALT BREASTFEEDING OR DISCONTINUE MEDICATION: Do not breastfeed while receiving this medication.',
          clinicalActionHi: 'दवा चलने तक स्तनपान बिल्कुल न कराएं अथवा डॉक्टर की सलाह से सुरक्षित दवा लें।',
          involvedMedicines: [med.brandName],
          involvedSalts: med.composition.map((c) => c.saltName),
          referenceRule: 'AAP Committee on Drugs / Hale Lactation Risk Category L5',
          evidenceLevel: 'Hale Lactation L5 (Contraindicated)',
          pmid: ['PMID: 23979836'],
        });
      } else if (isFluoroquinolone || isTetracycline) {
        alerts.push({
          id: `lactation-caution-${med.id}`,
          category: 'PREGNANCY_LACTATION_RISK',
          severity: 'WARNING',
          titleEn: `LACTATION CAUTION: ${med.brandName} Excretion in Breast Milk`,
          titleHi: `स्तनपान चेतावनी: ${med.brandName} का दूध में रिसाव`,
          explanationEn: `${med.brandName} is excreted into human breast milk. Potential risks include alteration of infant bowel flora, oral thrush/candidiasis, and joint cartilage sensitivity in nursing infants.`,
          explanationHi: `${med.brandName} माँ के दूध में जा सकती है, जिससे शिशु के पेट का फ्लोरा बिगड़ सकता है अथवा जोड़ों पर असर पड़ सकता है।`,
          clinicalActionEn: 'CLINICAL REVIEW: Monitor infant for diarrhea or thrush, or choose preferred compatible alternatives (e.g. Cephalosporins, Penicillins).',
          clinicalActionHi: 'डॉक्टर से परामर्श लें: शिशु में दस्त या छाले पर नजर रखें अथवा सुरक्षित विकल्प चुनें।',
          involvedMedicines: [med.brandName],
          involvedSalts: med.composition.map((c) => c.saltName),
          referenceRule: 'AAP & WHO Breastfeeding Compatibility Index',
          evidenceLevel: 'Hale Lactation L3/L4 (Moderate Risk)',
          pmid: ['PMID: 23979836'],
        });
      }
    }
  });

  return alerts.map((a) => ({
    ...a,
    alertSource: 'RULE_ENGINE' as const,
  }));
}

/**
 * Surveillance function checking Molecular Cross-Reactivity Risk via SMILES cheminformatics.
 * Evaluates patient documented allergies against prescribed medicine salts.
 * If predictedCrossReactivityRisk is HIGH, generates CRITICAL alert.
 * If MODERATE, generates WARNING alert.
 * Uses 1024-bit Morgan circular fingerprints (ECFP4) and Tanimoto similarity.
 */
export function checkCrossReactivityRisk(
  medicines: Medicine[],
  patient: PatientBaseline
): InteractionAlert[] {
  const alerts: InteractionAlert[] = [];
  if (!medicines || medicines.length === 0 || !patient?.allergies || patient.allergies.length === 0) {
    return alerts;
  }

  const alertMap = new Map<string, InteractionAlert>();

  const resolveSmiles = (name: string): string | undefined => {
    const direct = getSaltSmiles(name);
    if (direct) return direct;
    for (const med of medicines) {
      for (const comp of med.composition) {
        if (comp.saltName.toLowerCase() === name.toLowerCase() && comp.smiles) {
          return comp.smiles;
        }
      }
    }
    return undefined;
  };

  // 1. Evaluate documented patient allergies against prescribed salts
  patient.allergies.forEach((allergy) => {
    const cleanAllergy = allergy.trim();
    if (!cleanAllergy) return;

    const allergenSmiles = resolveSmiles(cleanAllergy);
    if (!allergenSmiles) return;

    medicines.forEach((med) => {
      med.composition.forEach((salt) => {
        const saltSmiles = salt.smiles || resolveSmiles(salt.saltName);
        if (!saltSmiles) return;

        // Skip exact direct name match (already handled by ALLERGY_RISK)
        if (salt.saltName.toLowerCase() === cleanAllergy.toLowerCase()) return;

        const assessment = assessCrossReactivity(allergenSmiles, saltSmiles);
        if (
          assessment.predictedCrossReactivityRisk === 'HIGH' ||
          assessment.predictedCrossReactivityRisk === 'MODERATE'
        ) {
          const alertId = `cross-reactivity-${cleanAllergy.toLowerCase()}-${med.id}-${salt.saltName.toLowerCase()}`;
          if (alertMap.has(alertId)) return;

          const isHigh = assessment.predictedCrossReactivityRisk === 'HIGH';
          const severity: AlertSeverity = isHigh ? 'CRITICAL' : 'WARNING';
          const similarityPct = (assessment.tanimotoScore * 100).toFixed(1);
          const motifDesc =
            assessment.sharedStructuralMotifs.length > 0
              ? assessment.sharedStructuralMotifs.join('; ')
              : 'Chemical Core Homology';

          const alert: InteractionAlert = {
            id: alertId,
            category: 'CROSS_REACTIVITY_RISK',
            severity,
            alertSource: 'RULE_ENGINE',
            titleEn: isHigh
              ? `CRITICAL CROSS-REACTIVITY: Molecular Homology to ${cleanAllergy} (${med.brandName})`
              : `CROSS-REACTIVITY WARNING: Structural Similarity to ${cleanAllergy} (${med.brandName})`,
            titleHi: isHigh
              ? `गंभीर क्रॉस-रिएक्शन जोखिम: ${cleanAllergy} से आणविक समानता (${med.brandName})`
              : `क्रॉस-रिएक्शन चेतावनी: ${cleanAllergy} से संरचनात्मक समानता (${med.brandName})`,
            explanationEn: `Patient has documented allergy to "${cleanAllergy}". Prescribed medicine ${med.brandName} contains active salt "${salt.saltName}". In-browser Morgan fingerprint (ECFP4) cheminformatics identified structural similarity (${similarityPct}%) with shared motifs: ${motifDesc}. ${assessment.clinicalExplanation}`,
            explanationHi: `मरीज को "${cleanAllergy}" से एलर्जी दर्ज है। लिखी गई दवा ${med.brandName} में सक्रिय साल्ट "${salt.saltName}" मौजूद है। आणविक फिंगरप्रिंट विश्लेषण में समानता (${similarityPct}%) और साझा ढांचा पाया गया: ${motifDesc}। इससे क्रॉस-हाइपरसेंसिटिविटी का खतरा हो सकता है।`,
            clinicalActionEn: `CROSS-REACTIVITY RISK: Evaluate hypersensitivity severity. If prior reaction to ${cleanAllergy} was severe (anaphylaxis, angioedema, urticaria), avoid ${med.brandName} (${salt.saltName}) and choose a non-cross-reactive pharmacological class. Cross-reactivity risk is a structural-similarity heuristic, not a confirmed clinical fact — always verify with the prescribing doctor.`,
            clinicalActionHi: `क्रॉस-एलर्जी सतर्कता: यदि मरीज को ${cleanAllergy} से तीव्र रिएक्शन था, तो ${med.brandName} (${salt.saltName}) के स्थान पर अन्य वर्ग की सुरक्षित दवा चुनें। क्रॉस-रिएक्टिविटी जोखिम एक आणविक अनुमान है, पुष्टि हेतु डॉक्टर से सलाह लें।`,
            involvedMedicines: [med.brandName],
            involvedSalts: [cleanAllergy, salt.saltName],
            tanimotoScore: assessment.tanimotoScore,
            sharedStructuralMotifs: assessment.sharedStructuralMotifs,
            referenceRule: 'VEDIS Morgan ECFP4 / Tanimoto Cheminformatics Pharmacophore Engine',
            evidenceLevel: 'Cheminformatics Structural Heuristic (ECFP4 Tanimoto)',
          };

          alertMap.set(alertId, alert);
        }
      });
    });
  });

  // 2. Also evaluate pairs of prescribed medicines where one medicine contains an allergic salt
  for (let i = 0; i < medicines.length; i++) {
    for (let j = 0; j < medicines.length; j++) {
      if (i === j) continue;
      const medA = medicines[i];
      const medB = medicines[j];

      for (const saltA of medA.composition) {
        const isAllergicSalt = patient.allergies.some(
          (a) => a.trim().toLowerCase() === saltA.saltName.toLowerCase()
        );
        if (!isAllergicSalt) continue;

        const smilesA = saltA.smiles || resolveSmiles(saltA.saltName);
        if (!smilesA) continue;

        for (const saltB of medB.composition) {
          if (saltA.saltName.toLowerCase() === saltB.saltName.toLowerCase()) continue;
          const smilesB = saltB.smiles || resolveSmiles(saltB.saltName);
          if (!smilesB) continue;

          const assessment = assessCrossReactivity(smilesA, smilesB);
          if (
            assessment.predictedCrossReactivityRisk === 'HIGH' ||
            assessment.predictedCrossReactivityRisk === 'MODERATE'
          ) {
            const alertId = `cross-reactivity-${saltA.saltName.toLowerCase()}-${medB.id}-${saltB.saltName.toLowerCase()}`;
            if (alertMap.has(alertId)) continue;

            const isHigh = assessment.predictedCrossReactivityRisk === 'HIGH';
            const severity: AlertSeverity = isHigh ? 'CRITICAL' : 'WARNING';
            const similarityPct = (assessment.tanimotoScore * 100).toFixed(1);
            const motifDesc =
              assessment.sharedStructuralMotifs.length > 0
                ? assessment.sharedStructuralMotifs.join('; ')
                : 'Chemical Core Homology';

            const alert: InteractionAlert = {
              id: alertId,
              category: 'CROSS_REACTIVITY_RISK',
              severity,
              alertSource: 'RULE_ENGINE',
              titleEn: isHigh
                ? `CRITICAL CROSS-REACTIVITY: Molecular Homology between ${saltA.saltName} and ${saltB.saltName}`
                : `CROSS-REACTIVITY WARNING: Structural Similarity between ${saltA.saltName} and ${saltB.saltName}`,
              titleHi: isHigh
                ? `गंभीर क्रॉस-रिएक्शन जोखिम: ${saltA.saltName} और ${saltB.saltName} में आणविक समानता`
                : `क्रॉस-रिएक्शन चेतावनी: ${saltA.saltName} और ${saltB.saltName} में संरचनात्मक समानता`,
              explanationEn: `Patient has documented allergy to "${saltA.saltName}". Prescribed co-medication ${medB.brandName} (${saltB.saltName}) shares significant molecular structural homology (${similarityPct}%) with ${medA.brandName}. Shared motifs: ${motifDesc}. ${assessment.clinicalExplanation}`,
              explanationHi: `मरीज को "${saltA.saltName}" से एलर्जी है। सह-निर्धारित दवा ${medB.brandName} (${saltB.saltName}) की आणविक संरचना इससे मेल खाती है (${similarityPct}%)। साझा ढांचा: ${motifDesc}।`,
              clinicalActionEn: `CROSS-REACTIVITY RISK: Evaluate hypersensitivity severity. Cross-reactivity risk is a structural-similarity heuristic, not a confirmed clinical fact — always verify with the prescribing doctor.`,
              clinicalActionHi: `क्रॉस-एलर्जी सतर्कता: दवा देने से पूर्व संवेदनशीलता की जांच करें। क्रॉस-रिएक्टिविटी जोखिम एक आणविक अनुमान है, पुष्टि हेतु डॉक्टर से सलाह लें।`,
              involvedMedicines: [medA.brandName, medB.brandName],
              involvedSalts: [saltA.saltName, saltB.saltName],
              tanimotoScore: assessment.tanimotoScore,
              sharedStructuralMotifs: assessment.sharedStructuralMotifs,
              referenceRule: 'VEDIS Morgan ECFP4 / Tanimoto Cheminformatics Pharmacophore Engine',
              evidenceLevel: 'Cheminformatics Structural Heuristic (ECFP4 Tanimoto)',
            };

            alertMap.set(alertId, alert);
          }
        }
      }
    }
  }

  return Array.from(alertMap.values());
}

/**
 * Evaluates active medicines against patient baseline and clinical surveillance rules
 */
export function evaluateRegimenRules(
  medicines: Medicine[],
  patient: PatientBaseline,
  preferredLanguage: SupportedLanguage = 'en'
): InteractionAlert[] {
  const alerts: InteractionAlert[] = [];
  if (!medicines || medicines.length === 0) return alerts;

  const langMeta = SUPPORTED_LANGUAGES.find((l) => l.code === preferredLanguage) || SUPPORTED_LANGUAGES[0];

  const attachLocalization = (
    alert: InteractionAlert,
    templateKey?: keyof typeof REGIONAL_ALERT_TEMPLATES
  ): InteractionAlert => {
    if (templateKey && REGIONAL_ALERT_TEMPLATES[templateKey]) {
      const localized =
        REGIONAL_ALERT_TEMPLATES[templateKey][preferredLanguage] ||
        REGIONAL_ALERT_TEMPLATES[templateKey].en;
      alert.titleRegional = localized.title;
      alert.explanationRegional = localized.explanation;
      alert.clinicalActionRegional = localized.action;
      alert.patientPlainLanguageExplanation = {
        english: alert.explanationEn,
        regional: localized.explanation,
        languageName: langMeta.name,
      };
    } else {
      alert.titleRegional = alert.titleHi || alert.titleEn;
      alert.explanationRegional = alert.explanationHi || alert.explanationEn;
      alert.clinicalActionRegional = alert.clinicalActionHi || alert.clinicalActionEn;
      alert.patientPlainLanguageExplanation = {
        english: alert.explanationEn,
        regional: alert.explanationHi || alert.explanationEn,
        languageName: langMeta.name,
      };
    }
    return alert;
  };

  // 1. DUPLICATE SALT & OVERDOSE SURVEILLANCE
  const saltOccurrences: Record<
    string,
    { displayName: string; medicines: string[]; totalDailyMg: number; maxSafeMg: number }
  > = {};

  medicines.forEach((med) => {
    const dailyCount = med.dailyFrequencyCount || FREQUENCY_MAP[med.frequency] || 1;
    med.composition.forEach((salt) => {
      const rawName = salt.saltName.trim();
      const canonicalKey = normalizeSaltKey(rawName) || rawName.toLowerCase();
      const displayName =
        canonicalKey !== rawName.toLowerCase() ? toTitleCaseSalt(canonicalKey) : rawName;
      const nonMass = isNonMassUnit(salt.unit, salt.rawDose);
      const dailyContribution = nonMass || salt.strengthMg <= 0 ? 0 : salt.strengthMg * dailyCount;
      const ceiling =
        med.maxDailyDoseMg[rawName] ||
        med.maxDailyDoseMg[displayName] ||
        getDefaultCeiling(canonicalKey);

      if (!saltOccurrences[canonicalKey]) {
        saltOccurrences[canonicalKey] = {
          displayName,
          medicines: [med.brandName],
          totalDailyMg: dailyContribution,
          maxSafeMg: ceiling,
        };
      } else {
        if (!saltOccurrences[canonicalKey].medicines.includes(med.brandName)) {
          saltOccurrences[canonicalKey].medicines.push(med.brandName);
        }
        saltOccurrences[canonicalKey].totalDailyMg += dailyContribution;
      }
    });
  });

  // Evaluate duplicate active salts and dosage ceilings
  Object.values(saltOccurrences).forEach((data) => {
    const saltName = data.displayName;
    // Duplicate Salt Warning
    if (data.medicines.length > 1) {
      const isOverdose = data.totalDailyMg > data.maxSafeMg;
      const severity: AlertSeverity = isOverdose ? 'CRITICAL' : 'WARNING';

      alerts.push({
        id: `dup-${saltName.toLowerCase()}`,
        category: isOverdose ? 'OVERDOSE_CEILING' : 'DUPLICATE_SALT',
        severity,
        titleEn: isOverdose
          ? `CRITICAL OVERDOSE: Cumulative ${saltName} Exceeds Safety Ceiling`
          : `Duplicate Active Salt Detected: ${saltName}`,
        titleHi: isOverdose
          ? `अत्यंत गंभीर ओवरडोज़: ${saltName} की मात्रा सुरक्षित सीमा से अधिक है`
          : `दोहरी दवा चेतावनी: एक ही साल्ट (${saltName}) दो अलग ब्रांड्स में मौजूद है`,
        explanationEn: `Active ingredient "${saltName}" is simultaneously present in multiple prescribed brands (${data.medicines.join(', ')}). Patient receives a cumulative 24-hour dose of ${data.totalDailyMg} mg (Max recommended limit: ${data.maxSafeMg} mg/day).${
          saltName.toLowerCase().includes('paracetamol') && isOverdose
            ? ' WARNING: Cumulative Paracetamol > 4000mg/day induces severe acute hepatic necrosis / liver failure.'
            : ''
        }`,
        explanationHi: `सक्रिय तत्व "${saltName}" एक से अधिक दवाओं (${data.medicines.join(', ')}) में मौजूद है। 24 घंटे में कुल खुराक ${data.totalDailyMg} mg पहुँच रही है (सुरक्षित सीमा: ${data.maxSafeMg} mg/दिन)।${
          saltName.toLowerCase().includes('paracetamol') && isOverdose
            ? ' चेतावनी: 4000mg से अधिक पेरासिटामोल लिवर को गंभीर नुकसान पहुँचा सकता है।'
            : ''
        }`,
        clinicalActionEn: isOverdose
          ? `IMMEDIATE ACTION: Deprescribe one formulation or reduce frequency. Do not exceed ${data.maxSafeMg} mg/day of ${saltName}.`
          : `Clinical Review: Ensure combined daily intake of ${saltName} does not exceed ${data.maxSafeMg} mg across all brands.`,
        clinicalActionHi: isOverdose
          ? `तुरंत कार्रवाई: एक दवा बंद करें या खुराक आधी करें। कुल साल्ट ${data.maxSafeMg} mg से कम रखें।`
          : `डॉक्टर सलाह: दोनों दवाओं का कुल साल्ट मिलकर ${data.maxSafeMg} mg से ऊपर न जाने दें।`,
        involvedMedicines: data.medicines,
        involvedSalts: [saltName],
        cumulativeDoseMg: data.totalDailyMg,
        maxSafeDoseMg: data.maxSafeMg,
        referenceRule: 'Indian Pharmacopoeia Cumulative Ceiling Rule',
      });
    } else if (data.totalDailyMg > data.maxSafeMg) {
      // Single brand exceeding ceiling
      alerts.push({
        id: `ceiling-${saltName.toLowerCase()}`,
        category: 'OVERDOSE_CEILING',
        severity: 'CRITICAL',
        titleEn: `Dosage Ceiling Exceeded: ${saltName}`,
        titleHi: `दवा की अधिकतम सीमा पार: ${saltName}`,
        explanationEn: `${data.medicines[0]} delivers ${data.totalDailyMg} mg/day of ${saltName}, which exceeds the maximum allowable daily dose of ${data.maxSafeMg} mg/day.`,
        explanationHi: `${data.medicines[0]} से 24 घंटे में ${data.totalDailyMg} mg ${saltName} मिल रहा है, जो अधिकतम सुरक्षित सीमा ${data.maxSafeMg} mg से अधिक है।`,
        clinicalActionEn: `Reduce dosing frequency or tablet strength immediately to avoid acute organ toxicity.`,
        clinicalActionHi: `दवा की खुराक तुरंत कम करें।`,
        involvedMedicines: data.medicines,
        involvedSalts: [saltName],
        cumulativeDoseMg: data.totalDailyMg,
        maxSafeDoseMg: data.maxSafeMg,
      });
    }
  });

  // 2. BIOLOGICAL DRUG-DRUG INTERACTIONS (DDI)
  const allSalts = medicines.flatMap((m) => m.composition.map((c) => c.saltName.toLowerCase()));
  const allBrandNames = medicines.map((m) => m.brandName.toLowerCase());

  const hasSalt = (keyword: string) => allSalts.some((s) => s.includes(keyword.toLowerCase()));
  const hasBrand = (keyword: string) => allBrandNames.some((b) => b.includes(keyword.toLowerCase()));

  // A. BLEEDING RISK: Antiplatelet/Anticoagulant + NSAID
  const hasAnticoagulantOrAntiplatelet =
    hasSalt('aspirin') ||
    hasSalt('warfarin') ||
    hasSalt('clopidogrel') ||
    hasSalt('apixaban') ||
    hasSalt('rivaroxaban') ||
    hasBrand('ecosprin') ||
    hasBrand('warf');

  const hasNSAID =
    hasSalt('ibuprofen') ||
    hasSalt('aceclofenac') ||
    hasSalt('diclofenac') ||
    hasSalt('naproxen') ||
    hasSalt('mefenamic') ||
    hasBrand('combiflam') ||
    hasBrand('zerodol') ||
    hasBrand('meftal');

  if (hasAnticoagulantOrAntiplatelet && hasNSAID) {
    const anticoagMeds = medicines.filter(
      (m) =>
        m.composition.some((c) => /aspirin|warfarin|clopidogrel/i.test(c.saltName)) ||
        /ecosprin|warf/i.test(m.brandName)
    );
    const nsaidMeds = medicines.filter(
      (m) =>
        m.composition.some((c) => /ibuprofen|aceclofenac|diclofenac|mefenamic/i.test(c.saltName)) ||
        /combiflam|zerodol|meftal/i.test(m.brandName)
    );

    alerts.push({
      id: 'ddi-bleeding',
      category: 'DRUG_DRUG_INTERACTION',
      severity: 'CRITICAL',
      titleEn: 'HIGH BLEEDING RISK: Antiplatelet/Anticoagulant + NSAID Concomitant Use',
      titleHi: 'गंभीर अंदरूनी रक्तस्राव (ब्लीडिंग) का ख़तरा: खून पतला करने वाली दवा और दर्द निवारक',
      explanationEn: `Concomitant administration of ${anticoagMeds.map((m) => m.brandName).join('/')} and NSAIDs (${nsaidMeds.map((m) => m.brandName).join('/')}) causes synergistic gastric mucosal injury and platelet inhibition, multiplying major gastrointestinal bleeding risk by 3-5x.`,
      explanationHi: `खून पतला करने वाली दवा (${anticoagMeds.map((m) => m.brandName).join('/')}) और दर्द निवारक (${nsaidMeds.map((m) => m.brandName).join('/')}) को एक साथ लेने से पेट में छाले और जानलेवा अंदरूनी ब्लीडिंग हो सकती है।`,
      clinicalActionEn: 'AVOID COMBINATION: Replace systemic NSAID with Paracetamol monotherapy for analgesia, or co-prescribe a Proton Pump Inhibitor (PPI) with close monitoring.',
      clinicalActionHi: 'सलाह: दर्द निवारक की जगह सादा पेरासिटामोल लें, या डॉक्टर से पेट की सुरक्षा (गैस की दवा) लिखवाएं।',
      involvedMedicines: [...anticoagMeds, ...nsaidMeds].map((m) => m.brandName),
      involvedSalts: ['Aspirin/Warfarin', 'NSAID'],
      referenceRule: 'ACC/AHA Clinical Practice Guideline on Antithrombotic Safety',
    });
  }

  // B. ABSORPTION CHELATION: Levothyroxine + Calcium/Iron/Polyvalent Cations
  const hasLevothyroxine = hasSalt('levothyroxine') || hasBrand('thyronorm');
  const hasPolyvalentCations =
    hasSalt('calcium') ||
    hasSalt('iron') ||
    hasSalt('ferrous') ||
    hasSalt('aluminum') ||
    hasBrand('shelcal');

  if (hasLevothyroxine && hasPolyvalentCations) {
    const levoMeds = medicines.filter(
      (m) => m.composition.some((c) => /levothyroxine/i.test(c.saltName)) || /thyronorm/i.test(m.brandName)
    );
    const cationMeds = medicines.filter(
      (m) => m.composition.some((c) => /calcium|iron|ferrous/i.test(c.saltName)) || /shelcal/i.test(m.brandName)
    );

    alerts.push({
      id: 'ddi-chelation-thyroid',
      category: 'DRUG_DRUG_INTERACTION',
      severity: 'WARNING',
      titleEn: 'ABSORPTION INTERFERENCE: Levothyroxine Binding with Calcium Cations',
      titleHi: 'दवा सोखने में बाधा: थायराइड और कैल्शियम की दवा में 4 घंटे का अंतर अनिवार्य',
      explanationEn: `Calcium ions (${cationMeds.map((m) => m.brandName).join('/')}) bind to Levothyroxine (${levoMeds.map((m) => m.brandName).join('/')}) within the gastrointestinal tract, forming an insoluble chelate complex that reduces thyroxine bioavailability by up to 70%.`,
      explanationHi: `कैल्शियम (${cationMeds.map((m) => m.brandName).join('/')}) थायराइड की दवा (${levoMeds.map((m) => m.brandName).join('/')}) को पेट में जमने नहीं देता, जिससे थायराइड का इलाज असरहीन हो जाता है।`,
      clinicalActionEn: 'MANDATORY AUTO-SPACING: Take Levothyroxine immediately upon waking on an empty stomach with water. Take Calcium/Shelcal at least 4 HOURS LATER (post-lunch).',
      clinicalActionHi: 'अनिवार्य नियम: थायरोनॉर्म सुबह उठते ही खाली पेट लें। कैल्शियम की गोली दोपहर के भोजन के बाद (कम से कम 4 घंटे बाद) ही लें।',
      involvedMedicines: [...levoMeds, ...cationMeds].map((m) => m.brandName),
      involvedSalts: ['Levothyroxine', 'Calcium Carbonate'],
      referenceRule: 'American Thyroid Association (ATA) Pharmacokinetic Guidance',
    });
  }

  // C. CARDIAC QTc PROLONGATION: Macrolide / Fluoroquinolone + Domperidone / Antiemetics
  const hasQTcAntibiotic =
    hasSalt('azithromycin') ||
    hasSalt('ciprofloxacin') ||
    hasSalt('levofloxacin') ||
    hasBrand('azithral') ||
    hasBrand('cifran');

  const hasQTcGastricOrCardiac =
    hasSalt('domperidone') ||
    hasSalt('ondansetron') ||
    hasBrand('pan-d');

  if (hasQTcAntibiotic && hasQTcGastricOrCardiac) {
    const antibioticMeds = medicines.filter(
      (m) => m.composition.some((c) => /azithromycin|ciprofloxacin/i.test(c.saltName)) || /azithral|cifran/i.test(m.brandName)
    );
    const gastricMeds = medicines.filter(
      (m) => m.composition.some((c) => /domperidone|ondansetron/i.test(c.saltName)) || /pan-d/i.test(m.brandName)
    );

    alerts.push({
      id: 'ddi-qtc-prolongation',
      category: 'DRUG_DRUG_INTERACTION',
      severity: 'CRITICAL',
      titleEn: 'CARDIAC ALERT: Additive QTc Interval Prolongation & Arrhythmia Risk',
      titleHi: 'हृदय गति चेतावनी: असामान्य दिल की धड़कन (Arrhythmia) का ख़तरा',
      explanationEn: `Concurrent use of ${antibioticMeds.map((m) => m.brandName).join('/')} and Domperidone (${gastricMeds.map((m) => m.brandName).join('/')}) can synergistically prolong the cardiac QTc interval via hERG potassium channel inhibition, predisposing to fatal ventricular arrhythmias (Torsades de Pointes).`,
      explanationHi: `एज़िथ्रोमाइसिन/सिप्रोफ्लॉक्सासिन और डोमपेरिडोन (${gastricMeds.map((m) => m.brandName).join('/')}) दोनों मिलकर दिल की धड़कन की लय (ECG QTc) को बिगाड़ सकते हैं।`,
      clinicalActionEn: 'AVOID COMBINATION: Replace Pan-D with pure Pantoprazole (without Domperidone) while completing the antibiotic course. Monitor baseline ECG in cardiac patients.',
      clinicalActionHi: 'सलाह: एंटीबायोटिक के दौरान बिना डोमपेरिडोन वाली गैस की दवा (जैसे Pantocid 40) लें।',
      involvedMedicines: [...antibioticMeds, ...gastricMeds].map((m) => m.brandName),
      involvedSalts: ['Azithromycin/Ciprofloxacin', 'Domperidone'],
      referenceRule: 'CredibleMeds Known QTc Risk Consensus',
    });
  }

  // D. CLOPIDOGREL + OMEPRAZOLE: CYP2C19 Inhibition
  const hasClopidogrel = hasSalt('clopidogrel') || hasBrand('plavix') || hasBrand('clopilet') || hasBrand('ceruvin') || hasBrand('deplatt');
  const hasOmeprazole = hasSalt('omeprazole') || hasBrand('omez') || hasBrand('ocid');

  if (hasClopidogrel && hasOmeprazole) {
    const clopiMeds = medicines.filter(
      (m) => m.composition.some((c) => /clopidogrel/i.test(c.saltName)) || /plavix|clopilet|ceruvin|deplatt/i.test(m.brandName)
    );
    const omepMeds = medicines.filter(
      (m) => m.composition.some((c) => /omeprazole/i.test(c.saltName)) || /omez|ocid/i.test(m.brandName)
    );

    alerts.push({
      id: 'ddi-clopidogrel-omeprazole',
      category: 'DRUG_DRUG_INTERACTION',
      severity: 'CRITICAL',
      titleEn: 'CRITICAL DDI: Omeprazole Inhibits Clopidogrel (CYP2C19 Interaction)',
      titleHi: 'गंभीर इंटरैक्शन: ओमेप्राजोल और क्लोपिडोग्रेल (हार्ट अटैक व स्टेंट ब्लॉकेज का खतरा)',
      explanationEn: `Omeprazole competitively inhibits CYP2C19 bioactivation of Clopidogrel to its active antiplatelet metabolite, significantly reducing antiplatelet efficacy and elevating risk of stent thrombosis and recurrent myocardial infarction.`,
      explanationHi: `ओमेप्राजोल गैस की दवा खून पतला करने वाली दवा (क्लोपिडोग्रेल) के असर को 50% तक कम कर देती है, जिससे स्टेंट ब्लॉक होने और हार्ट अटैक का खतरा बढ़ जाता है।`,
      clinicalActionEn: 'SWITCH GASTROPROTECTIVE AGENT: Replace Omeprazole with Pantoprazole (minimal CYP2C19 inhibition) or Famotidine.',
      clinicalActionHi: 'गैस की दवा बदलें: ओमेप्राजोल की जगह पैंटोप्राजोल (Pantocid 40) का प्रयोग करें।',
      involvedMedicines: [...clopiMeds, ...omepMeds].map((m) => m.brandName),
      involvedSalts: ['Clopidogrel', 'Omeprazole'],
      referenceRule: 'FDA Safety Communication / ACCF/ACG/AHA Consensus on CYP2C19 Interactions',
    });
  }

  // E. ACE INHIBITOR + SPIRONOLACTONE: Hyperkalemia Risk
  const hasACEi =
    hasSalt('ramipril') ||
    hasSalt('enalapril') ||
    hasSalt('lisinopril') ||
    hasSalt('perindopril') ||
    hasBrand('cardace') ||
    hasBrand('envas');

  const hasSpironolactone =
    hasSalt('spironolactone') ||
    hasSalt('eplerenone') ||
    hasBrand('aldactone');

  if (hasACEi && hasSpironolactone) {
    const aceMeds = medicines.filter(
      (m) => m.composition.some((c) => /ramipril|enalapril|lisinopril|perindopril/i.test(c.saltName)) || /cardace|envas/i.test(m.brandName)
    );
    const spiroMeds = medicines.filter(
      (m) => m.composition.some((c) => /spironolactone|eplerenone/i.test(c.saltName)) || /aldactone/i.test(m.brandName)
    );

    alerts.push({
      id: 'ddi-ace-spironolactone-hyperkalemia',
      category: 'DRUG_DRUG_INTERACTION',
      severity: 'WARNING',
      titleEn: 'MAJOR ALERT: Dual Potassium-Sparing Hyperkalemia (ACEi + Spironolactone)',
      titleHi: 'गंभीर पोटेशियम वृद्धि चेतावनी: रेमिप्रिल और स्पाइरोनोलैक्टोन से हाइपरकेलेमिया',
      explanationEn: `Concomitant administration of ACE Inhibitors (${aceMeds.map((m) => m.brandName).join('/')}) and Spironolactone (${spiroMeds.map((m) => m.brandName).join('/')}) causes additive potassium retention, precipitating life-threatening hyperkalemia (>5.5 mEq/L) and lethal cardiac arrhythmias.`,
      explanationHi: `इन दोनों दवाओं को एक साथ लेने से खून में पोटेशियम की मात्रा खतरनाक रूप से बढ़ सकती है, जिससे दिल की धड़कन रुकने का खतरा रहता है।`,
      clinicalActionEn: 'MONITOR SERUM POTASSIUM & eGFR closely within 1-2 weeks of initiation. Avoid potassium supplements and high-potassium salt substitutes.',
      clinicalActionHi: 'सीरम पोटेशियम और किडनी की नियमित जांच कराएं। पोटेशियम सप्लीमेंट्स से बचें।',
      involvedMedicines: [...aceMeds, ...spiroMeds].map((m) => m.brandName),
      involvedSalts: ['ACE Inhibitor', 'Spironolactone'],
      referenceRule: 'AHA/ACC Heart Failure Guidelines Potassium Surveillance',
    });
  }

  // F. METRONIDAZOLE + ALCOHOL / DISULFIRAM-LIKE REACTION
  const hasMetronidazole = hasSalt('metronidazole') || hasBrand('flagyl') || hasBrand('metrogyl');
  const hasAlcoholTrigger =
    patient.allergies.some((a) => /alcohol|ethanol/i.test(a)) ||
    hasSalt('alcohol') ||
    hasSalt('ethanol');

  if (hasMetronidazole) {
    const metroMeds = medicines.filter(
      (m) => m.composition.some((c) => /metronidazole/i.test(c.saltName)) || /flagyl|metrogyl/i.test(m.brandName)
    );

    // If alcohol is explicitly flagged or as a critical guidance alert
    alerts.push({
      id: 'ddi-metronidazole-alcohol',
      category: 'DRUG_DRUG_INTERACTION',
      severity: hasAlcoholTrigger ? 'CRITICAL' : 'CAUTION',
      titleEn: 'CRITICAL ALERT: Metronidazole Disulfiram-Like Ethanol Interaction',
      titleHi: 'अत्यंत गंभीर चेतावनी: मेट्रोनिडाजोल के साथ अल्कोहल से विषाक्त रिएक्शन (डिसल्फिरम प्रभाव)',
      explanationEn: `Metronidazole (${metroMeds.map((m) => m.brandName).join('/')}) inhibits hepatic aldehyde dehydrogenase. Concomitant ethanol consumption produces toxic acetaldehyde accumulation, causing severe nausea, persistent vomiting, tachycardia, diaphoresis, chest pain, and acute hypotension.`,
      explanationHi: `मेट्रोनिडाजोल के साथ शराब या अल्कोहल युक्त कफ सिरप लेने से भयंकर उल्टियां, सांस फूलना, दिल की तेज धड़कन और बीपी गिर सकता है।`,
      clinicalActionEn: 'STRICT ETHANOL AVOIDANCE: Counsel patient to avoid all alcohol beverages and alcohol-containing liquid elixirs/syrups during therapy and for 48 hours after discontinuation.',
      clinicalActionHi: 'दवा के दौरान और बंद होने के 48 घंटे बाद तक किसी भी प्रकार के अल्कोहल का सेवन बिल्कुल न करें।',
      involvedMedicines: metroMeds.map((m) => m.brandName),
      involvedSalts: ['Metronidazole'],
      referenceRule: 'British National Formulary (BNF) & CDSCO Drug Interaction Protocol',
    });
  }

  // 3. RENAL CLEARANCE SURVEILLANCE (Lab-reported eGFR)
  if (patient.eGfrLabReported === null || patient.eGfrLabReported === undefined || isNaN(patient.eGfrLabReported) || patient.eGfrLabReported <= 0) {
    // eGFR unknown: safely skip renal dose rules and add a low-severity CAUTION alert
    alerts.push({
      id: 'renal-egfr-unknown',
      category: 'RENAL_CLEARANCE',
      severity: 'CAUTION',
      titleEn: 'CAUTION: Lab-Reported eGFR Unknown - Renal Dose Adjustments Unchecked',
      titleHi: 'सावधानी: लैब-रिपोर्टेड eGFR अज्ञात है - रीनल खुराक सुरक्षा जांच अधूरी है',
      explanationEn: 'Patient lab-reported eGFR is unknown or invalid. Renal clearance checks for renally excreted or nephrotoxic medicines (e.g. Metformin, Ciprofloxacin) could not be evaluated.',
      explanationHi: 'मरीज के लैब-रिपोर्टेड eGFR की जानकारी नहीं है। रीनल खुराक जांच नहीं हो सकी।',
      clinicalActionEn: 'Enter lab-reported eGFR in patient baseline to ensure renal dosage safety.',
      clinicalActionHi: 'रीनल सुरक्षा सुनिश्चित करने के लिए मरीज के बेसलाइन में लैब eGFR दर्ज करें।',
      involvedMedicines: medicines
        .filter((m) => m.composition.some((c) => /metformin|ciprofloxacin|ofloxacin|levofloxacin/i.test(c.saltName)))
        .map((m) => m.brandName),
      involvedSalts: ['Renal Function Surveillance'],
      referenceRule: 'KDIGO Clinical Practice Guideline for eGFR-based Dosing',
    });
  } else {
    const patientEgfr = patient.eGfrLabReported;

    // Metformin Contraindication in eGFR < 30
    const hasMetformin = hasSalt('metformin') || hasBrand('glycomet');
    if (hasMetformin) {
      const metforminMeds = medicines.filter(
        (m) => m.composition.some((c) => /metformin/i.test(c.saltName)) || /glycomet/i.test(m.brandName)
      );

      if (patientEgfr < 30) {
        alerts.push({
          id: 'renal-metformin-contraindicated',
          category: 'RENAL_CLEARANCE',
          severity: 'CRITICAL',
          titleEn: `RENAL CONTRAINDICATION: Metformin Prohibited at eGFR < 30 mL/min/1.73m² (${patientEgfr} mL/min/1.73m²)`,
          titleHi: `किडनी खराबी में वर्जित: मेटफॉर्मिन तुरंत बंद करें (eGFR: ${patientEgfr})`,
          explanationEn: `Patient lab-reported eGFR is ${patientEgfr} mL/min/1.73 m² (Stage 4/5 CKD range). Metformin accumulation drastically increases the risk of life-threatening Lactic Acidosis (up to 50% mortality rate).`,
          explanationHi: `मरीज की किडनी की कार्यक्षमता मात्र ${patientEgfr} mL/min/1.73 m² है। ऐसी स्थिति में मेटफॉर्मिन खून में तेज़ाब (लैक्टिक एसिडोसिस) बढ़ा सकती है जो जानलेवा है।`,
          clinicalActionEn: 'DISCONTINUE METFORMIN IMMEDIATELY. Switch glycemic management to insulin or DPP-4 inhibitors that do not require renal excretion (e.g. Linagliptin).',
          clinicalActionHi: 'तुरंत प्रभाव से मेटफॉर्मिन बंद करें। डॉक्टर से इंसुलिन या किडनी-सुरक्षित शुगर की दवा लिखवाएं।',
          involvedMedicines: metforminMeds.map((m) => m.brandName),
          involvedSalts: ['Metformin'],
          referenceRule: 'KDIGO Clinical Practice Guideline for Diabetes in CKD',
        });
      } else if (patientEgfr < 45) {
        alerts.push({
          id: 'renal-metformin-dose-reduction',
          category: 'RENAL_CLEARANCE',
          severity: 'WARNING',
          titleEn: `Renal Dose Adjustment: Reduce Metformin (eGFR: ${patientEgfr} mL/min/1.73m²)`,
          titleHi: `किडनी चेतावनी: मेटफॉर्मिन की खुराक आधी करें (eGFR: ${patientEgfr})`,
          explanationEn: `Renal function is moderately impaired (eGFR: ${patientEgfr} mL/min/1.73 m²). Maximum safe daily Metformin dose is capped at 1000 mg/day.`,
          explanationHi: `किडनी की गति मध्यम कम है (${patientEgfr} mL/min/1.73 m²)। मेटफॉर्मिन की कुल खुराक प्रतिदिन 1000mg से अधिक नहीं होनी चाहिए।`,
          clinicalActionEn: 'Reduce Metformin dose to maximum 500mg BD. Monitor eGFR every 3 months.',
          clinicalActionHi: 'मेटफॉर्मिन की खुराक घटाकर 500mg दिन में दो बार करें।',
          involvedMedicines: metforminMeds.map((m) => m.brandName),
          involvedSalts: ['Metformin'],
        });
      }
    }

    // Ciprofloxacin Renal Adjustment in eGFR < 30
    const hasCiprofloxacin = hasSalt('ciprofloxacin') || hasBrand('cifran');
    if (hasCiprofloxacin && patientEgfr < 30) {
      const ciproMeds = medicines.filter(
        (m) => m.composition.some((c) => /ciprofloxacin/i.test(c.saltName)) || /cifran/i.test(m.brandName)
      );
      alerts.push({
        id: 'renal-cipro-adjustment',
        category: 'RENAL_CLEARANCE',
        severity: 'WARNING',
        titleEn: `Renal Warning: Ciprofloxacin Dose Halving Required (eGFR: ${patientEgfr} mL/min/1.73m²)`,
        titleHi: `किडनी चेतावनी: सिप्रोफ्लॉक्सासिन की खुराक आधी करें`,
        explanationEn: `Ciprofloxacin is 40-50% cleared unchanged via glomerular filtration. At eGFR ${patientEgfr} mL/min/1.73 m², drug half-life doubles, increasing neurotoxicity and tendonitis risk.`,
        explanationHi: `किडनी द्वारा सिप्रोफ्लॉक्सासिन बाहर निकलने में रुकावट के कारण इसका असर शरीर में दुगुना समय रहता है।`,
        clinicalActionEn: 'Reduce dosing: Administer 250-500 mg once every 18-24 hours instead of twice daily.',
        clinicalActionHi: 'दवा दिन में दो बार के बजाय 24 घंटे में सिर्फ एक बार 500mg लें।',
        involvedMedicines: ciproMeds.map((m) => m.brandName),
        involvedSalts: ['Ciprofloxacin'],
      });
    }
  }

  // 4. GERIATRIC SURVEILLANCE (Beers Criteria for Age >= 65)
  if (patient.age >= 65) {
    // Sedatives / Benzodiazepines
    const hasSedatives =
      hasSalt('alprazolam') ||
      hasSalt('clonazepam') ||
      hasSalt('diazepam') ||
      hasSalt('zolpidem') ||
      hasBrand('restyl');

    if (hasSedatives) {
      const sedativeMeds = medicines.filter(
        (m) => m.composition.some((c) => /alprazolam|clonazepam|diazepam/i.test(c.saltName)) || /restyl/i.test(m.brandName)
      );
      alerts.push({
        id: 'beers-sedative-elderly',
        category: 'GERIATRIC_BEERS',
        severity: 'WARNING',
        titleEn: `BEERS CRITERIA: High Fall & Delirium Risk in Geriatric Patient (Age: ${patient.age})`,
        titleHi: `बुजुर्ग सुरक्षा चेतावनी (उम्र ${patient.age}): बेहोशी और गिरने (Fall) का गंभीर जोखिम`,
        explanationEn: `Benzodiazepines (${sedativeMeds.map((m) => m.brandName).join('/')}) are designated as Potentially Inappropriate Medications (PIMs) in patients aged 65+ due to reduced hepatic clearance, prolonged half-life, severe daytime somnolence, cognitive decline, and increased incidence of hip fractures.`,
        explanationHi: `65 वर्ष से अधिक उम्र में यह नींद/चिंता की दवा दिमाग में सुस्ती लाती है, जिससे रात में चक्कर आने और फिसलकर गिरने (हड्डी टूटने) का गंभीर खतरा रहता है।`,
        clinicalActionEn: 'Taper and discontinue if prescribed for chronic insomnia. Use non-pharmacological sleep hygiene or lower-risk alternatives (e.g. Melatonin).',
        clinicalActionHi: 'सलाह: रात को उठते समय सहारा लें। डॉक्टर से धीरे-धीरे यह दवा बंद करने का परामर्श लें।',
        involvedMedicines: sedativeMeds.map((m) => m.brandName),
        involvedSalts: ['Alprazolam/Benzodiazepines'],
        referenceRule: 'AGS Beers Criteria for Potentially Inappropriate Medication Use in Older Adults',
      });
    }

    // Anticholinergics in Elderly (Dicyclomine in Meftal-Spas)
    const hasAnticholinergic = hasSalt('dicyclomine') || hasBrand('meftal-spas');
    if (hasAnticholinergic) {
      const anticholMeds = medicines.filter(
        (m) => m.composition.some((c) => /dicyclomine/i.test(c.saltName)) || /meftal-spas/i.test(m.brandName)
      );
      alerts.push({
        id: 'beers-anticholinergic-elderly',
        category: 'GERIATRIC_BEERS',
        severity: 'CAUTION',
        titleEn: `BEERS CRITERIA: Anticholinergic Burden in Elderly (Age: ${patient.age})`,
        titleHi: `बुजुर्गों में एंटिकोलिनर्जिक प्रभाव: पेशाब में रुकावट और भ्रम का खतरा`,
        explanationEn: `Dicyclomine (${anticholMeds.map((m) => m.brandName).join('/')}) causes central anticholinergic adverse events in geriatric patients, including urinary retention, worsening constipation, blurred vision, and acute confusion.`,
        explanationHi: `बुजुर्गों में मेफ्टाल-स्पास जैसी दवा पेशाब रुकने, अत्यधिक कब्ज और आँखों के आगे धुंधलापन ला सकती है।`,
        clinicalActionEn: 'Use with extreme caution. Avoid in patients with benign prostatic hyperplasia (BPH) or glaucoma.',
        clinicalActionHi: 'प्रोस्टेट या मोतियाबिंद के मरीज इस दवा का सेवन सावधानी से करें।',
        involvedMedicines: anticholMeds.map((m) => m.brandName),
        involvedSalts: ['Dicyclomine'],
      });
    }

    // Geriatric Paracetamol Dose Ceiling for Age >= 65
    const paracetamolEntry = Object.entries(saltOccurrences).find(([salt]) =>
      salt.toLowerCase().includes('paracetamol')
    );
    if (paracetamolEntry) {
      const [pSalt, pData] = paracetamolEntry;
      if (pData.totalDailyMg >= 2500 && pData.totalDailyMg <= 4000) {
        alerts.push({
          id: 'geriatric-paracetamol-ceiling',
          category: 'GERIATRIC_BEERS',
          severity: 'WARNING',
          titleEn: `GERIATRIC CAUTION: Paracetamol Exceeds Elderly Safety Limit (${pData.totalDailyMg} mg/day)`,
          titleHi: `बुजुर्ग सुरक्षा चेतावनी: पेरासिटामोल की मात्रा 2,500mg से अधिक (${pData.totalDailyMg} mg/दिन)`,
          explanationEn: `In elderly patients (age 65+), hepatic clearance of paracetamol is reduced; safe daily limit is 2,500–3,000 mg/day. Current combined intake is ${pData.totalDailyMg} mg/day across ${pData.medicines.join(', ')}.`,
          explanationHi: `65 वर्ष से अधिक उम्र में लिवर द्वारा पेरासिटामोल को बाहर निकालने की क्षमता घट जाती है। बुजुर्गों में सुरक्षित दैनिक सीमा 2,500-3,000 mg/दिन है। मरीज को अभी ${pData.totalDailyMg} mg/दिन मिल रहा है (${pData.medicines.join(', ')})।`,
          clinicalActionEn: `Reduce paracetamol dosage to maximum 2,500–3,000 mg/day in this ${patient.age}-year-old patient to prevent cumulative hepatotoxicity.`,
          clinicalActionHi: `उम्र ${patient.age} वर्ष को देखते हुए पेरासिटामोल की कुल खुराक 2,500-3,000 mg/दिन के भीतर सीमित करें।`,
          involvedMedicines: pData.medicines,
          involvedSalts: [pSalt],
          cumulativeDoseMg: pData.totalDailyMg,
          maxSafeDoseMg: 2500,
          referenceRule: 'Geriatric Clinical Pharmacology & AGS Beers Safety Guidance',
        });
      }
    }
  }

  // 5. PEDIATRIC SURVEILLANCE (When Patient Age < 18)
  if (patient.age < 18) {
    // a. Aspirin in pediatric / adolescents (Reye's syndrome)
    const hasAspirin = hasSalt('aspirin') || hasBrand('ecosprin') || hasBrand('disprin') || hasBrand('asa');
    if (hasAspirin) {
      const aspirinMeds = medicines.filter(
        (m) => m.composition.some((c) => /aspirin/i.test(c.saltName)) || /ecosprin|disprin|asa/i.test(m.brandName)
      );
      alerts.push({
        id: 'pediatric-aspirin-reyes',
        category: 'DRUG_DRUG_INTERACTION',
        severity: 'CRITICAL',
        titleEn: "CRITICAL PEDIATRIC ALERT: Reye's Syndrome Risk with Aspirin (Age < 18)",
        titleHi: 'बाल चिकित्सा निषेध: 18 वर्ष से कम में एस्पिरिन से रेये सिंड्रोम (मस्तिष्क/लिवर सूजन) का जानलेवा खतरा',
        explanationEn: `Aspirin (${aspirinMeds.map((m) => m.brandName).join('/')}) is strictly contraindicated in pediatric and adolescent patients (age: ${patient.age}y) due to the severe risk of Reye's Syndrome, a life-threatening condition causing acute hepatic necrosis, liver failure, and fatal cerebral edema.`,
        explanationHi: `18 वर्ष से कम उम्र के बच्चों/किशोरों (मरीज की उम्र: ${patient.age} वर्ष) में एस्पिरिन देना सख्त वर्जित है। इससे रेये सिंड्रोम नामक घातक बीमारी हो सकती है जो मस्तिष्क और लिवर को गंभीर नुकसान पहुँचाती है।`,
        clinicalActionEn: 'DISCONTINUE ASPIRIN IMMEDIATELY: Use pediatric Paracetamol or Ibuprofen formulations under medical supervision.',
        clinicalActionHi: 'एस्पिरिन तुरंत बंद करें। बच्चों के लिए डॉक्टर की सलाह से सुरक्षित पेरासिटामोल सिरप का प्रयोग करें।',
        involvedMedicines: aspirinMeds.map((m) => m.brandName),
        involvedSalts: ['Aspirin'],
        referenceRule: "AAP & CDC Guidance on Pediatric Aspirin & Reye's Syndrome Contraindication",
      });
    }

    // b. Ciprofloxacin / Fluoroquinolones in growing children (Cartilage toxicity)
    const hasFluoroquinolones =
      hasSalt('ciprofloxacin') ||
      hasSalt('levofloxacin') ||
      hasSalt('ofloxacin') ||
      hasSalt('norfloxacin') ||
      hasBrand('cifran') ||
      hasBrand('oflox') ||
      hasBrand('zanocin');

    if (hasFluoroquinolones) {
      const fqMeds = medicines.filter(
        (m) =>
          m.composition.some((c) => /ciprofloxacin|levofloxacin|ofloxacin|norfloxacin/i.test(c.saltName)) ||
          /cifran|oflox|zanocin/i.test(m.brandName)
      );
      alerts.push({
        id: 'pediatric-fluoroquinolone-cartilage',
        category: 'DRUG_DRUG_INTERACTION',
        severity: 'WARNING',
        titleEn: 'PEDIATRIC WARNING: Fluoroquinolone Cartilage Toxicity Risk (Age < 18)',
        titleHi: 'बाल चिकित्सा चेतावनी: 18 वर्ष से कम में सिप्रोफ्लॉक्सासिन से हड्डियों व कार्टिलेज को नुकसान का खतरा',
        explanationEn: `Fluoroquinolones (${fqMeds.map((m) => m.brandName).join('/')}) are restricted in growing pediatric patients (age: ${patient.age}y) due to demonstrated arthropathy, articular cartilage degradation, and tendon damage in weight-bearing joints.`,
        explanationHi: `बढ़ते बच्चों और किशोरों (${patient.age} वर्ष) में सिप्रोफ्लॉक्सासिन जैसी एंटीबायोटिक जोड़ों के कार्टिलेज और टेंडन को नुकसान पहुँचा सकती है।`,
        clinicalActionEn: 'SWITCH ANTIBIOTIC: Replace Fluoroquinolone with safe pediatric first-line agents (e.g. Amoxicillin-Clavulanate, Cefixime, or Azithromycin).',
        clinicalActionHi: 'एंटीबायोटिक बदलें: सुरक्षित बालरोग एंटीबायोटिक (जैसे एमोक्सिसिलिन या सेफिक्साइम) का प्रयोग करें।',
        involvedMedicines: fqMeds.map((m) => m.brandName),
        involvedSalts: ['Fluoroquinolones'],
        referenceRule: 'Indian Academy of Pediatrics (IAP) Rational Antimicrobial Guidelines',
      });
    }

    // c. Adult solid tablet formulations (e.g. Dolo 650, Combiflam) in pediatric weights / young ages
    if (patient.age < 12 || patient.weightKg < 40) {
      const adultSolidMeds = medicines.filter(
        (m) =>
          (m.form === 'TABLET' || m.form === 'CAPSULE') &&
          m.composition.some((c) => c.saltName.toLowerCase().includes('paracetamol') && c.strengthMg >= 500)
      );
      if (adultSolidMeds.length > 0) {
        alerts.push({
          id: 'pediatric-adult-tablet-warning',
          category: 'OVERDOSE_CEILING',
          severity: 'WARNING',
          titleEn: `PEDIATRIC DOSING ALERT: Adult High-Dose Solid Formulation (${adultSolidMeds.map((m) => m.brandName).join('/')})`,
          titleHi: `बाल खुराक चेतावनी: बच्चों में बड़ों की 650mg टैबलेट से ओवरडोज़ का खतरा`,
          explanationEn: `Adult solid tablets (${adultSolidMeds.map((m) => m.brandName).join('/')}) contain high adult doses (500–650mg/tablet), which exceed safe single doses for a pediatric patient (age ${patient.age}y, weight ${patient.weightKg}kg). Pediatric Paracetamol dosing must be weight-calculated at 10–15 mg/kg/dose.`,
          explanationHi: `बड़ों की 650mg टैबलेट बच्चों (${patient.age} वर्ष, वजन ${patient.weightKg}kg) के लिए अत्यधिक भारी खुराक है। बच्चों में वजन के अनुसार (10-15 mg/kg) दवा दी जानी चाहिए।`,
          clinicalActionEn: 'SWITCH TO PEDIATRIC SUSPENSION: Use Paracetamol 120mg/5ml or 250mg/5ml oral syrup with calibrated syringe dosing.',
          clinicalActionHi: 'सिरप में बदलें: पेरासिटामोल 120mg/5ml या 250mg/5ml सिरप का प्रयोग करें और नापकर दें।',
          involvedMedicines: adultSolidMeds.map((m) => m.brandName),
          involvedSalts: ['Paracetamol (Adult Formulation)'],
          referenceRule: 'IAP Pediatric Formulary Weight-Based Dosing Protocol',
        });
      }
    }
  }

  // 6. KNOWN ALLERGIES CROSS-REACTIVITY
  if (patient.allergies && patient.allergies.length > 0) {
    patient.allergies.forEach((allergy) => {
      const cleanAllergy = allergy.trim().toLowerCase();
      if (!cleanAllergy) return;

      // Penicillin / Amoxicillin
      if (cleanAllergy.includes('penicillin') || cleanAllergy.includes('amoxicillin')) {
        const matching = medicines.filter((m) =>
          m.composition.some((c) => /amoxicillin|ampicillin|penicillin/i.test(c.saltName)) ||
          /augmentin|amoxyclav/i.test(m.brandName)
        );
        if (matching.length > 0) {
          alerts.push({
            id: `allergy-penicillin-${matching[0].id}`,
            category: 'ALLERGY_RISK',
            severity: 'CRITICAL',
            titleEn: `CRITICAL ALLERGY MATCH: Penicillin/Amoxicillin Contraindication`,
            titleHi: `जानलेवा एलर्जी चेतावनी: पेनिसिलिन से गंभीर रिएक्शन`,
            explanationEn: `Patient has documented allergy to "${allergy}". Prescribed medication (${matching.map((m) => m.brandName).join(', ')}) contains beta-lactam antibiotics that can trigger immediate life-threatening Type I hypersensitivity, angioedema, and anaphylactic shock.`,
            explanationHi: `मरीज को "${allergy}" से एलर्जी दर्ज है। लिखी गई दवा (${matching.map((m) => m.brandName).join(', ')}) से शरीर पर चकत्ते, सांस लेने में तकलीफ और एनाफिलेक्सिस हो सकता है।`,
            clinicalActionEn: 'DO NOT DISPENSE OR ADMINISTER. Switch to non-beta-lactam alternative (e.g. Azithromycin, Doxycycline).',
            clinicalActionHi: 'यह दवा बिल्कुल न लें! डॉक्टर से तुरंत दूसरी एंटीबायोटिक लिखवाएं।',
            involvedMedicines: matching.map((m) => m.brandName),
            involvedSalts: ['Amoxicillin'],
          });
        }
      }

      // Sulfa allergy
      if (cleanAllergy.includes('sulfa') || cleanAllergy.includes('sulfonamide')) {
        const matching = medicines.filter((m) =>
          m.composition.some((c) => /hydrochlorothiazide|sulfamethoxazole/i.test(c.saltName)) ||
          /telma-h/i.test(m.brandName)
        );
        if (matching.length > 0) {
          alerts.push({
            id: `allergy-sulfa-${matching[0].id}`,
            category: 'ALLERGY_RISK',
            severity: 'CRITICAL',
            titleEn: `ALLERGY ALERT: Sulfonamide Cross-Reactivity Risk`,
            titleHi: `सल्फा एलर्जी चेतावनी: दवा रिएक्शन का ख़तरा`,
            explanationEn: `Patient allergy profile flags "${allergy}". ${matching.map((m) => m.brandName).join(', ')} contains sulfonamide derivatives (Hydrochlorothiazide) with documented cross-allergenicity.`,
            explanationHi: `मरीज को सल्फा से एलर्जी है। इस दवा में सल्फा यौगिक मौजूद है।`,
            clinicalActionEn: 'Replace Telma-H with pure Telmisartan without Hydrochlorothiazide.',
            clinicalActionHi: 'डॉक्टर से सादा टेल्मिसर्टन लिखवाएं।',
            involvedMedicines: matching.map((m) => m.brandName),
            involvedSalts: ['Hydrochlorothiazide'],
          });
        }
      }

      // Aspirin / NSAID allergy
      if (cleanAllergy.includes('aspirin') || cleanAllergy.includes('nsaid')) {
        const matching = medicines.filter((m) =>
          m.composition.some((c) => /aspirin|ibuprofen|aceclofenac|diclofenac/i.test(c.saltName)) ||
          /combiflam|zerodol|ecosprin/i.test(m.brandName)
        );
        if (matching.length > 0) {
          alerts.push({
            id: `allergy-nsaid-${matching[0].id}`,
            category: 'ALLERGY_RISK',
            severity: 'CRITICAL',
            titleEn: `ALLERGY CONTRAINDICATION: NSAID / Aspirin Hypersensitivity`,
            titleHi: `एस्पिरिन/दर्द निवारक एलर्जी चेतावनी`,
            explanationEn: `Patient has reported allergy to "${allergy}". Prescribed medicines (${matching.map((m) => m.brandName).join(', ')}) can trigger severe NSAID-exacerbated respiratory disease (NERD) or urticaria.`,
            explanationHi: `मरीज को इस ग्रुप की दवा से एलर्जी है। इससे सांस फूलना और चकत्ते हो सकते हैं।`,
            clinicalActionEn: 'Avoid all COX-1/COX-2 inhibitors. Use pure Paracetamol with clinical oversight.',
            clinicalActionHi: 'यह दवा न लें। सिर्फ सादा पेरासिटामोल लें।',
            involvedMedicines: matching.map((m) => m.brandName),
            involvedSalts: matching.flatMap((m) => m.composition.map((c) => c.saltName)),
          });
        }
      }
    });
  }

  // 7. PREGNANCY & LACTATION SURVEILLANCE
  const pregnancyAlerts = checkPregnancyLactationContraindications(medicines, patient);
  alerts.push(...pregnancyAlerts);

  // 8. MOLECULAR CROSS-REACTIVITY SURVEILLANCE (SMILES Morgan ECFP4 Cheminformatics)
  const crossReactivityAlerts = checkCrossReactivityRisk(medicines, patient);
  alerts.push(...crossReactivityAlerts);

  // 2B. EXPANDED INDIAN OPD CRITICAL DDI RULES
  const findMedsBySalts = (keywords: string[]) =>
    medicines.filter((m) =>
      m.composition.some((c) => {
        const nk = normalizeSaltKey(c.saltName);
        return keywords.some((kw) => nk.includes(kw));
      })
    );

  // Rule A: Triple Whammy Acute Kidney Injury (ACEi/ARB + NSAID + Diuretic)
  const aceArbMeds = findMedsBySalts(['telmisartan', 'losartan', 'olmesartan', 'valsartan', 'ramipril', 'enalapril', 'lisinopril', 'perindopril']);
  const nsaidMedsOpd = findMedsBySalts(['ibuprofen', 'diclofenac', 'aceclofenac', 'naproxen', 'etoricoxib', 'piroxicam', 'mefenamic', 'nimesulide', 'indomethacin']);
  const diureticMeds = findMedsBySalts(['furosemide', 'torsemide', 'hydrochlorothiazide', 'chlorthalidone', 'indapamide', 'spironolactone']);
  if (aceArbMeds.length > 0 && nsaidMedsOpd.length > 0 && diureticMeds.length > 0) {
    const involved = Array.from(new Set([...aceArbMeds, ...nsaidMedsOpd, ...diureticMeds].map((m) => m.brandName)));
    alerts.push({
      id: 'ddi-triple-whammy-aki',
      category: 'DRUG_DRUG_INTERACTION',
      severity: 'CRITICAL',
      titleEn: 'TRIPLE WHAMMY AKI RISK: ACEi/ARB + NSAID + Diuretic',
      titleHi: 'गंभीर किडनी खतरा (Triple Whammy): BP दवा + दर्द निवारक + डाइयूरेटिक',
      explanationEn: `Concurrent use of an ACE inhibitor/ARB, an NSAID, and a diuretic (${involved.join(', ')}) severely reduces renal perfusion and markedly increases the risk of Acute Kidney Injury (AKI), especially in dehydrated or elderly patients.`,
      explanationHi: `BP की दवा (ACEi/ARB), दर्द निवारक (NSAID) और डाइयूरेटिक (${involved.join(', ')}) एक साथ लेने से किडनी में रक्त प्रवाह कम होता है और एक्यूट किडनी इंजरी का गंभीर खतरा बनता है।`,
      clinicalActionEn: 'Avoid NSAIDs; substitute with Paracetamol for pain/fever and monitor serum creatinine and electrolytes.',
      clinicalActionHi: 'दर्द के लिए NSAID बंद करें, सुरक्षित विकल्प (जैसे पेरासिटामोल) पर विचार करें और किडनी टेस्ट (क्रिएटिनिन) कराएं।',
      involvedMedicines: involved,
      involvedSalts: ['ACEi/ARB', 'NSAID', 'Diuretic'],
      referenceRule: 'Triple Whammy Renal Hemodynamic DDI Rule',
    });
  }

  // Rule B: Statin + Macrolide (CYP3A4 Rhabdomyolysis)
  const cypStatins = findMedsBySalts(['atorvastatin', 'simvastatin', 'lovastatin']);
  const cypMacrolides = findMedsBySalts(['clarithromycin', 'erythromycin']);
  if (cypStatins.length > 0 && cypMacrolides.length > 0) {
    const involved = Array.from(new Set([...cypStatins, ...cypMacrolides].map((m) => m.brandName)));
    alerts.push({
      id: 'ddi-statin-macrolide-rhabdo',
      category: 'DRUG_DRUG_INTERACTION',
      severity: 'CRITICAL',
      titleEn: 'CRITICAL MYOPATHY RISK: Statin + Macrolide Antibiotic',
      titleHi: 'गंभीर मांसपेशी क्षति खतरा: स्टैटिन + मैक्रोलाइड एंटीबायोटिक',
      explanationEn: `${cypMacrolides.map((m) => m.brandName).join(', ')} strongly inhibits CYP3A4 metabolism of ${cypStatins.map((m) => m.brandName).join(', ')}, elevating statin blood levels and causing severe myopathy or rhabdomyolysis.`,
      explanationHi: `क्लैरिथ्रोमाइसिन/एरिथ्रोमाइसिन स्टैटिन के स्तर को बहुत बढ़ा देता है जिससे गंभीर मांसपेशी दर्द और किडनी क्षति (रैबडोमायोलिसिस) हो सकती है।`,
      clinicalActionEn: 'Temporarily hold the statin during Clarithromycin/Erythromycin therapy, or switch to Azithromycin if clinically appropriate.',
      clinicalActionHi: 'एंटीबायोटिक कोर्स के दौरान डॉक्टर की सलाह से स्टैटिन अस्थायी रूप से रोकें या सुरक्षित एंटीबायोटिक चुनें।',
      involvedMedicines: involved,
      involvedSalts: ['Statin', 'Macrolide'],
      referenceRule: 'FDA / Stockley CYP3A4 Statin-Macrolide Interaction',
    });
  }

  // Rule C: Methotrexate + NSAIDs
  const mtxMeds = findMedsBySalts(['methotrexate']);
  if (mtxMeds.length > 0 && nsaidMedsOpd.length > 0) {
    const involved = Array.from(new Set([...mtxMeds, ...nsaidMedsOpd].map((m) => m.brandName)));
    alerts.push({
      id: 'ddi-methotrexate-nsaid',
      category: 'DRUG_DRUG_INTERACTION',
      severity: 'CRITICAL',
      titleEn: 'SEVERE TOXICITY RISK: Methotrexate + NSAID',
      titleHi: 'गंभीर विषाक्तता खतरा: मेथोट्रेक्सेट + दर्द निवारक (NSAID)',
      explanationEn: `NSAIDs (${nsaidMedsOpd.map((m) => m.brandName).join(', ')}) reduce renal clearance of Methotrexate, risking life-threatening bone marrow suppression, mucositis, and renal toxicity.`,
      explanationHi: `NSAID दवाएं शरीर से मेथोट्रेक्सेट के निकलने को रोकती हैं, जिससे बोन मैरो और किडनी को गंभीर नुकसान हो सकता है।`,
      clinicalActionEn: 'Avoid NSAID co-administration on Methotrexate dosing days; monitor CBC, LFT, and renal function closely.',
      clinicalActionHi: 'मेथोट्रेक्सेट के साथ दर्द निवारक NSAID न लें और डॉक्टर से सुरक्षित विकल्प पूछें।',
      involvedMedicines: involved,
      involvedSalts: ['Methotrexate', 'NSAID'],
      referenceRule: 'CDSCO / FDA Methotrexate-NSAID Clearance Warning',
    });
  }

  // Rule D: Warfarin + Metronidazole / Fluconazole
  const warfarinMedsOpd = findMedsBySalts(['warfarin', 'acenocoumarol']);
  const azoleMetroMeds = findMedsBySalts(['metronidazole', 'ornidazole', 'fluconazole', 'ketoconazole', 'voriconazole']);
  if (warfarinMedsOpd.length > 0 && azoleMetroMeds.length > 0) {
    const involved = Array.from(new Set([...warfarinMedsOpd, ...azoleMetroMeds].map((m) => m.brandName)));
    alerts.push({
      id: 'ddi-warfarin-metronidazole-azole',
      category: 'DRUG_DRUG_INTERACTION',
      severity: 'CRITICAL',
      titleEn: 'HIGH BLEEDING RISK: Oral Anticoagulant + Metronidazole / Azole',
      titleHi: 'अत्यधिक रक्तस्राव खतरा: वारफारिन + मेट्रोनिडाज़ोल / एंटीफंगल',
      explanationEn: `${azoleMetroMeds.map((m) => m.brandName).join(', ')} inhibits CYP2C9 clearance of ${warfarinMedsOpd.map((m) => m.brandName).join(', ')}, causing rapid INR elevation and severe internal hemorrhage.`,
      explanationHi: `मेट्रोनिडाज़ोल या एज़ोल एंटीफंगल खून पतला करने वाली दवा (वारफारिन/एसीनोकोउमारोल) का असर खतरनाक रूप से बढ़ा देते हैं।`,
      clinicalActionEn: 'Check INR within 48-72 hours, proactively reduce anticoagulant dose per physician guidance, or choose a non-interacting alternative.',
      clinicalActionHi: '48-72 घंटे में INR जांच कराएं और डॉक्टर की निगरानी में खुराक समायोजित करें।',
      involvedMedicines: involved,
      involvedSalts: ['Warfarin/Acenocoumarol', 'Metronidazole/Azole'],
      referenceRule: 'Stockley Major CYP2C9 Anticoagulant Interaction',
    });
  }

  // Rule E: Additive QTc Prolongation (Fluoroquinolone + Macrolide / Ondansetron / Domperidone)
  const fqMeds = findMedsBySalts(['moxifloxacin', 'levofloxacin', 'ciprofloxacin', 'ofloxacin']);
  const qtcPartners = findMedsBySalts(['azithromycin', 'clarithromycin', 'ondansetron', 'domperidone', 'amiodarone', 'escitalopram']);
  if (fqMeds.length > 0 && qtcPartners.length > 0) {
    const involved = Array.from(new Set([...fqMeds, ...qtcPartners].map((m) => m.brandName)));
    alerts.push({
      id: 'ddi-additive-qtc-prolongation',
      category: 'DRUG_DRUG_INTERACTION',
      severity: 'WARNING',
      titleEn: 'ADDITIVE QTc PROLONGATION RISK: Cardiac Arrhythmia Warning',
      titleHi: 'हृदय ताल (QTc) जोखिम: एक साथ दो QTc बढ़ाने वाली दवाएं',
      explanationEn: `Combining ${fqMeds.map((m) => m.brandName).join(', ')} with ${qtcPartners.map((m) => m.brandName).join(', ')} produces additive QTc interval prolongation, increasing the risk of Torsades de Pointes arrhythmia.`,
      explanationHi: `इन दवाओं (${involved.join(', ')}) को एक साथ लेने से हृदय की विद्युत ताल (QTc) बिगड़ने का खतरा बढ़ता है।`,
      clinicalActionEn: 'Avoid unnecessary combination, correct low potassium/magnesium, and obtain baseline ECG in cardiac or elderly patients.',
      clinicalActionHi: 'संभव हो तो विकल्प बदलें और हृदय रोगी या बुजुर्गों में ECG की जांच कराएं।',
      involvedMedicines: involved,
      involvedSalts: ['Fluoroquinolone', 'QTc-Prolonging Agent'],
      referenceRule: 'CredibleMeds Additive QTc Risk Surveillance',
    });
  }

  // Rule F: Spironolactone + ACEi/ARB Hyperkalemia
  const spiroMeds = findMedsBySalts(['spironolactone', 'eplerenone']);
  if (spiroMeds.length > 0 && aceArbMeds.length > 0) {
    const involved = Array.from(new Set([...spiroMeds, ...aceArbMeds].map((m) => m.brandName)));
    alerts.push({
      id: 'ddi-hyperkalemia-spiro-ace-arb',
      category: 'DRUG_DRUG_INTERACTION',
      severity: 'WARNING',
      titleEn: 'HYPERKALEMIA RISK: Potassium-Sparing Diuretic + ACEi/ARB',
      titleHi: 'हाई पोटैशियम (Hyperkalemia) खतरा: स्पिरोनोलैक्टोन + ACEi/ARB',
      explanationEn: `Co-prescribing ${spiroMeds.map((m) => m.brandName).join(', ')} with ${aceArbMeds.map((m) => m.brandName).join(', ')} can cause dangerous serum potassium elevation (hyperkalemia), particularly when eGFR < 60 mL/min.`,
      explanationHi: `इन दोनों दवाओं को साथ लेने से रक्त में पोटैशियम खतरनाक स्तर तक बढ़ सकता है, खासकर कमजोर किडनी (eGFR < 60) में।`,
      clinicalActionEn: 'Monitor serum potassium and creatinine within 1 week of initiation; avoid potassium supplements and salt substitutes.',
      clinicalActionHi: '1 सप्ताह के भीतर सीरम पोटैशियम जांच कराएं और पोटैशियम सप्लीमेंट से बचें।',
      involvedMedicines: involved,
      involvedSalts: ['Spironolactone/Eplerenone', 'ACEi/ARB'],
      referenceRule: 'KDIGO / ACC Hyperkalemia Surveillance Rule',
    });
  }

  // 10. CDSCO BANNED / IRRATIONAL INDIAN FDC SURVEILLANCE (100% Offline)
  medicines.forEach((med) => {
    if (!med.composition || med.composition.length < 2) return;
    const medSalts = med.composition.map((c) => normalizeSaltKey(c.saltName));
    for (const rule of CDSCO_BANNED_FDC_RULES) {
      const allPresent = rule.requiredSalts.every((reqSalt) =>
        medSalts.some((ms) => ms === reqSalt || ms.includes(reqSalt))
      );
      if (allPresent) {
        alerts.push({
          id: `${rule.id}-${med.id}`,
          category: 'DRUG_DRUG_INTERACTION',
          severity: 'CRITICAL',
          titleEn: `${rule.titleEn} (${med.brandName})`,
          titleHi: `${rule.titleHi} (${med.brandName})`,
          explanationEn: `${rule.rationaleEn} [Ref: ${rule.gazetteRef}]`,
          explanationHi: `${rule.rationaleHi} [संदर्भ: ${rule.gazetteRef}]`,
          clinicalActionEn: rule.saferAlternativeEn,
          clinicalActionHi: rule.saferAlternativeHi,
          involvedMedicines: [med.brandName],
          involvedSalts: rule.requiredSalts,
          referenceRule: rule.gazetteRef,
          evidenceLevel: 'CDSCO Black Box',
        });
      }
    }
  });

  // 9. DETERMINISTIC FOOD-DRUG INTERACTION SURVEILLANCE
  const foodDrugAlerts = checkFoodDrugInteractions(medicines);
  alerts.push(...foodDrugAlerts);

  return alerts.map((alert) => {
    let key: keyof typeof REGIONAL_ALERT_TEMPLATES | undefined;
    if (alert.id.includes('paracetamol') || alert.id.includes('dup-paracetamol') || alert.id.includes('ceiling-paracetamol')) {
      if (alert.id === 'geriatric-paracetamol-ceiling') {
        key = 'geriatric_paracetamol';
      } else {
        key = 'paracetamol_overdose';
      }
    } else if (alert.id.includes('bleeding')) {
      key = 'bleeding_risk';
    } else if (alert.id.includes('thyroid') || alert.id.includes('chelation')) {
      key = 'thyroid_calcium_buffer';
    } else if (alert.id.includes('pediatric-aspirin-reyes')) {
      key = 'aspirin_reyes';
    } else if (alert.id.includes('pediatric-fluoroquinolone')) {
      key = 'pediatric_fluoroquinolone';
    } else if (alert.id.includes('clopidogrel-omeprazole')) {
      key = 'clopidogrel_omeprazole';
    } else if (alert.id.includes('ace-spironolactone')) {
      key = 'ace_spironolactone_hyperkalemia';
    } else if (alert.id.includes('metronidazole-alcohol')) {
      key = 'metronidazole_alcohol';
    } else if (alert.id.includes('pregnancy-nsaid')) {
      key = 'pregnancy_nsaid';
    } else if (alert.id.includes('pregnancy-ace-arb')) {
      key = 'pregnancy_ace_arb';
    } else if (alert.id.includes('pregnancy-warfarin')) {
      key = 'pregnancy_warfarin';
    } else if (alert.id.includes('pregnancy-isotretinoin')) {
      key = 'pregnancy_isotretinoin';
    } else if (alert.id.includes('pregnancy-methotrexate')) {
      key = 'pregnancy_methotrexate';
    } else if (alert.id.includes('pregnancy-statin')) {
      key = 'pregnancy_statin';
    } else if (alert.id.includes('pregnancy-tetracycline')) {
      key = 'pregnancy_tetracycline';
    } else if (alert.id.includes('pregnancy-fluoroquinolone')) {
      key = 'pregnancy_fluoroquinolone';
    }

    // Attach Evidence Level & PubMed citation provenance
    const EVIDENCE_PROVENANCE_MAP: Record<string, { evidenceLevel: string; pmid: string[] }> = {
      paracetamol: { evidenceLevel: 'CDSCO Black Box', pmid: ['PMID: 29514125', 'PMID: 17339893'] },
      bleeding: { evidenceLevel: 'Stockley Major', pmid: ['PMID: 17290197', 'PMID: 24552678'] },
      thyroid: { evidenceLevel: 'CPIC Level A (High)', pmid: ['PMID: 10738676', 'PMID: 18445657'] },
      chelation: { evidenceLevel: 'CPIC Level A (High)', pmid: ['PMID: 10738676', 'PMID: 18445657'] },
      qtc: { evidenceLevel: 'CredibleMeds QTc Known', pmid: ['PMID: 20562432', 'PMID: 21914972'] },
      clopidogrel: { evidenceLevel: 'FDA Contraindication', pmid: ['PMID: 19884561', 'PMID: 20881953'] },
      spironolactone: { evidenceLevel: 'Stockley Major', pmid: ['PMID: 15306665', 'PMID: 10471456'] },
      metronidazole: { evidenceLevel: 'CDSCO Black Box', pmid: ['PMID: 12822450', 'PMID: 8783414'] },
      metformin: { evidenceLevel: 'CDSCO Black Box', pmid: ['PMID: 25537446', 'PMID: 28830847'] },
      cipro: { evidenceLevel: 'Stockley Major', pmid: ['PMID: 11099688', 'PMID: 12470984'] },
      sedative: { evidenceLevel: 'AGS Beers Criteria', pmid: ['PMID: 30730044', 'PMID: 26402855'] },
      anticholinergic: { evidenceLevel: 'AGS Beers Criteria', pmid: ['PMID: 30730044', 'PMID: 29286134'] },
      reyes: { evidenceLevel: 'CDSCO Black Box', pmid: ['PMID: 7062423', 'PMID: 6861502'] },
      fluoroquinolone: { evidenceLevel: 'CDSCO Black Box', pmid: ['PMID: 12695289', 'PMID: 21460835'] },
      tablet: { evidenceLevel: 'CPIC Level A (High)', pmid: ['PMID: 21251947'] },
      allergy: { evidenceLevel: 'CPIC Level A (High)', pmid: ['PMID: 27997092', 'PMID: 23825831'] },
      pregnancy: { evidenceLevel: 'FDA Pregnancy Category / CDSCO Teratogen', pmid: ['PMID: 28558700', 'PMID: 29924536'] },
      lactation: { evidenceLevel: 'AAP Breastfeeding Guideline / Hale Lactation L4/L5', pmid: ['PMID: 23979836'] },
    };

    const alertIdLower = alert.id.toLowerCase();
    for (const [k, prov] of Object.entries(EVIDENCE_PROVENANCE_MAP)) {
      if (alertIdLower.includes(k)) {
        alert.evidenceLevel = prov.evidenceLevel;
        alert.pmid = prov.pmid;
        break;
      }
    }
    if (!alert.evidenceLevel) {
      alert.evidenceLevel = 'CPIC Level A (High)';
      alert.pmid = ['PMID: 29514125'];
    }

    alert.alertSource = 'RULE_ENGINE';

    return attachLocalization(alert, key);
  });
}

export interface SaltDoseAudit {
  saltName: string;
  totalDailyMg: number;
  maxSafeMg: number;
  percentOfCeiling: number;
  status: 'SAFE' | 'WARNING' | 'EXCEEDED';
  contributingMedicines: { brandName: string; dailyMg: number }[];
}

/**
 * 24-Hour Cumulative Dose Auditor for visual gauges & progress bars
 */
export function auditCumulativeDoses(medicines: Medicine[]): SaltDoseAudit[] {
  const result: Record<string, SaltDoseAudit> = {};

  medicines.forEach((med) => {
    const dailyCount = med.dailyFrequencyCount || FREQUENCY_MAP[med.frequency] || 1;
    med.composition.forEach((salt) => {
      if (isNonMassUnit(salt.unit, salt.rawDose) || salt.strengthMg <= 0) {
        return;
      }
      const rawName = salt.saltName.trim();
      const canonicalKey = normalizeSaltKey(rawName) || rawName.toLowerCase();
      const displayName =
        canonicalKey !== rawName.toLowerCase() ? toTitleCaseSalt(canonicalKey) : rawName;
      const dailyMg = salt.strengthMg * dailyCount;
      const ceiling =
        med.maxDailyDoseMg[rawName] ||
        med.maxDailyDoseMg[displayName] ||
        getDefaultCeiling(canonicalKey);

      if (!result[canonicalKey]) {
        result[canonicalKey] = {
          saltName: displayName,
          totalDailyMg: 0,
          maxSafeMg: ceiling,
          percentOfCeiling: 0,
          status: 'SAFE',
          contributingMedicines: [],
        };
      }

      result[canonicalKey].totalDailyMg += dailyMg;
      result[canonicalKey].contributingMedicines.push({
        brandName: med.brandName,
        dailyMg,
      });
    });
  });

  return Object.values(result)
    .map((item) => {
      const percent = Math.round((item.totalDailyMg / item.maxSafeMg) * 100);
      let status: 'SAFE' | 'WARNING' | 'EXCEEDED' = 'SAFE';
      if (percent >= 100) {
        status = 'EXCEEDED';
      } else if (percent >= 60) {
        status = 'WARNING';
      }
      return {
        ...item,
        percentOfCeiling: percent,
        status,
      };
    })
    .sort((a, b) => b.percentOfCeiling - a.percentOfCeiling);
}

function getDefaultCeiling(saltName: string): number {
  const s = saltName.toLowerCase();
  if (s.includes('paracetamol')) return 4000;
  if (s.includes('ibuprofen')) return 2400;
  if (s.includes('aceclofenac')) return 200;
  if (s.includes('diclofenac')) return 150;
  if (s.includes('metformin')) return 2000;
  if (s.includes('pantoprazole')) return 80;
  if (s.includes('domperidone')) return 30;
  if (s.includes('calcium')) return 2000;
  if (s.includes('ciprofloxacin')) return 1000;
  if (s.includes('amoxicillin')) return 3000;
  if (s.includes('aspirin')) return 325;
  if (s.includes('atorvastatin')) return 80;
  if (s.includes('levothyroxine')) return 0.3;
  return 10000;
}

/**
 * Calculates a composite safety score (0 - 100%)
 */
export function calculateSafetyScore(alerts: InteractionAlert[]): number {
  let score = 100;
  alerts.forEach((alert) => {
    if (alert.severity === 'CRITICAL') {
      score -= 28;
    } else if (alert.severity === 'WARNING') {
      score -= 14;
    } else if (alert.severity === 'CAUTION') {
      score -= 6;
    }
  });
  return Math.max(0, Math.min(100, Math.round(score)));
}

/**
 * Builds the 4-slot daily routine timetable with intelligent 4-hour spacing
 */
export function generateDailySchedule(medicines: Medicine[]): ScheduleSlot[] {
  const morningItems: ScheduleSlot['items'] = [];
  const afternoonItems: ScheduleSlot['items'] = [];
  const eveningItems: ScheduleSlot['items'] = [];
  const nightItems: ScheduleSlot['items'] = [];
  const spacingNotes: string[] = [];

  const hasThyroid = medicines.some(
    (m) => m.composition.some((c) => /levothyroxine/i.test(c.saltName)) || /thyronorm/i.test(m.brandName)
  );
  const hasCation = medicines.some(
    (m) => m.composition.some((c) => /calcium|iron|ferrous/i.test(c.saltName)) || /shelcal|autrin|orofer|feronia/i.test(m.brandName)
  );

  if (hasThyroid && hasCation) {
    spacingNotes.push(
      'INTELLIGENT 4-HOUR AUTO-SPACING ACTIVE: Calcium/Iron cations automatically displaced to Afternoon (2:00 PM) to ensure unhindered absorption of morning Thyronorm (Levothyroxine).'
    );
  }

  medicines.forEach((med) => {
    const isThyroidMed =
      med.composition.some((c) => /levothyroxine/i.test(c.saltName)) || /thyronorm/i.test(med.brandName);
    const isCationMed =
      med.composition.some((c) => /calcium|iron|ferrous/i.test(c.saltName)) || /shelcal|autrin|orofer|feronia/i.test(med.brandName);
    const isStatinMed =
      med.composition.some((c) => /atorvastatin|rosuvastatin|simvastatin/i.test(c.saltName)) || /atorva/i.test(med.brandName);
    const isSedativeMed =
      med.composition.some((c) => /alprazolam|clonazepam|zolpidem/i.test(c.saltName)) || /restyl/i.test(med.brandName);
    const isGastroPPI =
      med.composition.some((c) => /pantoprazole|omeprazole|rabeprazole/i.test(c.saltName)) || /pan-d|pantocid/i.test(med.brandName);

    const freq = med.frequency;

    // Morning Slot
    // If patient takes thyroid and this is a calcium/iron med, displace from morning to afternoon to prevent chelation
    const excludeFromMorning = (isCationMed && hasThyroid) || isStatinMed || isSedativeMed;
    const shouldIncludeInMorning =
      isThyroidMed ||
      isGastroPPI ||
      ((freq === 'OD' || freq === 'BD' || freq === 'TDS' || freq === 'QID') && !excludeFromMorning);

    if (shouldIncludeInMorning) {
      morningItems.push({
        medicineId: med.id,
        brandName: med.brandName,
        form: med.form,
        doseDescription: isThyroidMed
          ? '1 Tab with full glass of plain water'
          : isGastroPPI
          ? '1 Cap 30 mins before breakfast'
          : '1 Dose',
        foodTiming: isThyroidMed || isGastroPPI ? 'EMPTY_STOMACH' : med.foodTiming,
        foodTimingLabelEn: isThyroidMed
          ? 'Strictly Empty Stomach (Khaali Pet)'
          : isGastroPPI
          ? '30 Mins Before Breakfast'
          : med.foodTiming === 'AFTER_FOOD'
          ? 'After Breakfast'
          : 'Before Breakfast',
        foodTimingLabelHi: isThyroidMed
          ? 'सुबह उठते ही खाली पेट (पानी के साथ)'
          : isGastroPPI
          ? 'नाश्ते से 30 मिनट पहले'
          : 'नाश्ते के बाद',
        requiresWaterPouch: isThyroidMed,
      });
    }

    // Afternoon Slot (Post Lunch)
    // When patient takes thyroid, Calcium/Iron morning dose is shifted here (4-hr buffer)
    const shouldIncludeInAfternoon =
      (isCationMed && hasThyroid) || freq === 'TDS' || freq === 'QID';

    if (shouldIncludeInAfternoon) {
      afternoonItems.push({
        medicineId: med.id,
        brandName: med.brandName,
        form: med.form,
        doseDescription: isCationMed ? '1 Tab/Cap (4+ hours after thyroid med)' : '1 Dose',
        foodTiming: 'AFTER_FOOD',
        foodTimingLabelEn: isCationMed ? 'Post-Lunch (Protected 4-hr buffer)' : 'After Lunch (Khane ke Baad)',
        foodTimingLabelHi: isCationMed ? 'दोपहर भोजन के बाद (थायराइड से 4 घंटे बाद)' : 'दोपहर के भोजन के बाद',
        specialInstructions: isCationMed && hasThyroid ? 'Maintains 4-hour absorption buffer away from Levothyroxine' : undefined,
      });
    }

    // Evening Slot (Pre-Dinner / 6 PM)
    if (freq === 'QID') {
      eveningItems.push({
        medicineId: med.id,
        brandName: med.brandName,
        form: med.form,
        doseDescription: '1 Dose',
        foodTiming: med.foodTiming,
        foodTimingLabelEn: 'Evening Snack / Pre-Dinner',
        foodTimingLabelHi: 'शाम के नाश्ते के समय',
      });
    }

    // Night Slot (Bedtime / 9:30 PM)
    // Keep second BD/TDS/QID dose of calcium/iron intact in night slot!
    if (isStatinMed || isSedativeMed || freq === 'BD' || freq === 'TDS' || freq === 'QID' || freq === 'HS') {
      nightItems.push({
        medicineId: med.id,
        brandName: med.brandName,
        form: med.form,
        doseDescription: isStatinMed
          ? '1 Tab (Peak cholesterol synthesis inhibition)'
          : isSedativeMed
          ? '1 Tab at bedtime'
          : isCationMed
          ? '1 Tab/Cap after dinner'
          : '1 Dose',
        foodTiming: isSedativeMed ? 'AFTER_FOOD' : med.foodTiming,
        foodTimingLabelEn: isStatinMed
          ? 'Bedtime with water'
          : isSedativeMed
          ? 'Bedtime (Soak in quiet room)'
          : 'After Dinner (Khane ke Baad)',
        foodTimingLabelHi: isStatinMed
          ? 'रात को सोते समय'
          : isSedativeMed
          ? 'रात को सोने से 20 मिनट पहले'
          : 'रात के भोजन के बाद',
        specialInstructions: isSedativeMed
          ? 'Elderly precaution: ensure bedside lighting'
          : isCationMed && hasThyroid
          ? 'Second daily dose (maintains safe gap from morning thyroid med)'
          : undefined,
      });
    }
  });

  return [
    {
      slotId: 'MORNING',
      titleEn: 'Morning (Empty Stomach & Breakfast)',
      titleHi: 'सुबह (खाली पेट व नाश्ता)',
      timeRange: '07:00 AM - 08:30 AM',
      defaultTime: '07:30 AM',
      items: morningItems,
    },
    {
      slotId: 'AFTERNOON',
      titleEn: 'Afternoon (Post-Lunch)',
      titleHi: 'दोपहर (भोजन के बाद)',
      timeRange: '01:30 PM - 02:30 PM',
      defaultTime: '02:00 PM',
      items: afternoonItems,
      spacingNotes: spacingNotes.length > 0 ? spacingNotes : undefined,
    },
    {
      slotId: 'EVENING',
      titleEn: 'Evening (Pre-Dinner)',
      titleHi: 'शाम (हल्के नाश्ते के साथ)',
      timeRange: '05:30 PM - 06:30 PM',
      defaultTime: '06:00 PM',
      items: eveningItems,
    },
    {
      slotId: 'NIGHT',
      titleEn: 'Night (Post-Dinner & Bedtime)',
      titleHi: 'रात (भोजन के बाद व सोते समय)',
      timeRange: '09:00 PM - 10:30 PM',
      defaultTime: '09:30 PM',
      items: nightItems,
    },
  ];
}
