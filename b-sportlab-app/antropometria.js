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

export function getAnthropoTargets({ isM = true, eta = 30, livelloAttivita = 'attivo_moderato' } = {}) {
  const ageNum = Number(eta) || 30;
  const raw = String(livelloAttivita || '').toLowerCase().trim();
  const lvl = raw === 'attivo'
    ? 'attivo_moderato'
    : (['sedentario', 'attivo_moderato', 'attivo_intenso', 'atleta'].includes(raw) ? raw : 'attivo_moderato');

  if (lvl === 'sedentario') {
    return {
      livelloAttivita: lvl,
      fatOttimale: isM ? (ageNum >= 45 ? 17.0 : 15.0) : (ageNum >= 45 ? 25.0 : 23.0),
      muscTargetFfmPct: isM ? (ageNum >= 45 ? 49.0 : 51.0) : (ageNum >= 45 ? 44.0 : 46.0),
    };
  }
  if (lvl === 'attivo_intenso') {
    return {
      livelloAttivita: lvl,
      fatOttimale: isM ? (ageNum >= 45 ? 12.5 : 11.0) : (ageNum >= 45 ? 20.0 : 18.0),
      muscTargetFfmPct: isM ? (ageNum >= 45 ? 52.0 : 54.5) : (ageNum >= 45 ? 47.0 : 49.0),
    };
  }
  if (lvl === 'atleta') {
    return {
      livelloAttivita: lvl,
      fatOttimale: isM ? 7.0 : 13.0,
      muscTargetFfmPct: isM ? (ageNum >= 45 ? 53.5 : 56.0) : (ageNum >= 45 ? 48.0 : 50.0),
    };
  }
  return {
    livelloAttivita: 'attivo_moderato',
    fatOttimale: isM ? (ageNum >= 45 ? 15.0 : 13.5) : (ageNum >= 45 ? 23.0 : 21.0),
    muscTargetFfmPct: isM ? (ageNum >= 45 ? 50.5 : 52.0) : (ageNum >= 45 ? 45.5 : 47.0),
  };
}

/**
 * Calcola l'intera analisi antropometrica a 4 compartimenti (modello FITcompX Marchesi)
 */
