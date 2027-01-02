import { ALIMENTI_DB } from './alimenti_db';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { expandFoodTerms, normalizeSearchText } from './lingue';
export { generaCodiceSicuro, calcolaAntropometria, BENCHMARKS, COLORBLIND_PALETTE } from './antropometria';

export const STORAGE_KEY = '@bsportlab_v10';

export const MEALS = ['Colazione', 'Pranzo', 'Merenda', 'Cena'];
export const COMPONI_MEALS_WITH_SNACK = ['Colazione', 'Spuntino mattina', 'Pranzo', 'Merenda', 'Cena'];
export const ATHLETE_MEALS = ['Colazione', 'Pranzo', 'Merenda', 'Cena', 'Pre-nanna'];
export const ATHLETE_REST_MEALS = ['Colazione', 'Spuntino mattina', 'Pranzo', 'Merenda', 'Cena', 'Pre-nanna'];
export const ALL_COMPONI_MEALS_ORDER = ['Colazione', 'Spuntino mattina', 'Pranzo', 'Merenda', 'Cena', 'Pre-nanna'];

export function getComponiMealsOrder(daily) {
  const targets = daily?.mealTargets;
  if (targets && typeof targets === 'object') {
    const ordered = ALL_COMPONI_MEALS_ORDER.filter((m) => Boolean(targets[m]));
    if (ordered.length > 0) return ordered;
  }
  const isAthlete = daily?.metodo === 'ATLETA' || Boolean(targets?.['Pre-nanna']);
  if (isAthlete) {
    return daily?.hasWorkout ? ATHLETE_MEALS : ATHLETE_REST_MEALS;
  }
  if (daily?.metodo === 'BENESSERE' || daily?.metodo === 'FITNESS') {
    return COMPONI_MEALS_WITH_SNACK;
  }
  return MEALS;
}
export const DAYS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
export const WORKOUT_SLOTS = [
  ['none', '🛌 Nessun allenamento'],
  ['fasted', '🌅 Digiuno (Pre-Colazione)'],
  ['morning', '☀️ Mattina (Dopo Colazione)'],
  ['lunch', '🕛 Pausa Pranzo'],
  ['afternoon', '🌇 Pomeriggio (Pre-Cena)'],
  ['evening', '🌙 Sera (Dopo Cena)'],
];
export const MOODS = [
  ['ready', '⚡ Già pronto / Zero fornelli (2 min)', 'Solo piatti freddi o assemblaggi senza cottura'],
  ['cook', '👨‍🍳 Ho voglia di cucinare', 'Piatti caldi, gourmet e ricette ai fornelli'],
  ['box', '🥡 Schiscetta / Fuori casa', 'Comodi da preparare e portare al lavoro o uni'],
  ['all', '🎲 Sorprendimi (Tutte le idee)', 'Mostra tutto il ricettario B-sportlab'],
];
export const SWEET_SAVORY = [['all', '🌍 Tutte'], ['sweet', '🍯 Dolce'], ['savory', '🥑 Salato']];
export const SEASONS = [['all', '🌍 Tutte le Stagioni'], ['summer', '☀️ Estate / Primavera'], ['winter', '❄️ Autunno / Inverno']];
export const FILTERS = [['gf', 'Senza Glutine'], ['lf', 'Senza Lattosio'], ['veg', 'Vegetariano'], ['vegan', 'Vegano']];

export const PROFILI = [
  ['BENESSERE', '🌱 Benessere (Singola Giornata)'],
  ['FITNESS', '⚡ Fitness / Amatoriale (Riposo + Workout)'],
  ['ATLETA', '🔥 Atleta / Performance (Microciclo Avanzato)'],
];

export const MOMENTI_INTEGRATORI = [
  ['colazione', '🌅 Mattina / Colazione'],
  ['pranzo', '🕛 Pranzo'],
  ['cena', '🌙 Sera / Cena'],
  ['notte', '🛌 Prima di dormire'],
  ['dopo_allenamento', '🥤 Dopo Allenamento'],
  ['pre_wo', '⚡ Pre-Workout (30 min prima)'],
  ['intra_wo', '🚴 Intra-Workout (nella borraccia)'],
  ['post_wo', '🥤 Post-Workout (Recupero immediato)'],
  ['tutti', '🌍 In qualsiasi momento'],
];

export function trMomentoIntegratore(id, lang = 'it') {
  if (lang === 'en') {
    const enMap = {
      colazione: '🌅 Morning / Breakfast',
      pranzo: '🕛 Lunch',
      cena: '🌙 Evening / Dinner',
      notte: '🛌 Before bed',
      dopo_allenamento: '🥤 After workout',
      pre_wo: '⚡ Pre-Workout (30 min before)',
      intra_wo: '🚴 Intra-Workout (in bottle)',
      post_wo: '🥤 Post-Workout (Immediate recovery)',
      tutti: '🌍 Anytime',
    };
    if (enMap[id]) return enMap[id];
  }
  if (lang === 'fr') {
    const frMap = {
      colazione: '🌅 Matin / Petit-déj',
      pranzo: '🕛 Déjeuner',
      cena: '🌙 Soir / Dîner',
      notte: '🛌 Avant de dormir',
      dopo_allenamento: '🥤 Après l’entraînement',
      pre_wo: '⚡ Pré-Workout (30 min avant)',
      intra_wo: '🚴 Intra-Workout (dans la gourde)',
      post_wo: '🥤 Post-Workout (Récupération immédiate)',
      tutti: '🌍 À tout moment',
    };
    if (frMap[id]) return frMap[id];
  }
  if (lang === 'de') {
    const deMap = {
      colazione: '🌅 Morgens / Frühstück',
      pranzo: '🕛 Mittagessen',
      cena: '🌙 Abends / Abendessen',
      notte: '🛌 Vor dem Schlafen',
      dopo_allenamento: '🥤 Nach dem Training',
      pre_wo: '⚡ Pre-Workout (30 Min. vorher)',
      intra_wo: '🚴 Intra-Workout (in der Trinkflasche)',
      post_wo: '🥤 Post-Workout (Sofortige Regeneration)',
      tutti: '🌍 Jederzeit',
    };
    if (deMap[id]) return deMap[id];
  }
  const found = MOMENTI_INTEGRATORI.find((m) => m[0] === id);
  return found ? found[1] : String(id || '');
}

export const DEFAULT_DOCTOR_SUPPLEMENTS = [
  { nome: 'Creatina monoidrato', dose: '5g', momento: 'post_wo' },
  { nome: 'Omega 3 (EPA/DHA)', dose: '2 cps', momento: 'colazione' },
  { nome: 'Vitamina D3', dose: '2000 UI', momento: 'colazione' },
  { nome: 'Magnesio bisglicinato', dose: '300mg', momento: 'notte' },
  { nome: 'Proteine Whey Isolate', dose: '30g', momento: 'post_wo' },
  { nome: 'Multivitaminico', dose: '1 cps', momento: 'colazione' },
  { nome: 'Beta Alanina', dose: '3.2g', momento: 'pre_wo' },
  { nome: 'Caffeina anidra', dose: '200mg', momento: 'pre_wo' },
  { nome: 'Melatonina', dose: '1mg', momento: 'notte' },
  { nome: 'Elettroliti / Sali', dose: '1 bustina in 500ml', momento: 'intra_wo' },
  { nome: 'Glutammina', dose: '5g', momento: 'post_wo' },
  { nome: 'Zinco & Selenio', dose: '1 cps', momento: 'cena' },
];

export const POST_WORKOUT_PRESETS = [
  { label: '🥤 Anastasia / Cracchiolo (36P / 40C)', nome: 'Recovery Shake', p: '36', c: '40', f: '0' },
  { label: '🥤 Recovery (23P / 30C)', nome: 'Recovery Shake', p: '23', c: '30', f: '0' },
];

export const calcGPerKg = (grams, weight) => {
  const w = parseFloat(String(weight || 70).replace(',', '.')) || 70;
  const g = parseFloat(String(grams || 0).replace(',', '.')) || 0;
  return (g / w).toFixed(1);
};

export function calcAthleteMacrosFromKj({
  peso = 70,
  bmr = 1500,
  coeffLaf = 1.2,
  kj = 0,
  baseKj = null,
  baseP = 0,
  baseF = 0,
  baseC = 0,
} = {}) {
  const w = parseFloat(String(peso || 70).replace(',', '.')) || 70;
  const bmrNum = parseFloat(String(bmr || 1500).replace(',', '.')) || 1500;
  const lafNum = parseFloat(String(coeffLaf || 1.2).replace(',', '.')) || 1.2;
  const kjNum = Math.max(0, Math.round(parseFloat(String(kj || 0).replace(',', '.')) || 0));
  const kcalGiorno = Math.round(bmrNum * lafNum + kjNum);

  const minP = Math.round(w * 1.8);
  const maxP = Math.round(w * 4.0);
  const minF = Math.round(w * 0.8);
  const maxF = Math.round(w * 1.6);

  const hasBase = baseP > 0 && baseC > 0 && baseKj !== null && baseKj !== undefined;
  const baseKjNum = hasBase ? Math.max(0, Math.round(parseFloat(String(baseKj || 0).replace(',', '.')) || 0)) : 0;

  if (hasBase && kjNum === baseKjNum) {
    return {
      p: Math.round(baseP),
      f: Math.round(baseF),
      c: Math.round(baseC),
      kcalGiorno,
    };
  }

  let p;
  let f;

  if (!hasBase) {
    const t = Math.min(1, Math.max(0, kjNum / 7000));
    p = Math.round(minP + t * (maxP - minP));
    f = Math.round(minF + t * (maxF - minF));
  } else if (kjNum > baseKjNum) {
    const startKj = Math.min(7000, baseKjNum);
    const startP = Math.round(baseP);
    const startF = Math.round(baseF);
    const denom = Math.max(1, 7000 - startKj);
    const t = Math.min(1, Math.max(0, (kjNum - startKj) / denom));
    p = Math.min(maxP, Math.max(startP, Math.round(startP + t * Math.max(0, maxP - startP))));
    f = Math.min(maxF, Math.max(startF, Math.round(startF + t * Math.max(0, maxF - startF))));
  } else {
    const startKj = Math.max(1, baseKjNum);
    const startP = Math.round(baseP);
    const startF = Math.round(baseF);
    const t = Math.min(1, Math.max(0, kjNum / startKj));
    const lowP = Math.min(startP, minP);
    const lowF = Math.min(startF, minF);
    p = Math.round(lowP + t * (startP - lowP));
    f = Math.round(lowF + t * (startF - lowF));
  }

  const kcalFromPF = p * 4 + f * 9;
  const c = Math.max(80, Math.round((kcalGiorno - kcalFromPF) / 4));

  return { p, f, c, kcalGiorno };
}

// Ricalcola kJ, recovery e target_macro giornalieri per un giorno Atleta
export function recalcAthleteDayWithKj({
  dayObj = {},
  nextKj1,
  nextKj2,
  peso = 70,
  bmr = 1500,
  coeffLaf = 1.2,
  defaultPost = null,
} = {}) {
  const kj1Raw = nextKj1 !== undefined ? nextKj1 : (dayObj.kj ?? '0');
  const kj2Raw = nextKj2 !== undefined ? nextKj2 : (dayObj.kj2 ?? '0');
  const kj1Num = Math.max(0, toNum(kj1Raw) || 0);
  const kj2Num = dayObj.has_wo2 ? Math.max(0, toNum(kj2Raw) || 0) : 0;
  const totalKj = kj1Num + kj2Num;

  const calcAtleta = calcAthleteMacrosFromKj({
    peso,
    bmr,
    coeffLaf,
    kj: totalKj,
  });

  const curRec = dayObj.recovery || {};
  const recIsEmpty =
    (!curRec.nome || !String(curRec.nome).trim()) &&
    (toNum(curRec.p) || 0) === 0 &&
    (toNum(curRec.c) || 0) === 0 &&
    (toNum(curRec.f) || 0) === 0;
  const postDef = defaultPost || {};
  const nextRecovery =
    totalKj < 1500
      ? { p: '0', c: '0', f: '0', nome: '' }
      : recIsEmpty
      ? {
          nome: postDef.nome || 'Recovery Shake',
          p: String(postDef.p || '30'),
          c: String(postDef.c || '40'),
          f: String(postDef.f || '2'),
        }
      : curRec;

  return {
    ...dayObj,
    kj: String(kj1Raw),
    ...(dayObj.has_wo2 ? { kj2: String(kj2Raw) } : {}),
    recovery: nextRecovery,
    target_macro: {
      ...(dayObj.target_macro || {}),
      p: String(calcAtleta.p),
      f: String(calcAtleta.f),
      c: String(calcAtleta.c),
    },
  };
}

export function calcAthleteMealCarbs({ peso = 70, remC = 200, kjOggi = 0 } = {}) {
  const w = parseFloat(String(peso || 70).replace(',', '.')) || 70;
  const totalRemC = Math.max(0, Math.round(parseFloat(String(remC || 0).replace(',', '.')) || 0));
  const kj = Math.max(0, parseFloat(String(kjOggi || 0).replace(',', '.')) || 0);

  if (kj <= 0) {
    const cCol = Math.round(totalRemC * 0.22);
    const cSpu = Math.round(totalRemC * 0.10);
    const cPra = Math.round(totalRemC * 0.33);
    const cMer = Math.round(totalRemC * 0.12);
    const cCen = Math.max(0, totalRemC - cCol - cSpu - cPra - cMer);
    return {
      Colazione: cCol,
      'Spuntino mattina': cSpu,
      Pranzo: cPra,
      Merenda: cMer,
      Cena: cCen,
      colazioneIsPeri: false,
    };
  }

  if (kj >= 1500) {
    // Regola 2.0 g/kg solo a Colazione quando kJ >= 1500; Pranzo non fisso e sempre > Cena
    const targetCol = Math.round(w * 2.0);
    const cCol = Math.min(targetCol, Math.round(totalRemC * 0.45));
    const restC = Math.max(0, totalRemC - cCol);
    const cPra = Math.round(restC * 0.48);
    const cCen = Math.round(restC * 0.35);
    const cMer = Math.max(0, restC - cPra - cCen);
    return {
      Colazione: cCol,
      Pranzo: cPra,
      Merenda: cMer,
      Cena: cCen,
      colazioneIsPeri: true,
    };
  }

  // 0 < kJ < 1500: nessuna regola fissa 2.0 g/kg a Colazione; Pranzo sempre > Cena
  const cCol = Math.round(totalRemC * 0.24);
  const cPra = Math.round(totalRemC * 0.36);
  const cMer = Math.round(totalRemC * 0.14);
  const cCen = Math.max(0, totalRemC - cCol - cPra - cMer);
  return {
    Colazione: cCol,
    Pranzo: cPra,
    Merenda: cMer,
    Cena: cCen,
    colazioneIsPeri: false,
  };
}

// Ripartizione pasti Fitness (con supporto opzionale per pasti_custom e fascia oraria)
export function calcFitnessMealTargets({
  remP = 0,
  remF = 0,
  remC = 0,
  hasWorkout = false,
  slots = ['afternoon'],
  boostMult = 1.45,
  pastiCustom = null,
} = {}) {
  const fitSlots = Array.isArray(slots) && slots.length > 0 ? slots : ['afternoon'];
  const protectedMeals = new Set();
  if (hasWorkout) {
    fitSlots.forEach((sl) => {
      if (sl === 'fasted') protectedMeals.add('Colazione');
      if (sl === 'morning') { protectedMeals.add('Colazione'); protectedMeals.add('Pranzo'); }
      if (sl === 'lunch') { protectedMeals.add('Colazione'); protectedMeals.add('Pranzo'); }
      if (sl === 'afternoon') { protectedMeals.add('Pranzo'); protectedMeals.add('Merenda'); protectedMeals.add('Cena'); }
      if (sl === 'evening') { protectedMeals.add('Merenda'); protectedMeals.add('Cena'); }
    });
    if (protectedMeals.size === 0) protectedMeals.add('Merenda');
  }

  const weightsP = { Colazione: 0.20, 'Spuntino mattina': 0.10, Pranzo: 0.30, Merenda: 0.12, Cena: 0.28 };
  const weightsF = { Colazione: 0.18, 'Spuntino mattina': 0.10, Pranzo: 0.32, Merenda: 0.12, Cena: 0.28 };
  const baseWeightsC = { Colazione: 0.22, 'Spuntino mattina': 0.10, Pranzo: 0.33, Merenda: 0.12, Cena: 0.23 };
  const skipMorningSnack = hasWorkout && fitSlots.includes('morning');
  const fitnessMeals = skipMorningSnack ? MEALS : COMPONI_MEALS_WITH_SNACK;

  let customSumP = 0;
  let customSumF = 0;
  let customSumC = 0;
  const customMap = {};
  const autoMeals = [];

  fitnessMeals.forEach((m) => {
    const cm = pastiCustom?.[m];
    const hasCustom = Boolean(
      cm &&
      ((cm.p !== undefined && cm.p !== null && cm.p !== '') ||
       (cm.c !== undefined && cm.c !== null && cm.c !== '') ||
       (cm.f !== undefined && cm.f !== null && cm.f !== ''))
    );
    if (hasCustom) {
      const cp = toNum(cm.p);
      const cf = toNum(cm.f);
      const cc = toNum(cm.c);
      customMap[m] = { p: cp, f: cf, c: cc };
      customSumP += cp;
      customSumF += cf;
      customSumC += cc;
    } else {
      autoMeals.push(m);
    }
  });

  const targetRemP = Math.max(0, remP - customSumP);
  const targetRemF = Math.max(0, remF - customSumF);
  const targetRemC = Math.max(0, remC - customSumC);

  const sumPW = autoMeals.reduce((acc, m) => acc + (weightsP[m] || 0), 0);
  const sumFW = autoMeals.reduce((acc, m) => acc + (weightsF[m] || 0), 0);
  const rawCW = {};
  let sumCW = 0;
  autoMeals.forEach((m) => {
    const w = baseWeightsC[m] * (protectedMeals.has(m) ? boostMult : 1.0);
    rawCW[m] = w;
    sumCW += w;
  });

  const mealTargets = {};
  let sumAssignedP = 0;
  let sumAssignedF = 0;
  let sumAssignedC = 0;

  fitnessMeals.forEach((m) => {
    const isProt = protectedMeals.has(m);
    if (customMap[m]) {
      mealTargets[m] = {
        p: customMap[m].p,
        f: customMap[m].f,
        c: customMap[m].c,
        isPeriWorkout: isProt,
        isCustom: true,
      };
    } else {
      const autoP = sumPW > 0 ? Math.round((targetRemP * weightsP[m]) / sumPW) : 0;
      const autoF = sumFW > 0 ? Math.round((targetRemF * weightsF[m]) / sumFW) : 0;
      const autoC = sumCW > 0 ? Math.round((targetRemC * rawCW[m]) / sumCW) : 0;
      sumAssignedP += autoP;
      sumAssignedF += autoF;
      sumAssignedC += autoC;
      mealTargets[m] = {
        p: autoP,
        f: autoF,
        c: autoC,
        isPeriWorkout: isProt,
      };
    }
  });

  const adjMeal = autoMeals.includes('Pranzo') ? 'Pranzo' : autoMeals[autoMeals.length - 1];
  if (adjMeal && mealTargets[adjMeal]) {
    if (sumAssignedP !== targetRemP) mealTargets[adjMeal].p = Math.max(0, mealTargets[adjMeal].p + (targetRemP - sumAssignedP));
    if (sumAssignedF !== targetRemF) mealTargets[adjMeal].f = Math.max(0, mealTargets[adjMeal].f + (targetRemF - sumAssignedF));
    if (sumAssignedC !== targetRemC) mealTargets[adjMeal].c = Math.max(0, mealTargets[adjMeal].c + (targetRemC - sumAssignedC));
  }

  return { mealTargets, fitnessMeals };
}

