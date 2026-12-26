/**
 * CDSCO Prohibited / Irrational Indian Fixed-Dose Combination (FDC) Reference List
 * Grounded in Ministry of Health & Family Welfare (MoHFW) / CDSCO Gazette Notifications
 * (2018 328-FDC ban, 2023 14-FDC ban, and 2024 156-FDC ban).
 *
 * Used by VEDIS Local Clinical Safety Engine (100% offline) to flag prohibited FDCs
 * present in Indian prescriptions or legacy pharmacy stock.
 */

export interface CdscoBannedFdcRule {
  id: string;
  requiredSalts: string[]; // Canonical lowercase normalized salt names (ALL must be present in a single FDC medicine)
  titleEn: string;
  titleHi: string;
  rationaleEn: string;
  rationaleHi: string;
  saferAlternativeEn: string;
  saferAlternativeHi: string;
  gazetteRef: string;
}

export const CDSCO_BANNED_FDC_RULES: CdscoBannedFdcRule[] = [
  {
    id: 'cdsco-nimesulide-paracetamol',
    requiredSalts: ['nimesulide', 'paracetamol'],
    titleEn: 'CDSCO Prohibited FDC: Nimesulide + Paracetamol',
    titleHi: 'CDSCO प्रतिबंधित FDC: निमेसुलाइड + पेरासिटामोल',
    rationaleEn:
      'Combined Nimesulide + Paracetamol carries elevated risk of acute hepatotoxicity with no proven therapeutic advantage over single-agent therapy. Prohibited in multiple formulations under MoHFW/CDSCO notifications.',
    rationaleHi:
      'निमेसुलाइड + पेरासिटामोल का संयोजन लिवर की गंभीर क्षति (हेपेटोटॉक्सिसिटी) का खतरा बढ़ाता है और सिंगल दवा की तुलना में कोई अतिरिक्त लाभ नहीं देता।',
    saferAlternativeEn: 'Use single-agent Paracetamol or Ibuprofen as clinically indicated.',
    saferAlternativeHi: 'डॉक्टर की सलाह से केवल पेरासिटामोल या इबुप्रोफेन का उपयोग करें।',
    gazetteRef: 'CDSCO / MoHFW FDC Prohibition (2018 / 2024)',
  },
  {
    id: 'cdsco-aceclofenac-paracetamol-rabeprazole',
    requiredSalts: ['aceclofenac', 'paracetamol', 'rabeprazole'],
    titleEn: 'CDSCO Prohibited FDC: Aceclofenac + Paracetamol + Rabeprazole',
    titleHi: 'CDSCO प्रतिबंधित FDC: एसीक्लोफेनाक + पेरासिटामोल + रैबेप्राज़ोल',
    rationaleEn:
      'Irrational 3-drug analgesic + PPI fixed combination prohibited by CDSCO due to mismatched pharmacokinetics (PPI requires pre-meal dosing whereas NSAIDs are taken post-meal).',
    rationaleHi:
      'यह 3-दवाओं का संयोजन CDSCO द्वारा प्रतिबंधित है क्योंकि PPI खाली पेट और NSAID भोजन के बाद लेना होता है।',
    saferAlternativeEn: 'Prescribe Rabeprazole before breakfast and analgesic separately after food.',
    saferAlternativeHi: 'रैबेप्राज़ोल खाली पेट और दर्द की दवा भोजन के बाद अलग-अलग लें।',
    gazetteRef: 'MoHFW Gazette Notification (2018 / 2024)',
  },
  {
    id: 'cdsco-cefixime-azithromycin',
    requiredSalts: ['cefixime', 'azithromycin'],
    titleEn: 'CDSCO Irrational Antibiotic FDC: Cefixime + Azithromycin',
    titleHi: 'CDSCO अनुचित एंटीबायोटिक FDC: सेफिक्सिम + एज़िथ्रोमाइसिन',
    rationaleEn:
      'Combining a bactericidal beta-lactam (Cefixime) with a bacteriostatic macrolide (Azithromycin) in a fixed dose drives antimicrobial resistance (AMR) without established clinical synergy.',
    rationaleHi:
      'सेफिक्सिम और एज़िथ्रोमाइसिन का फिक्स्ड कॉम्बिनेशन एंटीबायोटिक प्रतिरोध (AMR) को बढ़ाता है और अधिकांश संक्रमणों में अनुचित माना जाता है।',
    saferAlternativeEn: 'Use targeted single-agent antibiotic therapy guided by diagnosis/culture.',
    saferAlternativeHi: 'जांच के आधार पर केवल एक लक्षित एंटीबायोटिक का उपयोग करें।',
    gazetteRef: 'CDSCO / ICMR Antimicrobial Stewardship & FDC Ban',
  },
  {
    id: 'cdsco-ofloxacin-ornidazole',
    requiredSalts: ['ofloxacin', 'ornidazole'],
    titleEn: 'CDSCO Restricted / Irrational FDC: Ofloxacin + Ornidazole',
    titleHi: 'CDSCO प्रतिबंधित/अनुचित FDC: ओफ्लॉक्सासिन + ऑर्निडाज़ोल',
    rationaleEn:
      'Routine fixed-dose fluoroquinolone + nitroimidazole combinations in acute uncomplicated diarrhea promote drug resistance and unnecessary systemic exposure.',
    rationaleHi:
      'सामान्य दस्त में ओफ्लॉक्सासिन + ऑर्निडाज़ोल का अनावश्यक उपयोग एंटीबायोटिक प्रतिरोध और साइड इफेक्ट्स बढ़ाता है।',
    saferAlternativeEn: 'Prioritize ORS + Zinc for acute watery diarrhea; reserve targeted therapy for confirmed bacterial/amoebic infection.',
    saferAlternativeHi: 'दस्त में ORS + जिंक को प्राथमिकता दें; एंटीबायोटिक केवल डॉक्टर की पुष्टि पर ही लें।',
    gazetteRef: 'CDSCO / MoHFW Irrational FDC Review',
  },
  {
    id: 'cdsco-chlorpheniramine-codeine',
    requiredSalts: ['chlorpheniramine', 'codeine'],
    titleEn: 'CDSCO Prohibited Cough FDC: Chlorpheniramine + Codeine',
    titleHi: 'CDSCO प्रतिबंधित कफ सिरप FDC: क्लोरफेनिरामाइन + कोडीन',
    rationaleEn:
      'Fixed-dose Codeine + Chlorpheniramine cough syrups are prohibited by MoHFW/CDSCO due to abuse potential, respiratory depression, and excessive sedation.',
    rationaleHi:
      'कोडीन + क्लोरफेनिरामाइन कफ सिरप नशे की लत, अत्यधिक नींद और श्वसन अवसाद के कारण प्रतिबंधित है।',
    saferAlternativeEn: 'Use non-opioid cough management or single-ingredient Dextromethorphan if needed.',
    saferAlternativeHi: 'नॉन-ओपिओइड खांसी की दवा या डॉक्टर द्वारा सुझाया सुरक्षित विकल्प लें।',
    gazetteRef: 'MoHFW Gazette Notification S.O. 4379(E) / 2023 FDC Ban',
  },
  {
    id: 'cdsco-paracetamol-phenylephrine-caffeine',
    requiredSalts: ['paracetamol', 'phenylephrine', 'caffeine'],
    titleEn: 'CDSCO Prohibited Multi-Cold FDC: Paracetamol + Phenylephrine + Caffeine',
    titleHi: 'CDSCO प्रतिबंधित कोल्ड FDC: पेरासिटामोल + फेनिलेफ्राइन + कैफीन',
    rationaleEn:
      'Irrational multi-ingredient cold FDC banned under MoHFW Gazette notifications due to cardiovascular stimulation (tachycardia/hypertension) and lack of therapeutic justification.',
    rationaleHi:
      'यह मल्टी-साल्ट कोल्ड कॉम्बिनेशन हृदय गति और रक्तचाप बढ़ाने के जोखिम के कारण प्रतिबंधित है।',
    saferAlternativeEn: 'Use plain Paracetamol for fever/pain and saline nasal spray for congestion.',
    saferAlternativeHi: 'बुखार/दर्द के लिए सादा पेरासिटामोल और बंद नाक के लिए सेलाइन नेज़ल स्प्रे उपयोग करें।',
    gazetteRef: 'MoHFW Gazette 156-FDC Ban (August 2024)',
  },
  {
    id: 'cdsco-mefenamic-paracetamol-suspension',
    requiredSalts: ['mefenamic acid', 'paracetamol'],
    titleEn: 'CDSCO Caution / Prohibited Pediatric FDC: Mefenamic Acid + Paracetamol',
    titleHi: 'CDSCO चेतावनी / प्रतिबंधित FDC: मेफेनैमिक एसिड + पेरासिटामोल',
    rationaleEn:
      'Fixed-dose Mefenamic Acid + Paracetamol suspensions/injections carry GI bleeding, nephrotoxicity, and DRESS syndrome risks; prohibited in specific formulations under CDSCO 2024 notifications.',
    rationaleHi:
      'मेफेनैमिक एसिड + पेरासिटामोल संयोजन से पेट में रक्तस्राव, किडनी पर असर और गंभीर एलर्जी (DRESS) का खतरा रहता है।',
    saferAlternativeEn: 'Use weight-based single-agent Paracetamol for fever.',
    saferAlternativeHi: 'बुखार के लिए वजन के अनुसार केवल पेरासिटामोल का उपयोग करें।',
    gazetteRef: 'MoHFW Gazette 156-FDC Ban (August 2024) / IPC Safety Alert',
  },
  {
    id: 'cdsco-amoxicillin-bromhexine',
    requiredSalts: ['amoxicillin', 'bromhexine'],
    titleEn: 'CDSCO Prohibited FDC: Amoxicillin + Bromhexine',
    titleHi: 'CDSCO प्रतिबंधित FDC: एमोक्सिसिलिन + ब्रोमहेक्सिन',
    rationaleEn:
      'Fixed combination of an antibiotic (Amoxicillin) with a mucolytic (Bromhexine) is prohibited by MoHFW/CDSCO as there is no therapeutic justification for fixed co-formulation.',
    rationaleHi:
      'एंटीबायोटिक और कफ पतला करने वाली दवा (ब्रोमहेक्सिन) का फिक्स्ड कॉम्बिनेशन CDSCO द्वारा प्रतिबंधित है।',
    saferAlternativeEn: 'Prescribe Amoxicillin alone when bacterial infection is confirmed.',
    saferAlternativeHi: 'बैक्टीरियल संक्रमण की पुष्टि होने पर केवल एमोक्सिसिलिन अलग से लें।',
    gazetteRef: 'MoHFW Gazette Notification (2023 / 2024 FDC Ban)',
  },
  {
    id: 'cdsco-salbutamol-bromhexine',
    requiredSalts: ['salbutamol', 'bromhexine'],
    titleEn: 'CDSCO Prohibited FDC: Salbutamol + Bromhexine',
    titleHi: 'CDSCO प्रतिबंधित FDC: साल्बुटामोल + ब्रोमहेक्सिन',
    rationaleEn:
      'Oral Salbutamol + Bromhexine fixed combinations are prohibited under CDSCO notifications due to tremor/tachycardia risk without proven mucolytic benefit over inhaled bronchodilators.',
    rationaleHi:
      'ओरल साल्बुटामोल + ब्रोमहेक्सिन कॉम्बिनेशन हृदय की धड़कन बढ़ने और कंपकंपी के कारण CDSCO द्वारा प्रतिबंधित है।',
    saferAlternativeEn: 'Prefer inhaled bronchodilator therapy as per asthma/COPD guidelines.',
    saferAlternativeHi: 'अस्थमा/सांस की तकलीफ में डॉक्टर की सलाह से इनहेलर का उपयोग करें।',
    gazetteRef: 'MoHFW Gazette 156-FDC Ban (August 2024)',
  },
  {
    id: 'cdsco-pholcodine-promethazine',
    requiredSalts: ['pholcodine', 'promethazine'],
    titleEn: 'CDSCO Prohibited FDC: Pholcodine + Promethazine',
    titleHi: 'CDSCO प्रतिबंधित FDC: फोल्कोडीन + प्रोमेथाज़िन',
    rationaleEn:
      'Banned by MoHFW/CDSCO due to severe anaphylaxis risk during general anesthesia (neuromuscular blocking agents) and heavy sedation.',
    rationaleHi:
      'एनेस्थीसिया के दौरान गंभीर एलर्जी (एनाफिलेक्सिस) और अत्यधिक बेहोशी के खतरे के कारण CDSCO द्वारा प्रतिबंधित।',
    saferAlternativeEn: 'Use safer non-pholcodine cough relief options.',
    saferAlternativeHi: 'डॉक्टर की सलाह से सुरक्षित कफ विकल्प चुनें।',
    gazetteRef: 'MoHFW Gazette 14-FDC Ban (June 2023)',
  },
];
