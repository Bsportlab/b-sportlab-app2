import { Linking, Share, Platform } from 'react-native';
import * as M from './motore';
import { UI, trFood, trRecipeText, trDayLabel, macroLetters } from './lingue';
import { formatDiagnosiClinica, buildDoctorClinicalComparison } from './antropometria';
import { trCookedShort } from './paziente_helpers';

// Logo B-sportlab in formato JPEG base64 compresso per inclusione vettoriale nel PDF (self-contained)
const BSPORTLAB_LOGO_JPG_B64 =
  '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';

// ─── TESTO COMPLETO DEL PROSPETTO PER CONDIVISIONE / COPIA ────────────────────
export const buildProspectusText = (paziente, daily, lang = 'it') => {
  const t = UI[lang] || UI.it;
  const ml = macroLetters(lang);
  const norm = M.normalizePaziente(paziente);
  const pData = norm.piano_dati || {};
  const peso = parseFloat(norm.peso_visita) || 70;
  const isEn = lang === 'en';
  const isFr = lang === 'fr';
  const isDe = lang === 'de';
  const lines = [
    '========================================',
    'B-SPORTLAB • FEDERICO BALDASSARRE',
    isDe ? 'Fitness & Performance' : isFr ? 'Fitness & Performance' : isEn ? 'Fitness & Performance' : 'Fitness & Performance',
    '========================================',
    `${isDe ? 'Athlet' : isFr ? 'Athlète' : isEn ? 'Athlete' : 'Atleta'}: ${norm.codice}`,
    `${isDe ? 'Profil' : isFr ? 'Profil' : isEn ? 'Profile' : 'Profilo'}: ${norm.metodo}`,
    `${isDe ? 'Startgewicht' : isFr ? 'Poids de visite' : isEn ? 'Visit Weight' : 'Peso Visita'}: ${peso} kg`,
    '',
  ];

  const lblP = isDe ? 'Eiweiß' : isFr ? 'Protéines' : isEn ? 'Protein' : 'Proteine';
  const lblC = isDe ? 'Kohlenhydrate' : isFr ? 'Glucides' : isEn ? 'Carbs' : 'Carboidrati';
  const lblF = isDe ? 'Fette' : isFr ? 'Lipides' : isEn ? 'Fat' : 'Grassi';

  if (norm.metodo === 'BENESSERE') {
    lines.push(isDe ? '--- ÜBERSICHT GESUNDHEIT & WOHLBEFINDEN ---' : isFr ? '--- APERÇU BIEN-ÊTRE & SANTÉ ---' : isEn ? '--- WELLNESS & HEALTH OVERVIEW ---' : '--- PROSPETTO BENESSERE & SALUTE ---');
    lines.push(`• ${isDe ? 'Geschätzter Bedarf' : isFr ? 'Besoins estimés' : isEn ? 'Estimated Needs' : 'Fabbisogno Stimato'}: ${daily?.kcalGiorno || 0} kcal`);
    lines.push(`• ${lblP}: ${daily?.totP || 0}g (${daily?.gPerKg?.p || '-'} g/kg)`);
    lines.push(`• ${lblC}: ${daily?.totC || 0}g (${daily?.gPerKg?.c || '-'} g/kg)`);
    lines.push(`• ${lblF}: ${daily?.totF || 0}g (${daily?.gPerKg?.f || '-'} g/kg)`);
    lines.push(`• ${isDe ? 'Schrittziel' : isFr ? 'Objectif pas' : isEn ? 'Step Goal' : 'Obiettivo Passi'}: ${norm.passi_target} ${isDe ? 'Schritte/Tag' : isFr ? 'pas/jour' : isEn ? 'steps/day' : 'passi/giorno'}`);
    lines.push(`• ${isDe ? 'Basis-Flüssigkeit' : isFr ? 'Hydratation de base' : isEn ? 'Base Hydration' : 'Idratazione Base'}: ${daily?.waterLiters || '2.2'} ${isDe ? 'Liter/Tag' : isFr ? 'Litres/jour' : isEn ? 'Liters/day' : 'Litri/giorno'}`);
  } else if (norm.metodo === 'FITNESS') {
    const r = pData.riposo_fitness || {};
    const kcalRiposo = (Number(r.p || 0) * 4) + (Number(r.f || 0) * 9) + (Number(r.c || 0) * 4);
    lines.push(isDe ? '--- ÜBERSICHT FITNESS / FREIZEITSPORT ---' : isFr ? '--- APERÇU FITNESS / AMATEUR ---' : isEn ? '--- FITNESS / AMATEUR OVERVIEW ---' : '--- PROSPETTO FITNESS / AMATORIALE ---');
    lines.push(`• ${isDe ? 'Ruhetag' : isFr ? 'Journée de repos' : isEn ? 'Rest Day' : 'Giornata di Riposo'}: ~${kcalRiposo} kcal`);
    lines.push(`  ${ml.p}: ${r.p}g | ${ml.f}: ${r.f}g | ${ml.c}: ${r.c}g`);
    (pData.workouts_fitness || []).forEach((w, idx) => {
      let pW = Number(w.p);
      let fW = Number(w.f);
      let cW = Number(w.c);
      if (isNaN(pW) || isNaN(cW) || isNaN(fW) || (!w.p && !w.c)) {
        const deltaKcal = Number(w.delta_kcal) || 350;
        pW = Number(r.p || 0) + Math.round((deltaKcal * 0.20) / 4);
        fW = Number(r.f || 0) + Math.round((deltaKcal * 0.20) / 9);
        cW = Number(r.c || 0) + Math.round((deltaKcal * 0.60) / 4);
      }
      const totKcal = (pW * 4) + (fW * 9) + (cW * 4);
      const diffKcal = totKcal - kcalRiposo;
      lines.push(`• ${trDayLabel(w.nome || `${isDe ? 'Training' : isFr ? 'Entraînement' : isEn ? 'Workout' : 'Allenamento'} ${idx + 1}`, lang)}: ~${totKcal} kcal (${diffKcal >= 0 ? `+${diffKcal}` : diffKcal} kcal vs ${isDe ? 'Ruhe' : isFr ? 'repos' : isEn ? 'rest' : 'riposo'})`);
      lines.push(`  ${ml.p}: ${pW}g | ${ml.f}: ${fW}g | ${ml.c}: ${cW}g`);
    });
    lines.push(`• ${isDe ? 'Flüssigkeit' : isFr ? 'Hydratation' : isEn ? 'Hydration' : 'Idratazione'}: ${(peso * 33 / 1000).toFixed(1)} L (${isDe ? 'Ruhe' : isFr ? 'repos' : isEn ? 'rest' : 'riposo'}) / ${((peso * 33 + 500) / 1000).toFixed(1)} L (${isDe ? 'Training' : isFr ? 'entraînement' : isEn ? 'training' : 'allenamento'})`);
  } else if (norm.metodo === 'ATLETA') {
    lines.push(isDe ? '--- ÜBERSICHT ATHLET / PERFORMANCE ---' : isFr ? '--- APERÇU ATHLÈTE / PERFORMANCE ---' : isEn ? '--- ATHLETE / PERFORMANCE OVERVIEW ---' : '--- PROSPETTO ATLETA / PERFORMANCE ---');
    lines.push(`• BMR: ${pData.bmr_base || 1500} kcal | LAF: ${pData.coeff_laf || 1.2}`);
    lines.push(`• ${isDe ? 'Mikrozyklus-Start' : isFr ? 'Début microcycle' : isEn ? 'Microcycle start' : 'Inizio Microciclo'}: ${pData.data_inizio || '-'}`);
    lines.push(isDe ? 'MIKROZYKLUS-KALENDER:' : isFr ? 'CALENDRIER MICROCYCLE :' : isEn ? 'MICROCYCLE CALENDAR:' : 'CALENDARIO MICROCICLO:');
    (pData.giorni_atleta || []).forEach((g) => {
      const gKcal = Math.round((Number(pData.bmr_base || 1500) * Number(pData.coeff_laf || 1.2)) + (Number(g.kj) || 0));
      lines.push(`- ${g.data} (${trDayLabel(g.nome, lang)}): ${g.kj || 0} kJ (~${gKcal} kcal)`);
      if (g.target_macro) {
        lines.push(`  ${ml.p} ${g.target_macro.p}g | ${ml.c} ${g.target_macro.c}g | ${ml.f} ${g.target_macro.f}g`);
      }
      if (Number(g.kj) > 0) {
        lines.push(`  Intra: ${g.intra?.ore || 0}h @ ${g.intra?.gh_carbo || 0}g/h (${g.intra?.nome || 'Maltodestrine/gel'})`);
        lines.push(`  ${isDe ? 'Regeneration' : isFr ? 'Récupération' : isEn ? 'Recovery' : 'Recupero'}: ${g.recovery?.nome || 'Recovery Shake'}`);
      }
      if (g.nota_giorno && g.mostra_nota_giorno !== false) {
        lines.push(`  ${isDe ? 'Tageshinweis' : isFr ? 'Note spécifique' : isEn ? 'Specific note' : 'Nota specifica'}: ${g.nota_giorno}`);
      }
    });
  }

  lines.push('');
  lines.push(isDe ? '--- SUPPLEMENT-PROTOKOLL ---' : isFr ? '--- PROTOCOLE DE COMPLÉMENTS ---' : isEn ? '--- SUPPLEMENT PROTOCOL ---' : '--- PROTOCOLLO INTEGRATORI ---');
  if (norm.integratori && norm.integratori.length > 0) {
    norm.integratori.forEach((it) => {
      const mLabel = M.trMomentoIntegratore ? M.trMomentoIntegratore(it.momento, lang) : it.momento;
      lines.push(`• [${mLabel}] ${it.nome} - ${it.dosaggio || it.dose || ''}${it.note ? ` (${it.note})` : ''}`);
    });
  } else {
    lines.push(isDe ? 'Keine Supplemente empfohlen.' : isFr ? 'Aucun complément conseillé.' : isEn ? 'No supplements suggested.' : 'Nessun integratore consigliato.');
  }

  if (norm.note_dottore) {
    lines.push('');
    lines.push(isDe ? '--- HINWEISE VON FEDERICO BALDASSARRE ---' : isFr ? '--- INDICATIONS DE FEDERICO BALDASSARRE ---' : isEn ? '--- NOTES FROM FEDERICO BALDASSARRE ---' : '--- INDICAZIONI DI FEDERICO BALDASSARRE ---');
    lines.push(norm.note_dottore);
  }

  lines.push('');
  lines.push('B-sportlab • Federico Baldassarre');
  return lines.join('\n');
};

// Tabella di lookup Base64 a 64 caratteri (indipendente dall'ambiente: Web, iOS, Android, JSC)
const B64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64_LOOKUP = new Uint8Array(256);
for (let i = 0; i < 64; i++) B64_LOOKUP[B64_CHARS.charCodeAt(i)] = i;

function decodeBase64ToBytes(b64) {
  if (!b64 || typeof b64 !== "string") return new Uint8Array(0);
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, "");
  const len = clean.length;
  if (len === 0) return new Uint8Array(0);
  const bytesLen = Math.floor((len * 3) / 4);
  const bytes = new Uint8Array(bytesLen);

  let p = 0;
  for (let i = 0; i < len; i += 4) {
    const enc1 = B64_LOOKUP[clean.charCodeAt(i)] || 0;
    const enc2 = B64_LOOKUP[clean.charCodeAt(i + 1)] || 0;
    const enc3 = B64_LOOKUP[clean.charCodeAt(i + 2)] || 0;
    const enc4 = B64_LOOKUP[clean.charCodeAt(i + 3)] || 0;

    const chr1 = (enc1 << 2) | (enc2 >> 4);
    const chr2 = ((enc2 & 15) << 4) | (enc3 >> 2);
    const chr3 = ((enc3 & 3) << 6) | enc4;

    if (p < bytesLen) bytes[p++] = chr1;
    if (i + 2 < len && p < bytesLen) bytes[p++] = chr2;
    if (i + 3 < len && p < bytesLen) bytes[p++] = chr3;
  }
  return bytes.subarray(0, p);
}

export function bytesToBase64(bytes) {
  if (!bytes || bytes.length === 0) return "";
  let b64 = "";
  const len = bytes.length;
  const remainder = len % 3;
  const mainLen = len - remainder;

  for (let i = 0; i < mainLen; i += 3) {
    const chunk = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    b64 += B64_CHARS[(chunk >> 18) & 63] +
           B64_CHARS[(chunk >> 12) & 63] +
           B64_CHARS[(chunk >> 6) & 63] +
           B64_CHARS[chunk & 63];
  }

  if (remainder === 1) {
    const chunk = bytes[mainLen];
    b64 += B64_CHARS[(chunk >> 2) & 63] +
           B64_CHARS[(chunk << 4) & 63] +
           "==";
  } else if (remainder === 2) {
    const chunk = (bytes[mainLen] << 8) | bytes[mainLen + 1];
    b64 += B64_CHARS[(chunk >> 10) & 63] +
           B64_CHARS[(chunk >> 4) & 63] +
           B64_CHARS[(chunk << 2) & 63] +
           "=";
  }
  return b64;
}

// ─── TESTO COMPLETO DEL MENU (PER CONDIVISIONE DA APP NATIVA) ────────────────
export const buildFullMenuText = ({ norm, allTargetDays, pdfDay, weekPlan, results, shopDay, daily, flt, lang = 'it' }) => {
  const t = UI[lang] || UI.it;
  const ml = macroLetters(lang);
  const hidePdfMacros = norm?.piano_dati?.mostra_macro === false;
  const isEn = lang === 'en';
  const isFr = lang === 'fr';
  const isDe = lang === 'de';
  const rawWord = isDe ? 'roh' : isFr ? 'cru' : isEn ? 'raw' : 'a crudo';
  const lines = [buildProspectusText(norm, daily, lang), ''];
  lines.push('========================================');
  lines.push(isDe ? 'MAHLZEITENPLAN:' : isFr ? 'MENU DES REPAS :' : isEn ? 'MEAL MENU:' : 'MENÙ DEI PASTI:');
  lines.push('========================================');

  let daysToRender = allTargetDays;
  if (pdfDay !== 'ALL') {
    const found = allTargetDays.find((d) => d.id === pdfDay || d.dayKey === pdfDay);
    daysToRender = found ? [found] : allTargetDays;
  }

  daysToRender.forEach((target) => {
    lines.push(`\n📅 ${trDayLabel(target.label, lang).toUpperCase()}`);
const targetDaily = (target.isAthlete && target.athleteDay)
  ? (M.calcAthleteDay ? M.calcAthleteDay(norm, target.dayKey, target.athleteDay.tipo_wo || 'REST', target.athleteDay) : daily)
  : daily;
const plateMeals = M.buildComponiPiattoMeals(targetDaily || daily, flt, []);

const mealsList = M.getComponiMealsOrder ? M.getComponiMealsOrder(targetDaily || daily) : M.MEALS;

mealsList.forEach((m) => {
  const mData = plateMeals[m];
  if (!mData) return;
  const mealTitle = (t.meals?.[m] || m).toUpperCase();

  if (m === 'Pre-nanna') {
    lines.push(`\n🍽️ ${mealTitle} [${isDe ? 'Antioxidativer Abendsnack' : isFr ? 'Collation du soir antioxydante' : isEn ? 'Antioxidant Evening Snack' : 'Spuntino Serale Antiossidante'}]:`);
    lines.push(isDe
      ? `  • Antioxidative Früchte: 60g ${trFood('Mirtilli freschi o surgelati', lang)}`
      : isFr
      ? `  • Fruit antioxydant : 60g de ${trFood('Mirtilli freschi o surgelati', lang)}`
      : isEn
      ? `  • Antioxidant fruit: 60g ${trFood('Mirtilli freschi o surgelati', lang)}`
      : `  • Frutta antiossidante precompilata: 60g di Mirtilli freschi o surgelati`);
    lines.push(isDe
      ? `    Alternativen (60g): Frische Himbeeren, Beerenmix, Kiwi, Granatapfel.`
      : isFr
      ? `    Alternatives (60g) : Framboises fraîches, Fruits rouges, Kiwi, Grenade.`
      : isEn
      ? `    Alternatives (60g): Fresh raspberries, Mixed berries, Kiwi, Pomegranate.`
      : `    Alternative a scelta (porzione 60g): Lamponi freschi, Altri frutti di bosco, Kiwi a fette, Melograno in chicchi.`);
    return;
  }

  const periTagTxt = mData.isPeriWorkout
    ? (isDe ? '  [Pre/Post-Kohlenhydratziel ~2.0 g/kg]' : isFr ? '  [Objectif Glucides Pré/Post ~2.0 g/kg]' : isEn ? '  [Pre/Post Carb Target ~2.0 g/kg]' : '  [Target Carboidrati Pre/Post ~2.0 g/kg]')
    : '';
  lines.push(`\n🍽️ ${mealTitle}${periTagTxt}:`);

  if (mData.carbo?.primary?.length > 0) {
    lines.push(`  • ${isDe ? 'Kohlenhydrate (1 Option wählen)' : isFr ? 'Glucides (1 choix parmi)' : isEn ? 'Carbs (pick 1)' : 'Carboidrati (1 scelta tra)'}:`);
    mData.carbo.primary.forEach((it) => {
      const cottoTxt = it.cookedRatio && it.cookedRatio !== 1.0 ? ` (~${it.gCotto}g ${trCookedShort(it.cookedLabel, lang)})` : '';
      lines.push(`    - ${trFood(it.nome, lang)}: ${it.gCrudo}g ${rawWord}${cottoTxt} (${it.c}${ml.c} • ${it.p}${ml.p} • ${it.f}${ml.f})`);
    });
  }
  if (mData.protein?.primary?.length > 0) {
    lines.push(`  • ${isDe ? 'Eiweiß (1 Option wählen)' : isFr ? 'Protéines (1 choix parmi)' : isEn ? 'Protein (pick 1)' : 'Proteine (1 scelta tra)'}:`);
    mData.protein.primary.forEach((it) => {
      const cottoTxt = it.cookedRatio && it.cookedRatio !== 1.0 ? ` (~${it.gCotto}g ${trCookedShort(it.cookedLabel, lang)})` : '';
      lines.push(`    - ${trFood(it.nome, lang)}: ${it.gCrudo}g ${rawWord}${cottoTxt} (${it.c}${ml.c} • ${it.p}${ml.p} • ${it.f}${ml.f})`);
    });
  }
  if (mData.fat?.primary?.length > 0) {
    const fats = mData.fat.primary.map((it) => `${trFood(it.nome, lang)} ${it.gCrudo}g (${it.c}${ml.c} • ${it.p}${ml.p} • ${it.f}${ml.f})`).join(' / ');
    lines.push(`  • ${isDe ? 'Gesunde Fette / Dressing' : isFr ? 'Lipides / Assaisonnement' : isEn ? 'Fats / Dressing' : 'Grassi / Condimento'}: ${fats}`);
  }
  if (M.solveComponiPiattoMeal && mData.carbo?.primary?.[0] && mData.protein?.primary?.[0]) {
    const sampleIds = [mData.carbo.primary[0].id, mData.protein.primary[0].id, mData.fat?.primary?.[0]?.id].filter(Boolean);
    const ex = M.solveComponiPiattoMeal(mData, sampleIds);
    const parts = sampleIds
      .map((sid) => {
        const found = [mData.carbo.primary[0], mData.protein.primary[0], mData.fat?.primary?.[0]].find((x) => x && x.id === sid);
        const g = ex.gramsById[sid] || 0;
        return g > 0 && found ? `${trFood(found.nome, lang)} ${g}g` : null;
      })
      .filter(Boolean);
    if (parts.length > 0) {
      lines.push(`  => ${isDe ? 'Beispiel-Teller (Gesamt-Makros)' : isFr ? 'Exemple d’assiette équilibrée (totaux)' : isEn ? 'Balanced plate example (totals)' : 'Esempio piatto bilanciato (macro totali)'}: ${parts.join(' + ')} [= ${ex.mealTotals.c}${ml.c} • ${ex.mealTotals.p}${ml.p} • ${ex.mealTotals.f}${ml.f}]`);
    }
  }
  if (mData.veggies?.primary?.length > 0) {
    lines.push(isDe
      ? `  • Gemüse: ~200g nach Belieben roh oder gedämpft (Zucchini, Salat, Fenchel...)`
      : isFr
      ? `  • Légumes : ~200g à volonté crus ou cuits (courgettes, salade, fenouil...)`
      : isEn
      ? `  • Vegetables: ~200g as desired raw or cooked (zucchini, salad, fennel...)`
      : `  • Verdure: ~200g a piacere crude o cotte (zucchine, insalata, finocchi...)`);
  }
  if (mData.fruits?.primary?.length > 0) {
    lines.push(isDe
      ? `  • Frisches Saisonobst: ~150g (1 mittelgroßer Apfel, Banane oder Orange)`
      : isFr
      ? `  • Fruit frais de saison : ~150g (1 pomme, banane ou orange moyenne)`
      : isEn
      ? `  • Fresh seasonal fruit: ~150g (1 medium apple, banana or orange)`
      : `  • Frutta fresca di stagione: ~150g (1 mela, banana o arancia media)`);
  }
});
  });

  return lines.join('\n');
};