export const formatDateDMY = (d = new Date()) => {
  if (!d) return '';
  if (typeof d === 'string') {
    const s = d.trim();
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) {
      const parts = s.split('/');
      return `${parts[0].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[2]}`;
    }
    const parts = s.split('-');
    if (parts.length === 3 && parts[0].length === 4) {
      return `${parts[2].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[0]}`;
    }
  }
  const date = d instanceof Date ? d : new Date(d);
  if (isNaN(date.getTime())) return String(d || '');
  const day = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  return `${day}/${m}/${y}`;
};

export const parseDMY = (str) => {
  if (!str) return new Date();
  if (str instanceof Date) return isNaN(str.getTime()) ? new Date() : str;
  const s = String(str).trim();
  const dmyMatch = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10) - 1;
    const year = parseInt(dmyMatch[3], 10);
    return new Date(year, month, day);
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? new Date() : d;
};

export const isDateAfter = (d1Input, d2Input) => {
  const d1 = parseDMY(d1Input);
  const d2 = parseDMY(d2Input);
  d1.setHours(0, 0, 0, 0);
  d2.setHours(0, 0, 0, 0);
  return d1.getTime() > d2.getTime();
};

export const formatIsoDate = (d = new Date()) => {
  const date = d instanceof Date ? d : parseDMY(d);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const formatItalianDayLabel = (d = new Date()) => {
  const date = d instanceof Date ? d : parseDMY(d);
  const dayNames = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
  const monthNames = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
  return `${dayNames[date.getDay()]} ${date.getDate()} ${monthNames[date.getMonth()]}`;
};

export const generateAthleteDates = (startDateStr, numDays = 5) => {
  const count = Math.max(1, Math.min(50, parseInt(numDays, 10) || 5));
  const baseDate = parseDMY(startDateStr || new Date());
  const result = [];
  for (let i = 0; i < count; i++) {
    const cur = new Date(baseDate);
    cur.setDate(baseDate.getDate() + i);
    const isRest = i > 1;
    result.push({
      id: `ath_${Date.now()}_${i}`,
      data: formatDateDMY(cur),
      nome: formatItalianDayLabel(cur),
      kj: i === 0 ? '1500' : i === 1 ? '2000' : '0',
      intra: isRest
        ? { ore: '0', gh_carbo: '0', nome: '' }
        : { ore: '2', gh_carbo: '60', nome: 'Maltodestrine / Gel' },
      recovery: isRest
        ? { nome: '', p: '0', c: '0', f: '0' }
        : { nome: 'Recovery Shake', p: '30', c: '40', f: '2' },
      target_macro: { p: isRest ? '126' : '150', f: isRest ? '56' : '67', c: isRest ? '220' : '450' },
      note: '',
    });
  }
  return result;
};

const WEEKDAY_NAMES_IT = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];

function resolveWeekdayIndexFromLabel(label, fallbackDateStr) {
  const s = String(label || '').trim().toLowerCase();
  if (s) {
    if (s.startsWith('lun') || s.startsWith('mon')) return 0;
    if (s.startsWith('mar') || s.startsWith('tue') || s.startsWith('die')) return 1;
    if (s.startsWith('mer') || s.startsWith('wed') || s.startsWith('mit')) return 2;
    if (s.startsWith('gio') || s.startsWith('thu') || s.startsWith('jeu') || s.startsWith('don')) return 3;
    if (s.startsWith('ven') || s.startsWith('fri') || s.startsWith('fre')) return 4;
    if (s.startsWith('sab') || s.startsWith('sat') || s.startsWith('sam')) return 5;
    if (s.startsWith('dom') || s.startsWith('sun') || s.startsWith('dim') || s.startsWith('son')) return 6;
  }
  if (fallbackDateStr) {
    const d = parseDMY(fallbackDateStr);
    if (!Number.isNaN(d.getTime())) {
      return d.getDay() === 0 ? 6 : d.getDay() - 1;
    }
  }
  return null;
}

// Allinea automaticamente le date e i nomi dei giorni della settimana corrente (Lun-Dom)
// per gli atleti in autogestione, garantendo che data e giorno combacino sempre.
export const getSelfManagedAthleteWeek = (rawDays = [], refDate = new Date()) => {
  if (!Array.isArray(rawDays) || rawDays.length === 0) return [];
  const now = refDate instanceof Date ? refDate : new Date();
  const refWeekdayIdx = now.getDay() === 0 ? 6 : now.getDay() - 1;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - refWeekdayIdx);

  const usedSlots = new Set();
  const mapped = rawDays.map((g, idx) => {
    let slotIdx = resolveWeekdayIndexFromLabel(g?.nome, g?.data);
    if (slotIdx === null || usedSlots.has(slotIdx)) {
      slotIdx = idx % 7;
      while (usedSlots.has(slotIdx) && usedSlots.size < 7) {
        slotIdx = (slotIdx + 1) % 7;
      }
    }
    usedSlots.add(slotIdx);
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + slotIdx);
    const realWeekday = d.getDay() === 0 ? 6 : d.getDay() - 1;
    return {
      ...g,
      id: g?.id || `ath_week_${slotIdx + 1}`,
      data: formatDateDMY(d),
      nome: WEEKDAY_NAMES_IT[realWeekday],
      _weekSlot: realWeekday,
      _origIdx: idx,
    };
  });

  mapped.sort((a, b) => a._weekSlot - b._weekSlot);
  return mapped;
};

export const normalizePaziente = (p) => {
  if (!p) return null;
  const piano = p.piano_dati || {};

  // Priorità al metodo esplicito memorizzato nei dati clinici del piano
  let rawMetodo = p.metodo;
  if (piano.metodo && ['BENESSERE', 'FITNESS', 'ATLETA'].includes(piano.metodo)) {
    rawMetodo = piano.metodo;
  }
  if (!rawMetodo) rawMetodo = 'BENESSERE';

  let metodo = rawMetodo;
  if (rawMetodo === 'ON_OFF') metodo = 'FITNESS';
  if (rawMetodo === 'KJ') metodo = 'ATLETA';

  const resolvedPatientId = String(
    p.patient_id ||
      piano.patient_id ||
      (p.codice ? `PAT_${String(p.codice).trim().toUpperCase().replace(/[^A-Z0-9]/g, '')}` : '')
  ).trim();

  const visite = Array.isArray(p.visite_antropometriche) ? p.visite_antropometriche : (Array.isArray(piano.visite_antropometriche) ? piano.visite_antropometriche : []);
  const lastVis = visite.length > 0 ? visite[visite.length - 1] : null;
  const fallbackAltezza = p.anagrafica?.altezza || p.altezza || piano.anagrafica?.altezza || lastVis?.input?.altezza || lastVis?.risultati?.altezza || '';

  return {
    ...p,
    patient_id: resolvedPatientId,
    metodo,
    modalita_uso: p.modalita_uso || piano.modalita_uso || 'LIBERA',
    _rawMetodo: rawMetodo,
    peso_visita: String(p.peso_visita ?? 70),
    coeff_carbo: String(p.coeff_carbo ?? 2.0),
    passi_target: Number(p.passi_target ?? 8000),
    integratori: (Array.isArray(p.integratori) && p.integratori.length > 0) ? p.integratori : (Array.isArray(piano.integratori) ? piano.integratori : []),
    storico_piani: Array.isArray(p.storico_piani) ? p.storico_piani : [],
    anagrafica: {
      nome: p.anagrafica?.nome || p.nome || piano.anagrafica?.nome || '',
      cognome: p.anagrafica?.cognome || p.cognome || piano.anagrafica?.cognome || '',
      sesso: p.anagrafica?.sesso || p.sesso || piano.anagrafica?.sesso || 'M',
      altezza: fallbackAltezza ? String(fallbackAltezza) : '',
      data_nascita: p.anagrafica?.data_nascita || p.data_nascita || piano.anagrafica?.data_nascita || '',
      codice_fiscale: p.anagrafica?.codice_fiscale || p.codice_fiscale || piano.anagrafica?.codice_fiscale || '',
      telefono: p.anagrafica?.telefono || p.telefono || piano.anagrafica?.telefono || '',
      email: p.anagrafica?.email || p.email || piano.anagrafica?.email || '',
      residenza: p.anagrafica?.residenza || p.residenza || piano.anagrafica?.residenza || '',
    },
    note_private_dottore: p.note_private_dottore || piano.note_private_dottore || '',
    mostra_note_dottore: p.mostra_note_dottore !== undefined ? Boolean(p.mostra_note_dottore) : (piano.mostra_note_dottore !== undefined ? Boolean(piano.mostra_note_dottore) : true),
    allow_custom_intra_diario: Boolean(p.allow_custom_intra_diario || piano.allow_custom_intra_diario),
    allow_self_kj_atleta: Boolean(p.allow_self_kj_atleta || piano.allow_self_kj_atleta),
    allow_self_fitness_workout: Boolean(p.allow_self_fitness_workout || piano.allow_self_fitness_workout),
    allow_fitness_second_slot: Boolean(p.allow_fitness_second_slot || piano.allow_fitness_second_slot),
    fitness_reintegro_pct: Math.max(40, Math.min(130, toNum(p.fitness_reintegro_pct ?? piano.fitness_reintegro_pct) || 85)),
    allow_ai_diario: Boolean(p.allow_ai_diario || piano.allow_ai_diario),
    allow_strava_amatore: Boolean(p.allow_strava_amatore || piano.allow_strava_amatore),
    diario_alimentare: (p.diario_alimentare && typeof p.diario_alimentare === 'object' && !Array.isArray(p.diario_alimentare)) ? p.diario_alimentare : {},
    alimenti_personali: Array.isArray(p.alimenti_personali) ? p.alimenti_personali : [],
    visite_antropometriche: visite,
    piano_dati: {
      ...piano,
      patient_id: resolvedPatientId,
      metodo,
      modalita_uso: p.modalita_uso || piano.modalita_uso || 'LIBERA',
      mostra_macro: piano.mostra_macro !== false,
      lingua: piano.lingua || 'it',
      allow_custom_intra_diario: Boolean(p.allow_custom_intra_diario || piano.allow_custom_intra_diario),
      allow_self_kj_atleta: Boolean(p.allow_self_kj_atleta || piano.allow_self_kj_atleta),
      allow_fitness_second_slot: Boolean(p.allow_fitness_second_slot || piano.allow_fitness_second_slot),
      allow_strava_amatore: Boolean(p.allow_strava_amatore || piano.allow_strava_amatore),
      anagrafica: {
        nome: p.anagrafica?.nome || p.nome || piano.anagrafica?.nome || '',
        cognome: p.anagrafica?.cognome || p.cognome || piano.anagrafica?.cognome || '',
        sesso: p.anagrafica?.sesso || p.sesso || piano.anagrafica?.sesso || 'M',
        altezza: fallbackAltezza ? String(fallbackAltezza) : '',
        data_nascita: p.anagrafica?.data_nascita || p.data_nascita || piano.anagrafica?.data_nascita || '',
        codice_fiscale: p.anagrafica?.codice_fiscale || p.codice_fiscale || piano.anagrafica?.codice_fiscale || '',
        telefono: p.anagrafica?.telefono || p.telefono || piano.anagrafica?.telefono || '',
        email: p.anagrafica?.email || p.email || piano.anagrafica?.email || '',
        residenza: p.anagrafica?.residenza || p.residenza || piano.anagrafica?.residenza || '',
      },
      note_private_dottore: p.note_private_dottore || piano.note_private_dottore || '',
      mostra_note_dottore: p.mostra_note_dottore !== undefined ? Boolean(p.mostra_note_dottore) : (piano.mostra_note_dottore !== undefined ? Boolean(piano.mostra_note_dottore) : true),
      visite_antropometriche: Array.isArray(p.visite_antropometriche) ? p.visite_antropometriche : (Array.isArray(piano.visite_antropometriche) ? piano.visite_antropometriche : []),
      // 1. Benessere
      target_benessere: piano.target_benessere || { p: '130', f: '55', c: '180' },
      // 2. Fitness
      riposo_fitness: piano.riposo_fitness || piano.off || (() => {
        const c = calcAthleteMacrosFromKj({
          peso: toNum(p.peso_visita ?? 70) || 70,
          bmr: toNum(piano.bmr_base ?? 1500) || 1500,
          coeffLaf: toNum(piano.coeff_laf ?? 1.2) || 1.2,
          kj: 0,
        });
        return { p: String(c.p), f: String(c.f), c: String(c.c) };
      })(),
      workouts_fitness: Array.isArray(piano.workouts_fitness) && piano.workouts_fitness.length > 0
        ? piano.workouts_fitness.map((w, idx) => ({ ...w, id: w.id || `w_${idx + 1}` }))
        : [
            { id: 'w1', nome: 'Allenamento A (Palestra)', delta_kcal: '300' },
            { id: 'w2', nome: 'Allenamento B (Corsa / Cardio)', delta_kcal: '450' },
          ],
      data_fine_fitness: String(piano.data_fine_fitness || '').trim(),
      data_fine_atleta: String(piano.data_fine_atleta || '').trim(),
      // 3. Atleta
      bmr_base: String(piano.bmr_base ?? '1500'),
      coeff_laf: String(piano.coeff_laf ?? '1.2'),
      data_inizio: piano.data_inizio ? formatDateDMY(piano.data_inizio) : formatDateDMY(new Date()),
      giorni_atleta: Array.isArray(piano.giorni_atleta) && piano.giorni_atleta.length > 0
        ? piano.giorni_atleta.map((g, i) => ({
            ...g,
            data: formatDateDMY(g.data),
            nome: g.nome || formatItalianDayLabel(g.data),
            nota_giorno: g.nota_giorno || '',
            mostra_nota_giorno: g.mostra_nota_giorno !== undefined ? Boolean(g.mostra_nota_giorno) : true,
            pasti_custom: g.pasti_custom || {},
          }))
        : generateAthleteDates(formatDateDMY(new Date()), 5),
      // Dati legacy per compatibilità
      on: piano.on || { p: '150', f: '60', c: '280' },
      off: piano.off || { p: '150', f: '65', c: '160' },
      base: piano.base || { p: '140', f: '60', c: '200' },
      kj: piano.kj || { Lun: '0', Mar: '1200', Mer: '0', Gio: '1400', Ven: '800', Sab: '2000', Dom: '0' },
    },
    peri_workout: p.peri_workout || {
      intra: { nome: 'Gel / Maltodestrine', p: '0', f: '0', c: '40' },
      post: { nome: 'Recovery Shake', p: '30', f: '2', c: '40' },
    },
    diario_peso: Array.isArray(p.diario_peso) ? p.diario_peso : [],
  };
};

