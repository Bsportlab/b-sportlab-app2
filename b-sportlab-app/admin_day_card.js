import React from 'react';
import { Text, View, TextInput, TouchableOpacity, ScrollView } from 'react-native';
import { s } from './stile';
import * as M from './motore';
import { LIME_TEXT, safeNum } from './admin_helpers';

export default function AdminDayCard({
  targetSpec,
  rawDay,
  collapseKey,
  defaultCollapsed = true,
  listForDup = [],
  dupIdx = -1,
  athleteSelfKj = null,
  onRemove = null,
  cur,
  startWeight,
  openMealCustomDayIdx,
  setOpenMealCustomDayIdx,
  collapsedAthleteDays,
  setCollapsedAthleteDays,
  dupSourceIdx,
  setDupSourceIdx,
  getWorkoutEffectiveMacros,
  handleUpdTargetDay,
  handleUpdTargetKj,
  handleUpdTargetNested,
  handleToggleTargetSecondWorkout,
  handleApplyTargetRecoveryPreset,
  handleResetTargetRecovery,
  handleResetTargetPeriWorkout,
  handleUpdTargetCustomMeal,
  handleResetTargetCustomMeals,
  handlePrefillTargetSingleMeal,
  handleResetTargetSingleMeal,
  handlePrefillTargetAllMeals,
  handleCopyParamsToDay,
  handleCopyParamsToAllDays,
  handleRecalcFitRestFromBmr,
}) {
    const isAthleteMode = targetSpec.mode === 'ATLETA';
    const isFitRest = targetSpec.mode === 'FIT_REST';
    const isFitWorkout = targetSpec.mode === 'FIT_WO';
    const dupListKey = isAthleteMode ? 'giorni_atleta' : 'workouts_fitness';

    const b = safeNum(cur.piano_dati?.bmr_base) || 1500;
    const c = safeNum(cur.piano_dati?.coeff_laf) || 1.2;
    const fitBaseP = safeNum(cur.piano_dati?.riposo_fitness?.p ?? 135);
    const fitBaseF = safeNum(cur.piano_dati?.riposo_fitness?.f ?? 60);
    const fitBaseC = safeNum(cur.piano_dati?.riposo_fitness?.c ?? 180);

    const g = isFitRest
      ? {
          ...(rawDay || {}),
          nome: rawDay?.nome || 'Giorno di Riposo (Base)',
          kj: '0',
          target_macro: rawDay?.target_macro || {
            p: String(rawDay?.p ?? '135'),
            f: String(rawDay?.f ?? '60'),
            c: String(rawDay?.c ?? '180'),
          },
        }
      : rawDay || {};

    const kj1 = isFitRest ? 0 : (safeNum(g.kj) || 0);
    const hasWo2 = !isFitRest && Boolean(g.has_wo2);
    const kj2 = hasWo2 ? (safeNum(g.kj2) || 0) : 0;
    const kj = kj1 + kj2;
    const woLabels = M.getDayWorkoutLabels ? M.getDayWorkoutLabels(g, isFitWorkout) : { wo1: '', wo2: '' };
    const wo1Label = woLabels.wo1 || (hasWo2 ? '1° Allenamento' : '');
    const wo2Label = woLabels.wo2 || '2° Allenamento';
    const totKcalEst = Math.round((b * c) + kj);
    const hasWorkoutDay = isFitWorkout ? true : kj > 0;
    const hasWorkout2Day = hasWorkoutDay && hasWo2 && (kj2 > 0 || (safeNum(g.intra2?.ore) > 0 && safeNum(g.intra2?.gh_carbo) > 0));

    const ore1 = safeNum(g.intra?.ore) || 0;
    const gh1 = safeNum(g.intra?.gh_carbo) || 0;
    const rawIntra1C = Math.round(ore1 * gh1);
    const ore2 = hasWo2 ? (safeNum(g.intra2?.ore) || 0) : 0;
    const gh2 = hasWo2 ? (safeNum(g.intra2?.gh_carbo) || 0) : 0;
    const rawIntra2C = hasWo2 ? Math.round(ore2 * gh2) : 0;
    const rawIntraC = rawIntra1C + rawIntra2C;

    const rawPost1P = (g.recovery?.p !== undefined && g.recovery?.p !== '') ? safeNum(g.recovery.p) : 0;
    const rawPost1C = (g.recovery?.c !== undefined && g.recovery?.c !== '') ? safeNum(g.recovery.c) : 0;
    const rawPost1F = (g.recovery?.f !== undefined && g.recovery?.f !== '') ? safeNum(g.recovery.f) : 0;
    const rawPost2P = hasWo2 && (g.recovery2?.p !== undefined && g.recovery2?.p !== '') ? safeNum(g.recovery2.p) : 0;
    const rawPost2C = hasWo2 && (g.recovery2?.c !== undefined && g.recovery2?.c !== '') ? safeNum(g.recovery2.c) : 0;
    const rawPost2F = hasWo2 && (g.recovery2?.f !== undefined && g.recovery2?.f !== '') ? safeNum(g.recovery2.f) : 0;
    const rawPostP = rawPost1P + rawPost2P;
    const rawPostC = rawPost1C + rawPost2C;

    const intra1C = hasWorkoutDay ? rawIntra1C : 0;
    const intra2C = hasWorkout2Day ? rawIntra2C : 0;
    const intraC = intra1C + intra2C;
    const intraKcal = intraC * 4;
    const post1P = hasWorkoutDay ? rawPost1P : 0;
    const post1C = hasWorkoutDay ? rawPost1C : 0;
    const post1F = hasWorkoutDay ? rawPost1F : 0;
    const post2P = hasWorkout2Day ? rawPost2P : 0;
    const post2C = hasWorkout2Day ? rawPost2C : 0;
    const post2F = hasWorkout2Day ? rawPost2F : 0;
    const postP = post1P + post2P;
    const postC = post1C + post2C;
    const postF = post1F + post2F;
    const postKcal = Math.round((postP * 4) + (postC * 4) + (postF * 9));

    let totP;
    let totF;
    let totC;
    if (isFitWorkout) {
      const effFit = getWorkoutEffectiveMacros(g, fitBaseP, fitBaseF, fitBaseC, {
        peso: startWeight,
        bmr: b,
        coeffLaf: c,
      });
      totP = safeNum(g.target_macro?.p ?? effFit.p);
      totF = safeNum(g.target_macro?.f ?? effFit.f);
      totC = safeNum(g.target_macro?.c ?? effFit.c);
    } else if (isFitRest) {
      totP = safeNum(g.target_macro?.p ?? g.p ?? 135);
      totF = safeNum(g.target_macro?.f ?? g.f ?? 60);
      totC = safeNum(g.target_macro?.c ?? g.c ?? 180);
    } else {
      totP = safeNum(g.target_macro?.p) || Math.round(startWeight * 1.8);
      totF = safeNum(g.target_macro?.f) || Math.round(startWeight * 0.8);
      totC = safeNum(g.target_macro?.c) || Math.max(100, Math.round((totKcalEst - (totP * 4) - (totF * 9)) / 4));
    }

    const pKcal = Math.round(totP * 4);
    const fKcal = Math.round(totF * 9);
    const cKcal = Math.round(totC * 4);
    const totKcalMacro = pKcal + fKcal + cKcal;
    const pPct = totKcalMacro > 0 ? Math.round((pKcal / totKcalMacro) * 100) : 0;
    const fPct = totKcalMacro > 0 ? Math.round((fKcal / totKcalMacro) * 100) : 0;
    const cPct = totKcalMacro > 0 ? Math.round((cKcal / totKcalMacro) * 100) : 0;

    // Ripartizione automatica per ciascun pasto (Atleta vs Fitness allineati a motore.js)
    const pnCust = isAthleteMode ? g.pasti_custom?.['Pre-nanna'] : null;
    const pnC = isAthleteMode ? (pnCust?.c !== undefined && pnCust?.c !== '' ? safeNum(pnCust.c) : 7) : 0;
    const pnP = isAthleteMode ? (pnCust?.p !== undefined && pnCust?.p !== '' ? safeNum(pnCust.p) : 0) : 0;
    const pnF = isAthleteMode ? (pnCust?.f !== undefined && pnCust?.f !== '' ? safeNum(pnCust.f) : 0) : 0;

    const remAutoP = Math.max(0, totP - postP - pnP);
    const remAutoF = Math.max(0, totF - postF - pnF);
    const remAutoC = Math.max(0, totC - intraC - postC - pnC);

    const dayAutoMealTargets = {};
    let athleteMealsList;

    if (isAthleteMode) {
      const mealCarbs = M.calcAthleteMealCarbs({ peso: startWeight, remC: remAutoC, kjOggi: kj });
      const autoWeightsP = hasWorkoutDay
        ? { Colazione: 0.22, Pranzo: 0.33, Merenda: 0.15, Cena: 0.30 }
        : { Colazione: 0.20, 'Spuntino mattina': 0.10, Pranzo: 0.30, Merenda: 0.12, Cena: 0.28 };
      const autoWeightsF = hasWorkoutDay
        ? { Colazione: 0.20, Pranzo: 0.35, Merenda: 0.15, Cena: 0.30 }
        : { Colazione: 0.18, 'Spuntino mattina': 0.10, Pranzo: 0.32, Merenda: 0.12, Cena: 0.28 };
      const dayMealsOrder = hasWorkoutDay ? M.MEALS : M.COMPONI_MEALS_WITH_SNACK;

      dayMealsOrder.forEach((m) => {
        const pVal = Math.round(remAutoP * (autoWeightsP[m] || 0));
        const fVal = Math.round(remAutoF * (autoWeightsF[m] || 0));
        const cVal = mealCarbs[m] !== undefined ? mealCarbs[m] : 0;
        dayAutoMealTargets[m] = { p: pVal, f: fVal, c: cVal, kcal: (pVal * 4) + (fVal * 9) + (cVal * 4) };
      });
      dayAutoMealTargets['Pre-nanna'] = { p: pnP, f: pnF, c: pnC, kcal: (pnP * 4) + (pnF * 9) + (pnC * 4) };
      athleteMealsList = hasWorkoutDay
        ? (M.ATHLETE_MEALS || ['Colazione', 'Pranzo', 'Merenda', 'Cena', 'Pre-nanna'])
        : (M.ATHLETE_REST_MEALS || ['Colazione', 'Spuntino mattina', 'Pranzo', 'Merenda', 'Cena', 'Pre-nanna']);
    } else {
      const fitAuto = M.calcFitnessMealTargets({
        remP: remAutoP,
        remF: remAutoF,
        remC: remAutoC,
        hasWorkout: hasWorkoutDay,
        slots: hasWorkoutDay ? ['afternoon'] : [],
        boostMult: 1.45,
        pastiCustom: null,
      });
      athleteMealsList = fitAuto.fitnessMeals || M.COMPONI_MEALS_WITH_SNACK;
      athleteMealsList.forEach((m) => {
        const mt = fitAuto.mealTargets[m] || { p: 0, f: 0, c: 0 };
        dayAutoMealTargets[m] = {
          p: mt.p,
          f: mt.f,
          c: mt.c,
          kcal: (mt.p * 4) + (mt.f * 9) + (mt.c * 4),
        };
      });
    }

    const hasAnyCustomInDay = Object.keys(g.pasti_custom || {}).some((k) => {
      const cm = g.pasti_custom[k];
      return (cm?.c !== undefined && cm?.c !== null && cm?.c !== '') ||
        (cm?.p !== undefined && cm?.p !== null && cm?.p !== '') ||
        (cm?.f !== undefined && cm?.f !== null && cm?.f !== '');
    });

    const effMealsMap = {};
    let sumMealsC = 0;
    let sumMealsP = 0;
    let sumMealsF = 0;
    athleteMealsList.forEach((mName) => {
      const at = dayAutoMealTargets[mName] || { p: 0, c: 0, f: 0 };
      const cm = g.pasti_custom?.[mName] || {};
      const hasCustM = (cm.c !== undefined && cm.c !== null && cm.c !== '') ||
        (cm.p !== undefined && cm.p !== null && cm.p !== '') ||
        (cm.f !== undefined && cm.f !== null && cm.f !== '');
      const mC = (cm.c !== undefined && cm.c !== null && cm.c !== '') ? safeNum(cm.c) : at.c;
      const mP = (cm.p !== undefined && cm.p !== null && cm.p !== '') ? safeNum(cm.p) : at.p;
      const mF = (cm.f !== undefined && cm.f !== null && cm.f !== '') ? safeNum(cm.f) : at.f;
      effMealsMap[mName] = { c: mC, p: mP, f: mF, kcal: (mP * 4) + (mC * 4) + (mF * 9), isCustom: hasCustM };
      sumMealsC += mC;
      sumMealsP += mP;
      sumMealsF += mF;
    });
    const sumMealsKcal = (sumMealsP * 4) + (sumMealsC * 4) + (sumMealsF * 9);

    const effDayC = sumMealsC + intraC + postC;
    const effDayP = sumMealsP + postP;
    const effDayF = sumMealsF + postF;
    const effDayKcal = sumMealsKcal + intraKcal + postKcal;

    const diffC = effDayC - totC;
    const diffP = effDayP - totP;
    const diffF = effDayF - totF;
    const diffKcal = effDayKcal - totKcalMacro;
    const isCloseToTarget = Math.abs(diffC) <= 5 && Math.abs(diffP) <= 3 && Math.abs(diffF) <= 3;
    const isPeriCarboOverflow = (intraC + postC + pnC) > totC;

    const canDuplicate = dupIdx >= 0 && listForDup.length > 1;
    const isDupOpen = canDuplicate && dupSourceIdx === dupIdx;
    const isDayCollapsed = defaultCollapsed
      ? collapsedAthleteDays[collapseKey] !== false
      : collapsedAthleteDays[collapseKey] === true;
    const isCustomMealsOpen = openMealCustomDayIdx === collapseKey;

    return (
      <View key={collapseKey} style={[s.card, { marginTop: 10, padding: 12, backgroundColor: '#F8FAFC' }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
          {isFitRest ? (
            <Text style={[s.bold, { flex: 1, minWidth: 140, fontSize: 15, color: LIME_TEXT, paddingVertical: 4 }]}>
              🛌 Giorno di Riposo (Base)
            </Text>
          ) : (
            <TextInput
              style={[s.bold, { flex: 1, minWidth: 140, fontSize: 15, color: LIME_TEXT, paddingVertical: 4 }]}
              value={g.nome}
              placeholder={isFitWorkout ? `Allenamento ${dupIdx + 1}` : 'Giorno'}
              onChangeText={(v) => handleUpdTargetDay(targetSpec, 'nome', v)}
            />
          )}
          <TouchableOpacity
            onPress={() => setCollapsedAthleteDays((prev) => ({ ...prev, [collapseKey]: isDayCollapsed ? false : true }))}
            style={{ flexShrink: 0, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: isDayCollapsed ? '#DCFCE7' : '#F1F5F9', borderRadius: 6, borderWidth: 1, borderColor: isDayCollapsed ? '#16A34A' : '#CBD5E1' }}
          >
            <Text style={{ color: isDayCollapsed ? '#166534' : '#334155', fontSize: 12, fontWeight: 'bold' }}>
              {isDayCollapsed ? '▸ Apri' : '▾ Chiudi'}
            </Text>
          </TouchableOpacity>
          {canDuplicate ? (
            <TouchableOpacity
              onPress={() => setDupSourceIdx(isDupOpen ? null : dupIdx)}
              style={{ flexShrink: 0, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: isDupOpen ? '#DBEAFE' : '#FFFFFF', borderRadius: 6, borderWidth: 1, borderColor: '#3B82F6' }}
            >
              <Text style={{ color: '#1D4ED8', fontSize: 12, fontWeight: 'bold' }}>
                {isDupOpen ? '✕ Chiudi' : '📋 Duplica'}
              </Text>
            </TouchableOpacity>
          ) : null}
          {onRemove ? (
            <TouchableOpacity onPress={onRemove} style={{ paddingHorizontal: 6, paddingVertical: 4 }}>
              <Text style={{ color: '#E53E3E', fontWeight: 'bold', fontSize: 12 }}>✕ Rimuovi</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {isDupOpen ? (
          <View style={{ backgroundColor: '#EFF6FF', borderColor: '#3B82F6', borderWidth: 1.5, borderRadius: 8, padding: 10, marginVertical: 8 }}>
            <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1E40AF', marginBottom: 4 }}>
              📋 Duplica parametri di "{g.nome}" in:
            </Text>
            <Text style={{ fontSize: 11, color: '#1E3A8A', marginBottom: 8 }}>
              Tocca la destinazione (il nome{isAthleteMode ? ' e la data' : ''} non cambieranno):
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {listForDup.map((targetItem, tIdx) => {
                if (tIdx === dupIdx) return null;
                return (
                  <TouchableOpacity
                    key={targetItem.id || tIdx}
                    style={{ backgroundColor: '#FFFFFF', borderColor: '#3B82F6', borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5 }}
                    onPress={() => handleCopyParamsToDay(dupIdx, tIdx, dupListKey)}
                  >
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1D4ED8' }}>
                      👉 {targetItem.nome}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity
                style={{ backgroundColor: '#1E40AF', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 5 }}
                onPress={() => handleCopyParamsToAllDays(dupIdx, dupListKey)}
              >
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#FFFFFF' }}>
                  {isAthleteMode ? '🌟 Tutti gli altri giorni' : '🌟 Tutti gli altri allenamenti'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {isDayCollapsed ? (
          <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
            {isAthleteMode ? `📅 ${g.data} • ` : isFitRest ? '🛌 Riposo Base • ' : '🏋️ Allenamento • '}⚡ {kj} kJ{athleteSelfKj !== null ? ` (🏃 Atleta: ${athleteSelfKj} kJ)` : ''} • 🔥 {totKcalMacro} kcal (P:{totP}g • C:{totC}g • G:{totF}g)
          </Text>
        ) : (
          <>
            {athleteSelfKj !== null ? (
              <View style={{ backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#6EE7B7', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5, marginTop: 4, marginBottom: 4 }}>
                <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#065F46' }}>
                  🏃 kJ inseriti dall’atleta in autonomia: {athleteSelfKj} kJ (piano: {kj} kJ)
                </Text>
              </View>
            ) : null}

            {isAthleteMode ? (
              <Text style={[s.lbl, { marginTop: 4 }]}>Data: {g.data}</Text>
            ) : null}

            {/* 1. Spesa Energetica & Fabbisogno Stimato */}
            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10, marginTop: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, flexWrap: 'wrap', gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155' }}>
                  ⚡ Spesa Energetica &amp; Fabbisogno Stimato:
                </Text>
                {isFitRest ? (
                  <TouchableOpacity
                    onPress={handleRecalcFitRestFromBmr}
                    style={{ backgroundColor: '#EFF6FF', borderColor: '#93C5FD', borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}
                  >
                    <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#1D4ED8' }}>
                      ↺ Ricalcola su BMR×LAF (0 kJ)
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    onPress={() => handleToggleTargetSecondWorkout(targetSpec)}
                    style={{
                      backgroundColor: hasWo2 ? '#FEE2E2' : '#EFF6FF',
                      borderColor: hasWo2 ? '#FCA5A5' : '#93C5FD',
                      borderWidth: 1,
                      borderRadius: 6,
                      paddingHorizontal: 8,
                      paddingVertical: 3,
                    }}
                  >
                    <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: hasWo2 ? '#DC2626' : '#1D4ED8' }}>
                      {hasWo2 ? '✕ Rimuovi 2° Allenamento' : '+ Aggiungi 2° Allenamento'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
              <View style={s.row}>
                {isFitRest ? (
                  <View style={s.col}>
                    <Text style={s.lbl}>Spesa Energetica (kJ):</Text>
                    <Text style={[s.bold, { fontSize: 14, color: '#64748B', marginTop: 8 }]}>0 kJ (Riposo)</Text>
                  </View>
                ) : (
                  <>
                    <View style={s.col}>
                      <Text style={s.lbl}>{wo1Label ? `${wo1Label} (kJ):` : (hasWo2 ? '1° Allenamento (kJ):' : 'Spesa Energetica (kJ):')}</Text>
                      <TextInput
                        style={s.inp}
                        keyboardType="numeric"
                        value={String(g.kj ?? 0)}
                        onChangeText={(v) => handleUpdTargetKj(targetSpec, v, false)}
                      />
                    </View>
                    {hasWo2 ? (
                      <View style={s.col}>
                        <Text style={s.lbl}>{wo2Label} (kJ):</Text>
                        <TextInput
                          style={s.inp}
                          keyboardType="numeric"
                          value={String(g.kj2 ?? 0)}
                          onChangeText={(v) => handleUpdTargetKj(targetSpec, v, true)}
                        />
                      </View>
                    ) : null}
                  </>
                )}
                <View style={s.col}>
                  <Text style={s.lbl}>Fabbisogno Stimato:</Text>
                  <Text style={[s.bold, { fontSize: 15, color: '#0F172A', marginTop: 8 }]}>
                    ~{totKcalEst} kcal
                  </Text>
                  <Text style={{ fontSize: 10, color: '#16A34A', fontWeight: 'bold' }}>
                    ⚡ {hasWo2 ? `Tot ${kj} kJ • ` : ''}Macro auto su kJ
                  </Text>
                </View>
              </View>
              {!isFitRest && (isAthleteMode || hasWo2) ? (
                <View style={[s.row, { marginTop: 6 }]}>
                  <View style={s.col}>
                    <Text style={[s.lbl, { fontSize: 10.5 }]}>{hasWo2 ? 'Nome 1° allenamento:' : 'Nome allenamento:'}</Text>
                    <TextInput
                      style={[s.tInp, { backgroundColor: '#FFFFFF', paddingVertical: 5, fontSize: 12 }]}
                      placeholder={isFitWorkout && g.nome ? g.nome : 'es. Bici Endurance / Corsa'}
                      value={g.wo1_nome || ''}
                      onChangeText={(v) => handleUpdTargetDay(targetSpec, 'wo1_nome', v)}
                    />
                  </View>
                  {hasWo2 ? (
                    <View style={[s.col, { marginLeft: 8 }]}>
                      <Text style={[s.lbl, { fontSize: 10.5 }]}>Nome 2° allenamento:</Text>
                      <TextInput
                        style={[s.tInp, { backgroundColor: '#FFFFFF', paddingVertical: 5, fontSize: 12 }]}
                        placeholder="es. Palestra / Corsa"
                        value={g.wo2_nome || ''}
                        onChangeText={(v) => handleUpdTargetDay(targetSpec, 'wo2_nome', v)}
                      />
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>

            {/* Intestazione Strategia Bici & Recovery */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, marginBottom: 4, flexWrap: 'wrap', gap: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>
                ⚡ Strategia in Bici &amp; Post-Workout:
              </Text>
              {hasWorkoutDay ? (
                <TouchableOpacity
                  style={{ backgroundColor: '#FEF2F2', borderColor: '#FCA5A5', borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}
                  onPress={() => handleResetTargetPeriWorkout(targetSpec)}
                >
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#DC2626' }}>
                    🔄 Azzera Intra &amp; Post
                  </Text>
                </TouchableOpacity>
              ) : (
                <View style={{ backgroundColor: '#F1F5F9', borderColor: '#CBD5E1', borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 }}>
                  <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#64748B' }}>
                    🛌 Riposo (kJ = 0): Bici/Recovery esclusi
                  </Text>
                </View>
              )}
            </View>

            {/* 2. Intra-Workout (in bici) */}
            <View style={{ backgroundColor: hasWorkoutDay ? '#FFFBEB' : '#F8FAFC', borderWidth: 1, borderColor: hasWorkoutDay ? '#FCD34D' : '#CBD5E1', borderRadius: 8, padding: 10, marginTop: 4, opacity: hasWorkoutDay ? 1 : 0.72 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, flexWrap: 'wrap', gap: 4 }}>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#B45309' }}>
                  {wo1Label ? `🚴 Intra — ${wo1Label}:` : '🚴 Intra-Workout (in bici / borraccia):'}
                </Text>
                <View style={{ backgroundColor: '#FEF3C7', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5, borderWidth: 1, borderColor: '#FDE68A' }}>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#92400E' }}>
                    {intra1C}g C • {intra1C * 4} kcal {hasWorkoutDay ? `(${M.calcGPerKg(intra1C, startWeight)} g/kg)` : '(inattivo)'}
                  </Text>
                </View>
              </View>
              {hasWo2 ? (
                <TextInput
                  style={[s.tInp, { marginBottom: 6, backgroundColor: '#FFFFFF' }]}
                  placeholder={`Nome Intra ${wo1Label || '1° WO'} (es. Borraccia Bici / Maltodestrine)`}
                  value={g.intra?.nome || ''}
                  onChangeText={(v) => handleUpdTargetNested(targetSpec, 'intra', 'nome', v)}
                />
              ) : null}
              <View style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={s.lbl}>Ore {wo1Label || 'allenamento'}:</Text>
                  <TextInput
                    style={s.inp}
                    keyboardType="numeric"
                    value={String(g.intra?.ore ?? 0)}
                    onChangeText={(v) => handleUpdTargetNested(targetSpec, 'intra', 'ore', v)}
                  />
                </View>
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={s.lbl}>g/h Carboidrati:</Text>
                  <TextInput
                    style={s.inp}
                    keyboardType="numeric"
                    value={String(g.intra?.gh_carbo ?? 0)}
                    onChangeText={(v) => handleUpdTargetNested(targetSpec, 'intra', 'gh_carbo', v)}
                  />
                </View>
              </View>
              {rawIntra1C > 0 ? (
                <Text style={{ fontSize: 11, color: hasWorkoutDay ? '#92400E' : '#64748B', fontWeight: 'bold', marginTop: 4 }}>
                  🍶 {wo1Label || 'Borraccia 1'}: {rawIntra1C}g Carbo ({rawIntra1C * 4} kcal) — {g.intra?.nome || 'Maltodestrine/Gel'}{!hasWorkoutDay ? ' (⚠️ attivo solo con allenamento)' : ''}
                </Text>
              ) : null}
            </View>

            {/* 2B. Secondo Intra-Workout */}
            {hasWo2 ? (
              <View style={{ backgroundColor: hasWorkout2Day ? '#FFFBEB' : '#F8FAFC', borderWidth: 1, borderColor: hasWorkout2Day ? '#F59E0B' : '#CBD5E1', borderRadius: 8, padding: 10, marginTop: 6, opacity: hasWorkout2Day ? 1 : 0.72 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, flexWrap: 'wrap', gap: 4 }}>
                  <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#B45309' }}>
                    🏃‍♂️ Intra — {wo2Label}:
                  </Text>
                  <View style={{ backgroundColor: '#FEF3C7', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5, borderWidth: 1, borderColor: '#FDE68A' }}>
                    <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#92400E' }}>
                      {intra2C}g C • {intra2C * 4} kcal {hasWorkout2Day ? `(${M.calcGPerKg(intra2C, startWeight)} g/kg)` : '(inattivo)'}
                    </Text>
                  </View>
                </View>
                <TextInput
                  style={[s.tInp, { marginBottom: 6, backgroundColor: '#FFFFFF' }]}
                  placeholder={`Nome Intra ${wo2Label} (es. Gel Corsa / Palestra)`}
                  value={g.intra2?.nome || ''}
                  onChangeText={(v) => handleUpdTargetNested(targetSpec, 'intra2', 'nome', v)}
                />
                <View style={s.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.lbl}>Ore {wo2Label}:</Text>
                    <TextInput
                      style={s.inp}
                      keyboardType="numeric"
                      value={String(g.intra2?.ore ?? 0)}
                      onChangeText={(v) => handleUpdTargetNested(targetSpec, 'intra2', 'ore', v)}
                    />
                  </View>
                  <View style={{ flex: 1, marginLeft: 8 }}>
                    <Text style={s.lbl}>g/h Carboidrati:</Text>
                    <TextInput
                      style={s.inp}
                      keyboardType="numeric"
                      value={String(g.intra2?.gh_carbo ?? 0)}
                      onChangeText={(v) => handleUpdTargetNested(targetSpec, 'intra2', 'gh_carbo', v)}
                    />
                  </View>
                </View>
                {rawIntra2C > 0 ? (
                  <Text style={{ fontSize: 11, color: hasWorkout2Day ? '#92400E' : '#64748B', fontWeight: 'bold', marginTop: 4 }}>
                    🍶 {wo2Label}: {rawIntra2C}g Carbo ({rawIntra2C * 4} kcal) — {g.intra2?.nome || 'Gel / Maltodestrine'}
                  </Text>
                ) : null}
              </View>
            ) : null}

            {/* 3. Post-Workout Recovery Shake */}
            <View style={{ backgroundColor: hasWorkoutDay ? '#F0FDF4' : '#F8FAFC', borderWidth: 1, borderColor: hasWorkoutDay ? '#86EFAC' : '#CBD5E1', borderRadius: 8, padding: 10, marginTop: 8, opacity: hasWorkoutDay ? 1 : 0.72 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, flexWrap: 'wrap', gap: 4 }}>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>
                  {wo1Label ? `🥤 Recovery — ${wo1Label}:` : '🥤 Post-Workout Recovery:'}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5, borderWidth: 1, borderColor: '#BBF7D0' }}>
                    <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#166534' }}>
                      {post1C}C • {post1P}P • {post1F}L (~{Math.round((post1P * 4) + (post1C * 4) + (post1F * 9))} kcal){!hasWorkoutDay && (rawPost1P + rawPost1C > 0) ? ' [inattivo]' : ''}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => handleResetTargetRecovery(targetSpec, false)}
                    style={{ backgroundColor: '#FEF2F2', borderColor: '#FCA5A5', borderWidth: 1, borderRadius: 5, paddingHorizontal: 7, paddingVertical: 2 }}
                  >
                    <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#DC2626' }}>
                      🔄 Azzera Recovery
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginVertical: 4 }}>
                {M.POST_WORKOUT_PRESETS.map((pst, pIdx) => (
                  <TouchableOpacity
                    key={pIdx}
                    style={{ backgroundColor: '#DCFCE7', borderColor: '#4ADE80', borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 }}
                    onPress={() => handleApplyTargetRecoveryPreset(targetSpec, pst, false)}
                  >
                    <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#14532D' }}>{pst.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <TextInput
                style={[s.tInp, { marginTop: 2, backgroundColor: '#FFFFFF' }]}
                placeholder="Nome shake (es. Recovery Shake)"
                value={g.recovery?.nome || ''}
                onChangeText={(v) => handleUpdTargetNested(targetSpec, 'recovery', 'nome', v)}
              />
              <View style={s.row}>
                <View style={s.col}>
                  <Text style={s.lbl}>Carbo C (g):</Text>
                  <TextInput
                    style={s.inp}
                    keyboardType="numeric"
                    value={String(g.recovery?.c ?? 0)}
                    onChangeText={(v) => handleUpdTargetNested(targetSpec, 'recovery', 'c', v)}
                  />
                </View>
                <View style={s.col}>
                  <Text style={s.lbl}>Prot P (g):</Text>
                  <TextInput
                    style={s.inp}
                    keyboardType="numeric"
                    value={String(g.recovery?.p ?? 0)}
                    onChangeText={(v) => handleUpdTargetNested(targetSpec, 'recovery', 'p', v)}
                  />
                </View>
                <View style={s.col}>
                  <Text style={s.lbl}>Grassi L (g):</Text>
                  <TextInput
                    style={s.inp}
                    keyboardType="numeric"
                    value={String(g.recovery?.f ?? 0)}
                    onChangeText={(v) => handleUpdTargetNested(targetSpec, 'recovery', 'f', v)}
                  />
                </View>
              </View>
            </View>

            {/* 3B. Secondo Post-Workout Recovery */}
            {hasWo2 ? (
              <View style={{ backgroundColor: hasWorkout2Day ? '#F0FDF4' : '#F8FAFC', borderWidth: 1, borderColor: hasWorkout2Day ? '#4ADE80' : '#CBD5E1', borderRadius: 8, padding: 10, marginTop: 6, opacity: hasWorkout2Day ? 1 : 0.72 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, flexWrap: 'wrap', gap: 4 }}>
                  <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#166534' }}>
                    🥤 Recovery — {wo2Label}:
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5, borderWidth: 1, borderColor: '#BBF7D0' }}>
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#166534' }}>
                        {post2C}C • {post2P}P • {post2F}L (~{Math.round((post2P * 4) + (post2C * 4) + (post2F * 9))} kcal)
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => handleResetTargetRecovery(targetSpec, true)}
                      style={{ backgroundColor: '#FEF2F2', borderColor: '#FCA5A5', borderWidth: 1, borderRadius: 5, paddingHorizontal: 7, paddingVertical: 2 }}
                    >
                      <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#DC2626' }}>
                        🔄 Azzera Recovery
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginVertical: 4 }}>
                  {M.POST_WORKOUT_PRESETS.map((pst, pIdx) => (
                    <TouchableOpacity
                      key={pIdx}
                      style={{ backgroundColor: '#DCFCE7', borderColor: '#4ADE80', borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 }}
                      onPress={() => handleApplyTargetRecoveryPreset(targetSpec, pst, true)}
                    >
                      <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#14532D' }}>{pst.label}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
                <TextInput
                  style={[s.tInp, { marginTop: 2, backgroundColor: '#FFFFFF' }]}
                  placeholder={`Shake post ${wo2Label} (es. Recovery Shake)`}
                  value={g.recovery2?.nome || ''}
                  onChangeText={(v) => handleUpdTargetNested(targetSpec, 'recovery2', 'nome', v)}
                />
                <View style={s.row}>
                  <View style={s.col}>
                    <Text style={s.lbl}>Carbo C (g):</Text>
                    <TextInput
                      style={s.inp}
                      keyboardType="numeric"
                      value={String(g.recovery2?.c ?? '0')}
                      onChangeText={(v) => handleUpdTargetNested(targetSpec, 'recovery2', 'c', v)}
                    />
                  </View>
                  <View style={s.col}>
                    <Text style={s.lbl}>Prot P (g):</Text>
                    <TextInput
                      style={s.inp}
                      keyboardType="numeric"
                      value={String(g.recovery2?.p ?? '0')}
                      onChangeText={(v) => handleUpdTargetNested(targetSpec, 'recovery2', 'p', v)}
                    />
                  </View>
                  <View style={s.col}>
                    <Text style={s.lbl}>Grassi L (g):</Text>
                    <TextInput
                      style={s.inp}
                      keyboardType="numeric"
                      value={String(g.recovery2?.f ?? '0')}
                      onChangeText={(v) => handleUpdTargetNested(targetSpec, 'recovery2', 'f', v)}
                    />
                  </View>
                </View>
              </View>
            ) : null}

            {/* 4. Cruscotto Unificato: Target Giornata + Bilancio Completo */}
            <View style={{ backgroundColor: '#EFF6FF', borderWidth: 1.5, borderColor: '#93C5FD', borderRadius: 8, padding: 10, marginTop: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, flexWrap: 'wrap', gap: 6 }}>
                <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#1D4ED8' }}>
                  🎯 Target &amp; Conteggio Completo Giornata:
                </Text>
                <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#1E40AF' }}>
                  Target: {totKcalMacro} kcal (Stimato kJ: ~{totKcalEst} kcal)
                </Text>
              </View>

              <View style={s.row}>
                <View style={s.col}>
                  <Text style={s.lbl}>Carbo C (g):</Text>
                  <TextInput
                    style={s.inp}
                    keyboardType="numeric"
                    value={String(g.target_macro?.c ?? totC)}
                    onChangeText={(v) => handleUpdTargetNested(targetSpec, 'target_macro', 'c', v)}
                  />
                  <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                    {cKcal} kcal ({cPct}%)
                  </Text>
                  <Text style={{ fontSize: 10, color: '#64748B' }}>
                    {M.calcGPerKg(totC, startWeight)} g/kg
                  </Text>
                </View>
                <View style={s.col}>
                  <Text style={s.lbl}>Prot P (g):</Text>
                  <TextInput
                    style={s.inp}
                    keyboardType="numeric"
                    value={String(g.target_macro?.p ?? totP)}
                    onChangeText={(v) => handleUpdTargetNested(targetSpec, 'target_macro', 'p', v)}
                  />
                  <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                    {pKcal} kcal ({pPct}%)
                  </Text>
                  <Text style={{ fontSize: 10, color: '#64748B' }}>
                    {M.calcGPerKg(totP, startWeight)} g/kg
                  </Text>
                </View>
                <View style={s.col}>
                  <Text style={s.lbl}>Grassi L (g):</Text>
                  <TextInput
                    style={s.inp}
                    keyboardType="numeric"
                    value={String(g.target_macro?.f ?? totF)}
                    onChangeText={(v) => handleUpdTargetNested(targetSpec, 'target_macro', 'f', v)}
                  />
                  <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                    {fKcal} kcal ({fPct}%)
                  </Text>
                  <Text style={{ fontSize: 10, color: '#64748B' }}>
                    {M.calcGPerKg(totF, startWeight)} g/kg
                  </Text>
                </View>
              </View>

              {/* Tabella Bilancio Sempre Visibile */}
              <View style={{ backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: (diffC === 0 && diffP === 0 && diffF === 0) ? '#22C55E' : isCloseToTarget ? '#86EFAC' : '#F59E0B', borderRadius: 8, padding: 9, marginTop: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, flexWrap: 'wrap', gap: 4 }}>
                  <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#0F172A' }}>
                    📊 Ripartizione Grammi &amp; Kcal (Pasti + Bici + Post-WO):
                  </Text>
                  <View style={{ backgroundColor: isCloseToTarget ? '#DCFCE7' : '#FEF3C7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                    <Text style={{ fontSize: 10, fontWeight: 'bold', color: isCloseToTarget ? '#166534' : '#92400E' }}>
                      {(diffC === 0 && diffP === 0 && diffF === 0) ? '✅ 100% In Target' : isCloseToTarget ? '✅ In Target' : `⚠️ Δ ${diffC >= 0 ? '+' : ''}${diffC}C • ${diffP >= 0 ? '+' : ''}${diffP}P • ${diffF >= 0 ? '+' : ''}${diffF}L`}
                    </Text>
                  </View>
                </View>

                <View style={{ borderTopWidth: 1, borderColor: '#E2E8F0', paddingTop: 4, gap: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 11, fontWeight: '600', color: '#334155', flex: 1.4 }}>
                      🍽️ {athleteMealsList.length} Pasti Solidi
                    </Text>
                    <Text style={{ fontSize: 11, color: '#0F172A', flex: 1.5, textAlign: 'right' }}>
                      {sumMealsC}C • {sumMealsP}P • {sumMealsF}L
                    </Text>
                    <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#0369A1', width: 68, textAlign: 'right' }}>
                      {sumMealsKcal} kcal
                    </Text>
                  </View>

                  {hasWorkoutDay || rawIntraC > 0 ? (
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontSize: 11, fontWeight: '600', color: '#B45309', flex: 1.4 }}>🚴 In Bici (Intra)</Text>
                      <Text style={{ fontSize: 11, color: '#92400E', flex: 1.5, textAlign: 'right' }}>
                        {intraC}C • 0P • 0L
                      </Text>
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#B45309', width: 68, textAlign: 'right' }}>
                        {intraKcal} kcal
                      </Text>
                    </View>
                  ) : null}

                  {hasWorkoutDay || rawPostP + rawPostC > 0 ? (
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontSize: 11, fontWeight: '600', color: '#15803D', flex: 1.4 }}>🥤 Post-Workout</Text>
                      <Text style={{ fontSize: 11, color: '#166534', flex: 1.5, textAlign: 'right' }}>
                        {postC}C • {postP}P • {postF}L
                      </Text>
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#15803D', width: 68, textAlign: 'right' }}>
                        {postKcal} kcal
                      </Text>
                    </View>
                  ) : null}

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderColor: '#CBD5E1', paddingTop: 4, marginTop: 2 }}>
                    <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#0F172A', flex: 1.4 }}>Totale vs Target</Text>
                    <Text style={{ fontSize: 11, fontWeight: 'bold', color: isCloseToTarget ? '#166534' : '#B45309', flex: 1.5, textAlign: 'right' }}>
                      {effDayC}/{totC}C • {effDayP}/{totP}P • {effDayF}/{totF}L
                    </Text>
                    <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#1D4ED8', width: 68, textAlign: 'right' }}>
                      {effDayKcal} kcal
                    </Text>
                  </View>
                </View>

                {isPeriCarboOverflow ? (
                  <View style={{ backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FCA5A5', borderRadius: 6, padding: 6, marginTop: 6 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#B91C1C' }}>
                      ⚠️ Attenzione: Bici ({intraC}g) + Post ({postC}g){pnC > 0 ? ` + Pre-nanna (${pnC}g)` : ''} = {intraC + postC + pnC}g superano il Target Carbo ({totC}g)! Aumenta il Target Carbo C o riduci Intra/Post.
                    </Text>
                  </View>
                ) : null}

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 8 }}>
                  {athleteMealsList.map((mName) => {
                    const em = effMealsMap[mName];
                    return (
                      <View key={mName} style={{ backgroundColor: em.isCustom ? '#F0FDF4' : '#F8FAFC', borderWidth: 1, borderColor: em.isCustom ? '#86EFAC' : '#E2E8F0', borderRadius: 5, paddingHorizontal: 6, paddingVertical: 3 }}>
                        <Text style={{ fontSize: 10, color: '#0F172A' }}>
                          <Text style={{ fontWeight: 'bold' }}>{mName}:</Text> {em.c}C • {em.p}P • {em.f}L <Text style={{ color: '#0369A1', fontWeight: 'bold' }}>({em.kcal} kcal)</Text>
                        </Text>
                      </View>
                    );
                  })}
                </View>
                {isFitWorkout ? (
                  <Text style={{ fontSize: 10, color: '#475569', marginTop: 5 }}>
                    💡 Ripartizione indicativa (Pomeriggio): in app si adatta allo slot orario scelto dal paziente (es. Mattina rimuove Spuntino mattina).
                  </Text>
                ) : null}

                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 }}>
                  <TouchableOpacity
                    onPress={() => {
                      if (isCustomMealsOpen) {
                        setOpenMealCustomDayIdx(null);
                      } else {
                        if (!hasAnyCustomInDay) {
                          handlePrefillTargetAllMeals(targetSpec, dayAutoMealTargets, athleteMealsList);
                        }
                        setOpenMealCustomDayIdx(collapseKey);
                      }
                    }}
                    style={{
                      backgroundColor: isCustomMealsOpen ? '#334155' : '#0284C7',
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderRadius: 6,
                    }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: 'bold' }}>
                      {isCustomMealsOpen ? '✓ Chiudi modifica macro pasti' : '✏️ Modifica Macro Pasti'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* 5. Tendina / Dropdown Macro per Singolo Pasto */}
              <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, marginTop: 8, overflow: 'hidden' }}>
                <TouchableOpacity
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: 10,
                    backgroundColor: isCustomMealsOpen ? '#F1F5F9' : '#FFFFFF',
                  }}
                  onPress={() => setOpenMealCustomDayIdx(isCustomMealsOpen ? null : collapseKey)}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155' }}>
                      🍽️ Personalizza Macro per Pasto (Opzionale)
                    </Text>
                    {hasAnyCustomInDay ? (
                      <View style={{ backgroundColor: isCloseToTarget ? '#DCFCE7' : '#FEF3C7', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4 }}>
                        <Text style={{ fontSize: 10, fontWeight: 'bold', color: isCloseToTarget ? '#166534' : '#92400E' }}>
                          ✏️ Personalizzato ({effDayC}C • {effDayP}P • {effDayF}F {diffC === 0 && diffP === 0 && diffF === 0 ? '• ✅ In target' : `• Δ: ${diffC >= 0 ? '+' : ''}${diffC}C`})
                        </Text>
                      </View>
                    ) : (
                      <View style={{ backgroundColor: '#E0F2FE', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4 }}>
                        <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#0369A1' }}>Valori Auto (✅ In target)</Text>
                      </View>
                    )}
                  </View>
                  <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#64748B' }}>
                    {isCustomMealsOpen ? '▲ Chiudi' : '▼ Apri'}
                  </Text>
                </TouchableOpacity>

                {isCustomMealsOpen ? (
                  <View style={{ padding: 10, borderTopWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#F8FAFC' }}>
                    <View style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 8, padding: 10, marginBottom: 10 }}>
                      <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#1E40AF', marginBottom: 4 }}>
                        💡 Ripartizione Automatica Calcolata per {g.nome} (al netto di {intraC}g C in bici e {postC}C/{postP}P recovery):
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                        {athleteMealsList.map((mName) => {
                          const at = dayAutoMealTargets[mName];
                          const cm = g.pasti_custom?.[mName];
                          const isCust = Boolean(
                            (cm?.c !== undefined && cm?.c !== '') ||
                            (cm?.p !== undefined && cm?.p !== '') ||
                            (cm?.f !== undefined && cm?.f !== '')
                          );
                          return (
                            <View
                              key={mName}
                              style={{
                                backgroundColor: '#FFFFFF',
                                borderWidth: 1,
                                borderColor: isCust ? '#86EFAC' : '#DBEAFE',
                                borderRadius: 6,
                                paddingHorizontal: 7,
                                paddingVertical: 3,
                              }}
                            >
                              <Text style={{ fontSize: 11, color: '#0F172A' }}>
                                <Text style={{ fontWeight: 'bold' }}>{mName}:</Text> {at.c}C • {at.p}P • {at.f}F (~{at.kcal} kcal)
                                {isCust ? <Text style={{ color: '#166534', fontWeight: 'bold' }}> (✏️)</Text> : null}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                        <TouchableOpacity
                          style={{ backgroundColor: '#1D4ED8', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 }}
                          onPress={() => handlePrefillTargetAllMeals(targetSpec, dayAutoMealTargets, athleteMealsList)}
                        >
                          <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: 'bold' }}>
                            ⚡ Precompila tutti i pasti con i valori calcolati
                          </Text>
                        </TouchableOpacity>
                        {hasAnyCustomInDay ? (
                          <TouchableOpacity
                            style={{ backgroundColor: '#FEE2E2', borderWidth: 1, borderColor: '#FCA5A5', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 }}
                            onPress={() => handleResetTargetCustomMeals(targetSpec)}
                          >
                            <Text style={{ color: '#991B1B', fontSize: 11, fontWeight: 'bold' }}>
                              🔄 Ripristina tutti i pasti su Auto
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    </View>

                    {/* CARD CONTROLLO LIVE: Somma Macro Pasti vs Target Giornata */}
                    <View
                      style={{
                        backgroundColor: '#FFFFFF',
                        borderWidth: 2,
                        borderColor: (diffC === 0 && diffP === 0 && diffF === 0) ? '#22C55E' : isCloseToTarget ? '#86EFAC' : '#F59E0B',
                        borderRadius: 8,
                        padding: 10,
                        marginBottom: 10,
                      }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, borderBottomWidth: 1, borderColor: '#F1F5F9', paddingBottom: 6 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0F172A' }}>
                            📊 Somma Macro Pasti vs Target Giornata
                          </Text>
                          {hasAnyCustomInDay ? (
                            <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4 }}>
                              <Text style={{ fontSize: 9.5, fontWeight: 'bold', color: '#166534' }}>Modifiche Attive</Text>
                            </View>
                          ) : null}
                        </View>
                        <View style={{
                          backgroundColor: (diffC === 0 && diffP === 0 && diffF === 0) ? '#DCFCE7' : isCloseToTarget ? '#ECFDF5' : '#FEF3C7',
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: 5,
                        }}>
                          <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: isCloseToTarget ? '#166534' : '#92400E' }}>
                            {(diffC === 0 && diffP === 0 && diffF === 0) ? '✅ In target' : isCloseToTarget ? '✅ Quasi in target' : '⚠️ Verifica differenze'}
                          </Text>
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                        <View style={{ flex: 1, minWidth: 100, backgroundColor: '#F8FAFC', padding: 6, borderRadius: 6, borderWidth: 1, borderColor: '#E2E8F0' }}>
                          <Text style={{ fontSize: 10, color: '#64748B', fontWeight: 'bold' }}>CARBO C</Text>
                          <Text style={{ fontSize: 13, fontWeight: 'bold', color: Math.abs(diffC) <= 5 ? '#166534' : '#B45309' }}>
                            {effDayC} / {totC}g ({diffC === 0 ? '✅' : `${diffC > 0 ? '+' : ''}${diffC}g`})
                          </Text>
                        </View>
                        <View style={{ flex: 1, minWidth: 100, backgroundColor: '#F8FAFC', padding: 6, borderRadius: 6, borderWidth: 1, borderColor: '#E2E8F0' }}>
                          <Text style={{ fontSize: 10, color: '#64748B', fontWeight: 'bold' }}>PROT P</Text>
                          <Text style={{ fontSize: 13, fontWeight: 'bold', color: Math.abs(diffP) <= 3 ? '#166534' : '#B45309' }}>
                            {effDayP} / {totP}g ({diffP === 0 ? '✅' : `${diffP > 0 ? '+' : ''}${diffP}g`})
                          </Text>
                        </View>
                        <View style={{ flex: 1, minWidth: 100, backgroundColor: '#F8FAFC', padding: 6, borderRadius: 6, borderWidth: 1, borderColor: '#E2E8F0' }}>
                          <Text style={{ fontSize: 10, color: '#64748B', fontWeight: 'bold' }}>GRASSI L</Text>
                          <Text style={{ fontSize: 13, fontWeight: 'bold', color: Math.abs(diffF) <= 3 ? '#166534' : '#B45309' }}>
                            {effDayF} / {totF}g ({diffF === 0 ? '✅' : `${diffF > 0 ? '+' : ''}${diffF}g`})
                          </Text>
                        </View>
                        <View style={{ flex: 1, minWidth: 100, backgroundColor: '#F8FAFC', padding: 6, borderRadius: 6, borderWidth: 1, borderColor: '#E2E8F0' }}>
                          <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#475569' }}>CALORIE TOTALI</Text>
                          <Text style={{ fontSize: 13, fontWeight: 'bold', color: Math.abs(diffKcal) <= 15 ? '#166534' : '#B45309' }}>
                            ~{effDayKcal} / {totKcalMacro} kcal
                          </Text>
                        </View>
                      </View>
                    </View>

                    <Text style={{ fontSize: 11, color: '#64748B', marginBottom: 8 }}>
                      I campi mostrano i grammi esatti calcolati. Per modificare un pasto puoi toccare <Text style={{ fontWeight: 'bold', color: '#1D4ED8' }}>"✏️ Modifica"</Text> oppure digitare direttamente i grammi desiderati.
                    </Text>

                    {athleteMealsList.map((meal) => {
                      const autoM = dayAutoMealTargets[meal] || { p: 0, c: 0, f: 0, kcal: 0 };
                      const customMeal = g.pasti_custom?.[meal] || {};
                      const mP = customMeal.p;
                      const mC = customMeal.c;
                      const mF = customMeal.f;
                      const hasCustomP = mP !== undefined && mP !== null && mP !== '';
                      const hasCustomC = mC !== undefined && mC !== null && mC !== '';
                      const hasCustomF = mF !== undefined && mF !== null && mF !== '';
                      const hasAnyCustom = hasCustomP || hasCustomC || hasCustomF;

                      const effP = hasCustomP ? safeNum(mP) : autoM.p;
                      const effC = hasCustomC ? safeNum(mC) : autoM.c;
                      const effF = hasCustomF ? safeNum(mF) : autoM.f;
                      const effKcal = (effP * 4) + (effC * 4) + (effF * 9);

                      return (
                        <View
                          key={meal}
                          style={{
                            marginBottom: 8,
                            padding: 8,
                            backgroundColor: '#FFFFFF',
                            borderRadius: 6,
                            borderWidth: 1,
                            borderColor: hasAnyCustom ? '#86EFAC' : '#E2E8F0',
                          }}
                        >
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0F172A' }}>{meal}</Text>
                              {meal === 'Pre-nanna' ? (
                                <View style={{ backgroundColor: '#FAF5FF', borderWidth: 1, borderColor: '#E9D5FF', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4 }}>
                                  <Text style={{ fontSize: 9.5, color: '#7E22CE', fontWeight: 'bold' }}>🫐 60g Mirtilli / Frutti rossi</Text>
                                </View>
                              ) : null}
                              <View style={{ backgroundColor: hasAnyCustom ? '#DCFCE7' : '#F1F5F9', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4 }}>
                                <Text style={{ fontSize: 10, fontWeight: 'bold', color: hasAnyCustom ? '#166534' : '#64748B' }}>
                                  {hasAnyCustom ? '✏️ Personalizzato' : '💡 Valori Auto'}
                                </Text>
                              </View>
                            </View>

                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: hasAnyCustom ? '#15803D' : '#0369A1' }}>
                                ~{effKcal} kcal
                              </Text>
                              {hasAnyCustom ? (
                                <TouchableOpacity
                                  onPress={() => handleResetTargetSingleMeal(targetSpec, meal)}
                                  style={{ paddingHorizontal: 6, paddingVertical: 2, backgroundColor: '#FEE2E2', borderRadius: 4 }}
                                >
                                  <Text style={{ fontSize: 10, color: '#991B1B', fontWeight: 'bold' }}>↩️ Reimposta Auto</Text>
                                </TouchableOpacity>
                              ) : (
                                <TouchableOpacity
                                  onPress={() => handlePrefillTargetSingleMeal(targetSpec, meal, autoM)}
                                  style={{ paddingHorizontal: 6, paddingVertical: 2, backgroundColor: '#EFF6FF', borderRadius: 4 }}
                                >
                                  <Text style={{ fontSize: 10, color: '#1D4ED8', fontWeight: 'bold' }}>✏️ Modifica</Text>
                                </TouchableOpacity>
                              )}
                            </View>
                          </View>

                          {isAthleteMode && meal === 'Pranzo' && (hasWorkoutDay || postC > 0) ? (
                            <View style={{ backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FCD34D', borderRadius: 5, paddingHorizontal: 8, paddingVertical: 5, marginBottom: 6 }}>
                              <Text style={{ fontSize: 10.5, color: '#92400E', fontWeight: 'bold' }}>
                                🥤 Post-WO: ricorda di considerare i carboidrati del recovery sul Pranzo {postC > 0 ? `(slot Recovery separato attivo: ${postC}g C / ${postP}g P già scalati)` : '(slot Recovery a 0g: includili qui se si allena al mattino)'}.
                              </Text>
                            </View>
                          ) : null}

                          <View style={s.row}>
                            <View style={s.col}>
                              <Text style={[s.lbl, { fontSize: 10, marginBottom: 2 }]}>
                                Carbo C (g): <Text style={{ color: hasCustomC ? '#15803D' : '#0284C7', fontWeight: 'bold' }}>{effC}g</Text>
                              </Text>
                              <TextInput
                                style={[
                                  s.inp,
                                  {
                                    paddingVertical: 4,
                                    fontSize: 12,
                                    backgroundColor: hasCustomC ? '#F0FDF4' : '#FFFFFF',
                                    borderColor: hasCustomC ? '#86EFAC' : '#CBD5E1',
                                    fontWeight: hasCustomC ? 'bold' : 'normal',
                                  },
                                ]}
                                keyboardType="numeric"
                                placeholder={String(autoM.c)}
                                value={hasCustomC ? String(mC) : ''}
                                onChangeText={(v) => handleUpdTargetCustomMeal(targetSpec, meal, 'c', v)}
                              />
                            </View>

                            <View style={s.col}>
                              <Text style={[s.lbl, { fontSize: 10, marginBottom: 2 }]}>
                                Prot P (g): <Text style={{ color: hasCustomP ? '#15803D' : '#0284C7', fontWeight: 'bold' }}>{effP}g</Text>
                              </Text>
                              <TextInput
                                style={[
                                  s.inp,
                                  {
                                    paddingVertical: 4,
                                    fontSize: 12,
                                    backgroundColor: hasCustomP ? '#F0FDF4' : '#FFFFFF',
                                    borderColor: hasCustomP ? '#86EFAC' : '#CBD5E1',
                                    fontWeight: hasCustomP ? 'bold' : 'normal',
                                  },
                                ]}
                                keyboardType="numeric"
                                placeholder={String(autoM.p)}
                                value={hasCustomP ? String(mP) : ''}
                                onChangeText={(v) => handleUpdTargetCustomMeal(targetSpec, meal, 'p', v)}
                              />
                            </View>

                            <View style={s.col}>
                              <Text style={[s.lbl, { fontSize: 10, marginBottom: 2 }]}>
                                Grassi L (g): <Text style={{ color: hasCustomF ? '#15803D' : '#0284C7', fontWeight: 'bold' }}>{effF}g</Text>
                              </Text>
                              <TextInput
                                style={[
                                  s.inp,
                                  {
                                    paddingVertical: 4,
                                    fontSize: 12,
                                    backgroundColor: hasCustomF ? '#F0FDF4' : '#FFFFFF',
                                    borderColor: hasCustomF ? '#86EFAC' : '#CBD5E1',
                                    fontWeight: hasCustomF ? 'bold' : 'normal',
                                  },
                                ]}
                                keyboardType="numeric"
                                placeholder={String(autoM.f)}
                                value={hasCustomF ? String(mF) : ''}
                                onChangeText={(v) => handleUpdTargetCustomMeal(targetSpec, meal, 'f', v)}
                              />
                            </View>
                          </View>
                        </View>
                      );
                    })}

                    <View style={{ backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 6, padding: 8, marginTop: 4, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#334155' }}>
                        Totale Giornata: {effDayC}g C • {effDayP}g P • {effDayF}g F (~{effDayKcal} kcal)
                      </Text>
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: isCloseToTarget ? '#166534' : '#B45309' }}>
                        {(diffC === 0 && diffP === 0 && diffF === 0)
                          ? '✅ Somma 100% In Target'
                          : `Delta: ${(diffC >= 0 ? '+' : '')}${diffC}C • ${(diffP >= 0 ? '+' : '')}${diffP}P • ${(diffF >= 0 ? '+' : '')}${diffF}F`}
                      </Text>
                    </View>

                    {hasAnyCustomInDay ? (
                      <TouchableOpacity
                        style={{ alignSelf: 'flex-end', marginTop: 4, paddingVertical: 4, paddingHorizontal: 8 }}
                        onPress={() => handleResetTargetCustomMeals(targetSpec)}
                      >
                        <Text style={{ fontSize: 11, color: '#DC2626', fontWeight: 'bold' }}>
                          🔄 Ripristina ripartizione automatica per tutti i pasti
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ) : null}
              </View>

              {/* 6. Nota Giornaliera al Paziente */}
              <View style={{ backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#BAE6FD', borderRadius: 8, padding: 10, marginTop: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0369A1' }}>
                    📝 Nota al Paziente per {g.nome}:
                  </Text>
                  <TouchableOpacity
                    style={{
                      backgroundColor: g.mostra_nota_giorno !== false ? '#E0F2FE' : '#F1F5F9',
                      borderColor: g.mostra_nota_giorno !== false ? '#38BDF8' : '#CBD5E1',
                      borderWidth: 1,
                      borderRadius: 6,
                      paddingHorizontal: 8,
                      paddingVertical: 3,
                    }}
                    onPress={() => handleUpdTargetDay(targetSpec, 'mostra_nota_giorno', !(g.mostra_nota_giorno !== false))}
                  >
                    <Text style={{ fontSize: 11, fontWeight: 'bold', color: g.mostra_nota_giorno !== false ? '#0284C7' : '#64748B' }}>
                      {g.mostra_nota_giorno !== false ? '👁️ Visibile al paziente' : '🙈 Nascosta'}
                    </Text>
                  </TouchableOpacity>
                </View>
                <TextInput
                  style={[s.tInp, { minHeight: 46, backgroundColor: '#FFFFFF', fontSize: 12 }]}
                  placeholder="Indicazioni specifiche per questa giornata (es. borraccia con carboidrati, pasta a pranzo, ecc.)..."
                  multiline
                  value={g.nota_giorno || ''}
                  onChangeText={(v) => handleUpdTargetDay(targetSpec, 'nota_giorno', v)}
                />
                <Text style={{ fontSize: 10, color: '#0284C7', marginTop: 3 }}>
                  💡 Questa nota è specifica per {g.nome}. La Nota Generale di Federico Baldassarre resterà comunque visibile su tutte le giornate.
                </Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 10 }}>
              <TouchableOpacity
                onPress={() => setCollapsedAthleteDays((prev) => ({ ...prev, [collapseKey]: true }))}
                style={{ flexShrink: 0, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#F1F5F9', borderRadius: 6, borderWidth: 1, borderColor: '#CBD5E1' }}
              >
                <Text style={{ color: '#334155', fontSize: 12, fontWeight: 'bold' }}>
                  ▾ Chiudi
                </Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>
    );
}
