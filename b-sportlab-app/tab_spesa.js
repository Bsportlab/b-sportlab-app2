import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Text, View, TextInput, TouchableOpacity, ScrollView, Modal, Image, Linking, Share, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { s } from './stile';
import * as M from './motore';
import { UI, trFood, trRecipeText, trDayLabel, macroLetters } from './lingue';
import { confirmAction } from './confirm';
import { copyToClipboard } from './clipboard';
import { analizzaPastoAI, generaSpesaSettimanaAI } from './supabase';
import {
  LIME_DARK,
  LIME_TEXT,
  pickAndCompressPhotoWeb,
  startWebVoiceRecording,
  filterPatientFoods,
  suggestFoodGramsForTarget,
} from './paziente_helpers';

export function ShopTab({
  shopDay,
  setShopDay,
  weekPlan,
  setWeekPlan,
  flt,
  lang = 'it',
  onSelectMealToPick,
  onFillDay,
  targetDays = [],
  allowAiDiario = false,
  patientCode = '',
  bad = [],
  daily = null,
  customFoods = [],
  hideMacros = false,
  paziente = null,
  athleteDays = [],
}) {
  const activeDaysList = targetDays.length > 0
    ? targetDays
    : M.DAYS.map((d) => ({ id: d, dayKey: d, shortLabel: UI[lang]?.days?.[d] || d, label: UI[lang]?.days?.[d] || d }));
  const t = UI[lang] || UI.it;
  const [selectedCopyDays, setSelectedCopyDays] = useState([]);
  const [copiedMsg, setCopiedMsg] = useState('');
  const [copyFeedback, setCopyFeedback] = useState('');
  const [freeMealKey, setFreeMealKey] = useState(null);
  const [freeQuery, setFreeQuery] = useState('');
  const [freeSelectedFood, setFreeSelectedFood] = useState(null);
  const [freeGrams, setFreeGrams] = useState('100');
  const [freeIsCooked, setFreeIsCooked] = useState(false);
  const [freeVoiceRec, setFreeVoiceRec] = useState(false);
  const [freeVoiceLoading, setFreeVoiceLoading] = useState(false);
  const [freeVoiceErr, setFreeVoiceErr] = useState('');
  const freeMediaStreamRef = useRef(null);
  const freeMediaRecorderRef = useRef(null);
  const freeAudioChunksRef = useRef([]);

  const handleToggleFreeVoice = async () => {
    if (freeVoiceRec) {
      try {
        if (freeMediaRecorderRef.current && freeMediaRecorderRef.current.state !== 'inactive') {
          freeMediaRecorderRef.current.stop();
        }
      } catch (_) {}
      setFreeVoiceRec(false);
      return;
    }
    if (!allowAiDiario || !patientCode) return;
    setFreeVoiceErr('');
    const targetMealOnStart = freeMealKey;
    const started = await startWebVoiceRecording({
      mediaRecorderRef: freeMediaRecorderRef,
      mediaStreamRef: freeMediaStreamRef,
      chunksRef: freeAudioChunksRef,
      lang,
      onError: (msg) => {
        setFreeVoiceRec(false);
        setFreeVoiceLoading(false);
        setFreeVoiceErr(msg);
      },
      onAudioReady: async ({ base64, mimeType }) => {
        setFreeVoiceRec(false);
        setFreeVoiceLoading(true);
        try {
          const res = await analizzaPastoAI({
            codice: patientCode,
            mode: 'audio',
            audioBase64: base64,
            mimeType,
            meal: targetMealOnStart,
            lang,
          });
          const rawItems = Array.isArray(res?.items) ? res.items : [];
          if (rawItems.length === 0) {
            throw new Error(lang === 'de' ? 'Keine Lebensmittel erkannt.' : lang === 'fr' ? 'Aucun aliment détecté.' : lang === 'en' ? 'No foods recognized.' : 'Nessun alimento riconosciuto, riprova.');
          }
          const mapped = rawItems.map((it, idx) => ({
            id: `wf_ai_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
            foodId: `ai_${idx}`,
            nome: String(it.nome || '').trim(),
            isCustom: true,
            grams: Math.max(1, Math.round(Number(it.grams) || 100)),
            gramsRaw: Math.max(1, Math.round(Number(it.grams) || 100)),
            isCooked: Boolean(it.isCooked),
            cookedRatio: 1.0,
            kcal: Math.max(0, Math.round(Number(it.kcal) || 0)),
            p: Math.max(0, Math.round(Number(it.p) || 0)),
            c: Math.max(0, Math.round(Number(it.c) || 0)),
            f: Math.max(0, Math.round(Number(it.f) || 0)),
          })).filter((x) => x.nome);
          const curExisting = weekPlan?.[shopDay]?.[targetMealOnStart];
          const prevItems = curExisting?.isCustomFree && Array.isArray(curExisting.items) ? curExisting.items : [];
          saveFreeMealItems(targetMealOnStart, [...prevItems, ...mapped]);
        } catch (err) {
          setFreeVoiceErr(err?.message || 'Errore AI');
        } finally {
          setFreeVoiceLoading(false);
        }
      },
    });
    if (started) setFreeVoiceRec(true);
  };

  const freeSearchResults = useMemo(() => {
    return filterPatientFoods(freeQuery, flt, customFoods);
  }, [freeQuery, flt, customFoods]);

  const currentFreeMealItems = useMemo(() => {
    if (!freeMealKey) return [];
    const existing = weekPlan?.[shopDay]?.[freeMealKey];
    return existing?.isCustomFree && Array.isArray(existing.items) ? existing.items : [];
  }, [freeMealKey, weekPlan, shopDay]);

  const openFreeFoodPlanner = (m) => {
    setFreeMealKey(m);
    setFreeQuery('');
    setFreeSelectedFood(null);
    setFreeGrams('100');
    setFreeIsCooked(false);
  };

  const selectFreeFoodForPlan = (item) => {
    setFreeSelectedFood(item);
    setFreeIsCooked(false);
    const mTarget = daily?.mealTargets?.[freeMealKey] || { c: 50, p: 30, f: 15 };
    const curTotals = currentFreeMealItems.reduce(
      (acc, it) => ({ c: acc.c + (it.c || 0), p: acc.p + (it.p || 0), f: acc.f + (it.f || 0) }),
      { c: 0, p: 0, f: 0 }
    );
    setFreeGrams(String(suggestFoodGramsForTarget(item, mTarget, curTotals)));
  };

  const saveFreeMealItems = (mealK, nextItems) => {
    setWeekPlan((prev) => {
      const nextDay = { ...(prev[shopDay] || {}) };
      if (!nextItems || nextItems.length === 0) {
        nextDay[mealK] = null;
      } else {
        const totKcal = nextItems.reduce((s0, x) => s0 + (x.kcal || 0), 0);
        const totC = nextItems.reduce((s0, x) => s0 + (x.c || 0), 0);
        const totP = nextItems.reduce((s0, x) => s0 + (x.p || 0), 0);
        const totF = nextItems.reduce((s0, x) => s0 + (x.f || 0), 0);
        nextDay[mealK] = {
          id: `custom_${shopDay}_${mealK}`,
          m: mealK,
          isCustomFree: true,
          n: nextItems.map((it) => `${it.nome} ${it.grams}g`).join(' + '),
          items: nextItems,
          kcal: Math.round(totKcal),
          totC: Math.round(totC * 10) / 10,
          totP: Math.round(totP * 10) / 10,
          totF: Math.round(totF * 10) / 10,
        };
      }
      return { ...prev, [shopDay]: nextDay };
    });
  };

  const handleConfirmAddFreeFood = () => {
    if (!freeSelectedFood || !freeMealKey) return;
    const gNum = parseFloat(String(freeGrams).replace(',', '.')) || 100;
    const effRaw = freeIsCooked && freeSelectedFood.cookedRatio > 0
      ? Math.round(gNum / freeSelectedFood.cookedRatio)
      : Math.round(gNum);
    const newItem = {
      id: `wf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      foodId: freeSelectedFood.id,
      nome: freeSelectedFood.nome,
      isCustom: Boolean(freeSelectedFood.isCustom),
      grams: Math.round(gNum),
      gramsRaw: effRaw,
      isCooked: freeIsCooked,
      cookedRatio: freeSelectedFood.cookedRatio || 1.0,
      kcal: Math.round(((freeSelectedFood.kcal || 0) * effRaw) / 100),
      p: Math.round(((freeSelectedFood.p || 0) * effRaw) / 100),
      c: Math.round(((freeSelectedFood.c || 0) * effRaw) / 100),
      f: Math.round(((freeSelectedFood.f || 0) * effRaw) / 100),
    };
    saveFreeMealItems(freeMealKey, [...currentFreeMealItems, newItem]);
    setFreeSelectedFood(null);
    setFreeQuery('');
    setFreeGrams('100');
    setFreeIsCooked(false);
  };

  const groupedAisles = useMemo(() => {
    return M.getWeekShopByAisle(weekPlan, flt);
  }, [weekPlan, flt]);

  const triggerCopyFeedback = (text) => {
    setCopyFeedback(text);
    setTimeout(() => setCopyFeedback(''), 2500);
  };

  const buildShoppingText = () => {
    const lines = [t.shopShareHeader, ''];
    groupedAisles.forEach((group) => {
      lines.push(t.aisles[group.aisle] || group.aisle);
      group.items.forEach(([k, g]) => {
        lines.push(`• ${trFood(k, lang)}: ${g}g`);
      });
      lines.push('');
    });
    return lines.join('\n').trim();
  };

  const handleShareWhatsApp = () => {
    if (groupedAisles.length === 0) return;
    const text = buildShoppingText();
    Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`);
  };

  const handleCopyClipboard = async () => {
    if (groupedAisles.length === 0) return;
    const text = buildShoppingText();
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedMsg(t.copiedClipboardMsg);
      setTimeout(() => setCopiedMsg(''), 2500);
    }
  };

  const activeDayObj = activeDaysList.find((x) => x.dayKey === shopDay || x.id === shopDay);
  const currentDayDisplay = activeDayObj ? (activeDayObj.shortLabel || activeDayObj.label) : (t.days[shopDay] || shopDay);

  const toggleCopyTarget = (d) => {
    if (d === shopDay) return;
    setSelectedCopyDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  };

  const applyCopyToSelected = () => {
    if (selectedCopyDays.length === 0) return;
    const targetsLabel = selectedCopyDays.map((dKey) => {
      const match = activeDaysList.find((x) => x.dayKey === dKey || x.id === dKey);
      return match ? (match.shortLabel || match.label) : (t.days[dKey] || dKey);
    }).join(', ');
    setWeekPlan((prev) => M.copyDayPlan(prev, shopDay, selectedCopyDays));
    setSelectedCopyDays([]);
    triggerCopyFeedback(`✅ ${currentDayDisplay} → ${targetsLabel}`);
  };

  const applyCopyToAll = () => {
    const cpTitle = t?.confirmCopyAllTitle || 'Copia su tutta la settimana';
    const cpMsg = t?.confirmCopyAllMsg || 'Vuoi copiare questo menù su tutti gli altri giorni? I pasti già scelti negli altri giorni verranno sostituiti.';
    confirmAction({
      title: cpTitle,
      message: `${cpMsg}\n(${currentDayDisplay})`,
      confirmText: t?.copyBtn || 'Copia',
      cancelText: t?.confirmCancelBtn || 'Annulla',
      isDestructive: false,
      onConfirm: () => {
        setWeekPlan((prev) => M.copyDayPlan(prev, shopDay, activeDaysList.map((x) => x.dayKey || x.id)));
        triggerCopyFeedback(`✅ ${t.copyAllDaysBtn || 'Copia'} (${currentDayDisplay})`);
      },
    });
  };

  // ─── LISTA SPESA SETTIMANALE PRATICA AI (POPUP MODAL) ──────────────────────
  const normPazShop = useMemo(() => (paziente ? M.normalizePaziente(paziente) : null), [paziente]);
  const fitnessWorkoutsList = useMemo(
    () => (normPazShop?.metodo === 'FITNESS' ? (normPazShop.piano_dati?.workouts_fitness || []) : []),
    [normPazShop]
  );
  const weeklyStorageKey = `@bsportlab_weekly_shop_${String(patientCode || 'guest').trim().toUpperCase()}`;

  const [showWeeklyModal, setShowWeeklyModal] = useState(false);
  const [wkWorkoutCounts, setWkWorkoutCounts] = useState({});
  const [wkSelfDays, setWkSelfDays] = useState(3);
  const [wkSelfDuration, setWkSelfDuration] = useState('60');
  const [wkSelfIntensity, setWkSelfIntensity] = useState('media');
  const [wkNotes, setWkNotes] = useState('');
  const [wkLoading, setWkLoading] = useState(false);
  const [wkError, setWkError] = useState('');
  const [wkResult, setWkResult] = useState(null);
  const [wkChecked, setWkChecked] = useState({});
  const [wkCopiedMsg, setWkCopiedMsg] = useState('');

  useEffect(() => {
    if (fitnessWorkoutsList.length > 0) {
      setWkWorkoutCounts((prev) => {
        if (Object.keys(prev).length > 0) return prev;
        const init = {};
        fitnessWorkoutsList.forEach((w, idx) => {
          init[w.id] = idx === 0 ? 2 : idx === 1 ? 1 : 0;
        });
        return init;
      });
    }
  }, [fitnessWorkoutsList]);

  useEffect(() => {
    AsyncStorage.getItem(weeklyStorageKey)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed?.result) setWkResult(parsed.result);
        if (parsed?.checked) setWkChecked(parsed.checked);
      })
      .catch(() => {});
  }, [weeklyStorageKey]);

  const persistWeeklyShop = (nextResult, nextChecked) => {
    AsyncStorage.setItem(
      weeklyStorageKey,
      JSON.stringify({ result: nextResult, checked: nextChecked, updatedAt: Date.now() })
    ).catch(() => {});
  };

  const totalSelectedWorkoutDays = useMemo(() => {
    if (normPazShop?.metodo !== 'FITNESS') return 0;
    if (normPazShop.allow_self_fitness_workout) return Math.max(0, Math.min(7, wkSelfDays));
    return Math.min(
      7,
      fitnessWorkoutsList.reduce((acc, w) => acc + (parseInt(wkWorkoutCounts[w.id], 10) || 0), 0)
    );
  }, [normPazShop, fitnessWorkoutsList, wkWorkoutCounts, wkSelfDays]);

  const adjustWorkoutCount = (wId, delta) => {
    setWkWorkoutCounts((prev) => {
      const curVal = parseInt(prev[wId], 10) || 0;
      const othersSum = fitnessWorkoutsList.reduce(
        (acc, w) => (w.id === wId ? acc : acc + (parseInt(prev[w.id], 10) || 0)),
        0
      );
      const maxForThis = Math.max(0, 7 - othersSum);
      const nextVal = Math.max(0, Math.min(maxForThis, curVal + delta));
      return { ...prev, [wId]: nextVal };
    });
  };

  const handleGenerateWeeklyShop = async () => {
    if (wkLoading) return;
    setWkLoading(true);
    setWkError('');
    try {
      const weeklyTotals = M.computeWeeklyNutritionBudget({
        paziente: normPazShop || paziente,
        workoutCounts: wkWorkoutCounts,
        selfWorkoutDays: wkSelfDays,
        selfWorkoutDurationMin: parseInt(wkSelfDuration, 10) || 60,
        selfWorkoutIntensity: wkSelfIntensity,
        athleteDays,
      });

      const sampleTitles = [];
      Object.values(weekPlan || {}).forEach((dayObj) => {
        Object.values(dayObj || {}).forEach((mealObj) => {
          if (mealObj && (mealObj.n || mealObj.title) && sampleTitles.length < 12) {
            const label = mealObj.title || mealObj.n;
            if (!sampleTitles.includes(label)) sampleTitles.push(label);
          }
        });
      });

      const res = await generaSpesaSettimanaAI({
        codice: String(patientCode || '').trim(),
        weeklyTotals,
        intolerances: { flt, bad },
        plannedMealsSample: sampleTitles,
        text: wkNotes.trim(),
        hideMacros: Boolean(hideMacros),
        lang,
      });
      if (!res?.weeklyShop || !Array.isArray(res.weeklyShop.aisles) || res.weeklyShop.aisles.length === 0) {
        throw new Error(
          lang === 'de' ? 'Keine Einkaufsliste erhalten.'
          : lang === 'fr' ? 'Aucune liste reçue.'
          : lang === 'en' ? 'No shopping list returned.'
          : 'Nessuna lista ricevuta dall’AI.'
        );
      }
      setWkResult(res.weeklyShop);
      setWkChecked({});
      persistWeeklyShop(res.weeklyShop, {});
    } catch (e) {
      setWkError(e?.message || 'Errore generazione lista');
    } finally {
      setWkLoading(false);
    }
  };

  const toggleWkItem = (itemId) => {
    setWkChecked((prev) => {
      const next = { ...prev, [itemId]: !prev[itemId] };
      persistWeeklyShop(wkResult, next);
      return next;
    });
  };

  const buildWeeklyAiShopText = () => {
    if (!wkResult) return '';
    const lines = [wkResult.title || (lang === 'en' ? '🛒 Weekly Shopping List' : '🛒 Lista della Spesa Settimanale'), ''];
    (wkResult.aisles || []).forEach((a) => {
      lines.push(a.name);
      (a.items || []).forEach((it) => {
        const mark = wkChecked[it.id] ? '✅' : '•';
        lines.push(`${mark} ${it.item}: ${it.qty}${it.note ? ` (${it.note})` : ''}`);
      });
      lines.push('');
    });
    return lines.join('\n').trim();
  };

  // ─── AI ANALISI & CONFRONTO PRODOTTI (LISTA SPESA) ─────────────────────────
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [cmpPhotoA, setCmpPhotoA] = useState(null);
  const [cmpPhotoB, setCmpPhotoB] = useState(null);
  const [cmpNote, setCmpNote] = useState('');
  const [cmpLoading, setCmpLoading] = useState(false);
  const [cmpError, setCmpError] = useState('');
  const [cmpResult, setCmpResult] = useState(null);

  const openCompareModal = () => {
    setShowCompareModal(true);
    setCmpError('');
    setCmpResult(null);
  };
  const handlePickCmpPhoto = async (slot, preferCamera = true) => {
    setCmpError('');
    try {
      const pic = await pickAndCompressPhotoWeb(lang, 1200, 0.82, preferCamera);
      if (!pic) return;
      if (slot === 'A') setCmpPhotoA(pic);
      else setCmpPhotoB(pic);
    } catch (e) {
      setCmpError(e?.message || 'Errore foto');
    }
  };
  const handleRunCompare = async () => {
    if (!cmpPhotoA?.base64 || cmpLoading) return;
    setCmpLoading(true);
    setCmpError('');
    try {
      const res = await analizzaPastoAI({
        codice: String(patientCode || '').trim() || undefined,
        mode: 'compare_products',
        imageBase64: cmpPhotoA.base64,
        mimeType: cmpPhotoA.mimeType,
        imageBase64B: cmpPhotoB?.base64 || undefined,
        mimeTypeB: cmpPhotoB?.mimeType || undefined,
        text: cmpNote.trim() || undefined,
        lang,
        intolerances: { flt, bad },
      });
      if (!res?.comparison) {
        throw new Error(
          lang === 'de' ? 'Keine Produktanalyse erhalten.'
          : lang === 'fr' ? 'Aucune analyse reçue.'
          : lang === 'en' ? 'No product analysis returned.'
          : 'Nessun risultato ricevuto dal confronto AI.'
        );
      }
      setCmpResult({ ...res.comparison, remainingToday: res.remainingToday });
    } catch (e) {
      setCmpError(e?.message || 'Errore AI');
    } finally {
      setCmpLoading(false);
    }
  };

  return (
    <View>
      <Text style={s.sec}>{t.shopTitle}</Text>
      {allowAiDiario ? (
        <View style={[s.card, { backgroundColor: '#EEF2FF', borderColor: '#818CF8', marginBottom: 12, paddingVertical: 10 }]}>
          <View style={s.rowBet}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#1E1B4B' }}>
                🔍 {lang === 'de' ? 'Supermarkt-Check & Produktvergleich (KI)' : lang === 'fr' ? 'Scanner & Comparer des Produits (IA)' : lang === 'en' ? 'Scan & Compare Products (AI)' : 'Analizza o Confronta Prodotti al Supermercato (AI)'}
              </Text>
              <Text style={{ fontSize: 11, color: '#3730A3', marginTop: 2 }}>
                {lang === 'de'
                  ? 'Prüft Zutatenliste, Zusatzstoffe/E-Nummern, Verarbeitungsgrad & Unverträglichkeiten.'
                  : lang === 'fr'
                  ? 'Analyse ingrédients, additifs/chimie, niveau de transformation et tolérances.'
                  : lang === 'en'
                  ? 'Checks ingredients, additives/chemicals, processing level & your intolerances.'
                  : 'Controlla lista ingredienti, additivi/chimica, raffinazione, valori e tue intolleranze (1 o 2 foto).'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={openCompareModal}
              style={{ backgroundColor: '#4338CA', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: 'bold' }}>
                {lang === 'de' ? 'Öffnen' : lang === 'fr' ? 'Comparer' : lang === 'en' ? 'Compare' : 'Confronta'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginBottom: 10 }}>
        {activeDaysList.map((d) => {
          const dKey = d.dayKey || d.id;
          const isActive = shopDay === dKey || shopDay === d.id;
          return (
            <TouchableOpacity
              key={d.id || dKey}
              style={[s.chip, isActive && s.chipAct, { paddingVertical: 6, paddingHorizontal: 12 }]}
              onPress={() => {
                setShopDay(dKey);
                setSelectedCopyDays((prev) => prev.filter((x) => x !== dKey));
              }}
            >
              <Text style={[s.cTxt, isActive && s.cTxtAct, { fontWeight: 'bold' }]}>
                {d.shortLabel || d.label || dKey}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={s.card}>
        <Text style={s.bold}>{t.menuLbl} {currentDayDisplay}:</Text>
        {M.MEALS.map((m) => (
          <View key={m} style={[s.sRow, { flexWrap: 'wrap', gap: 6, paddingVertical: 8 }]}>
            <View style={{ flex: 1, minWidth: 160 }}>
              <Text style={s.bTxt}>{t.meals[m] || m}:</Text>
              <Text style={{ fontSize: 12.5, color: weekPlan[shopDay]?.[m] ? '#0F172A' : '#64748B', marginTop: 1 }}>
                {weekPlan[shopDay]?.[m] ? trRecipeText(weekPlan[shopDay][m], lang).title : t.noneLbl}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {onSelectMealToPick ? (
                <TouchableOpacity
                  onPress={() => onSelectMealToPick(m)}
                  style={{ backgroundColor: '#F7FEE7', borderWidth: 1, borderColor: LIME_DARK, borderRadius: 6, paddingVertical: 5, paddingHorizontal: 8 }}
                >
                  <Text style={{ color: LIME_TEXT, fontWeight: 'bold', fontSize: 11.5 }}>
                    📖 {t.pickMealBtn || (lang === 'de' ? 'Rezept' : lang === 'fr' ? 'Recette' : lang === 'en' ? 'Recipe' : 'Ricettario')}
                  </Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                onPress={() => openFreeFoodPlanner(m)}
                style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#93C5FD', borderRadius: 6, paddingVertical: 5, paddingHorizontal: 8 }}
              >
                <Text style={{ color: '#1D4ED8', fontWeight: 'bold', fontSize: 11.5 }}>
                  ✏️ {lang === 'de' ? 'Freie Kost' : lang === 'fr' ? 'Aliments libres' : lang === 'en' ? 'Free foods' : 'Cibi liberi'}
                </Text>
              </TouchableOpacity>
              {weekPlan[shopDay]?.[m] ? (
                <TouchableOpacity
                  onPress={() => {
                    const mealName = t.meals[m] || m;
                    const dayName = trDayLabel(t.days[shopDay] || shopDay, lang);
                    const delTitle = t?.confirmDeleteMealTitle || 'Rimuovi pasto';
                    const delMsg = t?.confirmDeleteMealMsg || 'Vuoi rimuovere questo pasto dal menù?';
                    confirmAction({
                      title: delTitle,
                      message: `${delMsg}\n(${mealName} • ${dayName})`,
                      confirmText: t?.deleteBtn || 'Elimina',
                      cancelText: t?.confirmCancelBtn || 'Annulla',
                      isDestructive: true,
                      onConfirm: () => setWeekPlan((p) => ({ ...p, [shopDay]: { ...p[shopDay], [m]: null } })),
                    });
                  }}
                  style={{ paddingHorizontal: 4, paddingVertical: 4 }}
                >
                  <Text style={{ color: '#E53E3E', fontWeight: 'bold', fontSize: 14 }}>✕</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        ))}

        {onFillDay ? (
          <View style={[s.row, { marginTop: 10, marginBottom: 4 }]}>
            <TouchableOpacity style={[s.sBtn, { flex: 1, marginTop: 0, marginRight: 4 }]} onPress={() => onFillDay(shopDay, false)}>
              <Text style={s.sBtnTxt}>{t.fillMissingBtn}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.sBtn, { flex: 1, marginTop: 0, marginLeft: 4 }]}
              onPress={() => {
                const dayName = trDayLabel(t.days[shopDay] || shopDay, lang);
                const fillTitle = t?.confirmFillAllTitle || 'Rigenera pasti';
                const fillMsg = t?.confirmFillAllMsg || 'Vuoi rigenerare tutti i 4 pasti? I pasti già scelti per questa giornata verranno sostituiti.';
                confirmAction({
                  title: fillTitle,
                  message: `${fillMsg}\n(${dayName})`,
                  confirmText: t?.regenerateBtn || 'Rigenera',
                  cancelText: t?.confirmCancelBtn || 'Annulla',
                  isDestructive: false,
                  onConfirm: () => onFillDay(shopDay, true),
                });
              }}
            >
              <Text style={s.sBtnTxt}>{t.fillAllBtn}</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderColor: '#EDF2F7' }}>
          <TouchableOpacity style={[s.sBtn, { marginTop: 0 }]} onPress={applyCopyToAll}>
            <Text style={s.sBtnTxt}>{t.copyAllDaysBtn} ({currentDayDisplay})</Text>
          </TouchableOpacity>

          <Text style={[s.lbl, { marginTop: 8 }]}>{t.copySelectHint}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
            {activeDaysList.filter((d) => (d.dayKey || d.id) !== shopDay).map((d) => {
              const dKey = d.dayKey || d.id;
              const active = selectedCopyDays.includes(dKey);
              return (
                <TouchableOpacity
                  key={d.id || dKey}
                  style={[s.chip, active && s.chipAct, { paddingVertical: 5, paddingHorizontal: 10 }]}
                  onPress={() => toggleCopyTarget(dKey)}
                >
                  <Text style={[s.cTxt, active && s.cTxtAct]}>
                    {d.shortLabel || d.label || dKey}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {selectedCopyDays.length > 0 ? (
            <TouchableOpacity style={[s.sBtn, s.sBtnOk, { marginTop: 6 }]} onPress={applyCopyToSelected}>
              <Text style={s.sBtnTxt}>
                ✓ {currentDayDisplay} → {selectedCopyDays.map((dKey) => {
                  const match = activeDaysList.find((x) => x.dayKey === dKey || x.id === dKey);
                  return match ? (match.shortLabel || match.label) : (t.days[dKey] || dKey);
                }).join(', ')}
              </Text>
            </TouchableOpacity>
          ) : null}

          {copyFeedback ? (
            <Text style={{ color: '#15803D', fontWeight: 'bold', marginTop: 8, textAlign: 'center' }}>
              {copyFeedback}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={s.card}>
        <Text style={s.bold}>{t.shopListLbl}</Text>

        {/* Pulsante Lista della Spesa Pratica (Popup intuitivo da supermercato) */}
        <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1.5, borderColor: '#4ADE80', borderRadius: 10, padding: 10, marginTop: 8, marginBottom: 8 }}>
          <View style={[s.rowBet, { flexWrap: 'wrap', gap: 8 }]}>
            <View style={{ flex: 1, minWidth: 190 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: '#14532D' }}>
                🛒 {lang === 'de' ? 'Praktische 7-Tage-Einkaufsliste' : lang === 'fr' ? 'Liste de Courses Pratique (7 jours)' : lang === 'en' ? 'Practical 7-Day Shopping List' : 'Lista della Spesa Pratica (7 giorni)'}
              </Text>
              <Text style={{ fontSize: 11, color: '#166534', marginTop: 2, lineHeight: 15 }}>
                {normPazShop?.metodo === 'FITNESS'
                  ? (lang === 'de'
                      ? 'Wähle deine Trainingstage für diese Woche und erhalte reale Mengen für den Supermarkt.'
                      : lang === 'fr'
                      ? 'Indiquez vos jours d’entraînement et obtenez des quantités réalistes pour le supermarché.'
                      : lang === 'en'
                      ? 'Pick how many workout days you have this week and get realistic supermarket quantities.'
                      : 'Scegli quanti giorni ti alleni questa settimana e ottieni le dosi reali da supermercato, senza compilare Lun–Dom.')
                  : (lang === 'de'
                      ? 'Rechnet deinen 7-Tage-Bedarf automatisch in praktische Supermarkt-Mengen um.'
                      : lang === 'fr'
                      ? 'Convertit votre semaine en quantités pratiques adaptées aux courses.'
                      : lang === 'en'
                      ? 'Converts your 7-day plan into realistic supermarket quantities with checkboxes.'
                      : 'Trasforma il tuo programma di 7 giorni in quantità reali da supermercato con spunta al carrello.')}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                setWkError('');
                setShowWeeklyModal(true);
              }}
              style={{ backgroundColor: '#16A34A', paddingHorizontal: 12, paddingVertical: 9, borderRadius: 8 }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: 12 }}>
                {wkResult
                  ? (lang === 'de' ? '📋 Öffnen / Neu' : lang === 'fr' ? '📋 Ouvrir / Modifier' : lang === 'en' ? '📋 Open / Edit' : '📋 Apri / Crea')
                  : (lang === 'de' ? '✨ Erstellen' : lang === 'fr' ? '✨ Créer' : lang === 'en' ? '✨ Build List' : '✨ Crea Spesa')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {groupedAisles.length === 0 ? (
          <View style={{ marginTop: 8 }}>
            <Text style={[s.txt, { color: '#64748B', marginBottom: 4 }]}>
              {t.shopEmpty}
            </Text>
          </View>
        ) : (
          <View>
            {groupedAisles.map((group) => (
              <View key={group.aisle} style={{ marginTop: 8 }}>
                <Text style={[s.bold, { color: LIME_TEXT }]}>{t.aisles[group.aisle] || group.aisle}</Text>
                {group.items.map(([k, g]) => (
                  <Text key={k} style={s.sItem}>
                    ☑️ {trFood(k, lang)}: <Text style={s.bTxt}>{g}g</Text>
                  </Text>
                ))}
              </View>
            ))}

            <View style={{ marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderColor: '#EDF2F7' }}>
              <TouchableOpacity
                style={[s.sBtn, { backgroundColor: '#25D366', marginTop: 0 }]}
                onPress={handleShareWhatsApp}
              >
                <Text style={[s.sBtnTxt, { color: '#FFF' }]}>{t.shareWhatsAppBtn}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[s.sBtn, { marginTop: 8 }]}
                onPress={handleCopyClipboard}
              >
                <Text style={s.sBtnTxt}>{t.copyClipboardBtn}</Text>
              </TouchableOpacity>

              {copiedMsg ? (
                <Text style={{ color: '#15803D', fontWeight: 'bold', marginTop: 8, textAlign: 'center' }}>
                  {copiedMsg}
                </Text>
              ) : null}
            </View>
          </View>
        )}
      </View>

      {showWeeklyModal ? (
        <Modal
          visible={true}
          transparent
          animationType="slide"
          onRequestClose={() => setShowWeeklyModal(false)}
        >
          <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.75)', justifyContent: 'center', alignItems: 'center', padding: 12 }}>
            <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, width: '100%', maxWidth: 480, maxHeight: '92%', overflow: 'hidden', flex: 1 }}>
              {/* Header Modal */}
              <View style={{ backgroundColor: '#0F172A', paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={{ color: '#A3E635', fontWeight: '900', fontSize: 15 }}>
                    🛒 {lang === 'de' ? 'Praktische Einkaufsliste' : lang === 'fr' ? 'Liste de Courses Pratique' : lang === 'en' ? 'Practical Shopping List' : 'Spesa Settimanale Pratica'}
                  </Text>
                  <Text style={{ color: '#CBD5E1', fontSize: 11, marginTop: 2 }}>
                    {lang === 'de' ? 'Reale Mengen für deinen Einkaufswagen' : lang === 'fr' ? 'Quantités réelles pour le supermarché' : lang === 'en' ? 'Real grocery quantities for your cart' : 'Quantità reali da supermercato per tutta la settimana'}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setShowWeeklyModal(false)} style={{ paddingHorizontal: 9, paddingVertical: 5, backgroundColor: '#1E293B', borderRadius: 8 }}>
                  <Text style={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: 13 }}>✕ {lang === 'en' || lang === 'fr' ? 'Close' : lang === 'de' ? 'Zu' : 'Chiudi'}</Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={{ flex: 1, padding: 14 }} contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
                {/* 1. Selettore Allenamenti Settimana (solo su Fitness) */}
                {normPazShop?.metodo === 'FITNESS' ? (
                  <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, padding: 12, marginBottom: 12 }}>
                    <View style={[s.rowBet, { marginBottom: 8 }]}>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#0F172A' }}>
                        1. {lang === 'de' ? 'Trainingstage diese Woche:' : lang === 'fr' ? 'Séances cette semaine :' : lang === 'en' ? 'Workouts this week:' : 'Quanti allenamenti fai questa settimana?'}
                      </Text>
                      <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 }}>
                        <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#166534' }}>
                          🛌 {7 - totalSelectedWorkoutDays} {lang === 'de' ? 'Ruhetage' : lang === 'fr' ? 'jours repos' : lang === 'en' ? 'rest days' : 'gg Riposo'}
                        </Text>
                      </View>
                    </View>

                    {normPazShop.allow_self_fitness_workout ? (
                      <View style={{ gap: 8 }}>
                        <View style={[s.rowBet, { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }]}>
                          <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#0F172A', flex: 1 }}>
                            ⚡ {lang === 'de' ? 'Trainingstage (0–7)' : lang === 'fr' ? 'Jours d’entraînement (0–7)' : lang === 'en' ? 'Workout days (0–7)' : 'Giorni di allenamento (0–7)'}
                          </Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <TouchableOpacity
                              onPress={() => setWkSelfDays((d) => Math.max(0, d - 1))}
                              style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' }}
                            >
                              <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#0F172A' }}>-</Text>
                            </TouchableOpacity>
                            <Text style={{ fontSize: 15, fontWeight: '900', color: '#0F172A', minWidth: 20, textAlign: 'center' }}>{wkSelfDays}</Text>
                            <TouchableOpacity
                              onPress={() => setWkSelfDays((d) => Math.min(7, d + 1))}
                              style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center' }}
                            >
                              <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#A3E635' }}>+</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                          <Text style={{ fontSize: 11, color: '#475569', fontWeight: '600' }}>
                            {lang === 'de' ? 'Ø Dauer:' : lang === 'fr' ? 'Durée moy. :' : lang === 'en' ? 'Avg duration:' : 'Durata media:'}
                          </Text>
                          {['30', '45', '60', '90'].map((mOpt) => (
                            <TouchableOpacity
                              key={mOpt}
                              onPress={() => setWkSelfDuration(mOpt)}
                              style={[s.chip, wkSelfDuration === mOpt && s.chipAct, { paddingVertical: 4, paddingHorizontal: 8 }]}
                            >
                              <Text style={[s.cTxt, wkSelfDuration === mOpt && s.cTxtAct, { fontSize: 11 }]}>{mOpt}'</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </View>
                    ) : (
                      <View style={{ gap: 6 }}>
                        {fitnessWorkoutsList.map((w) => {
                          const cnt = parseInt(wkWorkoutCounts[w.id], 10) || 0;
                          return (
                            <View key={w.id} style={[s.rowBet, { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: cnt > 0 ? '#84CC16' : '#E2E8F0', borderRadius: 8, padding: 8 }]}>
                              <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#0F172A', flex: 1, marginRight: 8 }}>
                                🔥 {w.nome}
                              </Text>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                <TouchableOpacity
                                  onPress={() => adjustWorkoutCount(w.id, -1)}
                                  style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' }}
                                >
                                  <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#0F172A' }}>-</Text>
                                </TouchableOpacity>
                                <Text style={{ fontSize: 15, fontWeight: '900', color: '#0F172A', minWidth: 20, textAlign: 'center' }}>{cnt}</Text>
                                <TouchableOpacity
                                  onPress={() => adjustWorkoutCount(w.id, 1)}
                                  style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center' }}
                                >
                                  <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#A3E635' }}>+</Text>
                                </TouchableOpacity>
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    )}
                  </View>
                ) : null}

                {/* 2. Preferenze / Dispensa (opzionale) */}
                <View style={{ marginBottom: 12 }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>
                    {normPazShop?.metodo === 'FITNESS' ? '2. ' : ''}{lang === 'de' ? 'Vorlieben / schon zu Hause (optional):' : lang === 'fr' ? 'Préférences / déjà à la maison (opt.) :' : lang === 'en' ? 'Preferences / already at home (opt.):' : 'Preferenze o cosa hai già in casa (opzionale):'}
                  </Text>
                  <TextInput
                    style={[s.inp, { textAlign: 'left', paddingHorizontal: 10, backgroundColor: '#F8FAFC', marginBottom: 0 }]}
                    placeholder={lang === 'de' ? 'z. B. Hähnchen und Eier, Reis ist schon da...' : lang === 'fr' ? 'Ex. poulet et œufs, j’ai déjà du riz...' : lang === 'en' ? 'E.g. prefer chicken and eggs, already have rice...' : 'Es. preferisco pollo e uova, ho già il riso in dispensa...'}
                    value={wkNotes}
                    onChangeText={setWkNotes}
                  />
                </View>

                <TouchableOpacity
                  disabled={wkLoading}
                  onPress={handleGenerateWeeklyShop}
                  style={{
                    backgroundColor: wkLoading ? '#94A3B8' : '#16A34A',
                    borderRadius: 10,
                    paddingVertical: 12,
                    alignItems: 'center',
                    marginBottom: 12,
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 13.5 }}>
                    {wkLoading
                      ? (lang === 'de' ? '⏳ Liste wird erstellt...' : lang === 'fr' ? '⏳ Génération en cours...' : lang === 'en' ? '⏳ Building shopping list...' : '⏳ Creazione lista carrello...')
                      : wkResult
                      ? (lang === 'de' ? '🔄 Liste neu generieren' : lang === 'fr' ? '🔄 Régénérer la liste' : lang === 'en' ? '🔄 Regenerate Shopping List' : '🔄 Aggiorna / Rigenera Spesa')
                      : (lang === 'de' ? '✨ Einkaufsliste erstellen' : lang === 'fr' ? '✨ Créer la liste de courses' : lang === 'en' ? '✨ Generate Shopping List' : '✨ Genera Spesa per il Carrello')}
                  </Text>
                </TouchableOpacity>

                {wkError ? (
                  <Text style={{ color: '#DC2626', fontSize: 12, fontWeight: 'bold', marginBottom: 10 }}>⚠️ {wkError}</Text>
                ) : null}

                {/* Risultato Spesa Pratica per Reparti */}
                {wkResult ? (
                  <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, padding: 12 }}>
                    <Text style={{ fontSize: 14, fontWeight: '900', color: '#0F172A' }}>
                      {wkResult.title || (lang === 'en' ? '🛒 Weekly Shopping List' : '🛒 La tua Spesa Settimanale')}
                    </Text>
                    {wkResult.summary ? (
                      <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 3, lineHeight: 16 }}>
                        {wkResult.summary}
                      </Text>
                    ) : null}

                    {(wkResult.aisles || []).map((aisle, aIdx) => (
                      <View key={aIdx} style={{ marginTop: 10 }}>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: LIME_TEXT, marginBottom: 4 }}>
                          {aisle.name}
                        </Text>
                        <View style={{ gap: 4 }}>
                          {(aisle.items || []).map((it) => {
                            const done = Boolean(wkChecked[it.id]);
                            return (
                              <TouchableOpacity
                                key={it.id}
                                onPress={() => toggleWkItem(it.id)}
                                style={{
                                  flexDirection: 'row',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  backgroundColor: done ? '#DCFCE7' : '#FFFFFF',
                                  borderWidth: 1,
                                  borderColor: done ? '#86EFAC' : '#E2E8F0',
                                  borderRadius: 8,
                                  paddingVertical: 8,
                                  paddingHorizontal: 10,
                                  gap: 8,
                                }}
                              >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                                  <Text style={{ fontSize: 15 }}>{done ? '☑️' : '⬜'}</Text>
                                  <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: done ? '#166534' : '#0F172A', textDecorationLine: done ? 'line-through' : 'none' }}>
                                      {it.item}
                                    </Text>
                                    {it.note ? (
                                      <Text style={{ fontSize: 10.5, color: '#64748B' }}>{it.note}</Text>
                                    ) : null}
                                  </View>
                                </View>
                                <View style={{ backgroundColor: done ? '#BBF7D0' : '#F1F5F9', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}>
                                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>{it.qty}</Text>
                                </View>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>
                    ))}

                    {wkResult.tip ? (
                      <Text style={{ fontSize: 11, color: '#15803D', marginTop: 10, fontStyle: 'italic' }}>
                        💡 {wkResult.tip}
                      </Text>
                    ) : null}

                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                      <TouchableOpacity
                        style={{ flex: 1, backgroundColor: '#25D366', paddingVertical: 9, borderRadius: 8, alignItems: 'center' }}
                        onPress={() => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(buildWeeklyAiShopText())}`)}
                      >
                        <Text style={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: 12 }}>📲 WhatsApp</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={{ flex: 1, backgroundColor: '#0F172A', paddingVertical: 9, borderRadius: 8, alignItems: 'center' }}
                        onPress={async () => {
                          const ok = await copyToClipboard(buildWeeklyAiShopText());
                          if (ok) {
                            setWkCopiedMsg('✅ Copiata!');
                            setTimeout(() => setWkCopiedMsg(''), 2000);
                          }
                        }}
                      >
                        <Text style={{ color: '#A3E635', fontWeight: 'bold', fontSize: 12 }}>{wkCopiedMsg || '📋 Copia'}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : null}
              </ScrollView>
            </View>
          </View>
        </Modal>
      ) : null}

      {allowAiDiario && showCompareModal ? (
        <Modal
          visible={true}
          transparent
          animationType="fade"
          onRequestClose={() => setShowCompareModal(false)}
        >
          <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.72)', justifyContent: 'center', alignItems: 'center', padding: 14 }}>
            <View style={{ backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, width: '100%', maxWidth: 460, maxHeight: '92%' }}>
              <View style={s.rowBet}>
                <Text style={[s.bold, { fontSize: 15, color: '#0F172A', flex: 1 }]}>
                  🔍 {lang === 'de' ? 'Produkt-Check / Vergleich (KI)' : lang === 'fr' ? 'Analyse / Comparaison Produits (IA)' : lang === 'en' ? 'Product Check / Comparison (AI)' : 'Analizza o Confronta Prodotti (AI)'}
                </Text>
                <TouchableOpacity onPress={() => setShowCompareModal(false)}>
                  <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#64748B', padding: 4 }}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={{ maxHeight: 490, marginTop: 10 }} showsVerticalScrollIndicator={false}>
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                  <View style={{ flex: 1 }}>
                    <TouchableOpacity
                      onPress={() => handlePickCmpPhoto('A', true)}
                      style={{ backgroundColor: '#F8FAFC', borderWidth: 1.5, borderStyle: 'dashed', borderColor: cmpPhotoA ? '#4338CA' : '#94A3B8', borderRadius: 10, padding: 10, alignItems: 'center' }}
                    >
                      {cmpPhotoA?.previewUrl ? (
                        <Image source={{ uri: cmpPhotoA.previewUrl }} style={{ width: '100%', height: 110, borderRadius: 6, marginBottom: 4 }} resizeMode="contain" />
                      ) : null}
                      <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#1E1B4B', textAlign: 'center' }}>
                        📷 {lang === 'de' ? 'Produkt A (Pflicht)' : lang === 'fr' ? 'Produit A (requis)' : lang === 'en' ? 'Product A (req.)' : 'Scatta Prodotto A'}
                      </Text>
                      <Text style={{ fontSize: 10, color: '#64748B', textAlign: 'center', marginTop: 2 }}>
                        {cmpPhotoA ? (lang === 'de' ? 'Neu aufnehmen' : lang === 'fr' ? 'Reprendre photo' : lang === 'en' ? 'Retake' : 'Scatta di nuovo') : (lang === 'de' ? 'Zutaten fotografieren' : lang === 'fr' ? 'Photo ingrédients' : lang === 'en' ? 'Camera ingredients' : 'Apri fotocamera')}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handlePickCmpPhoto('A', false)}
                      style={{ marginTop: 4, alignSelf: 'center', paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6, backgroundColor: '#EEF2FF' }}
                    >
                      <Text style={{ fontSize: 10.5, fontWeight: '600', color: '#4338CA' }}>
                        🖼️ {lang === 'de' ? 'Aus Galerie' : lang === 'fr' ? 'Galerie' : lang === 'en' ? 'From gallery' : 'Da galleria'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={{ flex: 1 }}>
                    <TouchableOpacity
                      onPress={() => handlePickCmpPhoto('B', true)}
                      style={{ backgroundColor: '#F8FAFC', borderWidth: 1.5, borderStyle: 'dashed', borderColor: cmpPhotoB ? '#4338CA' : '#CBD5E1', borderRadius: 10, padding: 10, alignItems: 'center' }}
                    >
                      {cmpPhotoB?.previewUrl ? (
                        <Image source={{ uri: cmpPhotoB.previewUrl }} style={{ width: '100%', height: 110, borderRadius: 6, marginBottom: 4 }} resizeMode="contain" />
                      ) : null}
                      <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#334155', textAlign: 'center' }}>
                        📷 {lang === 'de' ? 'Produkt B (opt.)' : lang === 'fr' ? 'Produit B (opt.)' : lang === 'en' ? 'Product B (opt.)' : 'Scatta B (opz.)'}
                      </Text>
                      <Text style={{ fontSize: 10, color: '#64748B', textAlign: 'center', marginTop: 2 }}>
                        {cmpPhotoB ? (lang === 'de' ? 'Neu aufnehmen' : lang === 'fr' ? 'Reprendre photo' : lang === 'en' ? 'Retake' : 'Scatta di nuovo') : (lang === 'de' ? 'Für Vergleich' : lang === 'fr' ? 'Pour comparer' : lang === 'en' ? 'To compare' : 'Apri fotocamera')}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handlePickCmpPhoto('B', false)}
                      style={{ marginTop: 4, alignSelf: 'center', paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6, backgroundColor: '#F1F5F9' }}
                    >
                      <Text style={{ fontSize: 10.5, fontWeight: '600', color: '#475569' }}>
                        🖼️ {lang === 'de' ? 'Aus Galerie' : lang === 'fr' ? 'Galerie' : lang === 'en' ? 'From gallery' : 'Da galleria'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {cmpPhotoB ? (
                  <TouchableOpacity onPress={() => setCmpPhotoB(null)} style={{ alignSelf: 'flex-end', marginBottom: 8 }}>
                    <Text style={{ fontSize: 11, color: '#DC2626', fontWeight: '600' }}>
                      ✕ {lang === 'de' ? 'Produkt B entfernen' : lang === 'fr' ? 'Retirer produit B' : lang === 'en' ? 'Remove Product B' : 'Rimuovi Prodotto B (analizza solo A)'}
                    </Text>
                  </TouchableOpacity>
                ) : null}

                <TextInput
                  style={[s.inp, { marginBottom: 10, outlineStyle: 'none' }]}
                  placeholder={lang === 'de' ? 'Frage (optional): z.B. Welcher hat weniger Zusatzstoffe?' : lang === 'fr' ? 'Question (optionnelle) : ex. Lequel est moins transformé ?' : lang === 'en' ? 'Optional question: e.g. Which has fewer additives?' : 'Domanda opzionale (es. Qual è meno raffinato / adatto ogni giorno?)'}
                  value={cmpNote}
                  onChangeText={setCmpNote}
                />

                <TouchableOpacity
                  disabled={!cmpPhotoA || cmpLoading}
                  onPress={handleRunCompare}
                  style={[s.btn, { backgroundColor: !cmpPhotoA || cmpLoading ? '#94A3B8' : '#4338CA', marginTop: 0, marginBottom: 10 }]}
                >
                  <Text style={[s.btnTxt, { color: '#FFFFFF' }]}>
                    {cmpLoading
                      ? (lang === 'de' ? '⏳ KI prüft...' : lang === 'fr' ? '⏳ Analyse IA...' : lang === 'en' ? '⏳ Analyzing...' : '⏳ Analisi AI in corso...')
                      : cmpPhotoB
                      ? (lang === 'de' ? '⚖️ A vs B vergleichen' : lang === 'fr' ? '⚖️ Comparer A vs B' : lang === 'en' ? '⚖️ Compare A vs B' : '⚖️ Confronta A vs B')
                      : (lang === 'de' ? '🔍 Produkt A prüfen' : lang === 'fr' ? '🔍 Analyser Produit A' : lang === 'en' ? '🔍 Analyze Product A' : '🔍 Analizza Prodotto A')}
                  </Text>
                </TouchableOpacity>

                {cmpError ? (
                  <View style={{ backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FCA5A5', borderRadius: 8, padding: 8, marginBottom: 10 }}>
                    <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#B91C1C' }}>⚠️ {cmpError}</Text>
                  </View>
                ) : null}

                {cmpResult ? (
                  <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 12 }}>
                    <View style={{ backgroundColor: '#0F172A', borderRadius: 8, padding: 10, marginBottom: 10 }}>
                      <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#A3E635', marginBottom: 3 }}>
                        🏆 {cmpResult.winner || (lang === 'de' ? 'Ergebnis' : lang === 'fr' ? 'Verdict' : lang === 'en' ? 'Verdict' : 'Verdetto')}
                      </Text>
                      <Text style={{ fontSize: 12, color: '#FFFFFF', lineHeight: 17 }}>{cmpResult.verdict}</Text>
                    </View>

                    {(cmpResult.products || []).map((prod, pIdx) => {
                      const qColor = prod.qualityLevel === 'good' ? '#16A34A' : prod.qualityLevel === 'avoid' ? '#DC2626' : '#D97706';
                      const qBg = prod.qualityLevel === 'good' ? '#DCFCE7' : prod.qualityLevel === 'avoid' ? '#FEF2F2' : '#FFFBEB';
                      return (
                        <View key={`${prod.label}_${pIdx}`} style={{ backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: qColor, borderRadius: 8, padding: 10, marginBottom: 8 }}>
                          <View style={s.rowBet}>
                            <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A', flex: 1 }}>
                              [{prod.label || (pIdx === 0 ? 'A' : 'B')}] {prod.name || 'Prodotto'}
                            </Text>
                            <View style={{ backgroundColor: qBg, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12 }}>
                              <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: qColor }}>
                                {prod.qualityLevel === 'good' ? '✓ OK' : prod.qualityLevel === 'avoid' ? '⚠️ Limit' : '● Medio'}
                              </Text>
                            </View>
                          </View>
                          {prod.intoleranceAlert ? (
                            <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#DC2626', marginTop: 4 }}>
                              🚫 {prod.intoleranceAlert}
                            </Text>
                          ) : null}
                          {(prod.pros || []).length > 0 ? (
                            <Text style={{ fontSize: 11, color: '#166534', marginTop: 4, lineHeight: 16 }}>
                              ✓ {prod.pros.join(' • ')}
                            </Text>
                          ) : null}
                          {(prod.warnings || []).length > 0 ? (
                            <Text style={{ fontSize: 11, color: '#B45309', marginTop: 3, lineHeight: 16 }}>
                              ⚠️ {prod.warnings.join(' • ')}
                            </Text>
                          ) : null}
                          {(prod.additives || []).length > 0 ? (
                            <Text style={{ fontSize: 10.5, color: '#64748B', marginTop: 3, lineHeight: 15 }}>
                              🧪 {lang === 'de' ? 'Zusatzstoffe:' : lang === 'fr' ? 'Additifs :' : lang === 'en' ? 'Additives:' : 'Additivi/Ingredienti critici:'} {prod.additives.join(', ')}
                            </Text>
                          ) : null}
                        </View>
                      );
                    })}

                    {typeof cmpResult.remainingToday === 'number' ? (
                      <Text style={{ fontSize: 10, color: '#64748B', textAlign: 'center', marginTop: 2 }}>
                        {lang === 'de' ? `Verbleibende KI-Analysen heute: ${cmpResult.remainingToday}` : lang === 'fr' ? `Analyses IA restantes aujourd’hui : ${cmpResult.remainingToday}` : lang === 'en' ? `AI checks left today: ${cmpResult.remainingToday}` : `Analisi AI rimaste oggi: ${cmpResult.remainingToday}`}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
              </ScrollView>
            </View>
          </View>
        </Modal>
      ) : null}

      {/* ─── MODALE ALIMENTI LIBERI NEL MENÙ SETTIMANALE ─────────────────── */}
      {freeMealKey ? (
        <Modal
          visible={true}
          transparent
          animationType="fade"
          onRequestClose={() => setFreeMealKey(null)}
        >
          <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.72)', justifyContent: 'center', alignItems: 'center', padding: 14 }}>
            <View style={{ backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, width: '100%', maxWidth: 460, maxHeight: '92%' }}>
              <View style={s.rowBet}>
                <Text style={[s.bold, { fontSize: 15, color: '#0F172A', flex: 1 }]}>
                  ✏️ {currentDayDisplay} • {t.meals[freeMealKey] || freeMealKey}
                </Text>
                <TouchableOpacity onPress={() => setFreeMealKey(null)}>
                  <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#64748B', padding: 4 }}>✕</Text>
                </TouchableOpacity>
              </View>

              {!hideMacros && daily?.mealTargets?.[freeMealKey] ? (() => {
                const mt = daily.mealTargets[freeMealKey];
                const mtK = Math.round(((mt.c || 0) * 4) + ((mt.p || 0) * 4) + ((mt.f || 0) * 9));
                const curK = currentFreeMealItems.reduce((acc, x) => acc + (x.kcal || 0), 0);
                const ml = macroLetters(lang);
                return (
                  <Text style={{ fontSize: 11, color: '#475569', marginTop: 4, marginBottom: 6 }}>
                    {lang === 'de' ? 'Ziel:' : lang === 'fr' ? 'Objectif :' : lang === 'en' ? 'Target:' : 'Target pasto:'} {mtK} kcal ({ml.c} {mt.c}g | {ml.p} {mt.p}g | {ml.f} {mt.f}g) • {lang === 'de' ? 'Aktuell:' : lang === 'fr' ? 'Actuel :' : lang === 'en' ? 'Planned:' : 'Nel pasto:'} {curK} kcal
                  </Text>
                );
              })() : null}

              {/* Lista alimenti attualmente aggiunti al pasto */}
              {currentFreeMealItems.length > 0 ? (
                <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 8, marginTop: 4, marginBottom: 8 }}>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#166534', marginBottom: 4 }}>
                    📋 {lang === 'de' ? 'Geplante Lebensmittel:' : lang === 'fr' ? 'Aliments prévus :' : lang === 'en' ? 'Planned foods:' : 'Alimenti inseriti in questo pasto:'}
                  </Text>
                  {currentFreeMealItems.map((it) => (
                    <View key={it.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 3 }}>
                      <Text style={{ fontSize: 12, fontWeight: '600', color: '#14532D', flex: 1, marginRight: 8 }}>
                        • {it.isCustom ? it.nome : trFood(it.nome, lang)} ({it.grams}g{it.cookedRatio && it.cookedRatio !== 1.0 ? ` ${it.isCooked ? (lang === 'de' ? 'gegart' : lang === 'fr' ? 'cuit' : lang === 'en' ? 'cooked' : 'cotto') : (lang === 'de' ? 'roh' : lang === 'fr' ? 'cru' : lang === 'en' ? 'raw' : 'crudo')}` : ''})
                        {!hideMacros ? ` — ${it.kcal} kcal` : ''}
                      </Text>
                      <TouchableOpacity onPress={() => saveFreeMealItems(freeMealKey, currentFreeMealItems.filter((x) => x.id !== it.id))}>
                        <Text style={{ color: '#EF4444', fontWeight: 'bold', fontSize: 13, paddingHorizontal: 4 }}>✕</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={{ flexDirection: 'row', gap: 6, marginTop: 4, marginBottom: 8, alignItems: 'center' }}>
                <TextInput
                  style={[s.inp, { flex: 1, marginBottom: 0, outlineStyle: 'none' }]}
                  placeholder={lang === 'de' ? '🔍 Lebensmittel suchen...' : lang === 'fr' ? '🔍 Chercher aliment...' : lang === 'en' ? '🔍 Search food...' : '🔍 Cerca alimento (es. yogurt, avena...)'}
                  value={freeQuery}
                  onChangeText={(txt) => {
                    setFreeQuery(txt);
                    if (freeSelectedFood) setFreeSelectedFood(null);
                  }}
                />
                {allowAiDiario ? (
                  <TouchableOpacity
                    disabled={freeVoiceLoading}
                    onPress={handleToggleFreeVoice}
                    style={{
                      backgroundColor: freeVoiceRec ? '#DC2626' : '#047857',
                      paddingVertical: 10,
                      paddingHorizontal: 10,
                      borderRadius: 8,
                    }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#FFFFFF' }}>
                      {freeVoiceLoading
                        ? '⏳'
                        : freeVoiceRec
                        ? (lang === 'de' ? '⏹️ Stop' : lang === 'fr' ? '⏹️ Stop' : lang === 'en' ? '⏹️ Stop' : '⏹️ Ferma')
                        : (lang === 'de' ? '🎙️ Sprache' : lang === 'fr' ? '🎙️ Dicter' : lang === 'en' ? '🎙️ Voice' : '🎙️ Detta')}
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              {freeVoiceErr ? (
                <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#DC2626', marginBottom: 6 }}>⚠️ {freeVoiceErr}</Text>
              ) : null}

              <ScrollView style={{ maxHeight: 270 }} showsVerticalScrollIndicator={false}>
                {!freeSelectedFood && freeQuery.trim().length < 2 && (customFoods || []).length > 0 ? (
                  <View style={{ marginBottom: 8 }}>
                    <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#1D4ED8', marginBottom: 4 }}>
                      ⭐ {lang === 'de' ? 'Deine gespeicherten Lebensmittel:' : lang === 'fr' ? 'Vos aliments personnels :' : lang === 'en' ? 'Your personal foods:' : 'I tuoi alimenti personali:'}
                    </Text>
                    {customFoods.map((item) => (
                      <TouchableOpacity
                        key={item.id}
                        onPress={() => selectFreeFoodForPlan(item)}
                        style={{ paddingVertical: 7, borderBottomWidth: 1, borderColor: '#F1F5F9' }}
                      >
                        <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#0F172A' }}>⭐ {item.nome}</Text>
                        {!hideMacros ? (
                          <Text style={{ fontSize: 10.5, color: '#64748B' }}>
                            100g: {item.kcal} kcal | {macroLetters(lang).c} {item.c}g | {macroLetters(lang).p} {item.p}g | {macroLetters(lang).f} {item.f}g
                          </Text>
                        ) : null}
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : null}

                {!freeSelectedFood && freeSearchResults.length > 0 ? (
                  <View>
                    {freeSearchResults.map((item) => (
                      <TouchableOpacity
                        key={item.id}
                        onPress={() => selectFreeFoodForPlan(item)}
                        style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: '#F1F5F9' }}
                      >
                        <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#0F172A' }}>
                          {item.isCustom ? '⭐ ' : ''}{item.isCustom ? item.nome : trFood(item.nome, lang)}
                        </Text>
                        {!hideMacros ? (
                          <Text style={{ fontSize: 10.5, color: '#64748B' }}>
                            100g: {item.kcal} kcal | {macroLetters(lang).c} {item.c}g | {macroLetters(lang).p} {item.p}g | {macroLetters(lang).f} {item.f}g
                          </Text>
                        ) : null}
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : null}

                {!freeSelectedFood && freeQuery.trim().length >= 2 && freeSearchResults.length === 0 ? (
                  <Text style={{ fontSize: 12, color: '#64748B', fontStyle: 'italic', textAlign: 'center', paddingVertical: 10 }}>
                    {lang === 'de' ? 'Kein Lebensmittel gefunden.' : lang === 'fr' ? 'Aucun aliment trouvé.' : lang === 'en' ? 'No food found.' : 'Nessun alimento trovato.'}
                  </Text>
                ) : null}

                {freeSelectedFood ? (
                  <View style={{ backgroundColor: '#F8FAFC', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#CBD5E1', marginTop: 4 }}>
                    <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A', marginBottom: 6 }}>
                      {freeSelectedFood.isCustom ? freeSelectedFood.nome : trFood(freeSelectedFood.nome, lang)}
                    </Text>

                    {freeSelectedFood.cookedRatio && freeSelectedFood.cookedRatio !== 1.0 ? (
                      <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8 }}>
                        <TouchableOpacity
                          onPress={() => {
                            if (freeIsCooked) {
                              const curG = parseFloat(String(freeGrams).replace(',', '.'));
                              if (Number.isFinite(curG) && curG > 0 && freeSelectedFood.cookedRatio > 0) {
                                setFreeGrams(String(Math.round(curG / freeSelectedFood.cookedRatio)));
                              }
                              setFreeIsCooked(false);
                            }
                          }}
                          style={[s.chip, !freeIsCooked && s.chipAct, { flex: 1, alignItems: 'center' }]}
                        >
                          <Text style={[s.cTxt, !freeIsCooked && s.cTxtAct]}>{lang === 'de' ? 'Rohgewicht' : lang === 'fr' ? 'Poids Cru' : lang === 'en' ? 'Raw Weight' : 'Peso a Crudo'}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => {
                            if (!freeIsCooked) {
                              const curG = parseFloat(String(freeGrams).replace(',', '.'));
                              if (Number.isFinite(curG) && curG > 0 && freeSelectedFood.cookedRatio > 0) {
                                setFreeGrams(String(Math.round(curG * freeSelectedFood.cookedRatio)));
                              }
                              setFreeIsCooked(true);
                            }
                          }}
                          style={[s.chip, freeIsCooked && s.chipAct, { flex: 1, alignItems: 'center' }]}
                        >
                          <Text style={[s.cTxt, freeIsCooked && s.cTxtAct]}>{lang === 'de' ? 'Gegart' : lang === 'fr' ? 'Poids Cuit' : lang === 'en' ? 'Cooked Weight' : 'Peso da Cotto'}</Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#475569' }}>
                        {lang === 'de' ? 'Gramm einplanen:' : lang === 'fr' ? 'Grammes à prévoir :' : lang === 'en' ? 'Grams to plan:' : 'Grammi da inserire:'}
                      </Text>
                      <Text style={{ fontSize: 10.5, color: '#0284C7', fontWeight: 'bold' }}>
                        💡 {lang === 'de' ? `Vorschlag: ${freeGrams}g` : lang === 'fr' ? `Suggérés : ${freeGrams}g` : lang === 'en' ? `Suggested: ${freeGrams}g` : `Suggeriti: ${freeGrams}g`}
                      </Text>
                    </View>
                    <TextInput
                      style={[s.inp, { textAlign: 'center', marginBottom: 6, outlineStyle: 'none' }]}
                      inputMode="decimal"
                      value={freeGrams}
                      onChangeText={setFreeGrams}
                    />
                    {!hideMacros ? (() => {
                      const gNum = parseFloat(String(freeGrams).replace(',', '.')) || 0;
                      const effRaw = freeIsCooked && freeSelectedFood.cookedRatio > 0 ? (gNum / freeSelectedFood.cookedRatio) : gNum;
                      const ml = macroLetters(lang);
                      return (
                        <Text style={{ fontSize: 11, color: '#475569', textAlign: 'center', marginBottom: 8, fontWeight: '600' }}>
                          {Math.round(((freeSelectedFood.kcal || 0) * effRaw) / 100)} kcal • {ml.c}: {Math.round(((freeSelectedFood.c || 0) * effRaw) / 100)}g • {ml.p}: {Math.round(((freeSelectedFood.p || 0) * effRaw) / 100)}g • {ml.f}: {Math.round(((freeSelectedFood.f || 0) * effRaw) / 100)}g
                        </Text>
                      );
                    })() : null}

                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        onPress={() => setFreeSelectedFood(null)}
                        style={{ flex: 1, paddingVertical: 9, borderRadius: 8, backgroundColor: '#E2E8F0', alignItems: 'center' }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155' }}>← {lang === 'de' ? 'Zurück' : lang === 'fr' ? 'Retour' : lang === 'en' ? 'Back' : 'Indietro'}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={handleConfirmAddFreeFood}
                        style={{ flex: 2, paddingVertical: 9, borderRadius: 8, backgroundColor: '#2563EB', alignItems: 'center' }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#FFFFFF' }}>
                          + {lang === 'de' ? 'Zur Mahlzeit hinzufügen' : lang === 'fr' ? 'Ajouter au repas' : lang === 'en' ? 'Add to meal' : 'Aggiungi al pasto'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : null}
              </ScrollView>

              <TouchableOpacity
                onPress={() => setFreeMealKey(null)}
                style={[s.btn, { backgroundColor: '#0F172A', marginTop: 10 }]}
              >
                <Text style={[s.btnTxt, { color: '#A3E635' }]}>
                  ✓ {lang === 'de' ? 'Fertig & im Wochenplan speichern' : lang === 'fr' ? 'Terminer & Enregistrer' : lang === 'en' ? 'Done & Save in Menu' : 'Chiudi e Salva nel Menù'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}