// ─── GENERATORE VETTORIALE PDF MENÙ (CON LOGO & INTESTAZIONE STUDIO) ──────────
export function buildMenuPdfData({ norm, allTargetDays, pdfDay, weekPlan, results, shopDay, daily, flt, lang }) {
  const pageW = 595.28;
  const pageH = 841.89;
  const marginX = 40.0;
  const marginY = 45.0;

  const logoBytes = decodeBase64ToBytes(BSPORTLAB_LOGO_JPG_B64);
  const hasLogo = logoBytes && logoBytes.length > 0;

  const lines = [];

  const addWrappedText = (text, size = 9, bold = false, color = [0.1, 0.1, 0.1], maxLen = 80) => {
    if (!text) return;
    const cleanStr = String(text).replace(/[\r\n\t]+/g, ' ').trim();
    if (cleanStr.length <= maxLen) {
      lines.push({ text: cleanStr, size, bold, color });
      return;
    }
    const words = cleanStr.split(' ');
    let cur = '';
    words.forEach((w) => {
      if ((cur + ' ' + w).trim().length > maxLen) {
        if (cur.trim()) lines.push({ text: cur.trim(), size, bold, color });
        cur = w;
      } else {
        cur += (cur ? ' ' : '') + w;
      }
    });
    if (cur.trim()) {
      lines.push({ text: cur.trim(), size, bold, color });
    }
  };

  const t = UI[lang] || UI.it;
  const ml = macroLetters(lang);
  const hidePdfMacros = norm?.piano_dati?.mostra_macro === false;
  const isEn = lang === 'en';
  const isFr = lang === 'fr';
  const isDe = lang === 'de';
  const metodoLabel = norm.metodo === 'BENESSERE'
    ? (isDe ? 'Wohlbefinden' : isFr ? 'Bien-être' : isEn ? 'Wellness' : 'Benessere')
    : norm.metodo === 'FITNESS'
    ? 'Fitness'
    : (isDe ? 'Athlet' : isFr ? 'Athlète' : isEn ? 'Athlete' : 'Atleta');
  addWrappedText(
    `${isDe ? 'Nutzer' : isFr ? 'Utilisateur' : isEn ? 'User' : 'Utente'}: ${norm.codice}  |  ${isDe ? 'Gewicht' : isFr ? 'Poids' : isEn ? 'Weight' : 'Peso'}: ${norm.peso_visita || 70} kg  |  ${isDe ? 'Profil' : isFr ? 'Profil' : isEn ? 'Profile' : 'Profilo'}: ${metodoLabel}  |  ${isDe ? 'Datum' : isFr ? 'Date' : isEn ? 'Date' : 'Data'}: ${M.formatDateDMY(new Date())}`,
    10,
    true,
    [0.1, 0.1, 0.1],
    85
  );

  const waterStr = `${isDe ? 'Empfohlene Flüssigkeit' : isFr ? 'Hydratation conseillée' : isEn ? 'Recommended hydration' : 'Idratazione consigliata'}: ${daily?.waterLiters || '2.2'} ${isDe ? 'L/Tag' : isFr ? 'L/jour' : isEn ? 'L/day' : 'Litri al giorno'}${norm.metodo === 'BENESSERE' ? `  |  ${isDe ? 'Schrittziel (NEAT)' : isFr ? 'Objectif pas (NEAT)' : isEn ? 'Step goal (NEAT)' : 'Passi target (NEAT)'}: ${norm.passi_target || 8000}/${isDe ? 'Tag' : isFr ? 'jour' : isEn ? 'day' : 'die'}` : ''}`;
  addWrappedText(waterStr, 9, false, [0.1, 0.3, 0.6], 85);
  lines.push({ text: '--------------------------------------------------------------------------------', size: 8, color: [0.7, 0.7, 0.7] });

  // Giorni da includere nel PDF
  let daysToRender = allTargetDays;
  if (pdfDay !== 'ALL') {
    const found = allTargetDays.find((d) => d.id === pdfDay || d.dayKey === pdfDay);
    daysToRender = found ? [found] : allTargetDays;
  }

  daysToRender.forEach((target) => {
    lines.push({ text: `${isDe ? 'TAG' : isFr ? 'JOUR' : isEn ? 'DAY' : 'GIORNO'}: ${trDayLabel(target.label, lang).toUpperCase()}`, size: 12, bold: true, color: [0.1, 0.25, 0.45] });

    // Peri-workout se applicabile
    if (target.isAthlete && target.athleteDay && Number(target.athleteDay.kj) > 0) {
      const intraC = Math.round((Number(target.athleteDay.intra?.ore) || 0) * (Number(target.athleteDay.intra?.gh_carbo) || 0));
      addWrappedText(
        `* ${isDe ? 'Peri-Workout: Trinkflasche' : isFr ? 'Péri-Workout : Gourde' : isEn ? 'Peri-Workout: Bottle' : 'Peri-Workout: Borraccia'} ${intraC}g ${isDe ? 'Kohlenhydrate' : isFr ? 'glucides' : isEn ? 'carbs' : 'carbo'} (${target.athleteDay.intra?.nome || 'Maltodestrine/gel'}) | ${target.athleteDay.recovery?.nome || 'Recovery Shake post-workout'}`,
        9,
        true,
        [0.8, 0.4, 0.0],
        80
      );
    } else if (daily?.hasWorkout && (daily.intraC > 0 || daily.postNome)) {
      addWrappedText(
        `* ${isDe ? 'Peri-Workout' : isFr ? 'Péri-Workout' : isEn ? 'Peri-Workout' : 'Peri-Workout'}: ${daily.intraC > 0 ? `${isDe ? 'Trinkflasche' : isFr ? 'Gourde' : isEn ? 'Bottle' : 'Borraccia'} ${daily.intraC}g ${isDe ? 'Kohlenhydrate' : isFr ? 'glucides' : isEn ? 'carbs' : 'carbo'} | ` : ''}${daily.postNome ? `${daily.postNome} post-workout` : ''}`,
        9,
        true,
        [0.8, 0.4, 0.0],
        80
      );
    }

// Pasti Componi Piatto Semplice
const targetDaily = (target.isAthlete && target.athleteDay)
  ? (M.calcAthleteDay ? M.calcAthleteDay(norm, target.dayKey, target.athleteDay.tipo_wo || 'REST', target.athleteDay) : daily)
  : daily;
const plateMeals = M.buildComponiPiattoMeals(targetDaily || daily, flt, []);

const mealsListPdf = M.getComponiMealsOrder ? M.getComponiMealsOrder(targetDaily || daily) : M.MEALS;

mealsListPdf.forEach((m) => {
  const mData = plateMeals[m];
  if (!mData) return;
  const mealTitle = (t.meals?.[m] || m).toUpperCase();

  if (m === 'Pre-nanna') {
    lines.push({ text: `${mealTitle} (${isDe ? 'Abendsnack' : isFr ? 'Collation du soir' : isEn ? 'Evening Snack' : 'Spuntino Serale'})`, size: 10, bold: true, color: [0.1, 0.25, 0.45] });
    addWrappedText(
      isDe
        ? `* Antioxidative Früchte: 60g ${trFood('Mirtilli freschi o surgelati', lang)} (Alternativen: Himbeeren 60g, Beerenmix 60g, Kiwi 60g, Granatapfel 60g)`
        : isFr
        ? `* Fruit antioxydant : 60g ${trFood('Mirtilli freschi o surgelati', lang)} (Alternatives : Framboises 60g, Fruits rouges 60g, Kiwi 60g, Grenade 60g)`
        : isEn
        ? `* Antioxidant fruit: 60g ${trFood('Mirtilli freschi o surgelati', lang)} (Alternatives: Raspberries 60g, Mixed berries 60g, Kiwi 60g, Pomegranate 60g)`
        : '* Frutta antiossidante precompilata: 60g di Mirtilli freschi (Alternative a scelta: Lamponi 60g, Frutti di bosco misti 60g, Kiwi 60g, Melograno 60g)',
      8.5,
      false,
      [0.15, 0.15, 0.15],
      84
    );
    return;
  }

  const periTag = mData.isPeriWorkout
    ? (isDe ? ' [Pre/Post KH-Ziel ~2.0 g/kg]' : isFr ? ' [Objectif Glucides Pré/Post ~2.0 g/kg]' : isEn ? ' [Pre/Post Carb Target ~2.0 g/kg]' : ' [Target Carbo Pre/Post ~2.0 g/kg]')
    : '';
  lines.push({ text: `${mealTitle}${periTag}`, size: 10, bold: true, color: [0.1, 0.25, 0.45] });

  if (mData.carbo?.primary?.length > 0) {
    const cStr = mData.carbo.primary
      .map((it) => {
        const cotto = it.cookedRatio && it.cookedRatio !== 1.0 ? ` (~${it.gCotto}g ${trCookedShort(it.cookedLabel, lang)})` : '';
        return `${trFood(it.nome, lang)}: ${it.gCrudo}g${cotto}${hidePdfMacros ? '' : ` [${it.c}${ml.c}/${it.p}${ml.p}/${it.f}${ml.f}]`}`;
      })
      .join('  |  ');
    addWrappedText(`* ${isDe ? 'Kohlenhydrate (1 Wahl)' : isFr ? 'Glucides (1 au choix)' : isEn ? 'Carbs (pick 1)' : 'Carboidrati (1 a scelta)'}: ${cStr}`, 8.5, false, [0.15, 0.15, 0.15], 84);
  }

  if (mData.protein?.primary?.length > 0) {
    const pStr = mData.protein.primary
      .map((it) => {
        const cotto = it.cookedRatio && it.cookedRatio !== 1.0 ? ` (~${it.gCotto}g ${trCookedShort(it.cookedLabel, lang)})` : '';
        return `${trFood(it.nome, lang)}: ${it.gCrudo}g${cotto}${hidePdfMacros ? '' : ` [${it.c}${ml.c}/${it.p}${ml.p}/${it.f}${ml.f}]`}`;
      })
      .join('  |  ');
    addWrappedText(`* ${isDe ? 'Eiweiß (1 Wahl)' : isFr ? 'Protéines (1 au choix)' : isEn ? 'Protein (pick 1)' : 'Proteine (1 a scelta)'}: ${pStr}`, 8.5, false, [0.15, 0.15, 0.15], 84);
  }

  if (mData.fat?.primary?.length > 0) {
    const fStr = mData.fat.primary
      .map((it) => `${trFood(it.nome, lang)}: ${it.gCrudo}g${hidePdfMacros ? '' : ` [${it.c}${ml.c}/${it.p}${ml.p}/${it.f}${ml.f}]`}`)
      .join('  |  ');
    addWrappedText(`* ${isDe ? 'Fette / Dressing' : isFr ? 'Lipides / Assaisonnement' : isEn ? 'Fats / Dressing' : 'Grassi / Condimento'}: ${fStr}`, 8.5, false, [0.2, 0.2, 0.2], 84);
  }

  if (M.solveComponiPiattoMeal && mData.carbo?.primary?.[0] && mData.protein?.primary?.[0]) {
    const sampleIds = [mData.carbo.primary[0].id, mData.protein.primary[0].id, mData.fat?.primary?.[0]?.id].filter(Boolean);
    const ex = M.solveComponiPiattoMeal(mData, sampleIds);
    const parts = sampleIds
      .map((sid) => {
        const found = [mData.carbo.primary[0], mData.protein.primary[0], mData.fat?.primary?.[0]].find((x) => x && x.id === sid);
        const g = ex.gramsById[sid] || 0;
        return g > 0 && found ? `${trFood(found.nome, lang)} ${g}g` : null;
      })
      .filter(Boolean);
    if (parts.length > 0) {
      addWrappedText(`  => ${isDe ? 'Ausgewogene Teller-Kombination' : isFr ? 'Assiette combinée équilibrée' : isEn ? 'Balanced combo plate' : 'Piatto combinato bilanciato'}: ${parts.join(' + ')}${hidePdfMacros ? '' : ` (Tot: ${ex.mealTotals.c}${ml.c}, ${ex.mealTotals.p}${ml.p}, ${ex.mealTotals.f}${ml.f})`}`, 7.5, true, [0.1, 0.45, 0.2], 84);
    }
  }

  if (mData.veggies?.primary?.length > 0) {
    addWrappedText(
      isDe
        ? '* Gemüse: ~200g nach Belieben roh oder gedämpft (Salat, Zucchini, Tomaten, Spinat)'
        : isFr
        ? '* Légumes : ~200g à volonté crus ou cuits (salade, courgettes, tomates, épinards)'
        : isEn
        ? '* Vegetables: ~200g as desired raw or cooked (salad, zucchini, tomatoes, spinach)'
        : '* Verdure: ~200g a piacere crude o cotte (insalata, zucchine, pomodori, spinaci)',
      8,
      false,
      [0.35, 0.35, 0.35],
      84
    );
  }
  if (mData.fruits?.primary?.length > 0) {
    addWrappedText(
      isDe
        ? '* Frisches Obst: ~150g (1 mittelgroßes Saisonobst)'
        : isFr
        ? '* Fruit frais : ~150g (1 fruit moyen de saison)'
        : isEn
        ? '* Fresh fruit: ~150g (1 medium seasonal fruit)'
        : '* Frutta fresca: ~150g (1 frutto medio di stagione)',
      8,
      false,
      [0.35, 0.35, 0.35],
      84
    );
  }
});
    lines.push({ text: '--------------------------------------------------------------------------------', size: 8, color: [0.8, 0.8, 0.8] });
  });

  // Integratori
  lines.push({ text: isDe ? 'SUPPLEMENT-PROTOKOLL:' : isFr ? 'PROTOCOLE DE COMPLÉMENTS :' : isEn ? 'SUPPLEMENT PROTOCOL:' : 'PROTOCOLLO INTEGRATORI:', size: 11, bold: true, color: [0.1, 0.4, 0.1] });
  if (norm.integratori && norm.integratori.length > 0) {
    norm.integratori.forEach((it) => {
      const mLabel = M.trMomentoIntegratore ? M.trMomentoIntegratore(it.momento, lang) : it.momento;
      addWrappedText(`* [${mLabel}] ${it.nome} (${it.dose || it.dosaggio || 'standard'})${it.note ? ` - ${it.note}` : ''}`, 9, false, [0.2, 0.2, 0.2], 82);
    });
  } else {
    lines.push({ text: isDe ? 'Keine Supplemente empfohlen.' : isFr ? 'Aucun complément conseillé.' : isEn ? 'No supplements suggested.' : 'Nessun integratore consigliato.', size: 9, color: [0.5, 0.5, 0.5] });
  }

  // Note Coach
  if (norm.note_dottore) {
    lines.push({ text: isDe ? 'HINWEISE VON FEDERICO BALDASSARRE:' : isFr ? 'INDICATIONS DE FEDERICO BALDASSARRE :' : isEn ? 'NOTES FROM FEDERICO BALDASSARRE:' : 'INDICAZIONI DI FEDERICO BALDASSARRE:', size: 11, bold: true, color: [0.1, 0.4, 0.1] });
    addWrappedText(norm.note_dottore, 9, false, [0.25, 0.25, 0.25], 82);
  }

  // Costruzione Pagine e Layout Vettoriale
  const pages = [];
  let curPage = [];
  let curY = pageH - 115;

  lines.forEach((item) => {
    const size = item.size || 10;
    const lineH = size * 1.35;
    if (curY - lineH < 56.0) {
      pages.push(curPage);
      curPage = [];
      curY = pageH - marginY - 30;
    }
    curPage.push({
      text: item.text,
      size,
      bold: item.bold || false,
      x: marginX,
      y: curY,
      color: item.color || [0, 0, 0],
    });
    curY -= lineH;
  });
  if (curPage.length > 0) pages.push(curPage);
  if (pages.length === 0) pages.push([]);

  const totPages = pages.length;
  const f1Id = 3 + totPages * 2;
  const f2Id = f1Id + 1;
  const imgId = hasLogo ? f2Id + 1 : null;
  const maxObjId = hasLogo ? imgId : f2Id;

  function sanitizePdfText(str) {
    if (!str) return '';
    let clean = '';
    const s = String(str).replace(/[\r\n\t]+/g, ' ');
    for (let i = 0; i < s.length; i++) {
      const code = s.charCodeAt(i);
      if (code === 8216 || code === 8217) clean += "'";
      else if (code === 8220 || code === 8221) clean += '"';
      else if (code === 8211 || code === 8212) clean += '-';
      else if (code === 8226) clean += '*';
      else if (code === 92) clean += '\\\\';
      else if (code === 40) clean += '\\(';
      else if (code === 41) clean += '\\)';
      else if (code === 223) clean += 'ss'; // ß
      else if (code === 224) clean += "a'"; // à
      else if (code === 226) clean += 'a';  // â
      else if (code === 228) clean += 'ae'; // ä
      else if (code === 231) clean += 'c';  // ç
      else if (code === 232 || code === 233) clean += "e'"; // è, é
      else if (code === 234 || code === 235) clean += 'e';  // ê, ë
      else if (code === 236) clean += "i'"; // ì
      else if (code === 238 || code === 239) clean += 'i';  // î, ï
      else if (code === 242) clean += "o'"; // ò
      else if (code === 244) clean += 'o';  // ô
      else if (code === 246) clean += 'oe'; // ö
      else if (code === 249) clean += "u'"; // ù
      else if (code === 251) clean += 'u';  // û
      else if (code === 252) clean += 'ue'; // ü
      else if (code === 339) clean += 'oe'; // œ
      else if (code === 338) clean += 'OE'; // Œ
      else if (code === 192) clean += "A'"; // À
      else if (code === 196) clean += 'Ae'; // Ä
      else if (code === 199) clean += 'C';  // Ç
      else if (code === 200 || code === 201) clean += "E'"; // È, É
      else if (code === 202 || code === 203) clean += 'E';  // Ê, Ë
      else if (code === 204) clean += "I'"; // Ì
      else if (code === 210) clean += "O'"; // Ò
      else if (code === 214) clean += 'Oe'; // Ö
      else if (code === 217) clean += "U'"; // Ù
      else if (code === 220) clean += 'Ue'; // Ü
      else if (code > 255) clean += ' ';
      else if (code < 32) clean += ' ';
      else clean += s[i];
    }
    return clean;
  }

  const contentStreams = [];
  pages.forEach((pg, idx) => {
    let s = '';
    if (idx === 0) {
      if (hasLogo) {
        // Logo vettoriale B-SportLab
        s += 'q\n48 0 0 48 40.00 746.00 cm\n/Im1 Do\nQ\n';
        s += 'BT\n';
        // Titolo Studio (Sinistra)
        s += '0.1 0.15 0.2 rg\n/F2 14 Tf\n1 0 0 1 98.00 778.00 Tm\n(Federico Baldassarre) Tj\n';
        s += '0.35 0.4 0.45 rg\n/F1 9 Tf\n1 0 0 1 98.00 762.00 Tm\n(' + sanitizePdfText('B-sportlab | Fitness & Performance') + ') Tj\n';
        // Contatti Testata (Destra)
        s += '0.32 0.65 0.05 rg\n/F2 8.5 Tf\n1 0 0 1 450.00 778.00 Tm\n(Website:) Tj\n';
        s += '0.15 0.2 0.25 rg\n/F1 8.5 Tf\n1 0 0 1 450.00 764.00 Tm\n(www.b-sportlab.com) Tj\n';
        s += 'ET\n';
      } else {
        s += 'BT\n';
        s += '0.1 0.15 0.2 rg\n/F2 14 Tf\n1 0 0 1 40.00 780.00 Tm\n(Federico Baldassarre) Tj\n';
        s += '0.35 0.4 0.45 rg\n/F1 9.5 Tf\n1 0 0 1 40.00 765.00 Tm\n(' + sanitizePdfText(isDe ? 'Fitness & Performance | Programm' : isFr ? 'Fitness & Performance | Programme' : isEn ? 'Fitness & Performance | Program' : 'Fitness & Performance | Programma') + ') Tj\n';
        s += '0.32 0.65 0.05 rg\n/F2 8.5 Tf\n1 0 0 1 450.00 780.00 Tm\n(Website:) Tj\n';
        s += '0.15 0.2 0.25 rg\n/F1 8.5 Tf\n1 0 0 1 450.00 766.00 Tm\n(www.b-sportlab.com) Tj\n';
        s += 'ET\n';
      }
    } else {
      s += 'BT\n';
      s += '0.25 0.55 0.05 rg\n/F2 9 Tf\n1 0 0 1 40.00 805.00 Tm\n(' + sanitizePdfText('B-SPORTLAB - Federico Baldassarre | Fitness & Performance') + ') Tj\n';
      s += '0.3 0.35 0.4 rg\n/F1 8 Tf\n1 0 0 1 465.00 805.00 Tm\n(www.b-sportlab.com) Tj\n';
      s += '0.75 0.75 0.75 rg\n/F1 8 Tf\n1 0 0 1 40.00 795.00 Tm\n(--------------------------------------------------------------------------------) Tj\n';
      s += 'ET\n';
    }

    s += 'BT\n';
    pg.forEach((l) => {
      const font = l.bold ? '/F2' : '/F1';
      const [r, g, b] = l.color;
      s += `${r} ${g} ${b} rg\n${font} ${l.size} Tf\n1 0 0 1 ${l.x.toFixed(2)} ${l.y.toFixed(2)} Tm\n`;
      const clean = sanitizePdfText(l.text || '');
      s += `(${clean}) Tj\n`;
    });
    s += 'ET\n';

    // Piè di pagina (Footer) su TUTTE le pagine con i contatti ufficiali dello studio
    // Linea divisoria footer
    s += 'q\n0.82 0.85 0.82 RG\n0.5 w\n40.00 46.00 m\n555.00 46.00 l\nS\nQ\n';
    s += 'BT\n';
    // Colonna 1: Cellulare
    s += '0.32 0.65 0.05 rg\n/F2 7.5 Tf\n1 0 0 1 40.00 34.00 Tm\n(' + sanitizePdfText(isDe ? 'Telefon:' : isFr ? 'Telephone:' : isEn ? 'Phone:' : 'Cellulare:') + ') Tj\n';
    s += '0.2 0.25 0.3 rg\n/F1 7.5 Tf\n1 0 0 1 40.00 23.00 Tm\n(+39 3519246513) Tj\n';
    // Colonna 2: P. IVA & Pagina
    s += '0.32 0.65 0.05 rg\n/F2 7.5 Tf\n1 0 0 1 220.00 34.00 Tm\n(' + sanitizePdfText(isDe ? 'USt-IdNr.: 13364110018' : isFr ? 'TVA : 13364110018' : isEn ? 'VAT: 13364110018' : 'P. IVA: 13364110018') + ') Tj\n';
    s += '0.45 0.5 0.55 rg\n/F1 7.5 Tf\n1 0 0 1 220.00 23.00 Tm\n(' + sanitizePdfText(isDe ? `B-sportlab  |  Seite ${idx + 1} von ${totPages}` : isFr ? `B-sportlab  |  Page ${idx + 1} sur ${totPages}` : isEn ? `B-sportlab  |  Page ${idx + 1} of ${totPages}` : `B-sportlab  |  Pagina ${idx + 1} di ${totPages}`) + ') Tj\n';
    // Colonna 3: Indirizzi sedi
    s += '0.32 0.65 0.05 rg\n/F2 7.5 Tf\n1 0 0 1 410.00 34.00 Tm\n(' + sanitizePdfText(isDe ? 'Praxen:' : isFr ? 'Adresses:' : isEn ? 'Locations:' : 'Indirizzo:') + ') Tj\n';
    s += '0.2 0.25 0.3 rg\n/F1 7 Tf\n1 0 0 1 410.00 24.00 Tm\n(Torino - Corso Moncalieri 47) Tj\n';
    s += '0.2 0.25 0.3 rg\n/F1 7 Tf\n1 0 0 1 410.00 15.00 Tm\n(Sanremo - Piazza C. Colombo 4) Tj\n';
    // Copyright B-sportlab
    s += '0.45 0.5 0.55 rg\n/F1 6.5 Tf\n1 0 0 1 40.00 8.00 Tm\n(' + sanitizePdfText(isDe ? 'Copyright (c) 2026 B-sportlab - Federico Baldassarre. Alle Rechte vorbehalten.' : isFr ? 'Copyright (c) 2026 B-sportlab - Federico Baldassarre. Tous droits reserves.' : isEn ? 'Copyright (c) 2026 B-sportlab - Federico Baldassarre. All rights reserved.' : 'Copyright (c) 2026 B-sportlab di Federico Baldassarre. Tutti i diritti riservati - Fitness & Performance') + ') Tj\n';
    s += 'ET\n';

    contentStreams.push(s);
  });

  let pdf = '%PDF-1.4\n';
  const offsets = [];

  offsets.push(pdf.length);
  pdf += '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';

  offsets.push(pdf.length);
  const kids = Array.from({ length: totPages }, (_, i) => `${3 + i} 0 R`).join(' ');
  pdf += `2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${totPages} >>\nendobj\n`;

  const resXObject = hasLogo ? ` /XObject << /Im1 ${imgId} 0 R >>` : '';
  for (let i = 0; i < totPages; i++) {
    const cid = 3 + totPages + i;
    offsets.push(pdf.length);
    pdf += `${3 + i} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Contents ${cid} 0 R /Resources << /Font << /F1 ${f1Id} 0 R /F2 ${f2Id} 0 R >>${resXObject} >> >>\nendobj\n`;
  }

  for (let i = 0; i < totPages; i++) {
    const st = contentStreams[i];
    offsets.push(pdf.length);
    pdf += `${3 + totPages + i} 0 obj\n<< /Length ${st.length} >>\nstream\n${st}endstream\nendobj\n`;
  }

  offsets.push(pdf.length);
  pdf += `${f1Id} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`;

  offsets.push(pdf.length);
  pdf += `${f2Id} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`;

  if (hasLogo) {
    let imgBinaryStr = '';
    for (let i = 0; i < logoBytes.length; i++) {
      imgBinaryStr += String.fromCharCode(logoBytes[i]);
    }
    offsets.push(pdf.length);
    pdf += `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width 120 /Height 120 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logoBytes.length} >>\nstream\n${imgBinaryStr}\nendstream\nendobj\n`;
  }

  const xOff = pdf.length;
  pdf += `xref\n0 ${maxObjId + 1}\n0000000000 65535 f \r\n`;
  offsets.forEach((o) => {
    pdf += String(o).padStart(10, '0') + ' 00000 n \r\n';
  });
  pdf += `trailer\n<< /Size ${maxObjId + 1} /Root 1 0 R >>\nstartxref\n${xOff}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }

  return bytes;
}

export function buildMenuPdfBlob(params) {
  const bytes = buildMenuPdfData(params);
  return new Blob([bytes], { type: 'application/pdf' });
}

export function buildMenuPdfBase64(params) {
  const bytes = buildMenuPdfData(params);
  return bytesToBase64(bytes);
}

// ─── GENERATORE VETTORIALE PDF REFERTO ANTROPOMETRICO (4 COMPARTIMENTI) ────
export function buildAntropoPdfData({ norm, visit, lang = 'it' }) {
  const pageW = 595.28;
  const pageH = 841.89;
  const isEn = lang === 'en';
  const isFr = lang === 'fr';
  const isDe = lang === 'de';

  const logoBytes = decodeBase64ToBytes(BSPORTLAB_LOGO_JPG_B64);
  const hasLogo = logoBytes && logoBytes.length > 0;

  const res = visit?.risultati || {};
  const mis = visit?.misure || {};
  const inp = visit?.input || {};
  const pliche = {
    tricipite: mis.pliche?.tricipite ?? inp.tricipite ?? res.pliche?.tricipite,
    sottoscapola: mis.pliche?.sottoscapola ?? mis.pliche?.scapola ?? inp.scapola ?? inp.sottoscapola ?? res.pliche?.scapola,
    torace: mis.pliche?.torace ?? inp.torace ?? res.pliche?.torace,
    addominale: mis.pliche?.addominale ?? inp.addominale ?? res.pliche?.addominale,
    iliaca: mis.pliche?.iliaca ?? inp.iliaca ?? res.pliche?.iliaca,
    coscia: mis.pliche?.coscia ?? inp.coscia ?? res.pliche?.coscia,
  };
  const circSrc = res.circ || res.circonferenze || {};
  const circ = {
    braccio: mis.circonferenze?.braccio ?? inp.braccio ?? circSrc.braccio,
    vita: mis.circonferenze?.vita ?? inp.vita ?? circSrc.vita,
    fianchi: mis.circonferenze?.fianchi ?? inp.fianchi ?? circSrc.fianchi,
    coscia_radice: mis.circonferenze?.coscia_radice ?? mis.circonferenze?.cosciaRadice ?? inp.cosciaRadice ?? inp.coscia_radice ?? circSrc.cosciaRadice ?? circSrc.coscia_radice,
    coscia_mediana: mis.circonferenze?.coscia_mediana ?? mis.circonferenze?.cosciaMediana ?? inp.cosciaMediana ?? inp.coscia_mediana ?? circSrc.cosciaMediana ?? circSrc.coscia_mediana,
  };
  const diamSrc = res.diam || res.diametri || {};
  const diam = {
    polso: mis.diametri?.polso ?? inp.polso ?? diamSrc.polso,
    gomito: mis.diametri?.gomito ?? inp.gomito ?? diamSrc.gomito,
    ginocchio: mis.diametri?.ginocchio ?? inp.ginocchio ?? diamSrc.ginocchio,
    caviglia: mis.diametri?.caviglia ?? inp.caviglia ?? diamSrc.caviglia,
  };
  const meta = res.metabolismo || {};
  const fq = res.frequenze || {};
  const cc = res.cardiocircolatorio || {};
  const whrVal = typeof res.whr === 'object' && res.whr !== null ? res.whr.valore : res.whr;
  const whrNoteRaw = typeof res.whr === 'object' && res.whr !== null ? (res.whr.rischio || res.whr.biotipo) : res.whr_valutazione;
  const scoreSupVal = res.muscolo?.superioreScore ?? res.muscolo?.scoreSup;
  const scoreInfVal = res.muscolo?.inferioreScore ?? res.muscolo?.scoreInf;
  const anag = norm?.anagrafica || {};

  const nomeCompleto = [anag.nome, anag.cognome].filter(Boolean).join(' ') || norm.codice || (isDe ? 'Nutzer' : isFr ? 'Utilisateur' : isEn ? 'User' : 'Utente');

  function sanitize(str) {
    if (!str) return '';
    let clean = '';
    const s = String(str).replace(/[\r\n\t]+/g, ' ');
    for (let i = 0; i < s.length; i++) {
      const code = s.charCodeAt(i);
      if (code === 8216 || code === 8217) clean += "'";
      else if (code === 8220 || code === 8221) clean += '"';
      else if (code === 8211 || code === 8212) clean += '-';
      else if (code === 8226) clean += '*';
      else if (code === 92) clean += '\\\\';
      else if (code === 40) clean += '\\(';
      else if (code === 41) clean += '\\)';
      else if (code === 223) clean += 'ss';
      else if (code === 224) clean += "a'";
      else if (code === 226) clean += 'a';
      else if (code === 228) clean += 'ae';
      else if (code === 231) clean += 'c';
      else if (code === 232 || code === 233) clean += "e'";
      else if (code === 234 || code === 235) clean += 'e';
      else if (code === 236) clean += "i'";
      else if (code === 238 || code === 239) clean += 'i';
      else if (code === 242) clean += "o'";
      else if (code === 244) clean += 'o';
      else if (code === 246) clean += 'oe';
      else if (code === 249) clean += "u'";
      else if (code === 251) clean += 'u';
      else if (code === 252) clean += 'ue';
      else if (code === 339) clean += 'oe';
      else if (code === 338) clean += 'OE';
      else if (code === 192) clean += "A'";
      else if (code === 196) clean += 'Ae';
      else if (code === 199) clean += 'C';
      else if (code === 200 || code === 201) clean += "E'";
      else if (code === 202 || code === 203) clean += 'E';
      else if (code === 204) clean += "I'";
      else if (code === 210) clean += "O'";
      else if (code === 214) clean += 'Oe';
      else if (code === 217) clean += "U'";
      else if (code === 220) clean += 'Ue';
      else if (code > 255 || code < 32) clean += ' ';
      else clean += s[i];
    }
    return clean;
  }

  let s = '';

  // 1. Header con Logo e Dati Studio
  if (hasLogo) {
    s += 'q\n48 0 0 48 40.00 746.00 cm\n/Im1 Do\nQ\n';
    s += 'BT\n';
    s += '0.1 0.15 0.2 rg\n/F2 13 Tf\n1 0 0 1 98.00 778.00 Tm\n(Federico Baldassarre) Tj\n';
    s += '0.35 0.4 0.45 rg\n/F1 9 Tf\n1 0 0 1 98.00 764.00 Tm\n(' + sanitize('Fitness & Performance | B-sportlab') + ') Tj\n';
    s += '0.32 0.65 0.05 rg\n/F2 7.5 Tf\n1 0 0 1 360.00 780.00 Tm\n(' + sanitize(isDe ? 'Standorte: Turin - C.so Moncalieri 47' : isFr ? 'Lieux: Turin - C.so Moncalieri 47' : isEn ? 'Locations: Turin - C.so Moncalieri 47' : 'Sedi: Torino - C.so Moncalieri 47') + ') Tj\n';
    s += '0.32 0.65 0.05 rg\n/F2 7.5 Tf\n1 0 0 1 360.00 769.00 Tm\n(Sanremo - P.za Colombo 4) Tj\n';
    s += '0.2 0.25 0.3 rg\n/F1 7.5 Tf\n1 0 0 1 360.00 758.00 Tm\n(Tel: +39 3519246513 | www.b-sportlab.com) Tj\n';
    s += 'ET\n';
  } else {
    s += 'BT\n';
    s += '0.1 0.15 0.2 rg\n/F2 14 Tf\n1 0 0 1 40.00 780.00 Tm\n(Federico Baldassarre - B-sportlab) Tj\n';
    s += '0.35 0.4 0.45 rg\n/F1 9.5 Tf\n1 0 0 1 40.00 765.00 Tm\n(' + sanitize(isDe ? 'Fitness & Performance | Anthropometrie-Bericht' : isFr ? 'Fitness & Performance | Analyse Anthropometrique' : isEn ? 'Fitness & Performance | Anthropometric Report' : 'Fitness & Performance | Valutazione Antropometrica') + ') Tj\n';
    s += '0.2 0.25 0.3 rg\n/F1 8 Tf\n1 0 0 1 360.00 770.00 Tm\n(Tel: +39 3519246513 | www.b-sportlab.com) Tj\n';
    s += 'ET\n';
  }

  // Linea sotto header
  s += 'q\n0.82 0.85 0.82 RG\n0.8 w\n40.00 738.00 m\n555.00 738.00 l\nS\nQ\n';

  // Titolo Documento
  s += 'q\n0.94 0.98 0.90 rg\n40.00 710.00 515.00 22.00 re\nf\nQ\n';
  s += 'q\n0.40 0.70 0.10 RG\n1 w\n40.00 710.00 515.00 22.00 re\ns\nQ\n';
  s += 'BT\n';
  s += '0.15 0.35 0.05 rg\n/F2 10.5 Tf\n1 0 0 1 48.00 717.00 Tm\n(' + sanitize(isDe ? 'ANTHROPOMETRISCHE ANALYSE & KOERPERZUSAMMENSETZUNG (4 KOMPARTIMENTE)' : isFr ? 'ANALYSE ANTHROPOMETRIQUE ET COMPOSITION CORPORELLE (4 COMPARTIMENTS)' : isEn ? 'ANTHROPOMETRIC & BODY COMPOSITION ASSESSMENT (4 COMPARTMENTS)' : 'VALUTAZIONE ANTROPOMETRICA E COMPOSIZIONE CORPOREA (4 COMPARTIMENTI)') + ') Tj\n';
  s += 'ET\n';

  // Box Dati Paziente
  const ageUnit = isDe ? 'Jahre' : isFr ? 'ans' : isEn ? 'yrs' : 'anni';
  const rawActLvl = String(res.livelloAttivita || inp.livelloAttivita || '').toLowerCase();
  const actBadge = rawActLvl === 'atleta'
    ? (isDe ? 'Athlet' : isFr ? 'Athlete' : isEn ? 'Athlete' : 'Atleta')
    : rawActLvl === 'attivo_intenso'
    ? (isDe ? 'Intensiv Aktiv' : isFr ? 'Actif Intense' : isEn ? 'Active Intense' : 'Attivo Intenso')
    : (rawActLvl === 'attivo_moderato' || rawActLvl === 'attivo')
    ? (isDe ? 'Moderat Aktiv' : isFr ? 'Actif Modere' : isEn ? 'Moderately Active' : 'Attivo Moderato')
    : rawActLvl === 'sedentario'
    ? (isDe ? 'Sitzend' : isFr ? 'Sedentaire' : isEn ? 'Sedentary' : 'Sedentario')
    : '';
  s += 'BT\n';
  s += '0.1 0.15 0.2 rg\n/F2 9.5 Tf\n1 0 0 1 40.00 694.00 Tm\n(' + sanitize(`${isDe ? 'Nutzer' : isFr ? 'Utilisateur' : isEn ? 'User' : 'Utente'}: ${nomeCompleto}  (${isFr || isEn || isDe ? 'Code' : 'Codice'}: ${norm.codice}${actBadge ? `  |  ${isDe ? 'Profil' : isFr ? 'Profil' : isEn ? 'Profile' : 'Profilo'}: ${actBadge}` : ''})`) + ') Tj\n';
  s += '0.3 0.35 0.4 rg\n/F1 8 Tf\n1 0 0 1 40.00 680.00 Tm\n(' + sanitize(`${isDe ? 'Datum' : isFr ? 'Date' : isEn ? 'Visit Date' : 'Data Visita'}: ${visit?.data || '-'}  |  ${isDe ? 'Geschlecht' : isFr ? 'Sexe' : isEn ? 'Sex' : 'Sesso'}: ${res.sesso || inp.sesso || '-'}  |  ${isDe ? 'Alter' : isFr ? 'Age' : isEn ? 'Age' : 'Eta'}: ${res.eta ? res.eta + ' ' + ageUnit : '-'}  |  ${isDe ? 'Gewicht' : isFr ? 'Poids' : isEn ? 'Weight' : 'Peso'}: ${res.peso || inp.peso || '-'} kg  |  ${isDe ? 'Groesse' : isFr ? 'Taille' : isEn ? 'Height' : 'Altezza'}: ${res.altezza || inp.altezza || '-'} cm  |  ${isDe ? 'Ruhepuls' : isFr ? 'FCR' : isEn ? 'RHR' : 'FCR'}: ${res.fcr || inp.fcr ? (res.fcr || inp.fcr) + ' bpm' : '-'}`) + ') Tj\n';
  s += 'ET\n';
  s += 'q\n0.88 0.90 0.92 RG\n0.5 w\n40.00 671.00 m\n555.00 671.00 l\nS\nQ\n';

  // ─── RIGA 1: 4 COMPARTIMENTI (SINISTRA) + BARRA GRAFICA 0-100% (DESTRA) ─────
  const pesoNum = Number(res.peso || inp.peso) || 70;
  const etaNum = Number(res.eta || inp.eta) || 30;
  const isFem = String(res.sesso || inp.sesso || 'M').toUpperCase() === 'F';
  const fatPctVal = Number(res.grasso?.pct) || 0;
  const fatKgVal = Number(res.grasso?.kg) || Number(((pesoNum * fatPctVal) / 100).toFixed(2));
  const subFatRatioFb = Math.max(0.25, Math.min(0.60, 0.58 - (0.004 * etaNum)));
  const subPct = Number(res.grasso?.sottocutaneo) || Number((fatPctVal * subFatRatioFb).toFixed(2));
  const visPct = Number(res.grasso?.viscerale) || Number(Math.max(0, fatPctVal - subPct).toFixed(2));
  const essPct = Number(res.grasso?.essenziale) || (isFem ? 8.0 : 5.0);
  const subKg = Number(res.grasso?.sottocutaneoKg) || Number((fatKgVal * subFatRatioFb).toFixed(2));
  const visKg = Number(res.grasso?.visceraleKg) || Number(Math.max(0, fatKgVal - subKg).toFixed(2));
  const essKg = Number(res.grasso?.essenzialeKg) || Number(((pesoNum * essPct) / 100).toFixed(2));
  const muscKgVal = Number(res.muscolo?.kg) || 0;
  const supKgVal = res.muscolo?.superioreKg ?? res.distretti?.braccio?.muscolo_kg;
  const infKgVal = res.muscolo?.inferioreKg ?? res.distretti?.coscia?.muscolo_kg;
  const boneIdx = Number(res.ossa?.indice ?? 0);
  const boneBio = String(res.ossa?.biotipo || 'NORMOLINEA').toUpperCase();
  const boneBioLabel = isDe
    ? (boneBio === 'ROBUSTA' ? 'Kraeftig' : boneBio === 'LONGILINEA' ? 'Schlank' : 'Normolinear')
    : isFr
    ? (boneBio === 'ROBUSTA' ? 'Robuste' : boneBio === 'LONGILINEA' ? 'Longiligne' : 'Normoligne')
    : isEn
    ? (boneBio === 'ROBUSTA' ? 'Robust' : boneBio === 'LONGILINEA' ? 'Slender' : 'Balanced')
    : (boneBio === 'ROBUSTA' ? 'Robusta' : boneBio === 'LONGILINEA' ? 'Longilinea' : 'Normolinea');

  s += 'BT\n';
  s += '0.05 0.35 0.65 rg\n/F2 9 Tf\n1 0 0 1 40.00 655.00 Tm\n(' + sanitize(isDe ? '1. 4-KOMPARTIMENT-AUFTEILUNG & DISTRIKTE' : isFr ? '1. REPARTITION EN 4 COMPARTIMENTS & SECTEURS' : isEn ? '1. 4-COMPARTMENT & DISTRICT BREAKDOWN' : '1. RIPARTIZIONE A 4 COMPARTIMENTI & DISTRETTI') + ') Tj\n';
  s += 'ET\n';
  s += 'q\n0.96 0.98 1.00 rg\n40.00 546.00 265.00 102.00 re\nf\nQ\n';
  s += 'q\n0.75 0.85 0.95 RG\n0.8 w\n40.00 546.00 265.00 102.00 re\ns\nQ\n';

  const totLbl = isDe ? 'Ges.' : isFr ? 'tot.' : isEn ? 'tot.' : 'tot.';
  s += 'BT\n';
  s += '0.01 0.45 0.75 rg\n/F2 8.5 Tf\n1 0 0 1 48.00 634.00 Tm\n(' + sanitize(isDe ? 'Muskel (SMM):' : isFr ? 'Muscle (SMM):' : isEn ? 'Muscle (SMM):' : 'Muscolo (SMM):') + ') Tj\n';
  s += '0.1 0.15 0.2 rg\n/F2 8.5 Tf\n1 0 0 1 132.00 634.00 Tm\n(' + sanitize(`${res.muscolo?.kg || '-'} kg (${res.muscolo?.pct || '-'}% | ${res.muscolo?.pct_ffm || res.muscolo?.suMassaMagraPct || '-'}% FFM)`) + ') Tj\n';
  s += '0.05 0.35 0.60 rg\n/F1 7.2 Tf\n1 0 0 1 54.00 622.00 Tm\n(' + sanitize(
    `${isDe ? 'Oberkoerper' : isFr ? 'Haut' : isEn ? 'Upper' : 'Superiore'}: ${supKgVal ?? '-'} kg (${scoreSupVal ?? '-'}/10)  |  ${isDe ? 'Unterkoerper' : isFr ? 'Bas' : isEn ? 'Lower' : 'Inferiore'}: ${infKgVal ?? '-'} kg (${scoreInfVal ?? '-'}/10)`
  ) + ') Tj\n';

  s += '0.10 0.25 0.65 rg\n/F2 8.5 Tf\n1 0 0 1 48.00 604.00 Tm\n(' + sanitize(isDe ? 'Fettmasse (FM):' : isFr ? 'Masse Grasse:' : isEn ? 'Fat Mass (FM):' : 'Grasso (FM):') + ') Tj\n';
  s += '0.1 0.15 0.2 rg\n/F2 8.5 Tf\n1 0 0 1 132.00 604.00 Tm\n(' + sanitize(`${fatKgVal || '-'} kg (${fatPctVal || '-'}% ${totLbl})`) + ') Tj\n';
  s += '0.25 0.32 0.48 rg\n/F1 7.0 Tf\n1 0 0 1 54.00 592.00 Tm\n(' + sanitize(
    `${isDe ? 'Subk.' : isFr ? 'S-cut.' : isEn ? 'Subc.' : 'Sottoc.'}: ${subKg}kg | ${isDe ? 'Visz.' : isFr ? 'Visc.' : isEn ? 'Visc.' : 'Visc.'}: ${visKg}kg | ${isDe ? 'Ess.' : 'Ess.'}: ${essKg}kg`
  ) + ') Tj\n';

  s += '0.70 0.40 0.05 rg\n/F2 8.5 Tf\n1 0 0 1 48.00 573.00 Tm\n(' + sanitize(isDe ? 'Knochen (BM):' : isFr ? 'Masse Osseuse:' : isEn ? 'Bone Mass (BM):' : 'Ossa (BM):') + ') Tj\n';
  s += '0.1 0.15 0.2 rg\n/F1 8.5 Tf\n1 0 0 1 132.00 573.00 Tm\n(' + sanitize(`${res.ossa?.kg || '-'} kg (${res.ossa?.pct || '-'}% ${totLbl} • ${boneBioLabel})`) + ') Tj\n';

  s += '0.20 0.40 0.25 rg\n/F2 8.5 Tf\n1 0 0 1 48.00 556.00 Tm\n(' + sanitize(isDe ? 'Restmasse:' : isFr ? 'Residuelle:' : isEn ? 'Residual:' : 'Residua (Altro):') + ') Tj\n';
  s += '0.1 0.15 0.2 rg\n/F1 8.5 Tf\n1 0 0 1 132.00 556.00 Tm\n(' + sanitize(`${res.altro?.kg || '-'} kg (${res.altro?.pct || '-'}% ${totLbl})`) + ') Tj\n';
  s += 'ET\n';

  // Destra: Grafico Barra Impilata 0% -> 100% + KPI stile FITcompX (x=315..555, y=546..662)
  s += 'BT\n';
  s += '0.05 0.35 0.65 rg\n/F2 9 Tf\n1 0 0 1 315.00 655.00 Tm\n(' + sanitize(isDe ? 'KOERPERZUSAMMENSETZUNG 0% - 100%' : isFr ? 'COMPOSITION CORPORELLE 0% - 100%' : isEn ? 'BODY COMPOSITION 0% - 100%' : 'COMPOSIZIONE CORPOREA 0% - 100%') + ') Tj\n';
  s += 'ET\n';
  s += 'q\n0.98 0.99 1.00 rg\n315.00 546.00 240.00 102.00 re\nf\nQ\n';
  s += 'q\n0.75 0.85 0.95 RG\n0.8 w\n315.00 546.00 240.00 102.00 re\ns\nQ\n';

  const pctM = Math.max(0, Number(res.muscolo?.pct) || 0);
  const pctF = Math.max(0, Number(res.grasso?.pct) || 0);
  const pctO = Math.max(0, Number(res.ossa?.pct) || 0);
  const pctA = Math.max(0, Number(res.altro?.pct) || 0);
  const pctTot = (pctM + pctF + pctO + pctA) || 100;
  const barX0 = 325.0;
  const barW = 220.0;
  const wM = (pctM / pctTot) * barW;
  const wF = (pctF / pctTot) * barW;
  const wO = (pctO / pctTot) * barW;
  const wA = Math.max(0, barW - wM - wF - wO);

  if (wM > 0) s += `q\n0.01 0.52 0.78 rg\n${barX0.toFixed(2)} 614.00 ${wM.toFixed(2)} 20.00 re\nf\nQ\n`;
  if (wF > 0) s += `q\n0.12 0.25 0.69 rg\n${(barX0 + wM).toFixed(2)} 614.00 ${wF.toFixed(2)} 20.00 re\nf\nQ\n`;
  if (wO > 0) s += `q\n0.85 0.47 0.02 rg\n${(barX0 + wM + wF).toFixed(2)} 614.00 ${wO.toFixed(2)} 20.00 re\nf\nQ\n`;
  if (wA > 0) s += `q\n0.20 0.25 0.33 rg\n${(barX0 + wM + wF + wO).toFixed(2)} 614.00 ${wA.toFixed(2)} 20.00 re\nf\nQ\n`;
  s += `q\n0.3 0.35 0.4 RG\n0.6 w\n${barX0.toFixed(2)} 614.00 ${barW.toFixed(2)} 20.00 re\ns\nQ\n`;

  s += 'q\n0.01 0.52 0.78 rg\n325.00 598.00 7.00 7.00 re\nf\nQ\n';
  s += 'q\n0.12 0.25 0.69 rg\n435.00 598.00 7.00 7.00 re\nf\nQ\n';
  s += 'q\n0.85 0.47 0.02 rg\n325.00 584.00 7.00 7.00 re\nf\nQ\n';
  s += 'q\n0.20 0.25 0.33 rg\n435.00 584.00 7.00 7.00 re\nf\nQ\n';
  s += 'BT\n';
  s += '0.1 0.15 0.2 rg\n/F1 7.5 Tf\n1 0 0 1 335.00 598.50 Tm\n(' + sanitize(`${isDe ? 'Muskel' : isFr || isEn ? 'Muscle' : 'Muscolo'} ${pctM.toFixed(1)}%`) + ') Tj\n';
  s += '0.1 0.15 0.2 rg\n/F1 7.5 Tf\n1 0 0 1 445.00 598.50 Tm\n(' + sanitize(`${isDe ? 'Fett' : isFr ? 'Graisse' : isEn ? 'Fat' : 'Grasso'} ${pctF.toFixed(1)}%`) + ') Tj\n';
  s += '0.1 0.15 0.2 rg\n/F1 7.5 Tf\n1 0 0 1 335.00 584.50 Tm\n(' + sanitize(`${isDe ? 'Knochen' : isFr ? 'Os' : isEn ? 'Bone' : 'Ossa'} ${pctO.toFixed(1)}%`) + ') Tj\n';
  s += '0.1 0.15 0.2 rg\n/F1 7.5 Tf\n1 0 0 1 445.00 584.50 Tm\n(' + sanitize(`${isDe ? 'Rest' : isFr ? 'Autre' : isEn ? 'Other' : 'Altro'} ${pctA.toFixed(1)}%`) + ') Tj\n';
  s += '0.15 0.35 0.05 rg\n/F2 8 Tf\n1 0 0 1 325.00 560.00 Tm\n(' + sanitize(`BMI: ${res.bmi || '-'}   |   WHR: ${whrVal || '-'}${whrNoteRaw ? ` (${whrNoteRaw})` : ''}`) + ') Tj\n';
  s += 'ET\n';

  // ─── RIGA 2: TABELLA MISURE (SINISTRA) + GRAFICI PLICHE & SCALE OSSEO/BMI/GRASSO (DESTRA) ───
  s += 'BT\n';
  s += '0.25 0.50 0.10 rg\n/F2 9 Tf\n1 0 0 1 40.00 532.00 Tm\n(' + sanitize(isDe ? '2. ANTHROPOMETRISCHE MESSUNGEN' : isFr ? '2. MESURES ANTHROPOMETRIQUES' : isEn ? '2. ANTHROPOMETRIC MEASUREMENTS' : '2. MISURE ANTROPOMETRICHE') + ') Tj\n';
  s += 'ET\n';
  s += 'q\n0.98 0.99 0.98 rg\n40.00 352.00 195.00 174.00 re\nf\nQ\n';
  s += 'q\n0.82 0.88 0.82 RG\n0.8 w\n40.00 352.00 195.00 174.00 re\ns\nQ\n';

  const fmtVal = (v) => (v !== undefined && v !== null && v !== '' ? String(v) : '-');
  const sum6RawPdf = [pliche.tricipite, pliche.sottoscapola, pliche.torace, pliche.addominale, pliche.iliaca, pliche.coscia]
    .reduce((acc, x) => acc + (parseFloat(String(x ?? '').replace(',', '.')) || 0), 0);
  const sommaPlichePdf = sum6RawPdf > 0
    ? Number(sum6RawPdf.toFixed(1))
    : (res.sommaPliche ?? res.pliche?.sommaPliche);
  const measRows = [
    [isDe ? 'HAUTFALTEN (mm)' : isFr ? 'PLIS CUTANES (mm)' : isEn ? 'SKINFOLDS (mm)' : 'PLICHE (mm)', '', true],
    ['  ' + (isDe ? 'Trizeps' : isFr ? 'Triceps' : isEn ? 'Triceps' : 'Tricipite'), fmtVal(pliche.tricipite), false],
    ['  ' + (isDe ? 'Subskapular' : isFr ? 'Sous-scapulaire' : isEn ? 'Subscapular' : 'Scapola'), fmtVal(pliche.sottoscapola), false],
    ['  ' + (isDe ? 'Brust' : isFr ? 'Thorax' : isEn ? 'Chest' : 'Torace'), fmtVal(pliche.torace), false],
    ['  ' + (isDe ? 'Bauch' : isFr ? 'Abdominal' : isEn ? 'Abdominal' : 'Addominale'), fmtVal(pliche.addominale), false],
    ['  ' + (isDe ? 'Suprailiakal' : isFr ? 'Supra-iliaque' : isEn ? 'Suprailiac' : 'Iliaca'), fmtVal(pliche.iliaca), false],
    ['  ' + (isDe ? 'Oberschenkel' : isFr ? 'Cuisse' : isEn ? 'Thigh' : 'Coscia'), fmtVal(pliche.coscia), false],
    ['  ' + (isDe ? 'Summe 6 Falten' : isFr ? 'Somme Plis' : isEn ? 'Sum Skinfolds' : 'Somma Pliche'), `${fmtVal(sommaPlichePdf)} mm`, true],
    [isDe ? 'UMFAENGE (cm)' : isFr ? 'CIRCONFERENCES (cm)' : isEn ? 'CIRCUMFERENCES (cm)' : 'CIRCONFERENZE (cm)', '', true],
    ['  ' + (isDe ? 'Arm / Taille' : isFr ? 'Bras / Taille' : isEn ? 'Arm / Waist' : 'Braccio / Vita'), `${fmtVal(circ.braccio)} / ${fmtVal(circ.vita)}`, false],
    ['  ' + (isDe ? 'Huefte' : isFr ? 'Hanches' : isEn ? 'Hips' : 'Fianchi'), fmtVal(circ.fianchi), false],
    ['  ' + (isDe ? 'Obersch. Prox./Mid' : isFr ? 'Cuisse Rac. / Med.' : isEn ? 'Thigh Prox. / Mid' : 'Coscia Rad. / Med.'), `${fmtVal(circ.coscia_radice)} / ${fmtVal(circ.coscia_mediana)}`, false],
    [isDe ? 'KNOCHENBREITEN (cm)' : isFr ? 'DIAMETRES OSSEUX (cm)' : isEn ? 'BONE BREADTHS (cm)' : 'DIAMETRI OSSEI (cm)', '', true],
    ['  ' + (isDe ? 'Handgel. / Ellbogen' : isFr ? 'Poignet / Coude' : isEn ? 'Wrist / Elbow' : 'Polso / Gomito'), `${fmtVal(diam.polso)} / ${fmtVal(diam.gomito)}`, false],
    ['  ' + (isDe ? 'Knie / Knoechel' : isFr ? 'Genou / Cheville' : isEn ? 'Knee / Ankle' : 'Ginocchio / Caviglia'), `${fmtVal(diam.ginocchio)} / ${fmtVal(diam.caviglia)}`, false],
  ];
  s += 'BT\n';
  let measY = 514.0;
  measRows.forEach(([lbl, val, isHdr]) => {
    if (isHdr) {
      s += `0.15 0.35 0.05 rg\n/F2 7.5 Tf\n1 0 0 1 47.00 ${measY.toFixed(2)} Tm\n(${sanitize(lbl)}) Tj\n`;
      if (val) {
        s += `0.1 0.15 0.2 rg\n/F2 7.5 Tf\n1 0 0 1 165.00 ${measY.toFixed(2)} Tm\n(${sanitize(val)}) Tj\n`;
      }
    } else {
      s += `0.25 0.30 0.35 rg\n/F1 7.5 Tf\n1 0 0 1 47.00 ${measY.toFixed(2)} Tm\n(${sanitize(lbl)}) Tj\n`;
      s += `0.1 0.15 0.2 rg\n/F2 7.5 Tf\n1 0 0 1 165.00 ${measY.toFixed(2)} Tm\n(${sanitize(val)}) Tj\n`;
    }
    measY -= 10.8;
  });
  s += 'ET\n';

  // Destra Alto: Grafico Distribuzione Grasso Sottocutaneo (6 Pliche) (x=245..555, y=440..526)
  s += 'BT\n';
  s += '0.05 0.35 0.65 rg\n/F2 9 Tf\n1 0 0 1 245.00 532.00 Tm\n(' + sanitize(isDe ? 'UNTERHAUTFETTVERTEILUNG (HAUTFALTEN)' : isFr ? 'REPARTITION GRAISSE SOUS-CUTANEE (PLIS)' : isEn ? 'SUBCUTANEOUS FAT DISTRIBUTION (SKINFOLDS)' : 'DISTRIBUZIONE GRASSO SOTTOCUTANEO (PLICHE)') + ') Tj\n';
  s += 'ET\n';
  s += 'q\n0.98 0.99 1.00 rg\n245.00 440.00 310.00 86.00 re\nf\nQ\n';
  s += 'q\n0.75 0.85 0.95 RG\n0.8 w\n245.00 440.00 310.00 86.00 re\ns\nQ\n';

  const skinfoldBars = [
    [isDe ? 'TRIZEPS' : isFr ? 'TRICEPS' : isEn ? 'TRICEPS' : 'TRICIPITE', parseFloat(String(pliche.tricipite || 0).replace(',', '.')) || 0],
    [isDe ? 'SCHULTERBLATT' : isFr ? 'SCAPULA' : isEn ? 'SUBSCAPULAR' : 'SCAPOLA', parseFloat(String(pliche.sottoscapola || 0).replace(',', '.')) || 0],
    [isDe ? 'BRUST' : isFr ? 'THORAX' : isEn ? 'CHEST' : 'TORACE', parseFloat(String(pliche.torace || 0).replace(',', '.')) || 0],
    [isDe ? 'BAUCH' : isFr ? 'ABDOMINAL' : isEn ? 'ABDOMINAL' : 'ADDOMINALE', parseFloat(String(pliche.addominale || 0).replace(',', '.')) || 0],
    [isDe ? 'HUEFTE' : isFr ? 'ILIAQUE' : isEn ? 'SUPRAILIAC' : 'ILIACA', parseFloat(String(pliche.iliaca || 0).replace(',', '.')) || 0],
    [isDe ? 'OBERSCHENKEL' : isFr ? 'CUISSE' : isEn ? 'THIGH' : 'COSCIA', parseFloat(String(pliche.coscia || 0).replace(',', '.')) || 0],
  ];
  const sfRef = isFem ? 14 : 10;
  const sfChartX = 325.0;
  const sfChartW = 180.0;
  const sfMaxMm = Math.max(25, ...skinfoldBars.map((b) => Math.ceil(b[1] / 5) * 5));
  const sfRefX = sfChartX + (sfRef / sfMaxMm) * sfChartW;
  s += `q\n0.70 0.80 0.70 RG\n0.6 w\n${sfRefX.toFixed(2)} 444.00 m\n${sfRefX.toFixed(2)} 522.00 l\nS\nQ\n`;

  let sfY = 513.0;
  skinfoldBars.forEach(([lbl, mm]) => {
    const bw = Math.min(sfChartW, Math.max(2, (mm / sfMaxMm) * sfChartW));
    const isHigh = mm > sfRef * 1.4;
    const barRgb = isHigh ? '0.90 0.45 0.15' : '0.35 0.72 0.25';
    s += 'BT\n';
    s += `0.25 0.30 0.35 rg\n/F1 7 Tf\n1 0 0 1 253.00 ${sfY.toFixed(2)} Tm\n(${sanitize(lbl)}) Tj\n`;
    s += 'ET\n';
    s += `q\n0.92 0.94 0.96 rg\n${sfChartX.toFixed(2)} ${(sfY - 1.5).toFixed(2)} ${sfChartW.toFixed(2)} 7.50 re\nf\nQ\n`;
    if (mm > 0) {
      s += `q\n${barRgb} rg\n${sfChartX.toFixed(2)} ${(sfY - 1.5).toFixed(2)} ${bw.toFixed(2)} 7.50 re\nf\nQ\n`;
    }
    s += 'BT\n';
    s += `0.1 0.15 0.2 rg\n/F2 7 Tf\n1 0 0 1 512.00 ${sfY.toFixed(2)} Tm\n(${mm > 0 ? mm.toFixed(1) + ' mm' : '-'}) Tj\n`;
    s += 'ET\n';
    sfY -= 13.0;
  });

  // Destra Basso: Scale Graduate BMI, % Grasso e Grafico Struttura Ossea Robusto/Normo/Longilineo (x=245..555, y=352..434)
  s += 'q\n0.98 0.99 0.98 rg\n245.00 352.00 310.00 82.00 re\nf\nQ\n';
  s += 'q\n0.82 0.88 0.82 RG\n0.8 w\n245.00 352.00 310.00 82.00 re\ns\nQ\n';

  const drawScaleBar = (label, val, minV, maxV, okMin, okMax, yPos, unit, customRangeLabels = null) => {
    const sx = 325.0;
    const sw = 175.0;
    const okX = sx + ((Math.max(minV, okMin) - minV) / (maxV - minV)) * sw;
    const okW = ((Math.min(maxV, okMax) - Math.max(minV, okMin)) / (maxV - minV)) * sw;
    s += `q\n0.90 0.92 0.94 rg\n${sx.toFixed(2)} ${yPos.toFixed(2)} ${sw.toFixed(2)} 6.00 re\nf\nQ\n`;
    s += `q\n0.72 0.90 0.72 rg\n${okX.toFixed(2)} ${yPos.toFixed(2)} ${okW.toFixed(2)} 6.00 re\nf\nQ\n`;
    const clamped = Math.min(maxV, Math.max(minV, Number(val) ?? minV));
    const markerX = sx + ((clamped - minV) / (maxV - minV)) * sw;
    s += `q\n0.10 0.20 0.45 rg\n${(markerX - 1.8).toFixed(2)} ${(yPos - 2).toFixed(2)} 3.60 10.00 re\nf\nQ\n`;
    s += 'BT\n';
    s += `0.15 0.30 0.05 rg\n/F2 7.2 Tf\n1 0 0 1 253.00 ${(yPos + 0.5).toFixed(2)} Tm\n(${sanitize(label)}) Tj\n`;
    s += `0.1 0.15 0.2 rg\n/F2 7.0 Tf\n1 0 0 1 505.00 ${(yPos + 0.5).toFixed(2)} Tm\n(${sanitize(val !== undefined && val !== null && val !== '' ? String(val) + unit : '-')}) Tj\n`;
    if (customRangeLabels) {
      s += `0.45 0.50 0.55 rg\n/F1 6.2 Tf\n1 0 0 1 ${sx.toFixed(2)} ${(yPos - 7.5).toFixed(2)} Tm\n(${sanitize(customRangeLabels[0])}) Tj\n`;
      s += `0.25 0.50 0.25 rg\n/F2 6.2 Tf\n1 0 0 1 ${(sx + sw * 0.42).toFixed(2)} ${(yPos - 7.5).toFixed(2)} Tm\n(${sanitize(customRangeLabels[1])}) Tj\n`;
      s += `0.45 0.50 0.55 rg\n/F1 6.2 Tf\n1 0 0 1 ${(sx + sw - 28).toFixed(2)} ${(yPos - 7.5).toFixed(2)} Tm\n(${sanitize(customRangeLabels[2])}) Tj\n`;
    } else {
      s += `0.45 0.50 0.55 rg\n/F1 6.2 Tf\n1 0 0 1 ${sx.toFixed(2)} ${(yPos - 7.5).toFixed(2)} Tm\n(${minV}) Tj\n`;
      s += `0.45 0.50 0.55 rg\n/F1 6.2 Tf\n1 0 0 1 ${(sx + sw - 10).toFixed(2)} ${(yPos - 7.5).toFixed(2)} Tm\n(${maxV}) Tj\n`;
    }
    s += 'ET\n';
  };
  drawScaleBar('BMI (kg/m2)', res.bmi, 10, 45, 18.5, 24.9, 417.0, '');
  drawScaleBar(isDe ? 'Koerperfett %' : isFr ? 'Graisse %' : isEn ? 'Body Fat %' : 'Grasso %', res.grasso?.pct, 5, 45, isFem ? 16 : 8, isFem ? 25 : 18, 392.0, '%');
  drawScaleBar(
    isDe ? 'Knochenbau' : isFr ? 'Ossature' : isEn ? 'Bone Frame' : 'Struttura Ossea',
    `${boneIdx.toFixed(2)}`,
    -5,
    5,
    -1.2,
    1.2,
    367.0,
    '',
    isDe ? ['Kraeftig (-5)', 'Normo', 'Schlank (+5)'] : isFr ? ['Robuste (-5)', 'Normo', 'Longil. (+5)'] : isEn ? ['Robust (-5)', 'Balanced', 'Slender (+5)'] : ['Robusta (-5)', 'Normolinea', 'Longil. (+5)']
  );

  // ─── RIGA 3: METABOLISMO & GRASSO (SX) + PARAMETRI FISIOLOGICI STIMATI IN RIQUADRO SEPARATO (DX) (y=198..330) ───
  s += 'BT\n';
  s += '0.70 0.35 0.05 rg\n/F2 8.5 Tf\n1 0 0 1 40.00 335.00 Tm\n(' + sanitize(isDe ? '3. GRUNDUMSATZ & FETTFRAKTIONEN' : isFr ? '3. METABOLISME & FRACTIONS ADIPEUSES' : isEn ? '3. METABOLISM & FAT BREAKDOWN' : '3. METABOLISMO & SUDDIVISIONE GRASSO') + ') Tj\n';
  s += '0.05 0.35 0.65 rg\n/F2 8.5 Tf\n1 0 0 1 310.00 335.00 Tm\n(' + sanitize(isDe ? '4. PHYSIOLOGISCHE PARAMETER (SCHAETZUNGEN)' : isFr ? '4. PARAMETRES PHYSIOLOGIQUES (ESTIMATIONS)' : isEn ? '4. PHYSIOLOGICAL PARAMETERS (ESTIMATES)' : '4. PARAMETRI FISIOLOGICI (STIME)') + ') Tj\n';
  s += 'ET\n';

  // Box 3 Sinistra: Metabolismo, Sottocutaneo/Viscerale/Essenziale con spiegazione e Distretti Muscolari
  s += 'q\n0.99 0.98 0.95 rg\n40.00 198.00 260.00 132.00 re\nf\nQ\n';
  s += 'q\n0.90 0.80 0.70 RG\n0.8 w\n40.00 198.00 260.00 132.00 re\ns\nQ\n';

  // Box 4 Destra: Parametri Fisiologici (esplicitando che sono stime indirette, senza zone cardiache)
  s += 'q\n0.96 0.98 1.00 rg\n310.00 198.00 245.00 132.00 re\nf\nQ\n';
  s += 'q\n0.72 0.82 0.94 RG\n0.8 w\n310.00 198.00 245.00 132.00 re\ns\nQ\n';

  const kcalUnit = isDe ? 'kcal/Tag' : isFr ? 'kcal/j' : isEn ? 'kcal/d' : 'kcal/die';
  s += 'BT\n';
  s += '0.55 0.25 0.05 rg\n/F2 8.2 Tf\n1 0 0 1 48.00 317.00 Tm\n(' + sanitize(`${isDe ? 'BMR FITcompX' : isFr ? 'MB FITcompX' : isEn ? 'BMR FITcompX' : 'BMR FITcompX'}: ${meta.bmrFITcompX || '-'} ${kcalUnit}   |   H-B: ${meta.bmrHarrisBenedict ? Math.round(meta.bmrHarrisBenedict) : '-'} ${kcalUnit}`) + ') Tj\n';

  s += '0.10 0.25 0.65 rg\n/F2 7.8 Tf\n1 0 0 1 48.00 299.00 Tm\n(' + sanitize(isDe ? 'Koerperfett-Aufteilung (mit Erklaerung):' : isFr ? 'Repartition graisseuse (explications):' : isEn ? 'Fat Mass Breakdown (explained):' : 'Suddivisione Grasso Corporeo:') + ') Tj\n';
  s += '0.18 0.22 0.28 rg\n/F1 7.0 Tf\n1 0 0 1 48.00 286.00 Tm\n(' + sanitize(
    isDe
      ? `- Subkutan: ${subKg} kg (${subPct}%) - Energiereserve unter der Haut`
      : isFr
      ? `- Sous-cutane: ${subKg} kg (${subPct}%) - reserve sous la peau`
      : isEn
      ? `- Subcutaneous: ${subKg} kg (${subPct}%) - energy layer under skin`
      : `- Sottocutaneo: ${subKg} kg (${subPct}%) - riserva sotto pelle`
  ) + ') Tj\n';
  s += '0.18 0.22 0.28 rg\n/F1 7.0 Tf\n1 0 0 1 48.00 274.00 Tm\n(' + sanitize(
    isDe
      ? `- Viszeral: ${visKg} kg (${visPct}%) - Fett rund um innere Organe`
      : isFr
      ? `- Visceral: ${visKg} kg (${visPct}%) - graisse autour des organes`
      : isEn
      ? `- Visceral: ${visKg} kg (${visPct}%) - fat around internal organs`
      : `- Viscerale: ${visKg} kg (${visPct}%) - grasso attorno agli organi`
  ) + ') Tj\n';
  s += '0.18 0.22 0.28 rg\n/F1 7.0 Tf\n1 0 0 1 48.00 262.00 Tm\n(' + sanitize(
    isDe
      ? `- Essenziell: ${essKg} kg (${essPct}%) - lebenswichtiges Strukturfett`
      : isFr
      ? `- Essentiel: ${essKg} kg (${essPct}%) - minimum vital cellulaire`
      : isEn
      ? `- Essential: ${essKg} kg (${essPct}%) - vital structural minimum`
      : `- Essenziale: ${essKg} kg (${essPct}%) - quota minima vitale`
  ) + ') Tj\n';

  s += '0.01 0.45 0.75 rg\n/F2 7.8 Tf\n1 0 0 1 48.00 242.00 Tm\n(' + sanitize(isDe ? 'Muskeldistrikte (Ober- / Unterkoerper):' : isFr ? 'Secteurs Musculaires (Haut / Bas):' : isEn ? 'Muscle Districts (Upper / Lower):' : 'Distretti Muscolari (Superiore / Inferiore):') + ') Tj\n';
  s += '0.15 0.20 0.25 rg\n/F1 7.5 Tf\n1 0 0 1 48.00 228.00 Tm\n(' + sanitize(
    `${isDe ? 'Oberkoerper' : isFr ? 'Haut' : isEn ? 'Upper' : 'Superiore'}: ${supKgVal ?? '-'} kg (${scoreSupVal ?? '-'}/10)   |   ${isDe ? 'Unterkoerper' : isFr ? 'Bas' : isEn ? 'Lower' : 'Inferiore'}: ${infKgVal ?? '-'} kg (${scoreInfVal ?? '-'}/10)`
  ) + ') Tj\n';
  s += '0.35 0.40 0.45 rg\n/F1 7.0 Tf\n1 0 0 1 48.00 212.00 Tm\n(' + sanitize(
    `${isDe ? 'Knochen-Typ' : isFr ? 'Ossature' : isEn ? 'Bone frame' : 'Struttura ossea'}: ${boneBioLabel} (${isDe ? 'Index' : isFr ? 'Indice' : isEn ? 'Index' : 'Indice'} ${boneIdx.toFixed(2)}, ${Number(res.ossa?.diffNormoKg || 0) >= 0 ? '+' : ''}${res.ossa?.diffNormoKg ?? 0} kg)`
  ) + ') Tj\n';

  // Contenuto Box 4: Parametri fisiologici stimati indirettamente (senza zone cardiache)
  const fis = res.fisiologia || {};
  const tbwVal = res.tbw ?? fis.tbwLitri;
  const glicVal = res.glicogeno ?? fis.glicogenoGr;
  const densVal = fis.densita ?? '-';
  const bsaVal = fis.superficieCorporeaM2 ?? (res.altezza && pesoNum ? Math.sqrt((Number(res.altezza) * pesoNum) / 3600).toFixed(1) : '-');
  const volEmVal = fis.volumeEmaticoLitri ?? (pesoNum ? (pesoNum * (isFem ? 0.078 : 0.089)).toFixed(1) : '-');
  const volPlVal = fis.volumePlasmaticoLitri ?? (volEmVal !== '-' ? (Number(volEmVal) * 0.47).toFixed(1) : '-');
  const musAcqua = fis.acquaMuscoloLitri ?? (muscKgVal ? (muscKgVal * 0.79).toFixed(1) : '-');
  const musProt = fis.proteineMuscoloGr ?? (muscKgVal ? Math.round(muscKgVal * 155) : '-');
  const musLip = fis.lipidiMuscoloGr ?? (muscKgVal ? Math.round(muscKgVal * 31) : '-');

  s += '0.35 0.42 0.50 rg\n/F1 6.8 Tf\n1 0 0 1 318.00 317.00 Tm\n(' + sanitize(isDe ? '* Indirekte Schaetzwerte aus der Koerperanalyse' : isFr ? '* Valeurs estimees indirectement selon les tissus' : isEn ? '* Indirect estimates derived from tissue model' : '* Valori stimati indirettamente dai compartimenti') + ') Tj\n';
  s += '0.15 0.22 0.30 rg\n/F1 7.6 Tf\n1 0 0 1 318.00 299.00 Tm\n(' + sanitize(`${isDe ? 'Koerperwasser (TBW, gesch.)' : isFr ? 'Eau Totale (TBW, est.)' : isEn ? 'Body Water (TBW, est.)' : 'Acqua Totale (TBW stima)'}: ${tbwVal ? tbwVal + ' L' : '-'}`) + ') Tj\n';
  s += '0.15 0.22 0.30 rg\n/F1 7.6 Tf\n1 0 0 1 318.00 284.00 Tm\n(' + sanitize(`${isDe ? 'Glykogen (geschaetzt)' : isFr ? 'Glycogene (estime)' : isEn ? 'Glycogen (estimated)' : 'Glicogeno Corporeo (stima)'}: ${glicVal ? glicVal + ' g' : '-'}`) + ') Tj\n';
  s += '0.15 0.22 0.30 rg\n/F1 7.6 Tf\n1 0 0 1 318.00 269.00 Tm\n(' + sanitize(`${isDe ? 'Koerperdichte' : isFr ? 'Densite Corp.' : isEn ? 'Body Density' : "Densita' Corporea"}: ${densVal} g/ml   |   BSA: ${bsaVal} m2`) + ') Tj\n';
  s += '0.15 0.22 0.30 rg\n/F1 7.6 Tf\n1 0 0 1 318.00 254.00 Tm\n(' + sanitize(`${isDe ? 'Blutvol.' : isFr ? 'Vol. Sang.' : isEn ? 'Blood Vol.' : 'Vol. Ematico'}: ~${volEmVal} L   |   ${isDe ? 'Plasma' : isFr ? 'Plasma' : isEn ? 'Plasma' : 'Plasm.'}: ~${volPlVal} L`) + ') Tj\n';
  s += '0.05 0.35 0.65 rg\n/F2 7.3 Tf\n1 0 0 1 318.00 232.00 Tm\n(' + sanitize(isDe ? 'Geschaetzte Muskelzusammensetzung:' : isFr ? 'Composition musculaire estimee :' : isEn ? 'Estimated Striated Muscle Content:' : 'Composizione muscolo striato (stima):') + ') Tj\n';
  s += '0.20 0.25 0.32 rg\n/F1 7.2 Tf\n1 0 0 1 318.00 218.00 Tm\n(' + sanitize(`${isDe ? 'Wasser' : isFr ? 'Eau' : isEn ? 'Water' : 'Acqua'} ~${musAcqua} L  |  ${isDe ? 'Prot.' : 'Prot.'} ~${musProt} g  |  ${isDe ? 'Lipide' : isFr ? 'Lipides' : isEn ? 'Lipids' : 'Lipidi'} ~${musLip} g`) + ') Tj\n';
  s += 'ET\n';

  // ─── RIGA 4: VALUTAZIONE CLINICA DEL NUTRIZIONISTA (y=54..186) ──────────────
  s += 'BT\n';
  s += '0.10 0.45 0.20 rg\n/F2 9 Tf\n1 0 0 1 40.00 184.00 Tm\n(' + sanitize(isDe ? '5. KOERPERZUSAMMENSETZUNG & BEWERTUNG' : isFr ? '5. EVALUATION ANTHROPOMETRIQUE' : isEn ? '5. BODY COMPOSITION ASSESSMENT' : '5. VALUTAZIONE COMPOSIZIONE CORPOREA') + ') Tj\n';
  s += 'ET\n';

  s += 'q\n0.95 0.98 0.94 rg\n40.00 54.00 515.00 124.00 re\nf\nQ\n';
  s += 'q\n0.65 0.85 0.65 RG\n0.8 w\n40.00 54.00 515.00 124.00 re\ns\nQ\n';

  const ctxPdfParts = [];
  const ctxObj = res.contesto || {};
  const idrVal = res.statoIdratazione || ctxObj.statoIdratazione || inp.statoIdratazione;
  if (idrVal && idrVal !== 'normale') {
    ctxPdfParts.push(`${isDe ? 'Hydr.' : isFr ? 'Hydrat.' : isEn ? 'Hydration' : 'Idratazione'}: ${idrVal === 'disidratato' ? (isEn ? 'Dehydrated' : 'Scarico/Disidr.') : (isEn ? 'Retention' : 'Ritenzione/Carico')}`);
  }
  const woVal = ctxObj.ultimoAllenamento || inp.ultimoAllenamento;
  if (woVal) {
    const woLbl = woVal === 'oggi' ? (isEn ? 'Today' : 'Oggi') : woVal === 'ieri' ? (isEn ? 'Yesterday' : 'Ieri') : (isEn ? 'Rest 24h+' : 'Riposo 24h+');
    ctxPdfParts.push(`${isEn ? 'Last WO' : 'Ultimo WO'}: ${woLbl}`);
  }
  const alimVal = ctxObj.statoAlimentare || inp.statoAlimentare;
  if (alimVal) {
    const alLbl = alimVal === 'digiuno' ? (isEn ? 'Fasted' : 'Digiuno') : alimVal === 'post_pasto' ? (isEn ? 'Post-meal' : 'Post-pasto') : (isEn ? 'Normal' : 'Normale');
    ctxPdfParts.push(`${isEn ? 'Fed state' : 'Stato alim.'}: ${alLbl}`);
  }
  const strVal = ctxObj.stressSonno || inp.stressSonno;
  if (strVal) {
    ctxPdfParts.push(`${isEn ? 'Sleep/Stress' : 'Sonno/Stress'}: ${strVal}/5`);
  }
  const cicVal = ctxObj.faseCiclo || inp.faseCiclo;
  if (isFem && cicVal) {
    ctxPdfParts.push(`${isEn ? 'Cycle' : 'Ciclo'}: ${cicVal}`);
  }
  const hasCtxLine = ctxPdfParts.length > 0;

  const tgtInfo = res.targetConsigliati || {};
  const hasTgtLine = Boolean(tgtInfo.fatPct && tgtInfo.pesoTargetKg);
  const tgtLineStr = hasTgtLine
    ? `${tgtInfo.isCustom ? (isEn ? 'Custom Targets' : 'Obiettivi Personalizzati') : (isEn ? 'Recommended Targets' : 'Obiettivi Consigliati')}: ${isEn ? 'Fat' : 'Grasso'} ${tgtInfo.fatPct}% | ${isEn ? 'Target Weight' : 'Peso'} ${tgtInfo.pesoTargetKg} kg (${isEn ? 'Fat' : 'Grasso'} ${Number(tgtInfo.deltaFatKg) >= 0 ? '+' : ''}${tgtInfo.deltaFatKg ?? 0} kg, ${isEn ? 'FFM/Muscle' : 'Magra/Musc.'} ${Number(tgtInfo.deltaMuscKg) >= 0 ? '+' : ''}${tgtInfo.deltaMuscKg ?? 0} kg)`
    : '';

  s += 'BT\n';
  s += '0.10 0.35 0.15 rg\n/F2 8.2 Tf\n1 0 0 1 50.00 165.00 Tm\n(' + sanitize(isDe ? 'Zusammenfassung & Ziele (kg Fett / Muskel):' : isFr ? 'Compte-rendu & Objectifs (kg graisse / muscle) :' : isEn ? 'Summary & Fat/Muscle Targets (kg):' : 'Riepilogo, Obiettivi (kg grasso / muscolo) e Valutazione:') + ') Tj\n';
  if (hasTgtLine) {
    s += '0.03 0.38 0.55 rg\n/F2 7.5 Tf\n1 0 0 1 50.00 153.50 Tm\n(' + sanitize(tgtLineStr) + ') Tj\n';
  }
  s += '0.15 0.25 0.15 rg\n/F1 7.8 Tf\n';

  const fallbackDiag = isDe
    ? 'Bewertung der Koerperzusammensetzung mittels 4-Kompartiment-Anthropometrie und Hautfaltenmessung.'
    : isFr
    ? 'Evaluation de la composition corporelle realisee par anthropometrie et plicometrie a 4 compartiments.'
    : isEn
    ? 'Body composition assessment performed via 4-compartment anthropometry and skinfold caliper analysis.'
    : 'Valutazione della composizione corporea effettuata mediante metodica antropometrica e plicometrica a 4 compartimenti.';
  const diagnosiText = formatDiagnosiClinica(res, lang) || fallbackDiag;
  const diagWords = diagnosiText.split(/\s+/);
  let curLine = '';
  let curY = hasTgtLine ? 140.50 : 151.00;
  const minDiagY = hasCtxLine ? 74.0 : 60.0;
  diagWords.forEach((w) => {
    if ((curLine + ' ' + w).trim().length > 96) {
      if (curY >= minDiagY) {
        s += `1 0 0 1 50.00 ${curY.toFixed(2)} Tm\n(${sanitize(curLine.trim())}) Tj\n`;
      }
      curY -= 10.60;
      curLine = w;
    } else {
      curLine += (curLine ? ' ' : '') + w;
    }
  });
  if (curLine.trim() && curY >= minDiagY) {
    s += `1 0 0 1 50.00 ${curY.toFixed(2)} Tm\n(${sanitize(curLine.trim())}) Tj\n`;
  }
  if (hasCtxLine) {
    s += '0.12 0.35 0.20 rg\n/F2 7.2 Tf\n1 0 0 1 50.00 61.50 Tm\n(' + sanitize(`${isEn ? 'Visit Context' : 'Contesto Visita'}: ${ctxPdfParts.join('  |  ')}`) + ') Tj\n';
  }
  s += 'ET\n';

  // FOOTER SU FONDO PAGINA
  s += 'q\n0.82 0.85 0.82 RG\n0.5 w\n40.00 46.00 m\n555.00 46.00 l\nS\nQ\n';
  s += 'BT\n';
  s += '0.32 0.65 0.05 rg\n/F2 7.5 Tf\n1 0 0 1 40.00 34.00 Tm\n(' + sanitize(isDe ? 'Telefon:' : isFr ? 'Telephone:' : isEn ? 'Phone:' : 'Cellulare:') + ') Tj\n';
  s += '0.2 0.25 0.3 rg\n/F1 7.5 Tf\n1 0 0 1 40.00 23.00 Tm\n(+39 3519246513) Tj\n';

  s += '0.32 0.65 0.05 rg\n/F2 7.5 Tf\n1 0 0 1 220.00 34.00 Tm\n(' + sanitize(isDe ? 'USt-IdNr.: 13364110018' : isFr ? 'TVA : 13364110018' : isEn ? 'VAT: 13364110018' : 'P. IVA: 13364110018') + ') Tj\n';
  s += '0.45 0.5 0.55 rg\n/F1 7.5 Tf\n1 0 0 1 220.00 23.00 Tm\n(' + sanitize(isDe ? 'B-sportlab  |  Anthropometrie-Bericht' : isFr ? 'B-sportlab  |  Rapport Anthropometrique' : isEn ? 'B-sportlab  |  Anthropometric Report' : 'B-sportlab  |  Report Antropometrico') + ') Tj\n';

  s += '0.32 0.65 0.05 rg\n/F2 7.5 Tf\n1 0 0 1 410.00 34.00 Tm\n(' + sanitize(isDe ? 'Praxen:' : isFr ? 'Adresses:' : isEn ? 'Locations:' : 'Indirizzo:') + ') Tj\n';
  s += '0.2 0.25 0.3 rg\n/F1 7 Tf\n1 0 0 1 410.00 24.00 Tm\n(Torino - Corso Moncalieri 47) Tj\n';
  s += '0.2 0.25 0.3 rg\n/F1 7 Tf\n1 0 0 1 410.00 15.00 Tm\n(Sanremo - Piazza C. Colombo 4) Tj\n';

  // LINEA COPYRIGHT B-SPORTLAB
  s += '0.45 0.5 0.55 rg\n/F1 6.5 Tf\n1 0 0 1 40.00 8.00 Tm\n(' + sanitize(isDe ? 'Copyright (c) 2026 B-sportlab - Federico Baldassarre. Alle Rechte vorbehalten.' : isFr ? 'Copyright (c) 2026 B-sportlab - Federico Baldassarre. Tous droits reserves.' : isEn ? 'Copyright (c) 2026 B-sportlab - Federico Baldassarre. All rights reserved.' : 'Copyright (c) 2026 B-sportlab di Federico Baldassarre. Tutti i diritti riservati - Fitness & Performance') + ') Tj\n';
  s += 'ET\n';

  let imgBinaryStr = '';
  if (hasLogo) {
    for (let i = 0; i < logoBytes.length; i++) {
      imgBinaryStr += String.fromCharCode(logoBytes[i]);
    }
  }

  const f1Id = 5;
  const f2Id = 6;
  const imgId = hasLogo ? 7 : null;
  const maxObjId = hasLogo ? 7 : 6;
  const resXObject = hasLogo ? ` /XObject << /Im1 ${imgId} 0 R >>` : '';

  const offsets = [];
  let pdf = '%PDF-1.4\n';

  offsets.push(pdf.length);
  pdf += '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';

  offsets.push(pdf.length);
  pdf += '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n';

  offsets.push(pdf.length);
  pdf += `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Contents 4 0 R /Resources << /Font << /F1 ${f1Id} 0 R /F2 ${f2Id} 0 R >>${resXObject} >> >>\nendobj\n`;

  offsets.push(pdf.length);
  pdf += `4 0 obj\n<< /Length ${s.length} >>\nstream\n${s}endstream\nendobj\n`;

  offsets.push(pdf.length);
  pdf += `${f1Id} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`;

  offsets.push(pdf.length);
  pdf += `${f2Id} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`;

  if (hasLogo) {
    offsets.push(pdf.length);
    pdf += `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width 120 /Height 120 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logoBytes.length} >>\nstream\n${imgBinaryStr}\nendstream\nendobj\n`;
  }

  const xOff = pdf.length;
  pdf += `xref\n0 ${maxObjId + 1}\n0000000000 65535 f \r\n`;
  offsets.forEach((o) => {
    pdf += String(o).padStart(10, '0') + ' 00000 n \r\n';
  });
  pdf += `trailer\n<< /Size ${maxObjId + 1} /Root 1 0 R >>\nstartxref\n${xOff}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }
  return bytes;
}