export function generaNuovoCodicePiano(paziente = {}, existingCodes = []) {
  const ana = paziente?.anagrafica || paziente?.piano_dati?.anagrafica || {};
  const cleanLetters = (s) =>
    String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z]/g, '')
      .toUpperCase();

  const nomeL = cleanLetters(ana.nome);
  const cognomeL = cleanLetters(ana.cognome);
  let prefix = '';
  if (nomeL && cognomeL) {
    prefix = `${nomeL[0]}${cognomeL[0]}`;
  } else if (nomeL.length >= 2) {
    prefix = nomeL.slice(0, 2);
  } else if (cognomeL.length >= 2) {
    prefix = cognomeL.slice(0, 2);
  } else {
    const codeL = cleanLetters(paziente?.codice);
    prefix = codeL.slice(0, 2) || 'BS';
  }

  const used = new Set(
    (Array.isArray(existingCodes) ? existingCodes : []).map((c) => String(c || '').trim().toUpperCase())
  );
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  for (let attempt = 0; attempt < 100; attempt++) {
    let suffix = '';
    for (let i = 0; i < 4; i++) {
      suffix += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const candidate = `${prefix}-${suffix}`;
    if (!used.has(candidate)) return candidate;
  }

  return `${prefix}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

export const SUPERMARKET_AISLES = [
  { id: 'produce', order: 1 },
  { id: 'pantry', order: 2 },
  { id: 'dairy', order: 3 },
  { id: 'protein', order: 4 },
  { id: 'other', order: 5 },
];

const GF_ITEMS = ['avena', 'gnocchi', 'gallette', 'crackers'];
const LF_ITEMS = ['yogurt greco', 'fiocchi di latte', 'ricotta', 'feta'];

export const fmtName = (name, flt = []) => {
  let res = String(name || '');
  if (flt.includes('gf') && GF_ITEMS.some((k) => res.toLowerCase().includes(k))) res += ' (Senza Glutine)';
  if (flt.includes('lf') && LF_ITEMS.some((k) => res.toLowerCase().includes(k))) res += ' (Senza Lattosio)';
  return res;
};

export const toNum = (v) => parseFloat(String(v ?? 0).replace(',', '.')) || 0;
const round5 = (n) => Math.round(n / 5) * 5;

export const formatCaseName = (str = '') => {
  const clean = String(str || '').trim().replace(/\s+/g, ' ');
  if (!clean) return '';

  const lower = clean.toLowerCase();
  const capitalized = lower.charAt(0).toUpperCase() + lower.slice(1);

  return capitalized
    .replace(/\bevo\b/gi, 'EVO')
    .replace(/\bvenere\b/gi, 'Venere');
};

export const convertMeasureToGrams = (amountOrText, ingredientName = '') => {
  const ing = String(ingredientName || '').toLowerCase();
  const isLiquidOrOil = ['olio', 'acqua', 'latte', 'succo', 'brodo', 'aceto', 'bevanda'].some((k) => ing.includes(k));

  if (typeof amountOrText === 'number') {
    return Number.isFinite(amountOrText) && amountOrText > 0 ? Math.round(amountOrText) : 0;
  }

  const raw = String(amountOrText || '').trim().toLowerCase().replace(',', '.');
  if (!raw) return 0;

  const match = raw.match(/(\d+(?:\.\d+)?)\s*(kg|g|gr|grammi|ml|l|cucchiai?o?|cucchiain[oi]?|tbsp|tsp|c\.so|c\.ino)?/i);
  const qty = match ? parseFloat(match[1]) : 1;
  const unit = (match?.[2] || '').toLowerCase();

  if (unit === 'kg' || unit === 'l') return Math.round(qty * 1000);
  if (unit === 'g' || unit === 'gr' || unit === 'grammi' || unit === 'ml') return Math.round(qty);
  if (['cucchiaio', 'cucchiai', 'tbsp', 'c.so'].includes(unit) || raw.includes('cucchiai')) {
    return Math.round(qty * (isLiquidOrOil ? 10 : 15));
  }
  if (['cucchiaino', 'cucchiaini', 'tsp', 'c.ino'].includes(unit) || raw.includes('cucchiain')) {
    return Math.round(qty * 5);
  }
  if (raw.includes('filo')) return 5;
  if (raw.includes('pizzico')) return 2;

  return Number.isFinite(qty) && qty > 0 ? Math.round(qty) : 0;
};

export const isPreparedOrCutIngredient = (name = '') => {
  const n = String(name || '').toLowerCase();
  return [
    'less', 'cotti', 'cotte', 'precott', 'arrosto', 'grigliat', 'trifolat',
    'al vapore', 'al forno', 'a cubetti', 'a rondelle', 'a julienne', 'a fettine',
    'a striscioline', 'sgranati', 'sbucciat', 'sgusciat', 'pulite', 'sode',
  ].some((k) => n.includes(k));
};

export const isCookedReadyIngredient = (name = '') => {
  const n = String(name || '').toLowerCase();
  return [
    'cott', 'precott', 'less', 'sode', 'in salamoia', 'al naturale', 'affumicat', 'arrosto', 'grigliat',
  ].some((k) => n.includes(k));
};

export const estimateCookedGrams = (grams, name = '', kind = 'c') => {
  if (!grams || grams <= 0) return 0;
  const n = String(name || '').toLowerCase();
  if (isCookedReadyIngredient(n)) return round5(grams);

  if (kind === 'c') {
    if (['riso', 'pasta', 'avena', 'farro', 'quinoa', 'orzo', 'grano saraceno', 'mais', 'polenta'].some((k) => n.includes(k))) {
      return round5(grams * 2.5);
    }
    return round5(grams);
  }

  if (kind === 'p') {
    if (['pollo', 'tacchino', 'manzo', 'merluzzo', 'orata', 'salmone', 'gamber', 'seppie', 'tofu', 'tempeh'].some((k) => n.includes(k))) {
      return round5(grams * 0.75);
    }
    return round5(grams);
  }

  return round5(grams);
};

export const normalizeIngredientName = (name = '') => {
  const clean = String(name || '')
    .replace(/^\d+\s+/, '')
    .replace(/\s*\([^)]*\)/g, '')
    .trim();

  const lower = clean.toLowerCase();

  if (lower.includes('ghiaccio')) return '';
  if (lower.includes('yogurt greco intero')) return 'Yogurt greco intero';
  if (lower.includes('olio evo')) return 'Olio EVO';

  if (isPreparedOrCutIngredient(lower)) {
    return formatCaseName(clean);
  }

  if (lower.includes('mandorl')) return 'Mandorle';
  if (lower.includes('nocciol')) return 'Nocciole';
  if (lower.includes('pistacch')) return 'Pistacchi';
  if (lower.includes('gherigli di noce') || lower === 'noci') return 'Noci';
  if (lower.includes('albume')) return 'Albumi';
  if (lower.includes('uovo intero')) return 'Uovo intero';
  if (lower.includes('patate dolci')) return 'Patate dolci';
  if (lower.includes('patate comuni')) return 'Patate';
  if (lower === 'zucca') return 'Zucca';
  if (lower.includes('insalata mista')) return 'Insalata mista';
  if (lower.includes('insalata verde')) return 'Insalata verde';
  if (lower.includes('gallette di mais')) return 'Gallette di mais';
  if (lower.includes('gallette di grano saraceno') || lower.includes('gallette grano saraceno')) return 'Gallette di grano saraceno';
  if (lower.includes('gallette di riso') || lower.includes('gallette riso/mais')) return 'Gallette di riso';

  return formatCaseName(clean);
};

export const splitCombinedIngredient = (rawName, rawAmount, flt = []) => {
  const formatted = fmtName(rawName, flt);
  const totalGrams = convertMeasureToGrams(rawAmount, formatted);
  if (totalGrams <= 0) return [];

  const parts = String(formatted)
    .split(/\s*(?:\+|\/|,|\s+e\s+)\s*/i)
    .map((p) => normalizeIngredientName(p))
    .filter(Boolean);

  if (parts.length <= 1) {
    const single = normalizeIngredientName(formatted);
    return single ? [[single, totalGrams]] : [];
  }

  const baseShare = Math.floor(totalGrams / parts.length);
  const remainder = totalGrams - baseShare * parts.length;

  return parts.map((part, idx) => [part, baseShare + (idx === 0 ? remainder : 0)]);
};

export const getSupermarketAisle = (ingredientName = '') => {
  const n = String(ingredientName || '').toLowerCase();

  if ([
    'mela', 'pera', 'banana', 'kiwi', 'pesca', 'albicocca', 'fragol', 'mirtill', 'frutti di bosco',
    'melone', 'arancia', 'limone', 'lime', 'avocado', 'pomodor', 'zucchin', 'carot', 'rucola',
    'cetriol', 'spinac', 'broccol', 'cavol', 'cavolfior', 'finocch', 'peperon', 'sedan', 'porr',
    'verza', 'lattuga', 'radicchi', 'melanzan', 'fagiolin', 'valerian', 'ravanell', 'carciof',
    'cipoll', 'aglio', 'zenzero', 'basilico', 'menta', 'prezzemolo', 'aneto', 'rosmarino', 'salvia',
    'patat', 'insalat', 'zucca',
  ].some((k) => n.includes(k))) {
    return 'produce';
  }

  if ([
    'avena', 'riso', 'pasta', 'pane', 'farro', 'quinoa', 'cous cous', 'grano saraceno', 'mais',
    'polenta', 'gallette', 'crackers', 'fette biscottate', 'muesli', 'farina', 'lenticch', 'ceci',
    'fagiol', 'lupini', 'pisell', 'edamame', 'mandorl', 'noci', 'noce', 'nocciole', 'pistacch',
    'anacard', 'pinoli', 'semi di zucca', 'chia', 'burro d’arachidi', 'burro di mandorle',
    'crema di mandorle', 'cocco', 'cacao', 'fondente', 'cannella', 'origano', 'curry', 'curcuma',
    'lievito', 'vaniglia', 'passata', 'tahina',
  ].some((k) => n.includes(k))) {
    return 'pantry';
  }

  if ([
    'yogurt', 'latte', 'ricotta', 'fiocchi di latte', 'feta', 'tofu', 'tempeh',
  ].some((k) => n.includes(k))) {
    return 'dairy';
  }

  if ([
    'pollo', 'tacchino', 'manzo', 'bresaola', 'salmone', 'tonno', 'merluzzo', 'orata',
    'gamber', 'sgombro', 'seppie', 'uov', 'album', 'hamburger', 'macinato', 'straccetti',
  ].some((k) => n.includes(k))) {
    return 'protein';
  }

  return 'other';
};

export const isRecipeCompatible = (recipe, flt = [], bad = '') => {
  if (!recipe) return false;
  const allowSoy = flt.includes('veg') || flt.includes('vegan');
  if (recipe.soy && !allowSoy) return false;

  for (let k of flt) {
    if (!Array.isArray(recipe.t) || !recipe.t.includes(k)) return false;
  }

  const excludedTerms = expandFoodTerms(bad);

  if (excludedTerms.length > 0) {
    const txt = normalizeSearchText([
      recipe.n,
      recipe.st,
      recipe.c?.at(0),
      recipe.p?.at(0),
      recipe.f?.at(0),
      recipe.v?.at(0),
      ...(recipe.tags || []),
    ].join(' '));

    for (let w of excludedTerms) {
      if (w.length >= 2 && txt.includes(w)) return false;
    }
  }

  return true;
};

export const cleanWeekPlanByFilters = (weekPlan, flt = [], bad = '') => {
  const next = {};
  Object.keys(weekPlan || {}).forEach((d) => {
    const dayObj = weekPlan?.[d] || {};
    const cleanDay = {};
    MEALS.forEach((m) => {
      const r = dayObj[m];
      if (!r) {
        cleanDay[m] = null;
      } else if (r.isCustomFree) {
        cleanDay[m] = r;
      } else {
        cleanDay[m] = isRecipeCompatible(r, flt, bad) ? r : null;
      }
    });
    next[d] = cleanDay;
  });
  return next;
};

export const FITNESS_WORKOUT_METS = {
  running:  { recupero: 5.0, leggera: 7.0, media: 9.2, intensa: 11.8 },
  swimming: { recupero: 5.0, leggera: 7.0, media: 9.2, intensa: 11.8 },
  cycling:  { recupero: 4.0, leggera: 5.8, media: 7.8, intensa: 10.5 },
  gym:      { recupero: 3.0, leggera: 4.2, media: 5.6, intensa: 7.2 },
  walking:  { recupero: 2.8, leggera: 3.8, media: 5.0, intensa: 6.5 },
};

export const estimateFitnessWorkoutDelta = ({
  activity = 'cycling',
  durationMin = 60,
  intensity = 'leggera',
  peso = 70,
  reintegroPct = 85,
  riposo = null,
} = {}) => {
  const actMap = FITNESS_WORKOUT_METS[activity] || FITNESS_WORKOUT_METS.cycling;
  const met = actMap[intensity] || actMap.leggera || 5.8;
  const mins = Math.max(10, Math.min(480, toNum(durationMin) || 60));
  const wKg = Math.max(40, Math.min(140, toNum(peso) || 70));
  const pct = Math.max(40, Math.min(130, toNum(reintegroPct) || 85));
  const rawKcal = met * wKg * (mins / 60);
  const deltaKcal = Math.max(50, Math.round(rawKcal * (pct / 100)));

  if (intensity === 'recupero') {
    const rC = riposo && riposo.c !== undefined && riposo.c !== '' ? toNum(riposo.c) : 180;
    const rP = riposo && riposo.p !== undefined && riposo.p !== '' ? toNum(riposo.p) : 135;
    const rF = riposo && riposo.f !== undefined && riposo.f !== '' ? toNum(riposo.f) : 60;
    const rKcal = (rC * 4) + (rP * 4) + (rF * 9);
    const carbPct = rKcal > 0 ? Math.round(((rC * 4) / rKcal) * 100) : 40;
    const protPct = rKcal > 0 ? Math.round(((rP * 4) / rKcal) * 100) : 30;
    const fatPct = rKcal > 0 ? Math.max(0, 100 - carbPct - protPct) : 30;
    return {
      deltaKcal,
      isCarbBoost: false,
      isRestSplit: true,
      carbPct,
      protPct,
      fatPct,
    };
  }

  const isCarbBoost = mins >= 90 || intensity === 'intensa';
  return {
    deltaKcal,
    isCarbBoost,
    isRestSplit: false,
    carbPct: isCarbBoost ? 75 : 60,
    protPct: isCarbBoost ? 15 : 20,
    fatPct: isCarbBoost ? 10 : 20,
  };
};

const BARE_DAY_LABEL_RE = /^(luned[iì]|marted[iì]|mercoled[iì]|gioved[iì]|venerd[iì]|sabato|domenica|lun|mar|mer|gio|ven|sab|dom|giorno\s*\d+|riposo)$/i;

export function getDayWorkoutLabels(day, isFitWorkout = false) {
  const clean = (v) => String(v || '').trim();
  const extractParenName = (txt) => {
    const m = clean(txt).match(/\(([^()]{2,45})\)\s*$/);
    if (!m) return '';
    const inner = m[1].trim();
    if (/^(1°|2°|in borraccia|borraccia|gel)/i.test(inner)) return '';
    return inner;
  };
  let wo1 = clean(day?.wo1_nome);
  if (!wo1) {
    const dayNome = clean(day?.nome);
    if (isFitWorkout && dayNome) {
      wo1 = dayNome;
    } else if (!isFitWorkout && dayNome && !BARE_DAY_LABEL_RE.test(dayNome)) {
      wo1 = dayNome;
    }
  }
  let wo2 = clean(day?.wo2_nome);
  if (!wo2 && day?.has_wo2) {
    wo2 = extractParenName(day?.intra2?.nome) || extractParenName(day?.recovery2?.nome);
  }
  return { wo1, wo2 };
}

export const computeDailyTargets = (paziente, { dayType, dayName, slots = [], athleteDayIndex = null, fitnessWorkoutId = null, overrideKj = null, overrideRecovery = null, selfFitnessWorkout = null } = {}) => {
  const normPaz = normalizePaziente(paziente);
  const peso = toNum(normPaz.peso_visita) || 70;
  const piano = normPaz.piano_dati || {};
  const metodo = normPaz.metodo;
  const activeSlots = (slots || []).filter((x) => x !== 'none');

  let totP = 0;
  let totF = 0;
  let totC = 0;
  let kjOggi = 0;
  let kcalGiorno = 0;
  let hasWorkout = false;
  let intraP = 0;
  let intraF = 0;
  let intraC = 0;
  let intraNome = '';
  let postP = 0;
  let postF = 0;
  let postC = 0;
  let postNome = '';
  let waterLiters = '2.2';
  let curAthleteDay = null;

  // ─── 1. PROFILO BENESSERE ──────────────────────────────────────────────
  if (metodo === 'BENESSERE') {
    const target = piano.target_benessere || { p: 130, f: 55, c: 180 };
    totP = toNum(target.p);
    totF = toNum(target.f);
    totC = toNum(target.c);
    kcalGiorno = (totP * 4) + (totF * 9) + (totC * 4);
    hasWorkout = false;

    const passi = normPaz.passi_target || 8000;
    const waterBase = peso * 32;
    const waterExtra = passi >= 10000 ? 300 : 0;
    waterLiters = ((waterBase + waterExtra) / 1000).toFixed(1);

    const weights = {
      Colazione: { p: 0.20, f: 0.18, c: 0.22 },
      'Spuntino mattina': { p: 0.10, f: 0.10, c: 0.10 },
      Pranzo: { p: 0.30, f: 0.32, c: 0.33 },
      Merenda: { p: 0.12, f: 0.12, c: 0.12 },
      Cena: { p: 0.28, f: 0.28, c: 0.23 },
    };

    const mealTargets = {};
    COMPONI_MEALS_WITH_SNACK.forEach((m) => {
      mealTargets[m] = {
        p: Math.round(totP * weights[m].p),
        f: Math.round(totF * weights[m].f),
        c: Math.round(totC * weights[m].c),
        isPeriWorkout: false,
      };
    });

    return {
      mealTargets,
      remP: totP,
      remF: totF,
      remC: totC,
      waterLiters,
      hasWorkout: false,
      kjOggi: 0,
      totP,
      totF,
      totC,
      kcalGiorno,
      passi,
      gPerKg: {
        p: calcGPerKg(totP, peso),
        f: calcGPerKg(totF, peso),
        c: calcGPerKg(totC, peso),
      },
      peso,
      metodo: 'BENESSERE',
    };
  }

  // ─── 2. PROFILO FITNESS / AMATORIALE ──────────────────────────────────
  if (metodo === 'FITNESS') {
    const riposo = piano.riposo_fitness || piano.off || { p: 135, f: 60, c: 180 };
    const workouts = piano.workouts_fitness || [];
    const hasSelfFit = Boolean(
      normPaz.allow_self_fitness_workout &&
      selfFitnessWorkout &&
      selfFitnessWorkout.active &&
      toNum(selfFitnessWorkout.durationMin) > 0
    );
    const isWorkoutDay = hasSelfFit || dayType === 'ON' || Boolean(fitnessWorkoutId);
    let selfFitEst = null;

    let fitIntraP = 0;
    let fitIntraF = 0;
    let fitIntraC = 0;
    let fitIntraNome = '';
    let fitIntraOre = 0;
    let fitIntraGh = 0;
    let fitPostP = 0;
    let fitPostF = 0;
    let fitPostC = 0;
    let fitPostNome = '';
    let fitKjOggi = 0;
    let fitKj1 = 0;
    let fitKj2 = 0;
    let hasFitWo2 = false;
    let fitIntra1 = { p: 0, c: 0, f: 0, nome: '' };
    let fitIntra2 = { p: 0, c: 0, f: 0, nome: '' };
    let fitPost1 = { p: 0, c: 0, f: 0, nome: '' };
    let fitPost2 = { p: 0, c: 0, f: 0, nome: '' };
    let activeFitDayObj = riposo;

    if (hasSelfFit) {
      hasWorkout = true;
      selfFitEst = estimateFitnessWorkoutDelta({
        activity: selfFitnessWorkout.activity || 'cycling',
        durationMin: selfFitnessWorkout.durationMin,
        intensity: selfFitnessWorkout.intensity || 'leggera',
        peso,
        reintegroPct: normPaz.fitness_reintegro_pct ?? 85,
        riposo,
      });
      const deltaKcal = toNum(selfFitnessWorkout.deltaKcal) || selfFitEst.deltaKcal;
      const extraP = Math.round((deltaKcal * (selfFitEst.protPct / 100)) / 4);
      const extraF = Math.round((deltaKcal * (selfFitEst.fatPct / 100)) / 9);
      const extraC = Math.round((deltaKcal * (selfFitEst.carbPct / 100)) / 4);
      totP = toNum(riposo.p) + extraP;
      totF = toNum(riposo.f) + extraF;
      totC = toNum(riposo.c) + extraC;
      activeFitDayObj = null;
    } else if (isWorkoutDay) {
      hasWorkout = true;
      const matched = workouts.find((w) => w.id === fitnessWorkoutId) || workouts[0] || { delta_kcal: 350 };
      activeFitDayObj = matched;
      const wo2Flag = Boolean(matched?.has_wo2);
      fitKj1 = toNum(matched.kj) || 0;
      fitKj2 = wo2Flag ? (toNum(matched.kj2) || 0) : 0;
      fitKjOggi = fitKj1 + fitKj2;

      // Intra-workout (1° + eventuale 2° allenamento) e Post-workout (Recovery) configurati sull'allenamento Fitness
      const fitWoLabels = getDayWorkoutLabels(matched, true);
      const fitWo1Nome = fitWoLabels.wo1;
      const fitWo2Nome = wo2Flag ? fitWoLabels.wo2 : '';
      fitIntraOre = toNum(matched?.intra?.ore) || 0;
      fitIntraGh = toNum(matched?.intra?.gh_carbo) || 0;
      fitIntra1 = {
        c: Math.round(fitIntraOre * fitIntraGh),
        p: toNum(matched?.intra?.p) || 0,
        f: toNum(matched?.intra?.f) || 0,
        ore: fitIntraOre,
        gh: fitIntraGh,
        nome: Math.round(fitIntraOre * fitIntraGh) > 0
          ? (matched?.intra?.nome || (fitWo1Nome ? `Maltodestrine / Gel (${fitWo1Nome})` : 'Maltodestrine / Gel'))
          : '',
      };
      if (wo2Flag) {
        const ore2 = toNum(matched?.intra2?.ore) || 0;
        const gh2 = toNum(matched?.intra2?.gh_carbo) || 0;
        const c2 = Math.round(ore2 * gh2);
        fitIntra2 = {
          c: c2,
          p: toNum(matched?.intra2?.p) || 0,
          f: toNum(matched?.intra2?.f) || 0,
          ore: ore2,
          gh: gh2,
          nome: c2 > 0
            ? (matched?.intra2?.nome || (fitWo2Nome ? `Gel / Maltodestrine (${fitWo2Nome})` : 'Gel / Maltodestrine (2° WO)'))
            : '',
        };
      }
      fitIntraC = fitIntra1.c + fitIntra2.c;
      fitIntraP = fitIntra1.p + fitIntra2.p;
      fitIntraF = fitIntra1.f + fitIntra2.f;
      fitIntraNome = fitIntra2.c > 0 && fitIntra1.c > 0
        ? `${fitIntra1.nome} + ${fitIntra2.nome}`
        : (fitIntra1.nome || fitIntra2.nome || '');

      fitPost1 = {
        p: toNum(matched?.recovery?.p) || 0,
        c: toNum(matched?.recovery?.c) || 0,
        f: toNum(matched?.recovery?.f) || 0,
        nome: (toNum(matched?.recovery?.p) + toNum(matched?.recovery?.c) + toNum(matched?.recovery?.f) > 0)
          ? (matched?.recovery?.nome || (wo2Flag && fitWo1Nome ? `Recovery Shake (${fitWo1Nome})` : 'Recovery Shake'))
          : '',
      };
      if (wo2Flag) {
        const p2 = toNum(matched?.recovery2?.p) || 0;
        const c2 = toNum(matched?.recovery2?.c) || 0;
        const f2 = toNum(matched?.recovery2?.f) || 0;
        fitPost2 = {
          p: p2,
          c: c2,
          f: f2,
          nome: (p2 + c2 + f2 > 0)
            ? (matched?.recovery2?.nome || (fitWo2Nome ? `Recovery Shake (${fitWo2Nome})` : 'Recovery Shake (2° WO)'))
            : '',
        };
      }
      fitPostP = fitPost1.p + fitPost2.p;
      fitPostC = fitPost1.c + fitPost2.c;
      fitPostF = fitPost1.f + fitPost2.f;
      fitPostNome = (fitPost2.p + fitPost2.c + fitPost2.f > 0) && (fitPost1.p + fitPost1.c + fitPost1.f > 0)
        ? `${fitPost1.nome} + ${fitPost2.nome}`
        : (fitPost1.nome || fitPost2.nome || '');

      hasFitWo2 = wo2Flag && (fitKj2 > 0 || fitIntra2.c > 0 || (fitPost2.p + fitPost2.c + fitPost2.f > 0));

      // Se sono definiti i grammi specifici del giorno di allenamento (P, F, C) o i kJ consumati (formula Atleta BMR x LAF + kJ):
      const hasAnyMacro =
        (matched.p !== undefined && matched.p !== '') ||
        (matched.f !== undefined && matched.f !== '') ||
        (matched.c !== undefined && matched.c !== '');
      const fitBmr = toNum(piano.bmr_base) || 1500;
      const fitLaf = toNum(piano.coeff_laf) || 1.2;
      if (hasAnyMacro) {
        totP = matched.p !== undefined && matched.p !== '' ? toNum(matched.p) : toNum(riposo.p);
        totF = matched.f !== undefined && matched.f !== '' ? toNum(matched.f) : toNum(riposo.f);
        totC = matched.c !== undefined && matched.c !== ''
          ? toNum(matched.c)
          : (fitKjOggi > 0
              ? calcAthleteMacrosFromKj({ peso, bmr: fitBmr, coeffLaf: fitLaf, kj: fitKjOggi }).c
              : toNum(riposo.c));
      } else if (fitKjOggi > 0) {
        const fitCalcAth = calcAthleteMacrosFromKj({
          peso,
          bmr: fitBmr,
          coeffLaf: fitLaf,
          kj: fitKjOggi,
        });
        totP = fitCalcAth.p;
        totF = fitCalcAth.f;
        totC = fitCalcAth.c;
      } else {
        // Stima di default bilanciata: aumentano proteine, lipidi e carboidrati
        const deltaKcal = toNum(matched.delta_kcal) || 350;
        const extraP = Math.round((deltaKcal * 0.20) / 4);
        const extraF = Math.round((deltaKcal * 0.20) / 9);
        const extraC = Math.round((deltaKcal * 0.60) / 4);
        totP = toNum(riposo.p) + extraP;
        totF = toNum(riposo.f) + extraF;
        totC = toNum(riposo.c) + extraC;
      }
    } else {
      hasWorkout = false;
      activeFitDayObj = riposo;
      totP = toNum(riposo.p);
      totF = toNum(riposo.f);
      totC = toNum(riposo.c);
    }
    kcalGiorno = (totP * 4) + (totF * 9) + (totC * 4);

    const waterBase = peso * 33;
    const waterExtra = hasWorkout ? (hasSelfFit && toNum(selfFitnessWorkout.durationMin) >= 75 ? 750 : 500) : 0;
    waterLiters = ((waterBase + waterExtra) / 1000).toFixed(1);

    const fitSlots = hasSelfFit && selfFitnessWorkout.slot
      ? [selfFitnessWorkout.slot]
      : (normPaz.allow_fitness_second_slot ? activeSlots : activeSlots.slice(0, 1));

    let boostMult = 1.0;
    if (hasWorkout) {
      if (hasSelfFit) {
        const sInt = selfFitnessWorkout.intensity || 'leggera';
        const sMin = toNum(selfFitnessWorkout.durationMin) || 60;
        if (sInt === 'recupero') boostMult = 1.15;
        else if (sInt === 'intensa' || sMin >= 90) boostMult = 1.70;
        else if (sInt === 'leggera') boostMult = 1.30;
        else boostMult = 1.50;
      } else {
        boostMult = 1.45;
      }
    }

    const remP = Math.max(0, totP - fitIntraP - fitPostP);
    const remF = Math.max(0, totF - fitIntraF - fitPostF);
    const remC = Math.max(0, totC - fitIntraC - fitPostC);

    const { mealTargets } = calcFitnessMealTargets({
      remP,
      remF,
      remC,
      hasWorkout,
      slots: fitSlots,
      boostMult,
      pastiCustom: hasSelfFit ? null : activeFitDayObj?.pasti_custom,
    });

    const fitWorkoutText = hasSelfFit
      ? [selfFitnessWorkout?.summary, selfFitnessWorkout?.activity].filter(Boolean).join(' ')
      : (hasWorkout ? [activeFitDayObj?.nome, activeFitDayObj?.nota_giorno].filter(Boolean).join(' ') : '');
    const fitDeltaKcalEst = hasSelfFit
      ? (toNum(selfFitnessWorkout?.deltaKcal) || selfFitEst?.deltaKcal || 0)
      : (hasWorkout ? (fitKjOggi > 0 ? Math.round(fitKjOggi / 4.184) : (toNum(activeFitDayObj?.delta_kcal) || 350)) : 0);

    return {
      mealTargets,
      remP,
      remF,
      remC,
      waterLiters,
      hasWorkout,
      hasWorkout2: hasFitWo2,
      kjOggi: fitKjOggi,
      kj1: fitKj1,
      kj2: fitKj2,
      deltaKcalEst: fitDeltaKcalEst,
      workoutText: fitWorkoutText,
      wo1Nome: activeFitDayObj ? getDayWorkoutLabels(activeFitDayObj, true).wo1 : '',
      wo2Nome: (activeFitDayObj && hasFitWo2) ? getDayWorkoutLabels(activeFitDayObj, true).wo2 : '',
      totP,
      totF,
      totC,
      kcalGiorno,
      intraP: fitIntraP,
      intraC: fitIntraC,
      intraF: fitIntraF,
      intraNome: fitIntraNome,
      intraOre: fitIntraOre,
      intraGh: fitIntraGh,
      intra1: fitIntra1,
      intra2: fitIntra2,
      postP: fitPostP,
      postC: fitPostC,
      postF: fitPostF,
      postNome: fitPostNome,
      post1: fitPost1,
      post2: fitPost2,
      slots: fitSlots,
      curAthleteDay: activeFitDayObj,
      gPerKg: {
        p: calcGPerKg(totP, peso),
        f: calcGPerKg(totF, peso),
        c: calcGPerKg(totC, peso),
      },
      peso,
      metodo: 'FITNESS',
    };
  }

  // ─── 3. PROFILO ATLETA / PERFORMANCE ──────────────────────────────────
  if (metodo === 'ATLETA') {
    const rawGiorni = piano.giorni_atleta || [];
    const giorni = (normPaz.allow_self_kj_atleta && rawGiorni.length > 0)
      ? getSelfManagedAthleteWeek(rawGiorni)
      : rawGiorni;
    if (athleteDayIndex !== null && giorni[athleteDayIndex]) {
      curAthleteDay = giorni[athleteDayIndex];
    } else if (dayName) {
      curAthleteDay = giorni.find((g) => g.nome === dayName || g.data === dayName || g.id === dayName) || giorni[0];
    } else {
      const todayDMY = formatDateDMY(new Date());
      const todayIso = formatIsoDate();
      curAthleteDay = giorni.find((g) => g.data === todayDMY || g.data === todayIso) || giorni[0] || {};
    }

    const bmr = toNum(piano.bmr_base) || 1500;
    const coeff = toNum(piano.coeff_laf) || 1.2;
    const baseKj1 = toNum(curAthleteDay?.kj) || 0;
    const hasWo2Flag = Boolean(curAthleteDay?.has_wo2);
    const baseKj2 = hasWo2Flag ? (toNum(curAthleteDay?.kj2) || 0) : 0;
    const baseKj = baseKj1 + baseKj2;
    const hasOverrideKj = overrideKj !== undefined && overrideKj !== null && overrideKj !== '';
    kjOggi = hasOverrideKj ? Math.max(0, Math.min(7000, Math.round(toNum(overrideKj)))) : baseKj;

    const calcAtleta = calcAthleteMacrosFromKj({
      peso,
      bmr,
      coeffLaf: coeff,
      kj: kjOggi,
      baseKj,
      baseP: toNum(curAthleteDay?.target_macro?.p),
      baseF: toNum(curAthleteDay?.target_macro?.f),
      baseC: toNum(curAthleteDay?.target_macro?.c),
    });
    kcalGiorno = calcAtleta.kcalGiorno;
    totP = calcAtleta.p;
    totF = calcAtleta.f;
    totC = calcAtleta.c;

    hasWorkout = kjOggi > 0;
    const hasWorkout2 = hasWorkout && hasWo2Flag && (baseKj2 > 0 || (toNum(curAthleteDay?.intra2?.ore) > 0 && toNum(curAthleteDay?.intra2?.gh_carbo) > 0));

    let basePostP = 0;
    let basePostC = 0;
    let basePostF = 0;
    let intra1 = { p: 0, c: 0, f: 0, nome: '' };
    let intra2 = { p: 0, c: 0, f: 0, nome: '' };
    let post1 = { p: 0, c: 0, f: 0, nome: '' };
    let post2 = { p: 0, c: 0, f: 0, nome: '' };

    const athWoLabels = getDayWorkoutLabels(curAthleteDay, false);
    const athWo1Nome = athWoLabels.wo1;
    const athWo2Nome = hasWorkout2 ? athWoLabels.wo2 : '';

    if (hasWorkout) {
      const ore1 = toNum(curAthleteDay?.intra?.ore) || 0;
      const ghCarbo1 = toNum(curAthleteDay?.intra?.gh_carbo) || 0;
      intra1 = {
        c: Math.round(ore1 * ghCarbo1),
        p: toNum(curAthleteDay?.intra?.p) || 0,
        f: toNum(curAthleteDay?.intra?.f) || 0,
        ore: ore1,
        gh: ghCarbo1,
        nome: curAthleteDay?.intra?.nome || (athWo1Nome ? `Maltodestrine / Gel (${athWo1Nome})` : 'Maltodestrine / Gel (1° Allenamento)'),
      };

      if (hasWorkout2) {
        const ore2 = toNum(curAthleteDay?.intra2?.ore) || 0;
        const ghCarbo2 = toNum(curAthleteDay?.intra2?.gh_carbo) || 0;
        intra2 = {
          c: Math.round(ore2 * ghCarbo2),
          p: toNum(curAthleteDay?.intra2?.p) || 0,
          f: toNum(curAthleteDay?.intra2?.f) || 0,
          ore: ore2,
          gh: ghCarbo2,
          nome: curAthleteDay?.intra2?.nome || (athWo2Nome ? `Maltodestrine / Gel (${athWo2Nome})` : 'Maltodestrine / Gel (2° Allenamento)'),
        };
      }

      intraC = intra1.c + intra2.c;
      intraP = intra1.p + intra2.p;
      intraF = intra1.f + intra2.f;
      intraNome = hasWorkout2 && intra2.c > 0
        ? `${intra1.nome} + ${intra2.nome}`
        : (curAthleteDay?.intra?.nome || (athWo1Nome ? `Maltodestrine / Gel (${athWo1Nome})` : 'Maltodestrine / Gel (in borraccia)'));

      basePostP = toNum(curAthleteDay?.recovery?.p) || 0;
      basePostC = toNum(curAthleteDay?.recovery?.c) || 0;
      basePostF = toNum(curAthleteDay?.recovery?.f) || 0;
      if (overrideRecovery && typeof overrideRecovery === 'object') {
        post1.p = overrideRecovery.p !== undefined && overrideRecovery.p !== '' ? Math.max(0, Math.min(100, Math.round(toNum(overrideRecovery.p)))) : basePostP;
        post1.c = overrideRecovery.c !== undefined && overrideRecovery.c !== '' ? Math.max(0, Math.min(150, Math.round(toNum(overrideRecovery.c)))) : basePostC;
        post1.f = overrideRecovery.f !== undefined && overrideRecovery.f !== '' ? Math.max(0, Math.min(50, Math.round(toNum(overrideRecovery.f)))) : basePostF;
      } else {
        post1.p = basePostP;
        post1.c = basePostC;
        post1.f = basePostF;
      }
      post1.nome = curAthleteDay?.recovery?.nome || (hasWorkout2 && athWo1Nome ? `Recovery Shake (${athWo1Nome})` : 'Recovery Shake');

      if (hasWorkout2) {
        post2 = {
          p: toNum(curAthleteDay?.recovery2?.p) || 0,
          c: toNum(curAthleteDay?.recovery2?.c) || 0,
          f: toNum(curAthleteDay?.recovery2?.f) || 0,
          nome: curAthleteDay?.recovery2?.nome || (athWo2Nome ? `Recovery Shake (${athWo2Nome})` : 'Recovery Shake (2° Allenamento)'),
        };
      }

      postP = post1.p + post2.p;
      postC = post1.c + post2.c;
      postF = post1.f + post2.f;
      postNome = hasWorkout2 && (post2.p + post2.c + post2.f > 0)
        ? `${post1.nome} + ${post2.nome}`
        : post1.nome;
    }

    // Pasto Pre-nanna per Atleti (precompilato con 60g mirtilli / frutti di bosco: ~7g C, 0g P, 0g F)
    const customPN = curAthleteDay?.pasti_custom?.['Pre-nanna'];
    const hasCustomPN = customPN && (
      (customPN.p !== undefined && customPN.p !== '') ||
      (customPN.c !== undefined && customPN.c !== '') ||
      (customPN.f !== undefined && customPN.f !== '')
    );
    const preNannaC = hasCustomPN ? toNum(customPN.c) : 7;
    const preNannaP = hasCustomPN ? toNum(customPN.p) : 0;
    const preNannaF = hasCustomPN ? toNum(customPN.f) : 0;

    const remP = Math.max(0, totP - postP - preNannaP);
    const remF = Math.max(0, totF - postF - preNannaF);
    const remC = Math.max(0, totC - intraC - postC - preNannaC);

    const mealCarbs = calcAthleteMealCarbs({ peso, remC, kjOggi });
    const protectedMeals = new Set();
    if (mealCarbs.colazioneIsPeri) {
      protectedMeals.add('Colazione');
    }

    const weightsP_wo = { Colazione: 0.22, Pranzo: 0.33, Merenda: 0.15, Cena: 0.30 };
    const weightsF_wo = { Colazione: 0.20, Pranzo: 0.35, Merenda: 0.15, Cena: 0.30 };
    const weightsP_rest = { Colazione: 0.20, 'Spuntino mattina': 0.10, Pranzo: 0.30, Merenda: 0.12, Cena: 0.28 };
    const weightsF_rest = { Colazione: 0.18, 'Spuntino mattina': 0.10, Pranzo: 0.32, Merenda: 0.12, Cena: 0.28 };

    const athleteBaseMeals = hasWorkout ? MEALS : COMPONI_MEALS_WITH_SNACK;
    const weightsP = hasWorkout ? weightsP_wo : weightsP_rest;
    const weightsF = hasWorkout ? weightsF_wo : weightsF_rest;

    const mealTargets = {};
    athleteBaseMeals.forEach((m) => {
      const isProt = protectedMeals.has(m);
      const customM = curAthleteDay?.pasti_custom?.[m];
      const hasCustom = customM && (
        (customM.p !== undefined && customM.p !== '') ||
        (customM.c !== undefined && customM.c !== '') ||
        (customM.f !== undefined && customM.f !== '')
      );

      const autoC = mealCarbs[m] !== undefined ? mealCarbs[m] : 0;

      if (hasCustom) {
        mealTargets[m] = {
          p: toNum(customM.p),
          f: toNum(customM.f),
          c: toNum(customM.c),
          isPeriWorkout: isProt,
          isCustom: true,
        };
      } else {
        mealTargets[m] = {
          p: Math.round(remP * weightsP[m]),
          f: Math.round(remF * weightsF[m]),
          c: autoC,
          isPeriWorkout: isProt,
        };
      }
    });

    // Pasto Pre-nanna per Atleta (60g mirtilli o alternative)
    mealTargets['Pre-nanna'] = {
      p: preNannaP,
      f: preNannaF,
      c: preNannaC,
      isPeriWorkout: false,
      isCustom: hasCustomPN,
    };

    const waterBase = peso * 35;
    const waterExtra = Math.round(kjOggi * 0.6);
    waterLiters = ((waterBase + waterExtra) / 1000).toFixed(1);

    const curAthIdx = giorni.indexOf(curAthleteDay);
    const nextDayObj = curAthIdx >= 0 && curAthIdx + 1 < giorni.length
      ? giorni[curAthIdx + 1]
      : (normPaz.allow_self_kj_atleta && curAthIdx === giorni.length - 1 && giorni.length > 1 ? giorni[0] : null);
    const nextDayKj = nextDayObj
      ? ((toNum(nextDayObj.kj) || 0) + (nextDayObj.has_wo2 ? (toNum(nextDayObj.kj2) || 0) : 0))
      : null;
    const athWorkoutText = [curAthleteDay?.nome, curAthleteDay?.wo1_nome, curAthleteDay?.wo2_nome, curAthleteDay?.nota_giorno].filter(Boolean).join(' ');

    return {
      mealTargets,
      remP,
      remF,
      remC,
      waterLiters,
      hasWorkout,
      hasWorkout2,
      kjOggi,
      kj1: hasOverrideKj ? kjOggi : baseKj1,
      kj2: hasOverrideKj ? 0 : baseKj2,
      nextDayKj,
      workoutText: athWorkoutText,
      wo1Nome: athWo1Nome,
      wo2Nome: athWo2Nome,
      totP,
      totF,
      totC,
      kcalGiorno,
      peso,
      intraP,
      intraC,
      intraF,
      intraNome,
      intra1,
      intra2,
      postP,
      postC,
      postF,
      post1,
      post2,
      basePostP,
      basePostC,
      basePostF,
      postNome,
      curAthleteDay,
      gPerKg: {
        p: calcGPerKg(totP, peso),
        f: calcGPerKg(totF, peso),
        c: calcGPerKg(totC, peso),
      },
      metodo: 'ATLETA',
    };
  }

  // ─── 4. FALLBACK LEGACY (ON_OFF / KJ) ──────────────────────────────────
  if (normPaz._rawMetodo === 'KJ') {
    const base = piano.base || { p: 140, f: 60, c: 200 };
    kjOggi = toNum(piano.kj?.[dayName]);
    const extraCarbo = Math.round((kjOggi * 1.1) / 4);
    totP = toNum(base.p);
    totF = toNum(base.f);
    totC = toNum(base.c) + extraCarbo;
  } else {
    const src = dayType === 'ON' ? (piano.on || { p: 150, f: 60, c: 280 }) : (piano.off || { p: 150, f: 65, c: 160 });
    totP = toNum(src.p);
    totF = toNum(src.f);
    totC = toNum(src.c);
  }

  hasWorkout = normPaz._rawMetodo === 'KJ' ? kjOggi > 0 : (dayType === 'ON' && activeSlots.length > 0);
  const remP = totP;
  const remF = totF;
  const remC = totC;
  const weightsP = { Colazione: 0.22, Pranzo: 0.33, Merenda: 0.15, Cena: 0.30 };
  const weightsF = { Colazione: 0.20, Pranzo: 0.35, Merenda: 0.15, Cena: 0.30 };
  const mealTargets = {};
  MEALS.forEach((m) => {
    mealTargets[m] = {
      p: Math.round(remP * weightsP[m]),
      f: Math.round(remF * weightsF[m]),
      c: Math.round(remC * 0.25),
      isPeriWorkout: false,
    };
  });
  const waterBase = peso * 33;
  const waterExtra = hasWorkout ? 600 : 0;
  waterLiters = ((waterBase + waterExtra) / 1000).toFixed(1);

  return { mealTargets, remP, remF, remC, waterLiters, hasWorkout, kjOggi, totP, totF, totC, peso, gPerKg: { p: calcGPerKg(totP, peso), f: calcGPerKg(totF, peso), c: calcGPerKg(totC, peso) }, metodo: 'FITNESS' };
};

export function shouldOmitPeriVeggies(targetObj, peso = 0) {
  if (!targetObj) return false;
  if (targetObj.isPeriWorkout) return true;
  const w = toNum(peso);
  if (w > 0 && toNum(targetObj.c) >= Math.round(w * 2.0)) return true;
  return false;
}

const isRecipeVegetableSide = (r) => {
  if (!r) return false;
  return r.m === 'Pranzo' || r.m === 'Cena' || r.kind === 'savory';
};

export const calcOne = (r, tC, tP, tF, omitVeggies = false) => {
  const vArr = Array.isArray(r.v) ? r.v : [r.v, 0, 0, 0, 0];
  const cArr = Array.isArray(r.c) ? r.c : [r.c, 0, 0, 0];
  const pArr = Array.isArray(r.p) ? r.p : [r.p, 0, 0, 0];
  const fArr = Array.isArray(r.f) ? r.f : [r.f, 0, 0, 0];

  const nomeC = String(cArr.at(0) || '');
  const nomeP = String(pArr.at(0) || '');
  const nomeF = String(fArr.at(0) || '');
  const nomeV = String(vArr.at(0) || '');

  const rawVg = Number(vArr.at(1)) || 0;
  const veggiesOmitted = Boolean(omitVeggies && isRecipeVegetableSide(r) && rawVg > 10);
  const vG = veggiesOmitted ? 0 : rawVg;
  const vC = veggiesOmitted ? 0 : (Number(vArr.at(2)) || 0);
  const vP = veggiesOmitted ? 0 : (Number(vArr.at(3)) || 0);
  const vF = veggiesOmitted ? 0 : (Number(vArr.at(4)) || 0);

  const cC = Number(cArr.at(1)) || 0;
  const cP = Number(cArr.at(2)) || 0;
  const cF = Number(cArr.at(3)) || 0;

  const pC = Number(pArr.at(1)) || 0;
  const pP = Number(pArr.at(2)) || 0;
  const pF = Number(pArr.at(3)) || 0;

  const fC = Number(fArr.at(1)) || 0;
  const fP = Number(fArr.at(2)) || 0;
  const fF = Number(fArr.at(3)) || 0;

  const lowerC = nomeC.toLowerCase();
  const isOlio = nomeF.toLowerCase().includes('olio');
  const isGnocchi = lowerC.includes('gnocchi');
  const isPatata = lowerC.includes('patat') && !isGnocchi;
  const isGalletteFetteCrackers = ['gallett', 'fette biscottate', 'cracker'].some((k) => lowerC.includes(k));
  const isAvena = lowerC.includes('avena');
  const isPaneOPiadina = ['pane', 'piadina'].some((k) => lowerC.includes(k));
  const isFruttaC = ['mela', 'pera', 'pesca', 'banana', 'frutti'].some((k) => lowerC.includes(k));
  const isLatteP = nomeP.toLowerCase().includes('latte');

  // Max bounds to prevent unrealistic single-meal portions while supporting high-carb athletes
  const maxC = isGnocchi
    ? 350
    : isPatata
    ? 600
    : isGalletteFetteCrackers
    ? 120
    : isAvena
    ? 150
    : isPaneOPiadina
    ? 200
    : isFruttaC
    ? 250
    : 250;
  const maxP = isLatteP ? 250 : (pP < 15 ? 280 : 250);
  const maxF = isOlio ? 25 : (fF < 25 ? 80 : 40);

  // Coupled iterative 3-macro solver (C <-> P <-> F) so pasta/cereals/milk/legumes/nuts count for ALL macros
  let curC = cC >= 5 ? Math.max(0, Math.min(maxC, ((tC - vC) / cC) * 100)) : 0;
  let curP = pP >= 2.5 ? Math.max(0, Math.min(maxP, ((tP - vP - (curC / 100) * cP) / pP) * 100)) : 0;
  let curF = 0;

  for (let iter = 0; iter < 8; iter++) {
    const remC = tC - vC - ((curP / 100) * pC) - ((curF / 100) * fC);
    curC = cC >= 5 ? Math.max(0, Math.min(maxC, (remC / cC) * 100)) : 0;

    const remP = tP - vP - ((curC / 100) * cP) - ((curF / 100) * fP);
    curP = pP >= 2.5 ? Math.max(0, Math.min(maxP, (remP / pP) * 100)) : 0;

    const remF = tF - vF - ((curC / 100) * cF) - ((curP / 100) * pF);
    if (fF >= 8) {
      curF = remF <= 1.5 ? 0 : Math.max(5, Math.min(maxF, (remF / fF) * 100));
    } else {
      curF = 0;
    }
  }

  const gC = curC <= 2 ? 0 : Math.min(maxC, round5(curC));
  const gCCotto = estimateCookedGrams(gC, nomeC, 'c');
  const protFromC = (gC / 100) * cP;
  const fatFromC = (gC / 100) * cF;

  const gP = curP <= 2 ? 0 : Math.min(maxP, round5(curP));
  const gPCotto = estimateCookedGrams(gP, nomeP, 'p');
  const carbFromP = (gP / 100) * pC;
  const fatFromP = (gP / 100) * pF;

  const finalRemF = tF - vF - fatFromC - fatFromP;
  const gF = (fF >= 8 && finalRemF > 1.5)
    ? Math.min(maxF, isOlio ? Math.max(3, Math.round((finalRemF / fF) * 100)) : Math.max(5, round5((finalRemF / fF) * 100)))
    : 0;
  const carbFromF = (gF / 100) * fC;
  const protFromF = (gF / 100) * fP;

  const totC = Math.round(vC + (gC / 100) * cC + carbFromP + carbFromF);
  const totP = Math.round(vP + protFromC + (gP / 100) * pP + protFromF);
  const totF = Math.round(vF + fatFromC + fatFromP + (gF / 100) * fF);

  return {
    ...r,
    nomeC,
    nomeP,
    nomeF,
    nomeV,
    gC,
    gCCotto,
    gP,
    gPCotto,
    gF,
    gV: round5(vG),
    veggiesOmitted,
    totC,
    totP,
    totF,
    kcal: Math.round(totC * 4 + totP * 4 + totF * 9),
    diff: Math.abs(totC - tC) + Math.abs(totP - tP) + Math.abs(totF - tF),
  };
};

export const filterRecipes = (recipes, { meal, prepMode, mealKinds, flt, season = 'all', bad, pantry, targetObj, excludeIds = [], onlyFresh = false, daily = null, hasWorkout = null }) => {
  const tP = parseFloat(targetObj.p) || 0;
  const tF = parseFloat(targetObj.f) || 0;
  const tC = parseFloat(targetObj.c) || 0;
  if (!tC && !tP && !tF) return [];

  const isWorkoutDay = hasWorkout !== null && hasWorkout !== undefined
    ? Boolean(hasWorkout)
    : Boolean(daily?.hasWorkout);
  const expandedPantry = expandFoodTerms(pantry[meal] || '');
  const kind = mealKinds[meal] || 'all';
  const isMorningGroup = meal === 'Colazione' || meal === 'Merenda';

  const basePool = recipes.filter((r) => {
    const rIsMorning = r.m === 'Colazione' || r.m === 'Merenda';
    if (isMorningGroup !== rIsMorning) return false;
    if (isMorningGroup && kind !== 'all' && r.kind !== kind) return false;
    if (r.restOnly && isWorkoutDay) return false;
    if (targetObj.isPeriWorkout && ['ceci', 'lenticchie', 'fagioli', 'lupini'].some((leg) => r.n.toLowerCase().includes(leg))) return false;
    return isRecipeCompatible(r, flt, bad);
  });

  const matchPrep = (r) => {
    if (prepMode === 'all') return true;
    if (prepMode === 'ready') return r.prep && r.prep.includes('fast');
    return r.prep && r.prep.includes(prepMode);
  };

  const freshPool = basePool.filter((r) => !excludeIds.includes(r.id));
  const poolToUse = onlyFresh ? freshPool : (freshPool.length >= 5 ? freshPool : basePool);
  const omitV = shouldOmitPeriVeggies(targetObj, daily?.peso);

  return poolToUse
    .map((r) => {
      const txt = normalizeSearchText([
        r.n,
        r.st,
        r.c?.at(0),
        r.p?.at(0),
        r.f?.at(0),
        r.v?.at(0),
        ...(r.tags || []),
      ].join(' '));
      const seasonPriority = season !== 'all' && r.sea.includes(season) ? 1 : 0;
      const prepPriority = matchPrep(r) ? 1 : 0;
      const hits = expandedPantry.filter((w) => w.length >= 2 && txt.includes(w)).length;
      return {
        ...calcOne(r, tC, tP, tF, omitV),
        hits,
        seasonPriority,
        prepPriority,
        rnd: Math.random(),
      };
    })
    .sort((a, b) => (b.hits - a.hits) || (b.seasonPriority - a.seasonPriority) || (b.prepPriority - a.prepPriority) || (b.rnd - a.rnd))
    .slice(0, 5);
};

export const generateAllMeals = (recipes, params) => {
  const { daily } = params;
  const out = {};
  let usedP = 0;
  let usedF = 0;
  let usedC = 0;
  const totalMealsC = MEALS.reduce((acc, k) => acc + (daily.mealTargets[k]?.c || 0), 0);

  MEALS.forEach((m, idx) => {
    const remainingMeals = MEALS.slice(idx);
    const baseT = daily.mealTargets[m];
    const remP = Math.max(0, daily.remP - usedP);
    const remF = Math.max(0, daily.remF - usedF);
    const remC = Math.max(0, totalMealsC - usedC);
    const plannedRemC = remainingMeals.reduce((acc, k) => acc + (daily.mealTargets[k]?.c || 0), 0);
    const adjC = idx === 0
      ? baseT.c
      : (plannedRemC > 0
          ? Math.round(((baseT.c || 0) / plannedRemC) * remC)
          : Math.round(remC / remainingMeals.length));

    const adjTarget = {
      ...baseT,
      p: idx === 0 ? baseT.p : Math.round(remP / remainingMeals.length),
      f: idx === 0 ? baseT.f : Math.round(remF / remainingMeals.length),
      c: adjC,
    };

    const usedIds = Object.values(out).flat().map((x) => x.id);
    const list = filterRecipes(recipes, { ...params, meal: m, targetObj: adjTarget, excludeIds: usedIds });
    out[m] = list;

    if (list.length > 0) {
      usedP += list.at(0).totP;
      usedF += list.at(0).totF;
      usedC += list.at(0).totC;
    }
  });

  return out;
};

export const appendMoreRecipes = (recipes, currentResults, targetMeal, params) => {
  const { daily } = params;
  const curList = currentResults[targetMeal] || [];
  const prevIds = curList.map((x) => x.id);
  const moreFive = filterRecipes(recipes, {
    ...params,
    meal: targetMeal,
    targetObj: daily.mealTargets[targetMeal],
    excludeIds: prevIds,
    onlyFresh: true,
  });
  if (moreFive.length === 0) return currentResults;
  return { ...currentResults, [targetMeal]: [...curList, ...moreFive] };
};

export const shuffleAndRebalance = (recipes, currentResults, targetMeal, params) => {
  const { daily } = params;
  const prevIds = (currentResults[targetMeal] || []).map((x) => x.id);
  const newList = filterRecipes(recipes, {
    ...params,
    meal: targetMeal,
    targetObj: daily.mealTargets[targetMeal],
    excludeIds: prevIds,
  });
  const updated = { ...currentResults, [targetMeal]: newList };

  if (newList.length === 0) return updated;

  const chosen = newList.at(0);
  const otherMeals = MEALS.filter((m) => m !== targetMeal);
  const remP = Math.max(0, daily.remP - chosen.totP);
  const remF = Math.max(0, daily.remF - chosen.totF);
  const totalMealsC = MEALS.reduce((acc, k) => acc + (daily.mealTargets[k]?.c || 0), 0);
  const remC = Math.max(0, totalMealsC - chosen.totC);
  const plannedOtherC = otherMeals.reduce((acc, k) => acc + (daily.mealTargets[k]?.c || 0), 0);

  otherMeals.forEach((m) => {
    const baseT = daily.mealTargets[m];
    const adjC = plannedOtherC > 0
      ? Math.round(((baseT.c || 0) / plannedOtherC) * remC)
      : Math.round(remC / otherMeals.length);
    const adjTarget = {
      ...baseT,
      p: Math.round(remP / otherMeals.length),
      f: Math.round(remF / otherMeals.length),
      c: adjC,
    };
    const existing = updated[m] || [];
    if (existing.length > 0) {
      const omitV = shouldOmitPeriVeggies(baseT, daily?.peso);
      updated[m] = existing.map((r) => ({
        ...calcOne(r, adjTarget.c, adjTarget.p, adjTarget.f, omitV),
        hits: r.hits,
        seasonPriority: r.seasonPriority,
        prepPriority: r.prepPriority,
      }));
    } else {
      updated[m] = filterRecipes(recipes, { ...params, meal: m, targetObj: adjTarget });
    }
  });

  return updated;
};

export const copyDayPlan = (weekPlan, sourceDay, targetDays) => {
  const srcMeals = weekPlan[sourceDay] || {};
  const next = { ...weekPlan };
  targetDays.forEach((d) => {
    if (d === sourceDay) return;
    next[d] = {
      Colazione: srcMeals.Colazione ? { ...srcMeals.Colazione } : null,
      Pranzo: srcMeals.Pranzo ? { ...srcMeals.Pranzo } : null,
      Merenda: srcMeals.Merenda ? { ...srcMeals.Merenda } : null,
      Cena: srcMeals.Cena ? { ...srcMeals.Cena } : null,
    };
  });
  return next;
};

export const fillDayMeals = (weekPlan, targetDay, recipes, params, overwriteExisting = false) => {
  const { daily } = params;
  const currentDay = weekPlan[targetDay] || {};
  const updatedDay = { ...currentDay };

  MEALS.forEach((m) => {
    if (!overwriteExisting && updatedDay[m]) return;
    const list = filterRecipes(recipes, {
      ...params,
      meal: m,
      targetObj: daily.mealTargets[m],
    });
    if (list.length > 0) {
      updatedDay[m] = list[0];
    }
  });

  return {
    ...weekPlan,
    [targetDay]: updatedDay,
  };
};

export const getWeekShop = (weekPlan, flt) => {
  const tot = {};
  Object.keys(weekPlan || {}).forEach((d) => {
    MEALS.forEach((m) => {
      const r = weekPlan[d]?.[m];
      if (!r) return;
      if (r.isCustomFree && Array.isArray(r.items)) {
        r.items.forEach((it) => {
          const itemG = Math.round(Number(it?.gramsRaw ?? it?.grams) || 0);
          if (itemG > 0 && it?.nome) {
            const kName = String(it.nome).trim().toLowerCase();
            tot[kName] = (tot[kName] || 0) + itemG;
          }
        });
        return;
      }
      const entries = [
        [r.nomeC || r.c?.at(0), r.gC],
        [r.nomeP || r.p?.at(0), r.gP],
        [r.nomeF || r.f?.at(0), r.gF],
        [r.nomeV || r.v?.at(0), r.gV || 0],
      ];
      entries.forEach(([rawName, rawAmount]) => {
        const splitItems = splitCombinedIngredient(rawName, rawAmount, flt);
        splitItems.forEach(([k, grams]) => {
          if (grams > 0 && k) tot[k] = (tot[k] || 0) + grams;
        });
      });
    });
  });
  return Object.entries(tot);
};

export const getWeekShopByAisle = (weekPlan, flt) => {
  const rawItems = getWeekShop(weekPlan, flt);
  const grouped = {
    produce: [],
    pantry: [],
    dairy: [],
    protein: [],
    other: [],
  };

  rawItems.forEach(([name, grams]) => {
    const cleanName = formatCaseName(name);
    const aisle = getSupermarketAisle(cleanName);
    grouped[aisle].push([cleanName, grams]);
  });

  return SUPERMARKET_AISLES
    .map((a) => ({
      aisle: a.id,
      items: grouped[a.id].sort((x, y) => x[0].localeCompare(y[0])),
    }))
    .filter((group) => group.items.length > 0);
};

export const computeWeeklyNutritionBudget = ({
  paziente,
  workoutCounts = {},
  selfWorkoutDays = 0,
  selfWorkoutActivity = 'cycling',
  selfWorkoutDurationMin = 60,
  selfWorkoutIntensity = 'media',
  athleteDays = [],
} = {}) => {
  const norm = normalizePaziente(paziente);
  if (!norm) {
    return { totalKcal: 14000, totC: 1400, totP: 950, totF: 420, restDays: 7, workoutDays: 0, breakdownLabel: '7 gg' };
  }

  let totC = 0;
  let totP = 0;
  let totF = 0;
  let restDays = 7;
  let workoutDays = 0;
  let breakdownLabel = '';

  if (norm.metodo === 'FITNESS') {
    const restDaily = computeDailyTargets(norm, { dayType: 'OFF' });
    if (norm.allow_self_fitness_workout) {
      workoutDays = Math.max(0, Math.min(7, parseInt(selfWorkoutDays, 10) || 0));
      restDays = 7 - workoutDays;
      const woDaily = workoutDays > 0
        ? computeDailyTargets(norm, {
            dayType: 'ON',
            selfFitnessWorkout: {
              active: true,
              activity: selfWorkoutActivity || 'cycling',
              durationMin: selfWorkoutDurationMin || 60,
              intensity: selfWorkoutIntensity || 'media',
              slot: 'lunch',
            },
          })
        : restDaily;
      totC = (restDays * (restDaily?.remC ?? restDaily?.totC ?? 180)) + (workoutDays * (woDaily?.remC ?? woDaily?.totC ?? 220));
      totP = (restDays * (restDaily?.remP ?? restDaily?.totP ?? 135)) + (workoutDays * (woDaily?.remP ?? woDaily?.totP ?? 145));
      totF = (restDays * (restDaily?.remF ?? restDaily?.totF ?? 60)) + (workoutDays * (woDaily?.remF ?? woDaily?.totF ?? 65));
      breakdownLabel = `${restDays}gg Riposo + ${workoutDays}gg Allenamento (~${selfWorkoutDurationMin}' ${selfWorkoutIntensity})`;
    } else {
      const workouts = norm.piano_dati?.workouts_fitness || [];
      const parts = [];
      let sumWo = 0;
      workouts.forEach((w) => {
        const rawCnt = Math.max(0, Math.min(7, parseInt(workoutCounts[w.id], 10) || 0));
        const allowedCnt = Math.min(rawCnt, Math.max(0, 7 - sumWo));
        if (allowedCnt > 0) {
          sumWo += allowedCnt;
          const wd = computeDailyTargets(norm, { dayType: 'ON', fitnessWorkoutId: w.id });
          totC += allowedCnt * (wd?.remC ?? wd?.totC ?? 200);
          totP += allowedCnt * (wd?.remP ?? wd?.totP ?? 140);
          totF += allowedCnt * (wd?.remF ?? wd?.totF ?? 65);
          parts.push(`${allowedCnt}x ${w.nome}`);
        }
      });
      workoutDays = sumWo;
      restDays = Math.max(0, 7 - sumWo);
      totC += restDays * (restDaily?.remC ?? restDaily?.totC ?? 180);
      totP += restDays * (restDaily?.remP ?? restDaily?.totP ?? 135);
      totF += restDays * (restDaily?.remF ?? restDaily?.totF ?? 60);
      breakdownLabel = [`${restDays}x Riposo`, ...parts].join(', ');
    }
  } else if (norm.metodo === 'ATLETA') {
    const days = Array.isArray(athleteDays) && athleteDays.length > 0 ? athleteDays : (norm.piano_dati?.giorni_atleta || []);
    const slice = days.slice(0, 7);
    const count = slice.length || 1;
    let sC = 0;
    let sP = 0;
    let sF = 0;
    let wDays = 0;
    slice.forEach((g, idx) => {
      const d = computeDailyTargets(norm, { athleteDayIndex: idx });
      sC += d?.remC ?? d?.totC ?? 200;
      sP += d?.remP ?? d?.totP ?? 140;
      sF += d?.remF ?? d?.totF ?? 60;
      if (d?.hasWorkout) wDays++;
    });
    const factor = 7 / count;
    totC = Math.round(sC * factor);
    totP = Math.round(sP * factor);
    totF = Math.round(sF * factor);
    workoutDays = Math.round(wDays * factor);
    restDays = Math.max(0, 7 - workoutDays);
    breakdownLabel = `Microciclo 7gg (${workoutDays} allenamenti, ${restDays} riposo)`;
  } else {
    const d = computeDailyTargets(norm, {});
    totC = 7 * (d?.remC ?? d?.totC ?? 180);
    totP = 7 * (d?.remP ?? d?.totP ?? 130);
    totF = 7 * (d?.remF ?? d?.totF ?? 55);
    restDays = 7;
    workoutDays = 0;
    breakdownLabel = '7gg costanti';
  }

  totC = Math.round(totC);
  totP = Math.round(totP);
  totF = Math.round(totF);
  const totalKcal = Math.round(totC * 4 + totP * 4 + totF * 9);
  return { totalKcal, totC, totP, totF, restDays, workoutDays, breakdownLabel };
};

