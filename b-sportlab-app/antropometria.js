// ─── MOTORE DI CALCOLO ANTROPOMETRICO A 4 COMPARTIMENTI (MODELLO MARCHESI / FITCOMPX) ───
// B-sportlab - Dott. Federico Baldassarre
// © 2026 B-sportlab. Tutti i diritti riservati.

export const COLORBLIND_PALETTE = {
  muscolo: {
    bg: '#0284C7', // Ciano brillante ad alto contrasto
    light: '#E0F2FE',
    border: '#0369A1',
    text: '#FFFFFF',
    darkText: '#0369A1',
    label: 'Muscolo',
    icon: '🥩',
  },
  grasso: {
    bg: '#1E40AF', // Blu cobalto profondo (non si confonde mai con rosso/verde)
    light: '#DBEAFE',
    border: '#1D4ED8',
    text: '#FFFFFF',
    darkText: '#1E40AF',
    label: 'Grasso',
    icon: '⚪',
  },
  ossa: {
    bg: '#D97706', // Ambra dorato intenso ad alta luminosità
    light: '#FEF3C7',
    border: '#B45309',
    text: '#FFFFFF',
    darkText: '#B45309',
    label: 'Ossa',
    icon: '🟡',
  },
  altro: {
    bg: '#334155', // Grigio ardesia scuro neutro
    light: '#F1F5F9',
    border: '#475569',
    text: '#FFFFFF',
    darkText: '#334155',
    label: 'Altro / Liquidi',
    icon: '💧',
  },
};

// Benchmark di riferimento (Marchesi standard + Benchmark reali B-sportlab)
export const BENCHMARKS = {
  FITNESS: {
    id: 'FITNESS',
    nome: 'Fitness Ideale',
    desc: 'Target atletico amatoriale ottimale',
    M: { fat: 10.0, muscolo: 47.16, muscoloFFM: 53.4 },
    F: { fat: 17.0, muscolo: 38.5, muscoloFFM: 46.5 },
  },
  MEDI: {
    id: 'MEDI',
    nome: 'Popolazione Media',
    desc: 'Valori medi della popolazione sana',
    M: { fat: 18.0, muscolo: 39.04, muscoloFFM: 50.0 },
    F: { fat: 24.0, muscolo: 32.5, muscoloFFM: 43.0 },
  },
  NUOTO: {
    id: 'NUOTO',
    nome: 'Campione di Nuoto',
    desc: 'Assetto idrodinamico ed endurance',
    M: { fat: 7.5, muscolo: 52.0, muscoloFFM: 57.0 },
    F: { fat: 15.0, muscolo: 42.0, muscoloFFM: 49.5 },
  },
  BODYBUILDER: {
    id: 'BODYBUILDER',
    nome: 'Bodybuilder Gara',
    desc: 'Massima densità e cut agonistico',
    M: { fat: 5.0, muscolo: 60.0, muscoloFFM: 63.0 },
    F: { fat: 11.0, muscolo: 47.0, muscoloFFM: 53.0 },
  },
  // Benchmark proprietari B-sportlab
  BS_AMATORIALE: {
    id: 'BS_AMATORIALE',
    nome: 'Media B-sportlab Amatoriale',
    desc: 'Media reale pazienti amatoriali seguiti da Federico',
    M: { fat: 13.5, muscolo: 44.5, muscoloFFM: 51.5 },
    F: { fat: 20.5, muscolo: 36.0, muscoloFFM: 45.0 },
  },
  BS_ATLETA_INVERNO: {
    id: 'BS_ATLETA_INVERNO',
    nome: 'Media B-sportlab Atleta (Autunno/Inverno)',
    desc: 'Fase di volume, carico e costruzione invernale',
    M: { fat: 8.5, muscolo: 53.0, muscoloFFM: 58.0 },
    F: { fat: 16.0, muscolo: 42.0, muscoloFFM: 50.0 },
  },
  BS_ATLETA_ESTATE: {
    id: 'BS_ATLETA_ESTATE',
    nome: 'Media B-sportlab Atleta (Primavera/Estate)',
    desc: 'Fase di definizione e picco agonistico estivo',
    M: { fat: 6.5, muscolo: 55.5, muscoloFFM: 59.5 },
    F: { fat: 13.5, muscolo: 44.0, muscoloFFM: 51.0 },
  },
};