export function calcolaAntropometria(input = {}) {
  const formulaVersion = ['v1', 'v2', 'v3'].includes(input.formulaVersion) ? input.formulaVersion : 'v3';
  const rawHydration = String(input.statoIdratazione || 'normale').toLowerCase().trim();
  const statoIdratazione = ['disidratato', 'ritenzione'].includes(rawHydration) ? rawHydration : 'normale';
  const rawActivity = String(input.livelloAttivita || 'attivo_moderato').toLowerCase().trim();
  const livelloAttivita = rawActivity === 'attivo'
    ? 'attivo_moderato'
    : (['sedentario', 'attivo_moderato', 'attivo_intenso', 'atleta'].includes(rawActivity) ? rawActivity : 'attivo_moderato');
  const stressSonnoNum = safeNum(input.stressSonno, 0);
  const stressSonno = stressSonnoNum >= 1 && stressSonnoNum <= 5 ? Math.round(stressSonnoNum) : null;
  const rawWO = String(input.ultimoAllenamento || '').toLowerCase().trim();
  const ultimoAllenamento = ['riposo', 'ieri', 'oggi'].includes(rawWO) ? rawWO : '';
  const rawAlim = String(input.statoAlimentare || '').toLowerCase().trim();
  const statoAlimentare = ['digiuno', 'normale', 'post_pasto'].includes(rawAlim) ? rawAlim : '';
  const rawCiclo = String(input.faseCiclo || '').toLowerCase().trim();
  const faseCiclo = ['normale', 'ovulazione', 'premestruale', 'ciclo'].includes(rawCiclo) ? rawCiclo : '';
  const obiettivoFatPct = safeNum(input.obiettivoFatPct, 0);
  const obiettivoPesoKg = safeNum(input.obiettivoPesoKg, 0);
  const prevRes = input.prevRisultati && typeof input.prevRisultati === 'object' ? input.prevRisultati : null;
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
  const somma6Pliche = Number((pliche.tricipite + pliche.scapola + pliche.torace + pliche.addominale + pliche.iliaca + pliche.coscia).toFixed(1));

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

  // Ripartizione grasso (% su peso corporeo e kg): essenziale 5% M / 8% F; sottocutaneo + viscerale = fatPct
  const grassoEssenzialePct = isM ? 5.0 : 8.0;
  const subFatRatio = Math.max(0.25, Math.min(0.60, 0.58 - (0.004 * eta)));
  const grassoSottocutaneoPct = Number((fatPct * subFatRatio).toFixed(2));
  const grassoVisceralePct = Number(Math.max(0.5, fatPct - grassoSottocutaneoPct).toFixed(2));
  const grassoEssenzialeKg = Number(((peso * grassoEssenzialePct) / 100).toFixed(2));
  const grassoSottocutaneoKg = Number((grassoKg * subFatRatio).toFixed(2));
  const grassoVisceraleKg = Number(Math.max(0, grassoKg - grassoSottocutaneoKg).toFixed(2));

  // ─── 3. MASSA MAGRA (FFM) E DISTRETTI MUSCOLARI (Superiore + Inferiore = SMM) ───
  const ffmKg = Number((peso - grassoKg).toFixed(2));
  const ffmPct = Number((100 - fatPct).toFixed(2));

  // Circonferenze muscolari depurate dallo spessore della plica (in cm)
  const cmBraccio = Math.max(14, circ.braccio - Math.PI * (pliche.tricipite / 10));
  const cmCoscia = Math.max(25, circ.cosciaRadice - Math.PI * (pliche.coscia / 10));
  const cmCosciaMed = Math.max(22, (circ.cosciaMediana || circ.cosciaRadice * 0.93) - Math.PI * (pliche.coscia / 10));
  const diffCosciaH = (Math.abs(cmCoscia - cmCosciaMed) * altezza) / 100;
  // v3: elimina il rimbalzo a "V" di Math.abs attorno a cosciaRadice usando il taper anatomico standard (7%)
  const taperTerm = formulaVersion === 'v3' ? ((0.07 * cmCoscia * altezza) / 100) : diffCosciaH;

  // Massa Muscolare Distrettuale (Superiore + Inferiore -> Muscolo Totale FITcompX)
  // v2/v3: bilancia 50/50 radice e mediana coscia per ridurre la sensibilita' al singolo punto di repere,
  // ancora alla continuita' della FFM (solo se idratazione normale) e applica un pavimento fisiologico su Altro/Liquidi.
  const rawSupKg = Math.max(3, isM
    ? (formulaVersion === 'v1'
      ? (2.816280 + 0.567690 * ((cmBraccio * cmBraccio * altezza) / 10000) + 0.028288 * ((cmCoscia * cmCoscia * altezza) / 10000) + 0.077321 * ((cmCosciaMed * cmCosciaMed * altezza) / 10000) + 0.020558 * taperTerm - 0.285065 * diam.gomito - 0.055574 * diam.ginocchio)
      : (2.816280 + 0.567690 * ((cmBraccio * cmBraccio * altezza) / 10000) + 0.051030 * (((cmCoscia * cmCoscia) + (cmCosciaMed * cmCosciaMed)) * altezza / 10000) + 0.020558 * taperTerm - 0.285065 * diam.gomito - 0.055574 * diam.ginocchio))
    : (0.709955 + 0.551140 * ((cmBraccio * cmBraccio * altezza) / 10000) + 0.106193 * ffmKg - 0.028835 * peso - 0.117009)
  );
  const rawInfKg = Math.max(5, isM
    ? (formulaVersion === 'v1'
      ? (3.528241 + 0.117497 * ((cmCoscia * cmCoscia * altezza) / 10000) + 0.351282 * ((cmCosciaMed * cmCosciaMed * altezza) / 10000) + 0.107283 * taperTerm - 0.275037 * diam.ginocchio + 0.010827 * ffmKg)
      : (3.528241 + 0.225920 * (((cmCoscia * cmCoscia) + (cmCosciaMed * cmCosciaMed)) * altezza / 10000) + 0.107283 * taperTerm - 0.275037 * diam.ginocchio + 0.010827 * ffmKg))
    : (formulaVersion === 'v1'
      ? (2.477356 + 0.112072 * ((cmCoscia * cmCoscia * altezza) / 10000) + 0.320665 * ((cmCosciaMed * cmCosciaMed * altezza) / 10000) + 0.017514 * ffmKg - 1.800213)
      : (2.477356 + 0.208810 * (((cmCoscia * cmCoscia) + (cmCosciaMed * cmCosciaMed)) * altezza / 10000) + 0.017514 * ffmKg - 1.800213))
  );
  const rawMuscoloKg = rawSupKg + rawInfKg;

  let adjMuscoloKg = rawMuscoloKg;
  if (formulaVersion === 'v2' || formulaVersion === 'v3') {
    const isWaterShiftCtx = statoIdratazione !== 'normale' || faseCiclo === 'premestruale';
    if (prevRes && !isWaterShiftCtx) {
      const prevFfm = safeNum(prevRes.massaMagra?.kg, safeNum(prevRes.peso, 0) - safeNum(prevRes.grasso?.kg, 0));
      const prevMusc = safeNum(prevRes.muscolo?.kg, 0);
      if (prevFfm > 10 && prevMusc > 5) {
        const prevRatio = Math.max(0.35, Math.min(0.68, prevMusc / prevFfm));
        const expectedFromFfm = ffmKg * prevRatio;
        adjMuscoloKg = 0.70 * rawMuscoloKg + 0.30 * expectedFromFfm;
      }
    }
    if (formulaVersion === 'v3') {
      // Pavimento fisiologico su Altro/Liquidi modulato su profilo attivita' e idratazione
      const minAltroByLvl = statoIdratazione === 'disidratato'
        ? { sedentario: 0.22, attivo_moderato: 0.21, attivo_intenso: 0.195, atleta: 0.19 }
        : { sedentario: 0.25, attivo_moderato: 0.24, attivo_intenso: 0.22, atleta: 0.21 };
      const minAltroRatio = minAltroByLvl[livelloAttivita] ?? 0.23;
      const maxMuscByAltro = Math.max(ffmKg * 0.35, ffmKg - ossaKg - (ffmKg * minAltroRatio));
      adjMuscoloKg = Math.min(adjMuscoloKg, maxMuscByAltro);
    }
    adjMuscoloKg = Math.max(ffmKg * 0.35, Math.min(ffmKg * 0.68, adjMuscoloKg));
  }

  const distScale = rawMuscoloKg > 0 ? (adjMuscoloKg / rawMuscoloKg) : 1;
  const muscoloSuperioreKg = Number((rawSupKg * distScale).toFixed(2));
  const muscoloInferioreKg = Number((rawInfKg * distScale).toFixed(2));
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

  const targets = getAnthropoTargets({ isM, eta, livelloAttivita });
  const hasCustomFat = obiettivoFatPct >= 3 && obiettivoFatPct <= 50;
  const hasCustomPeso = obiettivoPesoKg >= 30 && obiettivoPesoKg <= 250;
  const effFatTarget = hasCustomFat ? Number(obiettivoFatPct.toFixed(1)) : targets.fatOttimale;
  const defaultTargetMuscKg = (ffmKg * targets.muscTargetFfmPct) / 100;
  const defaultNeedMusc = (defaultTargetMuscKg - muscoloKg) > 0.4;
  const defaultFfmAdj = ffmKg + (defaultNeedMusc ? (defaultTargetMuscKg - muscoloKg) : 0);
  const effPesoTarget = hasCustomPeso
    ? Number(obiettivoPesoKg.toFixed(1))
    : Number((defaultFfmAdj / (1 - effFatTarget / 100)).toFixed(1));
  const effFatTargetKg = effPesoTarget * (effFatTarget / 100);
  const effDeltaFatKg = Number((effFatTargetKg - grassoKg).toFixed(1));
  const effDeltaMuscKg = hasCustomPeso
    ? Number(((effPesoTarget - effFatTargetKg) - ffmKg).toFixed(1))
    : Number((defaultTargetMuscKg - muscoloKg).toFixed(1));

  // Generazione diagnosi clinica automatica
  const diagnosi = generaDiagnosiClinica({
    peso,
    eta,
    grassoKg,
    fatPct,
    muscoloKg,
    muscoloPct,
    muscoloSuFFMPct,
    ffmKg,
    scoreSup,
    scoreInf,
    biotipoOsseo,
    isM,
    bmrFITcompX,
    bmrHarrisBenedict,
    statoIdratazione,
    livelloAttivita,
    obiettivoFatPct: hasCustomFat ? effFatTarget : null,
    obiettivoPesoKg: hasCustomPeso ? effPesoTarget : null,
    contesto: { statoIdratazione, stressSonno, ultimoAllenamento, statoAlimentare, faseCiclo },
  });

  return {
    formulaVersion,
    statoIdratazione,
    livelloAttivita,
    contesto: {
      statoIdratazione,
      stressSonno,
      ultimoAllenamento,
      statoAlimentare,
      faseCiclo,
    },
    targetConsigliati: {
      fatPct: effFatTarget,
      pesoTargetKg: effPesoTarget,
      deltaFatKg: effDeltaFatKg,
      deltaMuscKg: effDeltaMuscKg,
      muscoloFfmPct: targets.muscTargetFfmPct,
      isCustom: hasCustomFat || hasCustomPeso,
      obiettivoFatPct: hasCustomFat ? effFatTarget : null,
      obiettivoPesoKg: hasCustomPeso ? effPesoTarget : null,
    },
    repereCosciaMediana: String(input.cosciaMedianaRepere || '').trim(),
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
      essenzialeKg: grassoEssenzialeKg,
      visceraleKg: grassoVisceraleKg,
      sottocutaneoKg: grassoSottocutaneoKg,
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
  eta = 30,
  grassoKg = null,
  fatPct,
  muscoloKg = null,
  muscoloPct,
  muscoloSuFFMPct,
  ffmKg = null,
  scoreSup,
  scoreInf,
  biotipoOsseo,
  isM,
  bmrFITcompX,
  bmrHarrisBenedict,
  statoIdratazione = 'normale',
  livelloAttivita = 'attivo_moderato',
  obiettivoFatPct = null,
  obiettivoPesoKg = null,
  contesto = {},
  lang = 'it',
}) {
  const { fatOttimale: defaultFatTarget, muscTargetFfmPct, livelloAttivita: lvl } = getAnthropoTargets({ isM, eta, livelloAttivita });
  const hasCustomFat = obiettivoFatPct !== null && obiettivoFatPct !== undefined && Number(obiettivoFatPct) >= 3 && Number(obiettivoFatPct) <= 50;
  const hasCustomPeso = obiettivoPesoKg !== null && obiettivoPesoKg !== undefined && Number(obiettivoPesoKg) >= 30 && Number(obiettivoPesoKg) <= 250;
  const fatOttimale = hasCustomFat ? Number(Number(obiettivoFatPct).toFixed(1)) : defaultFatTarget;
  const pesoNum = Number(peso) || 70;
  const actFatKg = grassoKg !== null && grassoKg !== undefined ? Number(grassoKg) : (pesoNum * (Number(fatPct) || 0)) / 100;
  const actFfmKg = ffmKg !== null && ffmKg !== undefined ? Number(ffmKg) : Math.max(10, pesoNum - actFatKg);
  const actMuscKg = muscoloKg !== null && muscoloKg !== undefined ? Number(muscoloKg) : (pesoNum * (Number(muscoloPct) || 0)) / 100;

  const targetMuscKg = (actFfmKg * muscTargetFfmPct) / 100;
  let deltaMuscKg = Number((targetMuscKg - actMuscKg).toFixed(1));
  const needMuscGain = !hasCustomPeso && deltaMuscKg > 0.4;

  const targetFfmAdj = actFfmKg + (needMuscGain ? deltaMuscKg : 0);
  const pesoTargetKg = hasCustomPeso
    ? Number(Number(obiettivoPesoKg).toFixed(1))
    : Number((targetFfmAdj / (1 - fatOttimale / 100)).toFixed(1));
  const fatTargetKg = pesoTargetKg * (fatOttimale / 100);
  const deltaFatKg = Number((fatTargetKg - actFatKg).toFixed(1));
  if (hasCustomPeso) {
    deltaMuscKg = Number(((pesoTargetKg - fatTargetKg) - actFfmKg).toFixed(1));
  }

  const fatDiff = (fatPct - fatOttimale).toFixed(1);
  const bmrDiff = bmrFITcompX - Math.round(bmrHarrisBenedict);

  if (lang === 'en') {
    const bioEn = biotipoOsseo === 'LONGILINEA' ? 'slender' : biotipoOsseo === 'ROBUSTA' ? 'robust' : 'balanced';
    const gFat = fatPct < (isM ? 6.5 : 13.5)
      ? `a very low body fat of ${fatPct}% (optional +${Math.max(0.5, deltaFatKg).toFixed(1)} kg safety reserve), optimal for peak performance.`
      : fatPct <= fatOttimale + 0.5
      ? `an optimal body fat of ${fatPct}% (target ~${fatOttimale}%, maintain current fat mass).`
      : `a body fat of ${fatPct}% (+${fatDiff}% vs ${fatOttimale}% target): recommended fat change ${deltaFatKg.toFixed(1)} kg (target weight ~${pesoTargetKg} kg).`;
    const gMuscGoal = needMuscGain
      ? `Recommended muscle gain: +${deltaMuscKg.toFixed(1)} kg.`
      : `Muscle mass (${muscoloSuFFMPct}% of FFM) is already in target range (0.0 kg needed, maintain).`;
    const gDist = Math.abs(scoreSup - scoreInf) <= 1.0
      ? `Upper (${scoreSup}/10) and lower body (${scoreInf}/10) are well balanced.`
      : scoreInf > scoreSup
      ? `Lower body (${scoreInf}/10) dominates over upper body (${scoreSup}/10); focused upper-body work advised.`
      : `Upper body (${scoreSup}/10) is stronger than lower body (${scoreInf}/10); targeted leg work advised.`;
    const nBmr = bmrDiff > 100
      ? `Active muscle raises real resting BMR to ${bmrFITcompX} kcal/day (+${bmrDiff} kcal vs standard estimates).`
      : `Calculated resting BMR is ${bmrFITcompX} kcal/day.`;
    return `Weight ${peso} kg (${bioEn} bone frame): ${gFat} ${gMuscGoal} ${gDist} ${nBmr}`;
  }

  if (lang === 'fr') {
    const bioFr = biotipoOsseo === 'LONGILINEA' ? 'longiligne' : biotipoOsseo === 'ROBUSTA' ? 'robuste' : 'normoligne';
    const gFat = fatPct < (isM ? 6.5 : 13.5)
      ? `une masse grasse tres basse de ${fatPct}% (+${Math.max(0.5, deltaFatKg).toFixed(1)} kg possibles en reserve), optimale pour la performance.`
      : fatPct <= fatOttimale + 0.5
      ? `une masse grasse optimale de ${fatPct}% (objectif ~${fatOttimale}%, maintien).`
      : `une masse grasse de ${fatPct}% (+${fatDiff}% vs objectif ${fatOttimale}%) : objectif graisse ${deltaFatKg.toFixed(1)} kg (poids cible ~${pesoTargetKg} kg).`;
    const gMuscGoal = needMuscGain
      ? `Gain musculaire conseille : +${deltaMuscKg.toFixed(1)} kg.`
      : `Masse musculaire (${muscoloSuFFMPct}% FFM) dans la cible (0.0 kg a prendre, maintien).`;
    const gDist = Math.abs(scoreSup - scoreInf) <= 1.0
      ? `Haut (${scoreSup}/10) et bas du corps (${scoreInf}/10) bien equilibres.`
      : scoreInf > scoreSup
      ? `Bas du corps (${scoreInf}/10) dominant vs haut (${scoreSup}/10) ; renforcement haut du corps conseille.`
      : `Haut du corps (${scoreSup}/10) tres developpe vs bas (${scoreInf}/10) ; travail jambes conseille.`;
    const nBmr = bmrDiff > 100
      ? `Grace au muscle actif, le MB reel atteint ${bmrFITcompX} kcal/jour (+${bmrDiff} kcal vs standard).`
      : `Le metabolisme de base calcule est de ${bmrFITcompX} kcal/jour.`;
    return `Poids ${peso} kg (morphotype ${bioFr}) : ${gFat} ${gMuscGoal} ${gDist} ${nBmr}`;
  }

  if (lang === 'de') {
    const bioDe = biotipoOsseo === 'LONGILINEA' ? 'schlank' : biotipoOsseo === 'ROBUSTA' ? 'kraeftig' : 'ausgeglichen';
    const gFat = fatPct < (isM ? 6.5 : 13.5)
      ? `sehr niedriges Koerperfett von ${fatPct}% (+${Math.max(0.5, deltaFatKg).toFixed(1)} kg Reserve optional).`
      : fatPct <= fatOttimale + 0.5
      ? `ein optimales Koerperfett von ${fatPct}% (Ziel ~${fatOttimale}%, halten).`
      : `ein Koerperfett von ${fatPct}% (+${fatDiff}% ueber Ziel ${fatOttimale}%): empfohlene Fettabnahme ${deltaFatKg.toFixed(1)} kg (Zielgewicht ~${pesoTargetKg} kg).`;
    const gMuscGoal = needMuscGain
      ? `Empfohlener Muskelaufbau: +${deltaMuscKg.toFixed(1)} kg.`
      : `Muskelmasse (${muscoloSuFFMPct}% FFM) bereits im Zielbereich (0.0 kg noetig, halten).`;
    const gDist = Math.abs(scoreSup - scoreInf) <= 1.0
      ? `Ober- (${scoreSup}/10) und Unterkoerper (${scoreInf}/10) sind ausgeglichen.`
      : scoreInf > scoreSup
      ? `Unterkoerper (${scoreInf}/10) staerker als Oberkoerper (${scoreSup}/10); Oberkoerpertraining empfohlen.`
      : `Oberkoerper (${scoreSup}/10) staerker als Unterkoerper (${scoreInf}/10); Beintraining empfohlen.`;
    const nBmr = bmrDiff > 100
      ? `Aktive Muskelmasse hebt den realen Grundumsatz auf ${bmrFITcompX} kcal/Tag (+${bmrDiff} kcal vs Standard).`
      : `Berechneter Grundumsatz: ${bmrFITcompX} kcal/Tag.`;
    return `Gewicht ${peso} kg (${bioDe}er Knochenbau): ${gFat} ${gMuscGoal} ${gDist} ${nBmr}`;
  }

  const lvlLabelIt = lvl === 'atleta'
    ? 'profilo Atleta'
    : lvl === 'attivo_intenso'
    ? 'profilo Attivo Intenso'
    : lvl === 'sedentario'
    ? 'profilo Sedentario'
    : 'profilo Attivo Moderato';

  let giudizioGrasso = '';
  if (hasCustomFat || hasCustomPeso) {
    giudizioGrasso = `grasso corporeo al ${fatPct}%. Obiettivo personalizzato: ${pesoTargetKg} kg al ${fatOttimale}% di grasso (variazione grasso ${deltaFatKg >= 0 ? '+' : ''}${deltaFatKg.toFixed(1)} kg, massa magra ${deltaMuscKg >= 0 ? '+' : ''}${deltaMuscKg.toFixed(1)} kg).`;
  } else if (fatPct < (isM ? 5.5 : 12.0)) {
    giudizioGrasso = `grasso corporeo al ${fatPct}% (molto contenuto; eventuale margine +${Math.max(0.5, deltaFatKg).toFixed(1)} kg di riserva fisiologica), ottimale per la definizione.`;
  } else if (Math.abs(fatPct - fatOttimale) <= 0.6 || fatPct < fatOttimale) {
    giudizioGrasso = `grasso corporeo al ${fatPct}% (in linea col target ${fatOttimale}%, variazione grasso ~0.0 kg: mantenimento).`;
  } else {
    giudizioGrasso = `grasso corporeo al ${fatPct}% (+${fatDiff}% rispetto al target ${fatOttimale}%): obiettivo variazione grasso ${deltaFatKg.toFixed(1)} kg (peso target ~${pesoTargetKg} kg).`;
  }

  const obiettivoMuscolo = hasCustomPeso
    ? ''
    : needMuscGain
    ? `Obiettivo muscolo: consigliato un incremento di +${deltaMuscKg.toFixed(1)} kg di massa muscolare (attualmente ${muscoloSuFFMPct}% su massa magra).`
    : `Obiettivo muscolo: massa muscolare gia' adeguata (${muscoloSuFFMPct}% su massa magra, 0.0 kg da prendere: mantenimento).`;

  let giudizioDistretti = '';
  if (Math.abs(scoreSup - scoreInf) <= 1.0) {
    giudizioDistretti = `Distretti muscolari ben bilanciati tra superiore (${scoreSup}/10) e inferiore (${scoreInf}/10).`;
  } else if (scoreInf > scoreSup) {
    giudizioDistretti = `Distretto inferiore (${scoreInf}/10) dominante rispetto al superiore (${scoreSup}/10): consigliato richiamo parte alta.`;
  } else {
    giudizioDistretti = `Distretto superiore (${scoreSup}/10) dominante rispetto all'inferiore (${scoreInf}/10): consigliato richiamo arti inferiori.`;
  }

  const notaBmr = bmrDiff > 100
    ? `Metabolismo basale reale stimato a ${bmrFITcompX} kcal/die (+${bmrDiff} kcal rispetto alle stime generiche).`
    : `Metabolismo basale calcolato: ${bmrFITcompX} kcal/die.`;

  const ctxNotes = [];
  if (statoIdratazione === 'disidratato') ctxNotes.push('idratazione scarica/disidratata');
  else if (statoIdratazione === 'ritenzione') ctxNotes.push('ritenzione/carico idrico');
  if (contesto?.ultimoAllenamento === 'oggi') ctxNotes.push('allenamento svolto in giornata');
  else if (contesto?.ultimoAllenamento === 'ieri') ctxNotes.push('allenamento ieri');
  if (contesto?.statoAlimentare === 'post_pasto') ctxNotes.push('rilevazione post-pasto');
  else if (contesto?.statoAlimentare === 'digiuno') ctxNotes.push('a digiuno');
  if (contesto?.stressSonno) ctxNotes.push(`sonno/stress ${contesto.stressSonno}/5`);
  if (!isM && contesto?.faseCiclo && contesto.faseCiclo !== 'normale') ctxNotes.push(`fase ciclo: ${contesto.faseCiclo}`);
  const notaCtxIt = ctxNotes.length > 0 ? ` Contesto visita: ${ctxNotes.join(', ')}.` : '';

  return `Peso ${peso} kg (${lvlLabelIt}, struttura ossea ${biotipoOsseo.toLowerCase()}): ${giudizioGrasso}${obiettivoMuscolo ? ' ' + obiettivoMuscolo : ''} ${giudizioDistretti} ${notaBmr}${notaCtxIt}`;
}