export const loadLocal = () => AsyncStorage.getItem(STORAGE_KEY).then((raw) => (raw ? JSON.parse(raw) : null)).catch(() => null);
export const saveLocal = (data) => AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data)).catch(() => {});

// ─── MOTORE COMPONI PIATTO SEMPLICE (GRAMMATURE CRUDO & COTTO) ───────────────
const calcCookedGrams = (rawG, it) => {
  if (!it?.isCookable || !rawG || rawG <= 0) return rawG;
  const ratio = Number(it.cookedRatio) || 1.0;
  if (ratio === 1.0) return rawG;
  const exact = Math.round(rawG * ratio);
  if (exact >= 100) {
    const r5 = round5(exact);
    return r5 !== rawG ? r5 : exact;
  }
  return exact;
};

const BKF_CARB_IDS = new Set([
  'avena_fiocchi', 'farina_avena', 'crusca_avena', 'fette_biscottate', 'fette_biscottate_int',
  'pane_bauletto_integrale', 'pane_integrale', 'pane_segale', 'gallette_riso', 'gallette_mais', 'gallette_farro',
  'muesli_frutta', 'muesli_cioccolato', 'frosties_cornflakes', 'rice_crispies_choco', 'barchette_cioccolato',
  'granola_avena', 'corn_flakes',
  'miele', 'sciroppo_agave', 'sciroppo_acero', 'composta_frutta_100', 'marmellata_classica',
]);