const safeNum = (v, def = 0) => {
  if (v === null || v === undefined) return def;
  const n = parseFloat(String(v).replace(',', '.'));
  return isNaN(n) ? def : n;
};

// Generatore di codice sicuro non deducibile dal solo nome-cognome
export function generaCodiceSicuro(nome = '', cognome = '') {
  const pulisci = (s) => String(s || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
  const pNome = pulisci(nome);
  const pCognome = pulisci(cognome);

  let prefisso = 'BS';
  if (pNome && pCognome) {
    prefisso = `${pNome.slice(0, 1)}${pCognome.slice(0, 1)}`;
    if (prefisso.length < 2) prefisso = pCognome.slice(0, 3) || 'BS';
  } else if (pCognome) {
    prefisso = pCognome.slice(0, 3);
  } else if (pNome) {
    prefisso = pNome.slice(0, 3);
  }

  // Caratteri sicuri escludendo 0/O e 1/I per evitare errori di digitazione
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let casuale = '';
  for (let i = 0; i < 4; i++) {
    casuale += chars.charAt(Math.floor(Math.random() * chars.length));
  }

  return `${prefisso}-${casuale}`;
}

/**
 * Calcola l'intera analisi antropometrica a 4 compartimenti (modello FITcompX Marchesi)
 */
export function calcolaAntropometria(input = {}) {
  const sesso = String(input.sesso || 'M').toUpperCase() === 'F' ? 'F' : 'M';
  const isM = sesso === 'M';

  const peso = Math.max(30, safeNum(input.peso, 70));
  const altezza = Math.max(100, safeNum(input.altezza, 175)); // in cm
  const eta = Math.max(10, safeNum(input.eta, 25));
  const fcr = Math.max(35, safeNum(input.fcr, 60)); // Battiti a riposo

  // Pliche (mm)
  const pliche = {
    tricipite: safeNum(input.tricipite, 6.0),
    scapola: safeNum(input.scapola, 7.5),
    torace: safeNum(input.torace, 5.0),
    addominale: safeNum(input.addominale, 7.0),
    iliaca: safeNum(input.iliaca, 4.5),
    coscia: safeNum(input.coscia, 6.8),
  };

  // Circonferenze (cm)
  const circ = {
    braccio: safeNum(input.braccio, 28.0),
    vita: safeNum(input.vita, 75.0),
    fianchi: safeNum(input.fianchi, 90.0),
    cosciaRadice: safeNum(input.cosciaRadice, 58.0),
    cosciaMediana: safeNum(input.cosciaMediana, 55.0),
  };

  // Diametri ossei (cm)
  const diam = {
    polso: safeNum(input.polso, 6.0),
    gomito: safeNum(input.gomito, 7.2),
    ginocchio: safeNum(input.ginocchio, 10.0),
    caviglia: safeNum(input.caviglia, 8.0),
  };

  // ─── 1. TESSUTO OSSEO (Modello FITcompX multi-diametro calibrato per età/sesso) ───
  const sumDiam = diam.polso + diam.gomito + diam.ginocchio + diam.caviglia;
  const stdDiamRatio = isM ? 5.9 : 6.2;
  const kOssa = isM
    ? (eta <= 16.5 ? 0.007088
      : eta < 17.5 ? 0.007088 + (0.007145 - 0.007088) * ((eta - 16.5) / 1.0)
      : eta < 20.0 ? 0.007145 + (0.007312 - 0.007145) * ((eta - 17.5) / 2.5)
      : eta <= 40.0 ? 0.007312
      : Math.max(0.0068, 0.007312 - 0.0000077 * (eta - 40.0)))
    : (eta <= 20.0 ? 0.007034 + (0.007199 - 0.007034) * Math.max(0, (eta - 16.3) / 3.7)
      : eta <= 35.0 ? 0.007199
      : Math.max(0.0065, 0.007199 - 0.000015 * (eta - 35.0)));
  const ossaKg = Number(Math.max(4, Math.min(25, kOssa * (altezza / 100) * (sumDiam ** 2))).toFixed(2));
  const ossaPct = Number(((ossaKg / peso) * 100).toFixed(2));

  // Indice scheletrico (altezza / somma 4 diametri vs riferimento normolineo M=5.9 / F=6.2) e biotipo
  const stdSumDiam = altezza / stdDiamRatio;
  const ossaAtteseNormo = Number((kOssa * (altezza / 100) * (stdSumDiam ** 2)).toFixed(2));
  const diffOssaKg = Number((ossaKg - ossaAtteseNormo).toFixed(2));
  const indiceOsseo = Number(Math.max(-10, Math.min(10, ((altezza / Math.max(15, sumDiam)) - stdDiamRatio) * 10)).toFixed(2));
  const biotipoOsseo = indiceOsseo > 1.2 ? 'LONGILINEA' : indiceOsseo < -1.2 ? 'ROBUSTA' : 'NORMOLINEA';

  // ─── 2. DENSITÀ CORPOREA E MASSA GRASSA (Modello FITcompX 6 Pliche calibrato M/F) ───
  const somma6Pliche = pliche.tricipite + pliche.scapola + pliche.torace + pliche.addominale + pliche.iliaca + pliche.coscia;

  // Densità corporea (g/ml): Uomo quadratica 4-pliche + età; Donna logaritmica 6-pliche
  const somma4PlicheM = pliche.tricipite + pliche.scapola + pliche.torace + pliche.coscia;
  let densita = isM
    ? 1.10798467 - (0.000593286 * pliche.tricipite) - (0.001223128 * pliche.scapola) - (0.000523010 * pliche.torace) - (0.000807805 * pliche.coscia) + (0.000001197 * (somma4PlicheM ** 2)) - (0.000130109 * eta)
    : 1.143887 - (0.047031 * Math.log10(Math.max(15, somma6Pliche))) - (0.000255 * eta);
  densita = Number(Math.max(1.005, Math.min(1.105, densita)).toFixed(4));

  // Percentuale di grasso (equazione FITcompX calibrata su densità, somma pliche ed età)
  let fatPct = isM
    ? (-316.025341 + (345.743079 / densita) + (0.065051 * somma6Pliche) + (0.040079 * eta))
    : (-186.602510 + (203.002430 / densita) + (0.117404 * somma6Pliche) + (0.042420 * eta) + 4.072238);
  fatPct = Number(Math.max(3.5, Math.min(55, fatPct)).toFixed(2));
  const grassoKg = Number(((peso * fatPct) / 100).toFixed(2));

  // Ripartizione grasso (% su peso corporeo): essenziale 5% M / 8% F; sottocutaneo + viscerale = fatPct
  const grassoEssenzialePct = isM ? 5.0 : 8.0;
  const subFatRatio = Math.max(0.25, Math.min(0.60, 0.58 - (0.004 * eta)));
  const grassoSottocutaneoPct = Number((fatPct * subFatRatio).toFixed(2));
  const grassoVisceralePct = Number(Math.max(0.5, fatPct - grassoSottocutaneoPct).toFixed(2));

  // ─── 3. MASSA MAGRA (FFM) E DISTRETTI MUSCOLARI (Superiore + Inferiore = SMM) ───
  const ffmKg = Number((peso - grassoKg).toFixed(2));
  const ffmPct = Number((100 - fatPct).toFixed(2));

  // Circonferenze muscolari depurate dallo spessore della plica (in cm)
  const cmBraccio = Math.max(14, circ.braccio - Math.PI * (pliche.tricipite / 10));
  const cmCoscia = Math.max(25, circ.cosciaRadice - Math.PI * (pliche.coscia / 10));
  const cmCosciaMed = Math.max(22, (circ.cosciaMediana || circ.cosciaRadice * 0.93) - Math.PI * (pliche.coscia / 10));

  // Massa Muscolare Distrettuale (Superiore + Inferiore -> Muscolo Totale FITcompX)
  const muscoloSuperioreKg = Number(Math.max(3, isM
    ? (2.837061 + 0.571583 * ((cmBraccio * cmBraccio * altezza) / 10000) + 0.040812 * ((cmCoscia * cmCoscia * altezza) / 10000) + 0.070875 * ((cmCosciaMed * cmCosciaMed * altezza) / 10000) - 0.006777 * ffmKg - 0.002144 * circ.vita - 0.321508 * diam.gomito)
    : (0.709955 + 0.551140 * ((cmBraccio * cmBraccio * altezza) / 10000) + 0.106193 * ffmKg - 0.028835 * peso - 0.117009)
  ).toFixed(2));
  const muscoloInferioreKg = Number(Math.max(5, isM
    ? (2.437624 + 0.163946 * ((cmCoscia * cmCoscia * altezza) / 10000) + 0.332678 * ((cmCosciaMed * cmCosciaMed * altezza) / 10000) - 0.051606 * ffmKg + 0.023445 * peso - 0.011538 * eta)
    : (2.477356 + 0.112072 * ((cmCoscia * cmCoscia * altezza) / 10000) + 0.320665 * ((cmCosciaMed * cmCosciaMed * altezza) / 10000) + 0.017514 * ffmKg - 1.800213)
  ).toFixed(2));
  const muscoloKg = Number((muscoloSuperioreKg + muscoloInferioreKg).toFixed(2));
  const muscoloPct = Number(((muscoloKg / peso) * 100).toFixed(2));
  const muscoloSuFFMPct = Number(((muscoloKg / Math.max(1, ffmKg)) * 100).toFixed(2));

  // ─── 4. TESSUTO RESIDUALE / ORGANI / LIQUIDI ───
  // Il quarto compartimento completa esattamente il 100% del peso corporeo
  const altroKg = Number((peso - (grassoKg + muscoloKg + ossaKg)).toFixed(2));
  const altroPct = Number(((altroKg / peso) * 100).toFixed(2));

  // ─── 5. PUNTEGGI DISTRETTUALI (1–10) ───
  const scoreSup = Number(Math.max(1, Math.min(10, -5.369855 + 0.579404 * ((muscoloSuperioreKg / Math.max(1, ffmKg)) * 100) + 0.229398 * (muscoloSuperioreKg / ((altezza / 100) ** 3)) + (isM ? 0 : 1.533217))).toFixed(1));
  const scoreInf = Number(Math.max(1, Math.min(10, -2.856289 + 0.298575 * ((muscoloInferioreKg / Math.max(1, ffmKg)) * 100) - 0.131016 * (muscoloInferioreKg / ((altezza / 100) ** 3)) + (isM ? 0 : -0.168016))).toFixed(1));

  // ─── 6. RAPPORTO VITA/FIANCHI (WHR) & RISCHIO CARDIOVASCOLARE ───
  const whr = Number((circ.vita / Math.max(1, circ.fianchi)).toFixed(2));
  const isAndroide = isM ? whr >= 0.90 : whr >= 0.85;
  const rischioSalute = (isM && whr > 0.95) || (!isM && whr > 0.88) ? 'ELEVATO' : (isM && whr > 0.90) || (!isM && whr > 0.84) ? 'MEDIO' : 'BASSO';

  // ─── 7. IDRATAZIONE E FISIOLOGIA DEL MUSCOLO STRIATO ───
  // Acqua totale organica (TBW): formula FITcompX calibrata (0.72*FFM + 0.30*Grasso)
  const tbwLitri = Number((ffmKg * 0.72 + grassoKg * 0.30).toFixed(1));
  // Muscolo striato: ~79% acqua, ~15.5% proteine (di cui 64.2% contrattili), ~3.1% lipidi
  const acquaMuscoloLitri = Number((muscoloKg * 0.79).toFixed(1));
  const proteineMuscoloGr = Number((muscoloKg * 155).toFixed(1));
  const proteineContrattiliGr = Number((proteineMuscoloGr * 0.642).toFixed(1));
  const lipidiMuscoloGr = Number((muscoloKg * 31).toFixed(1));
  const trigliceridiMuscoloGr = Number((muscoloKg * 14.4).toFixed(1));
  const saliMineraliMuscoloGr = Number((muscoloKg * 29).toFixed(1));

  // Glicogeno corporeo stimato FITcompX (muscolare + epatico)
  const glicogenoGr = Number((5.0 + muscoloKg * 15.0 + ffmKg * 0.96).toFixed(1));
  // Superficie corporea (formula di Mosteller)
  const superficieCorporeaM2 = Number(Math.sqrt((altezza * peso) / 3600).toFixed(1));
  // Volumi ematici stimati (formula Nadler)
  const volumeEmaticoLitri = Number((peso * (isM ? 0.089 : 0.078)).toFixed(1));
  const volumePlasmaticoLitri = Number((volumeEmaticoLitri * 0.47).toFixed(1));

  // ─── 8. METABOLISMO BASALE DOPPIO (FITcompX vs Harris-Benedict) ───
  // Harris-Benedict originale (peso, altezza, età, sesso)
  const bmrHarrisBenedict = isM
    ? Number((66.473 + (13.7516 * peso) + (5.0033 * altezza) - (6.755 * eta)).toFixed(2))
    : Number((655.0955 + (9.5634 * peso) + (1.8496 * altezza) - (4.6756 * eta)).toFixed(2));

  // Metabolismo Basale FITcompX: formula calibrata su SMM, tessuti residui, osso, grasso ed età
  const bmrFITcompX = Math.max(800, Math.round(421.4079 + 57.6770 * muscoloKg - 6.5229 * altroKg - 6.2613 * grassoKg - 20.7015 * ossaKg - 0.4129 * eta + (isM ? 0 : 69.3827)));

  // ─── 9. FREQUENZE CARDIACHE E CONSUMI CALORICI ───
  const fcMax = Math.round(220 - eta);
  const fcRiserva = fcMax - fcr;
  // Zone Karvonen (50-70%) e Cooper
  const karvonenMin = Math.round(fcr + fcRiserva * 0.50);
  const karvonenMax = Math.round(fcr + fcRiserva * 0.70);
  const cooperMin = Math.round(fcMax * 0.65);
  const cooperMax = Math.round(fcMax * 0.75);

  const fatBurningLevels = [
    { livello: 'Sedentario (FCR + 15%-25%)', range: `${Math.round(fcr + fcRiserva * 0.15)} - ${Math.round(fcr + fcRiserva * 0.25)}` },
    { livello: 'Basso (FCR + 25%-35%)', range: `${Math.round(fcr + fcRiserva * 0.25)} - ${Math.round(fcr + fcRiserva * 0.35)}` },
    { livello: 'Medio (FCR + 35%-55%)', range: `${Math.round(fcr + fcRiserva * 0.35)} - ${Math.round(fcr + fcRiserva * 0.55)}` },
    { livello: 'Eccellente (FCR + 55%-100%)', range: `${Math.round(fcr + fcRiserva * 0.55)} - ${Math.round(fcr + fcRiserva * 1.0)}` },
  ];

  // Pesi ideali secondo altri autori
  const pesoVanDerVael = Number(((altezza - 100) - (altezza - 150) / 4 + (eta >= 20 ? (eta - 20) / 4 : 0)).toFixed(2));
  const pesoLorenz = Number(((altezza - 100) - (altezza - 150) / (isM ? 4 : 2)).toFixed(2));
  const pesoBerthean = Number((0.8 * (altezza - 100) + eta / 2).toFixed(2));

  // BMI
  const bmi = Number((peso / ((altezza / 100) ** 2)).toFixed(2));

  // Generazione diagnosi clinica automatica
  const diagnosi = generaDiagnosiClinica({
    peso,
    fatPct,
    muscoloPct,
    muscoloSuFFMPct,
    scoreSup,
    scoreInf,
    biotipoOsseo,
    isM,
    bmrFITcompX,
    bmrHarrisBenedict,
  });

  return {
    dataVisita: input.dataVisita || new Date().toLocaleDateString('it-IT'),
    sesso,
    eta,
    altezza,
    peso,
    fcr,
    bmi,
    sommaPliche: somma6Pliche,
    pliche,
    circ,
    diam,
    // 4 Compartimenti
    grasso: {
      kg: grassoKg,
      pct: fatPct,
      essenziale: grassoEssenzialePct,
      viscerale: grassoVisceralePct,
      sottocutaneo: grassoSottocutaneoPct,
    },
    muscolo: {
      kg: muscoloKg,
      pct: muscoloPct,
      suMassaMagraPct: muscoloSuFFMPct,
      superioreKg: muscoloSuperioreKg,
      superioreScore: scoreSup,
      inferioreKg: muscoloInferioreKg,
      inferioreScore: scoreInf,
    },
    ossa: {
      kg: ossaKg,
      pct: ossaPct,
      indice: indiceOsseo,
      biotipo: biotipoOsseo,
      diffNormoKg: diffOssaKg,
    },
    altro: {
      kg: altroKg,
      pct: altroPct,
    },
    massaMagra: {
      kg: ffmKg,
      pct: ffmPct,
    },
    whr: {
      valore: whr,
      biotipo: isAndroide ? 'Androide' : 'Ginoide',
      rischio: rischioSalute,
    },
    fisiologia: {
      tbwLitri,
      glicogenoGr,
      superficieCorporeaM2,
      volumeEmaticoLitri,
      volumePlasmaticoLitri,
      densita,
      acquaMuscoloLitri,
      proteineMuscoloGr,
      proteineContrattiliGr,
      lipidiMuscoloGr,
      trigliceridiMuscoloGr,
      saliMineraliMuscoloGr,
    },
    metabolismo: {
      bmrFITcompX,
      bmrHarrisBenedict,
    },
    cardiocircolatorio: {
      fcMax,
      karvonen: `${karvonenMin} - ${karvonenMax}`,
      cooper: `${cooperMin} - ${cooperMax}`,
      fatBurningLevels,
    },
    pesiAutori: {
      vanDerVael: pesoVanDerVael,
      lorenz: pesoLorenz,
      berthean: pesoBerthean,
    },
    diagnosi,
  };
}

/**
 * Genera il testo discorsivo della diagnosi clinica (stile FITcompX / B-sportlab)
 */
export function generaDiagnosiClinica({
  peso,
  fatPct,
  muscoloPct,
  muscoloSuFFMPct,
  scoreSup,
  scoreInf,
  biotipoOsseo,
  isM,
  bmrFITcompX,
  bmrHarrisBenedict,
  lang = 'it',
}) {
  const fatOttimale = isM ? 10.0 : 17.0;
  const fatDiff = (fatPct - fatOttimale).toFixed(1);
  const bmrDiff = bmrFITcompX - Math.round(bmrHarrisBenedict);

  if (lang === 'en') {
    const bioEn = biotipoOsseo === 'LONGILINEA' ? 'slender' : biotipoOsseo === 'ROBUSTA' ? 'robust' : 'balanced';
    const gFat = fatPct < (isM ? 7.0 : 14.0)
      ? `a very low body fat percentage of ${fatPct}%, optimal for peak athletic performance and definition.`
      : fatPct <= fatOttimale
      ? `a body fat percentage of ${fatPct}%, in optimal athletic balance and health.`
      : `a body fat percentage of ${fatPct}% (+${fatDiff}% above fitness target), with strong room for body recomposition.`;
    const gDist = Math.abs(scoreSup - scoreInf) <= 1.0
      ? `Muscle development is well balanced between upper (${scoreSup}/10) and lower body (${scoreInf}/10).`
      : scoreInf > scoreSup
      ? `Lower body musculature (${scoreInf}/10) is well developed compared to upper body (${scoreSup}/10). Focused upper-body resistance work is recommended.`
      : `Upper body musculature (${scoreSup}/10) shows strong development compared to lower body (${scoreInf}/10). Targeted lower-body strength work is recommended.`;
    const nBmr = bmrDiff > 100
      ? `Thanks to high active muscle mass (${muscoloPct}% of body weight, ${muscoloSuFFMPct}% of fat-free mass), real resting metabolic rate is ${bmrFITcompX} kcal/day, significantly higher (+${bmrDiff} kcal) than generic standard estimates.`
      : `Calculated resting metabolic rate is ${bmrFITcompX} kcal/day, consistent with current body composition.`;
    return `Body weight (${peso} kg, ${bioEn} bone frame) reflects the sum of muscle, fat, bone, and fluids. The athlete presents ${gFat}\nMuscle mass accounts for ${muscoloSuFFMPct}% of fat-free mass. ${gDist}\n${nBmr}`;
  }

  if (lang === 'fr') {
    const bioFr = biotipoOsseo === 'LONGILINEA' ? 'longiligne' : biotipoOsseo === 'ROBUSTA' ? 'robuste' : 'normoligne';
    const gFat = fatPct < (isM ? 7.0 : 14.0)
      ? `un taux de masse grasse très faible de ${fatPct} %, optimal pour la performance sportive et la définition.`
      : fatPct <= fatOttimale
      ? `un taux de masse grasse de ${fatPct} %, en parfait équilibre athlétique et de santé.`
      : `un taux de masse grasse de ${fatPct} % (+${fatDiff} % par rapport à l'objectif fitness), avec une bonne marge de recomposition corporelle.`;
    const gDist = Math.abs(scoreSup - scoreInf) <= 1.0
      ? `Les masses musculaires sont bien équilibrées entre le haut (${scoreSup}/10) et le bas du corps (${scoreInf}/10).`
      : scoreInf > scoreSup
      ? `Le bas du corps (${scoreInf}/10) est particulièrement développé par rapport au haut du corps (${scoreSup}/10). Un renforcement ciblé du haut du corps est conseillé.`
      : `Le haut du corps (${scoreSup}/10) présente un très bon développement par rapport au bas (${scoreInf}/10). Un travail ciblé des membres inférieurs est recommandé.`;
    const nBmr = bmrDiff > 100
      ? `Grâce à une masse musculaire active élevée (${muscoloPct} % du poids corporel, soit ${muscoloSuFFMPct} % de la masse maigre), le métabolisme de base réel atteint ${bmrFITcompX} kcal/jour, nettement supérieur (+${bmrDiff} kcal) aux estimations standards.`
      : `Le métabolisme de base calculé est de ${bmrFITcompX} kcal/jour, cohérent avec la composition corporelle actuelle.`;
    return `Le poids corporel (${peso} kg, morphotype osseux ${bioFr}) représente la somme du muscle, de la graisse, du squelette et des liquides. Le patient présente ${gFat}\nLe muscle représente ${muscoloSuFFMPct} % de la masse maigre. ${gDist}\n${nBmr}`;
  }

  if (lang === 'de') {
    const bioDe = biotipoOsseo === 'LONGILINEA' ? 'schlank' : biotipoOsseo === 'ROBUSTA' ? 'kräftig' : 'ausgeglichen';
    const gFat = fatPct < (isM ? 7.0 : 14.0)
      ? `einen sehr niedrigen Körperfettanteil von ${fatPct} %, optimal für sportliche Höchstleistung und Definition.`
      : fatPct <= fatOttimale
      ? `einen Körperfettanteil von ${fatPct} %, in optimalem sportlichem und gesundheitlichem Gleichgewicht.`
      : `einen Körperfettanteil von ${fatPct} % (+${fatDiff} % über dem Fitness-Zielwert), mit gutem Potenzial für eine Körperrekomposition.`;
    const gDist = Math.abs(scoreSup - scoreInf) <= 1.0
      ? `Die Muskelverteilung ist zwischen Oberkörper (${scoreSup}/10) und Unterkörper (${scoreInf}/10) gut ausbalanciert.`
      : scoreInf > scoreSup
      ? `Die Unterkörpermuskulatur (${scoreInf}/10) ist im Vergleich zum Oberkörper (${scoreSup}/10) besonders stark ausgeprägt. Gezieltes Krafttraining für den Oberkörper wird empfohlen.`
      : `Die Oberkörpermuskulatur (${scoreSup}/10) ist im Vergleich zum Unterkörper (${scoreInf}/10) sehr gut entwickelt. Gezieltes Beintraining wird empfohlen.`;
    const nBmr = bmrDiff > 100
      ? `Dank der hohen aktiven Muskelmasse (${muscoloPct} % des Körpergewichts bzw. ${muscoloSuFFMPct} % der fettfreien Masse) liegt der reale Grundumsatz bei ${bmrFITcompX} kcal/Tag – deutlich höher (+${bmrDiff} kcal) als bei pauschalen Standardformeln.`
      : `Der berechnete Grundumsatz beträgt ${bmrFITcompX} kcal/Tag und entspricht der aktuellen Körperzusammensetzung.`;
    return `Das Körpergewicht (${peso} kg, ${bioDe}er Knochenbau) setzt sich aus Muskelmasse, Fett, Skelett und Körperwasser zusammen. Der Patient weist ${gFat}\nDie Muskelmasse macht ${muscoloSuFFMPct} % der fettfreien Masse aus. ${gDist}\n${nBmr}`;
  }

  let giudizioGrasso = '';
  if (fatPct < (isM ? 7.0 : 14.0)) {
    giudizioGrasso = `una percentuale di grasso del ${fatPct}%, estremamente contenuta e ottimale per la massima prestazione atletica e definizione.`;
  } else if (fatPct <= fatOttimale) {
    giudizioGrasso = `una percentuale di grasso del ${fatPct}%, in perfetto equilibrio atletico e salute ottimale.`;
  } else {
    giudizioGrasso = `una percentuale di grasso del ${fatPct}% (+${fatDiff}% rispetto al target fitness), con margini favorevoli di ricomposizione corporea.`;
  }

  let giudizioDistretti = '';
  if (Math.abs(scoreSup - scoreInf) <= 1.0) {
    giudizioDistretti = `I distretti muscolari risultano ben bilanciati e proporzionati tra distretto superiore (${scoreSup}/10) e inferiore (${scoreInf}/10).`;
  } else if (scoreInf > scoreSup) {
    giudizioDistretti = `Il distretto inferiore (${scoreInf}/10) è eccellente e dominante rispetto al distretto superiore (${scoreSup}/10). Si consiglia di intensificare il lavoro muscolare sulla parte alta del corpo.`;
  } else {
    giudizioDistretti = `Il distretto superiore (${scoreSup}/10) presenta un ottimo sviluppo rispetto a quello inferiore (${scoreInf}/10). Si consiglia un richiamo specifico sulla muscolatura degli arti inferiori.`;
  }

  const notaBmr = bmrDiff > 100
    ? `Grazie all'elevata massa muscolare (${muscoloPct}% del peso corporeo, pari al ${muscoloSuFFMPct}% della massa magra), il tuo metabolismo basale reale è di ${bmrFITcompX} kcal/giorno, notevolmente superiore (+${bmrDiff} kcal) rispetto alle stime standard generiche.`
    : `Il metabolismo basale calcolato è di ${bmrFITcompX} kcal/giorno, coerente con la composizione corporea attuale.`;

  return `Il peso corporeo (${peso} kg, biotipo osseo ${biotipoOsseo.toLowerCase()}) è determinato dalla somma di muscolo, grasso, scheletro e liquidi. Il paziente presenta ${giudizioGrasso}
La percentuale di muscolo su massa magra è del ${muscoloSuFFMPct}%. ${giudizioDistretti}
${notaBmr}`;
}

export function formatDiagnosiClinica(res, lang = 'it') {
  if (!res) return '';
  if (lang === 'it' && res.diagnosi) return res.diagnosi;
  if (!res.grasso || !res.muscolo || !res.metabolismo) return res.diagnosi || '';
  return generaDiagnosiClinica({
    peso: res.peso,
    fatPct: res.grasso.pct,
    muscoloPct: res.muscolo.pct,
    muscoloSuFFMPct: res.muscolo.suMassaMagraPct ?? res.muscolo.pct_ffm,
    scoreSup: res.muscolo.superioreScore ?? res.muscolo.scoreSup ?? 5,
    scoreInf: res.muscolo.inferioreScore ?? res.muscolo.scoreInf ?? 5,
    biotipoOsseo: res.ossa?.biotipo || 'NORMOLINEA',
    isM: String(res.sesso || 'M').toUpperCase() !== 'F',
    bmrFITcompX: res.metabolismo.bmrFITcompX,
    bmrHarrisBenedict: res.metabolismo.bmrHarrisBenedict,
    lang,
  });
}