export function formatDiagnosiClinica(res, lang = 'it') {
  if (!res) return '';
  if (!res.grasso || !res.muscolo || !res.metabolismo) return res.diagnosi || '';
  return generaDiagnosiClinica({
    peso: res.peso,
    eta: res.eta ?? 30,
    grassoKg: res.grasso.kg,
    fatPct: res.grasso.pct,
    muscoloKg: res.muscolo.kg,
    muscoloPct: res.muscolo.pct,
    muscoloSuFFMPct: res.muscolo.suMassaMagraPct ?? res.muscolo.pct_ffm,
    ffmKg: res.massaMagra?.kg,
    scoreSup: res.muscolo.superioreScore ?? res.muscolo.scoreSup ?? 5,
    scoreInf: res.muscolo.inferioreScore ?? res.muscolo.scoreInf ?? 5,
    biotipoOsseo: res.ossa?.biotipo || 'NORMOLINEA',
    isM: String(res.sesso || 'M').toUpperCase() !== 'F',
    bmrFITcompX: res.metabolismo.bmrFITcompX,
    bmrHarrisBenedict: res.metabolismo.bmrHarrisBenedict,
    statoIdratazione: res.statoIdratazione || 'normale',
    livelloAttivita: res.livelloAttivita || 'attivo_moderato',
    obiettivoFatPct: res.targetConsigliati?.obiettivoFatPct ?? null,
    obiettivoPesoKg: res.targetConsigliati?.obiettivoPesoKg ?? null,
    contesto: res.contesto || {},
    lang,
  });
}