const BKF_PROT_IDS = new Set([
  'yogurt_greco_5', 'yogurt_greco_intero', 'skyr_bianco', 'yogurt_bianco_magro', 'yogurt_bianco_intero',
  'albume', 'uova_intere', 'ricotta_vaccina', 'ricotta_capra', 'fiocchi_latte',
  'whey_isolate', 'proteine_vegetali_polvere',
  'latte_ps', 'latte_scremato', 'latte_intero', 'latte_zymil', 'latte_soia', 'latte_avena', 'latte_mandorla',
  'bresaola', 'prosciutto_cotto',
]);

const BKF_FAT_IDS = new Set([
  'burro_arachidi', 'burro_mandorle', 'burro_nocciole', 'mandorle', 'noci', 'nocciole',
  'semi_chia', 'semi_lino', 'cioccolato_85', 'cioccolato_90', 'cocco_rape',
  'avocado', 'olio_evo', 'burro_ghee',
]);

const SNACK_CARB_IDS = new Set([
  'gallette_riso', 'gallette_mais', 'gallette_farro', 'fette_biscottate', 'fette_biscottate_int',
  'pane_bauletto_integrale', 'pane_segale', 'pane_integrale', 'crackers_integrali',
  'avena_fiocchi', 'farina_avena', 'muesli_frutta', 'granola_avena', 'piadina_evo', 'castagne_bollite',
  'miele', 'sciroppo_agave', 'sciroppo_acero', 'composta_frutta_100', 'marmellata_classica',
]);

