import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Text, View, TextInput, TouchableOpacity, ScrollView, Modal, Image, Platform } from 'react-native';
import { s } from './stile';
import * as M from './motore';
import { UI, trFood, trRecipeText, trDayLabel, macroLetters } from './lingue';
import { analizzaPastoAI } from './supabase';
import {
  LIME_DARK,
  LIME_TEXT,
  pickAndCompressPhotoWeb,
  startWebVoiceRecording,
  filterPatientFoods,
  suggestFoodGramsForTarget,
} from './paziente_helpers';

export function DiarioLiberoView({
  daily,
  diaryEntries = {},
  prevDiaryEntries = {},
  onAddEntry,
  onRemoveEntry,
  consumedPlateItems = {},
  periConsumed: controlledPeriConsumed,
  onTogglePeri,
  allowCustomIntra = false,
  customIntraC = null,
  onChangeCustomIntra,
  intraAdjustMode = null,
  onChangeIntraAdjustMode,
  allowSelfRecovery = false,
  customRecovery = null,
  onChangeCustomRecovery = null,
  customFoods = [],
  onAddCustomFood,
  onRemoveCustomFood,
  weekPlan = {},
  shopDay = 'Lun',
  consumedRecipes = {},
  onRemoveConsumedRecipe = null,
  onRemovePlateItem = null,
  onLoadPlannedRecipe = null,
  onSaveDayToMenu = null,
  todayDayKey = 'Lun',
  hideMacros = false,
  flt = [],
  bad = [],
  allowAiDiario = false,
  patientCode = '',
  lang = 'it',
}) {
  const t = UI[lang] || UI.it;
  const [activeMealSearch, setActiveMealSearch] = useState(null);
  const [query, setQuery] = useState('');
  const [selectedFood, setSelectedFood] = useState(null);
  const [gramsInput, setGramsInput] = useState('100');
  const [isCookedChoice, setIsCookedChoice] = useState(false);
  const [editingDiaryRec, setEditingDiaryRec] = useState(false);
  const [localIntraConsumed, setLocalIntraConsumed] = useState(false);
  const [localPostConsumed, setLocalPostConsumed] = useState(false);
  const [showCreateCustomFood, setShowCreateCustomFood] = useState(false);
  const [customName, setCustomName] = useState('');
  const [savedDayMenuMsg, setSavedDayMenuMsg] = useState('');
  const [customC, setCustomC] = useState('');
  const [customP, setCustomP] = useState('');
  const [customF, setCustomF] = useState('');
  const [customError, setCustomError] = useState('');
  const [labelScanLoading, setLabelScanLoading] = useState(false);
  const [labelScanMsg, setLabelScanMsg] = useState('');

  // Stato AI Foto Piatto, Detta Pasto & Menu Ristorante (solo se abilitato dal medico)
  const [aiMeal, setAiMeal] = useState(null);
  const [aiMode, setAiMode] = useState('photo');
  const [aiPhotoData, setAiPhotoData] = useState(null);
  const [aiAudioData, setAiAudioData] = useState(null);
  const [aiNote, setAiNote] = useState('');
  const [aiRecording, setAiRecording] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiResult, setAiResult] = useState(null);
  const [restaurantAdvice, setRestaurantAdvice] = useState(null);
  const [aiExtraEvoo, setAiExtraEvoo] = useState(0);
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioChunksRef = useRef([]);

  const stopMediaTracks = () => {
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } catch (_) {}
    try {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
      }
    } catch (_) {}
    mediaRecorderRef.current = null;
    mediaStreamRef.current = null;
    audioChunksRef.current = [];
    setAiRecording(false);
  };

  const closeAiModal = () => {
    stopMediaTracks();
    setAiMeal(null);
    setAiPhotoData(null);
    setAiAudioData(null);
    setAiNote('');
    setAiLoading(false);
    setAiError('');
    setAiResult(null);
    setRestaurantAdvice(null);
    setAiExtraEvoo(0);
  };

  const openAiModal = (mealKey, mode) => {
    stopMediaTracks();
    setAiMeal(mealKey);
    setAiMode(mode);
    setAiPhotoData(null);
    setAiAudioData(null);
    setAiNote('');
    setAiLoading(false);
    setAiError('');
    setAiResult(null);
    setRestaurantAdvice(null);
    setAiExtraEvoo(0);
  };

  const handleScanLabelPhoto = async () => {
    if (!allowAiDiario || labelScanLoading) return;
    setCustomError('');
    setLabelScanMsg('');
    let pic = null;
    try {
      pic = await pickAndCompressPhotoWeb(lang, 1200, 0.82, true);
    } catch (err) {
      setCustomError(err?.message || 'Errore foto');
      return;
    }
    if (!pic) return;
    if (!patientCode) {
      setCustomError(lang === 'de' ? 'Persönlicher Code fehlt.' : lang === 'fr' ? 'Code personnel manquant.' : lang === 'en' ? 'Missing personal code.' : 'Codice personale mancante.');
      return;
    }
    setLabelScanLoading(true);
    try {
      const res = await analizzaPastoAI({
        codice: patientCode,
        mode: 'label_photo',
        imageBase64: pic.base64,
        mimeType: pic.mimeType,
        lang,
      });
      const lbl = res?.label;
      if (!lbl) {
        throw new Error(
          lang === 'de' ? 'Nährwerttabelle nicht lesbar.'
          : lang === 'fr' ? 'Tableau nutritionnel illisible.'
          : lang === 'en' ? 'Nutrition label not readable.'
          : 'Tabella nutrizionale non leggibile, prova una foto più ravvicinata.'
        );
      }
      if (lbl.nome) setCustomName(String(lbl.nome).trim());
      setCustomC(String(Math.round((Number(lbl.c) || 0) * 10) / 10));
      setCustomP(String(Math.round((Number(lbl.p) || 0) * 10) / 10));
      setCustomF(String(Math.round((Number(lbl.f) || 0) * 10) / 10));
      const remTxt = typeof res?.remainingToday === 'number' ? ` (${res.remainingToday} AI)` : '';
      setLabelScanMsg(
        `${lang === 'de' ? '✓ Werte /100g übernommen! Name prüfen & unten „Speichern & nutzen“ tippen.' : lang === 'fr' ? '✓ Valeurs /100g lues ! Vérifiez le nom et touchez « Enregistrer et Utiliser ».' : lang === 'en' ? '✓ Values /100g loaded! Check the name below and tap "Save & Use".' : '✓ Valori /100g letti! Controlla o scrivi il nome qui sotto e tocca «Salva e Usa».'} ${lbl.note ? `(${lbl.note})` : ''}${remTxt}`
      );
    } catch (err) {
      setCustomError(err?.message || 'Errore lettura etichetta');
    } finally {
      setLabelScanLoading(false);
    }
  };

  const handlePickPhotoWeb = async (preferCamera = true) => {
    setAiError('');
    setAiResult(null);
    setRestaurantAdvice(null);
    try {
      const compressed = await pickAndCompressPhotoWeb(lang, 1200, 0.82, preferCamera);
      if (compressed) setAiPhotoData(compressed);
    } catch (err) {
      setAiError(err?.message || 'Errore compressione immagine');
    }
  };

  const mapAiItemsToEditable = (rawItems) => (rawItems || []).map((it, idx) => {
    const g = Math.max(1, Math.round(Number(it.grams) || 100));
    const kcal = Math.max(0, Math.round(Number(it.kcal) || 0));
    const c = Math.max(0, Math.round((Number(it.c) || 0) * 10) / 10);
    const p = Math.max(0, Math.round((Number(it.p) || 0) * 10) / 10);
    const f = Math.max(0, Math.round((Number(it.f) || 0) * 10) / 10);
    return {
      id: `ai_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      nome: String(it.nome || '').trim(),
      gramsText: String(g),
      grams: g,
      baseGrams: g,
      kcal,
      baseKcal: kcal,
      c,
      baseC: c,
      p,
      baseP: p,
      f,
      baseF: f,
      isCooked: Boolean(it.isCooked),
    };
  });

  const handlePickSuggestedDish = (sug) => {
    const mapped = mapAiItemsToEditable(sug?.items || []);
    setRestaurantAdvice(null);
    setAiExtraEvoo(0);
    setAiResult({
      dishTitle: String(sug?.title || '').trim(),
      transcript: '',
      warning: lang === 'de'
        ? 'Restaurant-Schätzung: Portionen ggf. anpassen & verstecktes Öl ergänzen.'
        : lang === 'fr'
        ? 'Estimation restaurant : ajustez les grammes et ajoutez l’huile si besoin.'
        : lang === 'en'
        ? 'Restaurant estimate: adjust grams and add cooking oil if needed.'
        : 'Stima ristorante: verifica i grammi e aggiungi eventuale olio/condimento.',
      remainingToday: restaurantAdvice?.remainingToday ?? null,
      items: mapped,
    });
  };

  const runAiAnalysis = async ({ mode, photoData, audioData, noteText }) => {
    if (!patientCode) {
      setAiError(lang === 'de' ? 'Persönlicher Code fehlt.' : lang === 'fr' ? 'Code personnel manquant.' : lang === 'en' ? 'Missing personal code.' : 'Codice personale mancante.');
      return;
    }
    setAiLoading(true);
    setAiError('');
    try {
      const payload = {
        codice: patientCode,
        mode,
        lang,
        note: mode !== 'text' && mode !== 'restaurant_menu' ? String(noteText || '').trim() : '',
      };
      if (mode === 'photo') {
        payload.imageBase64 = photoData?.base64 || '';
        payload.mimeType = photoData?.mimeType || 'image/jpeg';
      } else if (mode === 'audio') {
        payload.audioBase64 = audioData?.base64 || '';
        payload.mimeType = audioData?.mimeType || 'audio/webm';
      } else if (mode === 'restaurant_menu') {
        if (photoData?.base64) {
          payload.imageBase64 = photoData.base64;
          payload.mimeType = photoData.mimeType || 'image/jpeg';
        }
        if (audioData?.base64) {
          payload.audioBase64 = audioData.base64;
          payload.mimeType = audioData.mimeType || 'audio/webm';
        }
        if (String(noteText || '').trim()) {
          payload.text = String(noteText || '').trim();
        }
        payload.meal = aiMeal || 'Pranzo';
        payload.remaining = { kcal: remKcal, c: remC, p: remP, f: remF };
        payload.intolerances = { flt, bad };
      } else {
        payload.text = String(noteText || '').trim();
      }

      const data = await analizzaPastoAI(payload);

      if (mode === 'restaurant_menu') {
        const ma = data?.menuAdvice;
        if (!ma || !Array.isArray(ma.suggestions) || ma.suggestions.length === 0) {
          setAiError(lang === 'de'
            ? 'Keine Empfehlungen aus diesem Menü ableitbar. Versuche ein schärferes Foto oder beschreibe 3-4 Gerichte.'
            : lang === 'fr'
            ? 'Impossible de suggérer un plat. Essayez une photo plus nette ou listez quelques plats.'
            : lang === 'en'
            ? 'Could not suggest dishes from this input. Try a clearer menu photo or list a few options.'
            : 'Nessun consiglio generato dal menù. Prova una foto più chiara o scrivi 3-4 piatti del menù.');
          setAiLoading(false);
          return;
        }
        setRestaurantAdvice({
          summary: String(ma.summary || '').trim(),
          suggestions: ma.suggestions,
          remainingToday: typeof data?.remainingToday === 'number' ? data.remainingToday : null,
        });
        setAiLoading(false);
        return;
      }

      const rawItems = Array.isArray(data?.items) ? data.items : [];
      if (rawItems.length === 0) {
        setAiError(lang === 'de'
          ? 'Keine Lebensmittel erkannt. Versuche ein klareres Foto oder beschreibe die Zutaten genauer.'
          : lang === 'fr'
          ? 'Aucun aliment reconnu. Essayez une photo plus nette ou décrivez les ingrédients.'
          : lang === 'en'
          ? 'No foods recognized. Try a clearer photo or describe the ingredients.'
          : 'Nessun alimento riconosciuto. Prova una foto più chiara o descrivi gli ingredienti.');
        setAiLoading(false);
        return;
      }

      const mapped = mapAiItemsToEditable(rawItems);

      setAiResult({
        dishTitle: String(data?.dishTitle || '').trim(),
        transcript: String(data?.transcript || '').trim(),
        warning: String(data?.warning || '').trim(),
        remainingToday: typeof data?.remainingToday === 'number' ? data.remainingToday : null,
        items: mapped,
      });
    } catch (err) {
      setAiError(err?.message || (lang === 'de' ? 'Fehler bei der KI-Analyse.' : lang === 'fr' ? 'Erreur lors de l’analyse IA.' : lang === 'en' ? 'AI analysis failed.' : 'Errore durante analisi AI.'));
    } finally {
      setAiLoading(false);
    }
  };

  const handleToggleVoiceRecording = async () => {
    if (aiRecording) {
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch (_) {}
      setAiRecording(false);
      return;
    }

    if (Platform.OS !== 'web' || typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder === 'undefined') {
      setAiError(lang === 'de'
        ? 'Mikrofon wird in diesem Browser nicht unterstützt. Nutze das Textfeld oder die Tastatur-Diktierfunktion.'
        : lang === 'fr'
        ? 'Micro non supporté ici. Utilisez le champ texte ou la dictée clavier.'
        : lang === 'en'
        ? 'Microphone not supported here. Use the text box or keyboard dictation below.'
        : 'Microfono non supportato qui. Scrivi o usa il microfono della tastiera qui sotto.');
      return;
    }

    setAiError('');
    setAiResult(null);
    setRestaurantAdvice(null);
    setAiAudioData(null);
    const activeAiModeOnStart = aiMode;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const candidateTypes = ['audio/webm', 'audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg', 'audio/ogg;codecs=opus'];
      const chosenType = candidateTypes.find((mt) => window.MediaRecorder.isTypeSupported && window.MediaRecorder.isTypeSupported(mt)) || '';
      const recorder = chosenType ? new window.MediaRecorder(stream, { mimeType: chosenType }) : new window.MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const rawMime = recorder.mimeType || chosenType || 'audio/webm';
        const mimeType = String(rawMime).split(';')[0].trim().toLowerCase() || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: rawMime });
        try { stream.getTracks().forEach((tr) => tr.stop()); } catch (_) {}
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        setAiRecording(false);
        if (!blob || blob.size < 400) {
          setAiError(lang === 'de' ? 'Aufnahme zu kurz. Bitte erneut versuchen.' : lang === 'fr' ? 'Enregistrement trop court. Réessayez.' : lang === 'en' ? 'Recording too short. Please try again.' : 'Registrazione troppo breve. Riprova.');
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          const dataStr = String(reader.result || '');
          const commaIdx = dataStr.indexOf(',');
          const base64 = commaIdx !== -1 ? dataStr.slice(commaIdx + 1) : dataStr.replace(/^data:.*?;base64,/, '');
          const audioObj = { base64, mimeType };
          setAiAudioData(audioObj);
          runAiAnalysis({
            mode: activeAiModeOnStart === 'restaurant' ? 'restaurant_menu' : 'audio',
            photoData: activeAiModeOnStart === 'restaurant' ? aiPhotoData : undefined,
            audioData: audioObj,
            noteText: aiNote,
          });
        };
        reader.onerror = () => setAiError('Errore lettura audio.');
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setAiRecording(true);
    } catch (err) {
      setAiError(lang === 'de'
        ? 'Mikrofonzugriff verweigert. Nutze einfach das Textfeld oder die Tastatur-Diktierfunktion.'
        : lang === 'fr'
        ? 'Accès au micro refusé. Utilisez le champ texte ou la dictée du clavier.'
        : lang === 'en'
        ? 'Microphone access denied. You can type or use your keyboard voice dictation below.'
        : 'Accesso al microfono negato. Puoi scrivere o usare il microfono della tastiera qui sotto.');
    }
  };

  const handleUpdateAiItemGrams = (idx, txtVal) => {
    setAiResult((prev) => {
      if (!prev) return prev;
      const nextItems = prev.items.map((it, i) => {
        if (i !== idx) return it;
        const parsed = parseFloat(String(txtVal || '').replace(',', '.'));
        const gNum = Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : 0;
        const ratio = it.baseGrams > 0 ? (gNum / it.baseGrams) : 0;
        return {
          ...it,
          gramsText: txtVal,
          grams: gNum,
          kcal: Math.round(it.baseKcal * ratio),
          c: Math.round(it.baseC * ratio),
          p: Math.round(it.baseP * ratio),
          f: Math.round(it.baseF * ratio),
        };
      });
      return { ...prev, items: nextItems };
    });
  };

  const handleRemoveAiItem = (idx) => {
    setAiResult((prev) => {
      if (!prev) return prev;
      return { ...prev, items: prev.items.filter((_, i) => i !== idx) };
    });
  };

  const handleUpdateAiItemName = (idx, nextName) => {
    setAiResult((prev) => {
      if (!prev || !Array.isArray(prev.items)) return prev;
      const nextItems = prev.items.map((it, i) => (i === idx ? { ...it, nome: nextName, savedToCustom: false } : it));
      return { ...prev, items: nextItems };
    });
  };

  const handleSaveAiItemToCustom = (idx) => {
    const it = aiResult?.items?.[idx];
    if (!it || !onAddCustomFood) return;
    const trimmed = String(it.nome || '').trim();
    if (trimmed.length < 2) return;
    const g = Math.max(1, Number(it.grams) || 100);
    const factor = 100 / g;
    const c100 = Math.round((Number(it.c) || 0) * factor * 10) / 10;
    const p100 = Math.round((Number(it.p) || 0) * factor * 10) / 10;
    const f100 = Math.round((Number(it.f) || 0) * factor * 10) / 10;
    const kcal100 = Math.round((c100 * 4) + (p100 * 4) + (f100 * 9));
    const cat = c100 >= p100 && c100 >= f100 ? 'C' : (p100 >= c100 && p100 >= f100 ? 'P' : 'F');
    onAddCustomFood({
      id: `custom_scan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      nome: trimmed,
      cat,
      c: c100,
      p: p100,
      f: f100,
      kcal: kcal100,
      isCustom: true,
    });
    setAiResult((prev) => {
      if (!prev || !Array.isArray(prev.items)) return prev;
      const nextItems = prev.items.map((x, i) => (i === idx ? { ...x, savedToCustom: true } : x));
      return { ...prev, items: nextItems };
    });
  };

  const handleConfirmAiItems = () => {
    if (!aiMeal || !aiResult) return;
    const validItems = (aiResult.items || []).filter((it) => (Number(it.grams) || 0) > 0 && it.nome);
    validItems.forEach((it, idx) => {
      onAddEntry && onAddEntry(aiMeal, {
        id: `${Date.now()}_ai_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        foodId: `ai_${idx}`,
        nome: it.nome,
        grams: Math.round(it.grams),
        isCooked: Boolean(it.isCooked),
        kcal: Math.round(it.kcal || 0),
        p: Math.round(it.p || 0),
        c: Math.round(it.c || 0),
        f: Math.round(it.f || 0),
      });
    });
    if (aiExtraEvoo > 0) {
      onAddEntry && onAddEntry(aiMeal, {
        id: `${Date.now()}_ai_evoo_${Math.random().toString(36).slice(2, 6)}`,
        foodId: 'olio_evo',
        nome: 'Olio extravergine d’oliva (EVO)',
        grams: aiExtraEvoo,
        isCooked: false,
        kcal: Math.round(aiExtraEvoo * 9),
        p: 0,
        c: 0,
        f: aiExtraEvoo,
      });
    }
    closeAiModal();
  };

  const intraConsumed = controlledPeriConsumed ? Boolean(controlledPeriConsumed.intra) : localIntraConsumed;
  const postConsumed = controlledPeriConsumed ? Boolean(controlledPeriConsumed.post) : localPostConsumed;
  const setIntraConsumed = (val) => {
    if (onTogglePeri) onTogglePeri('intra', val);
    else setLocalIntraConsumed(val);
  };
  const setPostConsumed = (val) => {
    if (onTogglePeri) onTogglePeri('post', val);
    else setLocalPostConsumed(val);
  };

  const baseIntraC = daily?.hasWorkout ? (daily?.intraC || 0) : 0;
  const isCustomIntraActive = allowCustomIntra && customIntraC !== null;
  const parsedCustomIntra = isCustomIntraActive
    ? (customIntraC === '' ? 0 : Math.max(0, Math.round(parseFloat(String(customIntraC).replace(',', '.')) || 0)))
    : baseIntraC;
  const intraC = isCustomIntraActive ? parsedCustomIntra : baseIntraC;
  const intraP = daily?.hasWorkout ? (daily?.intraP || 0) : 0;
  const intraF = daily?.hasWorkout ? (daily?.intraF || 0) : 0;
  const intraKcal = (intraC * 4) + (intraP * 4) + (intraF * 9);
  const intraDelta = intraC - baseIntraC;

  const postC = daily?.hasWorkout ? (daily?.postC || 0) : 0;
  const postP = daily?.hasWorkout ? (daily?.postP || 0) : 0;
  const postF = daily?.hasWorkout ? (daily?.postF || 0) : 0;
  const postKcal = (postC * 4) + (postP * 4) + (postF * 9);

  // Ricette espressamente segnate come mangiate ("Ho mangiato questa ricetta") -> sincronia 3 vie
  const todayRecipes = useMemo(() => {
    return consumedRecipes || {};
  }, [consumedRecipes]);

  // Calcolo totale macro consumati (Pasti + Intra Bici + Post-Workout se spuntati)
  const consumedTotals = useMemo(() => {
    let kcal = 0;
    let p = 0;
    let c = 0;
    let f = 0;

    // 1. Voci inserite manualmente nel diario
    Object.values(diaryEntries || {}).forEach((entries) => {
      (entries || []).forEach((entry) => {
        kcal += entry.kcal || 0;
        p += entry.p || 0;
        c += entry.c || 0;
        f += entry.f || 0;
      });
    });

    // 2. Voci spuntate da Componi Piatto
    Object.values(consumedPlateItems || {}).forEach((item) => {
      if (item && item.kcal) {
        kcal += item.kcal || 0;
        p += item.p || 0;
        c += item.c || 0;
        f += item.f || 0;
      }
    });

    // 3. Ricette segnate come mangiate dal Ricettario (sommate ai pasti del giorno)
    Object.values(todayRecipes).forEach((recipe) => {
      if (!recipe) return;
      kcal += recipe.kcal || 0;
      p += (recipe.totP !== undefined ? recipe.totP : (recipe.p !== undefined ? recipe.p : recipe.gP)) || 0;
      c += (recipe.totC !== undefined ? recipe.totC : (recipe.c !== undefined ? recipe.c : recipe.gC)) || 0;
      f += (recipe.totF !== undefined ? recipe.totF : (recipe.f !== undefined ? recipe.f : recipe.gF)) || 0;
    });

    // 4. Intra-Workout (Bici) & Post-Workout Recovery se spuntati
    if (intraConsumed && intraC > 0) {
      kcal += intraKcal;
      p += intraP;
      c += intraC;
      f += intraF;
    }
    if (postConsumed && (postC > 0 || postP > 0 || postF > 0)) {
      kcal += postKcal;
      p += postP;
      c += postC;
      f += postF;
    }

    return {
      kcal: Math.round(kcal),
      p: Math.round(p),
      c: Math.round(c),
      f: Math.round(f),
    };
  }, [diaryEntries, consumedPlateItems, todayRecipes, intraConsumed, postConsumed, intraC, intraP, intraF, intraKcal, postC, postP, postF, postKcal]);

  const baseTargetP = daily?.totP || 140;
  const baseTargetC = daily?.totC || 200;
  const baseTargetF = daily?.totF || 60;
  const baseTargetKcal = Math.round((baseTargetP * 4) + (baseTargetC * 4) + (baseTargetF * 9)) || daily?.kcalGiorno || 2000;
  const effectiveTargetAdjust = (allowCustomIntra && intraConsumed && intraDelta !== 0 && intraAdjustMode === 'duration_changed')
    ? intraDelta
    : 0;
  const targetP = baseTargetP;
  const targetC = Math.max(0, baseTargetC + effectiveTargetAdjust);
  const targetF = baseTargetF;
  const targetKcal = Math.max(0, baseTargetKcal + (effectiveTargetAdjust * 4));

  const remKcal = Math.max(0, targetKcal - consumedTotals.kcal);
  const remP = Math.max(0, targetP - consumedTotals.p);
  const remC = Math.max(0, targetC - consumedTotals.c);
  const remF = Math.max(0, targetF - consumedTotals.f);

  const searchResults = useMemo(() => {
    return filterPatientFoods(query, flt, customFoods);
  }, [query, flt, customFoods]);

  const selectFoodForMeal = (item) => {
    setSelectedFood(item);
    setIsCookedChoice(false);
    setShowCreateCustomFood(false);
    setCustomError('');
    const mTarget = daily?.mealTargets?.[activeMealSearch] || { c: 50, p: 30, f: 15 };
    const mEntries = diaryEntries[activeMealSearch] || [];
    const plateEntries = Object.values(consumedPlateItems || {}).filter((x) => x.meal === activeMealSearch);
    const curMacros = { c: 0, p: 0, f: 0 };
    mEntries.forEach((e) => { curMacros.c += e.c || 0; curMacros.p += e.p || 0; curMacros.f += e.f || 0; });
    plateEntries.forEach((e) => { curMacros.c += e.c || 0; curMacros.p += e.p || 0; curMacros.f += e.f || 0; });
    setGramsInput(String(suggestFoodGramsForTarget(item, mTarget, curMacros)));
  };

  const parsedCustomNum = (val) => {
    const n = parseFloat(String(val || '0').replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 10) / 10 : NaN;
  };

  const liveCustomC = Number.isFinite(parsedCustomNum(customC)) ? parsedCustomNum(customC) : 0;
  const liveCustomP = Number.isFinite(parsedCustomNum(customP)) ? parsedCustomNum(customP) : 0;
  const liveCustomF = Number.isFinite(parsedCustomNum(customF)) ? parsedCustomNum(customF) : 0;
  const liveCustomKcal = Math.round((liveCustomC * 4) + (liveCustomP * 4) + (liveCustomF * 9));

  const handleSaveCustomFood = () => {
    const trimmed = String(customName || '').trim();
    if (trimmed.length < 2) {
      setCustomError(lang === 'de' ? 'Bitte Lebensmittelname eingeben (min. 2 Zeichen).' : lang === 'fr' ? 'Entrez le nom de l’aliment (min. 2 lettres).' : lang === 'en' ? 'Enter food name (min 2 chars).' : 'Inserisci il nome dell’alimento (min. 2 caratteri).');
      return;
    }
    const cVal = customC === '' ? 0 : parsedCustomNum(customC);
    const pVal = customP === '' ? 0 : parsedCustomNum(customP);
    const fVal = customF === '' ? 0 : parsedCustomNum(customF);
    if (!Number.isFinite(cVal) || !Number.isFinite(pVal) || !Number.isFinite(fVal)) {
      setCustomError(lang === 'de' ? 'Ungültige Nährwerte eingegeben.' : lang === 'fr' ? 'Valeurs nutritionnelles non valides.' : lang === 'en' ? 'Invalid macro values.' : 'Inserisci valori numerici validi per i macro.');
      return;
    }
    if (cVal === 0 && pVal === 0 && fVal === 0) {
      setCustomError(lang === 'de' ? 'Mindestens einen Makronährstoff (> 0g) angeben.' : lang === 'fr' ? 'Saisissez au moins un macronutriment (> 0g).' : lang === 'en' ? 'Enter at least one macro (> 0g).' : 'Inserisci almeno un macronutriente (> 0g per 100g).');
      return;
    }
    if ((cVal + pVal + fVal) > 105) {
      setCustomError(lang === 'de' ? 'Die Summe K+E+F überschreitet 100g pro 100g Produkt.' : lang === 'fr' ? 'La somme C+P+L dépasse 100g pour 100g de produit.' : lang === 'en' ? 'Sum of C+P+F exceeds 100g per 100g.' : 'La somma C+P+G supera i 100g su 100g di prodotto.');
      return;
    }
    const cat = cVal >= pVal && cVal >= fVal ? 'C' : (pVal >= cVal && pVal >= fVal ? 'P' : 'F');
    const newFood = {
      id: `custom_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      nome: trimmed,
      cat,
      c: cVal,
      p: pVal,
      f: fVal,
      kcal: Math.round((cVal * 4) + (pVal * 4) + (fVal * 9)),
      isCustom: true,
    };
    onAddCustomFood && onAddCustomFood(newFood);
    setCustomName('');
    setCustomC('');
    setCustomP('');
    setCustomF('');
    setCustomError('');
    setShowCreateCustomFood(false);
    selectFoodForMeal(newFood);
  };

  const handleConfirmAdd = () => {
    if (!selectedFood || !activeMealSearch) return;
    const gNum = parseFloat(String(gramsInput).replace(',', '.')) || 100;
    const effectiveRawGrams = isCookedChoice && selectedFood.cookedRatio > 0
      ? Math.round(gNum / selectedFood.cookedRatio)
      : gNum;

    const entry = {
      id: `${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      foodId: selectedFood.id,
      nome: selectedFood.nome,
      grams: gNum,
      isCooked: isCookedChoice,
      kcal: Math.round(((selectedFood.kcal || 0) * effectiveRawGrams) / 100),
      p: Math.round(((selectedFood.p || 0) * effectiveRawGrams) / 100),
      c: Math.round(((selectedFood.c || 0) * effectiveRawGrams) / 100),
      f: Math.round(((selectedFood.f || 0) * effectiveRawGrams) / 100),
    };

    onAddEntry && onAddEntry(activeMealSearch, entry);
    setSelectedFood(null);
    setQuery('');
    setGramsInput('100');
    setIsCookedChoice(false);
    setActiveMealSearch(null);
  };

  return (
    <View style={{ marginBottom: 20 }}>
      {/* ─── INDICATORE VISUALE TARGET & REMAINING MACRO ─────────────────────── */}
      <View style={[s.card, { backgroundColor: '#0F172A', borderColor: '#1E293B', padding: 14, marginBottom: 16 }]}>
        {!hideMacros ? (
          <>
            <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 }}>
              🎯 {t.targetMacroLbl || 'Target Macro del Giorno'}
            </Text>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 12 }}>
              <View>
                <Text style={{ fontSize: 26, fontWeight: '900', color: '#A3E635' }}>
                  {remKcal} <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#CBD5E1' }}>kcal {t.remainingLbl || 'rimanenti'}</Text>
                </Text>
                <Text style={{ fontSize: 11, color: '#64748B' }}>
                  {lang === 'de' ? 'Aufgenommen:' : lang === 'fr' ? 'Consommées :' : lang === 'en' ? 'Consumed:' : 'Consumate:'} {consumedTotals.kcal} / {targetKcal} kcal
                </Text>
                {effectiveTargetAdjust !== 0 ? (
                  <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: effectiveTargetAdjust > 0 ? '#38BDF8' : '#FBBF24', marginTop: 3 }}>
                    ⏱️ {lang === 'de'
                      ? `Tagesziel angepasst (Trainingsdauer): ${effectiveTargetAdjust > 0 ? '+' : ''}${effectiveTargetAdjust}g K`
                      : lang === 'fr'
                      ? `Objectif ajusté (durée séance) : ${effectiveTargetAdjust > 0 ? '+' : ''}${effectiveTargetAdjust}g G`
                      : lang === 'en'
                      ? `Target adjusted (workout duration): ${effectiveTargetAdjust > 0 ? '+' : ''}${effectiveTargetAdjust}g C`
                      : `Target adattato (durata allenamento): ${effectiveTargetAdjust > 0 ? '+' : ''}${effectiveTargetAdjust}g C (${effectiveTargetAdjust > 0 ? '+' : ''}${effectiveTargetAdjust * 4} kcal)`}
                  </Text>
                ) : null}
              </View>
            </View>

            {/* 3 Colonne Macro */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {/* Proteine */}
              <View style={{ flex: 1, backgroundColor: '#1E293B', padding: 8, borderRadius: 8, borderWidth: 1, borderColor: '#334155' }}>
                <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#60A5FA', textTransform: 'uppercase' }}>{lang === 'de' ? 'Eiweiß' : lang === 'fr' ? 'Protéines' : lang === 'en' ? 'Protein' : 'Proteine'}</Text>
                <Text style={{ fontSize: 15, fontWeight: 'bold', color: '#FFFFFF', marginTop: 2 }}>{remP}g</Text>
                <Text style={{ fontSize: 9.5, color: '#94A3B8' }}>{lang === 'de' ? 'von' : lang === 'fr' ? 'sur' : lang === 'en' ? 'of' : 'su'} {targetP}g</Text>
              </View>

              {/* Carboidrati */}
              <View style={{ flex: 1, backgroundColor: '#1E293B', padding: 8, borderRadius: 8, borderWidth: 1, borderColor: '#334155' }}>
                <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#FBBF24', textTransform: 'uppercase' }}>{lang === 'de' ? 'Kohlenh.' : lang === 'fr' ? 'Glucides' : lang === 'en' ? 'Carbs' : 'Carbo'}</Text>
                <Text style={{ fontSize: 15, fontWeight: 'bold', color: '#FFFFFF', marginTop: 2 }}>{remC}g</Text>
                <Text style={{ fontSize: 9.5, color: '#94A3B8' }}>{lang === 'de' ? 'von' : lang === 'fr' ? 'sur' : lang === 'en' ? 'of' : 'su'} {targetC}g</Text>
              </View>

              {/* Grassi */}
              <View style={{ flex: 1, backgroundColor: '#1E293B', padding: 8, borderRadius: 8, borderWidth: 1, borderColor: '#334155' }}>
                <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#4ADE80', textTransform: 'uppercase' }}>{lang === 'de' ? 'Fette' : lang === 'fr' ? 'Lipides' : lang === 'en' ? 'Fat' : 'Grassi'}</Text>
                <Text style={{ fontSize: 15, fontWeight: 'bold', color: '#FFFFFF', marginTop: 2 }}>{remF}g</Text>
                <Text style={{ fontSize: 9.5, color: '#94A3B8' }}>{lang === 'de' ? 'von' : lang === 'fr' ? 'sur' : lang === 'en' ? 'of' : 'su'} {targetF}g</Text>
              </View>
            </View>
          </>
        ) : (
          <View>
            <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#A3E635', marginBottom: 4 }}>
              🎯 {lang === 'de' ? 'Tagesziel im Blick (ohne Zahlenstress)' : lang === 'fr' ? 'Objectif du jour (sans chiffres)' : lang === 'en' ? 'Daily Target Guide (number-free)' : 'Stato del tuo Target oggi (senza numeri)'}
            </Text>
            <Text style={{ fontSize: 11, color: '#CBD5E1', marginBottom: 10 }}>
              {lang === 'de'
                ? 'Sieh auf einen Blick, was heute noch fehlt oder schon zu viel ist:'
                : lang === 'fr'
                ? 'Voyez d’un coup d’œil ce qui manque encore ou est en excès :'
                : lang === 'en'
                ? 'See at a glance what you still need or what is already too high today:'
                : 'Ecco a colpo d’occhio quali nutrienti mancano ancora o hai superato oggi:'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {[
                { key: 'P', label: lang === 'de' ? 'Eiweiß' : lang === 'fr' ? 'Protéines' : lang === 'en' ? 'Protein' : 'Proteine', ratio: targetP > 0 ? (consumedTotals.p / targetP) : 1 },
                { key: 'C', label: lang === 'de' ? 'Kohlenh.' : lang === 'fr' ? 'Glucides' : lang === 'en' ? 'Carbs' : 'Carbo', ratio: targetC > 0 ? (consumedTotals.c / targetC) : 1 },
                { key: 'F', label: lang === 'de' ? 'Fette' : lang === 'fr' ? 'Lipides' : lang === 'en' ? 'Fats' : 'Grassi', ratio: targetF > 0 ? (consumedTotals.f / targetF) : 1 },
              ].map((st) => {
                const isHigh = st.ratio > 1.12;
                const isOk = !isHigh && st.ratio >= 0.85;
                const badgeBg = isHigh ? '#7F1D1D' : isOk ? '#14532D' : '#1E293B';
                const badgeBorder = isHigh ? '#EF4444' : isOk ? '#22C55E' : '#F59E0B';
                const badgeCol = isHigh ? '#FCA5A5' : isOk ? '#86EFAC' : '#FCD34D';
                const statusTxt = isHigh
                  ? (lang === 'de' ? '🔴 Zu viel' : lang === 'fr' ? '🔴 En excès' : lang === 'en' ? '🔴 Too high' : '🔴 Troppi')
                  : isOk
                  ? (lang === 'de' ? '🟢 Im Ziel' : lang === 'fr' ? '🟢 Atteint' : lang === 'en' ? '🟢 On target' : '🟢 In target')
                  : (lang === 'de' ? '🟡 Fehlt' : lang === 'fr' ? '🟡 Manque' : lang === 'en' ? '🟡 Need more' : '🟡 Mancano');
                return (
                  <View key={st.key} style={{ flex: 1, backgroundColor: badgeBg, padding: 8, borderRadius: 8, borderWidth: 1, borderColor: badgeBorder, alignItems: 'center' }}>
                    <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#E2E8F0', textTransform: 'uppercase' }}>{st.label}</Text>
                    <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: badgeCol, marginTop: 3, textAlign: 'center' }}>{statusTxt}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {allowAiDiario ? (
          <TouchableOpacity
            onPress={() => {
              const defMeal = (diaryEntries?.Pranzo?.length || 0) > 0 && (diaryEntries?.Cena?.length || 0) === 0 ? 'Cena' : 'Pranzo';
              openAiModal(defMeal, 'restaurant');
            }}
            style={{
              marginTop: 10,
              backgroundColor: '#1E293B',
              borderWidth: 1,
              borderColor: '#38BDF8',
              borderRadius: 8,
              paddingVertical: 8,
              paddingHorizontal: 10,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#38BDF8' }}>
              🍽️ {lang === 'de'
                ? 'Im Restaurant: Was soll ich heute bestellen? (KI)'
                : lang === 'fr'
                ? 'Au restaurant : que commander selon mes macros ? (IA)'
                : lang === 'en'
                ? 'Eating out: What should I order today? (AI)'
                : 'Sono al ristorante: cosa ordino per i macro di oggi? (AI)'}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* ─── SPUNTA INTRA (BICI) & POST-WORKOUT IN DIARIO LIBERO ────────────── */}
      {(intraC > 0 || baseIntraC > 0 || postC > 0 || postP > 0 || allowCustomIntra) ? (
        <View style={[s.card, { backgroundColor: '#FFFBEB', borderColor: '#FCD34D', marginBottom: 14, padding: 10 }]}>
          <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#92400E', marginBottom: 6 }}>
            🚴 {lang === 'de' ? 'Trainingsernährung (im Tagesziel enthalten)' : lang === 'fr' ? 'Nutrition Entraînement (Incluse dans votre objectif)' : lang === 'en' ? 'Training Nutrition (Included in your daily target)' : 'Nutrizione Allenamento (Inclusa nel target giornata)'}:
          </Text>
          <View style={{ gap: 6 }}>
            {(intraC > 0 || baseIntraC > 0 || allowCustomIntra) ? (
              <View
                style={{
                  backgroundColor: intraConsumed ? '#DCFCE7' : '#FFFFFF',
                  borderWidth: 1,
                  borderColor: intraConsumed ? '#16A34A' : '#FDE68A',
                  borderRadius: 6,
                  padding: 8,
                }}
              >
                <TouchableOpacity
                  onPress={() => setIntraConsumed(!intraConsumed)}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>
                      {intraConsumed ? '☑️' : '⚪'} 🚴 {daily?.hasWorkout2 ? (daily?.intra1?.nome || (daily?.wo1Nome ? `Intra — ${daily.wo1Nome}` : (lang === 'de' ? 'Intra 1. Training' : lang === 'fr' ? 'Intra 1er Entraînement' : lang === 'en' ? 'Intra 1st Workout' : 'Intra 1° Allenamento'))) : (daily?.intraNome || (daily?.wo1Nome ? `Intra — ${daily.wo1Nome}` : (lang === 'de' ? 'Auf dem Rad (Flasche / Gel)' : lang === 'fr' ? 'À vélo (Gourde / Gel)' : lang === 'en' ? 'On Bike (Bottle / Gel)' : 'In Bici (Borraccia / Gel)')))}
                    </Text>
                    {daily?.hasWorkout2 && (daily?.intra2?.c > 0) ? (
                      <Text style={{ fontSize: 11, fontWeight: '600', color: '#92400E', marginTop: 2 }}>
                        + 🏃‍♂️ {daily?.intra2?.nome || (daily?.wo2Nome ? `Intra — ${daily.wo2Nome}` : (lang === 'de' ? 'Intra 2. Training' : lang === 'fr' ? 'Intra 2e Entraînement' : lang === 'en' ? 'Intra 2nd Workout' : 'Intra 2° Allenamento'))}: {daily.intra2.c}g {macroLetters(lang).c} ({daily.intra2.c * 4} kcal)
                      </Text>
                    ) : null}
                  </View>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#B45309' }}>
                    {daily?.hasWorkout2 && (daily?.intra2?.c > 0) ? `Tot ${intraC}g ${macroLetters(lang).c} • ${intraKcal} kcal` : `${intraC}g ${macroLetters(lang).c} • ${intraKcal} kcal`}
                  </Text>
                </TouchableOpacity>
                {allowCustomIntra ? (
                  <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#FDE68A' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#78350F' }}>
                        {lang === 'de' ? 'Tatsächliche Rad-Kohlenhydrate (g):' : lang === 'fr' ? 'Glucides réels (g):' : lang === 'en' ? 'Actual bike carbs (g):' : 'Carbo reali in bici (g):'}
                      </Text>
                      <TextInput
                        value={isCustomIntraActive ? String(customIntraC) : String(baseIntraC)}
                        onChangeText={(txt) => onChangeCustomIntra && onChangeCustomIntra(txt)}
                        keyboardType="numeric"
                        placeholder={String(baseIntraC)}
                        style={{
                          width: 64,
                          paddingHorizontal: 8,
                          paddingVertical: 4,
                          borderRadius: 6,
                          borderWidth: 1,
                          borderColor: '#D97706',
                          backgroundColor: '#FFFFFF',
                          fontSize: 12,
                          fontWeight: 'bold',
                          color: '#0F172A',
                          textAlign: 'center',
                        }}
                      />
                      {isCustomIntraActive ? (
                        <TouchableOpacity
                          onPress={() => onChangeCustomIntra && onChangeCustomIntra(null)}
                          style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: '#E2E8F0' }}
                        >
                          <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#334155' }}>
                            ↺ {lang === 'de' ? `Plan (${baseIntraC}g)` : lang === 'fr' ? `Plan (${baseIntraC}g)` : lang === 'en' ? `Plan (${baseIntraC}g)` : `Piano (${baseIntraC}g)`}
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                    {intraDelta !== 0 ? (
                      <View style={{ marginTop: 6 }}>
                        <Text style={{ fontSize: 10, color: intraDelta > 0 ? '#B45309' : '#0F766E', fontWeight: '600', marginBottom: 6 }}>
                          {lang === 'de'
                            ? `Abweichung vs. Plan (${baseIntraC}g): ${intraDelta > 0 ? '+' : ''}${intraDelta}g K (${intraDelta > 0 ? '+' : ''}${intraDelta * 4} kcal)`
                            : lang === 'fr'
                            ? `Écart vs plan (${baseIntraC}g): ${intraDelta > 0 ? '+' : ''}${intraDelta}g G (${intraDelta > 0 ? '+' : ''}${intraDelta * 4} kcal)`
                            : lang === 'en'
                            ? `Delta vs plan (${baseIntraC}g): ${intraDelta > 0 ? '+' : ''}${intraDelta}g C (${intraDelta > 0 ? '+' : ''}${intraDelta * 4} kcal)`
                            : `Differenza vs piano (${baseIntraC}g): ${intraDelta > 0 ? '+' : ''}${intraDelta}g C (${intraDelta > 0 ? '+' : ''}${intraDelta * 4} kcal)`}
                        </Text>
                        <View style={{ backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#F59E0B', borderRadius: 8, padding: 8 }}>
                          <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#92400E', marginBottom: 6 }}>
                            {intraDelta < 0
                              ? (lang === 'de'
                                  ? `⚠️ ${Math.abs(intraDelta)}g weniger auf dem Rad: Wie lief das Training?`
                                  : lang === 'fr'
                                  ? `⚠️ ${Math.abs(intraDelta)}g de moins sur le vélo : comment s’est passée la séance ?`
                                  : lang === 'en'
                                  ? `⚠️ ${Math.abs(intraDelta)}g less on the bike: how did the workout go?`
                                  : `⚠️ Hai assunto ${Math.abs(intraDelta)}g in meno in bici: com’è andato l’allenamento?`)
                              : (lang === 'de'
                                  ? `⚠️ +${intraDelta}g mehr auf dem Rad: Wie lief das Training?`
                                  : lang === 'fr'
                                  ? `⚠️ +${intraDelta}g de plus sur le vélo : comment s’est passée la séance ?`
                                  : lang === 'en'
                                  ? `⚠️ +${intraDelta}g more on the bike: how did the workout go?`
                                  : `⚠️ Hai assunto +${intraDelta}g in più in bici: com’è andato l’allenamento?`)}
                          </Text>
                          <View style={{ gap: 6 }}>
                            <TouchableOpacity
                              onPress={() => onChangeIntraAdjustMode && onChangeIntraAdjustMode('duration_changed')}
                              style={{
                                paddingVertical: 7,
                                paddingHorizontal: 10,
                                borderRadius: 6,
                                borderWidth: 1.5,
                                borderColor: intraAdjustMode === 'duration_changed' ? '#0F766E' : '#CBD5E1',
                                backgroundColor: intraAdjustMode === 'duration_changed' ? '#CCFBF1' : '#FFFFFF',
                              }}
                            >
                              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#0F172A' }}>
                                {intraAdjustMode === 'duration_changed' ? '☑️ ' : '⚪ '}
                                ⏱️ {intraDelta < 0
                                  ? (lang === 'de' ? 'Training verkürzt' : lang === 'fr' ? 'Séance raccourcie' : lang === 'en' ? 'Workout shortened' : 'Allenamento accorciato')
                                  : (lang === 'de' ? 'Training länger als geplant' : lang === 'fr' ? 'Séance plus longue que prévu' : lang === 'en' ? 'Workout longer than planned' : 'Allenamento più lungo del previsto')}
                              </Text>
                              <Text style={{ fontSize: 10, color: '#475569', marginTop: 1 }}>
                                {intraDelta < 0
                                  ? (lang === 'de'
                                      ? `Senkt das Tagesziel (-${Math.abs(intraDelta)}g): kein Ausgleich bei den Mahlzeiten nötig.`
                                      : lang === 'fr'
                                      ? `Réduit l’objectif du jour (-${Math.abs(intraDelta)}g) : pas à rattraper aux repas.`
                                      : lang === 'en'
                                      ? `Lowers daily target (-${Math.abs(intraDelta)}g): no extra needed at meals.`
                                      : `Riduce il target di oggi (-${Math.abs(intraDelta)}g): non li recuperi a cena/pasti.`)
                                  : (lang === 'de'
                                      ? `Erhöht das Tagesziel (+${intraDelta}g): spätere Mahlzeiten bleiben ungekürzt.`
                                      : lang === 'fr'
                                      ? `Ajoute +${intraDelta}g à l’objectif : ne réduit pas les repas suivants.`
                                      : lang === 'en'
                                      ? `Adds +${intraDelta}g to target: does not cut subsequent meals.`
                                      : `Aumenta il target (+${intraDelta}g): non togli carbo dai pasti successivi.`)}
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => onChangeIntraAdjustMode && onChangeIntraAdjustMode('same_duration')}
                              style={{
                                paddingVertical: 7,
                                paddingHorizontal: 10,
                                borderRadius: 6,
                                borderWidth: 1.5,
                                borderColor: intraAdjustMode === 'same_duration' ? '#B45309' : '#CBD5E1',
                                backgroundColor: intraAdjustMode === 'same_duration' ? '#FEF3C7' : '#FFFFFF',
                              }}
                            >
                              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#0F172A' }}>
                                {intraAdjustMode === 'same_duration' ? '☑️ ' : '⚪ '}
                                🚴 {intraDelta < 0
                                  ? (lang === 'de' ? 'Gleiche Dauer (weniger auf dem Rad gegessen)' : lang === 'fr' ? 'Durée identique (mangé moins sur le vélo)' : lang === 'en' ? 'Same duration (ate less on the bike)' : 'Durata uguale (mangiato meno in bici)')
                                  : (lang === 'de' ? 'Gleiche Dauer (mehr auf dem Rad gegessen)' : lang === 'fr' ? 'Durée identique (mangé plus sur le vélo)' : lang === 'en' ? 'Same duration (ate more on the bike)' : 'Durata uguale (mangiato di più in bici)')}
                              </Text>
                              <Text style={{ fontSize: 10, color: '#475569', marginTop: 1 }}>
                                {intraDelta < 0
                                  ? (lang === 'de'
                                      ? `Ziel unverändert: +${Math.abs(intraDelta)}g noch bei den Mahlzeiten verfügbar.`
                                      : lang === 'fr'
                                      ? `Objectif fixe : +${Math.abs(intraDelta)}g disponibles aux prochains repas.`
                                      : lang === 'en'
                                      ? `Target unchanged: +${Math.abs(intraDelta)}g available in meals.`
                                      : `Target fisso: ti restano +${Math.abs(intraDelta)}g da recuperare nei pasti.`)
                                  : (lang === 'de'
                                      ? `Ziel unverändert: ${intraDelta}g weniger für spätere Mahlzeiten.`
                                      : lang === 'fr'
                                      ? `Objectif fixe : -${intraDelta}g à déduire des prochains repas.`
                                      : lang === 'en'
                                      ? `Target unchanged: ${intraDelta}g less left for later meals.`
                                      : `Target fisso: scalati ${intraDelta}g dai pasti successivi.`)}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
            ) : null}
            {(postC > 0 || postP > 0 || postF > 0 || allowSelfRecovery) ? (
              <View>
                <TouchableOpacity
                  onPress={() => setPostConsumed(!postConsumed)}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    backgroundColor: postConsumed ? '#DCFCE7' : '#FFFFFF',
                    borderWidth: 1,
                    borderColor: postConsumed ? '#16A34A' : '#86EFAC',
                    borderRadius: 6,
                    padding: 8,
                  }}
                >
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>
                      {postConsumed ? '☑️' : '⚪'} 🥤 {daily?.hasWorkout2 ? (daily?.post1?.nome || (daily?.wo1Nome ? `Recovery — ${daily.wo1Nome}` : (lang === 'de' ? 'Recovery 1. Training' : lang === 'fr' ? 'Récupération 1re séance' : lang === 'en' ? 'Recovery 1st Workout' : 'Recovery 1° Allenamento'))) : (daily?.postNome || (daily?.wo1Nome ? `Recovery — ${daily.wo1Nome}` : (lang === 'de' ? 'Post-Workout-Recovery' : 'Recovery Post-Workout')))}
                    </Text>
                    {daily?.hasWorkout2 && ((daily?.post2?.c || 0) + (daily?.post2?.p || 0) + (daily?.post2?.f || 0) > 0) ? (
                      <Text style={{ fontSize: 11, fontWeight: '600', color: '#166534', marginTop: 2 }}>
                        + 🥤 {daily?.post2?.nome || (daily?.wo2Nome ? `Recovery — ${daily.wo2Nome}` : (lang === 'de' ? 'Recovery 2. Training' : lang === 'fr' ? 'Récupération 2e séance' : lang === 'en' ? 'Recovery 2nd Workout' : 'Recovery 2° Allenamento'))}: {daily.post2.c}{macroLetters(lang).c} • {daily.post2.p}{macroLetters(lang).p} • {daily.post2.f}{macroLetters(lang).f}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#15803D' }}>
                    {postC}{macroLetters(lang).c} • {postP}{macroLetters(lang).p} • {postF}{macroLetters(lang).f} • {postKcal} kcal
                  </Text>
                </TouchableOpacity>
                {allowSelfRecovery && onChangeCustomRecovery ? (
                  <View style={{ marginTop: 6, paddingHorizontal: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <TouchableOpacity onPress={() => setEditingDiaryRec(!editingDiaryRec)} activeOpacity={0.7}>
                        <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#15803D' }}>
                          {editingDiaryRec
                            ? (lang === 'de' ? '▴ Bearbeitung schließen' : lang === 'fr' ? '▴ Fermer modification' : lang === 'en' ? '▴ Close edit' : '▴ Chiudi modifica dosi')
                            : (customRecovery
                                ? (lang === 'de' ? '✏️ Mengen bearbeiten (angepasst)' : lang === 'fr' ? '✏️ Modifier doses (personnalisées)' : lang === 'en' ? '✏️ Edit doses (custom)' : '✏️ Modifica dosi (personalizzate)')
                                : (lang === 'de' ? '✏️ Recovery-Mengen bearbeiten' : lang === 'fr' ? '✏️ Modifier doses Recovery' : lang === 'en' ? '✏️ Edit Recovery doses' : '✏️ Modifica dosi Recovery'))}
                        </Text>
                      </TouchableOpacity>
                      {customRecovery ? (
                        <TouchableOpacity
                          onPress={() => onChangeCustomRecovery(null)}
                          style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: '#E2E8F0' }}
                        >
                          <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#334155' }}>
                            ↺ {lang === 'de' ? 'Plan' : lang === 'fr' ? 'Plan' : lang === 'en' ? 'Plan' : 'Piano'} ({daily?.basePostP || 0}{macroLetters(lang).p}/{daily?.basePostC || 0}{macroLetters(lang).c})
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                    {editingDiaryRec ? (
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                        {[
                          ['p', lang === 'de' ? 'Eiweiß (g)' : lang === 'fr' ? 'Protéines (g)' : lang === 'en' ? 'Protein (g)' : 'Proteine (g)', String(customRecovery?.p ?? daily?.postP ?? 0)],
                          ['c', lang === 'de' ? 'Kohlenh. (g)' : lang === 'fr' ? 'Glucides (g)' : lang === 'en' ? 'Carbs (g)' : 'Carbo (g)', String(customRecovery?.c ?? daily?.postC ?? 0)],
                          ['f', lang === 'de' ? 'Fette (g)' : lang === 'fr' ? 'Lipides (g)' : lang === 'en' ? 'Fat (g)' : 'Grassi (g)', String(customRecovery?.f ?? daily?.postF ?? 0)],
                        ].map(([field, lbl, val]) => (
                          <View key={field} style={{ flex: 1 }}>
                            <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#166534', marginBottom: 2 }}>{lbl}</Text>
                            <TextInput
                              nativeID={`diary-self-recovery-${field}`}
                              keyboardType="numeric"
                              value={val}
                              onChangeText={(txtVal) => {
                                const digits = String(txtVal).replace(/[^0-9]/g, '');
                                const maxV = field === 'p' ? 100 : field === 'c' ? 150 : 50;
                                const nextNum = digits === '' ? '' : String(Math.max(0, Math.min(maxV, parseInt(digits, 10) || 0)));
                                onChangeCustomRecovery({
                                  p: customRecovery?.p ?? String(daily?.postP ?? 0),
                                  c: customRecovery?.c ?? String(daily?.postC ?? 0),
                                  f: customRecovery?.f ?? String(daily?.postF ?? 0),
                                  [field]: nextNum,
                                });
                              }}
                              style={{
                                backgroundColor: '#FFFFFF',
                                borderWidth: 1,
                                borderColor: '#86EFAC',
                                borderRadius: 6,
                                paddingVertical: 4,
                                paddingHorizontal: 6,
                                fontSize: 12.5,
                                fontWeight: 'bold',
                                color: '#0F172A',
                                textAlign: 'center',
                              }}
                            />
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* ─── REGISTRAZIONE PASTI DEL GIORNO ─────────────────────────────────── */}
      {(M.getComponiMealsOrder ? M.getComponiMealsOrder(daily) : M.MEALS).map((m) => {
        const mealTarget = daily?.mealTargets?.[m] || { p: 30, c: 50, f: 15, isPeriWorkout: false };
        const mealTargetKcal = Math.round((mealTarget.c * 4) + (mealTarget.p * 4) + (mealTarget.f * 9));
        const isPeri = Boolean(mealTarget.isPeriWorkout);

        const entries = diaryEntries[m] || [];
        const plateConsumedForMeal = Object.values(consumedPlateItems || {}).filter((x) => x.meal === m);
        const recipeForMeal = todayRecipes[m];
        const isRecipeActive = Boolean(recipeForMeal);

        let mKcal = 0, mP = 0, mC = 0, mF = 0;
        entries.forEach((e) => { mKcal += e.kcal || 0; mP += e.p || 0; mC += e.c || 0; mF += e.f || 0; });
        plateConsumedForMeal.forEach((p) => { mKcal += p.kcal || 0; mP += p.p || 0; mC += p.c || 0; mF += p.f || 0; });
        if (isRecipeActive && recipeForMeal) {
          mKcal += recipeForMeal.kcal || 0;
          mP += (recipeForMeal.totP !== undefined ? recipeForMeal.totP : (recipeForMeal.p !== undefined ? recipeForMeal.p : recipeForMeal.gP)) || 0;
          mC += (recipeForMeal.totC !== undefined ? recipeForMeal.totC : (recipeForMeal.c !== undefined ? recipeForMeal.c : recipeForMeal.gC)) || 0;
          mF += (recipeForMeal.totF !== undefined ? recipeForMeal.totF : (recipeForMeal.f !== undefined ? recipeForMeal.f : recipeForMeal.gF)) || 0;
        }

        const checkOverMeal = hideMacros || m !== 'Cena';
        const isOverC = checkOverMeal && mealTarget.c > 0 && mC > Math.round(mealTarget.c * 1.12);
        const isOverP = checkOverMeal && mealTarget.p > 0 && mP > Math.round(mealTarget.p * 1.12);
        const isOverF = checkOverMeal && mealTarget.f > 0 && mF > Math.round(mealTarget.f * 1.12);
        const isOverKcal = checkOverMeal && mealTargetKcal > 0 && mKcal > Math.round(mealTargetKcal * 1.15);
        const isOverAny = isOverC || isOverP || isOverF || isOverKcal;
        const hasAnyFoodInMeal = entries.length > 0 || plateConsumedForMeal.length > 0 || isRecipeActive;
        const isLowProt = m !== 'Pre-nanna' && mealTarget.p >= 10 && hasAnyFoodInMeal && mP < Math.round(mealTarget.p * 0.75);
        const isLowCarbo = m !== 'Pre-nanna' && mealTarget.c >= 15 && hasAnyFoodInMeal && mC < Math.round(mealTarget.c * 0.75);
        const isLowFat = m !== 'Pre-nanna' && mealTarget.f >= 6 && hasAnyFoodInMeal && mF < Math.round(mealTarget.f * 0.75);
        const overParts = [];
        if (isOverC) overParts.push(hideMacros ? (lang === 'de' ? 'Kohlenhydrate' : lang === 'fr' ? 'Glucides' : lang === 'en' ? 'Carbs' : 'Carboidrati') : `+${Math.round(mC - mealTarget.c)}g ${lang === 'de' ? 'Kohlenh.' : lang === 'fr' ? 'glucides' : lang === 'en' ? 'carbs' : 'carbo'}`);
        if (isOverP) overParts.push(hideMacros ? (lang === 'de' ? 'Eiweiß' : lang === 'fr' ? 'Protéines' : lang === 'en' ? 'Protein' : 'Proteine') : `+${Math.round(mP - mealTarget.p)}g ${lang === 'de' ? 'Eiweiß' : lang === 'fr' ? 'prot.' : lang === 'en' ? 'protein' : 'prot'}`);
        if (isOverF) overParts.push(hideMacros ? (lang === 'de' ? 'Fette' : lang === 'fr' ? 'Lipides' : lang === 'en' ? 'Fats' : 'Grassi') : `+${Math.round(mF - mealTarget.f)}g ${lang === 'de' ? 'Fett' : lang === 'fr' ? 'lipides' : lang === 'en' ? 'fat' : 'grassi'}`);
        if (overParts.length === 0 && isOverKcal) overParts.push(hideMacros ? (lang === 'de' ? 'Gesamtmenge' : lang === 'fr' ? 'Quantité totale' : lang === 'en' ? 'Total portion' : 'Porzione totale') : `+${Math.round(mKcal - mealTargetKcal)} kcal`);

        const missingMealMacros = [];
        if (isLowProt) missingMealMacros.push(lang === 'de' ? 'Eiweiß' : lang === 'fr' ? 'Protéines' : lang === 'en' ? 'Protein' : 'Proteine');
        if (isLowCarbo) missingMealMacros.push(lang === 'de' ? 'Kohlenhydrate' : lang === 'fr' ? 'Glucides' : lang === 'en' ? 'Carbs' : 'Carboidrati');
        if (isLowFat) missingMealMacros.push(lang === 'de' ? 'Gesunde Fette' : lang === 'fr' ? 'Bons lipides' : lang === 'en' ? 'Healthy fats' : 'Grassi buoni');

        const lowProtMsg = hideMacros
          ? (missingMealMacros.length > 0
              ? (lang === 'de'
                  ? `🟡 Fehlt noch in dieser Mahlzeit: ${missingMealMacros.join(', ')}`
                  : lang === 'fr'
                  ? `🟡 Manque encore dans ce repas : ${missingMealMacros.join(', ')}`
                  : lang === 'en'
                  ? `🟡 Still missing in this meal: ${missingMealMacros.join(', ')}`
                  : `🟡 Manca ancora in questo pasto: ${missingMealMacros.join(', ')}`)
              : '')
          : isLowProt
          ? (lang === 'de'
              ? `🥩 Zu wenig Eiweiß in dieser Mahlzeit: ${Math.round(mP)}g von empfohlenen ${mealTarget.p}g (ergänze eine Proteinquelle für Muskelaufbau & Sättigung).`
              : lang === 'fr'
              ? `🥩 Protéines faibles sur ce repas : ${Math.round(mP)}g sur ${mealTarget.p}g conseillés (ajoutez une source protéique pour la satiété et l'équilibre).`
              : lang === 'en'
              ? `🥩 Low protein in this meal: ${Math.round(mP)}g out of ${mealTarget.p}g recommended (add a protein source for satiety & balance).`
              : `🥩 Proteine basse in questo pasto: hai assunto solo ${Math.round(mP)}g su ${mealTarget.p}g consigliati (aggiungi una fonte proteica per sazietà ed equilibrio).`)
          : '';
        const isCappedByDailyRem = (mKcal + remKcal) < mealTargetKcal;
        const effectiveMealCapKcal = isCappedByDailyRem ? Math.max(mKcal, mKcal + remKcal) : mealTargetKcal;
        const plannedToday = weekPlan?.[todayDayKey]?.[m] || null;

        return (
          <View key={m} style={[s.card, { marginBottom: 14, borderWidth: isPeri ? 2 : 1, borderColor: isPeri ? '#F59E0B' : '#E2E8F0' }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              <View style={{ flex: 1, minWidth: 140 }}>
                <Text style={[s.bold, { fontSize: 14.5 }]}>{(t.meals[m] || m).toUpperCase()}</Text>
                {!hideMacros ? (
                  <Text style={{ fontSize: 11, color: '#64748B', marginTop: 1 }}>
                    {lang === 'de' ? 'Mahlzeit-Budget:' : lang === 'fr' ? 'Budget repas :' : lang === 'en' ? 'Meal budget:' : 'Budget pasto:'} {mealTargetKcal} kcal • {macroLetters(lang).c} {mealTarget.c}g | {macroLetters(lang).p} {mealTarget.p}g | {macroLetters(lang).f} {mealTarget.f}g
                  </Text>
                ) : null}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                {allowAiDiario ? (
                  <>
                    <TouchableOpacity
                      onPress={() => openAiModal(m, 'photo')}
                      style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#93C5FD', paddingVertical: 6, paddingHorizontal: 8, borderRadius: 6 }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#1D4ED8' }}>
                        📷 {lang === 'de' ? 'Foto' : lang === 'fr' ? 'Photo' : lang === 'en' ? 'Photo' : 'Foto'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => openAiModal(m, 'voice')}
                      style={{ backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#6EE7B7', paddingVertical: 6, paddingHorizontal: 8, borderRadius: 6 }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#047857' }}>
                        🎙️ {lang === 'de' ? 'Sprache' : lang === 'fr' ? 'Dictée' : lang === 'en' ? 'Voice' : 'Detta'}
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : null}
                <TouchableOpacity
                  onPress={() => {
                    setActiveMealSearch(m);
                    setQuery('');
                    setSelectedFood(null);
                    setShowCreateCustomFood(false);
                    setCustomError('');
                  }}
                  style={{ backgroundColor: '#0F172A', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 6 }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#FFFFFF' }}>+ {lang === 'de' ? 'Hinzufügen' : lang === 'fr' ? 'Ajouter aliment' : lang === 'en' ? 'Add food' : 'Aggiungi cibo'}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Banner Peri-Workout per Atleta (2g/kg) */}
            {isPeri ? (
              <View style={{ backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#F59E0B', borderRadius: 6, padding: 6, marginTop: 8 }}>
                <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#B45309', textAlign: 'center' }}>
                  {lang === 'de' ? `⚡ Peri-Workout-Mahlzeit (Strategisches Kohlenhydrat-Ziel ~2.0 g/kg: ${mealTarget.c}g)` : lang === 'fr' ? `⚡ Repas Péri-Workout (Objectif glucides stratégique ~2.0 g/kg: ${mealTarget.c}g)` : lang === 'en' ? `⚡ Peri-Workout Meal (Strategic carb target ~2.0 g/kg: ${mealTarget.c}g)` : `⚡ Pasto Peri-Workout (Target carboidrati strategico ~2.0 g/kg: ${mealTarget.c}g)`}
                </Text>
              </View>
            ) : null}

            {/* Riepilogo consumato nel pasto */}
            {!hideMacros ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#F8FAFC', paddingVertical: 5, paddingHorizontal: 8, borderRadius: 6, marginTop: 6 }}>
                <Text style={{ fontSize: 11, fontWeight: 'bold', color: isOverAny ? '#DC2626' : '#334155' }}>
                  {lang === 'de' ? 'Aufgenommen:' : lang === 'fr' ? 'Consommés :' : lang === 'en' ? 'Consumed:' : 'Consumati:'} {mKcal} / {effectiveMealCapKcal} kcal
                </Text>
                <Text style={{ fontSize: 11, fontWeight: '600', color: isOverAny ? '#DC2626' : '#475569' }}>
                  {macroLetters(lang).c}: {mC}/{mealTarget.c}g | {macroLetters(lang).p}: {mP}/{mealTarget.p}g | {macroLetters(lang).f}: {mF}/{mealTarget.f}g
                </Text>
              </View>
            ) : null}
            {!hideMacros && isCappedByDailyRem ? (
              <Text style={{ fontSize: 10.5, color: '#0369A1', fontWeight: '600', marginTop: 4 }}>
                {lang === 'de'
                  ? `ℹ️ An das heutige Restbudget angepasst (${remKcal} kcal übrig) — ursprüngliches Budget: ${mealTargetKcal} kcal.`
                  : lang === 'fr'
                  ? `ℹ️ Plafonné au reste du jour (${remKcal} kcal) — budget initial du repas : ${mealTargetKcal} kcal.`
                  : lang === 'en'
                  ? `ℹ️ Capped to today's remaining (${remKcal} kcal) — original meal budget: ${mealTargetKcal} kcal.`
                  : `ℹ️ Adattato al residuo di oggi (${remKcal} kcal rimanenti) — budget teorico pasto: ${mealTargetKcal} kcal.`}
              </Text>
            ) : null}

            {/* Avviso superamento budget pasto per proteggere la cena */}
            {isOverAny ? (
              <View style={{ backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FCA5A5', borderRadius: 6, padding: 6, marginTop: 6 }}>
                <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#B91C1C' }}>
                  {m === 'Cena'
                    ? (lang === 'de'
                        ? `🔴 Zu viel in dieser Mahlzeit: ${overParts.join(', ')}.`
                        : lang === 'fr'
                        ? `🔴 En excès dans ce repas : ${overParts.join(', ')}.`
                        : lang === 'en'
                        ? `🔴 Too high in this meal: ${overParts.join(', ')}.`
                        : `🔴 Troppi in questo pasto: ${overParts.join(', ')}.`)
                    : lang === 'de'
                    ? `⚠️ Diese Mahlzeit überschreitet das empfohlene Budget (${overParts.join(', ')}). Achte darauf, beim Abendessen nicht zu stark einsparen zu müssen!`
                    : lang === 'fr'
                    ? `⚠️ Ce repas dépasse le budget conseillé (${overParts.join(', ')}). Attention à ne pas trop réduire le dîner !`
                    : lang === 'en'
                    ? `⚠️ This meal exceeds recommended budget (${overParts.join(', ')}). Be careful not to take too many macros from dinner!`
                    : `⚠️ Questo pasto supera il budget consigliato (${overParts.join(', ')}). Attenzione a non togliere troppi macro alla cena!`}
                </Text>
                {lowProtMsg ? (
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#991B1B', marginTop: 4 }}>
                    {lowProtMsg}
                  </Text>
                ) : null}
              </View>
            ) : lowProtMsg ? (
              <View style={{ backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FCD34D', borderRadius: 6, padding: 6, marginTop: 6 }}>
                <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#92400E' }}>
                  {lowProtMsg}
                </Text>
              </View>
            ) : null}

            {/* Ricetta dal Ricettario / AI Frigo se segnata come mangiata */}
            {isRecipeActive ? (
              <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 8, marginTop: 8, marginBottom: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>
                      🥗 {recipeForMeal.title || trRecipeText(recipeForMeal, lang).title} <Text style={{ fontSize: 10.5, fontWeight: 'normal', color: '#15803D' }}>{lang === 'de' ? '(Rezept)' : lang === 'fr' ? '(Recette)' : lang === 'en' ? '(Recipe)' : '(dal Ricettario)'}</Text>
                    </Text>
                    {recipeForMeal.ingredientsLabel ? (
                      <Text style={{ fontSize: 10.5, color: '#15803D', marginTop: 1 }}>
                        {recipeForMeal.ingredientsLabel}
                      </Text>
                    ) : null}
                    {!hideMacros ? (
                      <Text style={{ fontSize: 10.5, color: '#166534', marginTop: 2 }}>
                        {Math.round(recipeForMeal.kcal || 0)} kcal • {macroLetters(lang).p} {Math.round(recipeForMeal.totP !== undefined ? recipeForMeal.totP : (recipeForMeal.p !== undefined ? recipeForMeal.p : recipeForMeal.gP) || 0)}g | {macroLetters(lang).c} {Math.round(recipeForMeal.totC !== undefined ? recipeForMeal.totC : (recipeForMeal.c !== undefined ? recipeForMeal.c : recipeForMeal.gC) || 0)}g | {macroLetters(lang).f} {Math.round(recipeForMeal.totF !== undefined ? recipeForMeal.totF : (recipeForMeal.f !== undefined ? recipeForMeal.f : recipeForMeal.gF) || 0)}g
                      </Text>
                    ) : null}
                  </View>
                  {onRemoveConsumedRecipe ? (
                    <TouchableOpacity onPress={() => onRemoveConsumedRecipe(m)}>
                      <Text style={{ color: '#EF4444', fontSize: 14, fontWeight: 'bold', padding: 4 }}>✕</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            ) : null}

            {/* Voci da Componi Piatto */}
            {plateConsumedForMeal.map((item) => (
              <View
                key={item.id}
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingVertical: 5,
                  paddingHorizontal: 8,
                  backgroundColor: '#DCFCE7',
                  borderRadius: 6,
                  marginTop: 6,
                }}
              >
                <View style={{ flex: 1, minWidth: 0, marginRight: 8 }}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: '#166534' }}>
                    🍽️ {trFood(item.nome, lang)} ({item.gCrudo}g {lang === 'de' ? 'roh' : lang === 'fr' ? 'cru' : lang === 'en' ? 'raw' : 'crudo'})
                  </Text>
                  {!hideMacros ? (
                    <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#15803D', marginTop: 1 }}>
                      {item.kcal} kcal | {macroLetters(lang).p} {item.p}g | {macroLetters(lang).c} {item.c}g | {macroLetters(lang).f} {item.f}g
                    </Text>
                  ) : null}
                </View>
                {onRemovePlateItem ? (
                  <TouchableOpacity onPress={() => onRemovePlateItem(m, item.id)}>
                    <Text style={{ color: '#EF4444', fontSize: 14, fontWeight: 'bold', padding: 4 }}>✕</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ))}

            {/* Voci registrate manualmente */}
            {entries.length === 0 && plateConsumedForMeal.length === 0 && !isRecipeActive ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                <Text style={{ fontSize: 11.5, color: '#94A3B8', fontStyle: 'italic' }}>
                  {lang === 'de'
                    ? `Noch nichts für ${(t.meals[m] || m)} eingetragen.`
                    : lang === 'fr'
                    ? `Aucun aliment enregistré pour ${(t.meals[m] || m).toLowerCase()}.`
                    : lang === 'en'
                    ? `No food logged for ${(t.meals[m] || m).toLowerCase()}.`
                    : `Nessun alimento registrato per ${m.toLowerCase()}.`}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  {plannedToday ? (
                    <TouchableOpacity
                      onPress={() => {
                        if (plannedToday.isCustomFree && Array.isArray(plannedToday.items)) {
                          plannedToday.items.forEach((pIt, idx) => {
                            onAddEntry && onAddEntry(m, {
                              id: `${Date.now()}_wp_${idx}_${Math.random().toString(36).substring(2, 6)}`,
                              foodId: pIt.foodId,
                              nome: pIt.nome,
                              grams: pIt.grams,
                              isCooked: Boolean(pIt.isCooked),
                              kcal: pIt.kcal || 0,
                              p: pIt.p || 0,
                              c: pIt.c || 0,
                              f: pIt.f || 0,
                            });
                          });
                        } else if (onLoadPlannedRecipe) {
                          onLoadPlannedRecipe(m, plannedToday);
                        }
                      }}
                      style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#166534' }}>
                        📅 {lang === 'de' ? 'Aus Wochenplan laden' : lang === 'fr' ? 'Charger du menu' : lang === 'en' ? 'Load from Menu' : 'Carica da Menù di oggi'}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  {(prevDiaryEntries?.[m] || []).length > 0 ? (
                    <TouchableOpacity
                      onPress={() => {
                        (prevDiaryEntries[m] || []).forEach((prevItem, pIdx) => {
                          onAddEntry && onAddEntry(m, {
                            ...prevItem,
                            id: `${Date.now()}_${pIdx}_${Math.random().toString(36).substring(2, 6)}`,
                          });
                        });
                      }}
                      style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#93C5FD', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#1D4ED8' }}>
                        📋 {lang === 'de' ? 'Vortag wiederholen' : lang === 'fr' ? 'Répéter jour préc.' : lang === 'en' ? 'Repeat prev. day' : 'Ripeti giorno prec.'} ({prevDiaryEntries[m].length})
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            ) : null}

            {entries.map((entry) => (
              <View
                key={entry.id}
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingVertical: 5,
                  paddingHorizontal: 8,
                  backgroundColor: '#F8FAFC',
                  borderRadius: 6,
                  marginTop: 6,
                  borderWidth: 1,
                  borderColor: '#E2E8F0',
                }}
              >
                <View style={{ flex: 1, minWidth: 0, marginRight: 8 }}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: '#0F172A' }}>
                    {trFood(entry.nome, lang)} ({entry.grams}g {entry.isCooked ? (lang === 'de' ? 'gegart' : lang === 'fr' ? 'cuit' : lang === 'en' ? 'cooked' : 'cotto') : (lang === 'de' ? 'roh' : lang === 'fr' ? 'cru' : lang === 'en' ? 'raw' : 'crudo')})
                  </Text>
                  {!hideMacros ? (
                    <Text style={{ fontSize: 10.5, color: '#64748B' }}>
                      {entry.kcal} kcal | {macroLetters(lang).p} {entry.p}g | {macroLetters(lang).c} {entry.c}g | {macroLetters(lang).f} {entry.f}g
                    </Text>
                  ) : null}
                </View>
                <TouchableOpacity onPress={() => onRemoveEntry && onRemoveEntry(m, entry.id)}>
                  <Text style={{ color: '#EF4444', fontSize: 14, fontWeight: 'bold', padding: 4 }}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        );
      })}

      {/* ─── SALVA L'INTERA GIORNATA NEL MENÙ DI OGGI (SOVRASCRIVE) ─────────────── */}
      {onSaveDayToMenu ? (() => {
        const hasAnyToday = M.MEALS.some((mk) =>
          (diaryEntries[mk] || []).length > 0 ||
          Object.values(consumedPlateItems || {}).some((x) => x.meal === mk) ||
          Boolean(todayRecipes[mk])
        );
        if (!hasAnyToday) return null;
        return (
          <View style={{ marginBottom: 14 }}>
            <TouchableOpacity
              onPress={() => {
                const payload = {};
                M.MEALS.forEach((mk) => {
                  const mEntries = diaryEntries[mk] || [];
                  const mPlate = Object.values(consumedPlateItems || {}).filter((x) => x.meal === mk);
                  const mRec = todayRecipes[mk];
                  if (mRec && mEntries.length === 0 && mPlate.length === 0) {
                    payload[mk] = mRec;
                    return;
                  }
                  const combinedItems = [];
                  if (mRec) {
                    combinedItems.push({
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
                    combinedItems.push({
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
                    combinedItems.push({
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
                  if (combinedItems.length > 0) {
                    payload[mk] = {
                      id: `custom_${todayDayKey}_${mk}`,
                      m: mk,
                      isCustomFree: true,
                      n: combinedItems.map((x) => `${x.nome} ${x.grams}g`).join(' + '),
                      items: combinedItems,
                      kcal: combinedItems.reduce((a, b) => a + (b.kcal || 0), 0),
                      totC: combinedItems.reduce((a, b) => a + (b.c || 0), 0),
                      totP: combinedItems.reduce((a, b) => a + (b.p || 0), 0),
                      totF: combinedItems.reduce((a, b) => a + (b.f || 0), 0),
                    };
                  } else {
                    payload[mk] = null;
                  }
                });
                onSaveDayToMenu(payload);
                const dayLbl = trDayLabel(t.days?.[todayDayKey] || todayDayKey, lang);
                setSavedDayMenuMsg(
                  lang === 'de'
                    ? `✅ Tag im heutigen Wochenplan (${dayLbl}) gespeichert!`
                    : lang === 'fr'
                    ? `✅ Journée enregistrée dans le menu d'aujourd'hui (${dayLbl}) !`
                    : lang === 'en'
                    ? `✅ Day saved to today's Weekly Menu (${dayLbl})!`
                    : `✅ Giornata salvata nel Menù di oggi (${dayLbl})!`
                );
                setTimeout(() => setSavedDayMenuMsg(''), 3500);
              }}
              style={[s.btn, { backgroundColor: '#0F172A', marginTop: 2 }]}
            >
              <Text style={[s.btnTxt, { color: '#A3E635', fontSize: 13 }]}>
                💾 {lang === 'de' ? 'Heutigen Tag im Wochenplan speichern' : lang === 'fr' ? 'Enregistrer la journée dans le menu du jour' : lang === 'en' ? 'Save full day to today’s Weekly Menu' : 'Salva la giornata nel Menù di oggi'}
              </Text>
            </TouchableOpacity>
            {savedDayMenuMsg ? (
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534', textAlign: 'center', marginTop: 6 }}>
                {savedDayMenuMsg}
              </Text>
            ) : null}
          </View>
        );
      })() : null}

      {/* ─── MODALE DI RICERCA ALIMENTI CREA ─────────────────────────────────── */}
      {activeMealSearch ? (
        <Modal
          visible={true}
          transparent
          animationType="fade"
          onRequestClose={() => { setActiveMealSearch(null); setShowCreateCustomFood(false); setCustomError(''); }}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: 'rgba(0,0,0,0.6)',
              justifyContent: 'center',
              alignItems: 'center',
              padding: 16,
            }}
          >
            <View style={{ backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, width: '100%', maxWidth: 440, maxHeight: '90%' }}>
            <View style={s.rowBet}>
              <Text style={[s.bold, { fontSize: 15 }]}>{lang === 'de' ? 'Hinzufügen zu' : lang === 'fr' ? 'Ajouter à' : lang === 'en' ? 'Add to' : 'Aggiungi a'} {t.meals[activeMealSearch] || activeMealSearch}</Text>
              <TouchableOpacity onPress={() => { setActiveMealSearch(null); setShowCreateCustomFood(false); setCustomError(''); }}>
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#64748B' }}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Barra di ricerca */}
            {!showCreateCustomFood ? (
              <TextInput
                style={[s.tInp, { marginTop: 10, outlineStyle: 'none' }]}
                placeholder={t.searchFoodPh || "Cerca alimento (es. latte, muesli, avena, pollo)..."}
                value={query}
                onChangeText={setQuery}
                autoFocus
              />
            ) : null}

            {/* Pulsante Crea Alimento Personale */}
            {!selectedFood && !showCreateCustomFood ? (
              <TouchableOpacity
                onPress={() => {
                  setCustomName(query.trim());
                  setCustomC('');
                  setCustomP('');
                  setCustomF('');
                  setCustomError('');
                  setShowCreateCustomFood(true);
                }}
                style={{
                  marginTop: 6,
                  marginBottom: 8,
                  paddingVertical: 7,
                  paddingHorizontal: 10,
                  borderRadius: 8,
                  backgroundColor: '#EFF6FF',
                  borderWidth: 1,
                  borderColor: '#93C5FD',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1D4ED8' }}>
                  ➕ {lang === 'de' ? 'Eigenes Lebensmittel anlegen (pro 100g)' : lang === 'fr' ? 'Créer un aliment personnel (valeurs /100g)' : lang === 'en' ? 'Create personal food (per 100g)' : 'Crea alimento personale (valori su 100g)'}
                </Text>
              </TouchableOpacity>
            ) : null}

            {/* Form Creazione Alimento Personale */}
            {showCreateCustomFood && !selectedFood ? (
              <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 12, marginTop: 10 }}>
                <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A', marginBottom: 8 }}>
                  ⭐ {lang === 'de' ? 'Neues eigenes Lebensmittel (pro 100g)' : lang === 'fr' ? 'Nouvel aliment personnel (pour 100g)' : lang === 'en' ? 'New personal food (per 100g)' : 'Nuovo alimento personale (per 100g)'}
                </Text>
                {allowAiDiario ? (
                  <View style={{ marginBottom: 8 }}>
                    <TouchableOpacity
                      disabled={labelScanLoading}
                      onPress={handleScanLabelPhoto}
                      style={{
                        backgroundColor: labelScanLoading ? '#CBD5E1' : '#EFF6FF',
                        borderWidth: 1,
                        borderColor: '#60A5FA',
                        borderRadius: 8,
                        paddingVertical: 8,
                        paddingHorizontal: 10,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1D4ED8' }}>
                        {labelScanLoading
                          ? (lang === 'de' ? '⏳ Etikett wird gelesen...' : lang === 'fr' ? '⏳ Lecture de l’étiquette...' : lang === 'en' ? '⏳ Scanning label...' : '⏳ Lettura etichetta AI...')
                          : (lang === 'de' ? '📷 Nährwertetikett fotografieren (/100g)' : lang === 'fr' ? '📷 Scanner l’étiquette (/100g)' : lang === 'en' ? '📷 Scan nutrition label (/100g)' : '📷 Scansiona etichetta nutrizionale (AI /100g)')}
                      </Text>
                    </TouchableOpacity>
                    {labelScanMsg ? (
                      <Text style={{ fontSize: 11, fontWeight: '600', color: '#15803D', marginTop: 4 }}>{labelScanMsg}</Text>
                    ) : null}
                  </View>
                ) : null}
                <Text style={{ fontSize: 11, fontWeight: '600', color: '#475569', marginBottom: 3 }}>
                  {lang === 'de' ? 'Produktname' : lang === 'fr' ? 'Nom du produit' : lang === 'en' ? 'Product name' : 'Nome alimento / prodotto'}
                </Text>
                <TextInput
                  style={[s.inp, { marginBottom: 8, outlineStyle: 'none' }]}
                  placeholder={lang === 'de' ? 'z.B. Energieriegel, Gel...' : lang === 'fr' ? 'Ex. Barre énergétique...' : lang === 'en' ? 'E.g. Energy bar...' : 'Es. Barretta Enervit, Gel, Biscotto...'}
                  value={customName}
                  onChangeText={setCustomName}
                />
                <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#B45309', marginBottom: 2 }}>
                      {lang === 'de' ? 'Kohlenh. /100g' : lang === 'fr' ? 'Glucides /100g' : lang === 'en' ? 'Carbs /100g' : 'Carbo /100g'}
                    </Text>
                    <TextInput
                      style={[s.inp, { textAlign: 'center', outlineStyle: 'none' }]}
                      inputMode="decimal"
                      placeholder="0"
                      value={customC}
                      onChangeText={setCustomC}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#1D4ED8', marginBottom: 2 }}>
                      {lang === 'de' ? 'Eiweiß /100g' : lang === 'fr' ? 'Prot. /100g' : lang === 'en' ? 'Prot. /100g' : 'Prot. /100g'}
                    </Text>
                    <TextInput
                      style={[s.inp, { textAlign: 'center', outlineStyle: 'none' }]}
                      inputMode="decimal"
                      placeholder="0"
                      value={customP}
                      onChangeText={setCustomP}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#047857', marginBottom: 2 }}>
                      {lang === 'de' ? 'Fett /100g' : lang === 'fr' ? 'Lip. /100g' : lang === 'en' ? 'Fat /100g' : 'Grassi /100g'}
                    </Text>
                    <TextInput
                      style={[s.inp, { textAlign: 'center', outlineStyle: 'none' }]}
                      inputMode="decimal"
                      placeholder="0"
                      value={customF}
                      onChangeText={setCustomF}
                    />
                  </View>
                </View>
                <View style={{ backgroundColor: '#FEF3C7', padding: 6, borderRadius: 6, marginBottom: 8, alignItems: 'center' }}>
                  <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#92400E' }}>
                    {lang === 'de' ? 'Berechnete Energie:' : lang === 'fr' ? 'Énergie calculée :' : lang === 'en' ? 'Calculated energy:' : 'Energia calcolata:'} {liveCustomKcal} kcal / 100g
                  </Text>
                </View>
                {customError ? (
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#DC2626', marginBottom: 8 }}>
                    ⚠️ {customError}
                  </Text>
                ) : null}
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    onPress={() => { setShowCreateCustomFood(false); setCustomError(''); }}
                    style={{ flex: 1, paddingVertical: 10, borderRadius: 8, backgroundColor: '#E2E8F0', alignItems: 'center' }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155' }}>
                      {lang === 'de' ? 'Abbrechen' : lang === 'fr' ? 'Annuler' : lang === 'en' ? 'Cancel' : 'Annulla'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSaveCustomFood}
                    style={{ flex: 2, paddingVertical: 10, borderRadius: 8, backgroundColor: '#16A34A', alignItems: 'center' }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#FFFFFF' }}>
                      ✓ {lang === 'de' ? 'Speichern & nutzen' : lang === 'fr' ? 'Enregistrer et Utiliser' : lang === 'en' ? 'Save & Use' : 'Salva e Usa'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}

            {/* Lista rapida Alimenti Personali salvati (quando query < 2) */}
            {!showCreateCustomFood && !selectedFood && query.trim().length < 2 && (customFoods || []).length > 0 ? (
              <ScrollView style={{ maxHeight: 200, marginBottom: 10 }}>
                <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#1D4ED8', marginBottom: 4 }}>
                  ⭐ {lang === 'de' ? 'Deine gespeicherten Lebensmittel:' : lang === 'fr' ? 'Vos aliments personnels :' : lang === 'en' ? 'Your personal foods:' : 'I tuoi alimenti personali salvati:'}
                </Text>
                {customFoods.map((item) => (
                  <View
                    key={item.id}
                    style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 7, borderBottomWidth: 1, borderColor: '#F1F5F9' }}
                  >
                    <TouchableOpacity onPress={() => selectFoodForMeal(item)} style={{ flex: 1, marginRight: 8 }}>
                      <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#0F172A' }}>⭐ {item.nome}</Text>
                      <Text style={{ fontSize: 10.5, color: '#64748B' }}>
                        100g: {item.kcal} kcal | {macroLetters(lang).c} {item.c}g | {macroLetters(lang).p} {item.p}g | {macroLetters(lang).f} {item.f}g
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => onRemoveCustomFood && onRemoveCustomFood(item.id)}
                      style={{ paddingHorizontal: 6, paddingVertical: 4 }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#EF4444' }}>✕</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            ) : null}

            {/* Messaggio nessun risultato */}
            {!showCreateCustomFood && !selectedFood && query.trim().length >= 2 && searchResults.length === 0 ? (
              <Text style={{ fontSize: 12, color: '#64748B', fontStyle: 'italic', textAlign: 'center', paddingVertical: 12 }}>
                {lang === 'de'
                  ? 'Kein Lebensmittel gefunden. Tippe oben auf „Eigenes Lebensmittel anlegen“!'
                  : lang === 'fr'
                  ? 'Aucun aliment trouvé. Touchez "Créer un aliment personnel" ci-dessus !'
                  : lang === 'en'
                  ? 'No foods found. Tap "Create personal food" above!'
                  : 'Nessun alimento trovato nel database. Tocca "Crea alimento personale" qui sopra!'}
              </Text>
            ) : null}

            {/* Risultati ricerca */}
            {!showCreateCustomFood && searchResults.length > 0 && !selectedFood ? (
              <ScrollView style={{ maxHeight: 200, marginBottom: 10 }}>
                {searchResults.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => selectFoodForMeal(item)}
                    style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: '#F1F5F9' }}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#0F172A' }}>
                      {item.isCustom ? '⭐ ' : ''}{item.isCustom ? item.nome : trFood(item.nome, lang)}
                    </Text>
                    <Text style={{ fontSize: 10.5, color: '#64748B' }}>
                      100g: {item.kcal} kcal | {macroLetters(lang).c} {item.c}g | {macroLetters(lang).p} {item.p}g | {macroLetters(lang).f} {item.f}g
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : null}

            {/* Form Grammi se alimento selezionato */}
            {selectedFood ? (
              <View style={{ backgroundColor: '#F8FAFC', padding: 12, borderRadius: 8, marginTop: 6, marginBottom: 10 }}>
                <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A', marginBottom: 6 }}>
                  {selectedFood.isCustom ? selectedFood.nome : trFood(selectedFood.nome, lang)}
                </Text>

                {/* Scelta Crudo o Cotto */}
                {selectedFood.cookedRatio && selectedFood.cookedRatio !== 1.0 ? (
                  <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8 }}>
                    <TouchableOpacity
                      onPress={() => {
                        if (isCookedChoice) {
                          const curG = parseFloat(String(gramsInput).replace(',', '.'));
                          if (Number.isFinite(curG) && curG > 0 && selectedFood.cookedRatio > 0) {
                            setGramsInput(String(Math.round(curG / selectedFood.cookedRatio)));
                          }
                          setIsCookedChoice(false);
                        }
                      }}
                      style={[s.chip, !isCookedChoice && s.chipAct, { flex: 1, alignItems: 'center' }]}
                    >
                      <Text style={[s.cTxt, !isCookedChoice && s.cTxtAct]}>{lang === 'de' ? 'Rohgewicht' : lang === 'fr' ? 'Poids Cru' : lang === 'en' ? 'Raw Weight' : 'Peso a Crudo'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        if (!isCookedChoice) {
                          const curG = parseFloat(String(gramsInput).replace(',', '.'));
                          if (Number.isFinite(curG) && curG > 0 && selectedFood.cookedRatio > 0) {
                            setGramsInput(String(Math.round(curG * selectedFood.cookedRatio)));
                          }
                          setIsCookedChoice(true);
                        }
                      }}
                      style={[s.chip, isCookedChoice && s.chipAct, { flex: 1, alignItems: 'center' }]}
                    >
                      <Text style={[s.cTxt, isCookedChoice && s.cTxtAct]}>{lang === 'de' ? 'Gegart' : lang === 'fr' ? 'Poids Cuit' : lang === 'en' ? 'Cooked Weight' : 'Peso da Cotto'}</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#475569' }}>
                    {lang === 'de' ? 'Gramm zu verzehren:' : lang === 'fr' ? 'Grammes à consommer :' : lang === 'en' ? 'Grams to consume:' : 'Grammi da consumare:'}
                  </Text>
                  <Text style={{ fontSize: 10.5, color: '#0284C7', fontWeight: 'bold' }}>
                    {lang === 'de' ? `💡 Empfohlen: ${gramsInput}g` : lang === 'fr' ? `💡 Suggérés : ${gramsInput}g` : lang === 'en' ? `💡 Suggested: ${gramsInput}g` : `💡 Suggeriti: ${gramsInput}g`}
                  </Text>
                </View>
                <TextInput
                  style={[s.inp, { textAlign: 'center', marginBottom: 6, outlineStyle: 'none' }]}
                  inputMode="decimal"
                  value={gramsInput}
                  onChangeText={setGramsInput}
                />
                {(() => {
                  const gNum = parseFloat(String(gramsInput).replace(',', '.')) || 0;
                  const effRaw = isCookedChoice && selectedFood.cookedRatio > 0 ? (gNum / selectedFood.cookedRatio) : gNum;
                  const ml = macroLetters(lang);
                  const pvK = Math.round(((selectedFood.kcal || 0) * effRaw) / 100);
                  const pvC = Math.round(((selectedFood.c || 0) * effRaw) / 100);
                  const pvP = Math.round(((selectedFood.p || 0) * effRaw) / 100);
                  const pvF = Math.round(((selectedFood.f || 0) * effRaw) / 100);
                  return (
                    <Text style={{ fontSize: 11, color: '#475569', textAlign: 'center', marginBottom: 8, fontWeight: '600' }}>
                      {pvK} kcal • {ml.c}: {pvC}g • {ml.p}: {pvP}g • {ml.f}: {pvF}g
                      {isCookedChoice && selectedFood.cookedRatio > 0 ? ` (~${Math.round(effRaw)}g ${lang === 'de' ? 'roh' : lang === 'fr' ? 'cru' : lang === 'en' ? 'raw' : 'crudo'})` : ''}
                    </Text>
                  );
                })()}

                <TouchableOpacity
                  style={[s.btn, { backgroundColor: '#16A34A', marginTop: 0 }]}
                  onPress={handleConfirmAdd}
                >
                  <Text style={[s.btnTxt, { color: '#FFFFFF' }]}>✓ {lang === 'de' ? 'Bestätigen & hinzufügen' : lang === 'fr' ? 'Confirmer et Ajouter' : lang === 'en' ? 'Confirm and Add' : 'Conferma e Aggiungi'}</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>
      ) : null}

      {/* ─── MODALE AI: FOTO PIATTO & DETTA PASTO (SOLO DIARIO LIBERO) ─────── */}
      {allowAiDiario && aiMeal ? (
        <Modal
          visible={true}
          transparent
          animationType="fade"
          onRequestClose={closeAiModal}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: 'rgba(15,23,42,0.72)',
              justifyContent: 'center',
              alignItems: 'center',
              padding: 14,
            }}
          >
            <View style={{ backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, width: '100%', maxWidth: 460, maxHeight: '92%' }}>
              <View style={s.rowBet}>
                <Text style={[s.bold, { fontSize: 15, color: '#0F172A', flex: 1 }]}>
                  {aiMode === 'photo'
                    ? (lang === 'de' ? '📷 Gericht fotografieren (KI)' : lang === 'fr' ? '📷 Photo du plat (IA)' : lang === 'en' ? '📷 Dish Photo (AI)' : '📷 Foto piatto (AI)')
                    : aiMode === 'restaurant'
                    ? (lang === 'de' ? '🍽️ Restaurant-Berater (KI)' : lang === 'fr' ? '🍽️ Conseil Restaurant (IA)' : lang === 'en' ? '🍽️ Restaurant Advisor (AI)' : '🍽️ Cosa ordino al ristorante? (AI)')
                    : (lang === 'de' ? '🎙️ Mahlzeit diktieren (KI)' : lang === 'fr' ? '🎙️ Dicter le repas (IA)' : lang === 'en' ? '🎙️ Voice / Dictate meal (AI)' : '🎙️ Detta pasto (AI)')}
                  {' • '}{t.meals[aiMeal] || aiMeal}
                </Text>
                <TouchableOpacity onPress={closeAiModal}>
                  <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#64748B', padding: 4 }}>✕</Text>
                </TouchableOpacity>
              </View>

              {/* Switch rapido Foto <-> Voce <-> Ristorante */}
              <View style={{ flexDirection: 'row', gap: 5, marginTop: 10, marginBottom: 10 }}>
                <TouchableOpacity
                  onPress={() => { stopMediaTracks(); setAiMode('photo'); setAiError(''); setAiResult(null); setRestaurantAdvice(null); }}
                  style={[s.chip, aiMode === 'photo' && s.chipAct, { flex: 1, alignItems: 'center', paddingHorizontal: 4 }]}
                >
                  <Text style={[s.cTxt, aiMode === 'photo' && s.cTxtAct, { fontSize: 11 }]}>
                    📷 {lang === 'de' ? 'Foto' : lang === 'fr' ? 'Photo' : lang === 'en' ? 'Photo' : 'Foto'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => { setAiMode('voice'); setAiError(''); setAiResult(null); setRestaurantAdvice(null); }}
                  style={[s.chip, aiMode === 'voice' && s.chipAct, { flex: 1, alignItems: 'center', paddingHorizontal: 4 }]}
                >
                  <Text style={[s.cTxt, aiMode === 'voice' && s.cTxtAct, { fontSize: 11 }]}>
                    🎙️ {lang === 'de' ? 'Sprache' : lang === 'fr' ? 'Voix' : lang === 'en' ? 'Voice' : 'Detta'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => { stopMediaTracks(); setAiMode('restaurant'); setAiError(''); setAiResult(null); setRestaurantAdvice(null); }}
                  style={[s.chip, aiMode === 'restaurant' && s.chipAct, { flex: 1, alignItems: 'center', paddingHorizontal: 4 }]}
                >
                  <Text style={[s.cTxt, aiMode === 'restaurant' && s.cTxtAct, { fontSize: 11 }]}>
                    🍽️ {lang === 'de' ? 'Menü' : lang === 'fr' ? 'Resto' : lang === 'en' ? 'Menu' : 'Ristorante'}
                  </Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={{ maxHeight: 480 }} showsVerticalScrollIndicator={false}>
                {/* ─── SEZIONE CATTURA (SE NON C'È ANCORA RISULTATO) ─── */}
                {!aiResult && !restaurantAdvice ? (
                  <View>
                    {aiMode === 'restaurant' ? (
                      <View>
                        {/* Budget residuo odierno + Pasto destinazione */}
                        <View style={{ backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#7DD3FC', borderRadius: 10, padding: 10, marginBottom: 10 }}>
                          <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#0369A1', marginBottom: 4 }}>
                            🎯 {lang === 'de' ? 'Verbleibende Makros heute:' : lang === 'fr' ? 'Vos macros restantes aujourd’hui :' : lang === 'en' ? 'Your remaining budget today:' : 'Residuo disponibile oggi:'} {remKcal} kcal • {macroLetters(lang).c} {remC}g | {macroLetters(lang).p} {remP}g | {macroLetters(lang).f} {remF}g
                          </Text>
                          <View style={{ flexDirection: 'row', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                            {M.MEALS.filter((x) => x !== 'Pre-nanna').map((mk) => (
                              <TouchableOpacity
                                key={mk}
                                onPress={() => setAiMeal(mk)}
                                style={[s.chip, aiMeal === mk && s.chipAct, { paddingVertical: 4, paddingHorizontal: 8 }]}
                              >
                                <Text style={[s.cTxt, aiMeal === mk && s.cTxtAct, { fontSize: 10.5 }]}>{t.meals[mk] || mk}</Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        </View>

                        {aiPhotoData?.previewUrl ? (
                          <TouchableOpacity
                            onPress={() => handlePickPhotoWeb(true)}
                            style={{
                              backgroundColor: '#EFF6FF',
                              borderWidth: 1.5,
                              borderStyle: 'dashed',
                              borderColor: '#0284C7',
                              borderRadius: 10,
                              padding: 12,
                              alignItems: 'center',
                              marginBottom: 10,
                            }}
                          >
                            <View style={{ alignItems: 'center', width: '100%' }}>
                              <Image source={{ uri: aiPhotoData.previewUrl }} style={{ width: '100%', height: 120, borderRadius: 8, marginBottom: 6 }} resizeMode="contain" />
                              <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#0369A1' }}>
                                🔄 {lang === 'de' ? 'Anderes Menü-Foto aufnehmen' : lang === 'fr' ? 'Reprendre photo du menu' : lang === 'en' ? 'Retake menu photo' : 'Scatta altra foto menù'}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        ) : (
                          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                            <TouchableOpacity
                              onPress={() => handlePickPhotoWeb(true)}
                              style={{
                                flex: 1.4,
                                backgroundColor: '#EFF6FF',
                                borderWidth: 1.5,
                                borderColor: '#0284C7',
                                borderRadius: 10,
                                padding: 12,
                                alignItems: 'center',
                              }}
                            >
                              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0369A1' }}>
                                📷 {lang === 'de' ? 'Speisekarte abfotografieren' : lang === 'fr' ? 'Photo du menu (caméra)' : lang === 'en' ? 'Take menu photo' : 'Scatta foto menù (opz.)'}
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => handlePickPhotoWeb(false)}
                              style={{
                                flex: 1,
                                backgroundColor: '#F8FAFC',
                                borderWidth: 1.5,
                                borderColor: '#94A3B8',
                                borderRadius: 10,
                                padding: 12,
                                alignItems: 'center',
                              }}
                            >
                              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155' }}>
                                🖼️ {lang === 'de' ? 'Galerie' : lang === 'fr' ? 'Galerie' : lang === 'en' ? 'Gallery' : 'Galleria'}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        )}

                        <TouchableOpacity
                          disabled={aiLoading}
                          onPress={handleToggleVoiceRecording}
                          style={{
                            backgroundColor: aiRecording ? '#DC2626' : '#047857',
                            borderRadius: 10,
                            paddingVertical: 10,
                            paddingHorizontal: 12,
                            alignItems: 'center',
                            marginBottom: 10,
                          }}
                        >
                          <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#FFFFFF' }}>
                            {aiRecording
                              ? (lang === 'de' ? '⏹️ Stoppen & empfehlen' : lang === 'fr' ? '⏹️ Arrêter & conseiller' : lang === 'en' ? '⏹️ Stop & get advice' : '⏹️ Ferma e chiedi consiglio')
                              : (lang === 'de' ? '🎙️ Gerichte vorlesen / diktieren' : lang === 'fr' ? '🎙️ Dicter des plats du menu' : lang === 'en' ? '🎙️ Dictate menu options' : '🎙️ Oppure detta a voce i piatti del menù')}
                          </Text>
                        </TouchableOpacity>

                        <TextInput
                          style={[s.inp, { minHeight: 58, textAlignVertical: 'top', marginBottom: 10, outlineStyle: 'none' }]}
                          multiline
                          placeholder={lang === 'de' ? 'Oder Gerichte eintippen (z.B. „Pizza, Tagliata, Lachs mit Gemüse...“)' : lang === 'fr' ? 'Ou écrivez les options (ex. "Pâtes, Pavé de saumon, Burger...")' : lang === 'en' ? 'Or type options (e.g. "Grilled salmon, chicken Caesar salad, pasta...")' : 'Oppure scrivi cosa c’è (es. "Ristorante pesce: spigola alla griglia, fritto misto, risotto...")'}
                          value={aiNote}
                          onChangeText={setAiNote}
                        />

                        <TouchableOpacity
                          disabled={(!aiPhotoData && !aiNote.trim()) || aiLoading || aiRecording}
                          onPress={() => runAiAnalysis({ mode: 'restaurant_menu', photoData: aiPhotoData, noteText: aiNote })}
                          style={[s.btn, { backgroundColor: (!aiPhotoData && !aiNote.trim()) || aiLoading || aiRecording ? '#94A3B8' : '#0284C7', marginTop: 0 }]}
                        >
                          <Text style={[s.btnTxt, { color: '#FFFFFF' }]}>
                            {aiLoading
                              ? (lang === 'de' ? '⏳ KI wählt aus...' : lang === 'fr' ? '⏳ Analyse IA...' : lang === 'en' ? '⏳ Finding best options...' : '⏳ AI sta scegliendo...')
                              : (lang === 'de' ? '✨ Beste Gerichte empfehlen' : lang === 'fr' ? '✨ Recommander quoi choisir' : lang === 'en' ? '✨ Recommend best dishes' : '✨ Consigliami cosa ordinare')}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : aiMode === 'photo' ? (
                      <View>
                        {/* Avviso chiaro sui limiti reali della foto */}
                        <View style={{ backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#F59E0B', borderRadius: 10, padding: 10, marginBottom: 10 }}>
                          <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#92400E', marginBottom: 3 }}>
                            ⚠️ {lang === 'de' ? 'Wichtige Hinweise zur Fotoanalyse' : lang === 'fr' ? 'Limites réelles de l’analyse photo' : lang === 'en' ? 'Real limits of photo analysis' : 'Limiti reali della foto al piatto'}
                          </Text>
                          <Text style={{ fontSize: 11, color: '#78350F', lineHeight: 16 }}>
                            {lang === 'de'
                              ? '• Portionsgrößen aus einem Foto können um ±20–35 % abweichen.\n• Versteckte Fette & Soßen (Olivenöl, Butter, Dressing, Zucker) sind nicht sichtbar.\n• Prüfe und korrigiere vor dem Speichern immer die Grammzahl.'
                              : lang === 'fr'
                              ? '• L’estimation visuelle des portions peut varier de ±20 à 35 %.\n• Les ajouts cachés (huile d’olive, beurre, sauces, sucre) ne se voient pas.\n• Vérifiez toujours les grammes avant d’ajouter au journal.'
                              : lang === 'en'
                              ? '• Visual portion estimates can vary by ±20–35%.\n• Hidden dressings (olive oil, butter, sauces, sugar) cannot be seen.\n• Always verify and adjust grams below before saving.'
                              : '• La stima visiva delle porzioni può avere uno scarto di ±20–35%.\n• Condimenti nascosti (olio EVO, burro, salse, zucchero) non si vedono in foto.\n• Controlla sempre i grammi prima di confermare nel diario.'}
                          </Text>
                        </View>

                        {aiPhotoData?.previewUrl ? (
                          <TouchableOpacity
                            onPress={() => handlePickPhotoWeb(true)}
                            style={{
                              backgroundColor: '#EFF6FF',
                              borderWidth: 1.5,
                              borderStyle: 'dashed',
                              borderColor: '#2563EB',
                              borderRadius: 10,
                              padding: 14,
                              alignItems: 'center',
                              marginBottom: 10,
                            }}
                          >
                            <View style={{ alignItems: 'center', width: '100%' }}>
                              <Image
                                source={{ uri: aiPhotoData.previewUrl }}
                                style={{ width: '100%', height: 160, borderRadius: 8, marginBottom: 8 }}
                                resizeMode="contain"
                              />
                              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#1D4ED8' }}>
                                🔄 {lang === 'de' ? 'Anderes Foto aufnehmen' : lang === 'fr' ? 'Prendre une autre photo' : lang === 'en' ? 'Retake photo' : 'Scatta un’altra foto'}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        ) : (
                          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                            <TouchableOpacity
                              onPress={() => handlePickPhotoWeb(true)}
                              style={{
                                flex: 1.4,
                                backgroundColor: '#EFF6FF',
                                borderWidth: 1.5,
                                borderColor: '#2563EB',
                                borderRadius: 10,
                                paddingVertical: 14,
                                paddingHorizontal: 10,
                                alignItems: 'center',
                              }}
                            >
                              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#1D4ED8' }}>
                                📷 {lang === 'de' ? 'Kamera öffnen' : lang === 'fr' ? 'Ouvrir caméra' : lang === 'en' ? 'Take photo' : 'Scatta Foto'}
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => handlePickPhotoWeb(false)}
                              style={{
                                flex: 1,
                                backgroundColor: '#F8FAFC',
                                borderWidth: 1.5,
                                borderColor: '#94A3B8',
                                borderRadius: 10,
                                paddingVertical: 14,
                                paddingHorizontal: 10,
                                alignItems: 'center',
                              }}
                            >
                              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#334155' }}>
                                🖼️ {lang === 'de' ? 'Galerie' : lang === 'fr' ? 'Galerie' : lang === 'en' ? 'Gallery' : 'Galleria'}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        )}

                        <Text style={{ fontSize: 11, fontWeight: '600', color: '#475569', marginBottom: 4 }}>
                          {lang === 'de' ? 'Optionale Angabe (z.B. „2 EL Öl, 100g roher Reis“):' : lang === 'fr' ? 'Précision optionnelle (ex. "1 c. à s. d’huile, 90g riz cru") :' : lang === 'en' ? 'Optional note (e.g. "1 tbsp olive oil, 100g pasta dry"):' : 'Nota opzionale (es. "1 cucchiaio olio, 100g pasta cruda"):'}
                        </Text>
                        <TextInput
                          style={[s.inp, { marginBottom: 10, outlineStyle: 'none' }]}
                          placeholder={lang === 'de' ? 'Öl, Soßen oder Gewicht angeben...' : lang === 'fr' ? 'Huile, sauce ou grammage connu...' : lang === 'en' ? 'Hidden oil, sauce or known weights...' : 'Condimenti o pesi noti (opzionale)...'}
                          value={aiNote}
                          onChangeText={setAiNote}
                        />

                        <TouchableOpacity
                          disabled={!aiPhotoData || aiLoading}
                          onPress={() => runAiAnalysis({ mode: 'photo', photoData: aiPhotoData, noteText: aiNote })}
                          style={[s.btn, { backgroundColor: !aiPhotoData || aiLoading ? '#94A3B8' : '#2563EB', marginTop: 0 }]}
                        >
                          <Text style={[s.btnTxt, { color: '#FFFFFF' }]}>
                            {aiLoading
                              ? (lang === 'de' ? '⏳ KI analysiert...' : lang === 'fr' ? '⏳ Analyse IA en cours...' : lang === 'en' ? '⏳ Analyzing...' : '⏳ Analisi AI in corso...')
                              : (lang === 'de' ? '✨ Foto analysieren' : lang === 'fr' ? '✨ Analyser la photo' : lang === 'en' ? '✨ Analyze photo' : '✨ Analizza foto con AI')}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View>
                        <View style={{ backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#6EE7B7', borderRadius: 10, padding: 10, marginBottom: 10 }}>
                          <Text style={{ fontSize: 11, color: '#065F46', lineHeight: 16 }}>
                            {lang === 'de'
                              ? '🎙️ Nenne einfach, was du gegessen hast (z.B. „120g Haferflocken, 200ml fettarme Milch, 1 Banane und 15g Mandeln“). Funktioniert auf DE, IT, EN und FR.'
                              : lang === 'fr'
                              ? '🎙️ Dictez ou écrivez simplement votre repas (ex. « 100g de riz basmati, 150g de poulet grillé et 1 cuillère d’huile »). Multilingue IT/EN/FR/DE.'
                              : lang === 'en'
                              ? '🎙️ Speak or type your meal naturally (e.g. "100g dry pasta, 150g chicken breast, 1 tbsp olive oil"). Works in IT / EN / FR / DE.'
                              : '🎙️ Descrivi il pasto a voce o scrivendo (es. "100g pasta al pomodoro, 150g pollo alla piastra, 1 cucchiaio di olio"). Funziona in IT, EN, FR e DE.'}
                          </Text>
                        </View>

                        <TouchableOpacity
                          disabled={aiLoading}
                          onPress={handleToggleVoiceRecording}
                          style={{
                            backgroundColor: aiRecording ? '#DC2626' : '#047857',
                            borderRadius: 10,
                            paddingVertical: 14,
                            paddingHorizontal: 12,
                            alignItems: 'center',
                            marginBottom: 12,
                          }}
                        >
                          <Text style={{ fontSize: 13.5, fontWeight: 'bold', color: '#FFFFFF' }}>
                            {aiRecording
                              ? (lang === 'de' ? '⏹️ Aufnahme stoppen & analysieren' : lang === 'fr' ? '⏹️ Arrêter & analyser' : lang === 'en' ? '⏹️ Stop & analyze' : '⏹️ Ferma e analizza')
                              : aiLoading
                              ? (lang === 'de' ? '⏳ Verarbeitung...' : lang === 'fr' ? '⏳ Analyse en cours...' : lang === 'en' ? '⏳ Analyzing...' : '⏳ Elaborazione AI...')
                              : (lang === 'de' ? '🎙️ Sprachaufnahme starten' : lang === 'fr' ? '🎙️ Démarrer l’enregistrement' : lang === 'en' ? '🎙️ Start voice recording' : '🎙️ Tocca per dettare pasto')}
                          </Text>
                        </TouchableOpacity>

                        <Text style={{ fontSize: 11, fontWeight: '600', color: '#475569', marginBottom: 4 }}>
                          {lang === 'de' ? 'Oder eintippen / Tastatur-Diktat nutzen:' : lang === 'fr' ? 'Ou écrivez / utilisez la dictée du clavier :' : lang === 'en' ? 'Or type / use keyboard dictation:' : 'Oppure scrivi / usa la dettatura della tastiera:'}
                        </Text>
                        <TextInput
                          style={[s.inp, { minHeight: 68, textAlignVertical: 'top', marginBottom: 10, outlineStyle: 'none' }]}
                          multiline
                          placeholder={lang === 'de' ? 'z.B. 2 Eier, 60g Vollkornbrot, 10g Butter...' : lang === 'fr' ? 'Ex. 2 œufs, 60g pain complet, 10g beurre...' : lang === 'en' ? 'E.g. 2 eggs, 60g toast, 1 banana...' : 'Es. 2 uova, 60g pane integrale, 1 cucchiaino olio...'}
                          value={aiNote}
                          onChangeText={setAiNote}
                        />

                        <TouchableOpacity
                          disabled={!aiNote.trim() || aiLoading || aiRecording}
                          onPress={() => runAiAnalysis({ mode: 'text', noteText: aiNote })}
                          style={[s.btn, { backgroundColor: !aiNote.trim() || aiLoading || aiRecording ? '#94A3B8' : '#0F172A', marginTop: 0 }]}
                        >
                          <Text style={[s.btnTxt, { color: '#FFFFFF' }]}>
                            {lang === 'de' ? '✨ Beschreibung analysieren' : lang === 'fr' ? '✨ Analyser le texte' : lang === 'en' ? '✨ Analyze description' : '✨ Analizza descrizione'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {aiError ? (
                      <View style={{ backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FCA5A5', borderRadius: 8, padding: 8, marginTop: 10 }}>
                        <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#B91C1C' }}>⚠️ {aiError}</Text>
                      </View>
                    ) : null}
                  </View>
                ) : restaurantAdvice ? (
                  <View>
                    {restaurantAdvice.summary ? (
                      <View style={{ backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#7DD3FC', borderRadius: 8, padding: 10, marginBottom: 10 }}>
                        <Text style={{ fontSize: 12, color: '#0369A1', fontWeight: '600', lineHeight: 17 }}>
                          💡 {restaurantAdvice.summary}
                        </Text>
                      </View>
                    ) : null}

                    {(restaurantAdvice.suggestions || []).map((sug, sIdx) => {
                      const sKcal = (sug.items || []).reduce((acc, x) => acc + (Number(x.kcal) || 0), 0);
                      const sC = Math.round((sug.items || []).reduce((acc, x) => acc + (Number(x.c) || 0), 0));
                      const sP = Math.round((sug.items || []).reduce((acc, x) => acc + (Number(x.p) || 0), 0));
                      const sF = Math.round((sug.items || []).reduce((acc, x) => acc + (Number(x.f) || 0), 0));
                      return (
                        <View key={`rsug_${sIdx}`} style={{ backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: sIdx === 0 ? '#16A34A' : '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10 }}>
                          <Text style={{ fontSize: 13.5, fontWeight: 'bold', color: '#0F172A' }}>
                            {sIdx === 0 ? '🏆 ' : `${sIdx + 1}. `}{sug.title}
                          </Text>
                          {sug.why ? (
                            <Text style={{ fontSize: 11.5, color: '#334155', marginTop: 4, lineHeight: 16 }}>
                              ✓ {sug.why}
                            </Text>
                          ) : null}
                          {sug.tip ? (
                            <Text style={{ fontSize: 11, color: '#0369A1', marginTop: 4, fontWeight: '600' }}>
                              💡 {sug.tip}
                            </Text>
                          ) : null}
                          <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#166534', marginTop: 6 }}>
                            ~{Math.round(sKcal)} kcal • {macroLetters(lang).c} {sC}g | {macroLetters(lang).p} {sP}g | {macroLetters(lang).f} {sF}g
                          </Text>
                          {(sug.items || []).length > 0 ? (
                            <TouchableOpacity
                              onPress={() => handlePickSuggestedDish(sug)}
                              style={{ marginTop: 8, backgroundColor: '#16A34A', borderRadius: 8, paddingVertical: 8, alignItems: 'center' }}
                            >
                              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#FFFFFF' }}>
                                + {lang === 'de' ? `In ${t.meals[aiMeal] || aiMeal} eintragen` : lang === 'fr' ? `Enregistrer (${t.meals[aiMeal] || aiMeal})` : lang === 'en' ? `Log into ${t.meals[aiMeal] || aiMeal}` : `Registra in ${t.meals[aiMeal] || aiMeal}`}
                              </Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                      );
                    })}

                    <TouchableOpacity
                      onPress={() => { setRestaurantAdvice(null); setAiError(''); }}
                      style={{ paddingVertical: 10, borderRadius: 8, backgroundColor: '#E2E8F0', alignItems: 'center', marginTop: 2 }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155' }}>
                        ↺ {lang === 'de' ? 'Andere Optionen fragen' : lang === 'fr' ? 'Demander d’autres plats' : lang === 'en' ? 'Ask different options' : 'Chiedi altre opzioni'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  /* ─── REVISIONE MODIFICABILE PRIMA DI SALVARE ─── */
                  <View>
                    {aiResult.dishTitle ? (
                      <Text style={{ fontSize: 13.5, fontWeight: 'bold', color: '#0F172A', marginBottom: 4 }}>
                        🍽️ {aiResult.dishTitle}
                      </Text>
                    ) : null}
                    {aiResult.transcript ? (
                      <Text style={{ fontSize: 11.5, color: '#334155', fontStyle: 'italic', marginBottom: 6 }}>
                        🗣️ "{aiResult.transcript}"
                      </Text>
                    ) : null}

                    {/* Avviso visibile anche in fase di revisione */}
                    <View style={{ backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#F59E0B', borderRadius: 8, padding: 8, marginBottom: 10 }}>
                      <Text style={{ fontSize: 11, color: '#92400E', fontWeight: '600' }}>
                        ⚠️ {aiResult.warning || (lang === 'de'
                          ? 'KI-Schätzung: Bitte Grammzahl prüfen und ggf. Olivenöl/Soßen ergänzen.'
                          : lang === 'fr'
                          ? 'Estimation IA : vérifiez les grammes et ajoutez l’huile/sauce si besoin.'
                          : lang === 'en'
                          ? 'AI estimate: verify grams and add hidden oil/dressings if needed.'
                          : 'Stima AI: controlla i grammi e aggiungi eventuale olio/condimento prima di salvare.')}
                      </Text>
                    </View>

                    {/* Elenco alimenti riconosciuti con grammi modificabili */}
                    {(aiResult.items || []).map((item, idx) => (
                      <View
                        key={item.id}
                        style={{
                          backgroundColor: '#F8FAFC',
                          borderWidth: 1,
                          borderColor: '#CBD5E1',
                          borderRadius: 8,
                          padding: 8,
                          marginBottom: 8,
                        }}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 6 }}>
                          <TextInput
                            value={item.nome}
                            onChangeText={(txt) => handleUpdateAiItemName(idx, txt)}
                            placeholder={lang === 'de' ? 'Name...' : lang === 'fr' ? 'Nom...' : lang === 'en' ? 'Food name...' : 'Nome alimento...'}
                            style={{
                              flex: 1,
                              backgroundColor: '#FFFFFF',
                              borderWidth: 1,
                              borderColor: '#CBD5E1',
                              borderRadius: 6,
                              paddingVertical: 4,
                              paddingHorizontal: 8,
                              fontSize: 12.5,
                              fontWeight: 'bold',
                              color: '#0F172A',
                            }}
                          />
                          <TouchableOpacity onPress={() => handleRemoveAiItem(idx)}>
                            <Text style={{ fontSize: 13.5, fontWeight: 'bold', color: '#EF4444', paddingHorizontal: 4 }}>✕</Text>
                          </TouchableOpacity>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <TextInput
                              value={item.gramsText}
                              onChangeText={(txt) => handleUpdateAiItemGrams(idx, txt)}
                              inputMode="decimal"
                              style={{
                                width: 64,
                                backgroundColor: '#FFFFFF',
                                borderWidth: 1,
                                borderColor: '#94A3B8',
                                borderRadius: 6,
                                paddingVertical: 4,
                                paddingHorizontal: 6,
                                textAlign: 'center',
                                fontSize: 12.5,
                                fontWeight: 'bold',
                                color: '#0F172A',
                              }}
                            />
                            <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#475569' }}>g</Text>
                          </View>
                          {!hideMacros ? (
                            <Text style={{ fontSize: 11, color: '#334155', fontWeight: '600', flex: 1, textAlign: 'right' }}>
                              {item.kcal} kcal | {macroLetters(lang).c} {item.c}g | {macroLetters(lang).p} {item.p}g | {macroLetters(lang).f} {item.f}g
                            </Text>
                          ) : null}
                        </View>
                        {onAddCustomFood ? (
                          <TouchableOpacity
                            disabled={Boolean(item.savedToCustom) || String(item.nome || '').trim().length < 2}
                            onPress={() => handleSaveAiItemToCustom(idx)}
                            style={{
                              marginTop: 6,
                              paddingVertical: 5,
                              paddingHorizontal: 8,
                              borderRadius: 6,
                              backgroundColor: item.savedToCustom ? '#DCFCE7' : '#EFF6FF',
                              borderWidth: 1,
                              borderColor: item.savedToCustom ? '#86EFAC' : '#BFDBFE',
                              alignSelf: 'flex-start',
                            }}
                          >
                            <Text style={{ fontSize: 11, fontWeight: 'bold', color: item.savedToCustom ? '#166534' : '#1D4ED8' }}>
                              {item.savedToCustom
                                ? (lang === 'de' ? '✅ In deinen Lebensmitteln gespeichert' : lang === 'fr' ? '✅ Enregistré dans vos aliments' : lang === 'en' ? '✅ Saved to personal foods' : '✅ Salvato nel database personale')
                                : (lang === 'de' ? '⭐ Unter diesem Namen speichern' : lang === 'fr' ? '⭐ Enregistrer avec ce nom' : lang === 'en' ? '⭐ Save to personal foods' : '⭐ Salva nel database personale con questo nome')}
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    ))}

                    {/* Aggiunta rapida Olio EVO nascosto */}
                    <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 8, marginBottom: 10 }}>
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#166534', marginBottom: 6 }}>
                        🫒 {lang === 'de' ? 'Verstecktes Olivenöl hinzufügen?' : lang === 'fr' ? 'Ajouter de l’huile d’olive cachée ?' : lang === 'en' ? 'Add hidden olive oil?' : 'Aggiungi olio EVO nascosto?'}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        {[0, 5, 10, 15].map((gEvo) => (
                          <TouchableOpacity
                            key={gEvo}
                            onPress={() => setAiExtraEvoo(gEvo)}
                            style={[s.chip, aiExtraEvoo === gEvo && s.chipAct, { flex: 1, alignItems: 'center', paddingVertical: 5 }]}
                          >
                            <Text style={[s.cTxt, aiExtraEvoo === gEvo && s.cTxtAct, { fontSize: 11 }]}>
                              {gEvo === 0 ? '0g' : `+${gEvo}g`}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>

                    {/* Totale anteprima */}
                    {(() => {
                      const totK = (aiResult.items || []).reduce((acc, x) => acc + (x.kcal || 0), 0) + Math.round(aiExtraEvoo * 9);
                      const totC = (aiResult.items || []).reduce((acc, x) => acc + (x.c || 0), 0);
                      const totP = (aiResult.items || []).reduce((acc, x) => acc + (x.p || 0), 0);
                      const totF = (aiResult.items || []).reduce((acc, x) => acc + (x.f || 0), 0) + aiExtraEvoo;
                      const ml = macroLetters(lang);
                      return (
                        <View style={{ backgroundColor: '#0F172A', borderRadius: 8, padding: 8, marginBottom: 10 }}>
                          <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#FFFFFF', textAlign: 'center' }}>
                            {lang === 'de' ? 'Gesamt:' : lang === 'fr' ? 'Total :' : lang === 'en' ? 'Total:' : 'Totale:'} {totK} kcal • {ml.c} {Math.round(totC)}g | {ml.p} {Math.round(totP)}g | {ml.f} {Math.round(totF)}g
                          </Text>
                          {typeof aiResult.remainingToday === 'number' ? (
                            <Text style={{ fontSize: 10, color: '#94A3B8', textAlign: 'center', marginTop: 2 }}>
                              {lang === 'de' ? `Verbleibende KI-Analysen heute: ${aiResult.remainingToday}` : lang === 'fr' ? `Analyses IA restantes aujourd’hui : ${aiResult.remainingToday}` : lang === 'en' ? `AI checks left today: ${aiResult.remainingToday}` : `Analisi AI rimaste oggi: ${aiResult.remainingToday}`}
                            </Text>
                          ) : null}
                        </View>
                      );
                    })()}

                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        onPress={() => { setAiResult(null); setAiError(''); setAiExtraEvoo(0); }}
                        style={{ flex: 1, paddingVertical: 11, borderRadius: 8, backgroundColor: '#E2E8F0', alignItems: 'center' }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155' }}>
                          ↺ {lang === 'de' ? 'Neu versuchen' : lang === 'fr' ? 'Réessayer' : lang === 'en' ? 'Retry' : 'Riprova'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        disabled={(aiResult.items || []).length === 0 && aiExtraEvoo === 0}
                        onPress={handleConfirmAiItems}
                        style={{ flex: 2, paddingVertical: 11, borderRadius: 8, backgroundColor: '#16A34A', alignItems: 'center' }}
                      >
                        <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#FFFFFF' }}>
                          ✓ {lang === 'de' ? 'Zum Essen hinzufügen' : lang === 'fr' ? 'Ajouter au repas' : lang === 'en' ? 'Add to meal' : 'Aggiungi al pasto'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}