/**
 * Analisi clinica riservata al solo dottore: confronta visita attuale vs precedente vs -1 anno
 */
export function buildDoctorClinicalComparison({ curVisit, prevVisit = null, yearAgoVisit = null } = {}) {
  const extract = (v) => {
    if (!v) return null;
    const r = v.risultati || {};
    const inp = v.input || {};
    const mis = v.misure || {};
    const plSrc = r.pliche || mis.pliche || {};
    const ciSrc = r.circ || r.circonferenze || mis.circonferenze || {};
    const diSrc = r.diam || r.diametri || mis.diametri || {};
    const pl = {
      tricipite: safeNum(inp.tricipite, safeNum(plSrc.tricipite, 0)),
      scapola: safeNum(inp.scapola ?? inp.sottoscapola, safeNum(plSrc.scapola ?? plSrc.sottoscapola, 0)),
      torace: safeNum(inp.torace, safeNum(plSrc.torace, 0)),
      addominale: safeNum(inp.addominale, safeNum(plSrc.addominale, 0)),
      iliaca: safeNum(inp.iliaca, safeNum(plSrc.iliaca, 0)),
      coscia: safeNum(inp.coscia, safeNum(plSrc.coscia, 0)),
    };
    const sum6 = Number((pl.tricipite + pl.scapola + pl.torace + pl.addominale + pl.iliaca + pl.coscia).toFixed(1));
    const tronco = Number((pl.scapola + pl.torace + pl.addominale + pl.iliaca).toFixed(1));
    const arti = Number((pl.tricipite + pl.coscia).toFixed(1));
    const ci = {
      braccio: safeNum(inp.braccio, safeNum(ciSrc.braccio, 0)),
      vita: safeNum(inp.vita, safeNum(ciSrc.vita, 0)),
      fianchi: safeNum(inp.fianchi, safeNum(ciSrc.fianchi, 0)),
      cosciaRadice: safeNum(inp.cosciaRadice, safeNum(ciSrc.cosciaRadice ?? ciSrc.coscia_radice, 0)),
      cosciaMediana: safeNum(inp.cosciaMediana, safeNum(ciSrc.cosciaMediana ?? ciSrc.coscia_mediana, 0)),
    };
    const di = {
      polso: safeNum(inp.polso, safeNum(diSrc.polso, 0)),
      gomito: safeNum(inp.gomito, safeNum(diSrc.gomito, 0)),
      ginocchio: safeNum(inp.ginocchio, safeNum(diSrc.ginocchio, 0)),
      caviglia: safeNum(inp.caviglia, safeNum(diSrc.caviglia, 0)),
    };
    const peso = safeNum(r.peso, safeNum(inp.peso, 0));
    const fatPct = safeNum(r.grasso?.pct, 0);
    const fatKg = safeNum(r.grasso?.kg, Number(((peso * fatPct) / 100).toFixed(2)));
    const muscKg = safeNum(r.muscolo?.kg, 0);
    const muscFfmPct = safeNum(r.muscolo?.suMassaMagraPct ?? r.muscolo?.pct_ffm, 0);
    const supKg = safeNum(r.muscolo?.superioreKg, 0);
    const infKg = safeNum(r.muscolo?.inferioreKg, 0);
    const ossaKg = safeNum(r.ossa?.kg, 0);
    const altroKg = safeNum(r.altro?.kg, Number((peso - fatKg - muscKg - ossaKg).toFixed(2)));
    const altroPct = safeNum(r.altro?.pct, peso > 0 ? Number(((altroKg / peso) * 100).toFixed(2)) : 0);
    const bmrFit = safeNum(r.metabolismo?.bmrFITcompX, 0);
    const bmrHb = safeNum(r.metabolismo?.bmrHarrisBenedict, 0);
    const ctx = r.contesto || {};
    return {
      data: v.data || inp.dataVisita || '-',
      sesso: String(r.sesso || inp.sesso || 'M').toUpperCase(),
      eta: safeNum(r.eta, safeNum(inp.eta, 0)),
      peso,
      fatPct,
      fatKg,
      muscKg,
      muscFfmPct,
      supKg,
      infKg,
      ossaKg,
      altroKg,
      altroPct,
      bmrFit,
      bmrHb,
      whr: safeNum(typeof r.whr === 'object' ? r.whr?.valore : r.whr, ci.fianchi > 0 ? Number((ci.vita / ci.fianchi).toFixed(2)) : 0),
      pliche: pl,
      sum6,
      tronco,
      arti,
      circ: ci,
      diam: di,
      repere: String(inp.cosciaMedianaRepere || r.repereCosciaMediana || '').trim(),
      livelloAttivita: r.livelloAttivita || inp.livelloAttivita || '',
      statoIdratazione: r.statoIdratazione || ctx.statoIdratazione || inp.statoIdratazione || 'normale',
      stressSonno: ctx.stressSonno ?? inp.stressSonno ?? null,
      ultimoAllenamento: ctx.ultimoAllenamento || inp.ultimoAllenamento || '',
      statoAlimentare: ctx.statoAlimentare || inp.statoAlimentare || '',
      faseCiclo: ctx.faseCiclo || inp.faseCiclo || '',
      target: r.targetConsigliati || null,
    };
  };

  const cur = extract(curVisit);
  const prev = extract(prevVisit);
  const yr = extract(yearAgoVisit);
  if (!cur) return { cur: null, prev: null, yr: null, alerts: [], notes: [] };

  const fmtD = (v, unit = '') => `${v > 0 ? '+' : ''}${v.toFixed(1)}${unit}`;
  const alerts = [];
  const notes = [];

  // 1. Controllo qualità misure attuali
  if (cur.circ.cosciaMediana > 0 && cur.circ.cosciaRadice > 0 && cur.circ.cosciaMediana > cur.circ.cosciaRadice) {
    alerts.push(`Coscia mediana (${cur.circ.cosciaMediana} cm) > radice (${cur.circ.cosciaRadice} cm): possibile inversione o repere preso troppo in alto.`);
  }
  if (cur.statoIdratazione === 'disidratato') {
    alerts.push('Rilevazione segnata in stato di DISIDRATAZIONE/SCARICO: possibile sottostima peso/liquidi e leggere variazioni di circonferenza.');
  } else if (cur.statoIdratazione === 'ritenzione') {
    alerts.push('Rilevazione segnata in RITENZIONE/CARICO: surplus ponderale riflesso su Altro/Liquidi (ancoraggio FFM disattivato).');
  }
  if (cur.statoAlimentare === 'post_pasto') {
    alerts.push('Visita effettuata POST-PASTO: 0.5-1.0 kg aggiuntivi possono ricadere su Altro/Liquidi.');
  }
  if (cur.sesso === 'F' && cur.faseCiclo === 'premestruale') {
    alerts.push('Fase PREMESTRUALE segnalata: eventuale ritenzione idrica di 1-2 kg e fisiologica.');
  }
  if (cur.stressSonno && Number(cur.stressSonno) <= 2) {
    notes.push(`Recupero critico (Sonno/Stress ${cur.stressSonno}/5): valutare ritenzione da cortisolo e sostenibilita del deficit.`);
  }
  if (cur.ultimoAllenamento === 'oggi') {
    notes.push('Allenamento svolto in giornata: possibile lieve pump/edema muscolare locale o scarico glicogeno.');
  }

  // 2. Confronto con visita precedente
  if (prev) {
    const dPeso = cur.peso - prev.peso;
    const dFat = cur.fatKg - prev.fatKg;
    const dFatPct = cur.fatPct - prev.fatPct;
    const dMusc = cur.muscKg - prev.muscKg;
    const dAltro = cur.altroKg - prev.altroKg;
    const dSum6 = cur.sum6 - prev.sum6;
    const dTronco = cur.tronco - prev.tronco;
    const dArti = cur.arti - prev.arti;
    const dMed = cur.circ.cosciaMediana - prev.circ.cosciaMediana;
    const dRad = cur.circ.cosciaRadice - prev.circ.cosciaRadice;
    const dBra = cur.circ.braccio - prev.circ.braccio;

    if (Math.abs(dMed) >= 1.5 && Math.abs(dRad) < 1.0) {
      alerts.push(`Sospetto spostamento repere coscia mediana: ${fmtD(dMed, ' cm')} a fronte di radice quasi ferma (${fmtD(dRad, ' cm')}).`);
    }
    if (Math.abs(cur.diam.gomito - prev.diam.gomito) >= 0.3 || Math.abs(cur.diam.ginocchio - prev.diam.ginocchio) >= 0.3) {
      alerts.push('Diametri ossei (gomito/ginocchio) variati rispetto alla visita precedente: influiscono sul calcolo del muscolo.');
    }
    if (Math.abs(dAltro) >= 0.8 && Math.abs(dFat) < 0.5) {
      alerts.push(`Forte componente idrica/glicogeno: Altro/Liquidi ${fmtD(dAltro, ' kg')} con grasso quasi stabile (${fmtD(dFat, ' kg')}).`);
    }

    if (dFat <= -0.3 && dMusc >= -0.2) {
      notes.push(`Ricomposizione favorevole vs ${prev.data}: Grasso ${fmtD(dFat, ' kg')} (${fmtD(dFatPct, '%')}), Muscolo ${fmtD(dMusc, ' kg')}, Peso ${fmtD(dPeso, ' kg')}.`);
    } else if (dFat > 0.3 && dMusc < -0.3) {
      notes.push(`Trend da correggere vs ${prev.data}: Grasso ${fmtD(dFat, ' kg')} (${fmtD(dFatPct, '%')}) e Muscolo ${fmtD(dMusc, ' kg')}. Verificare introito proteico, aderenza e carico allenante.`);
    } else {
      notes.push(`Variazione vs ${prev.data}: Peso ${fmtD(dPeso, ' kg')}, Grasso ${fmtD(dFat, ' kg')} (${fmtD(dFatPct, '%')}), Muscolo ${fmtD(dMusc, ' kg')}, Altro ${fmtD(dAltro, ' kg')}.`);
    }

    if (cur.sum6 > 0 && prev.sum6 > 0) {
      notes.push(`Plicometria vs ${prev.data}: Somma 6 pliche ${fmtD(dSum6, ' mm')} (Tronco ${fmtD(dTronco, ' mm')}, Arti ${fmtD(dArti, ' mm')}) | Vita ${fmtD(cur.circ.vita - prev.circ.vita, ' cm')}, Braccio ${fmtD(dBra, ' cm')}.`);
    }
  } else {
    notes.push(`Prima rilevazione registrata (${cur.data}): nessun controllo precedente disponibile per il calcolo dei delta.`);
  }

  // 3. Confronto stagionale (-1 anno)
  if (yr) {
    const dyPeso = cur.peso - yr.peso;
    const dyFat = cur.fatKg - yr.fatKg;
    const dyFatPct = cur.fatPct - yr.fatPct;
    const dyMusc = cur.muscKg - yr.muscKg;
    const dySum6 = cur.sum6 - yr.sum6;
    const dyVita = cur.circ.vita - yr.circ.vita;
    notes.push(`Confronto stagionale (~1 anno fa, ${yr.data}): Peso ${fmtD(dyPeso, ' kg')}, Grasso ${fmtD(dyFat, ' kg')} (${fmtD(dyFatPct, '%')}), Muscolo ${fmtD(dyMusc, ' kg')}, Somma pliche ${fmtD(dySum6, ' mm')}, Vita ${fmtD(dyVita, ' cm')}.`);
  }

  // 4. Sintesi obiettivi
  if (cur.target?.pesoTargetKg) {
    notes.push(`Obiettivo (${cur.target.isCustom ? 'personalizzato' : 'profilo'}): ${cur.target.pesoTargetKg} kg al ${cur.target.fatPct}% grasso -> Grasso ${fmtD(cur.target.deltaFatKg || 0, ' kg')}, Magra/Muscolo ${fmtD(cur.target.deltaMuscKg || 0, ' kg')}.`);
  }

  return { cur, prev, yr, alerts, notes };
}