const SNACK_PROT_IDS = new Set([
  'yogurt_greco_5', 'yogurt_greco_intero', 'skyr_bianco', 'yogurt_bianco_magro',
  'fiocchi_latte', 'ricotta_vaccina', 'ricotta_capra', 'mozzarella_light', 'spalmabile_light', 'caciotta_magra',
  'albume', 'uova_intere', 'whey_isolate', 'proteine_vegetali_polvere',
  'latte_ps', 'latte_scremato', 'latte_zymil', 'latte_soia', 'latte_avena',
  'bresaola', 'prosciutto_cotto',
  'tonno_naturale', 'sgombro_naturale', 'lupini', 'edamame',
]);

const SNACK_FAT_IDS = new Set([
  'mandorle', 'noci', 'nocciole', 'anacardi', 'pistacchi', 'arachidi', 'noci_pecan',
  'burro_arachidi', 'burro_mandorle', 'burro_nocciole', 'cioccolato_85', 'cioccolato_90',
  'semi_zucca', 'semi_chia', 'semi_girasole', 'cocco_rape', 'avocado', 'olio_evo', 'olive_nere', 'olive_verdi',
]);

const MAIN_EXCLUDE_CARBS = new Set([
  'muesli_frutta', 'muesli_cioccolato', 'frosties_cornflakes', 'rice_crispies_choco', 'barchette_cioccolato',
  'granola_avena', 'corn_flakes', 'fette_biscottate', 'fette_biscottate_int', 'crusca_avena',
  'miele', 'sciroppo_agave', 'sciroppo_acero', 'composta_frutta_100', 'marmellata_classica',
]);

const MAIN_EXCLUDE_PROTS = new Set([
  'whey_isolate', 'proteine_vegetali_polvere',
  'latte_intero', 'latte_ps', 'latte_scremato', 'latte_zymil', 'latte_soia', 'latte_avena', 'latte_mandorla',
  'yogurt_greco_5', 'yogurt_greco_intero', 'yogurt_bianco_magro', 'yogurt_bianco_intero', 'skyr_bianco', 'spalmabile_light',
]);

// Limiti realistici per singola porzione in Componi Piatto (es. max 250ml latte, max 250g yogurt, max 80g parmigiano)
export function getComponiFoodBounds(it) {
  if (!it) return { minG: 10, maxG: 300 };
  const id = String(it.id || '');
  const cat = it.cat;

  if (cat === 'C') {
    if (['miele', 'sciroppo_agave', 'sciroppo_acero'].includes(id)) return { minG: 10, maxG: 30 };
    if (id === 'composta_frutta_100' || id === 'marmellata_classica') return { minG: 15, maxG: 45 };
    if (id.startsWith('gallette_') || id.startsWith('fette_biscottate') || id.startsWith('crackers_')) return { minG: 15, maxG: 120 };
    if (id === 'avena_fiocchi' || id === 'farina_avena' || id === 'crusca_avena') return { minG: 15, maxG: 150 };
    if (id.startsWith('patat')) return { minG: 50, maxG: 600 };
    if (id === 'gnocchi_patate') return { minG: 80, maxG: 350 };
    if (id.startsWith('pane_') || id === 'piadina_evo') return { minG: 30, maxG: 200 };
    if (id.startsWith('pasta_') || id.startsWith('riso_')) return { minG: 15, maxG: 250 };
    return { minG: 15, maxG: 250 };
  }

  if (cat === 'P') {
    if (id.startsWith('latte_')) return { minG: 100, maxG: 250 };
    if (id === 'yogurt_bianco_magro' || id === 'yogurt_bianco_intero') return { minG: 125, maxG: 250 };
    if (id === 'yogurt_greco_5' || id === 'yogurt_greco_intero' || id === 'skyr_bianco' || id === 'fiocchi_latte') return { minG: 100, maxG: 250 };
    if (id === 'ricotta_vaccina' || id === 'ricotta_capra' || id === 'caciotta_magra') return { minG: 50, maxG: 200 };
    if (id === 'spalmabile_light') return { minG: 50, maxG: 150 };
    if (id === 'parmigiano') return { minG: 15, maxG: 80 };
    if (id.startsWith('mozzarella_')) return { minG: 50, maxG: 150 };
    if (id.includes('_scatola') || id === 'piselli_lessati') return { minG: 100, maxG: 300 };
    if (['lenticchie_secche', 'ceci_secchi', 'fagioli_borlotti_secchi', 'fave_secche'].includes(id)) return { minG: 40, maxG: 120 };
    if (id === 'edamame' || id === 'lupini') return { minG: 50, maxG: 200 };
    if (id === 'uova_intere') return { minG: 50, maxG: 220 };
    if (id === 'whey_isolate' || id === 'proteine_vegetali_polvere') return { minG: 15, maxG: 50 };
    if (id === 'bresaola' || id.startsWith('prosciutto_')) return { minG: 30, maxG: 150 };
    return { minG: 20, maxG: 350 };
  }

  if (cat === 'F') {
    if (id.startsWith('olio_') || id === 'burro_ghee') return { minG: 3, maxG: 45 };
    if (id === 'avocado' || id.startsWith('olive_')) return { minG: 30, maxG: 180 };
    return { minG: 5, maxG: 70 };
  }

  if (cat === 'FR') return { minG: 60, maxG: 250 };
  return { minG: 100, maxG: 300 };
}