function sanitizePdfWinAnsi(str) {
  if (!str) return '';
  let clean = '';
  const s = String(str).replace(/[\r\n\t]+/g, ' ');
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (code === 8216 || code === 8217) clean += "'";
    else if (code === 8220 || code === 8221) clean += '"';
    else if (code === 8211 || code === 8212) clean += '-';
    else if (code === 8226) clean += '*';
    else if (code === 92) clean += '\\\\';
    else if (code === 40) clean += '\\(';
    else if (code === 41) clean += '\\)';
    else if (code === 223) clean += 'ss';
    else if (code === 224) clean += "a'";
    else if (code === 226) clean += 'a';
    else if (code === 228) clean += 'ae';
    else if (code === 231) clean += 'c';
    else if (code === 232 || code === 233) clean += "e'";
    else if (code === 234 || code === 235) clean += 'e';
    else if (code === 236) clean += "i'";
    else if (code === 238 || code === 239) clean += 'i';
    else if (code === 242) clean += "o'";
    else if (code === 244) clean += 'o';
    else if (code === 246) clean += 'oe';
    else if (code === 249) clean += "u'";
    else if (code === 251) clean += 'u';
    else if (code === 252) clean += 'ue';
    else if (code === 339) clean += 'oe';
    else if (code === 338) clean += 'OE';
    else if (code === 192) clean += "A'";
    else if (code === 196) clean += 'Ae';
    else if (code === 199) clean += 'C';
    else if (code === 200 || code === 201) clean += "E'";
    else if (code === 202 || code === 203) clean += 'E';
    else if (code === 204) clean += "I'";
    else if (code === 210) clean += "O'";
    else if (code === 214) clean += 'Oe';
    else if (code === 217) clean += "U'";
    else if (code === 220) clean += 'Ue';
    else if (code > 255 || code < 32) clean += ' ';
    else clean += s[i];
  }
  return clean;
}

