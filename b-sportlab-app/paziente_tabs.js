import React, { useState, useMemo } from 'react';
import { Text, View, TextInput, TouchableOpacity, Linking, ScrollView, Share, Platform, Modal } from 'react-native';
import { s } from './stile';
import * as M from './motore';
import { searchAlimenti } from './alimenti_db';
import { UI, trFood, trRecipeText, LANGS, trDayLabel, macroLetters } from './lingue';
import { confirmAction } from './confirm';
import { COLORBLIND_PALETTE, formatDiagnosiClinica } from './antropometria';
import { LIME_DARK, LIME_TEXT, DOCTOR_WHATSAPP_NUMBER } from './paziente_helpers';
import { buildMenuPdfData, bytesToBase64, openAntropoReportPdf } from './pdf_reports';

export { TipsTab, CONSIGLI_DATA } from './consigli_guida';
export { compressImageFileToJpeg, pickAndCompressPhotoWeb } from './paziente_helpers';
export {
  buildProspectusText,
  buildFullMenuText,
  buildMenuPdfData,
  buildMenuPdfBlob,
  buildMenuPdfBase64,
  buildAntropoPdfData,
  buildDoctorClinicalPdfData,
  openDoctorClinicalPdf,
  openAntropoReportPdf,
} from './pdf_reports';
export { ShopTab } from './tab_spesa';
export { ComponiPiattoView } from './componi_piatto_view';
export { DiarioLiberoView } from './diario_libero_view';