export function buildComponiPiattoMeals(daily, flt = [], bad = [], skippedMeals = [], foodPrefs = null) {
  const res = {};
  const isAthlete = daily?.metodo === 'ATLETA' || Boolean(daily?.mealTargets?.['Pre-nanna']);
  const meals = getComponiMealsOrder(daily);
  const skipSet = new Set(Array.isArray(skippedMeals) ? skippedMeals : []);

  // Ridistribuisce i macro dei pasti saltati sui pasti attivi successivi (o tutti gli attivi se saltata la cena)
  const adjustedTargets = {};
  const solidMeals = meals.filter((x) => x !== 'Pre-nanna');
  solidMeals.forEach((m) => {
    const base = daily?.mealTargets?.[m] || { p: 25, c: 50, f: 12, isPeriWorkout: false };
    adjustedTargets[m] = { ...base, p: Number(base.p) || 0, c: Number(base.c) || 0, f: Number(base.f) || 0 };
  });
  const activeSolid = solidMeals.filter((x) => !skipSet.has(x));
  if (activeSolid.length > 0 && skipSet.size > 0) {
    solidMeals.forEach((sm, sIdx) => {
      if (!skipSet.has(sm)) return;
      const st = adjustedTargets[sm];
      const laterActive = solidMeals.slice(sIdx + 1).filter((x) => !skipSet.has(x));
      const receivers = laterActive.length > 0 ? laterActive : activeSolid;
      const addP = st.p / receivers.length;
      const addC = st.c / receivers.length;
      const addF = st.f / receivers.length;
      receivers.forEach((rm) => {
        adjustedTargets[rm].p = Math.round((adjustedTargets[rm].p + addP) * 10) / 10;
        adjustedTargets[rm].c = Math.round((adjustedTargets[rm].c + addC) * 10) / 10;
        adjustedTargets[rm].f = Math.round((adjustedTargets[rm].f + addF) * 10) / 10;
      });
      adjustedTargets[sm] = { ...st, p: 0, c: 0, f: 0 };
    });
  }

  const metodo = daily?.metodo || 'BENESSERE';
  const isFitOrAth = metodo === 'ATLETA' || metodo === 'FITNESS';
  const hasWorkout = Boolean(daily?.hasWorkout);
  const kjOggi = Number(daily?.kjOggi) || 0;
  const fitDeltaKcalEst = Number(daily?.deltaKcalEst) || 0;
  const isZeroKjRest = !hasWorkout || (metodo === 'ATLETA' && kjOggi <= 0);
  const workoutText = String(daily?.workoutText || daily?.curAthleteDay?.nome || daily?.curAthleteDay?.nota_giorno || '');
  const isEnduranceWorkout = hasWorkout && /\bendu/i.test(workoutText);
  const isHighKjNonEndu = isFitOrAth && hasWorkout && !isEnduranceWorkout && (
    metodo === 'ATLETA' ? kjOggi >= 1800 : (kjOggi >= 1800 || fitDeltaKcalEst >= 430)
  );
  const fitSlots = Array.isArray(daily?.slots) ? daily.slots : [];
  const isFitMorningLunch = hasWorkout && fitSlots.some((sl) => ['fasted', 'morning', 'lunch'].includes(sl));
  const isPostWoLunch = (metodo === 'ATLETA' && hasWorkout) || (metodo === 'FITNESS' && isFitMorningLunch);
  const nextDayKj = daily?.nextDayKj;
  const preferRedMeatDinner = metodo === 'ATLETA' && nextDayKj !== null && nextDayKj !== undefined && Number(nextDayKj) < 1500;

  meals.forEach((m) => {
    if (m === 'Pre-nanna') {
      let allFruits = [
        {
          id: 'mirtilli',
          nome: 'Mirtilli freschi o surgelati',
          cat: 'FR',
          isPrimary: true,
          isCookable: false,
          gCrudo: 60,
          gCotto: 60,
          cookedRatio: 1.0,
          cookedLabel: 'freschi',
          servingUnit: 'porzione standard 60g',
          kcal: 34,
          p: 0,
          c: 7,
          f: 0,
        },
        {
          id: 'lamponi',
          nome: 'Lamponi freschi',
          cat: 'FR',
          isPrimary: false,
          isCookable: false,
          gCrudo: 60,
          gCotto: 60,
          cookedRatio: 1.0,
          cookedLabel: 'freschi',
          servingUnit: 'porzione 60g',
          kcal: 31,
          p: 1,
          c: 4,
          f: 0,
        },
        {
          id: 'frutti_bosco_misti',
          nome: 'Altri frutti di bosco (misti o more)',
          cat: 'FR',
          isPrimary: false,
          isCookable: false,
          gCrudo: 60,
          gCotto: 60,
          cookedRatio: 1.0,
          cookedLabel: 'freschi',
          servingUnit: 'porzione 60g',
          kcal: 29,
          p: 1,
          c: 5,
          f: 0,
        },
        {
          id: 'kiwi',
          nome: 'Kiwi fresco (verde o gold)',
          cat: 'FR',
          isPrimary: false,
          isCookable: false,
          gCrudo: 60,
          gCotto: 60,
          cookedRatio: 1.0,
          cookedLabel: 'a fette',
          servingUnit: 'porzione 60g',
          kcal: 37,
          p: 1,
          c: 8,
          f: 0,
        },
        {
          id: 'melograno',
          nome: 'Melograno fresco (chicchi)',
          cat: 'FR',
          isPrimary: false,
          isCookable: false,
          gCrudo: 60,
          gCotto: 60,
          cookedRatio: 1.0,
          cookedLabel: 'in chicchi',
          servingUnit: 'porzione 60g',
          kcal: 50,
          p: 1,
          c: 11,
          f: 1,
        },
      ];

      if (bad && bad.length > 0) {
        allFruits = allFruits.filter((x) => !bad.includes(x.id) && !bad.includes(x.nome));
      }

      const primaryFruit = allFruits.length > 0 ? [allFruits[0]] : [];
      const altFruits = allFruits.length > 1 ? allFruits.slice(1) : [];

      res[m] = {
        target: daily?.mealTargets?.['Pre-nanna'] || { p: 0, c: 7, f: 0, isPeriWorkout: false },
        isPeriWorkout: false,
        carbo: { primary: [], alternatives: [] },
        protein: { primary: [], alternatives: [] },
        fat: { primary: [], alternatives: [] },
        veggies: { primary: [], alternatives: [] },
        fruits: {
          primary: primaryFruit,
          alternatives: altFruits,
        },
      };
      return;
    }

    const t = adjustedTargets[m] || daily?.mealTargets?.[m] || { p: 25, c: 50, f: 12, isPeriWorkout: false };
    const isSkippedMeal = skipSet.has(m);
    const isAthletePeri = Boolean(t.isPeriWorkout);

    function processCat(cat) {
      let items = (ALIMENTI_DB || []).filter((x) => x.cat === cat);

      // Filtro rigoroso per coerenza con il pasto specifico
      if (m === 'Colazione') {
        if (cat === 'C') items = items.filter((x) => BKF_CARB_IDS.has(x.id));
        else if (cat === 'P') items = items.filter((x) => BKF_PROT_IDS.has(x.id));
        else if (cat === 'F') items = items.filter((x) => BKF_FAT_IDS.has(x.id));
      } else if (m === 'Merenda' || m === 'Spuntino mattina') {
        if (cat === 'C') items = items.filter((x) => SNACK_CARB_IDS.has(x.id));
        else if (cat === 'P') items = items.filter((x) => SNACK_PROT_IDS.has(x.id));
        else if (cat === 'F') items = items.filter((x) => SNACK_FAT_IDS.has(x.id));
      }
      // Pranzo e Cena: piatti principali + cereali e prodotti da colazione in fondo alle alternative

      if (flt.includes('gf')) items = items.filter((x) => !x.tags.includes('glutine'));
      if (flt.includes('lf')) items = items.filter((x) => !x.tags.includes('dairy') && !x.tags.includes('latticini'));
      if (flt.includes('veg')) items = items.filter((x) => !x.tags.includes('carne') && !x.tags.includes('pesce'));
      if (bad.length > 0) items = items.filter((x) => !bad.includes(x.id) && !bad.includes(x.nome));

      const isCookableFood = (it) => {
        if (!it) return false;
        if (it.cat === 'F' || it.cat === 'FR') return false;
        const id = String(it.id || '').toLowerCase();
        if (['pane', 'fette_biscottate', 'gallette', 'crackers', 'muesli', 'granola', 'corn_flakes', 'frosties', 'rice_crispies', 'barchette', 'crusca', 'castagne', 'miele', 'sciroppo_', 'composta_', 'marmellata_'].some((k) => id.includes(k))) return false;
        if (['yogurt', 'skyr', 'fiocchi_latte', 'ricotta', 'mozzarella', 'parmigiano', 'spalmabile', 'primo_sale', 'caciotta', 'latte', 'whey', 'caseine', 'proteine_vegetali'].some((k) => id.includes(k))) return false;
        if (['bresaola', 'prosciutto', 'fesa_tacchino', 'fesa_pollo_affettato', 'salmone_affumicato', 'tonno_naturale', 'tonno_olio', 'sgombro_naturale', 'lupini', 'edamame'].some((k) => id.includes(k))) return false;
        if (id.includes('_scatola') || id.includes('piselli_lessati')) return false;
        return Boolean(it.cookedRatio && it.cookedRatio !== 1.0);
      };

      const computed = items.map((it) => {
        const cookable = isCookableFood(it);
        const { minG, maxG } = getComponiFoodBounds(it);
        const c100 = Number(it.c) || 0;
        const p100 = Number(it.p) || 0;
        const f100 = Number(it.f) || 0;
        const kcal100 = Number(it.kcal) || Math.round(c100 * 4 + p100 * 4 + f100 * 9);

        let gCrudo = 0;
        if (cat === 'C') {
          const per100 = c100 > 0 ? c100 : 70;
          gCrudo = Math.min(maxG, Math.max(minG, round5(t.c / (per100 / 100))));
        } else if (cat === 'P') {
          const per100 = p100 > 0 ? p100 : 20;
          gCrudo = Math.min(maxG, Math.max(minG, round5(t.p / (per100 / 100))));
        } else if (cat === 'F') {
          const per100 = f100 > 0 ? f100 : 80;
          gCrudo = Math.min(maxG, Math.max(minG, round5(t.f / (per100 / 100))));
        } else if (cat === 'V') {
          gCrudo = 200;
        } else if (cat === 'FR') {
          gCrudo = 150;
        }

        const itemBase = {
          id: it.id,
          nome: it.nome,
          cat: it.cat,
          isPrimary: Boolean(it.isPrimary),
          isCookable: cookable,
          cookedRatio: it.cookedRatio || 1.0,
        };
        const gCotto = calcCookedGrams(gCrudo, itemBase);
        return {
          id: it.id,
          nome: it.nome,
          cat: it.cat,
          isPrimary: Boolean(it.isPrimary),
          isCookable: cookable,
          isCappedFluid: String(it.id || '').startsWith('latte_'),
          isCappedTopping: ['miele', 'sciroppo_agave', 'sciroppo_acero', 'composta_frutta_100', 'marmellata_classica'].includes(String(it.id || '')),
          minG,
          maxG,
          c100,
          p100,
          f100,
          kcal100,
          gCrudo,
          gCotto,
          cookedRatio: it.cookedRatio || 1.0,
          cookedLabel: it.cookedLabel || 'cotto',
          servingUnit: it.servingUnit || '',
          kcal: Math.round((kcal100 * gCrudo) / 100),
          p: Math.round((p100 * gCrudo) / 100),
          c: Math.round((c100 * gCrudo) / 100),
          f: Math.round((f100 * gCrudo) / 100),
        };
      });

      // Ordinamento opzioni primarie per il pasto
      let sorted = [...computed];
      const sortByPriority = (arr, priorityIds) => {
        const idxOf = (id) => {
          const i = priorityIds.indexOf(id);
          return i === -1 ? 999 : i;
        };
        arr.sort((a, b) => idxOf(a.id) - idxOf(b.id));
      };
      if (m === 'Colazione') {
        let prioBkfC;
        let prioBkfP;
        let prioBkfF;
        if (isFitOrAth && isEnduranceWorkout) {
          prioBkfC = [
            'avena_fiocchi', 'corn_flakes', 'pane_bauletto_integrale', 'muesli_frutta', 'granola_avena',
            'farina_avena', 'crusca_avena', 'fette_biscottate_int', 'fette_biscottate',
            'pane_integrale', 'pane_segale', 'gallette_riso', 'gallette_mais', 'gallette_farro',
          ];
          prioBkfP = [
            'yogurt_greco_intero', 'yogurt_greco_5', 'yogurt_bianco_intero', 'skyr_bianco',
            'yogurt_bianco_magro', 'latte_ps', 'latte_zymil', 'latte_soia', 'latte_intero',
            'albume', 'uova_intere', 'whey_isolate', 'proteine_vegetali_polvere',
          ];
          prioBkfF = ['mandorle', 'burro_arachidi', 'burro_mandorle', 'noci', 'cioccolato_85'];
        } else if (isFitOrAth && isHighKjNonEndu) {
          prioBkfC = [
            'corn_flakes', 'muesli_frutta', 'granola_avena', 'rice_crispies_choco',
            'frosties_cornflakes', 'barchette_cioccolato', 'muesli_cioccolato',
            'avena_fiocchi', 'pane_bauletto_integrale', 'fette_biscottate_int', 'gallette_riso',
          ];
          prioBkfP = [
            'yogurt_greco_5', 'skyr_bianco', 'yogurt_bianco_magro', 'yogurt_greco_intero',
            'latte_zymil', 'latte_ps', 'latte_soia', 'latte_scremato',
            'albume', 'uova_intere', 'whey_isolate', 'proteine_vegetali_polvere',
          ];
          prioBkfF = ['burro_arachidi', 'mandorle', 'burro_mandorle', 'cioccolato_85'];
        } else if (isFitOrAth) {
          prioBkfC = [
            'pane_bauletto_integrale', 'pane_integrale', 'pane_segale', 'fette_biscottate_int',
            'fette_biscottate', 'avena_fiocchi', 'corn_flakes', 'gallette_riso',
            'muesli_frutta', 'granola_avena',
          ];
          prioBkfP = [
            'uova_intere', 'albume', 'yogurt_greco_5', 'skyr_bianco', 'yogurt_greco_intero',
            'latte_ps', 'latte_zymil', 'latte_soia', 'ricotta_vaccina', 'fiocchi_latte',
          ];
          prioBkfF = ['burro_arachidi', 'mandorle', 'noci', 'avocado', 'burro_mandorle', 'cioccolato_85'];
        } else {
          prioBkfC = [
            'avena_fiocchi', 'corn_flakes', 'muesli_frutta', 'granola_avena',
            'muesli_cioccolato', 'frosties_cornflakes', 'rice_crispies_choco', 'barchette_cioccolato',
            'farina_avena', 'crusca_avena',
            'fette_biscottate', 'fette_biscottate_int', 'pane_bauletto_integrale', 'pane_integrale', 'pane_segale',
            'gallette_riso', 'gallette_mais', 'gallette_farro',
          ];
          prioBkfP = [
            'yogurt_greco_5', 'yogurt_greco_intero', 'latte_ps', 'latte_soia', 'skyr_bianco',
            'yogurt_bianco_magro', 'yogurt_bianco_intero',
            'latte_zymil', 'latte_intero', 'latte_scremato', 'latte_avena', 'latte_mandorla',
            'albume', 'uova_intere', 'whey_isolate', 'proteine_vegetali_polvere',
          ];
          prioBkfF = ['burro_arachidi', 'burro_mandorle', 'mandorle', 'cioccolato_85'];
        }
        const prioList = cat === 'C' ? prioBkfC : cat === 'P' ? prioBkfP : prioBkfF;
        sortByPriority(sorted, prioList);
      } else if (m === 'Merenda' || m === 'Spuntino mattina') {
        const topSnkC = ['gallette_riso', 'pane_bauletto_integrale', 'crackers_integrali', 'fette_biscottate_int'];
        const topSnkP = ['yogurt_greco_5', 'yogurt_greco_intero', 'fiocchi_latte', 'bresaola', 'whey_isolate'];
        const topSnkF = ['mandorle', 'noci', 'burro_arachidi', 'cioccolato_85'];
        sorted.sort((a, b) => {
          const aTop = (topSnkC.includes(a.id) || topSnkP.includes(a.id) || topSnkF.includes(a.id)) ? 1 : 0;
          const bTop = (topSnkC.includes(b.id) || topSnkP.includes(b.id) || topSnkF.includes(b.id)) ? 1 : 0;
          return bTop - aTop;
        });
      } else {
        const topMainC = ['pasta_semola', 'riso_basmati', 'patate', 'pane_integrale'];
        const topMainP = ['petto_pollo', 'merluzzo', 'tagliata_manzo', 'salmone_fresco'];
        const topMainF = ['olio_evo', 'avocado', 'olive_verdi', 'olio_lino'];
        const isBkfExtra = (it) =>
          (cat === 'C' && (MAIN_EXCLUDE_CARBS.has(it.id) || it.id === 'avena_fiocchi' || it.id === 'farina_avena')) ||
          (cat === 'P' && MAIN_EXCLUDE_PROTS.has(it.id));
        const rankMain = (it) => {
          if (topMainC.includes(it.id) || topMainP.includes(it.id) || topMainF.includes(it.id)) return 1;
          if (isBkfExtra(it)) return -1;
          return 0;
        };
        const sortMainWithPriority = (priorityIds) => {
          const idxOf = (id) => {
            const i = priorityIds.indexOf(id);
            return i === -1 ? 999 : i;
          };
          sorted.sort((a, b) => {
            const aEx = isBkfExtra(a) ? 1 : 0;
            const bEx = isBkfExtra(b) ? 1 : 0;
            if (aEx !== bEx) return aEx - bEx;
            const d = idxOf(a.id) - idxOf(b.id);
            if (d !== 0) return d;
            return rankMain(b) - rankMain(a);
          });
        };

        if (m === 'Pranzo') {
          if (isPostWoLunch) {
            const prioList = cat === 'C'
              ? ['riso_basmati', 'pasta_semola', 'riso_jasmine', 'patate', 'pasta_riso', 'pane_integrale']
              : cat === 'P'
              ? ['petto_pollo', 'petto_tacchino', 'fesa_tacchino', 'merluzzo', 'orata', 'spigola', 'tonno_naturale']
              : topMainF;
            sortMainWithPriority(prioList);
          } else if (isZeroKjRest) {
            const prioList = cat === 'C'
              ? ['pasta_semola', 'farro_perlato', 'riso_integrale', 'pasta_integrale', 'riso_basmati', 'patate']
              : cat === 'P'
              ? ['ceci_scatola', 'lenticchie_scatola', 'fagioli_borlotti_scatola', 'fagioli_cannellini_scatola', 'fagioli_neri_scatola', 'lenticchie_secche', 'ceci_secchi', 'petto_pollo', 'merluzzo', 'orata', 'tonno_naturale', 'uova_intere']
              : topMainF;
            sortMainWithPriority(prioList);
          } else {
            sorted.sort((a, b) => rankMain(b) - rankMain(a));
          }
        } else if (m === 'Cena' && preferRedMeatDinner) {
          const prioList = cat === 'P'
            ? ['filetto_manzo', 'tagliata_manzo', 'macinato_magro_manzo', 'straccetti_vitello', 'merluzzo', 'orata', 'spigola', 'petto_pollo', 'uova_intere', 'ceci_scatola', 'tofu']
            : cat === 'C'
            ? ['riso_basmati', 'patate', 'pasta_semola', 'pane_integrale', 'patate_dolci']
            : topMainF;
          sortMainWithPriority(prioList);
        } else {
          sorted.sort((a, b) => rankMain(b) - rankMain(a));
        }
      }

      // Personalizzazione per paziente (Opzione A):
      // - Nei pasti con regola clinica specifica (endu, >=1800 kJ, pranzo 0 kJ legumi, cena carne rossa)
      //   resta in testa la 1ª scelta clinica, mentre i preferiti del paziente (>=3 usi) salgono in cima alle Alternative.
      // - Negli altri pasti/categorie, l'alimento più usato dal paziente (>=3 usi) diventa la 1ª scelta mostrata.
      const prefCountsForCat = (foodPrefs && typeof foodPrefs === 'object' && foodPrefs[m]?.[cat]) || {};
      const annotated = sorted.map((it, origIdx) => ({
        ...it,
        patientFreqCount: Number(prefCountsForCat[it.id] || 0),
        _origIdx: origIdx,
      }));
      const hasClinicalOverride =
        (m === 'Colazione' && (cat === 'C' || cat === 'P') && (isEnduranceWorkout || isHighKjNonEndu)) ||
        (m === 'Pranzo' && cat === 'C' && isPostWoLunch) ||
        (m === 'Pranzo' && cat === 'P' && (isPostWoLunch || isZeroKjRest)) ||
        (m === 'Cena' && cat === 'P' && preferRedMeatDinner);

      let finalSorted = annotated;
      if (annotated.some((x) => x.patientFreqCount >= 3)) {
        const cmpByFreqThenOrig = (a, b) => {
          const aFav = a.patientFreqCount >= 3 ? a.patientFreqCount : 0;
          const bFav = b.patientFreqCount >= 3 ? b.patientFreqCount : 0;
          if (aFav !== bFav) return bFav - aFav;
          return a._origIdx - b._origIdx;
        };
        if (hasClinicalOverride && annotated.length > 1) {
          finalSorted = [annotated[0], ...annotated.slice(1).sort(cmpByFreqThenOrig)];
        } else {
          finalSorted = [...annotated].sort(cmpByFreqThenOrig);
        }
      }
      const cleanedSorted = finalSorted.map(({ _origIdx, ...rest }) => rest);

      const primary = cleanedSorted.slice(0, 1);
      const alternatives = cleanedSorted.slice(1);
      return { primary, alternatives };
    }

    res[m] = {
      mealName: m,
      target: t,
      isSkipped: isSkippedMeal,
      isPeriWorkout: isAthletePeri,
      carbo: processCat('C'),
      protein: processCat('P'),
      fat: processCat('F'),
      veggies: ((m === 'Pranzo' || m === 'Cena') && !shouldOmitPeriVeggies(t, daily?.peso)) ? processCat('V') : { primary: [], alternatives: [] },
      fruits: (m === 'Merenda' || m === 'Spuntino mattina' || (!isAthlete && m === 'Colazione')) ? processCat('FR') : { primary: [], alternatives: [] },
    };
  });

  return res;
}

// ─── SCELTA 2ª FONTE COMPLEMENTARE QUANDO LA 1ª NON BASTA ────────────────────
export function pickComplementarySecondFood({
  mealName = '',
  catKey = 'C',
  firstItem = null,
  poolItems = [],
  excludeIds = [],
  shareMacroForEggs = 0,
} = {}) {
  const excluded = new Set([
    ...(Array.isArray(excludeIds) ? excludeIds : []),
    ...(firstItem?.id ? [firstItem.id] : []),
  ]);
  const avail = (Array.isArray(poolItems) ? poolItems : []).filter((it) => it && it.id && !excluded.has(it.id));
  if (avail.length === 0) return null;

  const firstId = String(firstItem?.id || '').toLowerCase();
  const findFirstByIds = (ids) => {
    for (const id of ids) {
      const found = avail.find((x) => x.id === id);
      if (found) return found;
    }
    return null;
  };

  if (mealName === 'Colazione') {
    if (catKey === 'C') {
      if (firstId.startsWith('pane_') || firstId.startsWith('fette_biscottate')) {
        return findFirstByIds(['marmellata_classica', 'composta_frutta_100', 'miele', 'pane_bauletto_integrale', 'pane_integrale']) || avail[0];
      }
      if (firstId.includes('avena')) {
        return findFirstByIds(['miele', 'marmellata_classica', 'composta_frutta_100', 'granola_avena', 'muesli_frutta']) || avail[0];
      }
      if (firstId.includes('corn_flakes') || firstId.includes('cornflakes')) {
        return findFirstByIds(['granola_avena', 'muesli_frutta', 'muesli_cioccolato', 'miele', 'marmellata_classica']) || avail[0];
      }
      return findFirstByIds(['marmellata_classica', 'miele', 'composta_frutta_100', 'granola_avena', 'muesli_frutta', 'pane_bauletto_integrale']) || avail[0];
    }
    if (catKey === 'P') {
      const uovaItem = avail.find((x) => x.id === 'uova_intere');
      if (uovaItem) {
        const baseG = uovaItem.gCrudo > 0 ? uovaItem.gCrudo : 100;
        const uovaP100 = uovaItem.p100 !== undefined ? Number(uovaItem.p100) : ((Number(uovaItem.p) || 12.5) * 100) / baseG;
        const estEggGrams = uovaP100 > 0 ? (Number(shareMacroForEggs || 0) / uovaP100) * 100 : 0;
        if (estEggGrams >= 50) {
          return uovaItem;
        }
      }
      return findFirstByIds(['albume', 'whey_isolate', 'proteine_vegetali_polvere', 'yogurt_greco_5', 'skyr_bianco']) || avail[0];
    }
  } else if (mealName === 'Pranzo' || mealName === 'Cena') {
    if (catKey === 'C') {
      if (firstId.startsWith('pane_')) {
        return findFirstByIds(['riso_basmati', 'patate', 'pasta_semola', 'pane_integrale']) || avail[0];
      }
      return findFirstByIds(['pane_integrale', 'pane_comune', 'pane_bauletto_integrale', 'pane_segale', 'patate', 'riso_basmati']) || avail[0];
    }
    if (catKey === 'P') {
      return findFirstByIds(['petto_pollo', 'petto_tacchino', 'albume', 'merluzzo', 'fesa_tacchino', 'uova_intere']) || avail[0];
    }
  } else {
    if (catKey === 'C') {
      return findFirstByIds(['marmellata_classica', 'miele', 'pane_bauletto_integrale', 'gallette_riso']) || avail[0];
    }
    if (catKey === 'P') {
      return findFirstByIds(['albume', 'yogurt_greco_5', 'whey_isolate', 'petto_pollo']) || avail[0];
    }
  }

  if (catKey === 'F') {
    return findFirstByIds(['olio_evo', 'mandorle', 'noci', 'avocado']) || avail[0];
  }
  return avail[0];
}