function buildSinglePagePdfBytes({ contentStream, logoBytes = null, pageW = 595.28, pageH = 841.89 }) {
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);
  let imgBinaryStr = '';
  if (hasLogo) {
    for (let i = 0; i < logoBytes.length; i++) {
      imgBinaryStr += String.fromCharCode(logoBytes[i]);
    }
  }
  const f1Id = 5;
  const f2Id = 6;
  const imgId = hasLogo ? 7 : null;
  const maxObjId = hasLogo ? 7 : 6;
  const resXObject = hasLogo ? ` /XObject << /Im1 ${imgId} 0 R >>` : '';

  const offsets = [];
  let pdf = '%PDF-1.4\n';

  offsets.push(pdf.length);
  pdf += '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';

  offsets.push(pdf.length);
  pdf += '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n';

  offsets.push(pdf.length);
  pdf += `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Contents 4 0 R /Resources << /Font << /F1 ${f1Id} 0 R /F2 ${f2Id} 0 R >>${resXObject} >> >>\nendobj\n`;

  offsets.push(pdf.length);
  pdf += `4 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`;

  offsets.push(pdf.length);
  pdf += `${f1Id} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`;

  offsets.push(pdf.length);
  pdf += `${f2Id} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`;

  if (hasLogo) {
    offsets.push(pdf.length);
    pdf += `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width 120 /Height 120 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logoBytes.length} >>\nstream\n${imgBinaryStr}\nendstream\nendobj\n`;
  }

  const xOff = pdf.length;
  pdf += `xref\n0 ${maxObjId + 1}\n0000000000 65535 f \r\n`;
  offsets.forEach((o) => {
    pdf += String(o).padStart(10, '0') + ' 00000 n \r\n';
  });
  pdf += `trailer\n<< /Size ${maxObjId + 1} /Root 1 0 R >>\nstartxref\n${xOff}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }
  return bytes;
}

async function deliverPdfBytes({ pdfBytes, filename, mode = 'open' }) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof document === 'undefined') {
    const b64 = bytesToBase64(pdfBytes);
    const dataUri = `data:application/pdf;base64,${b64}`;
    try {
      await Share.share(Platform.OS === 'ios' ? { url: dataUri, title: filename } : { title: filename, message: filename, url: dataUri });
    } catch (_) {
      await Linking.openURL(dataUri);
    }
    return { url: dataUri, filename };
  }

  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  try {
    if (mode === 'open') {
      const opened = window.open(url, '_blank', 'noopener,noreferrer');
      if (!opened) {
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { if (document.body.contains(a)) document.body.removeChild(a); }, 2000);
      }
    } else {
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { if (document.body.contains(a)) document.body.removeChild(a); }, 2000);
    }
  } catch (err) {
    console.warn('Apertura/download PDF:', err);
  }
  return { url, filename };
}

export function buildDoctorClinicalPdfData({ norm, curVisit, prevVisit = null, yearAgoVisit = null }) {
  const logoBytes = decodeBase64ToBytes(BSPORTLAB_LOGO_JPG_B64);
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);
  const pageW = 595.28;
  const pageH = 841.89;
  const sanitize = sanitizePdfWinAnsi;

  const cmp = buildDoctorClinicalComparison({ curVisit, prevVisit, yearAgoVisit });
  const { cur, prev, yr, alerts = [], notes = [] } = cmp;
  if (!cur) {
    throw new Error('Dati visita attuale non disponibili per il PDF clinico.');
  }

  const anag = norm?.anagrafica || {};
  const nomeCompleto = [anag.nome, anag.cognome].filter(Boolean).join(' ') || norm?.codice || 'Paziente';
  const codiceStr = norm?.codice || '-';

  const lvMap = {
    sedentario: 'Sedentario',
    attivo_moderato: 'Attivo Moderato',
    attivo_intenso: 'Attivo Intenso',
    atleta: 'Atleta',
    attivo: 'Attivo',
  };
  const livelloStr = lvMap[cur.livelloAttivita] || cur.livelloAttivita || '-';

  const fmtVal = (val, dec = 1, unit = '') => {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return '-';
    return `${Number(val).toFixed(dec)}${unit}`;
  };
  const fmtDelta = (nowVal, oldVal, dec = 1, unit = '') => {
    if (oldVal === null || oldVal === undefined || nowVal === null || nowVal === undefined) return '-';
    const diff = Number(nowVal) - Number(oldVal);
    if (Number.isNaN(diff)) return '-';
    const sign = diff > 0 ? '+' : '';
    return `${sign}${diff.toFixed(dec)}${unit}`;
  };
  const deltaColorRgb = (nowVal, oldVal, goodDir = 'neutral', tol = 0.05) => {
    if (oldVal === null || oldVal === undefined || nowVal === null || nowVal === undefined) return '0.45 0.50 0.56';
    const diff = Number(nowVal) - Number(oldVal);
    if (Number.isNaN(diff) || Math.abs(diff) <= tol || goodDir === 'neutral') return '0.12 0.16 0.23';
    const isGood = goodDir === 'down' ? diff < 0 : diff > 0;
    return isGood ? '0.06 0.50 0.24' : '0.76 0.14 0.14';
  };

  let s = '';

  // 1. HEADER CLINICO RISERVATO (y = 776 .. 826)
  s += 'q\n0.07 0.10 0.17 rg\n34.00 776.00 527.00 50.00 re f\n';
  s += '0.96 0.62 0.04 rg\n34.00 776.00 5.00 50.00 re f\n';
  s += '0.48 0.21 0.06 rg\n463.00 785.00 88.00 32.00 re f\nQ\n';
  if (hasLogo) {
    s += 'q\n36 0 0 36 45.00 783.00 cm\n/Im1 Do\nQ\n';
  }
  const hx = hasLogo ? 89.0 : 48.0;
  s += 'BT\n';
  s += `0.99 0.99 1.00 rg\n/F2 11.2 Tf\n1 0 0 1 ${hx.toFixed(2)} 810.00 Tm\n(` + sanitize('ANALISI CLINICA COMPARATIVA - SOLO DOTTORE') + ') Tj\n';
  s += `0.80 0.85 0.92 rg\n/F1 8.0 Tf\n1 0 0 1 ${hx.toFixed(2)} 797.00 Tm\n(` + sanitize(`Paziente: ${nomeCompleto} (${codiceStr})  |  ${cur.sesso} / ${cur.eta} anni  |  Profilo: ${livelloStr}`) + ') Tj\n';
  s += `0.70 0.78 0.86 rg\n/F1 7.6 Tf\n1 0 0 1 ${hx.toFixed(2)} 785.00 Tm\n(` + sanitize(`Confronto -> Attuale: ${cur.data}   |   Prec: ${prev ? prev.data : 'N/D'}   |   -1 Anno: ${yr ? yr.data : 'N/D'}`) + ') Tj\n';
  s += '0.99 0.85 0.45 rg\n/F2 7.5 Tf\n1 0 0 1 471.00 804.00 Tm\n(RISERVATO STUDIO) Tj\n';
  s += '0.99 0.99 1.00 rg\n/F1 6.7 Tf\n1 0 0 1 473.00 792.50 Tm\n(NON PER PAZIENTE) Tj\n';
  s += 'ET\n';

  // 2. TABELLA 1: COMPARTIMENTI & METABOLISMO (y = 602 .. 768)
  s += 'BT\n0.07 0.10 0.17 rg\n/F2 9.0 Tf\n1 0 0 1 34.00 759.50 Tm\n(' + sanitize('1. EVOLUZIONE COMPARTIMENTI CORPOREI E METABOLISMO') + ') Tj\nET\n';
  s += 'q\n0.92 0.94 0.97 rg\n34.00 740.00 527.00 14.50 re f\nQ\n';
  s += 'BT\n0.18 0.23 0.31 rg\n/F2 7.4 Tf\n';
  s += '1 0 0 1 39.00 744.50 Tm\n(Parametro) Tj\n';
  s += `1 0 0 1 196.00 744.50 Tm\n(` + sanitize(`-1 Anno (${yr ? yr.data : '-'})`) + ') Tj\n';
  s += `1 0 0 1 286.00 744.50 Tm\n(` + sanitize(`Prec. (${prev ? prev.data : '-'})`) + ') Tj\n';
  s += `1 0 0 1 373.00 744.50 Tm\n(` + sanitize(`Attuale (${cur.data})`) + ') Tj\n';
  s += '1 0 0 1 449.00 744.50 Tm\n(Delta Prec.) Tj\n';
  s += '1 0 0 1 508.00 744.50 Tm\n(Delta 1A) Tj\n';
  s += 'ET\n';

  const compRows = [
    { label: 'Peso Totale (kg)', yv: yr ? fmtVal(yr.peso, 1) : '-', pv: prev ? fmtVal(prev.peso, 1) : '-', cv: fmtVal(cur.peso, 1), dPrev: fmtDelta(cur.peso, prev?.peso, 1), dYr: fmtDelta(cur.peso, yr?.peso, 1), cP: deltaColorRgb(cur.peso, prev?.peso, 'neutral'), cY: deltaColorRgb(cur.peso, yr?.peso, 'neutral') },
    { label: 'Massa Grassa (%)', yv: yr ? fmtVal(yr.fatPct, 2, '%') : '-', pv: prev ? fmtVal(prev.fatPct, 2, '%') : '-', cv: fmtVal(cur.fatPct, 2, '%'), dPrev: fmtDelta(cur.fatPct, prev?.fatPct, 2, '%'), dYr: fmtDelta(cur.fatPct, yr?.fatPct, 2, '%'), cP: deltaColorRgb(cur.fatPct, prev?.fatPct, 'down', 0.1), cY: deltaColorRgb(cur.fatPct, yr?.fatPct, 'down', 0.1) },
    { label: 'Massa Grassa (kg)', yv: yr ? fmtVal(yr.fatKg, 2) : '-', pv: prev ? fmtVal(prev.fatKg, 2) : '-', cv: fmtVal(cur.fatKg, 2), dPrev: fmtDelta(cur.fatKg, prev?.fatKg, 2), dYr: fmtDelta(cur.fatKg, yr?.fatKg, 2), cP: deltaColorRgb(cur.fatKg, prev?.fatKg, 'down', 0.1), cY: deltaColorRgb(cur.fatKg, yr?.fatKg, 'down', 0.1) },
    { label: 'Massa Muscolare Totale (kg)', yv: yr ? fmtVal(yr.muscKg, 2) : '-', pv: prev ? fmtVal(prev.muscKg, 2) : '-', cv: fmtVal(cur.muscKg, 2), dPrev: fmtDelta(cur.muscKg, prev?.muscKg, 2), dYr: fmtDelta(cur.muscKg, yr?.muscKg, 2), cP: deltaColorRgb(cur.muscKg, prev?.muscKg, 'up', 0.1), cY: deltaColorRgb(cur.muscKg, yr?.muscKg, 'up', 0.1) },
    { label: 'Muscolo / Massa Magra FFM (%)', yv: yr ? fmtVal(yr.muscFfmPct, 1, '%') : '-', pv: prev ? fmtVal(prev.muscFfmPct, 1, '%') : '-', cv: fmtVal(cur.muscFfmPct, 1, '%'), dPrev: fmtDelta(cur.muscFfmPct, prev?.muscFfmPct, 1, '%'), dYr: fmtDelta(cur.muscFfmPct, yr?.muscFfmPct, 1, '%'), cP: deltaColorRgb(cur.muscFfmPct, prev?.muscFfmPct, 'up', 0.2), cY: deltaColorRgb(cur.muscFfmPct, yr?.muscFfmPct, 'up', 0.2) },
    { label: 'Muscolo Distretto Superiore (kg)', yv: yr ? fmtVal(yr.supKg, 2) : '-', pv: prev ? fmtVal(prev.supKg, 2) : '-', cv: fmtVal(cur.supKg, 2), dPrev: fmtDelta(cur.supKg, prev?.supKg, 2), dYr: fmtDelta(cur.supKg, yr?.supKg, 2), cP: deltaColorRgb(cur.supKg, prev?.supKg, 'up', 0.1), cY: deltaColorRgb(cur.supKg, yr?.supKg, 'up', 0.1) },
    { label: 'Muscolo Distretto Inferiore (kg)', yv: yr ? fmtVal(yr.infKg, 2) : '-', pv: prev ? fmtVal(prev.infKg, 2) : '-', cv: fmtVal(cur.infKg, 2), dPrev: fmtDelta(cur.infKg, prev?.infKg, 2), dYr: fmtDelta(cur.infKg, yr?.infKg, 2), cP: deltaColorRgb(cur.infKg, prev?.infKg, 'up', 0.1), cY: deltaColorRgb(cur.infKg, yr?.infKg, 'up', 0.1) },
    { label: 'Massa Ossea (kg)', yv: yr ? fmtVal(yr.ossaKg, 2) : '-', pv: prev ? fmtVal(prev.ossaKg, 2) : '-', cv: fmtVal(cur.ossaKg, 2), dPrev: fmtDelta(cur.ossaKg, prev?.ossaKg, 2), dYr: fmtDelta(cur.ossaKg, yr?.ossaKg, 2), cP: '0.25 0.30 0.38', cY: '0.25 0.30 0.38' },
    { label: 'Altro / Fluidi (kg / % peso)', yv: yr ? `${fmtVal(yr.altroKg, 2)} (${fmtVal(yr.altroPct, 1)}%)` : '-', pv: prev ? `${fmtVal(prev.altroKg, 2)} (${fmtVal(prev.altroPct, 1)}%)` : '-', cv: `${fmtVal(cur.altroKg, 2)} (${fmtVal(cur.altroPct, 1)}%)`, dPrev: fmtDelta(cur.altroKg, prev?.altroKg, 2), dYr: fmtDelta(cur.altroKg, yr?.altroKg, 2), cP: '0.18 0.24 0.32', cY: '0.18 0.24 0.32' },
    { label: 'BMR FITcompX / HB (kcal)', yv: yr ? `${yr.bmrFit} / ${yr.bmrHb}` : '-', pv: prev ? `${prev.bmrFit} / ${prev.bmrHb}` : '-', cv: `${cur.bmrFit} / ${cur.bmrHb}`, dPrev: fmtDelta(cur.bmrFit, prev?.bmrFit, 0), dYr: fmtDelta(cur.bmrFit, yr?.bmrFit, 0), cP: '0.18 0.24 0.32', cY: '0.18 0.24 0.32' },
  ];

  compRows.forEach((row, idx) => {
    const ry = 728.0 - idx * 12.8;
    if (idx % 2 === 1) {
      s += `q\n0.97 0.98 0.99 rg\n34.00 ${(ry - 3.2).toFixed(2)} 527.00 12.40 re f\nQ\n`;
    }
    s += 'BT\n';
    s += `0.12 0.16 0.23 rg\n/F1 7.5 Tf\n1 0 0 1 39.00 ${ry.toFixed(2)} Tm\n(` + sanitize(row.label) + ') Tj\n';
    s += `0.35 0.40 0.47 rg\n/F1 7.5 Tf\n1 0 0 1 196.00 ${ry.toFixed(2)} Tm\n(` + sanitize(row.yv) + ') Tj\n';
    s += `0.35 0.40 0.47 rg\n/F1 7.5 Tf\n1 0 0 1 286.00 ${ry.toFixed(2)} Tm\n(` + sanitize(row.pv) + ') Tj\n';
    s += `0.07 0.10 0.17 rg\n/F2 7.5 Tf\n1 0 0 1 373.00 ${ry.toFixed(2)} Tm\n(` + sanitize(row.cv) + ') Tj\n';
    s += `${row.cP} rg\n/F2 7.5 Tf\n1 0 0 1 449.00 ${ry.toFixed(2)} Tm\n(` + sanitize(row.dPrev) + ') Tj\n';
    s += `${row.cY} rg\n/F2 7.5 Tf\n1 0 0 1 508.00 ${ry.toFixed(2)} Tm\n(` + sanitize(row.dYr) + ') Tj\n';
    s += 'ET\n';
  });
  s += 'q\n0.82 0.86 0.90 RG\n0.5 w\n34.00 607.00 m\n561.00 607.00 l\nS\nQ\n';

  // 3. TABELLE AFFIANCATE: PLICHE (SX) & CIRCONFERENZE + REPERE + DIAMETRI (DX) (y = 436 .. 598)
  s += 'BT\n0.07 0.10 0.17 rg\n/F2 8.7 Tf\n1 0 0 1 34.00 591.00 Tm\n(2A. PLICOMETRIA 6 PUNTI (mm)) Tj\n';
  s += '1 0 0 1 304.00 591.00 Tm\n(2B. CIRCONFERENZE (cm) & REPERE) Tj\nET\n';

  // Header barre SX e DX
  s += 'q\n0.92 0.94 0.97 rg\n34.00 573.00 260.00 13.50 re f\n304.00 573.00 257.00 13.50 re f\nQ\n';
  s += 'BT\n0.18 0.23 0.31 rg\n/F2 7.0 Tf\n';
  s += '1 0 0 1 38.00 577.20 Tm\n(Sede) Tj\n1 0 0 1 114.00 577.20 Tm\n(-1A) Tj\n1 0 0 1 149.00 577.20 Tm\n(Prec) Tj\n1 0 0 1 184.00 577.20 Tm\n(Att.) Tj\n1 0 0 1 219.00 577.20 Tm\n(dPrec) Tj\n1 0 0 1 256.00 577.20 Tm\n(d1A) Tj\n';
  s += '1 0 0 1 308.00 577.20 Tm\n(Sede) Tj\n1 0 0 1 386.00 577.20 Tm\n(-1A) Tj\n1 0 0 1 421.00 577.20 Tm\n(Prec) Tj\n1 0 0 1 456.00 577.20 Tm\n(Att.) Tj\n1 0 0 1 490.00 577.20 Tm\n(dPrec) Tj\n1 0 0 1 526.00 577.20 Tm\n(d1A) Tj\n';
  s += 'ET\n';

  const plRows = [
    { label: 'Tricipite', key: 'tricipite' },
    { label: 'Sottoscapolare', key: 'scapola' },
    { label: 'Torace', key: 'torace' },
    { label: 'Addominale', key: 'addominale' },
    { label: 'Sovrailiaca', key: 'iliaca' },
    { label: 'Coscia', key: 'coscia' },
    { label: 'Somma 6 Pliche', rootKey: 'sum6', bold: true },
    { label: 'Tronco (4 pl.)', rootKey: 'tronco', bold: true },
    { label: 'Arti (2 pl.)', rootKey: 'arti', bold: true },
  ];
  plRows.forEach((row, idx) => {
    const ry = 561.5 - idx * 12.6;
    const getVal = (obj) => (!obj ? null : row.rootKey ? obj[row.rootKey] : obj.pliche?.[row.key]);
    const yVal = getVal(yr);
    const pVal = getVal(prev);
    const cVal = getVal(cur);
    if (row.bold) {
      s += `q\n0.95 0.97 0.99 rg\n34.00 ${(ry - 3.0).toFixed(2)} 260.00 12.20 re f\nQ\n`;
    } else if (idx % 2 === 1) {
      s += `q\n0.98 0.99 1.00 rg\n34.00 ${(ry - 3.0).toFixed(2)} 260.00 12.20 re f\nQ\n`;
    }
    s += 'BT\n';
    s += `0.12 0.16 0.23 rg\n/${row.bold ? 'F2' : 'F1'} 7.3 Tf\n1 0 0 1 38.00 ${ry.toFixed(2)} Tm\n(` + sanitize(row.label) + ') Tj\n';
    s += `0.38 0.43 0.50 rg\n/F1 7.3 Tf\n1 0 0 1 114.00 ${ry.toFixed(2)} Tm\n(` + sanitize(yVal !== null ? fmtVal(yVal, 1) : '-') + ') Tj\n';
    s += `1 0 0 1 149.00 ${ry.toFixed(2)} Tm\n(` + sanitize(pVal !== null ? fmtVal(pVal, 1) : '-') + ') Tj\n';
    s += `0.07 0.10 0.17 rg\n/F2 7.3 Tf\n1 0 0 1 184.00 ${ry.toFixed(2)} Tm\n(` + sanitize(fmtVal(cVal, 1)) + ') Tj\n';
    s += `${deltaColorRgb(cVal, pVal, 'down', 0.2)} rg\n/F2 7.3 Tf\n1 0 0 1 219.00 ${ry.toFixed(2)} Tm\n(` + sanitize(fmtDelta(cVal, pVal, 1)) + ') Tj\n';
    s += `${deltaColorRgb(cVal, yVal, 'down', 0.2)} rg\n/F2 7.3 Tf\n1 0 0 1 256.00 ${ry.toFixed(2)} Tm\n(` + sanitize(fmtDelta(cVal, yVal, 1)) + ') Tj\n';
    s += 'ET\n';
  });

  const ciRows = [
    { label: 'Braccio', key: 'braccio', dec: 1, good: 'up' },
    { label: 'Vita', key: 'vita', dec: 1, good: 'down' },
    { label: 'Fianchi', key: 'fianchi', dec: 1, good: 'neutral' },
    { label: 'Coscia Radice', key: 'cosciaRadice', dec: 1, good: 'neutral' },
    { label: 'Coscia Mediana', key: 'cosciaMediana', dec: 1, good: 'up' },
    { label: 'WHR (Vita/Fianchi)', rootKey: 'whr', dec: 2, good: 'down', bold: true },
  ];
  ciRows.forEach((row, idx) => {
    const ry = 561.5 - idx * 12.6;
    const getVal = (obj) => (!obj ? null : row.rootKey ? obj[row.rootKey] : obj.circ?.[row.key]);
    const yVal = getVal(yr);
    const pVal = getVal(prev);
    const cVal = getVal(cur);
    if (row.bold) {
      s += `q\n0.95 0.97 0.99 rg\n304.00 ${(ry - 3.0).toFixed(2)} 257.00 12.20 re f\nQ\n`;
    } else if (idx % 2 === 1) {
      s += `q\n0.98 0.99 1.00 rg\n304.00 ${(ry - 3.0).toFixed(2)} 257.00 12.20 re f\nQ\n`;
    }
    s += 'BT\n';
    s += `0.12 0.16 0.23 rg\n/${row.bold ? 'F2' : 'F1'} 7.3 Tf\n1 0 0 1 308.00 ${ry.toFixed(2)} Tm\n(` + sanitize(row.label) + ') Tj\n';
    s += `0.38 0.43 0.50 rg\n/F1 7.3 Tf\n1 0 0 1 386.00 ${ry.toFixed(2)} Tm\n(` + sanitize(yVal !== null ? fmtVal(yVal, row.dec) : '-') + ') Tj\n';
    s += `1 0 0 1 421.00 ${ry.toFixed(2)} Tm\n(` + sanitize(pVal !== null ? fmtVal(pVal, row.dec) : '-') + ') Tj\n';
    s += `0.07 0.10 0.17 rg\n/F2 7.3 Tf\n1 0 0 1 456.00 ${ry.toFixed(2)} Tm\n(` + sanitize(fmtVal(cVal, row.dec)) + ') Tj\n';
    s += `${deltaColorRgb(cVal, pVal, row.good, 0.1)} rg\n/F2 7.3 Tf\n1 0 0 1 490.00 ${ry.toFixed(2)} Tm\n(` + sanitize(fmtDelta(cVal, pVal, row.dec)) + ') Tj\n';
    s += `${deltaColorRgb(cVal, yVal, row.good, 0.1)} rg\n/F2 7.3 Tf\n1 0 0 1 526.00 ${ry.toFixed(2)} Tm\n(` + sanitize(fmtDelta(cVal, yVal, row.dec)) + ') Tj\n';
    s += 'ET\n';
  });

  // Repere & Diametri ossei nel riquadro destro sotto le circonferenze
  s += 'q\n0.96 0.97 0.98 rg\n0.82 0.86 0.90 RG\n0.5 w\n304.00 456.00 257.00 32.00 re B\nQ\n';
  s += 'BT\n';
  s += '0.07 0.10 0.17 rg\n/F2 7.0 Tf\n1 0 0 1 309.00 477.50 Tm\n(' + sanitize(`Repere CM -> Att: ${cur.repere || '-'} | Prec: ${prev?.repere || '-'} | -1A: ${yr?.repere || '-'}`) + ') Tj\n';
  s += '0.25 0.30 0.38 rg\n/F1 7.0 Tf\n1 0 0 1 309.00 464.50 Tm\n(' + sanitize(`Diametri (cm): Polso ${fmtVal(cur.diam?.polso, 1)} | Gomito ${fmtVal(cur.diam?.gomito, 1)} | Gin. ${fmtVal(cur.diam?.ginocchio, 1)} | Cav. ${fmtVal(cur.diam?.caviglia, 1)}`) + ') Tj\n';
  s += 'ET\n';

  // 4. CONTESTO CLINICO, IDRATAZIONE & OBIETTIVI (y = 362 .. 446)
  s += 'BT\n0.07 0.10 0.17 rg\n/F2 8.7 Tf\n1 0 0 1 34.00 434.00 Tm\n(3. CONTESTO CLINICO, IDRATAZIONE & OBIETTIVI) Tj\nET\n';
  s += 'q\n0.96 0.97 0.99 rg\n0.80 0.84 0.90 RG\n0.6 w\n34.00 364.00 527.00 64.00 re B\nQ\n';
  const tgt = cur.target || {};
  const tgtType = tgt.isCustom ? 'Personalizzato' : 'Default Profilo';
  s += 'BT\n';
  s += '0.12 0.16 0.23 rg\n/F1 7.6 Tf\n1 0 0 1 42.00 415.00 Tm\n(' + sanitize(`Idratazione: ${cur.statoIdratazione || 'normale'} (Prec: ${prev?.statoIdratazione || '-'})   |   Altro/Peso: ${fmtVal(cur.altroPct, 1, '%')} (range atteso ~20-26%)`) + ') Tj\n';
  s += '1 0 0 1 42.00 402.00 Tm\n(' + sanitize(`Stress/Sonno: ${cur.stressSonno !== null && cur.stressSonno !== undefined ? `${cur.stressSonno}/5` : '-'}   |   Ultimo Allen.: ${cur.ultimoAllenamento || '-'}   |   Stato Alim.: ${cur.statoAlimentare || '-'}   |   Ciclo: ${cur.faseCiclo || '-'}`) + ') Tj\n';
  s += '0.09 0.28 0.50 rg\n/F2 7.6 Tf\n1 0 0 1 42.00 389.00 Tm\n(' + sanitize(`Obiettivo (${tgtType}): Grasso ${tgt.fatPct ?? '-'}% | Peso Target ${tgt.pesoTargetKg ?? '-'} kg | Delta Grasso ${tgt.deltaFatKg ?? '-'} kg | Delta Muscolo ${tgt.deltaMuscKg ?? '-'} kg`) + ') Tj\n';
  if (prev) {
    s += '0.38 0.43 0.50 rg\n/F1 7.2 Tf\n1 0 0 1 42.00 375.50 Tm\n(' + sanitize(`Contesto Prec. (${prev.data}): Idrat.=${prev.statoIdratazione || '-'} | Stress=${prev.stressSonno ?? '-'}/5 | Allen.=${prev.ultimoAllenamento || '-'} | Alim.=${prev.statoAlimentare || '-'}`) + ') Tj\n';
  }
  s += 'ET\n';

  // 5. SINTESI CLINICA AUTOMATICA & ALERTS TECNICI (y = 54 .. 354)
  s += 'BT\n0.07 0.10 0.17 rg\n/F2 8.7 Tf\n1 0 0 1 34.00 344.00 Tm\n(' + sanitize("4. SINTESI CLINICA AUTOMATICA & CONTROLLO QUALITA' MISURE (SOLO DOTTORE)") + ') Tj\nET\n';
  s += 'q\n0.99 0.99 0.98 rg\n0.76 0.80 0.86 RG\n0.7 w\n34.00 54.00 527.00 284.00 re B\nQ\n';

  const renderWrappedLines = (items, prefix, colorRgb, fontRef, startY, minY) => {
    let yCursor = startY;
    for (let i = 0; i < items.length; i++) {
      if (yCursor < minY) break;
      const fullTxt = `${prefix}${items[i]}`;
      const words = fullTxt.split(/\s+/);
      let line = '';
      for (let wIdx = 0; wIdx < words.length; wIdx++) {
        const word = words[wIdx];
        if ((line + ' ' + word).trim().length > 106) {
          if (yCursor >= minY) {
            s += `BT\n${colorRgb} rg\n${fontRef} 7.6 Tf\n1 0 0 1 42.00 ${yCursor.toFixed(2)} Tm\n(` + sanitize(line.trim()) + ') Tj\nET\n';
          }
          yCursor -= 10.6;
          line = '  ' + word;
        } else {
          line += (line ? ' ' : '') + word;
        }
      }
      if (line.trim() && yCursor >= minY) {
        s += `BT\n${colorRgb} rg\n${fontRef} 7.6 Tf\n1 0 0 1 42.00 ${yCursor.toFixed(2)} Tm\n(` + sanitize(line.trim()) + ') Tj\nET\n';
        yCursor -= 12.6;
      }
    }
    return yCursor;
  };

  let curClinY = 324.0;
  if (alerts.length > 0) {
    s += 'BT\n0.72 0.14 0.14 rg\n/F2 7.8 Tf\n1 0 0 1 42.00 326.00 Tm\n(ALERT TECNICI / QUALITA RILEVAZIONI:) Tj\nET\n';
    curClinY = renderWrappedLines(alerts, '[!] ', '0.68 0.14 0.14', '/F2', 313.5, 64.0);
    curClinY -= 2.0;
  }

  if (notes.length > 0 && curClinY >= 78.0) {
    if (alerts.length > 0) {
      s += `q\n0.84 0.87 0.91 RG\n0.5 w\n42.00 ${(curClinY + 5.0).toFixed(2)} m\n553.00 ${(curClinY + 5.0).toFixed(2)} l\nS\nQ\n`;
      curClinY -= 6.0;
    }
    s += `BT\n0.07 0.18 0.36 rg\n/F2 7.8 Tf\n1 0 0 1 42.00 ${curClinY.toFixed(2)} Tm\n(ANALISI EVOLUZIONE CLINICA:) Tj\nET\n`;
    curClinY = renderWrappedLines(notes, '> ', '0.12 0.16 0.23', '/F1', curClinY - 12.0, 62.0);
  } else if (alerts.length === 0 && notes.length === 0) {
    s += 'BT\n0.30 0.36 0.44 rg\n/F1 8.0 Tf\n1 0 0 1 42.00 318.00 Tm\n(' + sanitize('Prima visita disponibile: nessun confronto precedente o annuale ancora registrato in archivio.') + ') Tj\nET\n';
  }

  // 6. FOOTER RISERVATO STUDIO
  s += 'q\n0.82 0.85 0.89 RG\n0.5 w\n34.00 40.00 m\n561.00 40.00 l\nS\nQ\n';
  s += 'BT\n';
  s += '0.45 0.50 0.56 rg\n/F2 7.2 Tf\n1 0 0 1 34.00 28.00 Tm\n(' + sanitize('B-sportlab Studio  |  Referto Clinico Riservato al Professionista (Solo Uso Interno)') + ') Tj\n';
  s += '0.50 0.55 0.62 rg\n/F1 6.8 Tf\n1 0 0 1 34.00 17.50 Tm\n(' + sanitize('Non consegnare o mostrare direttamente al paziente senza contestualizzazione clinica.') + ') Tj\n';
  s += 'ET\n';

  return buildSinglePagePdfBytes({ contentStream: s, logoBytes, pageW, pageH });
}

export async function openDoctorClinicalPdf({ norm, curVisit, prevVisit = null, yearAgoVisit = null, mode = 'open' } = {}) {
  if (!curVisit || !curVisit.risultati?.grasso) {
    throw new Error('Dati della visita attuale non disponibili.');
  }
  const pdfBytes = buildDoctorClinicalPdfData({ norm, curVisit, prevVisit, yearAgoVisit });
  const filename = `Clinico_Riservato_${(norm?.codice || 'Bsportlab').replace(/[^a-zA-Z0-9_-]/g, '_')}_${String(curVisit.data || 'visita').split('/').join('-')}.pdf`;
  return deliverPdfBytes({ pdfBytes, filename, mode });
}

// ─── TAB COMPOSIZIONE CORPOREA (MODELLO FITCOMPX) ───────────────────────────
export async function openAntropoReportPdf({ norm, visit, lang = 'it', mode = 'open' } = {}) {
  const res = visit?.risultati || {};
  if (!visit || !res.grasso) {
    throw new Error(lang === 'de' ? 'Keine Messdaten verfügbar.' : lang === 'fr' ? 'Aucune mesure disponible.' : lang === 'en' ? 'No visit data available.' : 'Dati della visita non disponibili.');
  }
  const pdfBytes = buildAntropoPdfData({ norm, visit, lang });
  const filename = `Report_Antropometria_${(norm?.codice || 'Bsportlab').replace(/[^a-zA-Z0-9_-]/g, '_')}_${String(visit.data || 'checkin').split('/').join('-')}.pdf`;
  return deliverPdfBytes({ pdfBytes, filename, mode });
}