export function RecipeCard({
  it,
  isBest,
  isPeriWorkout,
  isAdded,
  isFav,
  isConsumed = false,
  shopDay,
  flt,
  showMacro,
  lang = 'it',
  canAdd = true,
  onAdd,
  onToggleFav,
  onToggleConsumed = null,
}) {
  const t = UI[lang] || UI.it;
  const seaKey = it.sea.includes('summer') ? 'summer' : it.sea.includes('winter') ? 'winter' : 'all';
  const seaLabel = t.seaBadges[seaKey];
  const mealLabel = (t.meals[it.m] || it.m).toUpperCase();
  const dayLabel = t.days[shopDay] || shopDay;
  const trRec = trRecipeText(it, lang);

  const dosi = [];
  if (it.gP > 0) dosi.push(`${it.gP}g ${trFood(M.fmtName(it.nomeP, flt), lang)}`);
  if (it.gC > 0) dosi.push(`${it.gC}g ${trFood(M.fmtName(it.nomeC, flt), lang)}`);
  if (it.gF > 0) dosi.push(`${it.gF}g ${trFood(M.fmtName(it.nomeF, flt), lang)}`);
  if (it.gV > 10) dosi.push(`${it.gV}g ${trFood(M.fmtName(it.nomeV, flt), lang)}`);

  return (
    <View style={[s.rCard, isBest && s.best]}>
      <View style={[s.banner, { backgroundColor: it.bg }]}>
        <Text style={s.ico}>{it.ico}</Text>
        <Text style={s.seaPill}>{seaLabel}</Text>
        <Text style={s.mealPill}>{mealLabel}</Text>
      </View>
      <View style={s.rBody}>
        <View style={s.rowBet}>
          <View style={{ flex: 1 }}>
            {it.hits > 0 ? <Text style={s.gBadge}>{t.inPantry} ({it.hits})</Text> : null}
            {it.restOnly ? (
              <Text style={[s.gBadge, { backgroundColor: '#ECFDF5', color: '#047857', borderColor: '#6EE7B7', borderWidth: 1 }]}>
                🥗 {lang === 'de' ? 'Ideal für Ruhetage' : lang === 'fr' ? 'Idéal jour de repos' : lang === 'en' ? 'Rest-day bowl' : 'Insalatona • Giorno di riposo'}
              </Text>
            ) : null}
            {isPeriWorkout ? <Text style={s.badge}>{t.periBadge}</Text> : null}
            <Text style={s.rTitle}>{trRec.title}</Text>
          </View>
          <TouchableOpacity onPress={onToggleFav} style={{ paddingLeft: 8 }}>
            <Text style={{ fontSize: 22 }}>{isFav ? '❤️' : '🤍'}</Text>
          </TouchableOpacity>
        </View>
        {showMacro ? (
          <Text style={s.rTag}>~{it.kcal} kcal • {macroLetters(lang).p}: {it.totP}g | {macroLetters(lang).f}: {it.totF}g | {macroLetters(lang).c}: {it.totC}g</Text>
        ) : null}
        <Text style={s.bold}>{t.prepTitle}</Text>
        <Text style={[s.txt, { marginBottom: 6 }]}>
          <Text style={s.bTxt}>{t.useWord} </Text>{dosi.join(', ')}.
        </Text>
        {it.veggiesOmitted ? (
          <Text style={{ fontSize: 11, color: '#92400E', backgroundColor: '#FEF3C7', paddingHorizontal: 7, paddingVertical: 4, borderRadius: 6, marginBottom: 6, fontWeight: '600' }}>
            {lang === 'de'
              ? '🌿 Gemüsebeilage automatisch weggelassen (Peri-Workout / hohe Kohlenhydrate).'
              : lang === 'fr'
              ? '🌿 Légumes d’accompagnement retirés automatiquement (péri-workout / charge glucidique).'
              : lang === 'en'
              ? '🌿 Vegetable side omitted automatically (peri-workout / high-carb meal).'
              : '🌿 Verdure omesse automaticamente per digeribilità (pasto peri-workout / 2 g/kg carbo).'}
          </Text>
        ) : null}
        <Text style={s.txt}>{trRec.steps}</Text>
        {canAdd ? (
          <TouchableOpacity style={[s.sBtn, isAdded && s.sBtnOk]} onPress={onAdd}>
            <Text style={s.sBtnTxt}>
              {isAdded ? `${t.addedMenuBtn} (${dayLabel})` : `${t.addMenuBtn} (${dayLabel})`}
            </Text>
          </TouchableOpacity>
        ) : null}
        {onToggleConsumed ? (
          <TouchableOpacity
            style={{
              marginTop: 6,
              paddingVertical: 7,
              paddingHorizontal: 10,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: isConsumed ? '#16A34A' : '#86EFAC',
              backgroundColor: isConsumed ? '#DCFCE7' : '#F0FDF4',
              alignItems: 'center',
            }}
            onPress={() => onToggleConsumed({ ...it, title: trRec.title, ingredientsLabel: dosi.join(', ') })}
          >
            <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: isConsumed ? '#166534' : '#15803D' }}>
              {isConsumed
                ? (lang === 'de' ? '☑️ Heute gegessen (in Tagebuch & Teller)' : lang === 'fr' ? '☑️ Mangée aujourd’hui (Journal & Assiette)' : lang === 'en' ? '☑️ Eaten today (in Diary & Plate)' : '☑️ Ho mangiato questa ricetta (sincronizzata)')
                : (lang === 'de' ? '🍽️ Als gegessen markieren' : lang === 'fr' ? '🍽️ J’ai mangé cette recette' : lang === 'en' ? '🍽️ I ate this recipe' : '🍽️ Ho mangiato questa ricetta')}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

export function WeightTab({ paziente, pesoOggi, setPesoOggi, handleSaveWeight, onDeleteWeight, pesoMsg, lang = 'it' }) {
  const t = UI[lang] || UI.it;
  const startW = parseFloat(String(paziente?.peso_visita || '0').replace(',', '.')) || 0;
  const diary = paziente?.diario_peso || [];
  const lastW = diary.length > 0 ? Number(diary.at(-1).peso) : null;
  const diffW = lastW !== null && startW > 0 ? (lastW - startW).toFixed(1) : null;

  return (
    <View>
      <Text style={s.sec}>{t.weightTitle || '⚖️ Monitoraggio Peso Corporeo'}</Text>
      <View style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 10, padding: 10, marginBottom: 10 }}>
        <Text style={{ fontSize: 11.5, color: '#1E3A8A', fontWeight: '600', lineHeight: 16 }}>
          ⏰{' '}
          {lang === 'de'
            ? 'Tipp: Wiege dich immer morgens nüchtern nach dem Toilettengang, leicht bekleidet oder unbekleidet und vor dem Frühstück.'
            : lang === 'fr'
            ? 'Conseil : pesez-vous le matin à jeun après être allé aux toilettes, avant de boire ou manger, pour des données fiables.'
            : lang === 'en'
            ? 'Tip: always weigh yourself in the morning fasted, after using the bathroom and before breakfast, for consistent tracking.'
            : 'Consiglio: pesati sempre al mattino a digiuno dopo essere andato in bagno, prima di bere o fare colazione, per un dato reale e confrontabile.'}
        </Text>
      </View>
      <View style={s.card}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <TextInput
            style={[s.inp, { flex: 1, height: 44, paddingVertical: 0, paddingHorizontal: 12, outlineStyle: 'none' }]}
            inputMode="decimal"
            placeholder="es. 71.5"
            value={pesoOggi}
            onChangeText={setPesoOggi}
            onSubmitEditing={handleSaveWeight}
            returnKeyType="done"
          />
          <TouchableOpacity
            style={[s.btn, { marginTop: 0, height: 44, paddingHorizontal: 20, justifyContent: 'center', alignItems: 'center', flexShrink: 0 }]}
            onPress={handleSaveWeight}
          >
            <Text style={s.btnTxt}>{t.saveBtn || 'Salva'}</Text>
          </TouchableOpacity>
        </View>
        {pesoMsg ? <Text style={{ color: pesoMsg.includes('⚠️') ? '#DC2626' : '#15803D', fontWeight: 'bold', marginTop: 6, textAlign: 'center' }}>{pesoMsg}</Text> : null}
      </View>
      <View style={s.card}>
        <View style={s.rowBet}>
          <Text style={s.bold}>{t.historyLbl}</Text>
          {diffW !== null ? (
            <Text style={{ fontWeight: 'bold', color: LIME_TEXT, fontSize: 12 }}>
              Start: {startW} kg ({Number(diffW) > 0 ? `+${diffW}` : diffW} kg)
            </Text>
          ) : null}
        </View>
        {diary.length === 0 ? (
          <Text style={s.txt}>{t.noWeights}</Text>
        ) : (
          diary.slice().reverse().map((item, idx) => {
            const pct = startW > 0 ? Math.max(20, Math.min(100, Math.round((Number(item.peso) / (startW * 1.15)) * 100))) : 60;
            return (
              <View key={idx} style={{ marginTop: 6 }}>
                <View style={s.rowBet}>
                  <Text style={s.txt}>📅 {item.data}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={s.bTxt}>{item.peso} kg</Text>
                    {onDeleteWeight ? (
                      <TouchableOpacity
                        onPress={() => {
                          const wTitle = t?.confirmDeleteWeightTitle || 'Elimina pesata';
                          const wMsg = t?.confirmDeleteWeightMsg || 'Vuoi eliminare questa pesata dallo storico?';
                          confirmAction({
                            title: wTitle,
                            message: `${wMsg}\n(${item.data} • ${item.peso} kg)`,
                            confirmText: t?.deleteBtn || 'Elimina',
                            cancelText: t?.confirmCancelBtn || 'Annulla',
                            onConfirm: () => onDeleteWeight(item.data),
                          });
                        }}
                        style={{ marginLeft: 10, paddingHorizontal: 6, paddingVertical: 2 }}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Text style={{ color: '#94A3B8', fontSize: 13, fontWeight: 'bold' }}>✕</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
                <View style={{ height: 6, backgroundColor: '#EDF2F7', borderRadius: 4, overflow: 'hidden' }}>
                  <View style={{ width: `${pct}%`, height: '100%', backgroundColor: LIME_DARK }} />
                </View>
              </View>
            );
          })
        )}
      </View>
    </View>
  );
}

export function PrefsTab({ season, setSeason, flt, setFlt, bad, setBad, lang = 'it' }) {
  const t = UI[lang] || UI.it;
  return (
    <View>
      <Text style={s.sec}>{t.prefsTitle}</Text>
      <View style={s.card}>
        <Text style={s.lbl}>{t.seasonLbl}</Text>
        <View style={s.chips}>
          {M.SEASONS.map(([k]) => (
            <TouchableOpacity key={k} style={[s.chip, season === k && s.chipAct]} onPress={() => setSeason(k)}>
              <Text style={[s.cTxt, season === k && s.cTxtAct]}>{t.seasons[k]}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={s.lbl}>{t.fltLbl}</Text>
        <View style={s.chips}>
          {M.FILTERS.map(([k]) => (
            <TouchableOpacity key={k} style={[s.chip, flt.includes(k) && s.chipAct]} onPress={() => setFlt((p) => (p.includes(k) ? p.filter((i) => i !== k) : [...p, k]))}>
              <Text style={[s.cTxt, flt.includes(k) && s.cTxtAct]}>{t.filters[k]}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={s.lbl}>{t.badLbl}</Text>
        <TextInput style={s.tInp} placeholder={t.badPh} value={bad} onChangeText={setBad} />
      </View>
    </View>
  );
}

export function FavsTab({
  recipes,
  favs,
  setFavs,
  meal,
  setMeal,
  daily,
  shopDay,
  weekPlan,
  setWeekPlan,
  flt,
  bad = '',
  showMacro,
  lang = 'it',
}) {
  const t = UI[lang] || UI.it;
  const curTarget = daily?.mealTargets?.[meal] || { c: 50, p: 30, f: 15 };
  const favRecipes = useMemo(() => {
    return (recipes || [])
      .filter((r) => (favs || []).includes(r.id))
      .map((r) => {
        const compatible = M.isRecipeCompatible(r, flt, bad);
        const omitV = M.shouldOmitPeriVeggies(curTarget, daily?.peso);
        return {
          ...M.calcOne(r, curTarget.c, curTarget.p, curTarget.f, omitV),
          _isCompatible: compatible,
        };
      });
  }, [recipes, favs, curTarget.c, curTarget.p, curTarget.f, curTarget.isPeriWorkout, daily?.peso, flt, bad]);

  const warningText =
    t.favIncompatibleWarning ||
    '⚠️ Non più compatibile con le intolleranze o gli alimenti esclusi impostati.';

  return (
    <View>
      <Text style={s.sec}>{t.favTitle}</Text>
      <View style={s.row}>
        {M.MEALS.map((m) => (
          <TouchableOpacity key={m} style={[s.mBtn, meal === m && s.mAct]} onPress={() => setMeal(m)}>
            <Text style={[s.mTxt, meal === m && s.mTxtAct]}>{t.meals[m] || m}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {favRecipes.length === 0 ? (
        <View style={s.card}>
          <Text style={s.txt}>{t.favEmpty}</Text>
        </View>
      ) : (
        favRecipes.map((it) => (
          <View key={it.id} style={{ marginBottom: 8 }}>
            {!it._isCompatible ? (
              <View
                style={[
                  s.wBox,
                  {
                    backgroundColor: '#FFF5F5',
                    borderColor: '#E53E3E',
                    marginBottom: 6,
                  },
                ]}
              >
                <Text style={[s.txt, { color: '#9B2C2C', fontWeight: 'bold' }]}>{warningText}</Text>
              </View>
            ) : null}
            <RecipeCard
              it={it}
              isBest={false}
              isPeriWorkout={curTarget.isPeriWorkout}
              isAdded={weekPlan[shopDay]?.[meal]?.id === it.id}
              isFav={true}
              shopDay={shopDay}
              flt={flt}
              showMacro={showMacro}
              lang={lang}
              canAdd={it._isCompatible}
              onToggleFav={() => setFavs((p) => p.filter((x) => x !== it.id))}
              onAdd={() => {
                if (!it._isCompatible) return;
                setWeekPlan((p) => ({ ...p, [shopDay]: { ...p[shopDay], [meal]: it } }));
              }}
            />
          </View>
        ))
      )}
    </View>
  );
}

// ─── PANNELLO INTEGRATORI (3 PROFILI) ─────────────────────────────────────────
export function SupplementsPanel({ paziente, daily, lang = 'it' }) {
  const t = UI[lang] || UI.it;
  const [open, setOpen] = useState(false);
  const norm = M.normalizePaziente(paziente);
  const nomePaziente = [norm.anagrafica?.nome, norm.anagrafica?.cognome].filter(Boolean).join(' ') || (norm.anagrafica?.nome || '').trim();
  const integratori = norm.integratori || [];
  const metodo = norm.metodo;

  if (integratori.length === 0) {
    return null;
  }

  const getMomentoLabel = (id) => {
    if (lang === 'fr') {
      const frMap = {
        colazione: '🌅 Matin / Petit-déjeuner',
        pranzo: '🕛 Déjeuner',
        merenda: '🍎 Collation',
        cena: '🌙 Soir / Dîner',
        notte: '🛌 Avant de dormir (Coucher)',
        dopo_allenamento: '🥤 Après l’entraînement',
        post_wo: '🥤 Post-Workout (Récupération immédiate)',
        post_workout: '🥤 Post-Workout (Récupération immédiate)',
        pre_wo: '⚡ Pré-Workout (30 min avant)',
        pre_workout: '⚡ Pré-Workout (30 min avant)',
        intra_wo: '🚴 Intra-Workout (dans la gourde)',
        intra_workout: '🚴 Intra-Workout (dans la gourde)',
        tutti: '🌍 À tout moment de la journée',
      };
      if (frMap[id]) return frMap[id];
    } else if (lang === 'de') {
      const deMap = {
        colazione: '🌅 Morgens / Frühstück',
        pranzo: '🕛 Mittagessen',
        merenda: '🍎 Snack',
        cena: '🌙 Abends / Abendessen',
        notte: '🛌 Vor dem Schlafen',
        dopo_allenamento: '🥤 Nach dem Training',
        post_wo: '🥤 Post-Workout (Sofortige Regeneration)',
        post_workout: '🥤 Post-Workout (Sofortige Regeneration)',
        pre_wo: '⚡ Pre-Workout (30 Min. vorher)',
        pre_workout: '⚡ Pre-Workout (30 Min. vorher)',
        intra_wo: '🚴 Intra-Workout (in der Trinkflasche)',
        intra_workout: '🚴 Intra-Workout (in der Trinkflasche)',
        tutti: '🌍 Jederzeit über den Tag',
      };
      if (deMap[id]) return deMap[id];
    } else if (lang === 'en') {
      const enMap = {
        colazione: '🌅 Morning / Breakfast',
        pranzo: '🕛 Lunch',
        merenda: '🍎 Snack',
        cena: '🌙 Evening / Dinner',
        notte: '🛌 Before bed',
        dopo_allenamento: '🥤 After workout',
        post_wo: '🥤 Post-Workout (Immediate recovery)',
        post_workout: '🥤 Post-Workout (Immediate recovery)',
        pre_wo: '⚡ Pre-Workout (30 min before)',
        pre_workout: '⚡ Pre-Workout (30 min before)',
        intra_wo: '🚴 Intra-Workout (in bottle)',
        intra_workout: '🚴 Intra-Workout (in bottle)',
        tutti: '🌍 Anytime',
      };
      if (enMap[id]) return enMap[id];
    }
    const found = M.MOMENTI_INTEGRATORI.find((m) => (Array.isArray(m) ? m[0] === id : m.id === id));
    if (found) return Array.isArray(found) ? found[1] : (found.label || id);
    if (id === 'dopo_allenamento' || id === 'post_wo' || id === 'post_workout') return '🥤 Dopo Allenamento';
    if (id === 'pre_wo' || id === 'pre_workout') return '⚡ Pre-Workout';
    if (id === 'intra_wo' || id === 'intra_workout') return '🚴 Intra-Workout';
    return id;
  };

  const renderItem = (it) => (
    <View
      key={it.id}
      style={{
        backgroundColor: '#F8FAFC',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: 8,
        padding: 10,
        marginBottom: 8,
      }}
    >
      <View style={s.rowBet}>
        <Text style={[s.bold, { fontSize: 14, color: '#0F172A' }]}>{it.nome}</Text>
        <Text
          style={{
            fontSize: 12,
            fontWeight: 'bold',
            color: '#3F6212',
            backgroundColor: '#F7FEE7',
            paddingHorizontal: 8,
            paddingVertical: 2,
            borderRadius: 6,
            borderWidth: 1,
            borderColor: '#A3E635',
          }}
        >
          {it.dosaggio}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
        <Text style={{ fontSize: 11, color: '#475569', fontWeight: '600' }}>
          ⏱️ {getMomentoLabel(it.momento)}
        </Text>
      </View>
      {it.note ? (
        <Text style={[s.txt, { fontSize: 12, fontStyle: 'italic', marginTop: 4, color: '#64748B' }]}>
          💡 {it.note}
        </Text>
      ) : null}
    </View>
  );

  // 1. BENESSERE: Lista unica e lineare con momento preferito (richiudibile)
  if (metodo === 'BENESSERE') {
    return (
      <View style={s.card}>
        <TouchableOpacity onPress={() => setOpen(!open)} activeOpacity={0.75} style={s.rowBet}>
          <Text style={s.bold}>{t.supplementsTitle || '💊 Protocollo Integrazione'} ({integratori.length})</Text>
          <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#475569' }}>
            {open ? (lang === 'de' ? '▴ Ausblenden' : lang === 'fr' ? '▴ Masquer' : lang === 'en' ? '▴ Hide' : '▴ Nascondi') : (lang === 'de' ? '▾ Anzeigen' : lang === 'fr' ? '▾ Voir' : lang === 'en' ? '▾ View' : '▾ Vedi')}
          </Text>
        </TouchableOpacity>
        {open ? (
          <View style={{ marginTop: 10 }}>
            <Text style={[s.hint, { marginBottom: 8 }]}>
              {lang === 'de' ? 'Über den Tag einzunehmende Supplemente:' : lang === 'fr' ? 'Compléments à prendre au cours de la journée :' : lang === 'en' ? 'Supplements to take throughout the day:' : 'Integratori da assumere durante la giornata:'}
            </Text>
            {integratori.map(renderItem)}
          </View>
        ) : null}
      </View>
    );
  }

  // 2. FITNESS: 2 sezioni (richiudibile)
  if (metodo === 'FITNESS') {
    const sportKeys = ['solo_sport', 'pre_workout', 'pre_wo', 'intra_workout', 'intra_wo', 'post_workout', 'post_wo', 'dopo_allenamento'];
    const quotidiani = integratori.filter((it) => !sportKeys.includes(it.momento));
    const sportivi = integratori.filter((it) => sportKeys.includes(it.momento));

    return (
      <View style={s.card}>
        <TouchableOpacity onPress={() => setOpen(!open)} activeOpacity={0.75} style={s.rowBet}>
          <Text style={s.bold}>{t.supplementsTitle || '💊 Protocollo Integrazione'} ({integratori.length})</Text>
          <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#475569' }}>
            {open ? (lang === 'de' ? '▴ Ausblenden' : lang === 'fr' ? '▴ Masquer' : lang === 'en' ? '▴ Hide' : '▴ Nascondi') : (lang === 'de' ? '▾ Anzeigen' : lang === 'fr' ? '▾ Voir' : lang === 'en' ? '▾ View' : '▾ Vedi')}
          </Text>
        </TouchableOpacity>
        {open ? (
          <View style={{ marginTop: 10 }}>
            <Text style={[s.bold, { color: '#0F172A', marginBottom: 6 }]}>
              {lang === 'de' ? '1. Täglich (Basis-Routine):' : lang === 'fr' ? '1. Tous les jours (Base quotidienne) :' : lang === 'en' ? '1. Daily routine:' : '1. Tutti i giorni (Base quotidiana):'}
            </Text>
            {quotidiani.length > 0 ? (
              quotidiani.map(renderItem)
            ) : (
              <Text style={[s.txt, { marginBottom: 8, fontStyle: 'italic' }]}>{lang === 'de' ? 'Keine täglichen Basis-Supplemente.' : lang === 'fr' ? 'Aucun complément quotidien fixe.' : lang === 'en' ? 'No daily routine supplements.' : 'Nessun integratore quotidiano fisso.'}</Text>
            )}

            <Text style={[s.bold, { color: '#4D7C0F', marginTop: 10, marginBottom: 6 }]}>
              {lang === 'de' ? '2. Nur an Trainingstagen (Pre / Intra / Post):' : lang === 'fr' ? '2. Uniquement les jours de sport (Pré / Intra / Post) :' : lang === 'en' ? '2. Workout days only (Pre / Intra / Post):' : '2. Solo nei giorni di sport (Pre / Intra / Post):'}
            </Text>
            {sportivi.length > 0 ? (
              sportivi.map(renderItem)
            ) : (
              <Text style={[s.txt, { fontStyle: 'italic' }]}>{lang === 'de' ? 'Keine speziellen Trainings-Supplemente.' : lang === 'fr' ? 'Aucun complément spécifique pour le sport.' : lang === 'en' ? 'No workout-specific supplements.' : 'Nessun integratore specifico per lo sport.'}</Text>
            )}
          </View>
        ) : null}
      </View>
    );
  }

  // 3. ATLETA: 4 sezioni per timing (richiudibile)
  const isPre = (m) => m === 'pre_workout' || m === 'pre_wo';
  const isIntra = (m) => m === 'intra_workout' || m === 'intra_wo';
  const isPost = (m) => m === 'post_workout' || m === 'post_wo' || m === 'dopo_allenamento';

  const preList = integratori.filter((it) => isPre(it.momento));
  const intraList = integratori.filter((it) => isIntra(it.momento));
  const postList = integratori.filter((it) => isPost(it.momento));
  const altriList = integratori.filter(
    (it) => !isPre(it.momento) && !isIntra(it.momento) && !isPost(it.momento)
  );

  return (
    <View style={s.card}>
      <TouchableOpacity onPress={() => setOpen(!open)} activeOpacity={0.75} style={s.rowBet}>
        <Text style={s.bold}>{t.supplementsTitle || '💊 Protocollo Integrazione'} ({integratori.length})</Text>
        <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#475569' }}>
          {open ? (lang === 'de' ? '▴ Ausblenden' : lang === 'fr' ? '▴ Masquer' : lang === 'en' ? '▴ Hide' : '▴ Nascondi') : (lang === 'de' ? '▾ Anzeigen' : lang === 'fr' ? '▾ Voir' : lang === 'en' ? '▾ View' : '▾ Vedi')}
        </Text>
      </TouchableOpacity>

      {open ? (
        <View style={{ marginTop: 10 }}>
          {preList.length > 0 ? (
            <View style={{ marginBottom: 8 }}>
              <Text style={[s.bold, { color: '#B45309', marginBottom: 4 }]}>{lang === 'de' ? 'Pre-Workout (30–45 Min. vorher):' : lang === 'fr' ? 'Pré-Workout (30-45 min avant) :' : lang === 'en' ? 'Pre-Workout (30-45 min before):' : 'Pre-Workout (30-45 min prima):'}</Text>
              {preList.map(renderItem)}
            </View>
          ) : null}

          {intraList.length > 0 ? (
            <View style={{ marginBottom: 8 }}>
              <Text style={[s.bold, { color: '#0F172A', marginBottom: 4 }]}>{lang === 'de' ? 'Intra-Workout (während des Trainings):' : lang === 'fr' ? 'Intra-Workout (pendant l’entraînement) :' : lang === 'en' ? 'Intra-Workout (during workout):' : 'Intra-Workout (durante l’allenamento):'}</Text>
              {intraList.map(renderItem)}
            </View>
          ) : null}

          {postList.length > 0 ? (
            <View style={{ marginBottom: 8 }}>
              <Text style={[s.bold, { color: '#166534', marginBottom: 4 }]}>{lang === 'de' ? 'Post-Workout / Sofortige Regeneration:' : lang === 'fr' ? 'Post-Workout / Récupération immédiate :' : lang === 'en' ? 'Post-Workout / Immediate Recovery:' : 'Post-Workout / Recupero Immediato:'}</Text>
              {postList.map(renderItem)}
            </View>
          ) : null}

          {altriList.length > 0 ? (
            <View style={{ marginBottom: 4 }}>
              <Text style={[s.bold, { color: '#475569', marginBottom: 4 }]}>{lang === 'de' ? 'Weitere Tageszeiten:' : lang === 'fr' ? 'Autres moments de la journée :' : lang === 'en' ? 'Other times of day:' : 'Altri momenti della giornata:'}</Text>
              {altriList.map(renderItem)}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

// ─── PERI-WORKOUT CARD PER ATLETA E FITNESS ─────────────────────────────────
export function PeriWorkoutCard({
  daily,
  lang = 'it',
  allowSelfRecovery = false,
  customRecovery = null,
  onChangeCustomRecovery = null,
  allowCustomIntra = false,
  customIntraC = null,
  onChangeCustomIntra = null,
}) {
  const t = UI[lang] || UI.it;
  const ml = macroLetters(lang);
  const [editingRec, setEditingRec] = useState(false);
  if (!daily || (daily.metodo !== 'ATLETA' && daily.metodo !== 'FITNESS') || !daily.hasWorkout) return null;

  const hasIntra = Boolean(daily.intraC > 0 || daily.intraNome || allowCustomIntra);
  const hasRecovery = Boolean(daily.postC > 0 || daily.postP > 0 || daily.postNome || allowSelfRecovery);
  const effIntraC = (allowCustomIntra && customIntraC !== null && customIntraC !== undefined && customIntraC !== '')
    ? Math.max(0, Math.min(600, parseInt(customIntraC, 10) || 0))
    : (daily.intraC || 0);

  if (!hasIntra && !hasRecovery) return null;

  const hasWo2 = Boolean(daily.hasWorkout2);
  const post1P = daily.post1?.p ?? daily.postP ?? 0;
  const post1C = daily.post1?.c ?? daily.postC ?? 0;
  const post1F = daily.post1?.f ?? daily.postF ?? 0;
  const post2P = daily.post2?.p || 0;
  const post2C = daily.post2?.c || 0;
  const post2F = daily.post2?.f || 0;
  const hasPost2 = hasWo2 && (post2P + post2C + post2F > 0);
  const hasIntra2 = hasWo2 && (daily.intra2?.c || 0) > 0;

  const slotLabels = daily.metodo === 'FITNESS' && Array.isArray(daily.slots)
    ? daily.slots.map((sl) => t.slots?.[sl] || sl).filter(Boolean)
    : [];
  const slot1Lbl = slotLabels[0] || '';
  const slot2Lbl = slotLabels[1] || '';

  const carbsLabel = lang === 'de' ? 'Kohlenhydrate' : lang === 'fr' ? 'Glucides' : lang === 'en' ? 'Carbs' : 'Carbo';
  const wo1Fallback = lang === 'de' ? '1. Training' : lang === 'fr' ? '1re séance' : lang === 'en' ? '1st Workout' : '1° Allenamento';
  const wo2Fallback = lang === 'de' ? '2. Training' : lang === 'fr' ? '2e séance' : lang === 'en' ? '2nd Workout' : '2° Allenamento';
  const wo1Title = (daily.wo1Nome && String(daily.wo1Nome).trim()) ? String(daily.wo1Nome).trim() : wo1Fallback;
  const wo2Title = (daily.wo2Nome && String(daily.wo2Nome).trim()) ? String(daily.wo2Nome).trim() : wo2Fallback;
  const hasCustomWo1 = Boolean(daily.wo1Nome && String(daily.wo1Nome).trim());

  return (
    <View
      style={[
        s.wBox,
        {
          backgroundColor: '#F0FDF4',
          borderColor: '#16A34A',
          borderLeftWidth: 4,
          marginBottom: 12,
        },
      ]}
    >
      <Text style={[s.wTit, { color: '#166534', fontSize: 15 }]}>
        {lang === 'de' ? '⚡ Peri-Workout-Strategie' : lang === 'fr' ? '⚡ Stratégie Péri-Workout' : lang === 'en' ? '⚡ Peri-Workout Strategy' : '⚡ Strategia Peri-Workout'}
      </Text>
      <Text style={[s.wSub, { color: '#15803D', marginBottom: 8 }]}>
        {slotLabels.length > 1
          ? (lang === 'de'
              ? `2 Trainingszeiten aktiv (${slotLabels.join(' + ')}): Die Mahlzeiten rund um beide Einheiten werden mit Kohlenhydraten unterstützt.`
              : lang === 'fr'
              ? `2 créneaux actifs (${slotLabels.join(' + ')}) : les repas autour des deux séances sont enrichis en glucides.`
              : lang === 'en'
              ? `2 workout times active (${slotLabels.join(' + ')}): meals around both sessions are boosted with carbs.`
              : `2 allenamenti oggi (${slotLabels.join(' + ')}): i pasti vicino a entrambe le sedute sono potenziati con più carboidrati.`)
          : (lang === 'de'
              ? 'Abgestimmt auf maximale Leistungsfähigkeit und schnelle Muskelregeneration.'
              : lang === 'fr'
              ? 'Calibré pour soutenir la performance et optimiser la récupération musculaire.'
              : lang === 'en'
              ? 'Calibrated to support performance and optimize muscle recovery.'
              : 'Calibrato per sostenere la performance e ottimizzare il recupero muscolare.')}
      </Text>

      {hasIntra ? (
        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderWidth: 1,
            borderColor: '#BBF7D0',
            borderRadius: 8,
            padding: 10,
            marginBottom: 8,
          }}
        >
          <View style={s.rowBet}>
            <Text style={[s.bold, { color: '#15803D', flex: 1, marginRight: 8 }]}>
              {!hasIntra2 && hasCustomWo1
                ? `🍶 Intra — ${wo1Title}`
                : (t.intraTitle || '🍶 Intra-Workout (in borraccia)')}
            </Text>
            <Text style={{ fontWeight: 'bold', color: '#166534', fontSize: 13 }}>
              {hasIntra2 ? `Tot ${effIntraC}g ${carbsLabel}` : `${effIntraC}g ${carbsLabel}`}
            </Text>
          </View>
          {hasIntra2 ? (
            <View style={{ marginTop: 6, gap: 5 }}>
              <View style={{ backgroundColor: '#F8FAFC', borderRadius: 6, padding: 7, borderWidth: 1, borderColor: '#E2E8F0' }}>
                <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#0F172A' }}>
                  🚴 {wo1Title}{slot1Lbl ? ` (${slot1Lbl})` : ''}: {daily.intra1?.c || 0}g {carbsLabel}
                </Text>
                <Text style={{ fontSize: 11.5, color: '#334155', marginTop: 1 }}>
                  {daily.intra1?.nome || 'Maltodestrine / Gel'} ({daily.intra1?.ore ?? daily.curAthleteDay?.intra?.ore ?? daily.intraOre ?? 0}h @ {daily.intra1?.gh ?? daily.curAthleteDay?.intra?.gh_carbo ?? daily.intraGh ?? 0}g/h)
                </Text>
              </View>
              <View style={{ backgroundColor: '#F8FAFC', borderRadius: 6, padding: 7, borderWidth: 1, borderColor: '#E2E8F0' }}>
                <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#0F172A' }}>
                  🏃‍♂️ {wo2Title}{slot2Lbl ? ` (${slot2Lbl})` : ''}: {daily.intra2?.c || 0}g {carbsLabel}
                </Text>
                <Text style={{ fontSize: 11.5, color: '#334155', marginTop: 1 }}>
                  {daily.intra2?.nome || 'Gel / Maltodestrine'} ({daily.intra2?.ore ?? daily.curAthleteDay?.intra2?.ore ?? 0}h @ {daily.intra2?.gh ?? daily.curAthleteDay?.intra2?.gh_carbo ?? 0}g/h)
                </Text>
              </View>
            </View>
          ) : (
            <View>
              <Text style={[s.txt, { fontSize: 12, marginTop: 2 }]}>
                {daily.intra1?.nome || daily.intraNome || 'Maltodestrine / Gel'} {lang === 'de' ? 'in Wasser in der Trinkflasche aufgelöst' : lang === 'fr' ? 'dissous dans la gourde avec de l’eau' : lang === 'en' ? 'dissolved in water bottle' : 'sciolti in borraccia con acqua'} ({daily.intra1?.ore ?? daily.curAthleteDay?.intra?.ore ?? daily.intraOre ?? 2}h @ {daily.intra1?.gh ?? daily.curAthleteDay?.intra?.gh_carbo ?? daily.intraGh ?? 60}g/h).
              </Text>
              {slotLabels.length > 1 ? (
                <Text style={{ fontSize: 11, color: '#B45309', fontWeight: '600', marginTop: 4 }}>
                  {lang === 'de'
                    ? '📌 Bei 2 Einheiten während der längeren/intensiveren Einheit einnehmen.'
                    : lang === 'fr'
                    ? '📌 Avec 2 séances, à utiliser pendant la séance principale ou la plus longue.'
                    : lang === 'en'
                    ? '📌 With 2 sessions, use during your main or longer workout.'
                    : '📌 Con 2 sedute nella giornata, usalo durante l’allenamento principale o più lungo.'}
                </Text>
              ) : null}
            </View>
          )}
          {allowCustomIntra && onChangeCustomIntra ? (
            <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderColor: '#DCFCE7', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#15803D', flex: 1 }}>
                {lang === 'de' ? '✏️ Tatsächliche Kohlenhydrate (g):' : lang === 'fr' ? '✏️ Glucides réels (g) :' : lang === 'en' ? '✏️ Actual carbs (g):' : '✏️ Grammi carbo effettivi:'}
              </Text>
              <TextInput
                nativeID="peri-card-intra-carbs"
                keyboardType="numeric"
                value={customIntraC !== null && customIntraC !== undefined ? String(customIntraC) : String(daily.intraC || 0)}
                onChangeText={(v) => {
                  const digits = String(v).replace(/[^0-9]/g, '');
                  onChangeCustomIntra(digits === '' ? '' : String(Math.max(0, Math.min(600, parseInt(digits, 10) || 0))));
                }}
                style={{
                  width: 66,
                  backgroundColor: '#F8FAFC',
                  borderWidth: 1,
                  borderColor: '#86EFAC',
                  borderRadius: 6,
                  paddingVertical: 4,
                  paddingHorizontal: 6,
                  fontSize: 13,
                  fontWeight: 'bold',
                  color: '#0F172A',
                  textAlign: 'center',
                }}
              />
              {customIntraC !== null && customIntraC !== undefined ? (
                <TouchableOpacity
                  onPress={() => onChangeCustomIntra(null)}
                  style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: '#E2E8F0' }}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#334155' }}>
                    ↺ {lang === 'de' ? 'Plan' : lang === 'fr' ? 'Plan' : lang === 'en' ? 'Plan' : 'Piano'} ({daily.intraC || 0}g)
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}

      {hasRecovery ? (
        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderWidth: 1,
            borderColor: '#BBF7D0',
            borderRadius: 8,
            padding: 10,
          }}
        >
          <View style={s.rowBet}>
            <Text style={[s.bold, { color: '#15803D', flex: 1, marginRight: 8 }]}>
              {!hasPost2 && hasCustomWo1
                ? `🥤 Recovery — ${wo1Title}`
                : (t.recoveryTitle || '🥤 Post-Workout Immediato (Recovery Shake)')}
            </Text>
            <Text style={{ fontWeight: 'bold', color: '#166534', fontSize: 13 }}>
              {hasPost2 ? 'Tot ' : ''}{ml.p}: {daily.postP}g | {ml.c}: {daily.postC}g{daily.postF > 0 ? ` | ${ml.f}: ${daily.postF}g` : ''}
            </Text>
          </View>
          {hasPost2 ? (
            <View style={{ marginTop: 6, gap: 5 }}>
              <View style={{ backgroundColor: '#F8FAFC', borderRadius: 6, padding: 7, borderWidth: 1, borderColor: '#E2E8F0' }}>
                <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#166534' }}>
                  🥤 {wo1Title}{slot1Lbl ? ` (${slot1Lbl})` : ''}: {ml.p} {post1P}g | {ml.c} {post1C}g{post1F > 0 ? ` | ${ml.f} ${post1F}g` : ''}
                </Text>
                <Text style={{ fontSize: 11.5, color: '#334155', marginTop: 1 }}>
                  {daily.post1?.nome || 'Recovery Shake'}: {lang === 'de' ? `innerhalb von 30 Min. nach ${wo1Title}.` : lang === 'fr' ? `dans les 30 min après ${wo1Title}.` : lang === 'en' ? `within 30 min after ${wo1Title}.` : `entro 30 min dal termine di ${wo1Title}.`}
                </Text>
              </View>
              <View style={{ backgroundColor: '#F8FAFC', borderRadius: 6, padding: 7, borderWidth: 1, borderColor: '#E2E8F0' }}>
                <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#166534' }}>
                  🥤 {wo2Title}{slot2Lbl ? ` (${slot2Lbl})` : ''}: {ml.p} {post2P}g | {ml.c} {post2C}g{post2F > 0 ? ` | ${ml.f} ${post2F}g` : ''}
                </Text>
                <Text style={{ fontSize: 11.5, color: '#334155', marginTop: 1 }}>
                  {daily.post2?.nome || 'Recovery Shake 2'}: {lang === 'de' ? `innerhalb von 30 Min. nach ${wo2Title}.` : lang === 'fr' ? `dans les 30 min après ${wo2Title}.` : lang === 'en' ? `within 30 min after ${wo2Title}.` : `entro 30 min dal termine di ${wo2Title}.`}
                </Text>
              </View>
            </View>
          ) : (
            <View>
              <Text style={[s.txt, { fontSize: 12, marginTop: 2 }]}>
                {daily.post1?.nome || daily.postNome || 'Recovery Shake'}: {lang === 'de' ? 'innerhalb von 30 Minuten nach Trainingsende einnehmen.' : lang === 'fr' ? 'à consommer dans les 30 minutes suivant l’entraînement.' : lang === 'en' ? 'consume within 30 minutes of finishing workout.' : 'assumere entro 30 minuti dal termine dell’allenamento.'}
              </Text>
              {slotLabels.length > 1 ? (
                <Text style={{ fontSize: 11, color: '#15803D', fontWeight: '600', marginTop: 4 }}>
                  {lang === 'de'
                    ? '📌 Bei 2 Einheiten nach der intensiveren Einheit (oder vor dem nächsten Training) einnehmen.'
                    : lang === 'fr'
                    ? '📌 Avec 2 séances, à prendre après la séance la plus intense (ou entre les deux séances).'
                    : lang === 'en'
                    ? '📌 With 2 sessions, take after the harder workout (or between sessions).'
                    : '📌 Con 2 sedute oggi, assumilo dopo l’allenamento più intenso (o tra le due sedute per velocizzare il recupero).'}
                </Text>
              ) : null}
            </View>
          )}

          {allowSelfRecovery && onChangeCustomRecovery ? (
            <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderColor: '#DCFCE7' }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <TouchableOpacity onPress={() => setEditingRec(!editingRec)} activeOpacity={0.7}>
                  <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#15803D' }}>
                    {editingRec
                      ? (lang === 'de' ? '▴ Bearbeitung schließen' : lang === 'fr' ? '▴ Fermer modification' : lang === 'en' ? '▴ Close dose edit' : '▴ Chiudi modifica dosi')
                      : (customRecovery
                          ? (lang === 'de' ? '✏️ Gewohnte Mengen bearbeiten (individuell)' : lang === 'fr' ? '✏️ Modifier doses habituelles (personnalisées)' : lang === 'en' ? '✏️ Edit usual doses (custom)' : '✏️ Modifica dosi abituali (personalizzate)')
                          : (lang === 'de' ? '✏️ Recovery-Shake-Mengen bearbeiten' : lang === 'fr' ? '✏️ Modifier doses Recovery Shake' : lang === 'en' ? '✏️ Edit Recovery Shake doses' : '✏️ Modifica dosi Recovery Shake'))}
                  </Text>
                </TouchableOpacity>
                {customRecovery ? (
                  <TouchableOpacity
                    onPress={() => onChangeCustomRecovery(null)}
                    style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: '#E2E8F0' }}
                  >
                    <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#334155' }}>
                      ↺ {lang === 'de' ? 'Plan' : lang === 'fr' ? 'Plan' : lang === 'en' ? 'Plan' : 'Piano'} ({daily.basePostP || 0}{macroLetters(lang).p}/{daily.basePostC || 0}{macroLetters(lang).c})
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {editingRec ? (
                <View style={{ marginTop: 8 }}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {[
                      ['p', lang === 'de' ? 'Eiweiß (g)' : lang === 'fr' ? 'Protéines (g)' : lang === 'en' ? 'Protein (g)' : 'Proteine (g)', String(customRecovery?.p ?? daily.postP ?? 0)],
                      ['c', lang === 'de' ? 'Kohlenhydrate (g)' : lang === 'fr' ? 'Glucides (g)' : lang === 'en' ? 'Carbs (g)' : 'Carbo (g)', String(customRecovery?.c ?? daily.postC ?? 0)],
                      ['f', lang === 'de' ? 'Fette (g)' : lang === 'fr' ? 'Lipides (g)' : lang === 'en' ? 'Fat (g)' : 'Grassi (g)', String(customRecovery?.f ?? daily.postF ?? 0)],
                    ].map(([field, lbl, val]) => (
                      <View key={field} style={{ flex: 1 }}>
                        <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#166534', marginBottom: 3 }}>{lbl}</Text>
                        <TextInput
                          nativeID={`self-recovery-${field}`}
                          keyboardType="numeric"
                          value={val}
                          onChangeText={(txtVal) => {
                            const digits = String(txtVal).replace(/[^0-9]/g, '');
                            const maxV = field === 'p' ? 100 : field === 'c' ? 150 : 50;
                            const nextNum = digits === '' ? '' : String(Math.max(0, Math.min(maxV, parseInt(digits, 10) || 0)));
                            onChangeCustomRecovery({
                              p: customRecovery?.p ?? String(daily.postP ?? 0),
                              c: customRecovery?.c ?? String(daily.postC ?? 0),
                              f: customRecovery?.f ?? String(daily.postF ?? 0),
                              [field]: nextNum,
                            });
                          }}
                          style={{
                            backgroundColor: '#F8FAFC',
                            borderWidth: 1,
                            borderColor: '#86EFAC',
                            borderRadius: 6,
                            paddingVertical: 5,
                            paddingHorizontal: 6,
                            fontSize: 13,
                            fontWeight: 'bold',
                            color: '#0F172A',
                            textAlign: 'center',
                          }}
                        />
                      </View>
                    ))}
                  </View>
                  <Text style={{ fontSize: 10.5, color: '#475569', marginTop: 5 }}>
                    {lang === 'de'
                      ? 'Diese Einstellung bleibt für zukünftige Trainingseinheiten gespeichert und passt die Tagesmahlzeiten an.'
                      : lang === 'fr'
                      ? 'Ce choix reste enregistré pour vos prochains entraînements et recalcule les repas du jour.'
                      : lang === 'en'
                      ? 'This choice stays saved for your next workouts and recalculates today’s meals.'
                      : 'La scelta resta memorizzata per i tuoi prossimi allenamenti e ricalcola i pasti della giornata.'}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}

      <Text style={[s.hint, { color: '#15803D', marginTop: 6 }]}>
        {lang === 'de' ? 'ℹ️ Die Pre- und Post-Workout-Mahlzeiten sind mit optimalen Kohlenhydraten für Leistung und Regeneration abgestimmt.' : lang === 'fr' ? 'ℹ️ Les repas pré et post-entraînement sont calibrés avec l’apport optimal en glucides pour soutenir la performance et la récupération.' : lang === 'en' ? 'ℹ️ Pre and post-workout meals are calibrated with optimal carbohydrate intake to support performance and recovery.' : 'ℹ️ I pasti pre e post allenamento sono calibrati con l’apporto ottimale di carboidrati per sostenere la performance e il recupero.'}
      </Text>
    </View>
  );
}

export function AntropoReportDetails({ visit, res, lang = 'it', showMeasurements = true }) {
  if (!res || !res.grasso) return null;
  const isEn = lang === 'en';
  const isFr = lang === 'fr';
  const isDe = lang === 'de';
  const inp = visit?.input || {};
  const mis = visit?.misure || {};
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
  const scoreSupVal = res.muscolo?.superioreScore ?? res.muscolo?.scoreSup;
  const scoreInfVal = res.muscolo?.inferioreScore ?? res.muscolo?.scoreInf;
  const boneIdx = Number(res.ossa?.indice ?? 0);
  const boneBio = String(res.ossa?.biotipo || 'NORMOLINEA').toUpperCase();
  const boneBioLabel = isDe
    ? (boneBio === 'ROBUSTA' ? 'Kräftig' : boneBio === 'LONGILINEA' ? 'Schlank' : 'Normolinear')
    : isFr
    ? (boneBio === 'ROBUSTA' ? 'Robuste' : boneBio === 'LONGILINEA' ? 'Longiligne' : 'Normoligne')
    : isEn
    ? (boneBio === 'ROBUSTA' ? 'Robust' : boneBio === 'LONGILINEA' ? 'Slender' : 'Balanced')
    : (boneBio === 'ROBUSTA' ? 'Robusta' : boneBio === 'LONGILINEA' ? 'Longilinea' : 'Normolinea');

  const whrVal = typeof res.whr === 'object' && res.whr !== null ? res.whr.valore : res.whr;
  const whrNote = typeof res.whr === 'object' && res.whr !== null ? (res.whr.rischio || res.whr.biotipo) : res.whr_valutazione;

  const pliche = {
    tricipite: mis.pliche?.tricipite ?? inp.tricipite ?? res.pliche?.tricipite,
    scapola: mis.pliche?.sottoscapola ?? mis.pliche?.scapola ?? inp.scapola ?? inp.sottoscapola ?? res.pliche?.scapola,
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
  const skinfoldBars = [
    [isDe ? 'Trizeps' : isFr ? 'Triceps' : isEn ? 'Triceps' : 'Tricipite', parseFloat(String(pliche.tricipite || 0).replace(',', '.')) || 0],
    [isDe ? 'Schulterblatt' : isFr ? 'Scapula' : isEn ? 'Subscapular' : 'Scapola', parseFloat(String(pliche.scapola || 0).replace(',', '.')) || 0],
    [isDe ? 'Brust' : isFr ? 'Thorax' : isEn ? 'Chest' : 'Torace', parseFloat(String(pliche.torace || 0).replace(',', '.')) || 0],
    [isDe ? 'Bauch' : isFr ? 'Abdominal' : isEn ? 'Abdominal' : 'Addominale', parseFloat(String(pliche.addominale || 0).replace(',', '.')) || 0],
    [isDe ? 'Hüfte' : isFr ? 'Iliaque' : isEn ? 'Suprailiac' : 'Iliaca', parseFloat(String(pliche.iliaca || 0).replace(',', '.')) || 0],
    [isDe ? 'Oberschenkel' : isFr ? 'Cuisse' : isEn ? 'Thigh' : 'Coscia', parseFloat(String(pliche.coscia || 0).replace(',', '.')) || 0],
  ];
  const sfRef = isFem ? 14 : 10;
  const sum6Ui = skinfoldBars.reduce((acc, [, mm]) => acc + (Number(mm) || 0), 0);
  const sommaPlicheUi = sum6Ui > 0 ? Number(sum6Ui.toFixed(1)) : (res.sommaPliche ?? res.pliche?.sommaPliche);
  const sfMaxMm = Math.max(25, ...skinfoldBars.map((b) => Math.ceil(b[1] / 5) * 5));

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

  const renderScaleRow = (label, val, minV, maxV, okMin, okMax, valLabel, labelsRow) => {
    const pctPos = Math.max(0, Math.min(100, (((Number(val) ?? minV) - minV) / (maxV - minV)) * 100));
    const okLeft = Math.max(0, ((Math.max(minV, okMin) - minV) / (maxV - minV)) * 100);
    const okWidth = Math.max(2, ((Math.min(maxV, okMax) - Math.max(minV, okMin)) / (maxV - minV)) * 100);
    return (
      <View style={{ marginBottom: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 }}>
          <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#334155' }}>{label}</Text>
          <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#0F172A' }}>{valLabel}</Text>
        </View>
        <View style={{ height: 10, backgroundColor: '#E2E8F0', borderRadius: 5, position: 'relative', overflow: 'visible' }}>
          <View style={{ position: 'absolute', left: `${okLeft}%`, width: `${okWidth}%`, top: 0, bottom: 0, backgroundColor: '#86EFAC', borderRadius: 4 }} />
          <View style={{ position: 'absolute', left: `${pctPos}%`, marginLeft: -3, top: -2, width: 6, height: 14, borderRadius: 3, backgroundColor: '#1E3A8A' }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 }}>
          <Text style={{ fontSize: 10, color: '#64748B' }}>{labelsRow[0]}</Text>
          {labelsRow[1] ? <Text style={{ fontSize: 10, fontWeight: '700', color: '#15803D' }}>{labelsRow[1]}</Text> : null}
          <Text style={{ fontSize: 10, color: '#64748B' }}>{labelsRow[2]}</Text>
        </View>
      </View>
    );
  };

  return (
    <View style={{ gap: 10, marginTop: 12 }}>
      {/* Distretti Muscolari + Suddivisione Grasso */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <View style={{ flex: 1, minWidth: 220, backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#BAE6FD', borderRadius: 10, padding: 10 }}>
          <Text style={{ fontSize: 12, fontWeight: '800', color: '#0369A1', marginBottom: 4 }}>
            💪 {isDe ? 'Muskeldistrikte (Ober- / Unterkörper)' : isFr ? 'Secteurs Musculaires (Haut / Bas)' : isEn ? 'Muscle Districts (Upper / Lower)' : 'Distretti Muscolari (Superiore / Inferiore)'}
          </Text>
          <Text style={{ fontSize: 12, color: '#0F172A', fontWeight: '700' }}>
            • {isDe ? 'Oberkörper' : isFr ? 'Haut du corps' : isEn ? 'Upper body' : 'Distretto Superiore'}: {supKgVal ?? '-'} kg ({scoreSupVal ?? '-'}/10)
          </Text>
          <Text style={{ fontSize: 12, color: '#0F172A', fontWeight: '700', marginTop: 2 }}>
            • {isDe ? 'Unterkörper' : isFr ? 'Bas du corps' : isEn ? 'Lower body' : 'Distretto Inferiore'}: {infKgVal ?? '-'} kg ({scoreInfVal ?? '-'}/10)
          </Text>
          <Text style={{ fontSize: 11, color: '#0284C7', marginTop: 4 }}>
            {isDe ? 'Muskelanteil FFM' : isFr ? 'Muscle sur FFM' : isEn ? 'Muscle of FFM' : 'Muscolo su massa magra (FFM)'}: {res.muscolo?.suMassaMagraPct ?? res.muscolo?.pct_ffm ?? '-'}% • WHR: {whrVal || '-'}{whrNote ? ` (${whrNote})` : ''}
          </Text>
        </View>

        <View style={{ flex: 1, minWidth: 220, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 10, padding: 10 }}>
          <Text style={{ fontSize: 12, fontWeight: '800', color: '#1E40AF', marginBottom: 4 }}>
            ⚪ {isDe ? 'Körperfett-Aufteilung (mit Erklärung)' : isFr ? 'Répartition Masse Grasse (explications)' : isEn ? 'Fat Mass Breakdown (explained)' : 'Suddivisione Grasso Corporeo'}
          </Text>
          <Text style={{ fontSize: 11.5, color: '#1E293B', lineHeight: 16 }}>
            • <Text style={{ fontWeight: '700' }}>{isDe ? 'Subkutan' : isFr ? 'Sous-cutané' : isEn ? 'Subcutaneous' : 'Sottocutaneo'}:</Text> {subKg} kg ({subPct}%) — {isDe ? 'Energiereserve unter der Haut' : isFr ? 'réserve sous la peau' : isEn ? 'energy reserve under skin' : 'riserva energetica sotto pelle'}
          </Text>
          <Text style={{ fontSize: 11.5, color: '#1E293B', lineHeight: 16, marginTop: 2 }}>
            • <Text style={{ fontWeight: '700' }}>{isDe ? 'Viszeral' : isFr ? 'Viscéral' : isEn ? 'Visceral' : 'Viscerale'}:</Text> {visKg} kg ({visPct}%) — {isDe ? 'Fett um innere Organe' : isFr ? 'autour des organes internes' : isEn ? 'around internal organs' : 'grasso attorno agli organi interni'}
          </Text>
          <Text style={{ fontSize: 11.5, color: '#1E293B', lineHeight: 16, marginTop: 2 }}>
            • <Text style={{ fontWeight: '700' }}>{isDe ? 'Essenziell' : isFr ? 'Essentiel' : isEn ? 'Essential' : 'Essenziale'}:</Text> {essKg} kg ({essPct}%) — {isDe ? 'lebenswichtiges Strukturfett' : isFr ? 'minimum vital cellulaire' : isEn ? 'vital structural minimum' : 'quota minima vitale cellulare'}
          </Text>
        </View>
      </View>

      {/* Grafico Struttura Ossea + Scale BMI & Grasso % */}
      <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, padding: 10 }}>
        <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A', marginBottom: 8 }}>
          🦴 {isDe ? 'Knochenbau, BMI & Körperfett-Skalen' : isFr ? 'Ossature, IMC & Échelles de Graisse' : isEn ? 'Bone Frame, BMI & Body Fat Scales' : 'Struttura Ossea, BMI & Grasso %'}
        </Text>
        {renderScaleRow(
          isDe ? 'Struktur / Knochenbau' : isFr ? 'Ossature' : isEn ? 'Bone Frame' : 'Struttura Ossea',
          boneIdx,
          -5,
          5,
          -1.2,
          1.2,
          `${boneBioLabel} (${boneIdx.toFixed(2)}, ${Number(res.ossa?.diffNormoKg || 0) >= 0 ? '+' : ''}${res.ossa?.diffNormoKg ?? 0} kg)`,
          isDe ? ['Kräftig (-5)', 'Normo', 'Schlank (+5)'] : isFr ? ['Robuste (-5)', 'Normo', 'Longil. (+5)'] : isEn ? ['Robust (-5)', 'Balanced', 'Slender (+5)'] : ['Robusta (-5)', 'Normolinea', 'Longilinea (+5)']
        )}
        {renderScaleRow('BMI (kg/m²)', res.bmi, 10, 45, 18.5, 24.9, `${res.bmi || '-'}`, ['10', '18.5–24.9', '45'])}
        {renderScaleRow(isDe ? 'Körperfett %' : isFr ? 'Graisse %' : isEn ? 'Body Fat %' : 'Grasso %', res.grasso?.pct, 5, 45, isFem ? 16 : 8, isFem ? 25 : 18, `${res.grasso?.pct ?? '-'}%`, ['5%', isFem ? '16–25%' : '8–18%', '45%'])}
      </View>

      {/* Distribuzione Grasso Sottocutaneo (6 Pliche) + Misure */}
      {showMeasurements ? (
        <View style={{ backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, padding: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#0369A1' }}>
              📏 {isDe ? 'Unterhautfettverteilung (6 Hautfalten)' : isFr ? 'Répartition Graisse Sous-cutanée (6 Plis)' : isEn ? 'Subcutaneous Fat Distribution (6 Skinfolds)' : 'Distribuzione Grasso Sottocutaneo (6 Pliche)'}
            </Text>
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#0F172A' }}>
              {isDe ? 'Summe' : isFr ? 'Somme' : isEn ? 'Sum' : 'Somma'}: {sommaPlicheUi ?? '-'} mm
            </Text>
          </View>
          {skinfoldBars.map(([lbl, mm]) => {
            const wPct = Math.min(100, Math.max(4, (mm / sfMaxMm) * 100));
            const isHigh = mm > sfRef * 1.4;
            return (
              <View key={lbl} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <Text style={{ width: 82, fontSize: 11, color: '#334155', fontWeight: '600' }}>{lbl}</Text>
                <View style={{ flex: 1, height: 8, backgroundColor: '#F1F5F9', borderRadius: 4, overflow: 'hidden' }}>
                  {mm > 0 ? <View style={{ width: `${wPct}%`, height: '100%', backgroundColor: isHigh ? '#EA580C' : '#16A34A', borderRadius: 4 }} /> : null}
                </View>
                <Text style={{ width: 48, textAlign: 'right', fontSize: 11, fontWeight: '700', color: '#0F172A' }}>{mm > 0 ? `${mm.toFixed(1)} mm` : '-'}</Text>
              </View>
            );
          })}
          <Text style={{ fontSize: 10.5, color: '#64748B', marginTop: 6 }}>
            {isDe ? 'Umfänge (cm):' : isFr ? 'Circonférences (cm) :' : isEn ? 'Circumferences (cm):' : 'Circonferenze (cm):'} {isDe ? 'Arm' : isFr ? 'Bras' : isEn ? 'Arm' : 'Braccio'} {circ.braccio ?? '-'} • {isDe ? 'Taille' : isFr ? 'Taille' : isEn ? 'Waist' : 'Vita'} {circ.vita ?? '-'} • {isDe ? 'Hüfte' : isFr ? 'Hanches' : isEn ? 'Hips' : 'Fianchi'} {circ.fianchi ?? '-'} • {isDe ? 'Obersch.' : isFr ? 'Cuisse' : isEn ? 'Thigh' : 'Coscia'} {circ.coscia_radice ?? '-'}/{circ.coscia_mediana ?? '-'}
          </Text>
          <Text style={{ fontSize: 10.5, color: '#64748B', marginTop: 2 }}>
            {isDe ? 'Knochenbreiten (cm):' : isFr ? 'Diamètres osseux (cm) :' : isEn ? 'Bone breadths (cm):' : 'Diametri ossei (cm):'} {isDe ? 'Handgel.' : isFr ? 'Poignet' : isEn ? 'Wrist' : 'Polso'} {diam.polso ?? '-'} • {isDe ? 'Ellbogen' : isFr ? 'Coude' : isEn ? 'Elbow' : 'Gomito'} {diam.gomito ?? '-'} • {isDe ? 'Knie' : isFr ? 'Genou' : isEn ? 'Knee' : 'Ginocchio'} {diam.ginocchio ?? '-'} • {isDe ? 'Knöchel' : isFr ? 'Cheville' : isEn ? 'Ankle' : 'Caviglia'} {diam.caviglia ?? '-'}
          </Text>
        </View>
      ) : null}

      {/* Riquadro Separato Parametri Fisiologici (Stime Indirette) - Senza Zone Cardiache */}
      <View style={{ backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#7DD3FC', borderRadius: 10, padding: 10 }}>
        <Text style={{ fontSize: 12, fontWeight: '800', color: '#0369A1' }}>
          🧪 {isDe ? 'Physiologische Parameter (Indirekte Schätzungen)' : isFr ? 'Paramètres Physiologiques (Estimations Indirectes)' : isEn ? 'Physiological Parameters (Indirect Estimates)' : 'Parametri Fisiologici (Stime Indirette)'}
        </Text>
        <Text style={{ fontSize: 10.5, fontStyle: 'italic', color: '#0284C7', marginTop: 1, marginBottom: 6 }}>
          {isDe ? '* Mathematische Schätzwerte aus den 4 Kompartimenten' : isFr ? '* Valeurs estimées indirectement à partir des compartiments' : isEn ? '* Values estimated indirectly from body compartments' : '* Valori stimati indirettamente dai compartimenti corporei'}
        </Text>
        <Text style={{ fontSize: 11.5, color: '#0F172A', lineHeight: 17 }}>
          • {isDe ? 'Körperwasser (TBW, gesch.)' : isFr ? 'Eau Totale (TBW, est.)' : isEn ? 'Body Water (TBW, est.)' : 'Acqua Totale (TBW stima)'}: <Text style={{ fontWeight: '700' }}>{tbwVal ? `${tbwVal} L` : '-'}</Text>  •  {isDe ? 'Glykogen (gesch.)' : isFr ? 'Glycogène (est.)' : isEn ? 'Glycogen (est.)' : 'Glicogeno (stima)'}: <Text style={{ fontWeight: '700' }}>{glicVal ? `${glicVal} g` : '-'}</Text>
        </Text>
        <Text style={{ fontSize: 11.5, color: '#0F172A', lineHeight: 17 }}>
          • {isDe ? 'Körperdichte' : isFr ? 'Densité' : isEn ? 'Body Density' : 'Densità Corporea'}: <Text style={{ fontWeight: '700' }}>{densVal} g/ml</Text>  •  BSA: <Text style={{ fontWeight: '700' }}>{bsaVal} m²</Text>  •  {isDe ? 'Blut / Plasma' : isFr ? 'Sang / Plasma' : isEn ? 'Blood / Plasma' : 'Vol. Ematico / Plasmatico'}: <Text style={{ fontWeight: '700' }}>~{volEmVal} L / ~{volPlVal} L</Text>
        </Text>
        <Text style={{ fontSize: 11, color: '#334155', marginTop: 3 }}>
          {isDe ? 'Geschätzte Muskelzusammensetzung:' : isFr ? 'Composition musculaire estimée :' : isEn ? 'Estimated muscle content:' : 'Composizione muscolo striato (stima):'} {isDe ? 'Wasser' : isFr ? 'Eau' : isEn ? 'Water' : 'Acqua'} ~{musAcqua} L • {isDe ? 'Prot.' : 'Prot.'} ~{musProt} g • {isDe ? 'Lipide' : isFr ? 'Lipides' : isEn ? 'Lipids' : 'Lipidi'} ~{musLip} g
        </Text>
      </View>

      {/* Obiettivi & Contesto della Visita (se presenti) */}
      {(res.targetConsigliati?.pesoTargetKg || res.contesto?.stressSonno || res.contesto?.ultimoAllenamento || res.contesto?.statoAlimentare || res.contesto?.faseCiclo) ? (
        <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 10, padding: 10 }}>
          {res.targetConsigliati?.pesoTargetKg ? (
            <Text style={{ fontSize: 11.5, color: '#166534', fontWeight: '700', marginBottom: 3 }}>
              🎯 {res.targetConsigliati?.isCustom ? (isEn ? 'Custom Target' : 'Obiettivo Personalizzato') : (isEn ? 'Target' : 'Obiettivo')}: {res.targetConsigliati.pesoTargetKg} kg • {res.targetConsigliati.fatPct}% {isEn ? 'Fat' : 'Grasso'} ({Number(res.targetConsigliati.deltaFatKg) >= 0 ? '+' : ''}{res.targetConsigliati.deltaFatKg ?? 0} kg {isEn ? 'Fat' : 'Grasso'}, {Number(res.targetConsigliati.deltaMuscKg) >= 0 ? '+' : ''}{res.targetConsigliati.deltaMuscKg ?? 0} kg {isEn ? 'FFM/Muscle' : 'Magra/Musc.'})
            </Text>
          ) : null}
          {(res.contesto?.stressSonno || res.contesto?.ultimoAllenamento || res.contesto?.statoAlimentare || (isFem && res.contesto?.faseCiclo)) ? (
            <Text style={{ fontSize: 11, color: '#14532D' }}>
              📝 {isEn ? 'Visit Context:' : 'Contesto Visita:'}{' '}
              {[
                res.contesto?.ultimoAllenamento ? `WO: ${res.contesto.ultimoAllenamento}` : null,
                res.contesto?.statoAlimentare ? `Alim.: ${res.contesto.statoAlimentare.replace('_', '-')}` : null,
                res.contesto?.stressSonno ? `Sonno/Stress: ${res.contesto.stressSonno}/5` : null,
                isFem && res.contesto?.faseCiclo ? `Ciclo: ${res.contesto.faseCiclo}` : null,
              ].filter(Boolean).join(' • ')}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export function ComposizioneCorporeaTab({ paziente, lang = 'it' }) {
  const norm = M.normalizePaziente(paziente);
  const visite = norm.visite_antropometriche || [];
  const ultima = visite.length > 0 ? visite[visite.length - 1] : null;
  const prima = visite.length > 1 ? visite[0] : null;
  const res = ultima?.risultati || {};

  const [downloading, setDownloading] = useState(false);
  const [downloadMsg, setDownloadMsg] = useState('');
  const [pdfDownloadUrl, setPdfDownloadUrl] = useState('');
  const [pdfFilename, setPdfFilename] = useState('');

  const handleDownloadAntropoPdf = async () => {
    if (!ultima || !res.grasso) return;
    try {
      setDownloading(true);
      setDownloadMsg(lang === 'de' ? "Anthropometrie-PDF wird erstellt..." : lang === 'fr' ? "Génération du rapport anthropométrique PDF en cours..." : lang === 'en' ? "Generating anthropometric PDF report..." : "Generazione report antropometrico PDF in corso...");
      const { url, filename } = await openAntropoReportPdf({ norm, visit: ultima, lang, mode: 'download' });
      setPdfFilename(filename);
      setPdfDownloadUrl(url);
      setDownloadMsg(lang === 'de' ? "✅ PDF-Bericht erfolgreich erstellt!" : lang === 'fr' ? "✅ Rapport PDF généré avec succès !" : lang === 'en' ? "✅ PDF report generated successfully!" : "✅ Report PDF generato con successo!");
      setTimeout(() => setDownloadMsg(""), 12000);
    } catch (err) {
      console.error("Errore creazione PDF antropometria:", err);
      setDownloadMsg(`❌ ${lang === 'de' ? 'PDF-Fehler' : lang === 'fr' ? 'Erreur PDF' : lang === 'en' ? 'PDF error' : 'Errore creazione PDF'}: ${err?.message || "Riprova"}`);
    } finally {
      setDownloading(false);
    }
  };

  if (!ultima || !res.grasso) {
    const patientTag = [norm.anagrafica?.nome, norm.anagrafica?.cognome].filter(Boolean).join(' ') || norm.codice || '';
    const waText = lang === 'it'
      ? `Ciao Federico Baldassarre, sono ${patientTag ? patientTag + ' ' : ''}(${norm.codice || ''}) e vorrei fissare un appuntamento per una rilevazione plicometrica (composizione corporea).`
      : `Hi Federico Baldassarre, I am ${patientTag ? patientTag + ' ' : ''}(${norm.codice || ''}) and I would like to book an appointment for a skinfold & body composition assessment.`;
    const waUrl = `https://wa.me/393519246513?text=${encodeURIComponent(waText)}`;

    return (
      <View style={[s.card, { borderWidth: 1.5, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF' }]}>
        <Text style={[s.bold, { fontSize: 16, color: '#0F172A', marginBottom: 6 }]}>
          📊 {lang === 'de' ? 'Körperzusammensetzung' : lang === 'fr' ? 'Composition Corporelle' : lang === 'en' ? 'Body Composition' : 'Composizione Corporea'}
        </Text>
        <Text style={[s.txt, { color: '#475569', lineHeight: 19, marginBottom: 10 }]}>
          {lang === 'de'
            ? 'Für dein Profil liegt noch keine Hautfaltenmessung (Anthropometrie) vor. Bei einer Messung vor Ort bestimmen wir exakt Muskelmasse, Körperfettanteil und deinen tatsächlichen Grundumsatz.'
            : lang === 'fr'
            ? 'Aucun bilan anthropométrique (plis cutanés) n’est encore enregistré sur votre profil. La visite permet de mesurer précisément votre masse musculaire, votre masse grasse et votre métabolisme de base réel.'
            : lang === 'en'
            ? 'No skinfold / anthropometric assessment is recorded on your profile yet. An in-person visit measures muscle mass, body fat percentage, and your true resting metabolism.'
            : 'Non è ancora stata registrata alcuna visita plicometrica sul tuo profilo. Con la valutazione antropometrica misuriamo con precisione massa muscolare, grasso corporeo e metabolismo basale reale.'}
        </Text>
        <TouchableOpacity
          onPress={() => Linking.openURL(waUrl).catch(() => {})}
          style={{
            backgroundColor: '#16A34A',
            borderRadius: 10,
            paddingVertical: 12,
            paddingHorizontal: 14,
            alignItems: 'center',
          }}
        >
          <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#FFFFFF', textAlign: 'center' }}>
            💬 {lang === 'de'
              ? 'Termin für Hautfaltenmessung per WhatsApp anfragen'
              : lang === 'fr'
              ? 'Prendre RDV pour un bilan sur WhatsApp'
              : lang === 'en'
              ? 'Book body composition visit on WhatsApp'
              : 'Contatta Federico Baldassarre su WhatsApp per prenotare'}
          </Text>
        </TouchableOpacity>
        <Text style={{ fontSize: 10.5, color: '#64748B', textAlign: 'center', marginTop: 8 }}>
          📞 +39 351 924 6513 • Torino / Sanremo
        </Text>
      </View>
    );
  }

  const p = COLORBLIND_PALETTE;

  return (
    <View style={{ marginBottom: 20 }}>
      <View style={[s.card, { borderWidth: 1.5, borderColor: '#0284C7', backgroundColor: '#FFFFFF' }]}>
        <View style={s.rowBet}>
          <View>
            <Text style={{ fontSize: 17, fontWeight: '800', color: '#0F172A' }}>
              📊 {lang === 'de' ? 'Körperzusammensetzung' : lang === 'fr' ? 'Composition Corporelle' : lang === 'en' ? 'Body Composition' : 'Composizione Corporea'}
            </Text>
            <Text style={{ fontSize: 12, color: '#64748B' }}>
              {lang === 'de' ? 'Messung vom' : lang === 'fr' ? 'Analyse effectuée le' : lang === 'en' ? 'Assessment recorded on' : 'Analisi rilevata il'} {ultima.data} • {res.peso} kg • {res.altezza} cm
            </Text>
          </View>
          <View style={{ backgroundColor: '#E0F2FE', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}>
            <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#0369A1' }}>
              BMI {res.bmi}
            </Text>
          </View>
        </View>

        {/* Barra Grafica a 4 Compartimenti Accessibile per Daltonismo */}
        <View style={{ marginTop: 14 }}>
          <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155', marginBottom: 6 }}>
            {lang === 'de' ? '4-Kompartiment-Aufteilung (Gesamt 100 %):' : lang === 'fr' ? 'Répartition en 4 Compartiments (Total 100%) :' : lang === 'en' ? '4-Compartment Breakdown (Total 100%):' : 'Ripartizione a 4 Compartimenti (Totale 100%):'}
          </Text>
          <View style={{ height: 32, flexDirection: 'row', borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: '#CBD5E1' }}>
            <View style={{ flex: res.muscolo.pct, backgroundColor: p.muscolo.bg, justifyContent: 'center', alignItems: 'center' }}>
              <Text style={{ color: p.muscolo.text, fontSize: 11, fontWeight: 'bold' }}>{res.muscolo.pct}%</Text>
            </View>
            <View style={{ flex: res.grasso.pct, backgroundColor: p.grasso.bg, justifyContent: 'center', alignItems: 'center' }}>
              <Text style={{ color: p.grasso.text, fontSize: 11, fontWeight: 'bold' }}>{res.grasso.pct}%</Text>
            </View>
            <View style={{ flex: res.ossa.pct, backgroundColor: p.ossa.bg, justifyContent: 'center', alignItems: 'center' }}>
              <Text style={{ color: p.ossa.text, fontSize: 11, fontWeight: 'bold' }}>{res.ossa.pct}%</Text>
            </View>
            <View style={{ flex: res.altro.pct, backgroundColor: p.altro.bg, justifyContent: 'center', alignItems: 'center' }}>
              <Text style={{ color: p.altro.text, fontSize: 11, fontWeight: 'bold' }}>{res.altro.pct}%</Text>
            </View>
          </View>

          {/* Legenda con icone e kg */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: p.muscolo.light, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}>
              <Text>{p.muscolo.icon}</Text>
              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: p.muscolo.darkText }}>
                {(lang === 'de' ? 'Muskelmasse' : lang === 'fr' ? 'Muscle' : lang === 'en' ? 'Muscle' : p.muscolo.label)}: {res.muscolo.kg} kg ({res.muscolo.pct}%)
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: p.grasso.light, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}>
              <Text>{p.grasso.icon}</Text>
              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: p.grasso.darkText }}>
                {(lang === 'de' ? 'Fettmasse' : lang === 'fr' ? 'Masse Grasse' : lang === 'en' ? 'Fat Mass' : p.grasso.label)}: {res.grasso.kg} kg ({res.grasso.pct}%)
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: p.ossa.light, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}>
              <Text>{p.ossa.icon}</Text>
              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: p.ossa.darkText }}>
                {(lang === 'de' ? 'Knochenmasse' : lang === 'fr' ? 'Masse Osseuse' : lang === 'en' ? 'Bone Mass' : p.ossa.label)}: {res.ossa.kg} kg ({res.ossa.pct}%)
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: p.altro.light, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}>
              <Text>{p.altro.icon}</Text>
              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: p.altro.darkText }}>
                {(lang === 'de' ? 'Restmasse' : lang === 'fr' ? 'Masse Résiduelle' : lang === 'en' ? 'Residual Mass' : p.altro.label)}: {res.altro.kg} kg ({res.altro.pct}%)
              </Text>
            </View>
          </View>
        </View>

        {/* Metabolismo Basale & Densità Muscolare */}
        <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, padding: 12, marginTop: 14 }}>
          <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A', marginBottom: 4 }}>
            🔥 {lang === 'de' ? 'Grundumsatz FITcompX:' : lang === 'fr' ? 'Métabolisme de Base FITcompX :' : lang === 'en' ? 'Basal Metabolic Rate FITcompX:' : 'Metabolismo Basale FITcompX:'} {res.metabolismo?.bmrFITcompX} {lang === 'de' ? 'kcal/Tag' : lang === 'fr' ? 'kcal/jour' : lang === 'en' ? 'kcal/day' : 'kcal/giorno'}
          </Text>
          <Text style={{ fontSize: 12, color: '#475569', lineHeight: 17 }}>
            {lang === 'de' ? `Geschätzter Ruheumsatz von ` : lang === 'fr' ? `Besoin métabolique au repos estimé à ` : lang === 'en' ? `Resting metabolic rate estimated at ` : `Fabbisogno metabolico a riposo stimato a `}<Text style={{ fontWeight: 'bold', color: '#166534' }}>{res.metabolismo?.bmrFITcompX} kcal</Text>{lang === 'de' ? ` (im Vergleich zu ${Math.round(res.metabolismo?.bmrHarrisBenedict || 0)} kcal Standard), erhöht durch aktive Muskelmasse (${res.muscolo?.suMassaMagraPct} % der fettfreien Masse).` : lang === 'fr' ? ` (par rapport à ${Math.round(res.metabolismo?.bmrHarrisBenedict || 0)} kcal standard), valorisé par la masse musculaire active (${res.muscolo?.suMassaMagraPct}% de la masse maigre).` : lang === 'en' ? ` (compared to ${Math.round(res.metabolismo?.bmrHarrisBenedict || 0)} kcal standard), enhanced by active muscle mass (${res.muscolo?.suMassaMagraPct}% of lean mass).` : ` (rispetto a ${Math.round(res.metabolismo?.bmrHarrisBenedict || 0)} kcal standard), valorizzato dalla massa muscolare attiva (${res.muscolo?.suMassaMagraPct}% della massa magra).`}
          </Text>
        </View>

        {/* Dettagli Completi Allineati al PDF (Distretti, Grasso Sottoc./Visc./Ess., Struttura Ossea, Pliche & Stime Fisiologiche) */}
        <AntropoReportDetails visit={ultima} res={res} lang={lang} showMeasurements />

        {/* Storico Visite & Confronto nel Tempo */}
        {visite.length > 1 && prima ? (() => {
          const fRes = prima.risultati || {};
          const dVal = (a, b) => {
            const d = (Number(a) || 0) - (Number(b) || 0);
            return d === 0 ? '0.0' : (d > 0 ? `+${d.toFixed(1)}` : d.toFixed(1));
          };
          return (
            <View style={{ marginTop: 14 }}>
              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0F172A', marginBottom: 6 }}>
                📈 {lang === 'de' ? `Verlauf über die Termine (${visite.length} Messungen):` : lang === 'fr' ? `Évolution Historique des Contrôles (${visite.length} consultations) :` : lang === 'en' ? `Progress Across Visits (${visite.length} visits):` : `Confronto & Evoluzione Controlli (${prima.data} ➔ ${ultima.data}):`}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                <View style={{ flex: 1, minWidth: 110, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
                  <Text style={{ fontSize: 10.5, color: '#64748B', fontWeight: '700' }}>{lang === 'de' ? 'Gewicht' : lang === 'fr' ? 'Poids' : lang === 'en' ? 'Weight' : 'Peso'}</Text>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#0F172A' }}>{dVal(res.peso, fRes.peso)} kg</Text>
                </View>
                <View style={{ flex: 1, minWidth: 110, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 8, padding: 8 }}>
                  <Text style={{ fontSize: 10.5, color: '#1E40AF', fontWeight: '700' }}>{lang === 'de' ? 'Fett' : lang === 'fr' ? 'Graisse' : lang === 'en' ? 'Fat' : 'Grasso'}</Text>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#1E3A8A' }}>{dVal(res.grasso?.kg, fRes.grasso?.kg)} kg ({dVal(res.grasso?.pct, fRes.grasso?.pct)}%)</Text>
                </View>
                <View style={{ flex: 1, minWidth: 110, backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#BAE6FD', borderRadius: 8, padding: 8 }}>
                  <Text style={{ fontSize: 10.5, color: '#0369A1', fontWeight: '700' }}>{lang === 'de' ? 'Muskel' : lang === 'fr' ? 'Muscle' : lang === 'en' ? 'Muscle' : 'Muscolo'}</Text>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#0C4A6E' }}>{dVal(res.muscolo?.kg, fRes.muscolo?.kg)} kg ({dVal(res.muscolo?.pct, fRes.muscolo?.pct)}%)</Text>
                </View>
              </View>
              {visite.slice().reverse().map((v, vIdx) => {
                const vr = v.risultati || {};
                return (
                  <View key={v.id || vIdx} style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8, marginBottom: 6 }}>
                    <View style={s.rowBet}>
                      <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>📅 {v.data}</Text>
                      <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#475569' }}>{vr.peso} kg</Text>
                    </View>
                    <Text style={{ fontSize: 11.5, color: '#334155', marginTop: 2 }}>
                      {lang === 'de' ? 'Fett:' : lang === 'fr' ? 'Masse grasse :' : lang === 'en' ? 'Fat:' : 'Grasso:'} <Text style={{ fontWeight: 'bold', color: p.grasso.darkText }}>{vr.grasso?.pct}%</Text> ({vr.grasso?.kg}kg) • {lang === 'de' ? 'Muskel:' : lang === 'fr' ? 'Muscle :' : lang === 'en' ? 'Muscle:' : 'Muscolo:'} <Text style={{ fontWeight: 'bold', color: p.muscolo.darkText }}>{vr.muscolo?.pct}%</Text> ({vr.muscolo?.kg}kg • Sup {vr.muscolo?.superioreKg ?? '-'} / Inf {vr.muscolo?.inferioreKg ?? '-'}) • {lang === 'de' ? 'GU:' : lang === 'fr' ? 'MB :' : 'BMR:'} {vr.metabolismo?.bmrFITcompX} kcal
                    </Text>
                  </View>
                );
              })}
            </View>
          );
        })() : null}

        {/* Diagnosi Clinica */}
        {formatDiagnosiClinica(res, lang) ? (
          <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 10, padding: 12, marginTop: 14 }}>
            <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#166534', marginBottom: 4 }}>
              📊 {lang === 'de' ? 'Körperzusammensetzung — Auswertung:' : lang === 'fr' ? 'Évaluation de la Composition Corporelle :' : lang === 'en' ? 'Body Composition Assessment:' : 'Valutazione Composizione Corporea:'}
            </Text>
            <Text style={{ fontSize: 12, color: '#14532D', lineHeight: 17 }}>
              {formatDiagnosiClinica(res, lang)}
            </Text>
          </View>
        ) : null}

        {/* ─── TASTO DOWNLOAD REFERTO PDF COMPOSIZIONE CORPOREA ─── */}
        <View style={{ marginTop: 16 }}>
          <TouchableOpacity
            style={[
              s.btn,
              {
                backgroundColor: downloading ? '#94A3B8' : '#0284C7',
                paddingVertical: 12,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              },
            ]}
            onPress={handleDownloadAntropoPdf}
            disabled={downloading}
          >
            <Text style={[s.btnTxt, { color: '#FFFFFF', fontWeight: 'bold' }]}>
              {downloading
                ? (lang === 'de' ? '⏳ PDF-Bericht wird erstellt...' : lang === 'fr' ? '⏳ Génération du rapport PDF...' : lang === 'en' ? '⏳ Generating PDF Report...' : '⏳ Generazione Report PDF...')
                : (lang === 'de' ? '📥 Anthropometrie-Bericht herunterladen (PDF)' : lang === 'fr' ? '📥 Télécharger le Rapport Anthropométrique (PDF)' : lang === 'en' ? '📥 Download Anthropometric Report (PDF)' : '📥 Scarica Report Antropometrico (PDF)')}
            </Text>
          </TouchableOpacity>
        </View>

        {downloadMsg ? (
          <View style={{ marginTop: 8, padding: 8, backgroundColor: '#F0FDF4', borderRadius: 8 }}>
            <Text style={{ fontSize: 12, color: '#166534', textAlign: 'center' }}>{downloadMsg}</Text>
          </View>
        ) : null}

        {pdfDownloadUrl ? (
          <View style={{ marginTop: 8 }}>
            <TouchableOpacity
              style={[s.btn, { backgroundColor: '#16A34A', paddingVertical: 10 }]}
              onPress={() => {
                if (typeof window !== 'undefined') {
                  const opened = window.open(pdfDownloadUrl, '_blank');
                  if (!opened) window.location.href = pdfDownloadUrl;
                } else {
                  Linking.openURL(pdfDownloadUrl).catch(console.warn);
                }
              }}
            >
              <Text style={[s.btnTxt, { color: '#FFFFFF', fontWeight: 'bold', fontSize: 13 }]}>
                📄 {lang === 'de' ? 'Hier tippen, um PDF zu öffnen / speichern' : lang === 'fr' ? 'Appuyez ici pour Ouvrir / Enregistrer le PDF' : lang === 'en' ? 'Tap here to Open / Save PDF Report' : 'Tocca qui per Aprire / Salvare il Report PDF'} ({pdfFilename})
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    </View>
  );
}

// ─── PROFILO TAB & DOWNLOAD DIRETTO PDF (3 PROFILI) ─────────────────────────
export function ProfileTab({
  paziente,
  daily,
  results = {},
  weekPlan = {},
  setWeekPlan,
  shopDay = "Lun",
  flt = [],
  setFlt,
  season,
  setSeason,
  bad,
  setBad,
  favs = [],
  setFavs,
  recipes = [],
  meal = "Colazione",
  setMeal,
  showMacro = true,
  onLogout,
  lang = "it",
  setLang,
  pesoOggi,
  setPesoOggi,
  handleSaveWeight,
  onDeleteWeight,
  pesoMsg,
  onOpenTour,
  onManualSync,
  stravaStatus = null,
  stravaLoading = false,
  stravaErr = '',
  onConnectStrava = null,
  onSyncStrava = null,
  onDisconnectStrava = null,
}) {
  const t = UI[lang] || UI.it;
  const norm = M.normalizePaziente(paziente);
  const peso = parseFloat(norm.peso_visita) || 70;
  const nomePaziente = [norm.anagrafica?.nome, norm.anagrafica?.cognome].filter(Boolean).join(' ') || (norm.anagrafica?.nome || norm.nome || '').trim();
  const hasAntropo = Boolean(
    (norm.visite_antropometriche && norm.visite_antropometriche.length > 0) ||
    norm.ha_antropometria === true
  );
  const [profileSubTab, setProfileSubTab] = useState("menu"); // 'menu' | 'filtri' | 'preferiti'
  const [pdfDay, setPdfDay] = useState("ALL");
  const [downloading, setDownloading] = useState(false);
  const [downloadMsg, setDownloadMsg] = useState("");
  const [pdfDownloadUrl, setPdfDownloadUrl] = useState("");
  const [pdfFilename, setPdfFilename] = useState("");

  // Elenco giorni per export completo:
  // Se Atleta: tutti i giorni del microciclo
  // Se Fitness/Benessere o standard: tutti i 7 giorni della settimana
  const allTargetDays = useMemo(() => {
    if (norm.metodo === "ATLETA" && (norm.piano_dati?.giorni_atleta || []).length > 0) {
      return norm.piano_dati.giorni_atleta.map((g) => ({
        id: g.id,
        label: `${trDayLabel(g.nome, lang)} (${g.data})`,
        shortLabel: trDayLabel(g.nome || g.data, lang),
        dayKey: g.data,
        isAthlete: true,
        athleteDay: g,
      }));
    }
    return M.DAYS.map((d) => ({
      id: d,
      label: t.days[d]?.toUpperCase() || d,
      shortLabel: t.days[d] || d,
      dayKey: d,
      isAthlete: false,
    }));
  }, [norm, t, lang]);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    setDownloadMsg("");
    try {
      const filename = `Menu-Bsportlab-${norm.codice}${pdfDay === "ALL" ? "-Tutti-i-Giorni" : `-${pdfDay}`}.pdf`;
      setPdfFilename(filename);

      // Calcolo dati vettoriali PDF
      const pdfBytes = buildMenuPdfData({
        norm,
        allTargetDays,
        pdfDay,
        weekPlan,
        results,
        shopDay,
        daily,
        flt,
        lang,
      });

      // 1. App Nativa (iOS / Android in React Native o Expo Go)
      if (Platform.OS !== "web" || typeof window === "undefined" || typeof document === "undefined") {
        const b64 = bytesToBase64(pdfBytes);
        const dataUri = `data:application/pdf;base64,${b64}`;
        setPdfDownloadUrl(dataUri);

        try {
          if (Platform.OS === "ios") {
            await Share.share({
              url: dataUri,
              title: filename,
            });
            setDownloadMsg(lang === 'de' ? "✅ Menü-PDF bereit!" : lang === 'fr' ? "✅ Menu PDF prêt !" : lang === 'en' ? "✅ Menu PDF ready!" : "✅ Menù PDF pronto nella schermata di visualizzazione/salvataggio!");
          } else {
            try {
              await Share.share({
                title: filename,
                message: filename,
                url: dataUri,
              });
              setDownloadMsg(lang === 'de' ? "✅ Menü-PDF bereit!" : lang === 'fr' ? "✅ Menu PDF prêt !" : lang === 'en' ? "✅ Menu PDF ready!" : "✅ Menù PDF pronto!");
            } catch (shareErr) {
              await Linking.openURL(dataUri);
              setDownloadMsg(lang === 'de' ? "✅ Menü-PDF geöffnet!" : lang === 'fr' ? "✅ Menu PDF ouvert !" : lang === 'en' ? "✅ Menu PDF opened!" : "✅ Menù PDF aperto!");
            }
          }
        } catch (sharePdfErr) {
          console.warn("Share PDF nativo:", sharePdfErr);
          setDownloadMsg(lang === 'de' ? "✅ PDF erstellt! Tippe unten auf den grünen Button." : lang === 'fr' ? "✅ PDF généré ! Touchez le bouton vert ci-dessous." : lang === 'en' ? "✅ PDF generated! Tap the green button below." : "✅ PDF generato! Tocca il pulsante verde qui sotto per aprirlo.");
        }
        setTimeout(() => setDownloadMsg(""), 8000);
        return;
      }

      // Web
      const blob = new Blob([pdfBytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      setPdfDownloadUrl(url);

      try {
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          if (document.body.contains(a)) document.body.removeChild(a);
        }, 2000);
      } catch (clickErr) {
        console.warn("Download automatico web bloccato:", clickErr);
      }

      setDownloadMsg(lang === 'de' ? "✅ PDF erstellt! Falls es sich nicht öffnet, tippe unten auf den grünen Button." : lang === 'fr' ? "✅ PDF généré ! S'il ne s'ouvre pas, touchez le bouton vert ci-dessous." : lang === 'en' ? "✅ PDF generated! If it doesn't open, tap the green button below." : "✅ PDF generato con successo! Se non si apre automaticamente, tocca il pulsante verde qui sotto.");
      setTimeout(() => setDownloadMsg(""), 12000);
    } catch (err) {
      console.error("Errore creazione PDF:", err);
      setDownloadMsg(`❌ ${lang === 'de' ? 'PDF-Fehler' : lang === 'fr' ? 'Erreur PDF' : lang === 'en' ? 'PDF error' : 'Errore creazione PDF'}: ${err?.message || "Riprova"}`);
    } finally {
      setDownloading(false);
    }
  };

  const profileBadge = {
    BENESSERE: { lbl: lang === 'de' ? "🌱 Wohlbefinden" : lang === 'fr' ? "🌱 Bien-être" : lang === 'en' ? "🌱 Wellness" : "🌱 Benessere", bg: "#DCFCE7", col: "#166534" },
    FITNESS: { lbl: "⚡ Fitness", bg: "#E0F2FE", col: "#0369A1" },
    ATLETA: { lbl: lang === 'de' ? "🔥 Athlet" : lang === 'fr' ? "🔥 Athlète" : lang === 'en' ? "🔥 Athlete" : "🔥 Atleta", bg: "#FEE2E2", col: "#991B1B" },
  }[norm.metodo] || { lbl: norm.metodo, bg: "#F1F5F9", col: "#334155" };

  return (
    <View style={{ marginBottom: 40 }}>
      {/* ─── SCHEDA HEADER PROFILO CON DATI E CAMBIO LINGUA ─── */}
      <View
        style={[
          s.card,
          {
            padding: 14,
            marginBottom: 14,
            borderLeftWidth: 4,
            borderLeftColor: "#0F172A",
          },
        ]}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 8 }}>
          <View style={{ flex: 1, minWidth: 160 }}>
            <Text style={[s.bold, { fontSize: 16, color: "#0F172A" }]}>
              {nomePaziente ? `${nomePaziente} (${norm.codice})` : `${t.patientLbl || "Utente"}: ${norm.codice}`}
            </Text>
            <Text style={[s.txt, { color: "#64748B", marginTop: 2 }]}>
              {lang === "de" ? "Startgewicht" : lang === "fr" ? "Poids Visite" : lang === "en" ? "Visit Weight" : "Peso Visita"}: {peso} kg • {lang === "de" ? "Datum" : lang === "fr" || lang === "en" ? "Date" : "Data"}: {M.formatDateDMY(new Date())}
            </Text>
          </View>
          <View
            style={{
              backgroundColor: profileBadge.bg,
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 8,
              alignSelf: "flex-start",
              flexShrink: 0,
            }}
          >
            <Text style={{ fontWeight: "bold", fontSize: 12, color: profileBadge.col }}>
              {profileBadge.lbl}
            </Text>
          </View>
        </View>

        {/* Collegamento Strava (solo se abilitato dal Dottore su profilo Amatori/Fitness) */}
        {norm.allow_strava_amatore && onConnectStrava ? (
          <View style={{ marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderColor: '#F1F5F9' }}>
            <View style={{ backgroundColor: '#FFF7ED', borderWidth: 1, borderColor: '#FDBA74', borderRadius: 10, padding: 10 }}>
              <View style={s.rowBet}>
                <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#9A3412', flex: 1 }}>
                  🟠 Strava {stravaStatus?.connected ? `• ${stravaStatus.athleteName || 'Connected'}` : ''}
                </Text>
                {stravaStatus?.connected ? (
                  <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10 }}>
                    <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#166534' }}>✓ {lang === 'de' ? 'Aktiv' : lang === 'fr' ? 'Connecté' : lang === 'en' ? 'Connected' : 'Collegato'}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={{ fontSize: 11, color: '#7C2D12', marginTop: 3 }}>
                {stravaStatus?.connected
                  ? (stravaStatus.todayWorkout
                      ? `${lang === 'de' ? 'Heute' : lang === 'fr' ? 'Aujourd’hui' : lang === 'en' ? 'Today' : 'Oggi'}: ${stravaStatus.todayWorkout.activityName} (${stravaStatus.todayWorkout.durationMin}' • ${stravaStatus.todayWorkout.intensity})`
                      : (lang === 'de' ? 'Heute noch kein Training auf Strava gefunden.' : lang === 'fr' ? 'Aucune séance trouvée aujourd’hui sur Strava.' : lang === 'en' ? 'No workout synced today yet on Strava.' : 'Nessun allenamento trovato oggi su Strava.'))
                  : (lang === 'de'
                      ? 'Verbinde Strava (Garmin, Apple Watch, Polar), um Dauer und Intensität automatisch in deine Tagesziele zu übernehmen.'
                      : lang === 'fr'
                      ? 'Connectez Strava (Garmin, Apple Watch, Polar) pour adapter automatiquement vos calories du jour.'
                      : lang === 'en'
                      ? 'Connect Strava (Garmin, Apple Watch, Polar) to auto-sync your workouts into today’s targets.'
                      : 'Collega Strava (Garmin, Apple Watch, Polar) per adattare in automatico calorie e carboidrati quando ti alleni.')}
              </Text>
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
                {stravaStatus?.connected ? (
                  <>
                    <TouchableOpacity
                      disabled={stravaLoading}
                      onPress={onSyncStrava}
                      style={{ flex: 2, backgroundColor: '#EA580C', paddingVertical: 8, borderRadius: 8, alignItems: 'center' }}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#FFFFFF' }}>
                        {stravaLoading
                          ? (lang === 'de' ? '⏳ Sync...' : lang === 'fr' ? '⏳ Synchro...' : lang === 'en' ? '⏳ Syncing...' : '⏳ Sincronizzazione...')
                          : (lang === 'de' ? '🔄 Heute von Strava laden' : lang === 'fr' ? '🔄 Synchroniser aujourd’hui' : lang === 'en' ? '🔄 Sync today from Strava' : '🔄 Sincronizza allenamento di oggi')}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      disabled={stravaLoading}
                      onPress={onDisconnectStrava}
                      style={{ flex: 1, backgroundColor: '#FEE2E2', paddingVertical: 8, borderRadius: 8, alignItems: 'center' }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#B91C1C' }}>
                        {lang === 'de' ? 'Trennen' : lang === 'fr' ? 'Déconnecter' : lang === 'en' ? 'Disconnect' : 'Scollega'}
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <TouchableOpacity
                    disabled={stravaLoading}
                    onPress={onConnectStrava}
                    style={{ flex: 1, backgroundColor: '#EA580C', paddingVertical: 9, borderRadius: 8, alignItems: 'center' }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#FFFFFF' }}>
                      {stravaLoading
                        ? '⏳...'
                        : (lang === 'de' ? '🟠 Mit Strava verbinden' : lang === 'fr' ? '🟠 Connecter avec Strava' : lang === 'en' ? '🟠 Connect with Strava' : '🟠 Collega con Strava')}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
              {stravaErr ? (
                <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#DC2626', marginTop: 5 }}>⚠️ {stravaErr}</Text>
              ) : null}
            </View>
          </View>
        ) : null}
      </View>

      {/* ─── SUB-NAV: Scheda & PDF | Composizione | Peso | Filtri | Preferiti ─── */}
      <View
        style={{
          backgroundColor: "#F1F5F9",
          borderRadius: 12,
          padding: 10,
          marginBottom: 16,
          borderWidth: 1,
          borderColor: "#E2E8F0",
        }}
      >
        <Text style={{ fontSize: 11, fontWeight: "bold", color: "#475569", marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.4 }}>
          📂 {lang === "de" ? "Profilbereiche (zum Öffnen antippen):" : lang === "fr" ? "Sections du profil (appuyez pour ouvrir) :" : lang === "en" ? "Profile sections (tap to open):" : "Sezioni del tuo profilo (tocca per aprire):"}
        </Text>
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 8,
          }}
        >
          {[
            ["menu", lang === "de" ? "📋 Plan & PDF" : lang === "fr" ? "📋 Fiche & PDF" : lang === "en" ? "📋 Sheet & PDF" : "📋 Scheda & PDF"],
            ["antropo", lang === "de" ? "📊 Körperanalyse" : lang === "fr" ? "📊 Composition Corporelle" : lang === "en" ? "📊 Body Composition" : "📊 Composizione Corporea"],
            ["peso", t.tabWeightSub || (lang === "de" ? "⚖️ Gewichtsverlauf" : lang === "fr" ? "⚖️ Suivi du Poids" : "⚖️ Diario Peso")],
            ["filtri", lang === "de" ? "⚙️ Filter & Kost" : lang === "fr" ? "⚙️ Filtres & Régime" : lang === "en" ? "⚙️ Filters & Diet" : "⚙️ Filtri & Dieta"],
            ["preferiti", lang === "de" ? `❤️ Favoriten (${(favs || []).length})` : lang === "fr" ? `❤️ Favoris (${(favs || []).length})` : lang === "en" ? `❤️ Favorites (${(favs || []).length})` : `❤️ Preferiti (${(favs || []).length})`],
          ].map(([subKey, subLbl]) => {
            const isAct = profileSubTab === subKey;
            return (
              <TouchableOpacity
                key={subKey}
                onPress={() => setProfileSubTab(subKey)}
                style={{
                  minWidth: "46%",
                  flexGrow: 1,
                  paddingVertical: 10,
                  paddingHorizontal: 10,
                  borderRadius: 10,
                  backgroundColor: isAct ? "#0F172A" : "#FFFFFF",
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 1.5,
                  borderColor: isAct ? "#0F172A" : "#CBD5E1",
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "bold",
                    color: isAct ? "#FFFFFF" : "#1E293B",
                    textAlign: "center",
                  }}
                >
                  {subLbl}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* ─── CONTENUTO SUB-TAB: DIARIO PESO ─── */}
      {profileSubTab === "peso" ? (
        <WeightTab
          paziente={norm}
          pesoOggi={pesoOggi}
          setPesoOggi={setPesoOggi}
          handleSaveWeight={handleSaveWeight}
          onDeleteWeight={onDeleteWeight}
          pesoMsg={pesoMsg}
          lang={lang}
        />
      ) : null}

      {/* ─── CONTENUTO SUB-TAB: COMPOSIZIONE CORPOREA ─── */}
      {profileSubTab === "antropo" ? (
        <ComposizioneCorporeaTab paziente={norm} lang={lang} />
      ) : null}

      {/* ─── CONTENUTO SUB-TAB: FILTRI & DIETA ─── */}
      {profileSubTab === "filtri" ? (
        <PrefsTab
          season={season}
          setSeason={setSeason}
          flt={flt}
          setFlt={setFlt}
          bad={bad}
          setBad={setBad}
          lang={lang}
        />
      ) : null}

      {profileSubTab === "preferiti" ? (
        <FavsTab
          recipes={recipes}
          favs={favs}
          setFavs={setFavs}
          meal={meal}
          setMeal={setMeal}
          daily={daily}
          shopDay={shopDay}
          weekPlan={weekPlan}
          setWeekPlan={setWeekPlan}
          flt={flt}
          bad={bad}
          showMacro={showMacro}
          lang={lang}
        />
      ) : null}

      {/* ─── CONTENUTO SUB-TAB: SCHEDA & PDF ─── */}
      {profileSubTab === "menu" ? (
        <View>
          <View style={s.rowBet}>
            <Text style={s.sec}>
              {lang === "de" ? "Menü & PDF-Export" : lang === "fr" ? "Menu & Sauvegarde PDF" : lang === "en" ? "Menu & PDF Export" : "Menù & Salvataggio PDF"}
            </Text>
          </View>

      {/* Selettore Reattivo Giornate per il PDF */}
      <View style={{ marginBottom: 12 }}>
        <Text style={[s.lbl, { marginBottom: 4 }]}>
          {lang === "de" ? "PDF-Inhalt auswählen:" : lang === "fr" ? "Sélectionnez le contenu du PDF :" : lang === "en" ? "Select PDF content:" : "Seleziona contenuto del PDF:"}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          <TouchableOpacity
            style={[s.chip, pdfDay === "ALL" && s.chipAct, { paddingVertical: 6, paddingHorizontal: 12 }]}
            onPress={() => setPdfDay("ALL")}
          >
            <Text style={[s.cTxt, pdfDay === "ALL" && s.cTxtAct, { fontWeight: "bold" }]}>
              📅 {lang === "de" ? "Alle Tage" : lang === "fr" ? "Tous les Jours" : lang === "en" ? "All Days" : "Tutti i Giorni"} ({allTargetDays.length})
            </Text>
          </TouchableOpacity>
          {allTargetDays.map((d) => {
            const dKey = d.dayKey || d.id;
            const hasMeals = Boolean(weekPlan?.[dKey] && Object.keys(weekPlan[dKey]).length > 0);
            const isToday = dKey === shopDay || d.id === shopDay;
            return (
              <TouchableOpacity
                key={d.id || dKey}
                style={[s.chip, pdfDay === dKey && s.chipAct, { paddingVertical: 6, paddingHorizontal: 10 }]}
                onPress={() => setPdfDay(dKey)}
              >
                <Text style={[s.cTxt, pdfDay === dKey && s.cTxtAct]}>
                  {isToday ? `⭐ ${d.shortLabel || d.label || dKey}` : (d.shortLabel || d.label || dKey)} {hasMeals ? "✓" : ""}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Pulsante Download Diretto PDF */}
      <View style={{ marginBottom: 14 }}>
        <TouchableOpacity
          style={[
            s.sBtn,
            {
              backgroundColor: "#0F172A",
              borderColor: "#0F172A",
              paddingVertical: 14,
              marginTop: 0,
              marginBottom: 4,
            },
          ]}
          onPress={handleDownloadPdf}
          disabled={downloading}
        >
          <Text style={[s.sBtnTxt, { color: "#FFFFFF", fontSize: 13, fontWeight: "bold" }]}>
            {downloading
              ? (lang === "de" ? "⏳ PDF wird erstellt..." : lang === "fr" ? "⏳ Génération PDF en cours..." : lang === "en" ? "⏳ Generating PDF..." : "⏳ Generazione PDF in corso...")
              : (lang === "de" ? "📥 Menü als PDF speichern" : lang === "fr" ? "📥 Sauvegarder le Menu en PDF" : lang === "en" ? "📥 Save Menu as PDF" : "📥 Salva Menù in PDF")}
          </Text>
        </TouchableOpacity>

        {pdfDownloadUrl ? (
          <TouchableOpacity
            style={{
              backgroundColor: "#166534",
              borderColor: "#15803D",
              borderWidth: 1,
              borderRadius: 8,
              paddingVertical: 12,
              paddingHorizontal: 12,
              marginTop: 6,
              alignItems: "center",
            }}
            onPress={async () => {
              if (Platform.OS === "web" && typeof window !== "undefined") {
                const opened = window.open(pdfDownloadUrl, "_blank");
                if (!opened) {
                  window.location.href = pdfDownloadUrl;
                }
              } else {
                try {
                  await Share.share({
                    url: pdfDownloadUrl,
                    title: pdfFilename || "Menu-Bsportlab.pdf",
                    message: pdfFilename || "Menu-Bsportlab.pdf",
                  });
                } catch (e) {
                  Linking.openURL(pdfDownloadUrl).catch(console.warn);
                }
              }
            }}
          >
            <Text style={{ color: "#FFFFFF", fontWeight: "bold", fontSize: 12, textAlign: "center" }}>
              📄 {lang === "de" ? "Hier tippen, um PDF zu öffnen / speichern" : lang === "fr" ? "Touchez ici pour Ouvrir / Sauvegarder le PDF" : lang === "en" ? "Tap here to Open / Save PDF" : "Tocca qui per Aprire / Salvare il PDF"} ({pdfFilename})
            </Text>
          </TouchableOpacity>
        ) : null}

        
{downloadMsg ? (
          <View
            style={{
              backgroundColor: downloadMsg.startsWith("❌") ? "#FEE2E2" : "#DCFCE7",
              borderWidth: 1,
              borderColor: downloadMsg.startsWith("❌") ? "#EF4444" : "#86EFAC",
              borderRadius: 8,
              padding: 8,
              marginTop: 6,
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: "600",
                color: downloadMsg.startsWith("❌") ? "#991B1B" : "#166534",
                textAlign: "center",
              }}
            >
              {downloadMsg}
            </Text>
          </View>
        ) : null}
      </View>

      {/* SCHEDA CLINICA E MENÙ STAMPABILE CON ID PER CONVERSIONE DIRETTA IN PDF */}
      <View
        nativeID="b-sportlab-printable-sheet"
        id="b-sportlab-printable-sheet"
        style={[
          s.card,
          {
            borderWidth: 2,
            borderColor: "#0F172A",
            padding: 16,
            backgroundColor: "#FFFFFF",
          },
        ]}
      >
        {/* Header Clinico */}
        <View
          style={{
            borderBottomWidth: 2,
            borderColor: "#0F172A",
            paddingBottom: 10,
            marginBottom: 12,
          }}
        >
          <Text style={{ fontSize: 20, fontWeight: "900", color: "#0F172A" }}>
            B-SPORTLAB
          </Text>
          <Text style={{ fontSize: 13, fontWeight: "700", color: "#475569" }}>
            Federico Baldassarre • Fitness & Performance
          </Text>
        </View>

        {/* Dati Paziente & Profilo (anti-overflow con flexWrap) */}
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          <View style={{ flex: 1, minWidth: 160 }}>
            <Text style={[s.bold, { fontSize: 16 }]}>
              {nomePaziente ? `${nomePaziente} (${norm.codice})` : `${t.patientLbl || "Utente"}: ${norm.codice}`}
            </Text>
            <Text style={s.txt}>
              {lang === "de" ? "Startgewicht" : lang === "fr" ? "Poids Visite" : lang === "en" ? "Visit Weight" : "Peso Visita"}: {peso} kg • {lang === "de" ? "Datum" : lang === "fr" || lang === "en" ? "Date" : "Data"}: {M.formatDateDMY(new Date())}
            </Text>
          </View>
          <View
            style={{
              backgroundColor: profileBadge.bg,
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 8,
              alignSelf: "flex-start",
              flexShrink: 0,
            }}
          >
            <Text style={{ fontWeight: "bold", fontSize: 12, color: profileBadge.col }}>
              {profileBadge.lbl}
            </Text>
          </View>
        </View>

        {/* Idratazione & Stile di Vita */}
        <View
          style={{
            backgroundColor: "#F8FAFC",
            borderWidth: 1,
            borderColor: "#E2E8F0",
            borderRadius: 8,
            padding: 10,
            marginBottom: 14,
          }}
        >
          <Text style={[s.bold, { color: "#0F172A" }]}>
            💧 {lang === "de" ? "Empfohlene Flüssigkeit:" : lang === "fr" ? "Hydratation Conseillée :" : lang === "en" ? "Recommended Hydration:" : "Idratazione Consigliata:"} {daily?.waterLiters || "2.2"} {lang === "de" ? "Liter pro Tag" : lang === "fr" ? "Litres par jour" : lang === "en" ? "Liters per day" : "Litri al giorno"}
          </Text>
          {norm.metodo === "BENESSERE" ? (
            <Text style={[s.txt, { color: "#166534", fontWeight: "bold", marginTop: 2 }]}>
              🎯 {lang === "de" ? "Schrittziel:" : lang === "fr" ? "Objectif Pas :" : lang === "en" ? "Step Goal:" : "Obiettivo Passi:"} {norm.passi_target} {lang === "de" ? "Schritte pro Tag" : lang === "fr" ? "pas par jour" : lang === "en" ? "steps per day" : "passi al giorno"}
            </Text>
          ) : null}
        </View>

        {/* ─── NOTA DEL GIORNO DEL DOTTORE (SE PRESENTE) ─── */}
        {daily?.curAthleteDay?.nota_giorno && daily.curAthleteDay.mostra_nota_giorno !== false ? (
          <View style={{ marginBottom: 10, padding: 8, backgroundColor: "#EFF6FF", borderRadius: 6, borderWidth: 1, borderColor: "#BFDBFE" }}>
            <Text style={[s.bold, { color: "#1D4ED8", fontSize: 12 }]}>📌 {lang === 'de' ? 'Hinweis von Federico Baldassarre für heute:' : lang === 'fr' ? 'Note de Federico Baldassarre pour aujourd’hui :' : lang === 'en' ? 'Note from Federico Baldassarre for today:' : 'Nota di Federico Baldassarre per oggi:'}</Text>
            <Text style={[s.txt, { fontSize: 12, color: "#1E40AF", marginTop: 2 }]}>
              {daily.curAthleteDay.nota_giorno}
            </Text>
          </View>
        ) : null}

        {/* ─── STRATEGIA PERI-WORKOUT (SE ALLENAMENTO) ───────────────────── */}
        {daily?.hasWorkout && (daily.intraC > 0 || daily.postNome) ? (
          <View style={{ marginTop: 8, marginBottom: 12, padding: 10, backgroundColor: "#F0FDF4", borderRadius: 8, borderWidth: 1, borderColor: "#86EFAC" }}>
            <Text style={[s.bold, { color: "#166534", fontSize: 14, marginBottom: 4 }]}>
              {lang === 'de' ? '⚡ PERI-WORKOUT-STRATEGIE' : lang === 'fr' ? '⚡ STRATÉGIE PÉRI-WORKOUT' : lang === 'en' ? '⚡ PERI-WORKOUT STRATEGY' : '⚡ STRATEGIA PERI-WORKOUT'}
            </Text>
            {daily.hasWorkout2 ? (
              <View style={{ gap: 4 }}>
                {(daily.intra1?.c || 0) > 0 ? (
                  <Text style={[s.txt, { color: "#15803D", fontSize: 13 }]}>
                    🚴 <Text style={s.bTxt}>Intra {daily.wo1Nome || '1° Allenamento'}: </Text>
                    {daily.intra1.c}g carboidrati ({daily.intra1.nome || "Maltodestrine / Gel"}, {daily.intra1.ore || 0}h @ {daily.intra1.gh || 0}g/h).
                  </Text>
                ) : null}
                {(daily.intra2?.c || 0) > 0 ? (
                  <Text style={[s.txt, { color: "#15803D", fontSize: 13 }]}>
                    🏃‍♂️ <Text style={s.bTxt}>Intra {daily.wo2Nome || '2° Allenamento'}: </Text>
                    {daily.intra2.c}g carboidrati ({daily.intra2.nome || "Gel / Maltodestrine"}, {daily.intra2.ore || 0}h @ {daily.intra2.gh || 0}g/h).
                  </Text>
                ) : null}
                {((daily.post1?.p || 0) + (daily.post1?.c || 0) + (daily.post1?.f || 0)) > 0 ? (
                  <Text style={[s.txt, { color: "#15803D", fontSize: 13 }]}>
                    🥤 <Text style={s.bTxt}>Recovery {daily.wo1Nome || '1° Allenamento'}: </Text>
                    {daily.post1.nome || "Recovery Shake"} ({daily.post1.p}g P / {daily.post1.c}g C{daily.post1.f > 0 ? ` / ${daily.post1.f}g L` : ""}) entro 30 minuti da {daily.wo1Nome || '1ª seduta'}.
                  </Text>
                ) : null}
                {((daily.post2?.p || 0) + (daily.post2?.c || 0) + (daily.post2?.f || 0)) > 0 ? (
                  <Text style={[s.txt, { color: "#15803D", fontSize: 13 }]}>
                    🥤 <Text style={s.bTxt}>Recovery {daily.wo2Nome || '2° Allenamento'}: </Text>
                    {daily.post2.nome || "Recovery Shake 2"} ({daily.post2.p}g P / {daily.post2.c}g C{daily.post2.f > 0 ? ` / ${daily.post2.f}g L` : ""}) entro 30 minuti da {daily.wo2Nome || '2ª seduta'}.
                  </Text>
                ) : null}
              </View>
            ) : (
              <>
                {daily.intraC > 0 ? (
                  <Text style={[s.txt, { color: "#15803D", fontSize: 13, marginBottom: 3 }]}>
                    🍶 <Text style={s.bTxt}>{lang === 'de' ? 'Während des Trainings: ' : lang === 'fr' ? 'Pendant l’entraînement : ' : lang === 'en' ? 'During workout: ' : 'Durante l’allenamento: '}</Text>
                    {daily.intraC}g {lang === 'de' ? 'Kohlenhydrate' : lang === 'fr' ? 'glucides' : lang === 'en' ? 'carbs' : 'carboidrati'} ({daily.intraNome || "Maltodestrine / Gel"}) {lang === 'de' ? 'in Wasser in der Trinkflasche gelöst.' : lang === 'fr' ? 'dissous dans la gourde avec de l’eau.' : lang === 'en' ? 'dissolved in water bottle.' : 'sciolti in borraccia con acqua.'}
                  </Text>
                ) : null}
                {daily.postNome ? (
                  <Text style={[s.txt, { color: "#15803D", fontSize: 13 }]}>
                    🥤 <Text style={s.bTxt}>{lang === 'de' ? 'Direkt nach dem Training: ' : lang === 'fr' ? 'Post-Workout Immédiat : ' : lang === 'en' ? 'Immediate Post-Workout: ' : 'Post-Workout Immediato: '}</Text>
                    {daily.postNome}: {lang === 'de' ? 'innerhalb von 30 Minuten nach Ende des Trainings einnehmen.' : lang === 'fr' ? 'à prendre dans les 30 minutes suivant l’activité.' : lang === 'en' ? 'take within 30 minutes of finishing activity.' : 'assumere entro 30 minuti dal termine dell’attività.'}
                  </Text>
                ) : null}
              </>
            )}
          </View>
        ) : null}

        {/* ─── PROTOCOLLO INTEGRATORI ───────────────────────────────────── */}
        <View style={{ marginTop: 6, borderTopWidth: 1, borderColor: "#CBD5E1", paddingTop: 10 }}>
          <Text style={[s.bold, { fontSize: 14, marginBottom: 6 }]}>
            {lang === 'de' ? '💊 Supplement-Protokoll:' : lang === 'fr' ? '💊 Protocole de Compléments :' : lang === 'en' ? '💊 Supplement Protocol:' : '💊 Protocollo Integrazione:'}
          </Text>
          {norm.integratori && norm.integratori.length > 0 ? (
            norm.integratori.map((it) => {
              const mLabel = M.trMomentoIntegratore ? M.trMomentoIntegratore(it.momento, lang) : it.momento;
              return (
                <Text key={it.id} style={[s.txt, { fontSize: 12, marginBottom: 3 }]}>
                  • <Text style={s.bTxt}>[{mLabel}]</Text> {it.nome} ({it.dose || it.dosaggio || "standard"})
                  {it.note ? ` - ${it.note}` : ""}
                </Text>
              );
            })
          ) : (
            <Text style={[s.txt, { fontStyle: "italic", fontSize: 12 }]}>
              {lang === "de" ? "Keine Supplemente empfohlen." : lang === "fr" ? "Aucun complément conseillé." : lang === "en" ? "No supplements suggested." : "Nessun integratore consigliato."}
            </Text>
          )}
        </View>

        {/* ─── NOTE DEL NUTRIZIONISTA ───────────────────────────────────── */}
        {norm.note_dottore && norm.mostra_note_dottore !== false ? (
          <View style={{ marginTop: 10, borderTopWidth: 1, borderColor: "#CBD5E1", paddingTop: 10 }}>
            <Text style={[s.bold, { fontSize: 14, marginBottom: 4 }]}>
              {lang === 'de' ? 'Hinweise & Empfehlungen von Federico Baldassarre:' : lang === 'fr' ? 'Notes & Indications de Federico Baldassarre :' : lang === 'en' ? 'Notes & Indications from Federico Baldassarre:' : 'Note & Indicazioni di Federico Baldassarre:'}
            </Text>
            <Text style={[s.txt, { fontSize: 12, color: "#334155" }]}>
              {norm.note_dottore}
            </Text>
          </View>
        ) : null}
      </View>
        </View>
      ) : null}

      {/* ─── TASTO SINCRONIZZA PIANO MANUALE ─── */}
      {onManualSync ? (
        <View style={{ marginTop: 14 }}>
          <TouchableOpacity
            onPress={onManualSync}
            style={{
              backgroundColor: "#F0FDF4",
              borderWidth: 1,
              borderColor: "#86EFAC",
              borderRadius: 10,
              paddingVertical: 12,
              alignItems: "center",
              flexDirection: "row",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <Text style={{ fontSize: 13, fontWeight: "bold", color: "#166534" }}>
              🔄 {lang === "de" ? "Plan jetzt synchronisieren" : lang === "fr" ? "Synchroniser le Plan Maintenant" : lang === "en" ? "Sync Plan Now" : "Sincronizza Piano Ora"}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* ─── TASTO RIVEDI IL TOUR GUIDATO ─── */}
      {onOpenTour ? (
        <View style={{ marginTop: 14 }}>
          <TouchableOpacity
            onPress={onOpenTour}
            style={{
              backgroundColor: "#F8FAFC",
              borderWidth: 1,
              borderColor: "#CBD5E1",
              borderRadius: 10,
              paddingVertical: 12,
              alignItems: "center",
              flexDirection: "row",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <Text style={{ fontSize: 13, fontWeight: "bold", color: "#334155" }}>
              🎓 {lang === "de" ? "Geführte App-Tour erneut ansehen" : lang === "fr" ? "Revoir la Visite Guidée de l’App" : lang === "en" ? "Replay Guided App Tour" : "Rivedi il Tour Guidato dell’App"}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* ─── CONTATTO DIRETTO WHATSAPP CON IL DOTTORE ─── */}
      <View style={{ marginTop: 14 }}>
        <TouchableOpacity
          onPress={() => {
            const pIdLabel = nomePaziente ? `${nomePaziente} (${norm.codice})` : norm.codice;
            const waText = lang === 'it'
              ? `Ciao Federico Baldassarre, ti scrivo dal mio profilo B-sportlab (${pIdLabel}) perché ho bisogno di un confronto sul mio programma.`
              : `Hello Federico Baldassarre, I am reaching out from my B-sportlab profile (${pIdLabel}) regarding my program.`;
            Linking.openURL(`https://wa.me/${DOCTOR_WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}`);
          }}
          style={{
            backgroundColor: "#16A34A",
            borderWidth: 1,
            borderColor: "#15803D",
            borderRadius: 10,
            paddingVertical: 13,
            paddingHorizontal: 14,
            alignItems: "center",
            flexDirection: "row",
            justifyContent: "center",
            gap: 8,
          }}
        >
          <Text style={{ fontSize: 13.5, fontWeight: "bold", color: "#FFFFFF", textAlign: "center" }}>
            💬 {lang === "de" ? "Federico Baldassarre per WhatsApp kontaktieren" : lang === "fr" ? "Contacter Federico Baldassarre sur WhatsApp" : lang === "en" ? "Message Federico Baldassarre on WhatsApp" : "Contatta Federico Baldassarre su WhatsApp"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* ─── COPYRIGHT & RISERVATEZZA ─── */}
      <View style={{ marginTop: 20, marginBottom: 8, alignItems: "center" }}>
        <Text style={{ fontSize: 11, color: "#94A3B8", textAlign: "center" }}>
          {lang === 'de' ? '© 2026 B-sportlab von Federico Baldassarre. Alle Rechte vorbehalten.\nSoftware und Inhalte urheberrechtlich geschützt.' : lang === 'fr' ? '© 2026 B-sportlab par Federico Baldassarre. Tous droits réservés.\nLogiciel et contenus protégés par le droit d’auteur.' : lang === 'en' ? '© 2026 B-sportlab by Federico Baldassarre. All rights reserved.\nSoftware and contents protected by copyright.' : '© 2026 B-sportlab di Federico Baldassarre. Tutti i diritti riservati.\nSoftware e contenuti protetti da copyright.'}
        </Text>
        <Text style={{ fontSize: 10, color: "#64748B", textAlign: "center", marginTop: 6, paddingHorizontal: 10, lineHeight: 14 }}>
          {lang === 'de'
            ? 'Die App (einschließlich KI-Schätzungen, anthropometrischer Berechnungen und Makro-/Kalorienziele) dient ausschließlich Informations-, Bildungs- und Fitness-Tracking-Zwecken. Sie stellt keine Diagnose, Diätverschreibung oder medizinische Beratung dar.'
            : lang === 'fr'
            ? 'L’application (y compris les estimations IA, les calculs anthropométriques et les objectifs de macros/calories) a un but exclusivement informatif, éducatif et de suivi fitness. Elle ne fournit ni diagnostic, ni prescription diététique, ni avis médical.'
            : lang === 'en'
            ? 'This app (including AI estimates, anthropometric calculations, and macro/calorie targets) is for informational, educational, and fitness-tracking purposes only. It does not provide diagnoses, dietary prescriptions, or medical advice.'
            : 'L’app (incluse stime AI, calcoli antropometrici e obiettivi di macro/calorie) ha scopo esclusivamente informativo, educativo e di monitoraggio fitness. Non fornisce diagnosi, prescrizioni dietetiche o pareri medici.'}
        </Text>
      </View>

      {/* ─── SELETTORE LINGUA COMPATTO IN FONDO AL PROFILO ─── */}
      {setLang ? (
        <View style={{ marginTop: 16, padding: 10, backgroundColor: "#F8FAFC", borderRadius: 10, borderWidth: 1, borderColor: "#E2E8F0", alignItems: "center" }}>
          <Text style={{ fontSize: 11, fontWeight: "bold", color: "#64748B", marginBottom: 6 }}>
            🌐 {lang === "de" ? "Sprache" : lang === "en" ? "Language" : lang === "fr" ? "Langue" : "Lingua"}:
          </Text>
          <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", justifyContent: "center" }}>
            {LANGS.map(([k, lbl]) => {
              const active = lang === k;
              return (
                <TouchableOpacity
                  key={k}
                  onPress={() => setLang(k)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: active ? "#0F172A" : "#CBD5E1",
                    backgroundColor: active ? "#0F172A" : "#FFFFFF",
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: "bold", color: active ? "#FFFFFF" : "#475569" }}>
                    {lbl}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* ─── PULSANTE LOGOUT ─── */}
      {onLogout ? (
        <View style={{ marginTop: 24, paddingTop: 16, borderTopWidth: 1, borderColor: "#E2E8F0" }}>
          <TouchableOpacity
            onPress={onLogout}
            style={{
              backgroundColor: "#FFF1F2",
              borderWidth: 1,
              borderColor: "#FECDD3",
              borderRadius: 10,
              paddingVertical: 12,
              alignItems: "center",
            }}
          >
            <Text style={{ color: "#BE123C", fontWeight: "bold", fontSize: 13 }}>
              🚪 {t.exitBtn || "Esci dall'Account"}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}