// ─── SOLUTORE MULTI-MACRO COMPLETO PER COMPONI IL TUO PIATTO (C <-> P <-> F) ──
export function solveComponiPiattoMeal(mealData, checkedIds = [], extraConsumed = null, manualGramsById = null) {
  const mealName = String(mealData?.mealName || '');
  const isMainCapFirstMeal = mealName === 'Pranzo' || mealName === 'Cena';
  const carboItems = [...(mealData?.carbo?.primary || []), ...(mealData?.carbo?.alternatives || [])];
  const protItems = [...(mealData?.protein?.primary || []), ...(mealData?.protein?.alternatives || [])];
  const fatItems = [...(mealData?.fat?.primary || []), ...(mealData?.fat?.alternatives || [])];
  const fruitItems = [...(mealData?.fruits?.primary || []), ...(mealData?.fruits?.alternatives || [])].filter((x) => x && x.id);

  const allItems = [...carboItems, ...protItems, ...fatItems, ...fruitItems];
  const target = mealData?.target || { c: 50, p: 25, f: 12 };
  const extraC = Number(extraConsumed?.c) || 0;
  const extraP = Number(extraConsumed?.p) || 0;
  const extraF = Number(extraConsumed?.f) || 0;
  const hasExtra = (extraC + extraP + extraF) > 0;
  const tC = Math.max(0, (Number(target.c) || 0) - extraC);
  const tP = Math.max(0, (Number(target.p) || 0) - extraP);
  const tF = Math.max(0, (Number(target.f) || 0) - extraF);

  const checkedSet = new Set(checkedIds || []);
  const checkedC = carboItems.filter((x) => checkedSet.has(x.id));
  const checkedP = protItems.filter((x) => checkedSet.has(x.id));
  const checkedF = fatItems.filter((x) => checkedSet.has(x.id));
  const checkedFR = fruitItems.filter((x) => checkedSet.has(x.id));

  const getDensity = (it) => {
    const baseG = it.gCrudo > 0 ? it.gCrudo : 100;
    const c100 = it.c100 !== undefined ? it.c100 : ((Number(it.c) || 0) * 100) / baseG;
    const p100 = it.p100 !== undefined ? it.p100 : ((Number(it.p) || 0) * 100) / baseG;
    const f100 = it.f100 !== undefined ? it.f100 : ((Number(it.f) || 0) * 100) / baseG;
    const kcal100 = it.kcal100 !== undefined ? it.kcal100 : ((Number(it.kcal) || 0) * 100) / baseG;
    const bounds = (it.minG !== undefined && it.maxG !== undefined)
      ? { minG: it.minG, maxG: it.maxG }
      : getComponiFoodBounds(it);
    return { c100, p100, f100, kcal100, minG: bounds.minG, maxG: bounds.maxG };
  };

  const sumRaw = (items, gMap) => {
    let c = 0, p = 0, f = 0, kcal = 0;
    items.forEach((it) => {
      const g = gMap[it.id] || 0;
      if (g <= 0) return;
      const d = getDensity(it);
      c += (g * d.c100) / 100;
      p += (g * d.p100) / 100;
      f += (g * d.f100) / 100;
      kcal += (g * d.kcal100) / 100;
    });
    return { c, p, f, kcal };
  };

  const getEffectiveMinG = (it, d, groupLen) => {
    if (it.id === 'uova_intere') return Math.max(50, d.minG);
    return groupLen > 1
      ? Math.max(it.cat === 'F' ? 2 : 5, Math.round(d.minG / groupLen))
      : d.minG;
  };

  // Mappa dei pesi bloccati manualmente dal paziente (attivi solo sugli alimenti spuntati,
  // sempre entro il tetto dinamico della quota macro del pasto per impedire sforamenti)
  const activeManualMap = {};
  if (manualGramsById && typeof manualGramsById === 'object') {
    const usedLockedMacro = { C: 0, P: 0, F: 0 };
    allItems.forEach((it) => {
      if (!checkedSet.has(it.id)) return;
      const rawVal = Number(manualGramsById[it.id]);
      if (!Number.isFinite(rawVal) || rawVal <= 0) return;
      const d = getDensity(it);
      const minBound = it.id === 'uova_intere' ? 50 : Math.min(d.minG, it.cat === 'F' ? 2 : 5);
      let capG = d.maxG;
      if (it.cat === 'C' || it.cat === 'P' || it.cat === 'F') {
        const targetMacro = it.cat === 'C' ? tC : it.cat === 'P' ? tP : tF;
        const per100 = it.cat === 'C' ? d.c100 : it.cat === 'P' ? d.p100 : d.f100;
        const remBudget = Math.max(0, targetMacro - usedLockedMacro[it.cat]);
        if (per100 > 0.2) {
          const budgetG = remBudget / (per100 / 100);
          const roundedBudgetG = (it.cat === 'F' && d.maxG <= 45) ? Math.round(budgetG) : round5(budgetG);
          capG = Math.min(d.maxG, roundedBudgetG);
        }
      }
      if (capG < minBound) return;
      const clampedG = Math.max(minBound, Math.min(capG, Math.round(rawVal)));
      activeManualMap[it.id] = clampedG;
      if (it.cat === 'C') usedLockedMacro.C += (clampedG * d.c100) / 100;
      else if (it.cat === 'P') usedLockedMacro.P += (clampedG * d.p100) / 100;
      else if (it.cat === 'F') usedLockedMacro.F += (clampedG * d.f100) / 100;
    });
  }

  const waterFill = (items, macroKey, neededMacro, gMap, capFirst = false, lockedMap = null) => {
    if (items.length === 0) return;
    const per100Key = macroKey === 'c' ? 'c100' : macroKey === 'p' ? 'p100' : 'f100';

    // 1. Applica prima eventuali pesi bloccati manualmente dal paziente e sottrae il loro macro dal target residuo
    let remAfterLocked = neededMacro;
    const freeItems = [];
    for (const it of items) {
      const lockedVal = lockedMap && lockedMap[it.id] > 0 ? lockedMap[it.id] : 0;
      if (lockedVal > 0) {
        const d = getDensity(it);
        const val100 = d[per100Key] > 0.2 ? d[per100Key] : 0;
        gMap[it.id] = lockedVal;
        remAfterLocked = Math.max(0, remAfterLocked - (lockedVal * val100) / 100);
      } else {
        freeItems.push(it);
      }
    }
    if (freeItems.length === 0) return;

    if (remAfterLocked <= 1.5) {
      freeItems.forEach((it) => { gMap[it.id] = 0; });
      return;
    }

    let pool = freeItems.map((it) => {
      const d = getDensity(it);
      const val100 = d[per100Key] > 0.2 ? d[per100Key] : 0;
      const effMinG = getEffectiveMinG(it, d, items.length);
      return {
        it,
        d,
        effMinG,
        val100,
        minCapMacro: (effMinG * val100) / 100,
        maxCapMacro: (d.maxG * val100) / 100,
      };
    });

    // A Pranzo/Cena, se la 1ª fonte libera non basta da sola (tocca il tetto maxG), la fissiamo al tetto
    // e spostiamo il residuo sulle fonti successive
    if (capFirst && pool.length > 1 && pool[0].val100 > 0 && pool[0].maxCapMacro < remAfterLocked - 1.5) {
      gMap[pool[0].it.id] = pool[0].d.maxG;
      const remAfterFirst = Math.max(0, remAfterLocked - pool[0].maxCapMacro);
      waterFill(freeItems.slice(1), macroKey, remAfterFirst, gMap, true, null);
      return;
    }

    let remaining = remAfterLocked;
    // Rimuove dal pool chi non apporta il macro o satura su min/max, poi divide equamente (50/50) il residuo
    for (let pass = 0; pass < freeItems.length; pass++) {
      if (pool.length === 0) break;
      const share = remaining / pool.length;
      let lockedAny = false;
      const nextPool = [];
      for (const entry of pool) {
        if (entry.val100 <= 0) {
          gMap[entry.it.id] = Math.min(entry.d.maxG, entry.effMinG);
          lockedAny = true;
        } else if (entry.maxCapMacro <= share) {
          gMap[entry.it.id] = entry.d.maxG;
          remaining = Math.max(0, remaining - entry.maxCapMacro);
          lockedAny = true;
        } else if (entry.minCapMacro >= share) {
          gMap[entry.it.id] = entry.effMinG;
          remaining = Math.max(0, remaining - entry.minCapMacro);
          lockedAny = true;
        } else {
          nextPool.push(entry);
        }
      }
      if (!lockedAny) {
        for (const entry of nextPool) {
          const g = Math.max(entry.effMinG, Math.min(entry.d.maxG, (share / entry.val100) * 100));
          gMap[entry.it.id] = g;
        }
        break;
      }
      pool = nextPool;
    }
  };

  const workG = {};
  allItems.forEach((it) => {
    workG[it.id] = it.gCrudo || 0;
  });

  // Fissa eventuali frutti selezionati (es. Pre-nanna 60g o peso manuale)
  checkedFR.forEach((it) => {
    workG[it.id] = activeManualMap[it.id] || it.gCrudo || 60;
  });

  const frMacros = sumRaw(checkedFR, workG);

  // Risoluzione accoppiata iterativa sugli alimenti spuntati (C <-> P <-> F)
  if (checkedC.length > 0 || checkedP.length > 0 || checkedF.length > 0) {
    for (let iter = 0; iter < 8; iter++) {
      const mP = sumRaw(checkedP, workG);
      const mF = sumRaw(checkedF, workG);
      waterFill(checkedC, 'c', Math.max(0, tC - mP.c - mF.c - frMacros.c), workG, isMainCapFirstMeal, activeManualMap);

      const mC = sumRaw(checkedC, workG);
      const mF2 = sumRaw(checkedF, workG);
      waterFill(checkedP, 'p', Math.max(0, tP - mC.p - mF2.p - frMacros.p), workG, isMainCapFirstMeal, activeManualMap);

      const mC2 = sumRaw(checkedC, workG);
      const mP2 = sumRaw(checkedP, workG);
      waterFill(checkedF, 'f', Math.max(0, tF - mC2.f - mP2.f - frMacros.f), workG, isMainCapFirstMeal, activeManualMap);
    }
  }

  // Arrotondamento pulito degli alimenti spuntati (mantiene esatti i pesi manuali bloccati)
  const gramsById = {};
  const quantizeChecked = (it, raw, groupLen = 1) => {
    if (activeManualMap[it.id] > 0) return activeManualMap[it.id];
    if (raw <= 0) return 0;
    const d = getDensity(it);
    const effMinG = getEffectiveMinG(it, d, groupLen);
    if (it.cat === 'F' && (d.maxG <= 45 || groupLen > 1)) {
      return raw < 2 ? 0 : Math.max(effMinG, Math.min(d.maxG, Math.round(raw)));
    }
    return Math.max(effMinG, Math.min(d.maxG, round5(raw)));
  };

  checkedC.forEach((it) => { gramsById[it.id] = quantizeChecked(it, workG[it.id], checkedC.length); });
  checkedP.forEach((it) => { gramsById[it.id] = quantizeChecked(it, workG[it.id], checkedP.length); });
  checkedF.forEach((it) => { gramsById[it.id] = quantizeChecked(it, workG[it.id], checkedF.length); });
  checkedFR.forEach((it) => { gramsById[it.id] = activeManualMap[it.id] || it.gCrudo || 60; });

  const finalC = sumRaw(checkedC, gramsById);
  const finalP = sumRaw(checkedP, gramsById);
  const finalF = sumRaw(checkedF, gramsById);
  const finalFR = sumRaw(checkedFR, gramsById);

  const baseRemC = Math.max(0, tC - finalP.c - finalF.c - finalFR.c);
  const needsMoreCarboWithChecked = checkedC.length > 0 && finalC.c < (baseRemC - 5);
  const remCForUnchecked = needsMoreCarboWithChecked ? Math.max(0, baseRemC - finalC.c) : baseRemC;

  const baseRemP = Math.max(0, tP - finalC.p - finalF.p - finalFR.p);
  const needsMoreProteinWithChecked = checkedP.length > 0 && finalP.p < (baseRemP - 3);
  const remPForUnchecked = needsMoreProteinWithChecked ? Math.max(0, baseRemP - finalP.p) : baseRemP;
  const remFForUnchecked = Math.max(0, tF - finalC.f - finalP.f - finalFR.f);
  const needsMoreFatWithChecked = checkedF.length > 0 && finalF.f < (Math.max(0, tF - finalC.f - finalP.f - finalFR.f) - 3);

  const isCarboCovered = (checkedP.length > 0 || checkedF.length > 0 || checkedFR.length > 0 || hasExtra) && baseRemC <= 2;
  const isProtCovered = (checkedC.length > 0 || checkedF.length > 0 || checkedFR.length > 0 || hasExtra) && baseRemP <= 1.5;
  const isFatCovered = (checkedC.length > 0 || checkedP.length > 0 || checkedFR.length > 0 || hasExtra) && remFForUnchecked <= 1.5;

  carboItems.forEach((it) => {
    if (checkedSet.has(it.id)) return;
    if (isCarboCovered || (needsMoreCarboWithChecked && remCForUnchecked <= 2)) {
      gramsById[it.id] = 0;
    } else {
      const d = getDensity(it);
      const per100 = d.c100 > 0 ? d.c100 : 70;
      gramsById[it.id] = Math.min(d.maxG, Math.max(d.minG, round5(remCForUnchecked / (per100 / 100))));
    }
  });

  protItems.forEach((it) => {
    if (checkedSet.has(it.id)) return;
    if (isProtCovered || (needsMoreProteinWithChecked && remPForUnchecked <= 1.5)) {
      gramsById[it.id] = 0;
    } else {
      const d = getDensity(it);
      const per100 = d.p100 > 0 ? d.p100 : 20;
      gramsById[it.id] = Math.min(d.maxG, Math.max(d.minG, round5(remPForUnchecked / (per100 / 100))));
    }
  });

  fatItems.forEach((it) => {
    if (checkedSet.has(it.id)) return;
    if (isFatCovered) {
      gramsById[it.id] = 0;
    } else {
      const d = getDensity(it);
      const per100 = d.f100 > 0 ? d.f100 : 80;
      if (d.maxG <= 45) {
        gramsById[it.id] = Math.min(d.maxG, Math.max(d.minG, Math.round(remFForUnchecked / (per100 / 100))));
      } else {
        gramsById[it.id] = Math.min(d.maxG, Math.max(d.minG, round5(remFForUnchecked / (per100 / 100))));
      }
    }
  });

  fruitItems.forEach((it) => {
    if (!checkedSet.has(it.id)) gramsById[it.id] = it.gCrudo || 60;
  });

  // Calcola eventuale 2ª fonte complementare automatica (sia in vista iniziale sia dopo la 1ª spunta)
  const suggestedSecondByCat = { C: null, P: null, F: null };
  const resolveAutoSecondForCat = (catKey, macroKey, allCatItems, checkedCatItems, primaryItem, neededMacro, isCovered, needsMoreChecked, toleranceG) => {
    if (isCovered || !allCatItems.length) return;
    if (checkedCatItems.length === 0) {
      if (!primaryItem) return;
      const d0 = getDensity(primaryItem);
      const per100Key = macroKey === 'c' ? 'c100' : macroKey === 'p' ? 'p100' : 'f100';
      const maxMacro0 = (d0.maxG * (d0[per100Key] || 0)) / 100;
      if (neededMacro - maxMacro0 <= toleranceG) return;

      const shareForEggs = mealName === 'Colazione'
        ? Math.max(neededMacro / 2, neededMacro - maxMacro0)
        : Math.max(0, neededMacro - maxMacro0);
      const second = pickComplementarySecondFood({
        mealName,
        catKey,
        firstItem: primaryItem,
        poolItems: allCatItems,
        excludeIds: [primaryItem.id],
        shareMacroForEggs: shareForEggs,
      });
      if (!second) return;
      suggestedSecondByCat[catKey] = second;

      // Calcola in anteprima le grammature accoppiate [primary, second] secondo la regola del pasto
      const pairG = {};
      waterFill([primaryItem, second], macroKey, neededMacro, pairG, isMainCapFirstMeal);
      gramsById[primaryItem.id] = quantizeChecked(primaryItem, pairG[primaryItem.id] || 0, 2);
      gramsById[second.id] = quantizeChecked(second, pairG[second.id] || 0, 2);
      return;
    }

    if (needsMoreChecked) {
      const firstChecked = checkedCatItems[0];
      const excludeIds = checkedCatItems.map((x) => x.id);
      const d0 = getDensity(firstChecked);
      const per100Key = macroKey === 'c' ? 'c100' : macroKey === 'p' ? 'p100' : 'f100';
      const maxMacro0 = (d0.maxG * (d0[per100Key] || 0)) / 100;
      const totalCatNeeded = catKey === 'C' ? baseRemC : catKey === 'P' ? baseRemP : Math.max(0, tF - finalC.f - finalP.f - finalFR.f);
      const shareForEggs = mealName === 'Colazione'
        ? Math.max(totalCatNeeded / 2, totalCatNeeded - maxMacro0)
        : neededMacro;
      const second = pickComplementarySecondFood({
        mealName,
        catKey,
        firstItem: firstChecked,
        poolItems: allCatItems,
        excludeIds,
        shareMacroForEggs: shareForEggs,
      });
      if (second) {
        suggestedSecondByCat[catKey] = second;
      }
    }
  };

  resolveAutoSecondForCat('C', 'c', carboItems, checkedC, mealData?.carbo?.primary?.[0], remCForUnchecked, isCarboCovered, needsMoreCarboWithChecked, 5);
  resolveAutoSecondForCat('P', 'p', protItems, checkedP, mealData?.protein?.primary?.[0], remPForUnchecked, isProtCovered, needsMoreProteinWithChecked, 3);
  resolveAutoSecondForCat('F', 'f', fatItems, checkedF, mealData?.fat?.primary?.[0], remFForUnchecked, isFatCovered, needsMoreFatWithChecked, 3);

  const macrosById = {};
  const gCottoById = {};
  const maxEditableGramsById = {};
  allItems.forEach((it) => {
    const g = gramsById[it.id] !== undefined ? gramsById[it.id] : (it.gCrudo || 0);
    const d = getDensity(it);
    macrosById[it.id] = {
      c: Math.round((d.c100 * g) / 100),
      p: Math.round((d.p100 * g) / 100),
      f: Math.round((d.f100 * g) / 100),
      kcal: Math.round((d.kcal100 * g) / 100),
    };
    gCottoById[it.id] = calcCookedGrams(g, it);

    // Tetto dinamico modificabile per il singolo alimento: non permette di superare la quota macro del pasto
    const minBound = it.id === 'uova_intere' ? 50 : Math.min(d.minG, it.cat === 'F' ? 2 : 5);
    let dynMaxG = d.maxG;
    if (it.cat === 'C') {
      const otherLockedC = checkedC.reduce((acc, x) => {
        if (x.id === it.id || !(activeManualMap[x.id] > 0)) return acc;
        const dx = getDensity(x);
        return acc + (activeManualMap[x.id] * dx.c100) / 100;
      }, 0);
      const availC = Math.max(0, tC - finalP.c - finalF.c - finalFR.c - otherLockedC);
      if (d.c100 > 0.2) {
        dynMaxG = Math.min(d.maxG, Math.max(minBound, round5(availC / (d.c100 / 100))));
      }
    } else if (it.cat === 'P') {
      const otherLockedP = checkedP.reduce((acc, x) => {
        if (x.id === it.id || !(activeManualMap[x.id] > 0)) return acc;
        const dx = getDensity(x);
        return acc + (activeManualMap[x.id] * dx.p100) / 100;
      }, 0);
      const availP = Math.max(0, tP - finalC.p - finalF.p - finalFR.p - otherLockedP);
      if (d.p100 > 0.2) {
        dynMaxG = Math.min(d.maxG, Math.max(minBound, round5(availP / (d.p100 / 100))));
      }
    } else if (it.cat === 'F') {
      const otherLockedF = checkedF.reduce((acc, x) => {
        if (x.id === it.id || !(activeManualMap[x.id] > 0)) return acc;
        const dx = getDensity(x);
        return acc + (activeManualMap[x.id] * dx.f100) / 100;
      }, 0);
      const availF = Math.max(0, tF - finalC.f - finalP.f - finalFR.f - otherLockedF);
      if (d.f100 > 0.2) {
        const rawMaxF = availF / (d.f100 / 100);
        const roundedMaxF = d.maxG <= 45 ? Math.round(rawMaxF) : round5(rawMaxF);
        dynMaxG = Math.min(d.maxG, Math.max(minBound, roundedMaxF));
      }
    } else if (it.cat === 'FR') {
      const baseFruitG = it.gCrudo || 60;
      dynMaxG = Math.min(d.maxG, Math.max(minBound, baseFruitG));
    }
    maxEditableGramsById[it.id] = Math.max(minBound, dynMaxG);
  });

  const mealTotals = {
    c: Math.round(finalC.c + finalP.c + finalF.c + finalFR.c),
    p: Math.round(finalC.p + finalP.p + finalF.p + finalFR.p),
    f: Math.round(finalC.f + finalP.f + finalF.f + finalFR.f),
    kcal: Math.round(finalC.kcal + finalP.kcal + finalF.kcal + finalFR.kcal),
  };

  return {
    gramsById,
    gCottoById,
    macrosById,
    maxEditableGramsById,
    mealTotals,
    target: { c: tC, p: tP, f: tF },
    checkedCount: checkedC.length + checkedP.length + checkedF.length + checkedFR.length,
    checkedByCat: { C: checkedC, P: checkedP, F: checkedF, FR: checkedFR },
    needsMoreCarboWithChecked,
    needsMoreProteinWithChecked,
    suggestedSecondByCat,
    lockedIds: Object.keys(activeManualMap),
    remaining: {
      c: Math.round(remCForUnchecked),
      p: Math.round(remPForUnchecked),
      f: Math.round(remFForUnchecked),
    },
    covered: {
      carbo: isCarboCovered,
      protein: isProtCovered,
      fat: isFatCovered,
    },
    crossContribs: {
      cFromOther: Math.round(finalP.c + finalF.c + finalFR.c),
      pFromOther: Math.round(finalC.p + finalF.p + finalFR.p),
      fFromOther: Math.round(finalC.f + finalP.f + finalFR.f),
      cFromCheckedCarbo: Math.round(finalC.c),
      baseRemC: Math.round(baseRemC),
      pFromCheckedProt: Math.round(finalP.p),
      baseRemP: Math.round(baseRemP),
    },
  };
}

// ─── STATISTICHE UTILIZZO AI PAZIENTE (DA __ai_usage SU SUPABASE) ────────────
export function getPatientAiUsageStats(paz) {
  const usageMap = paz?.diario_alimentare?.__ai_usage;
  const entries = (usageMap && typeof usageMap === 'object' && !Array.isArray(usageMap))
    ? Object.entries(usageMap).filter(([k, v]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && Number(v) > 0)
    : [];
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const monthPrefix = todayIso.slice(0, 7);
  const weekStart = new Date(now.getTime() - (6 * 86400000)).toISOString().slice(0, 10);

  let today = 0;
  let last7Days = 0;
  let month = 0;
  let total = 0;
  let lastIso = '';

  entries.forEach(([dateIso, rawCnt]) => {
    const cnt = Number(rawCnt) || 0;
    total += cnt;
    if (dateIso === todayIso) today += cnt;
    if (dateIso >= weekStart && dateIso <= todayIso) last7Days += cnt;
    if (dateIso.startsWith(monthPrefix)) month += cnt;
    if (dateIso > lastIso) lastIso = dateIso;
  });

  const aiEnabled = Boolean(paz?.allow_ai_diario || paz?.piano_dati?.allow_ai_diario);
  return { today, last7Days, month, total, dailyLimit: 25, aiEnabled, lastIso };
}
