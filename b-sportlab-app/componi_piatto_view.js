import React, { useState, useMemo } from 'react';
import { Text, View, TextInput, TouchableOpacity, ScrollView, Modal } from 'react-native';
import { s } from './stile';
import * as M from './motore';
import { UI, trFood, trRecipeText, trDayLabel, macroLetters } from './lingue';
import { trCookedShort } from './paziente_helpers';

// ─── 1. VISTA COMPONI PIATTO SEMPLICE ───────────────────────────────────────
export function ComponiPiattoView({
  daily,
  flt = [],
  bad = [],
  isFixedMode = false,
  consumedItems = {},
  onToggleConsumed,
  customPlateGrams = {},
  onSetCustomPlateGrams = null,
  onResetMealCustomGrams = null,
  patientFoodPrefs = null,
  diaryEntries = {},
  onRemoveDiaryEntry = null,
  consumedRecipes = {},
  onRemoveConsumedRecipe = null,
  skippedMeals = [],
  onToggleSkipMeal = null,
  onSaveDayToMenu = null,
  todayDayKey = 'Lun',
  lang = 'it',
}) {
  const t = UI[lang] || UI.it;
  const plateMeals = useMemo(() => {
    return M.buildComponiPiattoMeals(daily, flt, bad, skippedMeals, patientFoodPrefs);
  }, [daily, flt, bad, skippedMeals, patientFoodPrefs]);

  const mealOrder = useMemo(() => {
    const baseOrder = M.getComponiMealsOrder ? M.getComponiMealsOrder(daily) : M.MEALS;
    const keys = Object.keys(plateMeals || {});
    if (keys.length > 0) {
      return baseOrder.filter((m) => Boolean(plateMeals[m]));
    }
    return baseOrder;
  }, [plateMeals, daily]);

  const [activeMeal, setActiveMeal] = useState(mealOrder[0] || 'Colazione');
  const [altModalCat, setAltModalCat] = useState(null);
  const [altModalSearchOpen, setAltModalSearchOpen] = useState(false);
  const [altModalQuery, setAltModalQuery] = useState('');
  const [gramEditor, setGramEditor] = useState(null);
  const [showSaladTip, setShowSaladTip] = useState(false);
  const [savedPlateMenuMsg, setSavedPlateMenuMsg] = useState('');

  const effectiveMeal = mealOrder.includes(activeMeal) ? activeMeal : (mealOrder[0] || 'Colazione');

  const openAltModal = (catKey) => {
    setAltModalCat(catKey);
    setAltModalSearchOpen(false);
    setAltModalQuery('');
  };

  const closeAltModal = () => {
    setAltModalCat(null);
    setAltModalSearchOpen(false);
    setAltModalQuery('');
  };

  const previewCookedGrams = (rawG, it) => {
    const g = Number(rawG) || 0;
    if (!it?.isCookable || g <= 0) return g;
    const ratio = Number(it.cookedRatio) || 1.0;
    if (ratio === 1.0) return g;
    const exact = Math.round(g * ratio);
    if (exact >= 100) {
      const r5 = Math.round(exact / 5) * 5;
      return r5 !== g ? r5 : exact;
    }
    return exact;
  };

  const formatEggCountLabel = (rawG) => {
    const g = Number(rawG) || 0;
    if (g <= 0) return null;
    const n = Math.max(1, Math.round(g / 55));
    if (lang === 'de') return `~${n} ${n === 1 ? 'Ei' : 'Eier'}`;
    if (lang === 'fr') return `~${n} ${n === 1 ? 'œuf' : 'œufs'}`;
    if (lang === 'en') return `~${n} ${n === 1 ? 'egg' : 'eggs'}`;
    return `~${n} ${n === 1 ? 'uovo' : 'uova'}`;
  };

  const openGramEditor = (mealKey, item, currentG, isLocked, companionItem = null, solvedObj = null) => {
    if (isFixedMode || !onSetCustomPlateGrams || !item) return;
    if (altModalCat) closeAltModal();
    const bounds = M.getComponiFoodBounds ? M.getComponiFoodBounds(item) : { minG: 5, maxG: 300 };
    const minG = item.id === 'uova_intere' ? 50 : Math.min(bounds.minG, item.cat === 'F' ? 2 : 5);
    const absMaxG = Math.max(minG, bounds.maxG || 300);
    const dynMaxRaw = Number(solvedObj?.maxEditableGramsById?.[item.id]);
    const maxG = Number.isFinite(dynMaxRaw) && dynMaxRaw > 0
      ? Math.max(minG, Math.min(absMaxG, Math.round(dynMaxRaw)))
      : absMaxG;
    const isMealCapped = maxG < absMaxG;
    const lockedSet = new Set(solvedObj?.lockedIds || []);
    const sameCatChecked = solvedObj?.checkedByCat?.[item.cat] || [];
    const hasOtherLockedSameCat = sameCatChecked.some((x) => x && x.id !== item.id && lockedSet.has(x.id));
    const step = absMaxG <= 45 ? 1 : 5;
    const initVal = Math.max(minG, Math.min(maxG, Math.round(Number(currentG) || minG)));
    setGramEditor({
      meal: mealKey,
      item,
      minG,
      maxG,
      absMaxG,
      isMealCapped,
      hasOtherLockedSameCat,
      step,
      inputVal: String(initVal),
      isLocked: Boolean(isLocked),
      companionItem: companionItem || null,
    });
  };

  const closeGramEditor = () => setGramEditor(null);

  const stepGramEditor = (delta) => {
    setGramEditor((prev) => {
      if (!prev) return null;
      const parsed = Number(String(prev.inputVal || '').replace(',', '.'));
      const cur = Number.isFinite(parsed) && parsed > 0 ? parsed : prev.minG;
      const next = Math.max(prev.minG, Math.min(prev.maxG, Math.round(cur + delta)));
      return { ...prev, inputVal: String(next) };
    });
  };

  const applyGramEditor = () => {
    if (!gramEditor || !onSetCustomPlateGrams) return;
    const parsed = Number(String(gramEditor.inputVal || '').replace(',', '.'));
    const safeG = Number.isFinite(parsed) && parsed > 0
      ? Math.max(gramEditor.minG, Math.min(gramEditor.maxG, Math.round(parsed)))
      : gramEditor.minG;
    onSetCustomPlateGrams(gramEditor.meal, gramEditor.item.id, safeG, gramEditor.item, gramEditor.companionItem);
    setGramEditor(null);
  };

  const resetGramEditorItem = () => {
    if (!gramEditor || !onSetCustomPlateGrams) return;
    onSetCustomPlateGrams(gramEditor.meal, gramEditor.item.id, null, gramEditor.item, null);
    setGramEditor(null);
  };

  const mealIcons = {
    Colazione: '🌅',
    'Spuntino mattina': '🍎',
    Pranzo: '☀️',
    Merenda: '🍏',
    Cena: '🌙',
    'Pre-nanna': '🫐',
  };

  const renderPlateItem = (m, item, isPrimary = true, solved = null, extraTag = null, companionItem = null) => {
    const isChecked = Boolean(consumedItems[`${m}_${item.id}`]);
    const isLockedItem = Boolean(isChecked && Number(customPlateGrams?.[`${m}_${item.id}`]) > 0);
    const isPatientFav = Number(item.patientFreqCount || 0) >= 3;
    const shortCooked = trCookedShort(item.cookedLabel, lang);
    const displayG = solved?.gramsById?.[item.id] !== undefined ? solved.gramsById[item.id] : item.gCrudo;
    const effCotto = solved?.gCottoById?.[item.id] !== undefined ? solved.gCottoById[item.id] : item.gCotto;
    const effMacros = solved?.macrosById?.[item.id] || { c: item.c || 0, p: item.p || 0, f: item.f || 0, kcal: item.kcal || 0 };
    const isZeroCovered = displayG === 0;
    const canEditGrams = !isFixedMode && !isZeroCovered && Boolean(onSetCustomPlateGrams);
    const itemWithSolved = { ...item, gCrudo: displayG, gCotto: effCotto, c: effMacros.c, p: effMacros.p, f: effMacros.f, kcal: effMacros.kcal };

    return (
      <TouchableOpacity
        key={item.id}
        disabled={isFixedMode || (isZeroCovered && !isChecked)}
        onPress={() => onToggleConsumed && onToggleConsumed(m, item.id, itemWithSolved)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingVertical: 9,
          paddingHorizontal: 10,
          borderRadius: 8,
          backgroundColor: isChecked ? '#DCFCE7' : (isZeroCovered ? '#F8FAFC' : (isPrimary ? '#FFFFFF' : '#FFFDF5')),
          marginBottom: 5,
          borderWidth: 1,
          borderColor: isChecked ? '#16A34A' : (isZeroCovered ? '#E2E8F0' : (isPrimary ? '#E2E8F0' : '#FDE68A')),
          opacity: isZeroCovered && !isChecked ? 0.72 : 1,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0, marginRight: 8 }}>
          {!isFixedMode ? (
            <Text style={{ fontSize: 16 }}>{isChecked ? '☑️' : (isZeroCovered ? '✅' : '⚪')}</Text>
          ) : (
            <Text style={{ color: '#64748B', fontSize: 14 }}>•</Text>
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 13.5, fontWeight: '700', color: isZeroCovered ? '#64748B' : '#0F172A' }}>
              {trFood(item.nome, lang)}{isPatientFav ? ' ⭐' : ''}
            </Text>
            {extraTag && !isZeroCovered && !isChecked ? (
              <Text style={{ fontSize: 10.5, color: '#B45309', fontWeight: '700', marginTop: 1 }}>
                {extraTag}
              </Text>
            ) : null}
            {isZeroCovered ? (
              <Text style={{ fontSize: 10.5, color: '#16A34A', fontWeight: '600', marginTop: 1 }}>
                ✅ {lang === 'de' ? 'Bereits durch gewählte Lebensmittel abgedeckt' : lang === 'fr' ? 'Déjà couvert par les aliments choisis' : lang === 'en' ? 'Already covered by selected foods' : 'Già coperto dagli alimenti scelti'}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={{ alignItems: 'flex-end', flexShrink: 0, minWidth: 68 }}>
          <TouchableOpacity
            disabled={!canEditGrams}
            activeOpacity={0.75}
            onPress={(e) => {
              if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
              openGramEditor(m, itemWithSolved, displayG, isLockedItem, companionItem, solved);
            }}
            style={{
              backgroundColor: isLockedItem ? '#FEF3C7' : (isChecked ? '#BBF7D0' : (isZeroCovered ? '#E2E8F0' : '#F1F5F9')),
              borderWidth: canEditGrams ? 1 : 0,
              borderColor: isLockedItem ? '#F59E0B' : (isChecked ? '#4ADE80' : '#CBD5E1'),
              paddingVertical: 3,
              paddingHorizontal: 8,
              borderRadius: 6,
            }}
          >
            <Text style={{ fontSize: 12.5, fontWeight: '800', color: isLockedItem ? '#92400E' : (isZeroCovered ? '#64748B' : '#0F172A') }}>
              {isLockedItem ? '🔒 ' : ''}{isZeroCovered ? '0g' : `${displayG}g`}{!isZeroCovered && item.isCookable ? <Text style={{ fontSize: 11, fontWeight: '500', color: '#475569' }}> {lang === 'de' ? 'roh' : lang === 'fr' ? 'cru' : lang === 'en' ? 'raw' : 'crudo'}</Text> : null}{canEditGrams && !isLockedItem ? <Text style={{ fontSize: 10, color: '#64748B' }}> ✎</Text> : null}
            </Text>
          </TouchableOpacity>
          {!isZeroCovered && item.id === 'uova_intere' ? (
            <Text style={{ fontSize: 11, color: '#0284C7', fontWeight: '700', marginTop: 2 }}>
              🥚 {formatEggCountLabel(displayG)}
            </Text>
          ) : !isZeroCovered && item.isCookable && effCotto !== displayG ? (
            <Text style={{ fontSize: 11, color: '#0284C7', fontWeight: '600', marginTop: 2 }}>
              ~{effCotto}g {shortCooked}
            </Text>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  };

  const m = effectiveMeal;
  const mealData = plateMeals[m];
  if (!mealData) return null;

  const isPeri = mealData.isPeriWorkout;
  const prefix = `${m}_`;
  const mealCheckedIds = Object.keys(consumedItems || {})
    .filter((k) => k.startsWith(prefix) && consumedItems[k])
    .map((k) => k.slice(prefix.length));
  const mealManualGrams = {};
  Object.keys(customPlateGrams || {}).forEach((k) => {
    if (!k.startsWith(prefix)) return;
    const val = Number(customPlateGrams[k]);
    if (Number.isFinite(val) && val > 0) {
      mealManualGrams[k.slice(prefix.length)] = val;
    }
  });
  const mealDiaryEntries = diaryEntries[m] || [];
  const mealConsumedRecipe = consumedRecipes?.[m] || null;
  const diaryExtra = mealDiaryEntries.reduce(
    (acc, e) => ({
      c: acc.c + (Number(e.c) || 0),
      p: acc.p + (Number(e.p) || 0),
      f: acc.f + (Number(e.f) || 0),
    }),
    {
      c: Number(mealConsumedRecipe?.totC ?? mealConsumedRecipe?.c ?? 0) || 0,
      p: Number(mealConsumedRecipe?.totP ?? mealConsumedRecipe?.p ?? 0) || 0,
      f: Number(mealConsumedRecipe?.totF ?? mealConsumedRecipe?.f ?? 0) || 0,
    }
  );
  const solved = M.solveComponiPiattoMeal
    ? M.solveComponiPiattoMeal(mealData, mealCheckedIds, diaryExtra, mealManualGrams)
    : null;

  const checkedSet = new Set(mealCheckedIds);
  const allMealFoodItems = [
    ...(mealData.carbo?.primary || []),
    ...(mealData.carbo?.alternatives || []),
    ...(mealData.protein?.primary || []),
    ...(mealData.protein?.alternatives || []),
    ...(mealData.fat?.primary || []),
    ...(mealData.fat?.alternatives || []),
    ...(mealData.fruits?.primary || []),
    ...(mealData.fruits?.alternatives || []),
  ].filter((x) => x && x.id);

  const selectedReadyItems = [];
  const seenReadyIds = new Set();
  allMealFoodItems.forEach((it) => {
    if (!checkedSet.has(it.id) || seenReadyIds.has(it.id)) return;
    seenReadyIds.add(it.id);
    const displayG = solved?.gramsById?.[it.id] !== undefined ? solved.gramsById[it.id] : it.gCrudo;
    const effCotto = solved?.gCottoById?.[it.id] !== undefined ? solved.gCottoById[it.id] : it.gCotto;
    const shortCooked = trCookedShort(it.cookedLabel, lang);
    if (displayG > 0) {
      selectedReadyItems.push({ ...it, displayG, effCotto, shortCooked });
    }
  });

  // Stato sintetico guidato del pasto (senza macro tecnici)
  const hasCarboSection = (mealData.carbo?.primary?.length || 0) > 0;
  const hasProtSection = (mealData.protein?.primary?.length || 0) > 0;
  const hasFatSection = (mealData.fat?.primary?.length || 0) > 0;

  const hasCheckedC = [...(mealData.carbo?.primary || []), ...(mealData.carbo?.alternatives || [])].some((x) => checkedSet.has(x.id));
  const hasCheckedP = [...(mealData.protein?.primary || []), ...(mealData.protein?.alternatives || [])].some((x) => checkedSet.has(x.id));
  const hasCheckedF = [...(mealData.fat?.primary || []), ...(mealData.fat?.alternatives || [])].some((x) => checkedSet.has(x.id));

  const carboDone = !hasCarboSection || Boolean(solved?.covered?.carbo) || (hasCheckedC && !solved?.needsMoreCarboWithChecked);
  const protDone = !hasProtSection || Boolean(solved?.covered?.protein) || (hasCheckedP && !solved?.needsMoreProteinWithChecked);
  const fatDone = !hasFatSection || Boolean(solved?.covered?.fat) || hasCheckedF;

  const needsSecondCarbo = Boolean(hasCheckedC && solved?.needsMoreCarboWithChecked);
  const needsSecondProt = Boolean(hasCheckedP && solved?.needsMoreProteinWithChecked);

  const missingSteps = [];
  if (!carboDone) {
    missingSteps.push(
      needsSecondCarbo
        ? (lang === 'de' ? '2. Kohlenhydratquelle' : lang === 'fr' ? '2ᵉ source de glucides' : lang === 'en' ? '2nd carb source' : '2ª fonte di carboidrati')
        : (lang === 'de' ? 'Kohlenhydrate' : lang === 'fr' ? 'Glucides' : lang === 'en' ? 'Carbs' : 'Carboidrati')
    );
  }
  if (!protDone) {
    missingSteps.push(
      needsSecondProt
        ? (lang === 'de' ? '2. Eiweißquelle' : lang === 'fr' ? '2ᵉ source de protéines' : lang === 'en' ? '2nd protein source' : '2ª fonte proteica')
        : (lang === 'de' ? 'Eiweiß' : lang === 'fr' ? 'Protéines' : lang === 'en' ? 'Protein' : 'Proteine')
    );
  }
  if (!fatDone) missingSteps.push(lang === 'de' ? 'Gesunde Fette' : lang === 'fr' ? 'Bons lipides' : lang === 'en' ? 'Healthy fats' : 'Grassi buoni');

  const isSkipped = Boolean(mealData?.isSkipped || (Array.isArray(skippedMeals) && skippedMeals.includes(m)));
  const canSkipMeal = Boolean(!isFixedMode && onToggleSkipMeal && m !== 'Pre-nanna' && mealCheckedIds.length === 0 && mealDiaryEntries.length === 0 && !mealConsumedRecipe);
  const isMealComplete = !isSkipped && missingSteps.length === 0 && (mealCheckedIds.length > 0 || mealDiaryEntries.length > 0 || Boolean(mealConsumedRecipe) || (solved && solved.checkedCount > 0));

  return (
    <View style={{ marginBottom: 20 }}>
      {/* Selettore Pasto Singolo (Tab orizzontali) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 6, marginBottom: 12, paddingVertical: 2 }}
      >
        {mealOrder.map((mealKey) => {
          const isAct = mealKey === m;
          const isKeySkipped = Array.isArray(skippedMeals) && skippedMeals.includes(mealKey);
          const mealHasItems = !isKeySkipped && (Object.keys(consumedItems || {}).some((k) => k.startsWith(`${mealKey}_`) && consumedItems[k]) || (diaryEntries[mealKey] || []).length > 0);
          return (
            <TouchableOpacity
              key={mealKey}
              onPress={() => setActiveMeal(mealKey)}
              style={{
                paddingVertical: 8,
                paddingHorizontal: 12,
                borderRadius: 10,
                borderWidth: 1.5,
                borderColor: isAct ? '#0F172A' : (isKeySkipped ? '#F59E0B' : (mealHasItems ? '#16A34A' : '#CBD5E1')),
                backgroundColor: isAct ? '#0F172A' : (isKeySkipped ? '#FEF3C7' : (mealHasItems ? '#F0FDF4' : '#FFFFFF')),
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
              }}
            >
              <Text style={{ fontSize: 13 }}>{isKeySkipped ? '⏭️' : (mealIcons[mealKey] || '🍽️')}</Text>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: isAct ? '#FFFFFF' : (isKeySkipped ? '#92400E' : (mealHasItems ? '#166534' : '#334155')) }}>
                {t.meals[mealKey] || mealKey}{mealHasItems ? ' ✓' : ''}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View
        style={[
          s.card,
          {
            borderWidth: isPeri ? 2 : 1,
            borderColor: isPeri ? '#F59E0B' : (isSkipped ? '#FCD34D' : '#E2E8F0'),
            marginBottom: 16,
          },
        ]}
      >
        {/* Intestazione Pasto */}
        <View style={[s.rowBet, { flexWrap: 'wrap', gap: 6 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={{ fontSize: 18 }}>{isSkipped ? '⏭️' : (mealIcons[m] || '🍽️')}</Text>
            <Text style={[s.sec, { fontSize: 16, marginBottom: 0 }]}>{(t.meals[m] || m).toUpperCase()}</Text>
          </View>
          {!isFixedMode && isMealComplete ? (
            <View style={{ backgroundColor: '#DCFCE7', paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6 }}>
              <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#166534' }}>
                ✅ {lang === 'de' ? 'Vollständig' : lang === 'fr' ? 'Complet' : lang === 'en' ? 'Complete' : 'Completo'}
              </Text>
            </View>
          ) : canSkipMeal && !isSkipped ? (
            <TouchableOpacity
              onPress={() => onToggleSkipMeal(m)}
              style={{ backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#F59E0B', paddingVertical: 4, paddingHorizontal: 9, borderRadius: 8 }}
            >
              <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#B45309' }}>
                ⏭️ {lang === 'de' ? 'Mahlzeit auslassen' : lang === 'fr' ? 'Sauter ce repas' : lang === 'en' ? 'Skip this meal' : 'Salto questo pasto'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Ricetta mangiata dal Ricettario per questo pasto */}
        {mealConsumedRecipe ? (
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingVertical: 6,
              paddingHorizontal: 8,
              backgroundColor: '#F0FDF4',
              borderRadius: 6,
              marginTop: 6,
              borderWidth: 1,
              borderColor: '#86EFAC',
            }}
          >
            <View style={{ flex: 1, minWidth: 0, marginRight: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>
                🥗 {mealConsumedRecipe.title || (trRecipeText(mealConsumedRecipe, lang)?.title) || 'Ricetta'}
              </Text>
              {mealConsumedRecipe.ingredientsLabel ? (
                <Text style={{ fontSize: 10.5, color: '#15803D', marginTop: 1 }}>
                  {mealConsumedRecipe.ingredientsLabel}
                </Text>
              ) : null}
              <Text style={{ fontSize: 10.5, color: '#166534', marginTop: 1 }}>
                {Math.round(mealConsumedRecipe.kcal || 0)} kcal | {macroLetters(lang).p} {Math.round(mealConsumedRecipe.totP ?? mealConsumedRecipe.p ?? 0)}g | {macroLetters(lang).c} {Math.round(mealConsumedRecipe.totC ?? mealConsumedRecipe.c ?? 0)}g | {macroLetters(lang).f} {Math.round(mealConsumedRecipe.totF ?? mealConsumedRecipe.f ?? 0)}g
              </Text>
            </View>
            {!isFixedMode && onRemoveConsumedRecipe ? (
              <TouchableOpacity onPress={() => onRemoveConsumedRecipe(m)}>
                <Text style={{ color: '#EF4444', fontSize: 14, fontWeight: 'bold', padding: 4 }}>✕</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        {/* Voci già registrate nel Diario Libero per questo pasto */}
        {mealDiaryEntries.map((entry) => (
          <View
            key={entry.id}
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingVertical: 5,
              paddingHorizontal: 8,
              backgroundColor: '#EFF6FF',
              borderRadius: 6,
              marginTop: 6,
              borderWidth: 1,
              borderColor: '#BFDBFE',
            }}
          >
            <View style={{ flex: 1, minWidth: 0, marginRight: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: '#1E3A8A' }}>
                📖 {trFood(entry.nome, lang)} ({entry.grams}g {entry.isCooked ? (lang === 'de' ? 'gegart' : lang === 'fr' ? 'cuit' : lang === 'en' ? 'cooked' : 'cotto') : (lang === 'de' ? 'roh' : lang === 'fr' ? 'cru' : lang === 'en' ? 'raw' : 'crudo')})
              </Text>
              <Text style={{ fontSize: 10.5, color: '#3B82F6' }}>
                {entry.kcal} kcal | {macroLetters(lang).p} {entry.p}g | {macroLetters(lang).c} {entry.c}g | {macroLetters(lang).f} {entry.f}g
              </Text>
            </View>
            {!isFixedMode && onRemoveDiaryEntry ? (
              <TouchableOpacity onPress={() => onRemoveDiaryEntry(m, entry.id)}>
                <Text style={{ color: '#EF4444', fontSize: 14, fontWeight: 'bold', padding: 4 }}>✕</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ))}

        {isSkipped ? (
          <View style={{ backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#F59E0B', borderRadius: 10, padding: 12, marginTop: 10 }}>
            <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#92400E', marginBottom: 4 }}>
              ⏭️ {lang === 'de' ? 'Mahlzeit ausgelassen – Energie umverteilt' : lang === 'fr' ? 'Repas sauté – apports redistribués' : lang === 'en' ? 'Meal skipped – calories redistributed' : 'Pasto saltato — calorie ridistribuite negli altri pasti'}
            </Text>
            <Text style={{ fontSize: 12, color: '#78350F', lineHeight: 17, marginBottom: 10 }}>
              {lang === 'de'
                ? 'Die Makros dieser Mahlzeit wurden automatisch auf deine übrigen aktiven Mahlzeiten des Tages verteilt, damit du nichts verlierst.'
                : lang === 'fr'
                ? 'Les apports de ce repas ont été automatiquement répartis sur vos autres repas actifs de la journée.'
                : lang === 'en'
                ? 'This meal’s calories and macros were automatically spread across your remaining active meals today so you don’t fall short.'
                : 'Le calorie e i macro di questo pasto sono stati ridistribuiti automaticamente sugli altri pasti attivi di oggi, così non perdi energia.'}
            </Text>
            {onToggleSkipMeal ? (
              <TouchableOpacity
                onPress={() => onToggleSkipMeal(m)}
                style={{ backgroundColor: '#0F172A', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, alignSelf: 'flex-start' }}
              >
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#FFFFFF' }}>
                  ↺ {lang === 'de' ? 'Mahlzeit wiederherstellen' : lang === 'fr' ? 'Rétablir ce repas' : lang === 'en' ? 'Restore this meal' : 'Ripristina questo pasto'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <>
        {/* Stato Sintetico Guidato (compatto) */}
        {!isFixedMode && m !== 'Pre-nanna' ? (
          <View
            style={{
              backgroundColor: isMealComplete ? '#DCFCE7' : (mealCheckedIds.length > 0 ? '#EFF6FF' : '#F8FAFC'),
              borderWidth: 1,
              borderColor: isMealComplete ? '#86EFAC' : (mealCheckedIds.length > 0 ? '#BFDBFE' : '#E2E8F0'),
              borderRadius: 8,
              paddingVertical: 6,
              paddingHorizontal: 10,
              marginTop: 8,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <Text style={{ flex: 1, minWidth: 160, fontSize: 11.5, fontWeight: 'bold', color: isMealComplete ? '#166534' : (mealCheckedIds.length > 0 ? '#1E40AF' : '#475569') }}>
              {mealCheckedIds.length === 0
                ? (lang === 'de'
                    ? '👆 Tippe auf deine Auswahl oder auf die Gramm'
                    : lang === 'fr'
                    ? '👆 Touchez vos aliments ou les grammes'
                    : lang === 'en'
                    ? '👆 Tap foods to select or tap grams to adjust'
                    : '👆 Tocca gli alimenti o i grammi per personalizzare')
                : isMealComplete
                ? (lang === 'de'
                    ? '✅ Mahlzeit komplett!'
                    : lang === 'fr'
                    ? '✅ Repas complet !'
                    : lang === 'en'
                    ? '✅ Meal complete!'
                    : '✅ Pasto completo!')
                : (lang === 'de'
                    ? `➕ Fehlt noch: ${missingSteps.join(' • ')}`
                    : lang === 'fr'
                    ? `➕ À choisir : ${missingSteps.join(' • ')}`
                    : lang === 'en'
                    ? `➕ Remaining: ${missingSteps.join(' • ')}`
                    : `➕ Manca: ${missingSteps.join(' • ')}`)}
            </Text>
            {onResetMealCustomGrams && (solved?.lockedIds?.length || 0) > 0 ? (
              <TouchableOpacity
                onPress={() => onResetMealCustomGrams(m)}
                style={{
                  backgroundColor: '#FEF3C7',
                  borderWidth: 1,
                  borderColor: '#F59E0B',
                  borderRadius: 6,
                  paddingVertical: 3,
                  paddingHorizontal: 8,
                }}
              >
                <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#92400E' }}>
                  ↺ {lang === 'de' ? 'Auto-Gewicht' : lang === 'fr' ? 'Poids auto' : lang === 'en' ? 'Auto grams' : 'Pesi Auto'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        {/* Banner Peri-Workout per Atleta se applicabile */}
        {isPeri ? (
          <View
            style={{
              backgroundColor: '#FEF3C7',
              borderWidth: 1,
              borderColor: '#F59E0B',
              borderRadius: 6,
              padding: 6,
              marginTop: 8,
              marginBottom: 4,
            }}
          >
            <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#B45309', textAlign: 'center' }}>
              {lang === 'de' ? '⚡ Peri-Workout-Mahlzeit' : lang === 'fr' ? '⚡ Repas Péri-Workout' : lang === 'en' ? '⚡ Peri-Workout Meal' : '⚡ Pasto Peri-Workout'}
            </Text>
          </View>
        ) : null}

        {/* Idea Insalatona Completa (compatta 1 riga espandibile, solo giorni di riposo, Pranzo/Cena) */}
        {!daily?.hasWorkout && (m === 'Pranzo' || m === 'Cena') ? (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setShowSaladTip((v) => !v)}
            style={{
              backgroundColor: '#ECFDF5',
              borderWidth: 1,
              borderColor: '#6EE7B7',
              borderRadius: 8,
              paddingVertical: 6,
              paddingHorizontal: 10,
              marginTop: 8,
              marginBottom: 2,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#065F46' }}>
                🥗 {lang === 'de'
                  ? 'Tipp: Alles als großer Salatteller'
                  : lang === 'fr'
                  ? 'Astuce : En grande salade complète'
                  : lang === 'en'
                  ? 'Tip: Make it a complete bowl salad'
                  : 'Idea giorno di riposo: Insalatona Completa'}
              </Text>
              <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#047857' }}>{showSaladTip ? '▲' : '▾'}</Text>
            </View>
            {showSaladTip ? (
              <Text style={{ fontSize: 11, color: '#047857', marginTop: 4, lineHeight: 15 }}>
                {lang === 'de'
                  ? 'Kombiniere deine Protein-, Kohlenhydrat- und Fettquelle in einer großen Schüssel mit viel Blattsalat/Gemüse.'
                  : lang === 'fr'
                  ? 'Rassemblez protéines, glucides et lipides dans un grand bol avec crudités et salade verte.'
                  : lang === 'en'
                  ? 'Combine your protein, carb and fat choices in one cold bowl over generous greens & veggies.'
                  : 'Puoi unire Proteina + Carboidrato + Grassi in un’unica ciotola fredda su base di verdure/lattuga con limone o aceto.'}
              </Text>
            ) : null}
          </TouchableOpacity>
        ) : null}

        {/* 1, 2, 3: SEZIONI MACRO PULITE (1 PRINCIPALE + EVENTUALI SCELTE + MODAL ALTERNATIVE) */}
        {(() => {
          const macroSections = [
            {
              catKey: 'C',
              title: lang === 'de' ? '🌾 KOHLENHYDRATE' : lang === 'fr' ? '🌾 GLUCIDES' : lang === 'en' ? '🌾 CARBS' : '🌾 CARBOIDRATI',
              titleColor: '#B45309',
              altBg: '#FFFBEB',
              altBorder: '#FDE68A',
              altLinkColor: '#D97706',
              isCovered: Boolean(solved?.covered?.carbo),
              coveredLabel: lang === 'de' ? '✅ OK' : lang === 'fr' ? '✅ OK' : lang === 'en' ? '✅ Done' : '✅ Coperti',
              catData: mealData.carbo,
              placeholder: lang === 'de' ? '🔍 Kohlenhydrate suchen...' : lang === 'fr' ? '🔍 Chercher glucide...' : lang === 'en' ? '🔍 Search carbs...' : '🔍 Cerca carboidrato...',
            },
            {
              catKey: 'P',
              title: lang === 'de' ? '🥩 EIWEISS' : lang === 'fr' ? '🥩 PROTÉINES' : lang === 'en' ? '🥩 PROTEIN' : '🥩 PROTEINE',
              titleColor: '#1E40AF',
              altBg: '#EFF6FF',
              altBorder: '#BFDBFE',
              altLinkColor: '#2563EB',
              isCovered: Boolean(solved?.covered?.protein),
              coveredLabel: lang === 'de' ? '✅ OK' : lang === 'fr' ? '✅ OK' : lang === 'en' ? '✅ Done' : '✅ Coperte',
              catData: mealData.protein,
              placeholder: lang === 'de' ? '🔍 Eiweiß suchen...' : lang === 'fr' ? '🔍 Chercher protéine...' : lang === 'en' ? '🔍 Search protein...' : '🔍 Cerca proteina...',
            },
            {
              catKey: 'F',
              title: lang === 'de' ? '🫒 FETTE' : lang === 'fr' ? '🫒 LIPIDES' : lang === 'en' ? '🫒 FATS' : '🫒 GRASSI BUONI',
              titleColor: '#15803D',
              altBg: '#F0FDF4',
              altBorder: '#BBF7D0',
              altLinkColor: '#16A34A',
              isCovered: Boolean(solved?.covered?.fat),
              coveredLabel: lang === 'de' ? '✅ OK' : lang === 'fr' ? '✅ OK' : lang === 'en' ? '✅ Done' : '✅ Coperti',
              catData: mealData.fat,
              placeholder: lang === 'de' ? '🔍 Fette suchen...' : lang === 'fr' ? '🔍 Chercher lipide...' : lang === 'en' ? '🔍 Search fat...' : '🔍 Cerca grasso...',
            },
          ];

          const activeModalSec = altModalCat === 'FR'
            ? {
                catKey: 'FR',
                title: lang === 'de' ? '🫐 ABENDOBST' : lang === 'fr' ? '🫐 FRUITS DU SOIR' : lang === 'en' ? '🫐 EVENING FRUIT' : '🫐 FRUTTA SERALE',
                titleColor: '#7E22CE',
                altBg: '#FAF5FF',
                altBorder: '#E9D5FF',
                altLinkColor: '#7E22CE',
                isCovered: false,
                coveredLabel: '',
                catData: mealData.fruits,
                placeholder: lang === 'de' ? '🔍 Obst suchen...' : lang === 'fr' ? '🔍 Chercher fruit...' : lang === 'en' ? '🔍 Search fruit...' : '🔍 Cerca frutto...',
              }
            : macroSections.find((x) => x.catKey === altModalCat) || null;

          const modalAllItems = activeModalSec
            ? [...(activeModalSec.catData?.primary || []), ...(activeModalSec.catData?.alternatives || [])]
            : [];
          const normModalQ = altModalQuery.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          const modalFilteredItems = normModalQ
            ? modalAllItems.filter((it) => {
                const rawName = String(it.nome || '');
                const locName = trFood(rawName, lang);
                const hay = `${rawName} ${locName}`
                  .toLowerCase()
                  .normalize('NFD')
                  .replace(/[\u0300-\u036f]/g, '');
                return hay.includes(normModalQ);
              })
            : [
                ...modalAllItems.filter((it) => checkedSet.has(it.id)),
                ...modalAllItems.filter((it) => !checkedSet.has(it.id)),
              ];
          const modalCheckedCount = modalAllItems.filter((it) => checkedSet.has(it.id)).length;

          return (
            <>
              {macroSections.map((sec) => {
                if (!sec.catData?.primary?.length) return null;
                const allSecItems = [...(sec.catData.primary || []), ...(sec.catData.alternatives || [])];
                const checkedSecItems = allSecItems.filter((it) => checkedSet.has(it.id));
                const baseVisibleItems = checkedSecItems.length > 0 ? checkedSecItems : (sec.catData.primary || []);
                const autoSecond = solved?.suggestedSecondByCat?.[sec.catKey] || null;
                const showAutoSecond = Boolean(autoSecond && !baseVisibleItems.some((x) => x.id === autoSecond.id));
                const visibleSecItems = showAutoSecond ? [...baseVisibleItems, autoSecond] : baseVisibleItems;
                const altCount = (sec.catData.alternatives || []).length;
                const secondSourceTag =
                  lang === 'de'
                    ? '➕ 2. Quelle zum Erreichen des Ziels'
                    : lang === 'fr'
                    ? '➕ 2ᵉ source pour compléter la part'
                    : lang === 'en'
                    ? '➕ 2nd source to reach meal target'
                    : '➕ 2ª fonte per completare la quota';

                return (
                  <View key={sec.catKey} style={{ marginTop: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5, gap: 6 }}>
                      <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: sec.titleColor }}>
                        {sec.title}
                      </Text>
                      {sec.isCovered ? (
                        <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4 }}>
                          <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#166534' }}>{sec.coveredLabel}</Text>
                        </View>
                      ) : null}
                    </View>

                    {!isFixedMode && !showAutoSecond && ((sec.catKey === 'C' && needsSecondCarbo) || (sec.catKey === 'P' && needsSecondProt)) ? (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => openAltModal(sec.catKey)}
                        style={{
                          backgroundColor: '#FEF3C7',
                          borderWidth: 1,
                          borderColor: '#F59E0B',
                          borderRadius: 6,
                          paddingVertical: 5,
                          paddingHorizontal: 8,
                          marginBottom: 6,
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#B45309' }}>
                          {sec.catKey === 'C'
                            ? (lang === 'de'
                                ? '⚠️ Höchstportion erreicht: tippe hier für eine 2. Kohlenhydratquelle.'
                                : lang === 'fr'
                                ? '⚠️ Portion max : touchez ici pour une 2ᵉ source de glucides.'
                                : lang === 'en'
                                ? '⚠️ Max portion reached: tap here to add a 2nd carb source.'
                                : '⚠️ Porzione massima raggiunta: tocca qui per aggiungere una 2ª fonte di carboidrati.')
                            : (lang === 'de'
                                ? '⚠️ Höchstportion erreicht: tippe hier für eine 2. Eiweißquelle.'
                                : lang === 'fr'
                                ? '⚠️ Portion max : touchez ici pour une 2ᵉ source de protéines.'
                                : lang === 'en'
                                ? '⚠️ Max portion reached: tap here to add a 2nd protein source.'
                                : '⚠️ Porzione massima raggiunta: tocca qui per aggiungere una 2ª fonte proteica.')}
                        </Text>
                      </TouchableOpacity>
                    ) : null}

                    {visibleSecItems.map((item) => {
                      const isAutoSecondItem = showAutoSecond && autoSecond?.id === item.id;
                      const isPrimItem = sec.catData.primary.some((p) => p.id === item.id);
                      const companionForEdit = (showAutoSecond && checkedSecItems.length === 0)
                        ? (isAutoSecondItem ? (sec.catData.primary?.[0] || null) : (isPrimItem ? autoSecond : null))
                        : null;
                      return renderPlateItem(m, item, isPrimItem, solved, isAutoSecondItem ? secondSourceTag : null, companionForEdit);
                    })}

                    {altCount > 0 ? (
                      <TouchableOpacity
                        onPress={() => openAltModal(sec.catKey)}
                        style={{
                          alignSelf: 'flex-start',
                          marginTop: 2,
                          backgroundColor: sec.altBg,
                          borderWidth: 1,
                          borderColor: sec.altBorder,
                          paddingHorizontal: 10,
                          paddingVertical: 4,
                          borderRadius: 7,
                        }}
                      >
                        <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: sec.altLinkColor }}>
                          🔄 {lang === 'de' ? 'Ändern / Mehr' : lang === 'fr' ? 'Changer / Plus' : lang === 'en' ? 'Change / Alternatives' : 'Cambia / Alternative'} ({altCount})
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                );
              })}

              {/* Finestra Modale Alternative + Ricerca compatta con icona 🔍 */}
              <Modal visible={Boolean(activeModalSec)} transparent animationType="slide" onRequestClose={closeAltModal}>
                <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.55)', justifyContent: 'flex-end' }}>
                  <View style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: 18, borderTopRightRadius: 18, maxHeight: '86%', padding: 14 }}>
                    {activeModalSec ? (
                      <>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, gap: 8 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                            <Text style={{ fontSize: 15, fontWeight: '800', color: activeModalSec.titleColor }}>
                              {activeModalSec.title}
                            </Text>
                            {activeModalSec.isCovered ? (
                              <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 }}>
                                <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#166534' }}>{activeModalSec.coveredLabel}</Text>
                              </View>
                            ) : null}
                          </View>
                          <TouchableOpacity
                            onPress={() => {
                              const nextOpen = !altModalSearchOpen;
                              setAltModalSearchOpen(nextOpen);
                              if (!nextOpen) setAltModalQuery('');
                            }}
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: 9,
                              backgroundColor: altModalSearchOpen ? '#0F172A' : '#F1F5F9',
                              borderWidth: 1,
                              borderColor: altModalSearchOpen ? '#0F172A' : '#CBD5E1',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Text style={{ fontSize: 15, color: altModalSearchOpen ? '#A3E635' : '#0F172A' }}>🔍</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={closeAltModal}
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: 9,
                              backgroundColor: '#F1F5F9',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Text style={{ fontSize: 15, fontWeight: 'bold', color: '#475569' }}>✕</Text>
                          </TouchableOpacity>
                        </View>

                        {altModalSearchOpen ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 6 }}>
                            <TextInput
                              autoFocus
                              value={altModalQuery}
                              onChangeText={setAltModalQuery}
                              placeholder={activeModalSec.placeholder}
                              placeholderTextColor="#94A3B8"
                              style={{
                                flex: 1,
                                backgroundColor: '#F8FAFC',
                                borderWidth: 1,
                                borderColor: '#CBD5E1',
                                borderRadius: 9,
                                paddingVertical: 8,
                                paddingHorizontal: 12,
                                fontSize: 13,
                                color: '#0F172A',
                                outlineStyle: 'none',
                              }}
                            />
                            {altModalQuery ? (
                              <TouchableOpacity
                                onPress={() => setAltModalQuery('')}
                                style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 9, backgroundColor: '#E2E8F0' }}
                              >
                                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#475569' }}>✕</Text>
                              </TouchableOpacity>
                            ) : null}
                          </View>
                        ) : null}

                        {!isFixedMode && ((activeModalSec.catKey === 'C' && needsSecondCarbo) || (activeModalSec.catKey === 'P' && needsSecondProt)) ? (
                          <View style={{ backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#F59E0B', borderRadius: 8, padding: 8, marginBottom: 8 }}>
                            <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#B45309' }}>
                              {activeModalSec.catKey === 'C'
                                ? (lang === 'de' ? '⚠️ Wähle eine 2. Kohlenhydratquelle.' : lang === 'fr' ? '⚠️ Ajoutez une 2ᵉ source de glucides.' : lang === 'en' ? '⚠️ Select a 2nd carb source.' : '⚠️ Seleziona anche una 2ª fonte di carboidrati.')
                                : (lang === 'de' ? '⚠️ Wähle eine 2. Eiweißquelle.' : lang === 'fr' ? '⚠️ Ajoutez une 2ᵉ source de protéines.' : lang === 'en' ? '⚠️ Select a 2nd protein source.' : '⚠️ Seleziona anche una 2ª fonte proteica.')}
                            </Text>
                          </View>
                        ) : null}

                        <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator>
                          {modalFilteredItems.length > 0 ? (
                            modalFilteredItems.map((item) =>
                              renderPlateItem(m, item, (activeModalSec.catData?.primary || []).some((p) => p.id === item.id), solved)
                            )
                          ) : (
                            <Text style={{ fontSize: 12, color: '#64748B', fontStyle: 'italic', textAlign: 'center', paddingVertical: 16 }}>
                              {lang === 'de' ? 'Kein Lebensmittel gefunden.' : lang === 'fr' ? 'Aucun aliment trouvé.' : lang === 'en' ? 'No food found.' : 'Nessun alimento trovato.'}
                            </Text>
                          )}
                        </ScrollView>

                        <TouchableOpacity
                          onPress={closeAltModal}
                          style={{
                            marginTop: 10,
                            backgroundColor: '#0F172A',
                            paddingVertical: 11,
                            borderRadius: 10,
                            alignItems: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#A3E635' }}>
                            ✓ {lang === 'de' ? 'Bestätigen' : lang === 'fr' ? 'Valider' : lang === 'en' ? 'Done' : 'Conferma'}
                            {modalCheckedCount > 0 ? ` (${modalCheckedCount})` : ''}
                          </Text>
                        </TouchableOpacity>
                      </>
                    ) : null}
                  </View>
                </View>
              </Modal>

              {/* Modale Modifica Rapida Grammi + Ribilanciamento Automatico */}
              <Modal visible={Boolean(gramEditor)} transparent animationType="fade" onRequestClose={closeGramEditor}>
                <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.55)', justifyContent: 'center', alignItems: 'center', padding: 16 }}>
                  <View style={{ width: '100%', maxWidth: 380, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' }}>
                    {gramEditor ? (() => {
                      const parsedG = Number(String(gramEditor.inputVal || '').replace(',', '.'));
                      const previewG = Number.isFinite(parsedG) && parsedG > 0 ? Math.round(parsedG) : 0;
                      const previewCooked = previewCookedGrams(previewG, gramEditor.item);
                      const shortCookedLabel = trCookedShort(gramEditor.item.cookedLabel, lang);
                      return (
                        <>
                          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                            <Text style={{ flex: 1, fontSize: 15, fontWeight: '800', color: '#0F172A' }}>
                              ⚖️ {trFood(gramEditor.item.nome, lang)}
                            </Text>
                            <TouchableOpacity
                              onPress={closeGramEditor}
                              style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }}
                            >
                              <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#475569' }}>✕</Text>
                            </TouchableOpacity>
                          </View>

                          <Text style={{ fontSize: 11.5, color: '#64748B', marginBottom: 12 }}>
                            {lang === 'de'
                              ? `Bereich ${gramEditor.minG}–${gramEditor.maxG}g • Andere Lebensmittel im Gericht passen sich automatisch an.`
                              : lang === 'fr'
                              ? `Plage ${gramEditor.minG}–${gramEditor.maxG}g • Les autres aliments du repas se rééquilibrent automatiquement.`
                              : lang === 'en'
                              ? `Range ${gramEditor.minG}–${gramEditor.maxG}g • Other foods in the meal rebalance automatically.`
                              : `Intervallo ${gramEditor.minG}–${gramEditor.maxG}g • Gli altri alimenti del pasto si ribilanciano in automatico.`}
                          </Text>

                          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 8 }}>
                            <TouchableOpacity
                              onPress={() => stepGramEditor(-gramEditor.step)}
                              style={{
                                width: 46,
                                height: 46,
                                borderRadius: 10,
                                backgroundColor: '#F1F5F9',
                                borderWidth: 1,
                                borderColor: '#CBD5E1',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Text style={{ fontSize: 18, fontWeight: '800', color: '#0F172A' }}>-{gramEditor.step}</Text>
                            </TouchableOpacity>

                            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#0F172A', borderRadius: 10, paddingHorizontal: 10, height: 46, minWidth: 108, justifyContent: 'center' }}>
                              <TextInput
                                value={gramEditor.inputVal}
                                onChangeText={(txt) => setGramEditor((prev) => (prev ? { ...prev, inputVal: txt.replace(/[^0-9.,]/g, '') } : null))}
                                keyboardType="numeric"
                                selectTextOnFocus
                                style={{ fontSize: 20, fontWeight: '800', color: '#0F172A', textAlign: 'center', minWidth: 58, outlineStyle: 'none' }}
                              />
                              <Text style={{ fontSize: 14, fontWeight: '700', color: '#64748B', marginLeft: 2 }}>g</Text>
                            </View>

                            <TouchableOpacity
                              disabled={previewG >= gramEditor.maxG}
                              onPress={() => stepGramEditor(gramEditor.step)}
                              style={{
                                width: 46,
                                height: 46,
                                borderRadius: 10,
                                backgroundColor: previewG >= gramEditor.maxG ? '#F8FAFC' : '#F1F5F9',
                                borderWidth: 1,
                                borderColor: previewG >= gramEditor.maxG ? '#E2E8F0' : '#CBD5E1',
                                opacity: previewG >= gramEditor.maxG ? 0.45 : 1,
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Text style={{ fontSize: 18, fontWeight: '800', color: '#0F172A' }}>+{gramEditor.step}</Text>
                            </TouchableOpacity>
                          </View>

                          {gramEditor.item.id === 'uova_intere' && previewG > 0 ? (
                            <Text style={{ fontSize: 12, color: '#0284C7', fontWeight: '700', textAlign: 'center', marginBottom: 6 }}>
                              🥚 {formatEggCountLabel(previewG)}
                            </Text>
                          ) : gramEditor.item.isCookable && previewG > 0 && previewCooked !== previewG ? (
                            <Text style={{ fontSize: 12, color: '#0284C7', fontWeight: '700', textAlign: 'center', marginBottom: 6 }}>
                              ≈ {previewCooked}g {shortCookedLabel}
                            </Text>
                          ) : null}

                          {gramEditor.isMealCapped && previewG >= gramEditor.maxG ? (
                            <View style={{ backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FDE68A', borderRadius: 8, paddingVertical: 6, paddingHorizontal: 9, marginBottom: 10 }}>
                              <Text style={{ fontSize: 11, fontWeight: '700', color: '#92400E', textAlign: 'center' }}>
                                {gramEditor.hasOtherLockedSameCat
                                  ? (lang === 'de'
                                      ? `🔒 Mahlzeitlimit (${gramEditor.maxG}g): Entsperre das andere Lebensmittel (↺ Auto), um weiter zu erhöhen.`
                                      : lang === 'fr'
                                      ? `🔒 Limite du repas (${gramEditor.maxG}g) : débloquez l'autre aliment (↺ Auto) pour augmenter davantage.`
                                      : lang === 'en'
                                      ? `🔒 Meal cap (${gramEditor.maxG}g): unlock the other food (↺ Auto) to increase further.`
                                      : `🔒 Limite quota pasto (${gramEditor.maxG}g): sblocca l'altro alimento (↺ Auto) se vuoi aumentare ancora.`)
                                  : (lang === 'de'
                                      ? `🔒 Maximum für diese Mahlzeit (${gramEditor.maxG}g), um das Ziel nicht zu überschreiten.`
                                      : lang === 'fr'
                                      ? `🔒 Maximum pour ce repas (${gramEditor.maxG}g) afin de ne pas dépasser la part.`
                                      : lang === 'en'
                                      ? `🔒 Max for this meal (${gramEditor.maxG}g) so you stay within your meal target.`
                                      : `🔒 Massimo consentito per questo pasto (${gramEditor.maxG}g) per non superare la quota.`)}
                              </Text>
                            </View>
                          ) : (
                            <View style={{ height: 8 }} />
                          )}

                          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                            {gramEditor.isLocked ? (
                              <TouchableOpacity
                                onPress={resetGramEditorItem}
                                style={{
                                  paddingVertical: 10,
                                  paddingHorizontal: 12,
                                  borderRadius: 10,
                                  backgroundColor: '#FEF3C7',
                                  borderWidth: 1,
                                  borderColor: '#F59E0B',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#92400E' }}>
                                  ↺ Auto
                                </Text>
                              </TouchableOpacity>
                            ) : null}

                            <TouchableOpacity
                              onPress={closeGramEditor}
                              style={{
                                flex: 1,
                                paddingVertical: 10,
                                borderRadius: 10,
                                backgroundColor: '#F1F5F9',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Text style={{ fontSize: 13, fontWeight: '700', color: '#475569' }}>
                                {lang === 'de' ? 'Abbrechen' : lang === 'fr' ? 'Annuler' : lang === 'en' ? 'Cancel' : 'Annulla'}
                              </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                              onPress={applyGramEditor}
                              style={{
                                flex: 1.3,
                                paddingVertical: 10,
                                borderRadius: 10,
                                backgroundColor: '#0F172A',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Text style={{ fontSize: 13, fontWeight: '800', color: '#A3E635' }}>
                                ✓ {lang === 'de' ? 'Anwenden' : lang === 'fr' ? 'Appliquer' : lang === 'en' ? 'Apply' : 'Applica'}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </>
                      );
                    })() : null}
                  </View>
                </View>
              </Modal>
            </>
          );
        })()}

        {/* 4. VERDURE (Pranzo e Cena) */}
        {mealData.veggies?.primary?.length > 0 ? (
          <View style={{ marginTop: 12, backgroundColor: '#F8FAFC', padding: 8, borderRadius: 8, borderWidth: 1, borderColor: '#E2E8F0' }}>
            <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A', marginBottom: 2 }}>
              {lang === 'de' ? '🥗 GEMÜSE NACH BELIEBEN:' : lang === 'fr' ? '🥗 LÉGUMES À VOLONTÉ :' : lang === 'en' ? '🥗 VEGETABLES AS DESIRED:' : '🥗 VERDURE A PIACERE:'}
            </Text>
            <Text style={{ fontSize: 11.5, color: '#334155' }}>
              {lang === 'de' ? '~200g oder freie Menge roh bzw. gedämpft (Zucchini, gemischter Salat, Fenchel, Tomaten, Spinat).' : lang === 'fr' ? '~200g ou consommation libre crus ou à la vapeur (courgettes, salade mixte, fenouil, tomates, épinards).' : lang === 'en' ? '~200g or free intake raw or steamed (zucchini, mixed salad, fennel, tomatoes, spinach).' : '~200g o libera assunzione a crudo o al vapore (zucchine, insalata mista, finocchi, pomodori, spinaci).'}
            </Text>
          </View>
        ) : null}

        {/* 5. FRUTTA PRE-NANNA / FRUTTA FRESCA */}
        {mealData.fruits?.primary?.length > 0 ? (
          m === 'Pre-nanna' && mealData.fruits.primary[0].id ? (
            <View style={{ marginTop: 12 }}>
              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#9333EA', marginBottom: 5 }}>
                {lang === 'de' ? '🫐 ABENDOBST (60g)' : lang === 'fr' ? '🫐 FRUITS DU SOIR (60g)' : lang === 'en' ? '🫐 EVENING FRUIT (60g)' : '🫐 FRUTTA SERALE (60g)'}
              </Text>
              {(() => {
                const allFr = [...(mealData.fruits.primary || []), ...(mealData.fruits.alternatives || [])];
                const checkedFr = allFr.filter((it) => checkedSet.has(it.id));
                const visFr = checkedFr.length > 0 ? checkedFr : mealData.fruits.primary;
                return visFr.map((item) => renderPlateItem(m, item, mealData.fruits.primary.some((p) => p.id === item.id)));
              })()}
              {mealData.fruits.alternatives?.length > 0 ? (
                <TouchableOpacity
                  onPress={() => openAltModal('FR')}
                  style={{
                    alignSelf: 'flex-start',
                    marginTop: 2,
                    backgroundColor: '#FAF5FF',
                    borderWidth: 1,
                    borderColor: '#E9D5FF',
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 7,
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#7E22CE' }}>
                    🔄 {lang === 'de' ? 'Ändern / Mehr' : lang === 'fr' ? 'Changer / Plus' : lang === 'en' ? 'Change / Alternatives' : 'Cambia / Alternative'} ({mealData.fruits.alternatives.length})
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : (
            <View style={{ marginTop: 12, backgroundColor: '#FFFDF5', padding: 8, borderRadius: 8, borderWidth: 1, borderColor: '#FDE68A' }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#B45309', marginBottom: 2 }}>
                {lang === 'de' ? '🍎 FRISCHES SAISONOBST:' : lang === 'fr' ? '🍎 FRUITS FRAIS DE SAISON :' : lang === 'en' ? '🍎 FRESH SEASONAL FRUIT:' : '🍎 FRUTTA FRESCA DI STAGIONE:'}
              </Text>
              <Text style={{ fontSize: 11.5, color: '#78350F' }}>
                {lang === 'de' ? '~150g (1 mittelgroßer Apfel, Banane oder Orange bzw. Beeren).' : lang === 'fr' ? '~150g (1 pomme, banane ou orange moyenne, ou baies/fruits rouges).' : lang === 'en' ? '~150g (1 medium apple, banana or orange, or berries).' : '~150g (1 mela, banana o arancia media, oppure frutti di bosco).'}
              </Text>
            </View>
          )
        ) : null}

        {/* Box finale "Il tuo piatto pronto" */}
        {!isFixedMode && selectedReadyItems.length > 0 ? (
          <View
            style={{
              marginTop: 14,
              backgroundColor: '#F0FDF4',
              borderWidth: 1.5,
              borderColor: '#16A34A',
              borderRadius: 10,
              padding: 12,
            }}
          >
            <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#166534', marginBottom: 6 }}>
              🍽️ {lang === 'de' ? 'Dein fertiger Teller:' : lang === 'fr' ? 'Votre assiette prête :' : lang === 'en' ? 'Your ready plate:' : 'Il tuo piatto pronto:'}
            </Text>
            {selectedReadyItems.map((it) => (
              <View
                key={`ready_${it.id}`}
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingVertical: 3,
                }}
              >
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#14532D', flex: 1, marginRight: 8 }}>
                  • {trFood(it.nome, lang)}
                </Text>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#166534' }}>
                  {it.displayG}g{it.isCookable ? (lang === 'de' ? ' roh' : lang === 'fr' ? ' cru' : lang === 'en' ? ' raw' : ' crudo') : ''}
                  {it.isCookable && it.effCotto !== it.displayG ? ` (~${it.effCotto}g ${it.shortCooked})` : ''}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
          </>
        )}
      </View>

      {onSaveDayToMenu ? (
        <View style={{ marginBottom: 8 }}>
          <TouchableOpacity
            onPress={() => {
              const payload = {};
              const hasAnyChecked = Object.values(consumedItems || {}).some(Boolean) ||
                M.MEALS.some((mk) => (diaryEntries[mk] || []).length > 0 || Boolean(consumedRecipes?.[mk]));
              M.MEALS.forEach((mk) => {
                const mPlate = Object.values(consumedItems || {}).filter((x) => x && x.meal === mk);
                const mEntries = diaryEntries[mk] || [];
                const mRec = consumedRecipes?.[mk];
                if (mRec && mPlate.length === 0 && mEntries.length === 0) {
                  payload[mk] = mRec;
                  return;
                }
                const items = [];
                if (mRec) {
                  items.push({
                    id: `rec_${Date.now()}_${mk}`,
                    foodId: mRec.id,
                    nome: mRec.title || trRecipeText(mRec, lang).title || 'Ricetta',
                    isCustom: true,
                    grams: 1,
                    gramsRaw: 1,
                    isCooked: false,
                    cookedRatio: 1.0,
                    kcal: Math.round(mRec.kcal || 0),
                    p: Math.round(mRec.totP ?? mRec.p ?? mRec.gP ?? 0),
                    c: Math.round(mRec.totC ?? mRec.c ?? mRec.gC ?? 0),
                    f: Math.round(mRec.totF ?? mRec.f ?? mRec.gF ?? 0),
                  });
                }
                mPlate.forEach((pl, i) => {
                  items.push({
                    id: `pl_${Date.now()}_${i}`,
                    foodId: pl.id,
                    nome: pl.nome,
                    isCustom: false,
                    grams: Math.round(pl.gCrudo || 0),
                    gramsRaw: Math.round(pl.gCrudo || 0),
                    isCooked: false,
                    cookedRatio: 1.0,
                    kcal: Math.round(pl.kcal || 0),
                    p: Math.round(pl.p || 0),
                    c: Math.round(pl.c || 0),
                    f: Math.round(pl.f || 0),
                  });
                });
                mEntries.forEach((en, i) => {
                  items.push({
                    id: `en_${Date.now()}_${i}`,
                    foodId: en.foodId,
                    nome: en.nome,
                    isCustom: Boolean(String(en.foodId || '').startsWith('custom') || String(en.foodId || '').startsWith('ai_')),
                    grams: Math.round(en.grams || 0),
                    gramsRaw: Math.round(en.grams || 0),
                    isCooked: Boolean(en.isCooked),
                    cookedRatio: 1.0,
                    kcal: Math.round(en.kcal || 0),
                    p: Math.round(en.p || 0),
                    c: Math.round(en.c || 0),
                    f: Math.round(en.f || 0),
                  });
                });
                if (!hasAnyChecked && plateMeals?.[mk] && !plateMeals[mk].isSkipped) {
                  const md = plateMeals[mk];
                  const previewSolved = M.solveComponiPiattoMeal ? M.solveComponiPiattoMeal(md, []) : null;
                  const primsRaw = [
                    md.carbo?.primary?.[0],
                    previewSolved?.suggestedSecondByCat?.C,
                    md.protein?.primary?.[0],
                    previewSolved?.suggestedSecondByCat?.P,
                    md.fat?.primary?.[0],
                    previewSolved?.suggestedSecondByCat?.F,
                  ].filter(Boolean);
                  const seenPrimIds = new Set();
                  const prims = primsRaw.filter((x) => {
                    if (seenPrimIds.has(x.id)) return false;
                    seenPrimIds.add(x.id);
                    return true;
                  });
                  const solvedP = M.solveComponiPiattoMeal ? M.solveComponiPiattoMeal(md, prims.map((x) => x.id)) : null;
                  prims.forEach((it, idx) => {
                    const g = solvedP?.gramsById?.[it.id] !== undefined ? solvedP.gramsById[it.id] : (it.gCrudo || 0);
                    const mac = solvedP?.macrosById?.[it.id] || it;
                    if (g > 0) {
                      items.push({
                        id: `fp_${Date.now()}_${idx}`,
                        foodId: it.id,
                        nome: it.nome,
                        isCustom: false,
                        grams: Math.round(g),
                        gramsRaw: Math.round(g),
                        isCooked: false,
                        cookedRatio: 1.0,
                        kcal: Math.round(mac.kcal || 0),
                        p: Math.round(mac.p || 0),
                        c: Math.round(mac.c || 0),
                        f: Math.round(mac.f || 0),
                      });
                    }
                  });
                }
                payload[mk] = items.length > 0 ? {
                  id: `custom_${todayDayKey}_${mk}`,
                  m: mk,
                  isCustomFree: true,
                  n: items.map((x) => `${x.nome} ${x.grams}g`).join(' + '),
                  items,
                  kcal: items.reduce((a, b) => a + (b.kcal || 0), 0),
                  totC: items.reduce((a, b) => a + (b.c || 0), 0),
                  totP: items.reduce((a, b) => a + (b.p || 0), 0),
                  totF: items.reduce((a, b) => a + (b.f || 0), 0),
                } : null;
              });
              onSaveDayToMenu(payload);
              const dayLbl = trDayLabel(t.days?.[todayDayKey] || todayDayKey, lang);
              setSavedPlateMenuMsg(
                lang === 'de'
                  ? `✅ Tag im heutigen Wochenplan (${dayLbl}) gespeichert!`
                  : lang === 'fr'
                  ? `✅ Journée enregistrée dans le menu d'aujourd'hui (${dayLbl}) !`
                  : lang === 'en'
                  ? `✅ Day saved to today's Weekly Menu (${dayLbl})!`
                  : `✅ Giornata salvata nel Menù di oggi (${dayLbl})!`
              );
              setTimeout(() => setSavedPlateMenuMsg(''), 3500);
            }}
            style={[s.btn, { backgroundColor: '#0F172A', marginTop: 0 }]}
          >
            <Text style={[s.btnTxt, { color: '#A3E635', fontSize: 13 }]}>
              💾 {lang === 'de' ? 'Heutigen Tag im Wochenplan speichern' : lang === 'fr' ? 'Enregistrer la journée dans le menu du jour' : lang === 'en' ? 'Save full day to today’s Weekly Menu' : 'Salva la giornata nel Menù di oggi'}
            </Text>
          </TouchableOpacity>
          {savedPlateMenuMsg ? (
            <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534', textAlign: 'center', marginTop: 6 }}>
              {savedPlateMenuMsg}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
