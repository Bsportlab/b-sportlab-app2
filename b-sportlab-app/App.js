import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Image,
  Linking,
  Modal,
  Platform,
} from 'react-native';
import { ALL_RECIPES as RECIPES } from './ricette';
import { s } from './stile';
import * as M from './motore';
import {
  getPaziente,
  savePaziente,
  salvaPesoPaziente,
  eliminaPesoPaziente,
  salvaDiarioPaziente,
  salvaAlimentiPersonali,
  getPatientFoodPreferences,
  recordPatientFoodChoice,
  analizzaPastoAI,
  getStravaAuthUrl,
  exchangeStravaCode,
  getPatientStravaStatus,
  syncPatientStravaToday,
  disconnectPatientStrava,
  signInDoctor,
  signOutDoctor,
  restoreSession,
} from './supabase';
import { confirmAction, ConfirmModalContainer } from './confirm';
import AdminPanel from './admin';
import SchermataCodicePaziente from './SchermataCodicePaziente';
import { RecipeCard, WeightTab, PrefsTab, FavsTab, ShopTab, SupplementsPanel, PeriWorkoutCard, ProfileTab, ComponiPiattoView, DiarioLiberoView, TipsTab, pickAndCompressPhotoWeb } from './paziente_tabs';
import { TourGuidatoModal, getTourStorageKey } from './tour_guidato';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LANGS, UI, trDayLabel, macroLetters, trRecipeText } from './lingue';
import { ErrorBoundary } from './ErrorBoundary';

const WHATSAPP_PHONE = '393519246513';
const DEFAULT_WA_MESSAGE =
  'Ciao Federico Baldassarre, vorrei richiedere o recuperare il mio codice personale per B-sportlab.';

const LIME_ACCENT = '#A3E635';
const LIME_DARK = '#4D7C0F';
const LIME_TEXT = '#3F6212';
const BG_BLACK = '#050505';
const BG_WHITE = '#FFFFFF';
const TEXT_DARK = '#0F172A';
const TEXT_MUTED = '#475569';
const LOGIN_MUTED = '#94A3B8';
const BORDER_LIGHT = '#E2E8F0';
const LOGIN_BORDER = '#27272A';

export default function App() {
  const initialDay = M.DAYS[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1];

  const [lang, setLang] = useState('it');
  const [role, setRole] = useState(null);
  const [doctorPreview, setDoctorPreview] = useState(null);
  const [restoreAdminCur, setRestoreAdminCur] = useState(null);
  const [paziente, setPaziente] = useState(null);
  const [passInput, setPassInput] = useState(() => {
    if (typeof window !== 'undefined' && window.location && window.location.search) {
      try {
        const searchParams = new URLSearchParams(window.location.search);
        const stateParam = searchParams.get('state') || '';
        if (stateParam.startsWith('STRAVA_')) {
          return stateParam.slice(7).trim().toUpperCase();
        }
        const urlCode = searchParams.get('code') || searchParams.get('c') || searchParams.get('paziente') || searchParams.get('p');
        return urlCode ? urlCode.trim().toUpperCase() : '';
      } catch (e) {
        return '';
      }
    }
    return '';
  });
  const [passErr, setPassErr] = useState('');
  const [waMessage] = useState(DEFAULT_WA_MESSAGE);
  const [quizDone, setQuizDone] = useState(false);
  const [prepMode, setPrepMode] = useState('all');
  const [tab, setTab] = useState('calc');
  const [meal, setMeal] = useState('Colazione');
  const [mealKinds, setMealKinds] = useState({ Colazione: 'all', Merenda: 'all' });
  const [dayType, setDayType] = useState('ON');
  const [dayName, setDayName] = useState(initialDay);
  const [slot1, setSlot1] = useState('afternoon');
  const [slot2, setSlot2] = useState('none');
  const [athleteDayId, setAthleteDayId] = useState(null);
  const [fitnessWorkoutId, setFitnessWorkoutId] = useState(null);
  const [pesoOggi, setPesoOggi] = useState('');
  const [pesoMsg, setPesoMsg] = useState('');
  const [pantry, setPantry] = useState({ Colazione: '', Pranzo: '', Merenda: '', Cena: '' });
  const [results, setResults] = useState({ Colazione: [], Pranzo: [], Merenda: [], Cena: [] });
  const [flt, setFlt] = useState([]);
  const [season, setSeason] = useState('all');
  const [bad, setBad] = useState('');
  const [weekPlan, setWeekPlan] = useState({ Lun: {}, Mar: {}, Mer: {}, Gio: {}, Ven: {}, Sab: {}, Dom: {} });
  const [shopDay, setShopDay] = useState(initialDay);
  const [favs, setFavs] = useState([]);
const [consumedPlateItems, setConsumedPlateItems] = useState({});
const [customPlateGrams, setCustomPlateGrams] = useState({});
const [patientFoodPrefs, setPatientFoodPrefs] = useState({});
const recordedFoodChoicesRef = useRef(new Set());
const [skippedPlateMeals, setSkippedPlateMeals] = useState([]);
const [pickingFromShop, setPickingFromShop] = useState(false);
const [consumedRecipes, setConsumedRecipes] = useState({});
const [diaryEntries, setDiaryEntries] = useState({ Colazione: [], 'Spuntino mattina': [], Pranzo: [], Merenda: [], Cena: [], 'Pre-nanna': [] });
const [pantryPhotoData, setPantryPhotoData] = useState(null);
const [pantryAiResults, setPantryAiResults] = useState({});
const [pantryAiLoading, setPantryAiLoading] = useState(false);
const [pantryAiErr, setPantryAiErr] = useState('');
const [periConsumed, setPeriConsumed] = useState({ intra: false, post: false });
const [customIntraC, setCustomIntraC] = useState(null);
const [intraAdjustMode, setIntraAdjustMode] = useState(null);
const [customAthleteKjMap, setCustomAthleteKjMap] = useState({});
const [customRecovery, setCustomRecovery] = useState(null);
const [selfFitnessWorkout, setSelfFitnessWorkout] = useState(null);
const [stravaStatus, setStravaStatus] = useState(null);
const [stravaLoading, setStravaLoading] = useState(false);
const [stravaErr, setStravaErr] = useState('');
const stravaCheckedKeyRef = useRef('');
const [showFitnessBuilder, setShowFitnessBuilder] = useState(false);
const [fitDraft, setFitDraft] = useState({ activity: 'cycling', durationMin: '60', intensity: 'leggera', slot: 'lunch', summary: '', transcript: '' });
const [fitAiText, setFitAiText] = useState('');
const [fitAiRecording, setFitAiRecording] = useState(false);
const [fitAiLoading, setFitAiLoading] = useState(false);
const [fitAiErr, setFitAiErr] = useState('');
const fitRecorderRef = useRef(null);
const fitStreamRef = useRef(null);
const fitChunksRef = useRef([]);
const [customFoods, setCustomFoods] = useState([]);
const dailyLogLoadedKeyRef = useRef(null);
const customFoodsLoadedKeyRef = useRef(null);
const selfKjLoadedKeyRef = useRef(null);
const selfRecoveryLoadedKeyRef = useRef(null);
const lastCloudDailyCoreRef = useRef(null);
const lastCloudDailyTargetRef = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [showTour, setShowTour] = useState(false);

  const getFitnessIntraCarbAdvice = (curLang) =>
    curLang === 'de'
      ? "🥤 Intra-Workout-Tipp (≥ 90' intensiv): Nimm 30–40 g Kohlenhydrate/Stunde während des Trainings zu dir (Gel, Drink oder Riegel). Werden nicht im Tagesziel gezählt."
      : curLang === 'fr'
      ? "🥤 Conseil intra-séance (≥ 90' intense) : consommez 30–40 g de glucides/heure pendant l'effort (gel, boisson, barre). Non comptabilisés dans les macros du jour."
      : curLang === 'en'
      ? "🥤 Intra-workout tip (≥ 90' intense): take 30–40 g of carbs/hour during your session (gels, drink mix, or bars). Not counted in daily macros."
      : "🥤 Consiglio in allenamento (≥ 90' intenso): assumi 30–40 g di carboidrati l'ora durante l'uscita (gel, borraccia o barrette). Non vengono contati nei macro giornalieri.";

  const t = UI[lang] || UI.it;
  const tRef = useRef(t);
  tRef.current = t;

  const langBar = useMemo(
    () => (
      <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center', marginBottom: 10 }}>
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
                borderColor: active ? LIME_DARK : BORDER_LIGHT,
                backgroundColor: active ? LIME_ACCENT : BG_WHITE,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: 'bold', color: active ? TEXT_DARK : TEXT_MUTED }}>
                {lbl}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    ),
    [lang]
  );

  const loginLangBar = useMemo(
    () => (
      <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'flex-end', marginBottom: 16 }}>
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
                borderColor: active ? LIME_ACCENT : LOGIN_BORDER,
                backgroundColor: active ? LIME_ACCENT : BG_BLACK,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: active ? BG_BLACK : LOGIN_MUTED }}>
                {lbl}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    ),
    [lang]
  );

  const syncPaziente = useCallback(async (code) => {
    try {
      const data = await getPaziente(code);
      if (!data || !data.attivo) {
        setRole(null);
        setPassErr(tRef.current.loginErr);
      } else {
        setPaziente(data);
        setFlt(data.intolleranze || []);
        if (data.piano_dati?.bad) setBad(data.piano_dati.bad);
        setSeason(data.stagione || 'all');
        if (data.piano_dati?.lingua) setLang(data.piano_dati.lingua);
        setRole('patient');
        setDayType('ON');
        setFitnessWorkoutId(null);
        setAthleteDayId(null);
        setSlot2('none');
        setQuizDone(false);
        setPassErr('');
      }
    } catch (e) {
      setPassErr(tRef.current.connErr);
    }
  }, []);

  const openPatientFromDoctor = useCallback(async (patientOrCode, fromFormCur = null) => {
    try {
      let data = typeof patientOrCode === 'object' && patientOrCode ? patientOrCode : null;
      if (!data && typeof patientOrCode === 'string' && patientOrCode.trim()) {
        data = await getPaziente(patientOrCode.trim().toUpperCase());
      }
      if (!data) return;
      setDoctorPreview({ returnCur: fromFormCur || null });
      setPaziente(data);
      setFlt(data.intolleranze || []);
      if (data.piano_dati?.bad) setBad(data.piano_dati.bad);
      setSeason(data.stagione || 'all');
      if (data.piano_dati?.lingua) setLang(data.piano_dati.lingua);
      setTab('calc');
      setRole('patient');
      setDayType('ON');
      setFitnessWorkoutId(null);
      setAthleteDayId(null);
      setSlot2('none');
      setQuizDone(false);
      setPassErr('');
    } catch (e) {
      console.warn('Errore apertura anteprima paziente:', e);
    }
  }, []);

  const exitDoctorPreview = useCallback(() => {
    const retCur = doctorPreview?.returnCur || null;
    dailyLogLoadedKeyRef.current = null;
    customFoodsLoadedKeyRef.current = null;
    selfKjLoadedKeyRef.current = null;
    selfRecoveryLoadedKeyRef.current = null;
    lastCloudDailyCoreRef.current = null;
    setRestoreAdminCur(retCur);
    setDoctorPreview(null);
    setPaziente(null);
    setDayType('ON');
    setFitnessWorkoutId(null);
    setAthleteDayId(null);
    setSlot2('none');
    setQuizDone(false);
    setShowTour(false);
    setDiaryEntries({ Colazione: [], 'Spuntino mattina': [], Pranzo: [], Merenda: [], Cena: [], 'Pre-nanna': [] });
    setConsumedPlateItems({});
    setCustomPlateGrams({});
    setPatientFoodPrefs({});
    recordedFoodChoicesRef.current = new Set();
    setPeriConsumed({ intra: false, post: false });
    setCustomIntraC(null);
    setIntraAdjustMode(null);
    setCustomAthleteKjMap({});
    setCustomRecovery(null);
    setCustomFoods([]);
    setRole('doctor');
  }, [doctorPreview]);

  useEffect(() => {
    let active = true;
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    // Rileva eventuale codice paziente passato come parametro URL (?code=BS-101) o ritorno OAuth Strava (?state=STRAVA_BS-101&code=...)
    let urlCode = null;
    let stravaReturnCode = null;
    let stravaReturnPatient = null;
    if (typeof window !== 'undefined' && window.location && window.location.search) {
      try {
        const searchParams = new URLSearchParams(window.location.search);
        const stateParam = searchParams.get('state') || '';
        if (stateParam.startsWith('STRAVA_') && searchParams.get('code')) {
          stravaReturnCode = searchParams.get('code');
          stravaReturnPatient = stateParam.slice(7).trim().toUpperCase();
          window.history.replaceState({}, '', window.location.pathname);
        } else {
          urlCode = searchParams.get('code') || searchParams.get('c') || searchParams.get('paziente') || searchParams.get('p');
        }
      } catch (err) {
        // no-op
      }
    }

    Promise.all([M.loadLocal(), restoreSession()]).then(([d, session]) => {
      if (!active) return;
      if (d) {
        if (d.lang) setLang(d.lang);
        if (d.pantry) setPantry(d.pantry);
        if (d.bad) setBad(d.bad);
        if (d.weekPlan) setWeekPlan(d.weekPlan);
        if (d.favs) setFavs(d.favs);
      }
      if (stravaReturnCode && stravaReturnPatient) {
        syncPaziente(stravaReturnPatient).then(() => {
          setStravaLoading(true);
          exchangeStravaCode(stravaReturnPatient, stravaReturnCode)
            .then((res) => {
              if (!active) return;
              setStravaStatus(res);
              setQuizDone(true);
              setTab('profile');
            })
            .catch((e) => {
              if (!active) return;
              setStravaErr(e?.message || 'Errore Strava');
            })
            .finally(() => { if (active) setStravaLoading(false); });
        });
      } else if (session && !urlCode) {
        setRole('doctor');
      } else if (urlCode) {
        const cleanCode = urlCode.trim().toUpperCase();
        if (d?.savedCode && d.savedCode.trim().toUpperCase() === cleanCode) {
          syncPaziente(d.savedCode);
        } else {
          setPassInput(cleanCode);
          // Primo accesso tramite link ?code=XXX: precompila il codice nella barra;
          // una volta effettuato l'accesso, i riavvii successivi entrano direttamente.
        }
      } else if (d?.savedCode) {
        syncPaziente(d.savedCode);
      }
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [syncPaziente]);

  useEffect(() => {
    if (!loaded) return;

    setWeekPlan((prev) => M.cleanWeekPlanByFilters(prev, flt, bad));

    setResults((prev) => {
      const next = {};
      M.MEALS.forEach((m) => {
        next[m] = (prev[m] || []).filter((r) => M.isRecipeCompatible(r, flt, bad));
      });
      return next;
    });
  }, [flt, bad, loaded]);

  const savedCode = paziente?.codice || '';
  useEffect(() => {
    if (loaded && !doctorPreview) {
      M.saveLocal({ lang, savedCode, pantry, bad, weekPlan, favs });
    }
  }, [lang, savedCode, pantry, bad, weekPlan, favs, loaded, doctorPreview]);

  // ─── MEMORIZZAZIONE GIORNALIERA DIARIO LIBERO & COMPONI PIATTO ─────────
  const [todayIsoKey, setTodayIsoKey] = useState(() => M.formatIsoDate(new Date()));

  // ─── ALIMENTI PERSONALI PERSISTENTI DEL PAZIENTE ────────────────────────
  const activeCustomFoodsKey = (role === 'patient' && savedCode)
    ? `@bsportlab_custom_foods_${savedCode.trim().toUpperCase()}`
    : null;

  useEffect(() => {
    let active = true;
    if (!activeCustomFoodsKey) {
      customFoodsLoadedKeyRef.current = null;
      return () => { active = false; };
    }
    customFoodsLoadedKeyRef.current = null;
    AsyncStorage.getItem(activeCustomFoodsKey)
      .then((raw) => {
        if (!active) return;
        let localFoods = [];
        if (raw) {
          try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) localFoods = parsed;
          } catch (err) {
            console.warn('Errore parsing alimenti personali:', err);
          }
        }
        const cloudFoods = Array.isArray(pazienteRef.current?.alimenti_personali)
          ? pazienteRef.current.alimenti_personali
          : [];
        if (cloudFoods.length > 0) {
          const seen = new Set(cloudFoods.map((f) => f.id));
          const merged = [...cloudFoods, ...localFoods.filter((f) => f && f.id && !seen.has(f.id))];
          setCustomFoods(merged);
          customFoodsLoadedKeyRef.current = activeCustomFoodsKey;
          if (merged.length > cloudFoods.length && savedCode) {
            salvaAlimentiPersonali(savedCode, merged).catch(() => {});
          }
          return;
        }
        if (localFoods.length > 0) {
          setCustomFoods(localFoods);
          customFoodsLoadedKeyRef.current = activeCustomFoodsKey;
          if (savedCode) {
            salvaAlimentiPersonali(savedCode, localFoods).catch(() => {});
          }
          return;
        }
        setCustomFoods([]);
        customFoodsLoadedKeyRef.current = activeCustomFoodsKey;
      })
      .catch(() => {
        if (!active) return;
        customFoodsLoadedKeyRef.current = activeCustomFoodsKey;
      });
    return () => { active = false; };
  }, [activeCustomFoodsKey]);

  useEffect(() => {
    if (doctorPreview || !activeCustomFoodsKey || customFoodsLoadedKeyRef.current !== activeCustomFoodsKey) return;
    AsyncStorage.setItem(activeCustomFoodsKey, JSON.stringify(customFoods)).catch(() => {});
  }, [doctorPreview, activeCustomFoodsKey, customFoods]);

  // ─── MEMORIZZAZIONE kJ AUTONOMI PER ATLETA ────────────────────────────────
  const activeSelfKjKey = (role === 'patient' && savedCode)
    ? `@bsportlab_self_kj_${savedCode.trim().toUpperCase()}`
    : null;

  useEffect(() => {
    let active = true;
    if (!activeSelfKjKey) {
      selfKjLoadedKeyRef.current = null;
      return () => { active = false; };
    }
    selfKjLoadedKeyRef.current = null;
    AsyncStorage.getItem(activeSelfKjKey)
      .then((raw) => {
        if (!active) return;
        let localMap = {};
        if (raw) {
          try {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
              localMap = parsed;
            }
          } catch {}
        }
        const cloudWeek = pazienteRef.current?.diario_alimentare?.__self_kj_week;
        const cloudMap = (cloudWeek?.map && typeof cloudWeek.map === 'object' && !Array.isArray(cloudWeek.map))
          ? cloudWeek.map
          : {};
        if (Object.keys(localMap).length === 0 && Object.keys(cloudMap).length > 0) {
          setCustomAthleteKjMap(cloudMap);
        } else {
          setCustomAthleteKjMap(localMap);
        }
        selfKjLoadedKeyRef.current = activeSelfKjKey;
      })
      .catch(() => {
        if (!active) return;
        selfKjLoadedKeyRef.current = activeSelfKjKey;
      });
    return () => { active = false; };
  }, [activeSelfKjKey]);

  useEffect(() => {
    if (doctorPreview || !activeSelfKjKey || selfKjLoadedKeyRef.current !== activeSelfKjKey) return;
    AsyncStorage.setItem(activeSelfKjKey, JSON.stringify(customAthleteKjMap)).catch(() => {});
  }, [doctorPreview, activeSelfKjKey, customAthleteKjMap]);

  // ─── MEMORIZZAZIONE DOSI ABITUALI RECOVERY SHAKE (ATLETA AUTONOMO) ──────
  const activeSelfRecoveryKey = (role === 'patient' && savedCode)
    ? `@bsportlab_self_recovery_${savedCode.trim().toUpperCase()}`
    : null;

  useEffect(() => {
    let active = true;
    if (!activeSelfRecoveryKey) {
      selfRecoveryLoadedKeyRef.current = null;
      return () => { active = false; };
    }
    selfRecoveryLoadedKeyRef.current = null;
    AsyncStorage.getItem(activeSelfRecoveryKey)
      .then((raw) => {
        if (!active) return;
        if (raw) {
          try {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
              setCustomRecovery(parsed);
            } else {
              setCustomRecovery(null);
            }
          } catch {
            setCustomRecovery(null);
          }
        } else {
          setCustomRecovery(null);
        }
        selfRecoveryLoadedKeyRef.current = activeSelfRecoveryKey;
      })
      .catch(() => {
        if (!active) return;
        selfRecoveryLoadedKeyRef.current = activeSelfRecoveryKey;
      });
    return () => { active = false; };
  }, [activeSelfRecoveryKey]);

  useEffect(() => {
    if (doctorPreview || !activeSelfRecoveryKey || selfRecoveryLoadedKeyRef.current !== activeSelfRecoveryKey) return;
    if (customRecovery === null) {
      AsyncStorage.removeItem(activeSelfRecoveryKey).catch(() => {});
    } else {
      AsyncStorage.setItem(activeSelfRecoveryKey, JSON.stringify(customRecovery)).catch(() => {});
    }
  }, [doctorPreview, activeSelfRecoveryKey, customRecovery]);

  // ─── SINCRONIZZAZIONE AUTOMATICA SILENZIOSA (LATO PAZIENTE) ───
  const [silentUpdateMsg, setSilentUpdateMsg] = useState('');
  const lastSyncCheckRef = useRef(0);
  const isSyncingRef = useRef(false);
  const pazienteRef = useRef(paziente);
  pazienteRef.current = paziente;
  const langRef = useRef(lang);
  langRef.current = lang;

  const checkSilentUpdate = useCallback(async (isManual = false) => {
    if (doctorPreview || role !== 'patient' || !paziente?.codice) return;
    const code = paziente.codice;

    const now = Date.now();
    // Non eseguire verifiche di background più spesso di una volta ogni 15 secondi
    if (!isManual && now - lastSyncCheckRef.current < 15000) return;
    lastSyncCheckRef.current = now;

    if (isSyncingRef.current) return;
    isSyncingRef.current = true;

    try {
      const fresh = await getPaziente(code);
      if (!fresh) return;

      if (!fresh.attivo) {
        setRole(null);
        setPassErr(tRef.current.loginErr);
        return;
      }

      // Confronto deep serialized escludendo log/alimenti auto-salvati dal paziente
      const stripSelf = (obj) => {
        if (!obj || typeof obj !== 'object') return obj;
        const { diario_alimentare, alimenti_personali, ...rest } = obj;
        return rest;
      };
      const currentSer = JSON.stringify(stripSelf(pazienteRef.current));
      const freshSer = JSON.stringify(stripSelf(fresh));

      if (currentSer !== freshSer) {
        setPaziente(fresh);
        pazienteRef.current = fresh;

        if (fresh.piano_dati?.lingua && fresh.piano_dati.lingua !== langRef.current) {
          setLang(fresh.piano_dati.lingua);
        }
        if (fresh.intolleranze) {
          setFlt(fresh.intolleranze || []);
        }
        if (fresh.stagione) {
          setSeason(fresh.stagione || 'all');
        }

        const msg = tRef.current.planUpdatedToast || '✨ Programma aggiornato da Federico Baldassarre!';
        setSilentUpdateMsg(msg);
        setTimeout(() => setSilentUpdateMsg(''), 3500);
      } else if (isManual) {
        const msg = tRef.current.planUpToDateToast || '✅ Il tuo piano è già aggiornato all’ultima versione.';
        setSilentUpdateMsg(msg);
        setTimeout(() => setSilentUpdateMsg(''), 3000);
      }
    } catch (err) {
      if (isManual) {
        setSilentUpdateMsg(tRef.current.connErr || '⚠️ Errore di connessione');
        setTimeout(() => setSilentUpdateMsg(''), 3000);
      }
    } finally {
      isSyncingRef.current = false;
    }
  }, [role, paziente?.codice]);

  // Ascoltatore automatico:
  // 1. All’attivazione della pagina (sblocco schermo smartphone, ritorno da WhatsApp/altra app o cambio scheda browser)
  // 2. Controllo periodico silenzioso ogni 45 secondi a display acceso (incluso cambio giornata a mezzanotte)
  useEffect(() => {
    if (role !== 'patient' || !paziente?.codice) return;

    const handleDayRollover = () => {
      const now = new Date();
      const nowIso = M.formatIsoDate(now);
      if (nowIso !== todayIsoKey) {
        const nextItDay = M.DAYS[now.getDay() === 0 ? 6 : now.getDay() - 1];
        setTodayIsoKey(nowIso);
        setDayName(nextItDay);
        setShopDay(nextItDay);
        setAthleteDayId(null);
        stravaCheckedKeyRef.current = '';
        stravaAutoAppliedRef.current = '';
        if (!doctorPreview) {
          setSelfFitnessWorkout(null);
          setSkippedPlateMeals([]);
          setConsumedPlateItems({});
          setCustomPlateGrams({});
          setDiaryEntries({ Colazione: [], 'Spuntino mattina': [], Pranzo: [], Merenda: [], Cena: [], 'Pre-nanna': [] });
          setConsumedRecipes({});
          setPeriConsumed({ intra: false, post: false });
          setQuizDone(false);
        }
      }
    };

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        handleDayRollover();
        checkSilentUpdate(false);
      }
    };

    const handleFocus = () => {
      handleDayRollover();
      checkSilentUpdate(false);
    };

    const interval = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        handleDayRollover();
        checkSilentUpdate(false);
      }
    }, 45000);

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', handleFocus);
    }

    return () => {
      clearInterval(interval);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', handleFocus);
      }
    };
  }, [role, paziente?.codice, checkSilentUpdate, todayIsoKey, doctorPreview]);

  useEffect(() => {
    if (role === 'patient' && paziente?.codice) {
      AsyncStorage.getItem(getTourStorageKey(paziente.codice))
        .then((done) => {
          if (!done) {
            setShowTour(true);
          }
        })
        .catch(() => {});
    }
  }, [role, paziente?.codice]);

  const handleCodeSubmit = async (cleanCode) => {
    setPassInput(cleanCode);
    await syncPaziente(cleanCode);
  };

  const handleDoctorLogin = async (email, password) => {
    await signInDoctor(email, password);
    setRole('doctor');
    setPassErr('');
  };

  const handleSaveWeight = async () => {
    const raw = String(pesoOggi || '').trim().replace(',', '.');
    const val = parseFloat(raw);
    if (isNaN(val) || val < 30 || val > 250) {
      setPesoMsg('⚠️ Inserisci un peso valido (es. 71.5)');
      setTimeout(() => setPesoMsg(''), 3000);
      return;
    }
    const todayStr = new Date().toLocaleDateString('it-IT');
    const updatedPaz = {
      ...paziente,
      diario_peso: [...(paziente?.diario_peso || []).filter((x) => x.data !== todayStr), { data: todayStr, peso: val }],
    };
    setPaziente(updatedPaz);
    setPesoOggi('');
    setPesoMsg(t.weightSaved || '✅ Peso salvato!');
    setTimeout(() => setPesoMsg(''), 3000);
    try {
      if (!doctorPreview) {
        await salvaPesoPaziente(paziente.codice, val, todayStr);
      }
    } catch (e) {
      console.warn('Errore salvataggio peso:', e);
    }
  };

  const handleDeleteWeight = async (dataStr) => {
    if (!paziente) return;
    const updatedDiario = (paziente.diario_peso || []).filter((x) => x.data !== dataStr);
    const updatedPaz = {
      ...paziente,
      diario_peso: updatedDiario,
    };
    setPaziente(updatedPaz);
    try {
      if (!doctorPreview) {
        await eliminaPesoPaziente(paziente.codice, dataStr);
      }
    } catch (e) {
      console.warn('Errore eliminazione peso:', e);
    }
  };

  const handleLogout = () => {
    if (doctorPreview) {
      exitDoctorPreview();
      return;
    }
    confirmAction({
      title: t?.confirmLogoutTitle || 'Conferma uscita',
      message: t?.confirmLogoutMsg || 'Sei sicuro di voler uscire dal tuo piano?',
      confirmText: t?.confirmExitBtn || 'Esci',
      cancelText: t?.confirmCancelBtn || 'Annulla',
      isDestructive: true,
      onConfirm: () => {
        dailyLogLoadedKeyRef.current = null;
        customFoodsLoadedKeyRef.current = null;
        selfKjLoadedKeyRef.current = null;
        selfRecoveryLoadedKeyRef.current = null;
        lastCloudDailyCoreRef.current = null;
        setRole(null);
        setPaziente(null);
        setPassInput('');
        setDayType('ON');
        setFitnessWorkoutId(null);
        setAthleteDayId(null);
        setSlot2('none');
        setQuizDone(false);
        setShowTour(false);
        setDiaryEntries({ Colazione: [], 'Spuntino mattina': [], Pranzo: [], Merenda: [], Cena: [], 'Pre-nanna': [] });
        setConsumedPlateItems({});
        setCustomPlateGrams({});
        setPatientFoodPrefs({});
        recordedFoodChoicesRef.current = new Set();
        setPeriConsumed({ intra: false, post: false });
        setCustomIntraC(null);
        setIntraAdjustMode(null);
        setCustomAthleteKjMap({});
        setCustomRecovery(null);
        setCustomFoods([]);
      },
    });
  };

  const normPaz = useMemo(() => (paziente ? M.normalizePaziente(paziente) : null), [paziente]);
const isFixedMode = Boolean(normPaz?.modalita_uso && normPaz.modalita_uso !== 'LIBERA');
const [dietMode, setDietMode] = useState('PIATTO');

useEffect(() => {
  if (isFixedMode && normPaz?.modalita_uso) {
    setDietMode(normPaz.modalita_uso);
  }
}, [normPaz?.modalita_uso, isFixedMode]);

const handleAddDiaryEntry = (mealKey, entry) => {
  setDiaryEntries((prev) => ({
    ...prev,
    [mealKey]: [...(prev[mealKey] || []), entry],
  }));
};

const handleRemoveDiaryEntry = (mealKey, entryId) => {
  setDiaryEntries((prev) => ({
    ...prev,
    [mealKey]: (prev[mealKey] || []).filter((x) => x.id !== entryId),
  }));
};

const handleRemoveConsumedRecipe = (mealKey) => {
  setConsumedRecipes((prev) => {
    const next = { ...prev };
    delete next[mealKey];
    return next;
  });
};

const handleToggleConsumedRecipe = (recipeItem, mealKey) => {
  if (!recipeItem) return;
  const mKey = mealKey || recipeItem.m || meal;
  const normC = Number(recipeItem.totC ?? recipeItem.c ?? recipeItem.gC ?? 0) || 0;
  const normP = Number(recipeItem.totP ?? recipeItem.p ?? recipeItem.gP ?? 0) || 0;
  const normF = Number(recipeItem.totF ?? recipeItem.f ?? recipeItem.gF ?? 0) || 0;
  const normKcal = Math.round(Number(recipeItem.kcal) || ((normC * 4) + (normP * 4) + (normF * 9)));
  setConsumedRecipes((prev) => {
    if (prev?.[mKey]?.id === recipeItem.id) {
      const next = { ...prev };
      delete next[mKey];
      return next;
    }
    return {
      ...prev,
      [mKey]: {
        id: recipeItem.id,
        title: recipeItem.title || trRecipeText(recipeItem, lang)?.title || 'Ricetta',
        ingredientsLabel: recipeItem.ingredientsLabel || '',
        steps: recipeItem.steps || '',
        kcal: normKcal,
        totC: Math.round(normC * 10) / 10,
        totP: Math.round(normP * 10) / 10,
        totF: Math.round(normF * 10) / 10,
      },
    };
  });
};

const handlePickPantryPhoto = async (preferCamera = true) => {
  setPantryAiErr('');
  try {
    const pic = await pickAndCompressPhotoWeb(lang, 1200, 0.82, preferCamera);
    if (pic) setPantryPhotoData(pic);
  } catch (err) {
    setPantryAiErr(err?.message || 'Errore foto');
  }
};

const handleGeneratePantryRecipe = async (curMealTarget) => {
  if (!normPaz?.allow_ai_diario || pantryAiLoading) return;
  const txt = String(pantry[meal] || '').trim();
  if (!txt && !pantryPhotoData?.base64) {
    setPantryAiErr(
      lang === 'de' ? 'Bitte gib deine Zutaten ein oder mache ein Kühlschrank-Foto.'
      : lang === 'fr' ? 'Indiquez vos ingrédients ou prenez une photo du frigo.'
      : lang === 'en' ? 'Enter your ingredients or take a fridge photo first.'
      : 'Scrivi prima cosa hai in casa oppure scatta una foto al frigo.'
    );
    return;
  }
  if (!paziente?.codice) return;
  setPantryAiLoading(true);
  setPantryAiErr('');
  try {
    const tC = Math.round(curMealTarget?.c || 0);
    const tP = Math.round(curMealTarget?.p || 0);
    const tF = Math.round(curMealTarget?.f || 0);
    const tKcal = Math.round((tC * 4) + (tP * 4) + (tF * 9));
    const res = await analizzaPastoAI({
      codice: paziente.codice,
      mode: 'pantry_recipe',
      meal,
      text: txt || undefined,
      imageBase64: pantryPhotoData?.base64 || undefined,
      mimeType: pantryPhotoData?.mimeType || undefined,
      targets: { kcal: tKcal, c: tC, p: tP, f: tF },
      intolerances: { flt, bad: bad ? bad.split(',').map((x) => x.trim()).filter(Boolean) : [] },
      lang,
    });
    if (!res?.recipe) {
      throw new Error(
        lang === 'de' ? 'Kein passendes Rezept erstellt.'
        : lang === 'fr' ? 'Aucune recette générée.'
        : lang === 'en' ? 'Could not generate a recipe.'
        : 'Nessuna ricetta generata, riprova con altri ingredienti.'
      );
    }
    setPantryAiResults((prev) => ({
      ...prev,
      [meal]: {
        id: `ai_pantry_${meal}_${Date.now()}`,
        title: res.recipe.title,
        ingredientsLabel: res.recipe.ingredientsLabel,
        steps: res.recipe.steps,
        kcal: res.recipe.kcal,
        c: res.recipe.c,
        p: res.recipe.p,
        f: res.recipe.f,
        warning: res.recipe.warning || '',
        remainingToday: res.remainingToday,
      },
    }));
  } catch (err) {
    setPantryAiErr(err?.message || 'Errore AI');
  } finally {
    setPantryAiLoading(false);
  }
};

const handleTogglePeriConsumed = (field, val) => {
  setPeriConsumed((prev) => ({
    ...prev,
    [field]: val !== undefined ? Boolean(val) : !prev[field],
  }));
};

const handleChangeCustomIntra = (val) => {
  if (val === null) {
    setCustomIntraC(null);
    setIntraAdjustMode(null);
    return;
  }
  const clean = String(val).replace(/[^0-9.,]/g, '');
  setCustomIntraC(clean);
  const num = parseFloat(clean.replace(',', '.'));
  if (Number.isFinite(num) && num > 0) {
    setPeriConsumed((prev) => (prev.intra ? prev : { ...prev, intra: true }));
  }
};

const handleAddCustomFood = (foodObj) => {
  if (!foodObj || !foodObj.id) return;
  setCustomFoods((prev) => {
    const next = [foodObj, ...prev.filter((x) => x.id !== foodObj.id)];
    if (savedCode && !doctorPreview) {
      salvaAlimentiPersonali(savedCode, next).catch(() => {});
      setPaziente((p) => (p ? { ...p, alimenti_personali: next } : p));
    }
    return next;
  });
};

const handleRemoveCustomFood = (foodId) => {
  setCustomFoods((prev) => {
    const next = prev.filter((x) => x.id !== foodId);
    if (savedCode && !doctorPreview) {
      salvaAlimentiPersonali(savedCode, next).catch(() => {});
      setPaziente((p) => (p ? { ...p, alimenti_personali: next } : p));
    }
    return next;
  });
};
  const toIsoDateKey = (raw, fallbackIso = '') => {
    const s = String(raw || '').trim();
    const isoM = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoM) return `${isoM[1]}-${isoM[2]}-${isoM[3]}`;
    const dmyM = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
    if (dmyM) {
      return `${dmyM[3]}-${String(dmyM[2]).padStart(2, '0')}-${String(dmyM[1]).padStart(2, '0')}`;
    }
    return fallbackIso;
  };
  const todayDMY = useMemo(() => {
    const parts = String(todayIsoKey || '').split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return M.formatDateDMY(new Date());
  }, [todayIsoKey]);
  const athleteDays = useMemo(() => {
    const rawDays = normPaz?.piano_dati?.giorni_atleta || [];
    if (normPaz?.metodo !== 'ATLETA' || !normPaz?.allow_self_kj_atleta || rawDays.length === 0) {
      return rawDays;
    }
    return M.getSelfManagedAthleteWeek ? M.getSelfManagedAthleteWeek(rawDays) : rawDays;
  }, [normPaz]);

  // Sync cloud dei kJ settimanali inseriti dall'atleta in autogestione
  useEffect(() => {
    if (doctorPreview) return;
    if (!activeSelfKjKey || selfKjLoadedKeyRef.current !== activeSelfKjKey) return;
    if (!savedCode || normPaz?.metodo !== 'ATLETA' || !normPaz?.allow_self_kj_atleta) return;
    const timer = setTimeout(() => {
      const daysSummary = (athleteDays || []).map((g, idx) => {
        const k = g.id || g.data;
        const v = customAthleteKjMap[k];
        return {
          id: g.id || `ath_week_${idx + 1}`,
          data: g.data || '',
          nome: g.nome || '',
          kj: (v !== undefined && v !== '') ? Number(v) : null,
        };
      });
      salvaDiarioPaziente(savedCode, '__self_kj_week', {
        updatedAt: Date.now(),
        map: customAthleteKjMap,
        days: daysSummary,
      }).catch(() => {});
    }, 1000);
    return () => clearTimeout(timer);
  }, [activeSelfKjKey, customAthleteKjMap, savedCode, normPaz?.metodo, normPaz?.allow_self_kj_atleta, athleteDays]);

  const activeAthleteDay = useMemo(() => {
    if (normPaz?.metodo !== 'ATLETA' || athleteDays.length === 0) return null;
    if (athleteDayId) {
      const found = athleteDays.find((g) => g.id === athleteDayId);
      if (found) return found;
    }
    const matchToday = athleteDays.find((g) => g.data === todayDMY || g.data === todayIsoKey);
    if (matchToday) return matchToday;
    return athleteDays[0];
  }, [normPaz?.metodo, athleteDays, athleteDayId, todayDMY, todayIsoKey]);

  const activeLogIsoKey = useMemo(() => {
    if (normPaz?.metodo === 'ATLETA' && activeAthleteDay?.data) {
      return toIsoDateKey(activeAthleteDay.data, todayIsoKey);
    }
    return todayIsoKey;
  }, [normPaz?.metodo, activeAthleteDay?.data, todayIsoKey]);

  const isViewingDifferentDay = normPaz?.metodo === 'ATLETA' && activeLogIsoKey !== todayIsoKey;
  const hasTodayInAthleteDays = useMemo(() => {
    if (normPaz?.metodo !== 'ATLETA' || athleteDays.length === 0) return false;
    return athleteDays.some((g) => toIsoDateKey(g.data, '') === todayIsoKey);
  }, [normPaz?.metodo, athleteDays, todayIsoKey]);

  const prevDiaryEntries = useMemo(() => {
    const diaryMap = normPaz?.diario_alimentare || {};
    const prevKeys = Object.keys(diaryMap)
      .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && k < activeLogIsoKey)
      .sort((a, b) => b.localeCompare(a));
    for (const k of prevKeys) {
      const entries = diaryMap[k]?.diaryEntries;
      if (entries && Object.values(entries).some((arr) => Array.isArray(arr) && arr.length > 0)) {
        return entries;
      }
    }
    return {};
  }, [normPaz?.diario_alimentare, activeLogIsoKey]);

  // ─── PREFERENZE ALIMENTI PER PAZIENTE (PERSISTENTI TRA SCHEDE VIA patient_id) ───
  const activePatientPrefsId = (savedCode && (normPaz?.patient_id || savedCode))
    ? String(normPaz?.patient_id || savedCode).trim().toUpperCase()
    : null;
  const activeFoodPrefsStorageKey = (!doctorPreview && role === 'patient' && activePatientPrefsId)
    ? `@bsportlab_food_prefs_${activePatientPrefsId}`
    : null;

  useEffect(() => {
    let active = true;
    if (!activePatientPrefsId || !savedCode) {
      setPatientFoodPrefs({});
      return () => { active = false; };
    }
    const mergeFoodPrefsMaps = (a, b) => {
      const out = {};
      [a, b].forEach((src) => {
        if (!src || typeof src !== 'object') return;
        Object.keys(src).forEach((mealKey) => {
          const cats = src[mealKey];
          if (!cats || typeof cats !== 'object') return;
          if (!out[mealKey]) out[mealKey] = {};
          Object.keys(cats).forEach((catKey) => {
            const foods = cats[catKey];
            if (!foods || typeof foods !== 'object') return;
            if (!out[mealKey][catKey]) out[mealKey][catKey] = {};
            Object.keys(foods).forEach((fid) => {
              const cnt = Number(foods[fid]) || 0;
              if (cnt > 0) {
                out[mealKey][catKey][fid] = Math.max(Number(out[mealKey][catKey][fid]) || 0, cnt);
              }
            });
          });
        });
      });
      return out;
    };

    const localPromise = activeFoodPrefsStorageKey
      ? AsyncStorage.getItem(activeFoodPrefsStorageKey).then((raw) => {
          if (!raw) return {};
          try { return JSON.parse(raw) || {}; } catch (e) { return {}; }
        }).catch(() => ({}))
      : Promise.resolve({});
    const cloudPromise = getPatientFoodPreferences(savedCode).catch(() => ({}));

    Promise.all([localPromise, cloudPromise]).then(([localMap, cloudMap]) => {
      if (!active) return;
      const merged = mergeFoodPrefsMaps(localMap, cloudMap);
      setPatientFoodPrefs(merged);
      if (activeFoodPrefsStorageKey) {
        AsyncStorage.setItem(activeFoodPrefsStorageKey, JSON.stringify(merged)).catch(() => {});
      }
    });

    return () => { active = false; };
  }, [activePatientPrefsId, savedCode, activeFoodPrefsStorageKey, doctorPreview]);

  // ─── MEMORIZZAZIONE GIORNALIERA DIARIO LIBERO & COMPONI PIATTO (LEGATA ALLA DATA DEL GIORNO SELEZIONATO) ───
  const activeDailyLogKey = (!doctorPreview && role === 'patient' && savedCode)
    ? `@bsportlab_daily_log_${savedCode.trim().toUpperCase()}_${activeLogIsoKey}`
    : null;

  useEffect(() => {
    let active = true;
    const emptyDiary = { Colazione: [], 'Spuntino mattina': [], Pranzo: [], Merenda: [], Cena: [], 'Pre-nanna': [] };
    dailyLogLoadedKeyRef.current = null;
    setDiaryEntries(emptyDiary);
    setConsumedPlateItems({});
    setCustomPlateGrams({});
    setConsumedRecipes({});
    setSkippedPlateMeals([]);
    setPeriConsumed({ intra: false, post: false });
    setCustomIntraC(null);
    setIntraAdjustMode(null);
    setSelfFitnessWorkout(null);
    lastCloudDailyCoreRef.current = null;
    lastCloudDailyTargetRef.current = null;

    if (!activeDailyLogKey) {
      return () => { active = false; };
    }

    AsyncStorage.getItem(activeDailyLogKey)
      .then((raw) => {
        if (!active) return;
        let localParsed = null;
        if (raw) {
          try {
            localParsed = JSON.parse(raw);
          } catch (err) {
            console.warn('Errore parsing diario giornaliero:', err);
          }
        }
        const cloudLog = pazienteRef.current?.diario_alimentare?.[activeLogIsoKey] || null;
        const localTs = Number(localParsed?.updatedAt || 0);
        const cloudTs = Number(cloudLog?.updatedAt || 0);
        const chosen = (cloudLog && (!localParsed || cloudTs > localTs)) ? cloudLog : localParsed;

        if (chosen && typeof chosen === 'object') {
          const d = chosen.diaryEntries || {};
          const nextDiary = {
            Colazione: Array.isArray(d.Colazione) ? d.Colazione : [],
            'Spuntino mattina': Array.isArray(d['Spuntino mattina']) ? d['Spuntino mattina'] : [],
            Pranzo: Array.isArray(d.Pranzo) ? d.Pranzo : [],
            Merenda: Array.isArray(d.Merenda) ? d.Merenda : [],
            Cena: Array.isArray(d.Cena) ? d.Cena : [],
            'Pre-nanna': Array.isArray(d['Pre-nanna']) ? d['Pre-nanna'] : [],
          };
          const nextPlate = chosen.consumedPlateItems && typeof chosen.consumedPlateItems === 'object' ? chosen.consumedPlateItems : {};
          const nextCustomPlateGrams = chosen.customPlateGrams && typeof chosen.customPlateGrams === 'object' ? chosen.customPlateGrams : {};
          const nextConsumedRecipes = chosen.consumedRecipes && typeof chosen.consumedRecipes === 'object' ? chosen.consumedRecipes : {};
          const nextSkippedMeals = Array.isArray(chosen.skippedPlateMeals) ? chosen.skippedPlateMeals : [];
          const nextPeri = chosen.periConsumed && typeof chosen.periConsumed === 'object'
            ? { intra: Boolean(chosen.periConsumed.intra), post: Boolean(chosen.periConsumed.post) }
            : { intra: false, post: false };
          const canCustomIntraLoad = Boolean(pazienteRef.current?.allow_custom_intra_diario && pazienteRef.current?.metodo === 'ATLETA');
          const nextIntra = canCustomIntraLoad && chosen.customIntraC !== undefined && chosen.customIntraC !== null ? String(chosen.customIntraC) : null;
          const nextAdjustMode = canCustomIntraLoad ? (chosen.intraAdjustMode || null) : null;
          const nextSelfFit = (chosen.selfFitnessWorkout && typeof chosen.selfFitnessWorkout === 'object' && chosen.selfFitnessWorkout.active)
            ? chosen.selfFitnessWorkout
            : null;

          setDiaryEntries(nextDiary);
          setConsumedPlateItems(nextPlate);
          setCustomPlateGrams(nextCustomPlateGrams);
          setConsumedRecipes(nextConsumedRecipes);
          setSkippedPlateMeals(nextSkippedMeals);
          setPeriConsumed(nextPeri);
          setCustomIntraC(nextIntra);
          setIntraAdjustMode(nextAdjustMode);
          setSelfFitnessWorkout(nextSelfFit);
          if (nextSelfFit?.slot) setSlot1(nextSelfFit.slot);
          if (cloudLog && chosen === cloudLog) {
            const canCustomIntraCloud = Boolean(pazienteRef.current?.allow_custom_intra_diario && pazienteRef.current?.metodo === 'ATLETA');
            lastCloudDailyCoreRef.current = JSON.stringify({
              diaryEntries: nextDiary,
              consumedPlateItems: nextPlate,
              customPlateGrams: nextCustomPlateGrams,
              consumedRecipes: nextConsumedRecipes,
              periConsumed: nextPeri,
              customIntraC: canCustomIntraCloud ? nextIntra : null,
              intraAdjustMode: canCustomIntraCloud ? nextAdjustMode : null,
              customKj: chosen.customKj ?? null,
              customRecovery: chosen.customRecovery ?? null,
              selfFitnessWorkout: nextSelfFit,
            });
            lastCloudDailyTargetRef.current = JSON.stringify(cloudLog.target || null);
          } else {
            lastCloudDailyCoreRef.current = null;
            lastCloudDailyTargetRef.current = null;
          }
          dailyLogLoadedKeyRef.current = activeDailyLogKey;
          return;
        }
        lastCloudDailyCoreRef.current = JSON.stringify({
          diaryEntries: emptyDiary,
          consumedPlateItems: {},
          customPlateGrams: {},
          consumedRecipes: {},
          periConsumed: { intra: false, post: false },
          customIntraC: null,
          intraAdjustMode: null,
          customKj: null,
          customRecovery: null,
          selfFitnessWorkout: null,
        });
        lastCloudDailyTargetRef.current = null;
        dailyLogLoadedKeyRef.current = activeDailyLogKey;
      })
      .catch(() => {
        if (!active) return;
        dailyLogLoadedKeyRef.current = activeDailyLogKey;
      });
    return () => { active = false; };
  }, [activeDailyLogKey, activeLogIsoKey]);

  useEffect(() => {
    if (doctorPreview || !activeDailyLogKey || dailyLogLoadedKeyRef.current !== activeDailyLogKey) return;
    AsyncStorage.setItem(
      activeDailyLogKey,
      JSON.stringify({
        date: activeLogIsoKey,
        updatedAt: Date.now(),
        diaryEntries,
        consumedPlateItems,
        customPlateGrams,
        consumedRecipes,
        skippedPlateMeals,
        periConsumed,
        customIntraC,
        intraAdjustMode,
        selfFitnessWorkout,
      })
    ).catch(() => {});
  }, [doctorPreview, activeDailyLogKey, activeLogIsoKey, diaryEntries, consumedPlateItems, customPlateGrams, consumedRecipes, skippedPlateMeals, periConsumed, customIntraC, intraAdjustMode, selfFitnessWorkout]);

const allTargetDays = useMemo(() => {
  if (normPaz?.metodo === 'ATLETA' && athleteDays.length > 0) {
    return athleteDays.map((g, idx) => ({
      id: g.id || `ath_${idx}`,
      label: g.nome ? `${trDayLabel(g.nome, lang)} (${g.data})` : g.data,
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
}, [normPaz, athleteDays, t, lang]);


  const penultimateDay = useMemo(() => {
    if (normPaz?.metodo !== 'ATLETA' || athleteDays.length < 2) return null;
    return athleteDays[athleteDays.length - 2];
  }, [normPaz?.metodo, athleteDays]);

  const customPlanEndInfo = useMemo(() => {
    let raw = '';
    if (normPaz?.metodo === 'FITNESS') {
      raw = String(normPaz?.piano_dati?.data_fine_fitness || '').trim();
    } else if (normPaz?.metodo === 'ATLETA' && normPaz?.allow_self_kj_atleta) {
      raw = String(normPaz?.piano_dati?.data_fine_atleta || '').trim();
    } else {
      return null;
    }
    const endIso = toIsoDateKey(raw, '');
    if (!endIso) return null;
    const [ey, em, ed] = endIso.split('-').map((n) => parseInt(n, 10));
    const [ty, tm, td] = String(todayIsoKey || '').split('-').map((n) => parseInt(n, 10));
    if (!ey || !ty) return null;
    const endDt = new Date(ey, em - 1, ed);
    const todayDt = new Date(ty, tm - 1, td);
    const diff = Math.round((endDt.getTime() - todayDt.getTime()) / (1000 * 60 * 60 * 24));
    return {
      iso: endIso,
      date: `${String(ed).padStart(2, '0')}/${String(em).padStart(2, '0')}/${ey}`,
      diff,
    };
  }, [normPaz?.metodo, normPaz?.allow_self_kj_atleta, normPaz?.piano_dati?.data_fine_fitness, normPaz?.piano_dati?.data_fine_atleta, todayIsoKey]);

  const isPenultimateDay = useMemo(() => {
    if (customPlanEndInfo) {
      return customPlanEndInfo.diff === 1;
    }
    if (!penultimateDay || normPaz?.allow_self_kj_atleta) return false;
    return todayDMY === penultimateDay.data || activeAthleteDay?.id === penultimateDay.id;
  }, [customPlanEndInfo, penultimateDay, todayDMY, activeAthleteDay, normPaz?.allow_self_kj_atleta]);

  const isPlanExpired = useMemo(() => {
    if (customPlanEndInfo) {
      return customPlanEndInfo.diff < 0;
    }
    if (normPaz?.metodo !== 'ATLETA' || athleteDays.length === 0 || normPaz?.allow_self_kj_atleta) return false;
    const lastDay = athleteDays[athleteDays.length - 1];
    return M.isDateAfter(todayDMY, lastDay.data);
  }, [customPlanEndInfo, normPaz?.metodo, athleteDays, todayDMY, normPaz?.allow_self_kj_atleta]);

  const renderExpiredPlanBanner = (marginBottom = 10) => {
    if (!((normPaz?.metodo === 'ATLETA' || normPaz?.metodo === 'FITNESS') && isPlanExpired)) return null;
    const hasCustomEnd = Boolean(customPlanEndInfo);
    return (
      <View style={[s.wBox, { backgroundColor: '#EFF6FF', borderColor: '#2563EB', marginBottom }]}>
        <Text style={[s.wTit, { color: '#1E40AF' }]}>
          {hasCustomEnd
            ? (lang === 'de' ? '📅 Programm beendet' : lang === 'fr' ? '📅 Programme terminé' : lang === 'en' ? '📅 Program Ended' : '📅 Piano Terminato')
            : (t.microcycleEndedTitle || '📅 Microciclo Terminato')}
        </Text>
        <Text style={[s.wSub, { color: '#1D4ED8' }]}>
          {hasCustomEnd
            ? (lang === 'de'
                ? `Dein Programm endete am ${customPlanEndInfo.date}. Bis zum neuen Plan von Federico Baldassarre kannst du die aktuellen Parameter weiterhin normal nutzen.`
                : lang === 'fr'
                ? `Votre programme s'est terminé le ${customPlanEndInfo.date}. En attendant le nouveau plan de Federico Baldassarre, vous pouvez continuer avec les paramètres actuels.`
                : lang === 'en'
                ? `Your program ended on ${customPlanEndInfo.date}. While waiting for Federico Baldassarre’s new plan, you can keep using your current settings.`
                : `Il programma corrente è terminato il ${customPlanEndInfo.date}. In attesa del nuovo piano di Federico Baldassarre, puoi continuare ad usare normalmente i parametri attuali.`)
            : (t?.expiredPlanNotice || 'Il microciclo corrente si è concluso. In attesa del nuovo programma di Federico Baldassarre, puoi continuare selezionando una qualsiasi delle giornate:')}
        </Text>
      </View>
    );
  };

  const renderRenewalReminderBanner = (endLabel) => (
    <View style={[s.wBox, { backgroundColor: '#FEF3C7', borderColor: '#D97706', marginTop: 12, marginBottom: 4 }]}>
      <Text style={[s.wTit, { color: '#92400E' }]}>{t.renewalReminderTitle || '📢 Promemoria Rinnovo Piano'}</Text>
      <Text style={[s.wSub, { color: '#B45309', marginBottom: 8 }]}>
        {lang === 'de'
          ? `Dein Programm endet morgen (${endLabel}). Schreib Federico Baldassarre auf WhatsApp für den nächsten Zyklus:`
          : lang === 'fr'
          ? `Votre programme se termine demain (${endLabel}). Prévenez Federico Baldassarre sur WhatsApp pour préparer le prochain cycle :`
          : lang === 'en'
          ? `Your program ends tomorrow (${endLabel}). Message Federico Baldassarre on WhatsApp to prepare the next cycle:`
          : `Domani finisce il tuo programma (${endLabel}). Avvisa Federico Baldassarre su WhatsApp per predisporre il prossimo ciclo:`}
      </Text>
      <TouchableOpacity
        style={[s.btn, { backgroundColor: '#25D366', borderColor: '#16A34A', paddingVertical: 8, marginTop: 0 }]}
        onPress={() => {
          const msg = t?.penultimateWaMsg || 'Ciao Federico Baldassarre, domani finisce il mio programma per B-sportlab. Vorrei accordarmi per il prossimo ciclo.';
          Linking.openURL(`https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(msg)}`);
        }}
      >
        <Text style={[s.btnTxt, { color: '#FFFFFF', fontSize: 13 }]}>
          {t?.notifyWaBtn || '📲 Avvisa Federico Baldassarre su WhatsApp'}
        </Text>
      </TouchableOpacity>
    </View>
  );

  const activeAthleteDayKey = normPaz?.metodo === 'ATLETA' && activeAthleteDay
    ? (activeAthleteDay.id || activeAthleteDay.data || null)
    : null;
  const activeOverrideKj = (
    normPaz?.metodo === 'ATLETA' &&
    normPaz?.allow_self_kj_atleta &&
    activeAthleteDayKey &&
    customAthleteKjMap[activeAthleteDayKey] !== undefined
  )
    ? customAthleteKjMap[activeAthleteDayKey]
    : null;

  const handleChangeAthleteKj = (dayKey, rawVal) => {
    if (!dayKey) return;
    if (rawVal === null) {
      setCustomAthleteKjMap((prev) => {
        const next = { ...prev };
        delete next[dayKey];
        return next;
      });
      return;
    }
    const digits = String(rawVal).replace(/[^0-9]/g, '');
    if (digits === '') {
      setCustomAthleteKjMap((prev) => ({ ...prev, [dayKey]: '' }));
      return;
    }
    const clamped = Math.max(0, Math.min(7000, parseInt(digits, 10) || 0));
    setCustomAthleteKjMap((prev) => ({ ...prev, [dayKey]: String(clamped) }));
  };

  const stopFitRecordingTracks = () => {
    try {
      if (fitRecorderRef.current && fitRecorderRef.current.state !== 'inactive') fitRecorderRef.current.stop();
    } catch (_) {}
    try {
      if (fitStreamRef.current) fitStreamRef.current.getTracks().forEach((tr) => tr.stop());
    } catch (_) {}
    fitRecorderRef.current = null;
    fitStreamRef.current = null;
    fitChunksRef.current = [];
    setFitAiRecording(false);
  };

  const stravaAutoAppliedRef = useRef('');

  const applyStravaWorkoutToFitness = useCallback((w) => {
    if (!w || normPaz?.metodo !== 'FITNESS') return;
    const pesoVal = M.toNum(normPaz?.peso_visita) || 70;
    const mins = Math.max(10, Math.min(480, Number(w.durationMin) || 60));
    const intensity = ['recupero', 'leggera', 'media', 'intensa'].includes(w.intensity) ? w.intensity : 'leggera';
    const activity = ['cycling', 'running', 'swimming', 'gym', 'walking'].includes(w.activity) ? w.activity : 'cycling';
    const slot = w.slot || 'lunch';
    const est = M.estimateFitnessWorkoutDelta({
      activity,
      durationMin: mins,
      intensity,
      peso: pesoVal,
      reintegroPct: normPaz?.fitness_reintegro_pct ?? 85,
      riposo: normPaz?.piano_dati?.riposo_fitness || normPaz?.piano_dati?.off,
    });
    setSlot1(slot);
    setDayType('ON');
    setSelfFitnessWorkout({
      active: true,
      activity,
      durationMin: mins,
      intensity,
      slot,
      deltaKcal: est.deltaKcal,
      carbPct: est.carbPct,
      protPct: est.protPct,
      fatPct: est.fatPct,
      isCarbBoost: est.isCarbBoost,
      source: 'strava',
      summary: w.activityName || 'Strava',
    });
  }, [normPaz?.metodo, normPaz?.peso_visita, normPaz?.fitness_reintegro_pct]);

  useEffect(() => {
    const code = (normPaz?.codice || '').trim().toUpperCase();
    if (role !== 'patient' || doctorPreview || !code || !normPaz?.allow_strava_amatore) return;
    const key = `${code}_${todayIsoKey}`;
    if (stravaCheckedKeyRef.current === key) return;
    stravaCheckedKeyRef.current = key;
    getPatientStravaStatus(code)
      .then((res) => {
        setStravaStatus(res || null);
        if (res?.todayWorkout && res.todayWorkout.dateIso === todayIsoKey && normPaz?.metodo === 'FITNESS' && !selfFitnessWorkout && stravaAutoAppliedRef.current !== key) {
          stravaAutoAppliedRef.current = key;
          applyStravaWorkoutToFitness(res.todayWorkout);
        }
      })
      .catch(() => {});
  }, [role, doctorPreview, normPaz?.codice, normPaz?.allow_strava_amatore, normPaz?.metodo, todayIsoKey, selfFitnessWorkout, applyStravaWorkoutToFitness]);

  useEffect(() => {
    const code = (normPaz?.codice || '').trim().toUpperCase();
    const key = `${code}_${todayIsoKey}`;
    if (stravaStatus?.todayWorkout && stravaStatus.todayWorkout.dateIso === todayIsoKey && normPaz?.metodo === 'FITNESS' && !selfFitnessWorkout && stravaAutoAppliedRef.current !== key) {
      stravaAutoAppliedRef.current = key;
      applyStravaWorkoutToFitness(stravaStatus.todayWorkout);
    }
  }, [stravaStatus, normPaz?.codice, normPaz?.metodo, todayIsoKey, selfFitnessWorkout, applyStravaWorkoutToFitness]);

  const handleConnectStrava = async () => {
    const code = (normPaz?.codice || '').trim().toUpperCase();
    if (!code || stravaLoading) return;
    setStravaErr('');
    setStravaLoading(true);
    try {
      const redirectUri = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : 'https://b-sportlab-app2.vercel.app/';
      const res = await getStravaAuthUrl(code, redirectUri);
      if (res?.url) {
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          window.location.href = res.url;
        } else {
          await Linking.openURL(res.url);
        }
      }
    } catch (e) {
      setStravaErr(e?.message || 'Errore Strava');
    } finally {
      setStravaLoading(false);
    }
  };

  const handleSyncStravaToday = async () => {
    const code = (normPaz?.codice || '').trim().toUpperCase();
    if (!code || stravaLoading) return;
    setStravaErr('');
    setStravaLoading(true);
    try {
      const res = await syncPatientStravaToday(code);
      setStravaStatus(res || null);
      if (res?.todayWorkout && res.todayWorkout.dateIso === todayIsoKey && normPaz?.metodo === 'FITNESS') {
        applyStravaWorkoutToFitness(res.todayWorkout);
      }
      return res;
    } catch (e) {
      setStravaErr(e?.message || 'Errore sincronizzazione Strava');
      return null;
    } finally {
      setStravaLoading(false);
    }
  };

  const handleDisconnectStrava = async () => {
    const code = (normPaz?.codice || '').trim().toUpperCase();
    if (!code || stravaLoading) return;
    setStravaLoading(true);
    setStravaErr('');
    try {
      await disconnectPatientStrava(code);
      setStravaStatus({ connected: false, todayWorkout: null });
    } catch (e) {
      setStravaErr(e?.message || 'Errore disconnessione Strava');
    } finally {
      setStravaLoading(false);
    }
  };

  const openFitnessBuilder = () => {
    stopFitRecordingTracks();
    setFitAiErr('');
    setFitAiText('');
    setFitAiLoading(false);
    setFitDraft({
      activity: selfFitnessWorkout?.activity || 'cycling',
      durationMin: String(selfFitnessWorkout?.durationMin || 60),
      intensity: selfFitnessWorkout?.intensity || 'leggera',
      slot: selfFitnessWorkout?.slot || (slot1 !== 'none' ? slot1 : 'lunch'),
      summary: selfFitnessWorkout?.summary || '',
      transcript: '',
    });
    setShowFitnessBuilder(true);
  };

  const closeFitnessBuilder = () => {
    stopFitRecordingTracks();
    setShowFitnessBuilder(false);
  };

  const runFitnessAiParse = async ({ mode, audioData, textStr }) => {
    const code = (paziente?.codice || '').trim().toUpperCase();
    if (!code) return;
    setFitAiLoading(true);
    setFitAiErr('');
    try {
      const data = await analizzaPastoAI({
        codice: code,
        mode,
        lang,
        audioBase64: audioData?.base64 || undefined,
        mimeType: audioData?.mimeType || undefined,
        text: textStr ? String(textStr).trim() : undefined,
      });
      const w = data?.workout;
      if (!w) {
        setFitAiErr(lang === 'de' ? 'Training konnte nicht erkannt werden.' : lang === 'fr' ? 'Séance non reconnue.' : lang === 'en' ? 'Could not recognize workout details.' : 'Non sono riuscito a capire i dettagli dell’allenamento.');
        return;
      }
      setFitDraft({
        activity: w.activity || 'cycling',
        durationMin: String(w.durationMin || 60),
        intensity: w.intensity || 'leggera',
        slot: w.slot || 'lunch',
        summary: w.summary || '',
        transcript: w.transcript || '',
      });
    } catch (err) {
      setFitAiErr(err?.message || (lang === 'de' ? 'KI-Fehler' : lang === 'fr' ? 'Erreur IA' : lang === 'en' ? 'AI error' : 'Errore AI'));
    } finally {
      setFitAiLoading(false);
    }
  };

  const handleToggleFitVoice = async () => {
    if (fitAiRecording) {
      try {
        if (fitRecorderRef.current && fitRecorderRef.current.state !== 'inactive') fitRecorderRef.current.stop();
      } catch (_) {}
      setFitAiRecording(false);
      return;
    }
    if (Platform.OS !== 'web' || typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder === 'undefined') {
      setFitAiErr(lang === 'de'
        ? 'Mikrofon nicht unterstützt. Nutze das Textfeld unten.'
        : lang === 'fr'
        ? 'Micro non pris en charge. Utilisez le champ texte ci-dessous.'
        : lang === 'en'
        ? 'Microphone not supported here. Use the text box below.'
        : 'Microfono non supportato qui. Scrivi o detta con la tastiera nel campo qui sotto.');
      return;
    }
    setFitAiErr('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      fitStreamRef.current = stream;
      const candidateTypes = ['audio/webm', 'audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg', 'audio/ogg;codecs=opus'];
      const chosenType = candidateTypes.find((mt) => window.MediaRecorder.isTypeSupported && window.MediaRecorder.isTypeSupported(mt)) || '';
      const recorder = chosenType ? new window.MediaRecorder(stream, { mimeType: chosenType }) : new window.MediaRecorder(stream);
      fitChunksRef.current = [];
      recorder.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) fitChunksRef.current.push(ev.data); };
      recorder.onstop = () => {
        const rawMime = recorder.mimeType || chosenType || 'audio/webm';
        const mimeType = String(rawMime).split(';')[0].trim().toLowerCase() || 'audio/webm';
        const blob = new Blob(fitChunksRef.current, { type: rawMime });
        try { stream.getTracks().forEach((tr) => tr.stop()); } catch (_) {}
        fitStreamRef.current = null;
        fitRecorderRef.current = null;
        setFitAiRecording(false);
        if (!blob || blob.size < 400) {
          setFitAiErr(lang === 'de' ? 'Aufnahme zu kurz.' : lang === 'fr' ? 'Enregistrement trop court.' : lang === 'en' ? 'Recording too short.' : 'Registrazione troppo breve.');
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          const dataStr = String(reader.result || '');
          const commaIdx = dataStr.indexOf(',');
          const base64 = commaIdx !== -1 ? dataStr.slice(commaIdx + 1) : dataStr.replace(/^data:.*?;base64,/, '');
          runFitnessAiParse({ mode: 'workout_audio', audioData: { base64, mimeType } });
        };
        reader.readAsDataURL(blob);
      };
      fitRecorderRef.current = recorder;
      recorder.start(250);
      setFitAiRecording(true);
    } catch (_) {
      setFitAiErr(lang === 'de'
        ? 'Mikrofonzugriff verweigert. Nutze das Textfeld unten.'
        : lang === 'fr'
        ? 'Accès micro refusé. Utilisez le champ texte ci-dessous.'
        : lang === 'en'
        ? 'Microphone permission denied. Type below instead.'
        : 'Accesso al microfono negato. Puoi scrivere o dettare da tastiera qui sotto.');
    }
  };

  const applyFitDraftToDay = () => {
    const mins = Math.max(10, Math.min(480, Math.round(parseFloat(String(fitDraft.durationMin || '60').replace(',', '.')) || 60)));
    const pesoVal = M.toNum(normPaz?.peso_visita) || 70;
    const est = M.estimateFitnessWorkoutDelta({
      activity: fitDraft.activity,
      durationMin: mins,
      intensity: fitDraft.intensity,
      peso: pesoVal,
      reintegroPct: normPaz?.fitness_reintegro_pct ?? 85,
      riposo: normPaz?.piano_dati?.riposo_fitness || normPaz?.piano_dati?.off,
    });
    const nextFit = {
      active: true,
      activity: fitDraft.activity,
      durationMin: mins,
      intensity: fitDraft.intensity,
      slot: fitDraft.slot || 'lunch',
      deltaKcal: est.deltaKcal,
      carbPct: est.carbPct,
      protPct: est.protPct,
      fatPct: est.fatPct,
      isCarbBoost: est.isCarbBoost,
      isRestSplit: est.isRestSplit,
      summary: fitDraft.summary || '',
    };
    setSelfFitnessWorkout(nextFit);
    setDayType('ON');
    setFitnessWorkoutId(null);
    setSlot1(nextFit.slot);
    setResults({ Colazione: [], Pranzo: [], Merenda: [], Cena: [] });
    closeFitnessBuilder();
  };

  const daily = useMemo(() => {
    if (!paziente) return null;
    return M.computeDailyTargets(paziente, {
      dayType,
      dayName: normPaz?.metodo === 'ATLETA' ? (activeAthleteDay?.nome || activeAthleteDay?.data) : dayName,
      slots: [slot1, slot2],
      athleteDayIndex: normPaz?.metodo === 'ATLETA' && activeAthleteDay
        ? athleteDays.findIndex((g) => g.id === activeAthleteDay.id)
        : null,
      fitnessWorkoutId,
      overrideKj: activeOverrideKj,
      overrideRecovery: (normPaz?.metodo === 'ATLETA' && normPaz?.allow_self_kj_atleta) ? customRecovery : null,
      selfFitnessWorkout: (normPaz?.metodo === 'FITNESS' && normPaz?.allow_self_fitness_workout) ? selfFitnessWorkout : null,
    });
  }, [paziente, normPaz, dayType, dayName, slot1, slot2, activeAthleteDay, athleteDays, fitnessWorkoutId, activeOverrideKj, customRecovery, selfFitnessWorkout]);

  const plateMealsForDaily = useMemo(() => {
    if (!daily) return {};
    const badArr = bad ? bad.split(',').map((x) => x.trim()).filter(Boolean) : [];
    return M.buildComponiPiattoMeals(daily, flt, badArr, skippedPlateMeals, patientFoodPrefs);
  }, [daily, flt, bad, skippedPlateMeals, patientFoodPrefs]);

  const handleToggleSkipPlateMeal = useCallback((mealKey) => {
    setSkippedPlateMeals((prev) => {
      const exists = prev.includes(mealKey);
      return exists ? prev.filter((x) => x !== mealKey) : [...prev, mealKey];
    });
  }, []);

  const rebalanceConsumedPlateForMeal = useCallback((nextConsumed, mealKey, manualGramsState) => {
    const mData = plateMealsForDaily?.[mealKey];
    if (!mData || !M.solveComponiPiattoMeal) return nextConsumed;
    const prefix = `${mealKey}_`;
    const checkedIds = Object.keys(nextConsumed)
      .filter((k) => k.startsWith(prefix) && nextConsumed[k])
      .map((k) => k.slice(prefix.length));
    const mealManualMap = {};
    Object.keys(manualGramsState || {}).forEach((k) => {
      if (!k.startsWith(prefix)) return;
      const v = Number(manualGramsState[k]);
      if (Number.isFinite(v) && v > 0) mealManualMap[k.slice(prefix.length)] = v;
    });
    const mDiary = diaryEntries?.[mealKey] || [];
    const mRecipe = consumedRecipes?.[mealKey] || null;
    const diaryExtra = mDiary.reduce(
      (acc, e) => ({
        c: acc.c + (Number(e.c) || 0),
        p: acc.p + (Number(e.p) || 0),
        f: acc.f + (Number(e.f) || 0),
      }),
      {
        c: Number(mRecipe?.totC ?? mRecipe?.c ?? 0) || 0,
        p: Number(mRecipe?.totP ?? mRecipe?.p ?? 0) || 0,
        f: Number(mRecipe?.totF ?? mRecipe?.f ?? 0) || 0,
      }
    );
    const solved = M.solveComponiPiattoMeal(mData, checkedIds, diaryExtra, mealManualMap);
    checkedIds.forEach((cid) => {
      const ck = `${prefix}${cid}`;
      if (!nextConsumed[ck]) return;
      const effG = solved.gramsById[cid] !== undefined ? solved.gramsById[cid] : nextConsumed[ck].gCrudo;
      const effCotto = solved.gCottoById[cid] !== undefined ? solved.gCottoById[cid] : nextConsumed[ck].gCotto;
      const effM = solved.macrosById[cid];
      nextConsumed[ck] = {
        ...nextConsumed[ck],
        gCrudo: effG,
        gCotto: effCotto,
        kcal: effM ? effM.kcal : nextConsumed[ck].kcal,
        p: effM ? effM.p : nextConsumed[ck].p,
        c: effM ? effM.c : nextConsumed[ck].c,
        f: effM ? effM.f : nextConsumed[ck].f,
      };
    });
    return nextConsumed;
  }, [plateMealsForDaily, diaryEntries, consumedRecipes]);

  const trackPatientFoodChoice = useCallback((mealKey, itemData) => {
    if (doctorPreview || role !== 'patient' || !savedCode || !itemData?.id || !itemData?.cat) return;
    const dedupKey = `${activeLogIsoKey}|${mealKey}|${itemData.id}`;
    if (recordedFoodChoicesRef.current.has(dedupKey)) return;
    recordedFoodChoicesRef.current.add(dedupKey);

    setPatientFoodPrefs((prev) => {
      const next = { ...(prev || {}) };
      const mealObj = { ...(next[mealKey] || {}) };
      const catObj = { ...(mealObj[itemData.cat] || {}) };
      catObj[itemData.id] = (Number(catObj[itemData.id]) || 0) + 1;
      mealObj[itemData.cat] = catObj;
      next[mealKey] = mealObj;
      if (activeFoodPrefsStorageKey) {
        AsyncStorage.setItem(activeFoodPrefsStorageKey, JSON.stringify(next)).catch(() => {});
      }
      return next;
    });
    recordPatientFoodChoice(savedCode, mealKey, itemData.cat, itemData.id, 1).catch(() => {});
  }, [doctorPreview, role, savedCode, activeLogIsoKey, activeFoodPrefsStorageKey]);

  const handleToggleConsumedPlate = useCallback((mealKey, itemId, itemData) => {
    const key = `${mealKey}_${itemId}`;
    const wasChecked = Boolean(consumedPlateItems[key]);
    let nextCustomGrams = customPlateGrams;
    if (wasChecked && customPlateGrams[key] !== undefined) {
      nextCustomGrams = { ...customPlateGrams };
      delete nextCustomGrams[key];
      setCustomPlateGrams(nextCustomGrams);
    }
    setConsumedPlateItems((prev) => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key];
      } else {
        next[key] = {
          meal: mealKey,
          id: itemId,
          nome: itemData.nome,
          gCrudo: itemData.gCrudo,
          gCotto: itemData.gCotto,
          kcal: itemData.kcal,
          p: itemData.p,
          c: itemData.c,
          f: itemData.f,
        };
      }
      return rebalanceConsumedPlateForMeal(next, mealKey, nextCustomGrams);
    });
    if (!wasChecked) {
      trackPatientFoodChoice(mealKey, itemData);
    }
  }, [consumedPlateItems, customPlateGrams, rebalanceConsumedPlateForMeal, trackPatientFoodChoice]);

  const handleSetCustomPlateGrams = useCallback((mealKey, itemId, nextGramsOrNull, itemData, companionItem = null) => {
    const key = `${mealKey}_${itemId}`;
    const nextCustomGrams = { ...customPlateGrams };
    const isSetting = Number.isFinite(Number(nextGramsOrNull)) && Number(nextGramsOrNull) > 0;
    if (isSetting) {
      nextCustomGrams[key] = Math.round(Number(nextGramsOrNull));
    } else {
      delete nextCustomGrams[key];
    }
    setCustomPlateGrams(nextCustomGrams);

    const wasChecked = Boolean(consumedPlateItems[key]);
    setConsumedPlateItems((prev) => {
      const next = { ...prev };
      if (isSetting && itemData) {
        if (!next[key]) {
          next[key] = {
            meal: mealKey,
            id: itemId,
            nome: itemData.nome,
            gCrudo: nextCustomGrams[key],
            gCotto: itemData.gCotto,
            kcal: itemData.kcal,
            p: itemData.p,
            c: itemData.c,
            f: itemData.f,
          };
        }
        if (companionItem && companionItem.id && companionItem.id !== itemId) {
          const compKey = `${mealKey}_${companionItem.id}`;
          if (!next[compKey]) {
            next[compKey] = {
              meal: mealKey,
              id: companionItem.id,
              nome: companionItem.nome,
              gCrudo: companionItem.gCrudo,
              gCotto: companionItem.gCotto,
              kcal: companionItem.kcal,
              p: companionItem.p,
              c: companionItem.c,
              f: companionItem.f,
            };
          }
        }
      }
      return rebalanceConsumedPlateForMeal(next, mealKey, nextCustomGrams);
    });
    if (isSetting && !wasChecked && itemData) {
      trackPatientFoodChoice(mealKey, itemData);
    }
  }, [consumedPlateItems, customPlateGrams, rebalanceConsumedPlateForMeal, trackPatientFoodChoice]);

  const handleResetMealCustomGrams = useCallback((mealKey) => {
    const prefix = `${mealKey}_`;
    const nextCustomGrams = {};
    Object.keys(customPlateGrams || {}).forEach((k) => {
      if (!k.startsWith(prefix)) nextCustomGrams[k] = customPlateGrams[k];
    });
    setCustomPlateGrams(nextCustomGrams);
    setConsumedPlateItems((prev) => rebalanceConsumedPlateForMeal({ ...prev }, mealKey, nextCustomGrams));
  }, [customPlateGrams, rebalanceConsumedPlateForMeal]);

  // ─── SYNC CLOUD DEBOUNCED DEL DIARIO ALIMENTARE SU SUPABASE ────────────
  useEffect(() => {
    if (doctorPreview || role !== 'patient' || !savedCode || !activeDailyLogKey || dailyLogLoadedKeyRef.current !== activeDailyLogKey) return;
    const canCustomIntra = Boolean(normPaz?.allow_custom_intra_diario && normPaz?.metodo === 'ATLETA');
    const effCustomIntraPayload = canCustomIntra ? customIntraC : null;
    const effAdjustModePayload = canCustomIntra ? intraAdjustMode : null;
    const effCustomRecPayload = (normPaz?.metodo === 'ATLETA' && normPaz?.allow_self_kj_atleta && customRecovery) ? customRecovery : null;
    const effCustomKjPayload = (activeOverrideKj !== null && activeOverrideKj !== '' && normPaz?.metodo === 'ATLETA' && normPaz?.allow_self_kj_atleta)
      ? Number(activeOverrideKj)
      : null;
    const effSelfFitPayload = (normPaz?.metodo === 'FITNESS' && normPaz?.allow_self_fitness_workout && selfFitnessWorkout?.active)
      ? selfFitnessWorkout
      : null;

    const targetKcal = Math.round(((daily?.totP || 0) * 4) + ((daily?.totC || 0) * 4) + ((daily?.totF || 0) * 9)) || daily?.kcalGiorno || 0;
    const nextTargetObj = {
      kcal: targetKcal,
      c: Math.round(daily?.totC || 0),
      p: Math.round(daily?.totP || 0),
      f: Math.round(daily?.totF || 0),
      hasWorkout: Boolean(daily?.hasWorkout),
      hasWorkout2: Boolean(daily?.hasWorkout2),
      baseIntraC: daily?.hasWorkout ? (daily?.intraC || 0) : 0,
      intra1C: daily?.hasWorkout ? (daily?.intra1?.c || 0) : 0,
      intra2C: daily?.hasWorkout2 ? (daily?.intra2?.c || 0) : 0,
      postC: daily?.hasWorkout ? (daily?.postC || 0) : 0,
      postP: daily?.hasWorkout ? (daily?.postP || 0) : 0,
      postF: daily?.hasWorkout ? (daily?.postF || 0) : 0,
    };

    const coreSerialized = JSON.stringify({
      diaryEntries,
      consumedPlateItems,
      customPlateGrams,
      consumedRecipes,
      periConsumed,
      customIntraC: effCustomIntraPayload,
      intraAdjustMode: effAdjustModePayload,
      customKj: effCustomKjPayload,
      customRecovery: effCustomRecPayload,
      selfFitnessWorkout: effSelfFitPayload,
    });
    const targetSerialized = JSON.stringify(nextTargetObj);
    const hasAnyActivity =
      Object.values(diaryEntries || {}).some((arr) => Array.isArray(arr) && arr.length > 0) ||
      Object.keys(consumedPlateItems || {}).length > 0 ||
      Object.keys(customPlateGrams || {}).length > 0 ||
      Object.keys(consumedRecipes || {}).length > 0 ||
      Boolean(periConsumed?.intra || periConsumed?.post) ||
      Boolean(effCustomIntraPayload !== null && effCustomIntraPayload !== '') ||
      Boolean(effSelfFitPayload) ||
      Boolean(pazienteRef.current?.diario_alimentare?.[activeLogIsoKey]);

    const coreChanged = lastCloudDailyCoreRef.current !== coreSerialized;
    const targetChanged = hasAnyActivity && lastCloudDailyTargetRef.current !== targetSerialized;
    if (!coreChanged && !targetChanged) return;

    const timer = setTimeout(() => {
      const payload = {
        date: activeLogIsoKey,
        updatedAt: Date.now(),
        dietMode,
        diaryEntries,
        consumedPlateItems,
        customPlateGrams,
        consumedRecipes,
        periConsumed,
        customIntraC: effCustomIntraPayload,
        intraAdjustMode: effAdjustModePayload,
        customKj: effCustomKjPayload,
        baseKj: normPaz?.metodo === 'ATLETA' ? (M.toNum(activeAthleteDay?.kj) || 0) : 0,
        customRecovery: effCustomRecPayload,
        selfFitnessWorkout: effSelfFitPayload,
        target: nextTargetObj,
      };
      lastCloudDailyCoreRef.current = coreSerialized;
      lastCloudDailyTargetRef.current = targetSerialized;
      salvaDiarioPaziente(savedCode, activeLogIsoKey, payload).catch(() => {});
    }, 1200);

    return () => clearTimeout(timer);
  }, [role, savedCode, activeDailyLogKey, activeLogIsoKey, diaryEntries, consumedPlateItems, customPlateGrams, consumedRecipes, periConsumed, customIntraC, intraAdjustMode, dietMode, daily, selfFitnessWorkout, activeOverrideKj, customRecovery, normPaz, activeAthleteDay]);

  // Paziente non visualizza macro grammi, g/kg o kJ (solo dosi da pesare nel menù ed intra/recovery)
  const showMacro = false;
  const hideMacros = normPaz?.piano_dati?.mostra_macro === false;
  const todayMenuDayKey = (normPaz?.metodo === 'ATLETA' && activeAthleteDay?.data) ? activeAthleteDay.data : initialDay;

  const profileBadge = useMemo(() => {
    if (!normPaz) return { lbl: '', bg: '#F1F5F9', col: '#334155' };
    if (normPaz.metodo === 'BENESSERE') {
      const lbl = lang === 'de' ? '🌱 Wohlbefinden' : lang === 'fr' ? '🌱 Bien-être' : lang === 'en' ? '🌱 Wellness' : '🌱 Benessere';
      return { lbl, bg: '#DCFCE7', col: '#166534' };
    }
    if (normPaz.metodo === 'FITNESS') return { lbl: '⚡ Fitness', bg: '#E0F2FE', col: '#0369A1' };
    const lbl = lang === 'de' ? '🔥 Athlet' : lang === 'fr' ? '🔥 Athlète' : lang === 'en' ? '🔥 Athlete' : '🔥 Atleta';
    return { lbl, bg: '#FEE2E2', col: '#991B1B' };
  }, [normPaz, lang]);

  const currentDayLabel = useMemo(() => {
    if (!normPaz) return '';
    if (normPaz.metodo === 'BENESSERE') return lang === 'de' ? 'Gesundheit & Wohlbefinden' : lang === 'fr' ? 'Bien-être & Santé' : lang === 'en' ? 'Wellness & Health' : 'Benessere & Salute';
    if (normPaz.metodo === 'FITNESS') {
      if (normPaz.allow_self_fitness_workout && selfFitnessWorkout?.active) {
        const ico = selfFitnessWorkout.activity === 'running' ? '🏃' : selfFitnessWorkout.activity === 'swimming' ? '🏊' : selfFitnessWorkout.activity === 'gym' ? '🏋️' : selfFitnessWorkout.activity === 'walking' ? '🚶' : '🚴';
        return `${ico} ${selfFitnessWorkout.durationMin}' (+${selfFitnessWorkout.deltaKcal} kcal)`;
      }
      if (dayType === 'OFF' && !fitnessWorkoutId) return t.dayOff;
      const workouts = normPaz.piano_dati?.workouts_fitness || [];
      const matched = (fitnessWorkoutId ? workouts.find((w) => w.id === fitnessWorkoutId) : null) || workouts[0];
      const workoutName = String(matched?.nome || '').trim();
      return workoutName ? `🔥 ${workoutName}` : t.dayOn;
    }
    if (normPaz.metodo === 'ATLETA') {
      return `🔥 ${activeAthleteDay?.nome || activeAthleteDay?.data || (lang === 'de' ? 'Mikrozyklus' : lang === 'fr' ? 'Microcycle' : lang === 'en' ? 'Microcycle' : 'Microciclo')}`;
    }
    return (normPaz.metodo === 'KJ' || normPaz._rawMetodo === 'KJ')
      ? (t.days[dayName] || dayName)
      : (dayType === 'ON' ? t.dayOn : t.dayOff);
  }, [normPaz, dayType, fitnessWorkoutId, selfFitnessWorkout, activeAthleteDay, dayName, t, lang]);

  useEffect(() => {
    if (quizDone && daily && daily.mealTargets) {
      if (dietMode === 'RICETTE' && (!results.Colazione || results.Colazione.length === 0)) {
        setResults(M.generateAllMeals(RECIPES, { daily, prepMode, mealKinds, flt, season, bad, pantry }));
        return;
      }
      setResults((prev) => {
        const next = {};
        let hasChanges = false;
        M.MEALS.forEach((m) => {
          const curT = daily.mealTargets[m];
          const curList = (prev[m] || []).filter((r) => !(r?.restOnly && daily.hasWorkout));
          if (curList.length !== (prev[m] || []).length) hasChanges = true;
          if (curList.length > 0 && curT) {
            hasChanges = true;
            const omitV = M.shouldOmitPeriVeggies(curT, daily?.peso);
            next[m] = curList.map((r) => M.calcOne(r, curT.c, curT.p, curT.f, omitV));
          } else {
            next[m] = curList;
          }
        });
        return hasChanges ? next : prev;
      });
    }
  }, [daily, quizDone, dietMode]);

  // Aggiornamento automatico delle 5 ricette quando si cambia Dolce/Salato, tempo di cucina, ingredienti in dispensa o giorno Riposo/Allenamento
  useEffect(() => {
    if (!quizDone || !daily || !daily.mealTargets || dietMode !== 'RICETTE') return;
    const timer = setTimeout(() => {
      const next = M.generateAllMeals(RECIPES, { daily, prepMode, mealKinds, flt, season, bad, pantry });
      setResults(next);
    }, 220);
    return () => clearTimeout(timer);
  }, [mealKinds, pantry, prepMode, flt, season, bad, quizDone, dietMode, daily?.hasWorkout]);

  const startWithQuiz = (selectedMood) => {
    setPrepMode(selectedMood);
    if (daily) {
      setResults(M.generateAllMeals(RECIPES, { daily, prepMode: selectedMood, mealKinds, flt, season, bad, pantry }));
    }
    setQuizDone(true);
  };

  const patientName = (paziente?.anagrafica?.nome || paziente?.nome || '').trim();

  const doctorBanner = doctorPreview ? (
    <View style={{ backgroundColor: '#0284C7', paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800', flex: 1 }} numberOfLines={1}>
        👨‍⚕️ Anteprima Paziente • {paziente?.codice}
      </Text>
      <TouchableOpacity
        onPress={exitDoctorPreview}
        style={{ backgroundColor: '#FFFFFF', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, flexShrink: 0 }}
      >
        <Text style={{ color: '#0369A1', fontSize: 11.5, fontWeight: '800' }}>← Torna al Pannello Coach</Text>
      </TouchableOpacity>
    </View>
  ) : null;

  let screenContent = null;

  if (role === 'doctor') {
    screenContent = (
      <AdminPanel
        onLogout={async () => {
          await signOutDoctor();
          setRole(null);
          setDoctorPreview(null);
          setRestoreAdminCur(null);
          setPassInput('');
        }}
        onOpenPatientView={openPatientFromDoctor}
        restoreCur={restoreAdminCur}
        onConsumedRestoreCur={() => setRestoreAdminCur(null)}
      />
    );
  } else if (role !== 'patient' || !paziente) {
    screenContent = (
      <SchermataCodicePaziente
        onSubmitCode={handleCodeSubmit}
        onDoctorLogin={handleDoctorLogin}
        initialCode={passInput}
        errorMessage={passErr}
        initialWaMessage={waMessage}
        logoSource={require('./assets/logo.png')}
        headerSlot={loginLangBar}
        lang={lang}
      />
    );
  } else if (!quizDone) {
    screenContent = (
      <SafeAreaView style={[s.bg, { backgroundColor: '#F8FAFC', flex: 1, minHeight: 0 }]}>
        {doctorBanner}
        <View style={[s.top, { backgroundColor: '#0F172A', borderBottomColor: '#1E293B' }]}>
          <Image
            source={require('./assets/logo.png')}
            style={s.topLogo}
            resizeMode="contain"
          />
          <View style={{ flex: 1, minWidth: 0, marginRight: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              <Text style={[s.brand, { color: '#FFFFFF' }]}>B-sportlab</Text>
              <View style={{ backgroundColor: '#1E293B', borderWidth: 1, borderColor: '#A3E635', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 }}>
                <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#A3E635' }}>{profileBadge.lbl}</Text>
              </View>
            </View>
            <Text style={[s.doc, { color: '#94A3B8' }]} numberOfLines={1}>
              {patientName ? `${patientName} • ${paziente.codice}` : `${t.patientLbl}: ${paziente.codice}`}
            </Text>
          </View>
          <View style={{ flexShrink: 0 }}>
            <TouchableOpacity onPress={handleLogout}>
              <Text style={[s.saveBadge, { color: '#0F172A', backgroundColor: '#A3E635', borderColor: '#A3E635', paddingHorizontal: 10, paddingVertical: 6, fontSize: 11 }]}>{t.exitBtn}</Text>
            </TouchableOpacity>
          </View>
        </View>
        <View style={s.nav}>
          {[
            ['calc', t.tabPlan || '🥗 Il Tuo Piano'],
            ['shop', t.tabShop || '📅 Menù Settimana'],
            ['tips', t.tabTips || '💡 Consigli'],
            ['profile', t.tabProfile || '👤 Profilo'],
          ].map(([k, l]) => {
            const isAct = k === 'calc';
            return (
              <TouchableOpacity
                key={k}
                style={[s.nBtn, isAct && s.nAct]}
                onPress={() => {
                  setTab(k);
                  if (k !== 'calc') {
                    setQuizDone(true);
                  }
                }}
              >
                <Text style={[s.nTxt, isAct && s.nTxtAct, { fontSize: 11, textAlign: 'center' }]} numberOfLines={2}>
                  {l}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <ScrollView style={{ flex: 1, minHeight: 0, backgroundColor: '#F8FAFC' }} contentContainerStyle={[s.pad, { flexGrow: 1, paddingBottom: 100 }]}>
          <View style={s.wBox}>
            <Text style={s.wTit}>
              {patientName ? (lang === 'de' ? `Hallo ${patientName}! ${t.organizeDay || 'Lass uns deinen Tag planen 📋'}` : lang === 'fr' ? `Bonjour ${patientName} ! ${t.organizeDay || 'Organisons votre journée 📋'}` : lang === 'en' ? `Hi ${patientName}! ${t.organizeDay || 'Let’s organize your day 📋'}` : `Ciao ${patientName}! ${t.organizeDay || 'Organizziamo la tua giornata 📋'}`) : t.quizTitle}
            </Text>
            <Text style={s.wSub}>{t.quizSub}</Text>
          </View>

          {/* Avviso piano scaduto (Atleta / Fitness) */}
          {renderExpiredPlanBanner(12)}

          {/* DOMANDA 1 IN BASE AL PROFILO */}
          {normPaz?.metodo === 'BENESSERE' ? (
            <View style={s.card}>
              <Text style={[s.bold, { fontSize: 14, color: '#166534', marginBottom: 4 }]}>
                🌱 {t.q1Benessere || 'Piano Benessere & Salute'}
              </Text>
              <Text style={[s.txt, { fontSize: 12, marginBottom: 8 }]}>
                {lang === 'de'
                  ? 'Ein ausgewogener Standardtag, individuell abgestimmt auf deinen Lebensstil.'
                  : lang === 'fr'
                  ? 'Une journée standard équilibrée, personnalisée pour votre style de vie.'
                  : lang === 'en'
                  ? 'A balanced standard day, personalized for your lifestyle.'
                  : 'Unica giornata standard equilibrata, personalizzata per il tuo stile di vita.'}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1, backgroundColor: '#F0FDF4', padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#86EFAC' }}>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#166534' }}>🎯 {t.stepGoal?.toUpperCase() || 'OBIETTIVO PASSI'}</Text>
                  <Text style={{ fontSize: 15, fontWeight: 'bold', color: '#14532D', marginTop: 2 }}>{normPaz.passi_target} / {t.perDay || 'die'}</Text>
                </View>
                <View style={{ flex: 1, backgroundColor: '#EFF6FF', padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#93C5FD' }}>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#1E40AF' }}>💧 {lang === 'de' ? 'FLÜSSIGKEIT' : lang === 'fr' ? 'HYDRATATION' : lang === 'en' ? 'HYDRATION' : 'IDRATAZIONE'}</Text>
                  <Text style={{ fontSize: 15, fontWeight: 'bold', color: '#1E3A8A', marginTop: 2 }}>{daily?.waterLiters || '2.2'} {t.liters || 'Litri'}</Text>
                </View>
              </View>
            </View>
          ) : normPaz?.metodo === 'FITNESS' ? (
            <View style={s.card}>
              <Text style={s.bold}>{t.q1Fitness || '1. Che giornata è oggi?'}</Text>
              <View style={[s.row, { flexWrap: 'wrap', gap: 6, marginBottom: 4 }]}>
                <TouchableOpacity
                  style={[s.mBtn, !selfFitnessWorkout?.active && !fitnessWorkoutId && dayType === 'OFF' && s.mAct, { minWidth: 100 }]}
                  onPress={() => { setSelfFitnessWorkout(null); setDayType('OFF'); setFitnessWorkoutId(null); setSlot2('none'); }}
                >
                  <Text style={[s.mTxt, !selfFitnessWorkout?.active && !fitnessWorkoutId && dayType === 'OFF' && s.mTxtAct]}>{t.dayOff}</Text>
                </TouchableOpacity>
                {(normPaz.piano_dati?.workouts_fitness || []).map((w, idx) => {
                  const wKey = w.id || `w_${idx + 1}`;
                  const active = !selfFitnessWorkout?.active && (fitnessWorkoutId === wKey || (dayType === 'ON' && !fitnessWorkoutId && idx === 0));
                  const wLabel = String(w.nome || '').trim();
                  return (
                    <TouchableOpacity
                      key={wKey}
                      style={[s.mBtn, active && s.mAct, { minWidth: 120 }]}
                      onPress={() => { setSelfFitnessWorkout(null); setDayType('ON'); setFitnessWorkoutId(wKey); }}
                    >
                      <Text style={[s.mTxt, active && s.mTxtAct]}>{wLabel ? `🔥 ${wLabel}` : t.dayOn}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {normPaz?.allow_self_fitness_workout ? (
                <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderColor: '#EDF2F7' }}>
                  <TouchableOpacity
                    onPress={openFitnessBuilder}
                    style={{
                      backgroundColor: selfFitnessWorkout?.active ? '#E0F2FE' : '#F0F9FF',
                      borderWidth: 1.5,
                      borderColor: '#0284C7',
                      borderRadius: 10,
                      padding: 12,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#0369A1' }}>
                        {selfFitnessWorkout?.active
                          ? `⚡ ${selfFitnessWorkout.durationMin}' (+${selfFitnessWorkout.deltaKcal} kcal) • ${t.slots?.[selfFitnessWorkout.slot] || selfFitnessWorkout.slot}`
                          : (lang === 'de' ? '⚡ Heutiges Training eingeben / diktieren' : lang === 'fr' ? '⚡ Déclarer / dicter ma séance du jour' : lang === 'en' ? '⚡ Set / dictate today’s workout' : '⚡ Imposta / detta allenamento di oggi')}
                      </Text>
                      <Text style={{ fontSize: 11, color: '#0284C7', marginTop: 2 }}>
                        {selfFitnessWorkout?.active
                          ? (lang === 'de' ? 'Tippen zum Bearbeiten oder Zurücksetzen' : lang === 'fr' ? 'Touchez pour modifier ou réinitialiser' : lang === 'en' ? 'Tap to edit or reset' : 'Tocca per modificare durata, intensità o orario')
                          : (lang === 'de' ? 'Sportart, Dauer, 4 Intensitätsstufen und Uhrzeit (oder per KI-Sprache)' : lang === 'fr' ? 'Activité, durée, 4 niveaux d’intensité et horaire (ou dictée IA)' : lang === 'en' ? 'Choose sport, duration, 4 intensity levels & time (or AI voice)' : 'Inserisci attività, durata, intensità (4 livelli) e fascia oraria (o detta con AI)')}
                      </Text>
                      {selfFitnessWorkout?.active && M.toNum(selfFitnessWorkout.durationMin) >= 90 && selfFitnessWorkout.intensity === 'intensa' ? (
                        <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#92400E', backgroundColor: '#FEF3C7', paddingHorizontal: 7, paddingVertical: 4, borderRadius: 6, marginTop: 6 }}>
                          {getFitnessIntraCarbAdvice(lang)}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={{ fontSize: 15, fontWeight: 'bold', color: '#0369A1' }}>
                      {selfFitnessWorkout?.active ? '✏️' : '👉'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : !selfFitnessWorkout?.active && (dayType === 'ON' || Boolean(fitnessWorkoutId)) ? (
                <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderColor: '#EDF2F7' }}>
                  <Text style={s.bold}>{lang === 'de' ? '2. Wann trainierst du heute?' : lang === 'fr' ? '2. Quand vous entraînez-vous aujourd’hui ?' : lang === 'en' ? '2. When are you training today?' : '2. Quando ti alleni oggi?'}</Text>
                  <View style={s.chips}>
                    {M.WORKOUT_SLOTS.map(([k]) => (
                      <TouchableOpacity
                        key={k}
                        style={[s.chip, slot1 === k && s.chipAct]}
                        onPress={() => {
                          setSlot1(k);
                          if (k === 'none' || k === slot2) setSlot2('none');
                        }}
                      >
                        <Text style={[s.cTxt, slot1 === k && s.cTxtAct]}>{t.slots[k]}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {normPaz?.allow_fitness_second_slot && slot1 !== 'none' ? (
                    <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderColor: '#F1F5F9' }}>
                      {slot2 === 'none' ? (
                        <TouchableOpacity
                          onPress={() => setSlot2(slot1 === 'morning' || slot1 === 'fasted' || slot1 === 'lunch' ? 'evening' : 'morning')}
                          style={{
                            alignSelf: 'flex-start',
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: 8,
                            borderWidth: 1,
                            borderColor: '#0284C7',
                            backgroundColor: '#F0F9FF',
                          }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#0369A1' }}>
                            {lang === 'de' ? '+ 2. Trainingszeit hinzufügen' : lang === 'fr' ? '+ Ajouter un 2e horaire' : lang === 'en' ? '+ Add 2nd workout time' : '+ Aggiungi 2° orario di allenamento'}
                          </Text>
                        </TouchableOpacity>
                      ) : (
                        <View>
                          <View style={[s.rowBet, { alignItems: 'center', marginBottom: 4 }]}>
                            <Text style={[s.bold, { marginTop: 0, marginBottom: 0 }]}>
                              {lang === 'de' ? '2. Trainingszeit:' : lang === 'fr' ? '2e horaire d’entraînement :' : lang === 'en' ? '2nd workout time:' : '2° orario di allenamento:'}
                            </Text>
                            <TouchableOpacity
                              onPress={() => setSlot2('none')}
                              style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FCA5A5' }}
                            >
                              <Text style={{ fontSize: 11, fontWeight: '700', color: '#DC2626' }}>
                                ✕ {lang === 'de' ? 'Entfernen' : lang === 'fr' ? 'Supprimer' : lang === 'en' ? 'Remove' : 'Rimuovi'}
                              </Text>
                            </TouchableOpacity>
                          </View>
                          <View style={s.chips}>
                            {M.WORKOUT_SLOTS.filter(([k]) => k !== 'none' && k !== slot1).map(([k]) => (
                              <TouchableOpacity key={k} style={[s.chip, slot2 === k && s.chipAct]} onPress={() => setSlot2(k)}>
                                <Text style={[s.cTxt, slot2 === k && s.cTxtAct]}>{t.slots[k]}</Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        </View>
                      )}
                    </View>
                  ) : null}
                </View>
              ) : null}

              {isPenultimateDay && normPaz?.metodo === 'FITNESS' && customPlanEndInfo
                ? renderRenewalReminderBanner(customPlanEndInfo.date)
                : null}
            </View>
          ) : normPaz?.metodo === 'ATLETA' ? (
            <View style={s.card}>
              <Text style={s.bold}>{t.q1Atleta || '1. Seleziona la giornata del tuo microciclo:'}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                {athleteDays.map((g) => {
                  const active = g.id === activeAthleteDay?.id;
                  const isTodayChip = toIsoDateKey(g.data, '') === todayIsoKey;
                  const todayChipLbl = lang === 'de' ? 'HEUTE' : lang === 'fr' ? 'AUJ.' : lang === 'en' ? 'TODAY' : 'OGGI';
                  return (
                    <TouchableOpacity
                      key={g.id}
                      style={[
                        s.chip,
                        active && s.chipAct,
                        {
                          paddingVertical: 8,
                          paddingHorizontal: 12,
                          borderWidth: active ? 2 : 1,
                          borderColor: active ? '#4D7C0F' : (isTodayChip ? '#16A34A' : '#CBD5E1'),
                        },
                      ]}
                      onPress={() => setAthleteDayId(g.id)}
                    >
                      <Text style={[s.cTxt, active && s.cTxtAct, { fontWeight: 'bold' }]}>
                        {isTodayChip ? '⭐ ' : '📅 '}
                        {g.data} • {trDayLabel(g.nome, lang)}
                        {isTodayChip ? ` (${todayChipLbl})` : ''}
                        {normPaz?.allow_self_kj_atleta
                          ? ` (${customAthleteKjMap[g.id || g.data] !== undefined && customAthleteKjMap[g.id || g.data] !== '' ? customAthleteKjMap[g.id || g.data] : (g.kj || 0)} kJ)`
                          : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Modifica kJ in autonomia per Atleta (max 7000 kJ) */}
              {normPaz?.allow_self_kj_atleta && activeAthleteDay ? (
                <View style={{ marginTop: 12, padding: 10, borderRadius: 10, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1' }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>
                      ⚡ {lang === 'de' ? 'Trainings-kJ' : lang === 'fr' ? 'kJ entraînement' : lang === 'en' ? 'Training kJ' : 'kJ allenamento'} ({trDayLabel(activeAthleteDay.nome || activeAthleteDay.data, lang)}) — max 7000
                    </Text>
                    {activeOverrideKj !== null ? (
                      <TouchableOpacity
                        onPress={() => handleChangeAthleteKj(activeAthleteDayKey, null)}
                        style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: '#E2E8F0' }}
                      >
                        <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#334155' }}>
                          ↺ {lang === 'de' ? 'Plan' : lang === 'fr' ? 'Plan' : lang === 'en' ? 'Plan' : 'Piano'} ({M.toNum(activeAthleteDay.kj) || 0} kJ)
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                  <TextInput
                    nativeID="athlete-self-kj-prequiz"
                    keyboardType="numeric"
                    placeholder={String(M.toNum(activeAthleteDay.kj) || 0)}
                    value={activeOverrideKj !== null ? String(activeOverrideKj) : String(M.toNum(activeAthleteDay.kj) || 0)}
                    onChangeText={(v) => handleChangeAthleteKj(activeAthleteDayKey, v)}
                    style={[s.inp, { backgroundColor: '#FFFFFF', borderColor: '#94A3B8', fontSize: 15, paddingVertical: 7 }]}
                  />
                  <Text style={{ fontSize: 11, color: '#64748B', marginTop: 4 }}>
                    {Number(activeOverrideKj !== null && activeOverrideKj !== '' ? activeOverrideKj : (M.toNum(activeAthleteDay.kj) || 0)) > 0
                      ? (lang === 'de' ? 'Trainingstag: Tagesziele und Mahlzeiten werden automatisch angepasst.' : lang === 'fr' ? 'Journée d’entraînement : cibles et repas mis à jour automatiquement.' : lang === 'en' ? 'Training day: targets and meals updated automatically.' : 'Giornata con allenamento: target e pasti aggiornati automaticamente.')
                      : (lang === 'de' ? 'Ruhetag (0 kJ): Vormittags-Snack ist enthalten.' : lang === 'fr' ? 'Journée de repos (0 kJ) : collation du matin incluse.' : lang === 'en' ? 'Rest day (0 kJ): morning snack included.' : 'Giornata di riposo (0 kJ): incluso Spuntino mattina.')}
                  </Text>
                </View>
              ) : null}

              {/* Banner Promemoria Rinnovo Microciclo (mostrato solo qui all'apertura del giorno) */}
              {isPenultimateDay && (customPlanEndInfo || penultimateDay)
                ? renderRenewalReminderBanner(customPlanEndInfo ? customPlanEndInfo.date : trDayLabel(penultimateDay?.nome || '', lang))
                : null}
            </View>
          ) : null}

          {/* SELEZIONE MODALITÀ D'USO E TEMPO PREPARAZIONE */}
          {!isFixedMode ? (
            <View style={{ marginTop: 10 }}>
              <Text style={[s.bold, { fontSize: 13.5, marginBottom: 4 }]}>
                {normPaz?.metodo === 'FITNESS'
                  ? (lang === 'de' ? '3. Wie möchtest du deine Mahlzeiten heute verwalten?' : lang === 'fr' ? '3. Comment souhaitez-vous gérer vos repas aujourd’hui ?' : lang === 'en' ? '3. How do you want to manage your meals today?' : '3. Come vuoi gestire i tuoi pasti oggi?')
                  : (lang === 'de' ? '2. Wie möchtest du deine Mahlzeiten heute verwalten?' : lang === 'fr' ? '2. Comment souhaitez-vous gérer vos repas aujourd’hui ?' : lang === 'en' ? '2. How do you want to manage your meals today?' : '2. Come vuoi gestire i tuoi pasti oggi?')}
              </Text>
              <Text style={[s.txt, { fontSize: 11.5, color: '#64748B', marginBottom: 8 }]}>
                {lang === 'de' ? 'Wähle den Modus, der heute am besten zu dir passt.' : lang === 'fr' ? 'Choisissez la modalité que vous préférez pour votre journée.' : lang === 'en' ? 'Choose the mode you prefer for your day.' : 'Scegli la modalità che preferisci per la tua giornata di oggi.'}
              </Text>

              {/* Opzione 1: Componi Piatto Semplice */}
              <TouchableOpacity
                style={[
                  s.card,
                  {
                    borderLeftWidth: 4,
                    borderColor: '#0F172A',
                    marginBottom: 8,
                    backgroundColor: dietMode === 'PIATTO' ? '#F8FAFC' : '#FFFFFF',
                  },
                ]}
                onPress={() => {
                  setDietMode('PIATTO');
                  setQuizDone(true);
                }}
              >
                <View style={s.rowBet}>
                  <Text style={[s.rTitle, { marginBottom: 2, fontSize: 13.5 }]}>
                    🍽️ {t.modePlate || 'Componi Piatto Semplice'}
                  </Text>
                  <Text style={{ fontSize: 13 }}>👉</Text>
                </View>
                <Text style={[s.txt, { fontSize: 11.5 }]}>
                  {t.modePlateDesc || '«Scegli tra gli ingredienti semplici e le alternative pesate per te»'}
                </Text>
              </TouchableOpacity>

              {/* Opzione 2: Diario Libero */}
              <TouchableOpacity
                style={[
                  s.card,
                  {
                    borderLeftWidth: 4,
                    borderColor: '#475569',
                    marginBottom: 8,
                    backgroundColor: dietMode === 'DIARIO' ? '#F8FAFC' : '#FFFFFF',
                  },
                ]}
                onPress={() => {
                  setDietMode('DIARIO');
                  setQuizDone(true);
                }}
              >
                <View style={s.rowBet}>
                  <Text style={[s.rTitle, { marginBottom: 2, fontSize: 13.5 }]}>
                    🎯 {t.modeDiary || (lang === 'de' ? 'Freies Ernährungstagebuch' : lang === 'fr' ? 'Journal Libre' : lang === 'en' ? 'Free Food Diary' : 'Diario Libero')}
                  </Text>
                  <Text style={{ fontSize: 13 }}>👉</Text>
                </View>
                <Text style={[s.txt, { fontSize: 11.5 }]}>
                  {t.modeDiaryDesc || '«Registra liberamente i tuoi pasti con ricerca alimenti, foto del piatto o dettatura AI (se attiva) e centra il target»'}
                </Text>
              </TouchableOpacity>

              {/* Opzione 3: Ricettario B-sportlab */}
              <TouchableOpacity
                style={[
                  s.card,
                  {
                    borderLeftWidth: 4,
                    borderColor: LIME_DARK,
                    marginBottom: 8,
                    backgroundColor: dietMode === 'RICETTE' ? '#F7FEE7' : '#FFFFFF',
                  },
                ]}
                onPress={() => setDietMode('RICETTE')}
              >
                <View style={s.rowBet}>
                  <Text style={[s.rTitle, { marginBottom: 2, fontSize: 13.5 }]}>
                    🥗 {t.modeRecipes || 'Ricettario B-sportlab'}
                  </Text>
                  <Text style={{ fontSize: 13 }}>👉</Text>
                </View>
                <Text style={[s.txt, { fontSize: 11.5 }]}>
                  {t.modeRecipesDesc || '«Scegli piatti e ricette bilanciate con tempo di preparazione»'}
                </Text>
              </TouchableOpacity>

              {/* Sotto-domanda: Tempo preparazione se scelto Ricettario */}
              {dietMode === 'RICETTE' ? (
                <View style={{ marginLeft: 8, paddingLeft: 10, borderLeftWidth: 2, borderColor: LIME_DARK, marginBottom: 10 }}>
                  <Text style={[s.bold, { fontSize: 12.5, color: TEXT_DARK, marginBottom: 4, marginTop: 4 }]}>
                    {t.howMuchTimeToCook || '⏱️ Quanto tempo hai per cucinare oggi?'}
                  </Text>
                  {M.MOODS.map(([k]) => (
                    <TouchableOpacity
                      key={k}
                      style={[s.card, { borderLeftWidth: 3, borderColor: LIME_DARK, marginTop: 4, paddingVertical: 8 }]}
                      onPress={() => startWithQuiz(k)}
                    >
                      <Text style={[s.rTitle, { marginBottom: 2, fontSize: 12.5 }]}>{t.moods[k]?.at(0)}</Text>
                      <Text style={[s.txt, { fontSize: 11 }]}>{t.moods[k]?.at(1)}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : null}
            </View>
          ) : (
            /* Modalità Fissa impostata dal Dottore */
            <View style={{ marginTop: 12 }}>
              {normPaz?.modalita_uso === 'RICETTE' ? (
                <View>
                  <Text style={[s.bold, { fontSize: 13.5, marginBottom: 6 }]}>
                    {t.q3Title || 'Quanto tempo hai per preparare i pasti oggi?'}
                  </Text>
                  {M.MOODS.map(([k]) => (
                    <TouchableOpacity
                      key={k}
                      style={[s.card, { borderLeftWidth: 4, borderColor: LIME_DARK, marginTop: 6 }]}
                      onPress={() => startWithQuiz(k)}
                    >
                      <Text style={[s.rTitle, { marginBottom: 4 }]}>{t.moods[k]?.at(0)}</Text>
                      <Text style={s.txt}>{t.moods[k]?.at(1)}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : (
                <TouchableOpacity
                  style={[s.btn, { backgroundColor: '#1E293B', marginTop: 8 }]}
                  onPress={() => setQuizDone(true)}
                >
                  <Text style={[s.btnTxt, { color: '#FFFFFF', fontSize: 14 }]}>
                    👉 {t.loginBtn || 'Accedi al Piano'} ({normPaz?.modalita_uso === 'PIATTO' ? (t.modePlate || 'Componi Piatto') : (t.modeDiary || 'Diario Libero')})
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  } else {
    const curTarget = daily?.mealTargets?.[meal] || { p: 30, f: 15, c: 50 };
    const shuffleMeal = () =>
      setResults((p) =>
        M.appendMoreRecipes(RECIPES, p, meal, { daily, prepMode, mealKinds, flt, season, bad, pantry })
      );

    screenContent = (
    <SafeAreaView style={[s.bg, { backgroundColor: '#F8FAFC', flex: 1, minHeight: 0 }]}>
      {doctorBanner}
      <View style={[s.top, { backgroundColor: '#0F172A', borderBottomColor: '#1E293B' }]}>
        <Image
          source={require('./assets/logo.png')}
          style={s.topLogo}
          resizeMode="contain"
        />
        <View style={{ flex: 1, minWidth: 0, marginRight: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <Text style={[s.brand, { color: '#FFFFFF' }]}>B-sportlab</Text>
            <View style={{ backgroundColor: '#1E293B', borderWidth: 1, borderColor: '#A3E635', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 }}>
              <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#A3E635' }}>{profileBadge.lbl}</Text>
            </View>
          </View>
          <Text style={[s.doc, { color: '#94A3B8' }]} numberOfLines={1}>
            {patientName ? `${patientName} • ${paziente.codice}` : `${t.patientLbl}: ${paziente.codice}`}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <TouchableOpacity
            onPress={() => setQuizDone(false)}
            activeOpacity={0.8}
            style={{
              backgroundColor: '#1E293B',
              borderWidth: 1.5,
              borderColor: '#A3E635',
              borderRadius: 8,
              paddingHorizontal: 9,
              paddingVertical: 5,
            }}
          >
            <Text style={{ color: '#A3E635', fontWeight: '800', fontSize: 11 }}>
              {!isFixedMode
                ? (normPaz?.metodo === 'BENESSERE'
                    ? (lang === 'de' ? '✨ Heute planen' : lang === 'fr' ? '✨ Organiser' : lang === 'en' ? '✨ Plan Today' : '✨ Organizza oggi')
                    : (lang === 'de' ? '📅 Tag / Plan' : lang === 'fr' ? '📅 Jour / Choix' : lang === 'en' ? '📅 Day / Plan' : '📅 Giorno / Oggi'))
                : (normPaz?.metodo === 'BENESSERE'
                    ? (lang === 'de' ? '⚙︎ Setup' : lang === 'fr' ? '⚙︎ Réglages' : lang === 'en' ? '⚙︎ Setup' : '⚙︎ Impostazioni')
                    : (lang === 'de' ? '📅 Tag ändern' : lang === 'fr' ? '📅 Changer Jour' : lang === 'en' ? '📅 Change Day' : '📅 Cambia Giorno'))}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleLogout}>
            <Text style={[s.saveBadge, { color: '#0F172A', backgroundColor: '#A3E635', borderColor: '#A3E635', paddingHorizontal: 8, paddingVertical: 5, fontSize: 11 }]}>{t.exitBtn}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={s.nav}>
        {[
          ['calc', t.tabPlan || '🥗 Il Tuo Piano'],
          ['shop', t.tabShop || '📅 Menù Settimana'],
          ['tips', t.tabTips || '💡 Consigli'],
          ['profile', t.tabProfile || '👤 Profilo'],
        ].map(([k, l]) => (
          <TouchableOpacity key={k} style={[s.nBtn, tab === k && s.nAct]} onPress={() => setTab(k)}>
            <Text style={[s.nTxt, tab === k && s.nTxtAct, { fontSize: 11, textAlign: 'center' }]} numberOfLines={2}>
              {l}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={{ flex: 1, minHeight: 0, backgroundColor: '#F8FAFC' }} contentContainerStyle={[s.pad, { flexGrow: 1, paddingBottom: 120 }]}>
        {tab === 'calc' ? (
          <View>
            {paziente.note_dottore && normPaz?.mostra_note_dottore !== false ? (
              <View style={[s.wBox, { backgroundColor: '#FEFCBF', borderColor: '#D69E2E' }]}>
                <Text style={[s.wTit, { color: '#744210' }]}>{t.notesTitle}</Text>
                <Text style={[s.wSub, { color: '#744210' }]}>{paziente.note_dottore}</Text>
              </View>
            ) : null}

            {/* Avviso piano scaduto (Atleta / Fitness) */}
            {renderExpiredPlanBanner(10)}

            {/* Card Unica Compatta: Saluto + Giornata + Idratazione (+ Passi / kJ autonomi / Cambio Rapido) */}
            <View style={[s.card, { borderLeftWidth: 4, borderLeftColor: '#0F172A', paddingVertical: 13, paddingHorizontal: 15, marginBottom: 14 }]}>
              <View style={[s.rowBet, { alignItems: 'center', marginBottom: 4 }]}>
                <Text style={[s.bold, { fontSize: 15.5, color: '#0F172A', marginTop: 0, marginBottom: 0, flex: 1, marginRight: 8 }]}>
                  {patientName
                    ? (lang === 'de' ? `Hallo ${patientName}` : lang === 'fr' ? `Bonjour ${patientName}` : lang === 'en' ? `Hi ${patientName}` : `Ciao ${patientName}`)
                    : (lang === 'de' ? 'Dein Plan' : lang === 'fr' ? 'Votre programme' : lang === 'en' ? 'Your plan' : 'Il tuo piano')}
                </Text>
                <View style={{ backgroundColor: '#F1F5F9', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8 }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>
                    💧 {daily?.waterLiters || '2.2'} {t.liters}
                  </Text>
                </View>
              </View>

              <Text style={{ fontSize: 13, fontWeight: '700', color: '#334155', marginTop: 2 }}>
                {lang === 'de' ? 'Tag:' : lang === 'fr' ? 'Journée :' : lang === 'en' ? 'Day:' : 'Giornata:'} {trDayLabel(currentDayLabel, lang)}
              </Text>

              {normPaz?.metodo === 'ATLETA' ? (
                <Text style={{ fontSize: 12, color: daily?.hasWorkout ? LIME_TEXT : TEXT_MUTED, marginTop: 2 }}>
                  {daily?.hasWorkout ? (t.workoutPeriNotice || 'Allenamento con strategia peri-workout') : (t.restDayMuscleNotice || 'Giornata di riposo muscolare')}
                  {` • ${daily?.kjOggi || 0} kJ`}
                </Text>
              ) : normPaz?.metodo === 'FITNESS' ? (
                <View>
                  <Text style={{ fontSize: 12, color: daily?.hasWorkout ? LIME_TEXT : TEXT_MUTED, marginTop: 2 }}>
                    {daily?.hasWorkout ? (t.activeWorkoutNotice || 'Giornata di allenamento attiva') : (t.restDayNotice || 'Giornata di riposo')}
                  </Text>
                  {selfFitnessWorkout?.active && M.toNum(selfFitnessWorkout.durationMin) >= 90 && selfFitnessWorkout.intensity === 'intensa' ? (
                    <View style={{ marginTop: 6, backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#F59E0B', borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6 }}>
                      <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#92400E', lineHeight: 16 }}>
                        {getFitnessIntraCarbAdvice(lang)}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : normPaz?.metodo === 'BENESSERE' ? (
                <Text style={{ fontSize: 12, color: '#166534', fontWeight: '600', marginTop: 3 }}>
                  {t.stepGoal || 'Obiettivo'}: {normPaz.passi_target} {t.perDay || 'passi al giorno'}
                </Text>
              ) : null}

              {/* Modifica rapida kJ in autonomia per Atleta (max 7000 kJ) */}
              {normPaz?.metodo === 'ATLETA' && normPaz?.allow_self_kj_atleta && activeAthleteDay ? (
                <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderColor: '#E2E8F0', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>
                    ⚡ {lang === 'de' ? 'Heutige kJ (max. 7000):' : lang === 'fr' ? 'kJ du jour (max 7000) :' : lang === 'en' ? 'Today’s kJ (max 7000):' : 'kJ oggi (max 7000):'}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <TextInput
                      nativeID="athlete-self-kj-plan"
                      keyboardType="numeric"
                      value={activeOverrideKj !== null ? String(activeOverrideKj) : String(M.toNum(activeAthleteDay.kj) || 0)}
                      onChangeText={(v) => handleChangeAthleteKj(activeAthleteDayKey, v)}
                      style={{
                        width: 82,
                        paddingVertical: 5,
                        paddingHorizontal: 8,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: '#94A3B8',
                        backgroundColor: '#F8FAFC',
                        fontSize: 13,
                        fontWeight: 'bold',
                        color: '#0F172A',
                        textAlign: 'center',
                      }}
                    />
                    {activeOverrideKj !== null ? (
                      <TouchableOpacity
                        onPress={() => handleChangeAthleteKj(activeAthleteDayKey, null)}
                        style={{ paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, backgroundColor: '#E2E8F0' }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#334155' }}>↺ {lang === 'de' ? 'Plan' : lang === 'fr' ? 'Plan' : lang === 'en' ? 'Plan' : 'Piano'}</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              ) : null}

              {/* Nota Specifica Giornaliera per Atleta / Fitness */}
              {(normPaz?.metodo === 'ATLETA' || normPaz?.metodo === 'FITNESS') && daily?.curAthleteDay?.nota_giorno && daily.curAthleteDay.mostra_nota_giorno !== false ? (
                <View style={{ marginTop: 10, padding: 9, backgroundColor: '#F8FAFC', borderRadius: 8, borderWidth: 1, borderColor: '#CBD5E1' }}>
                  <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A', marginBottom: 2 }}>
                    {t.doctorDayNotesFor || 'Indicazioni di Federico Baldassarre per'} {trDayLabel(currentDayLabel, lang)}:
                  </Text>
                  <Text style={{ fontSize: 12, color: '#334155', lineHeight: 18 }}>
                    {daily.curAthleteDay.nota_giorno}
                  </Text>
                </View>
              ) : null}

              {/* Barra Rapida Inline: Cambio Giorno (Atleta) & Cambio Modalità */}
              {normPaz?.metodo === 'ATLETA' && athleteDays.length > 0 ? (
                <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderColor: '#E2E8F0' }}>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    {athleteDays.map((g) => {
                      const active = g.id === activeAthleteDay?.id;
                      const isTodayChip = toIsoDateKey(g.data, '') === todayIsoKey;
                      const todayChipLbl = lang === 'de' ? 'HEUTE' : lang === 'fr' ? 'AUJ.' : lang === 'en' ? 'TODAY' : 'OGGI';
                      return (
                        <TouchableOpacity
                          key={g.id}
                          onPress={() => setAthleteDayId(g.id)}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                            borderRadius: 8,
                            borderWidth: active ? 1.5 : 1,
                            borderColor: active ? LIME_DARK : (isTodayChip ? '#16A34A' : '#CBD5E1'),
                            backgroundColor: active ? '#F7FEE7' : (isTodayChip ? '#F0FDF4' : '#F8FAFC'),
                          }}
                        >
                          <Text style={{ fontSize: 11, fontWeight: active ? '800' : '600', color: active ? LIME_TEXT : (isTodayChip ? '#166534' : '#334155') }}>
                            {isTodayChip ? `${todayChipLbl} • ` : ''}{trDayLabel(g.nome, lang)} ({g.data})
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              ) : null}

              {!isFixedMode ? (
                <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderColor: '#E2E8F0', flexDirection: 'row', gap: 6 }}>
                  {[
                    ['PIATTO', `🍽️ ${t.modePlate || 'Componi Piatto'}`],
                    ['DIARIO', `🎯 ${t.modeDiary || 'Diario Libero'}`],
                    ['RICETTE', `🥗 ${t.modeRecipes || 'Ricettario'}`],
                  ].map(([mId, mLbl]) => {
                    const active = dietMode === mId;
                    return (
                      <TouchableOpacity
                        key={mId}
                        onPress={() => {
                          setDietMode(mId);
                          if (mId === 'RICETTE' && daily && (!results.Colazione || results.Colazione.length === 0)) {
                            setResults(M.generateAllMeals(RECIPES, { daily, prepMode, mealKinds, flt, season, bad, pantry }));
                          }
                        }}
                        style={{
                          flex: 1,
                          paddingVertical: 6,
                          paddingHorizontal: 6,
                          borderRadius: 8,
                          borderWidth: active ? 1.5 : 1,
                          borderColor: active ? '#0F172A' : '#CBD5E1',
                          backgroundColor: active ? '#0F172A' : '#F8FAFC',
                          alignItems: 'center',
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '700', color: active ? '#A3E635' : '#334155', textAlign: 'center' }} numberOfLines={1}>
                          {mLbl}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : null}
            </View>

            {/* Card Peri-Workout per Atleta */}
            <PeriWorkoutCard
              daily={daily}
              lang={lang}
              allowSelfRecovery={Boolean(normPaz?.metodo === 'ATLETA' && normPaz?.allow_self_kj_atleta)}
              customRecovery={customRecovery}
              onChangeCustomRecovery={setCustomRecovery}
              allowCustomIntra={Boolean(normPaz?.allow_custom_intra_diario && normPaz?.metodo === 'ATLETA')}
              customIntraC={customIntraC}
              onChangeCustomIntra={handleChangeCustomIntra}
            />

            {/* Protocollo Integratori (richiudibile) */}
            <SupplementsPanel paziente={normPaz} daily={daily} lang={lang} />

            {/* Avviso visivo quando si visualizza/compila un giorno diverso da Oggi */}
            {isViewingDifferentDay ? (
              <View
                style={{
                  backgroundColor: '#FFFBEB',
                  borderWidth: 1,
                  borderColor: '#F59E0B',
                  borderRadius: 10,
                  padding: 10,
                  marginBottom: 10,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#92400E' }}>
                    📅{' '}
                    {lang === 'de'
                      ? `Du bearbeitest: ${activeAthleteDay?.data || activeLogIsoKey} (nicht heute)`
                      : lang === 'fr'
                      ? `Vous consultez le ${activeAthleteDay?.data || activeLogIsoKey} (pas aujourd'hui)`
                      : lang === 'en'
                      ? `Viewing ${activeAthleteDay?.data || activeLogIsoKey} (not today)`
                      : `Stai visualizzando il ${activeAthleteDay?.data || activeLogIsoKey} (non è oggi)`}
                  </Text>
                  <Text style={{ fontSize: 11, color: '#78350F', marginTop: 2 }}>
                    {lang === 'de'
                      ? 'Auswahlen werden getrennt für dieses Datum gespeichert.'
                      : lang === 'fr'
                      ? 'Les choix sont enregistrés séparément pour cette date.'
                      : lang === 'en'
                      ? 'Selections are saved separately for this date.'
                      : 'Le spunte e gli alimenti vengono salvati separatamente su questa data.'}
                  </Text>
                </View>
                {hasTodayInAthleteDays ? (
                  <TouchableOpacity
                    onPress={() => setAthleteDayId(null)}
                    style={{ backgroundColor: '#0F172A', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8 }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#A3E635' }}>
                      {lang === 'de' ? 'Zu Heute' : lang === 'fr' ? "Aujourd'hui" : lang === 'en' ? 'Go to Today' : 'Torna a Oggi'}
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}

{/* Modalità 1: Componi Piatto Semplice */}
{dietMode === 'PIATTO' ? (
  <ComponiPiattoView
    daily={daily}
    flt={flt}
    bad={bad ? bad.split(',').map((x) => x.trim()) : []}
    isFixedMode={false}
    consumedItems={consumedPlateItems}
    onToggleConsumed={handleToggleConsumedPlate}
    customPlateGrams={customPlateGrams}
    onSetCustomPlateGrams={handleSetCustomPlateGrams}
    onResetMealCustomGrams={handleResetMealCustomGrams}
    patientFoodPrefs={patientFoodPrefs}
    diaryEntries={diaryEntries}
    onRemoveDiaryEntry={handleRemoveDiaryEntry}
    consumedRecipes={consumedRecipes}
    onRemoveConsumedRecipe={handleRemoveConsumedRecipe}
    skippedMeals={skippedPlateMeals}
    onToggleSkipMeal={handleToggleSkipPlateMeal}
    todayDayKey={todayMenuDayKey}
    onSaveDayToMenu={isFixedMode && normPaz?.modalita_uso === 'PIATTO' ? (dayMealsPayload) => {
      setWeekPlan((prev) => ({
        ...prev,
        [todayMenuDayKey]: dayMealsPayload,
      }));
    } : null}
    lang={lang}
  />
) : null}

{/* Modalità 2: Ricettario B-sportlab */}
{dietMode === 'RICETTE' ? (
  <View>
    {/* Selezione chiara del tempo di preparazione (senza scorrimento nascosto su mobile) */}
    <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, padding: 10, marginBottom: 10 }}>
      <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#475569', marginBottom: 6 }}>
        ⏱️ {lang === 'de' ? 'Wie viel Zeit hast du zum Kochen?' : lang === 'fr' ? 'Temps disponible pour cuisiner :' : lang === 'en' ? 'Time available to cook:' : 'Quanto tempo hai per cucinare?'}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {M.MOODS.map(([k]) => {
          const active = prepMode === k;
          return (
            <TouchableOpacity
              key={k}
              onPress={() => startWithQuiz(k)}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 7,
                borderRadius: 8,
                borderWidth: active ? 1.5 : 1,
                borderColor: active ? LIME_DARK : '#CBD5E1',
                backgroundColor: active ? '#F7FEE7' : '#FFFFFF',
              }}
            >
              <Text style={{ fontSize: 11.5, fontWeight: active ? '800' : '600', color: active ? LIME_TEXT : '#334155' }}>
                {t.moods[k]?.at(0) || k}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>

    {shopDay && shopDay !== initialDay ? (
      <View style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#93C5FD', borderRadius: 8, paddingVertical: 6, paddingHorizontal: 10, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#1E3A8A', flex: 1 }}>
          📅 {lang === 'de' ? `Wochenplan-Auswahl für: ${t.days?.[shopDay] || shopDay}` : lang === 'fr' ? `Sélection menu pour : ${t.days?.[shopDay] || shopDay}` : lang === 'en' ? `Picking meal for: ${t.days?.[shopDay] || shopDay}` : `Stai scegliendo il piatto per: ${t.days?.[shopDay] || shopDay}`}
        </Text>
        <TouchableOpacity onPress={() => setTab('shop')}>
          <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#2563EB' }}>
            ← {t.tabShop || 'Menù'}
          </Text>
        </TouchableOpacity>
      </View>
    ) : null}

    {/* Selezione Pasti del Giorno */}
    <View style={s.row}>
      {M.MEALS.map((m) => (
        <TouchableOpacity key={m} style={[s.mBtn, meal === m && s.mAct]} onPress={() => setMeal(m)}>
          <Text style={[s.mTxt, meal === m && s.mTxtAct]}>{t.meals[m] || m}</Text>
        </TouchableOpacity>
      ))}
    </View>

    <View style={s.card}>
      {showMacro && curTarget ? (
        <Text style={s.rTag}>
          {t.meals[meal] || meal}: {macroLetters(lang).p} {curTarget.p}g | {macroLetters(lang).f} {curTarget.f}g | {macroLetters(lang).c} {curTarget.c}g
        </Text>
      ) : null}
      {(meal === 'Colazione' || meal === 'Merenda') ? (
        <View style={s.row}>
          {M.SWEET_SAVORY.map(([k]) => (
            <TouchableOpacity
              key={k}
              style={[s.mBtn, mealKinds[meal] === k && s.mAct]}
              onPress={() => setMealKinds((p) => ({ ...p, [meal]: k }))}
            >
              <Text style={[s.mTxt, mealKinds[meal] === k && s.mTxtAct]}>{t.kinds[k]}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
      <Text style={s.lbl}>{t.pantryLbl} {(t.meals[meal] || meal).toLowerCase()}?</Text>
      <TextInput
        style={s.tInp}
        placeholder={t.pantryPh}
        value={pantry[meal]}
        onChangeText={(v) => setPantry((p) => ({ ...p, [meal]: v }))}
      />
      {normPaz?.allow_ai_diario ? (
        <View style={{ marginTop: 8 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <TouchableOpacity
              disabled={pantryAiLoading}
              onPress={() => handleGeneratePantryRecipe(curTarget)}
              style={[s.btn, { flex: 2, backgroundColor: pantryAiLoading ? '#94A3B8' : '#0F172A', marginTop: 0 }]}
            >
              <Text style={[s.btnTxt, { color: '#A3E635', fontSize: 12 }]}>
                {pantryAiLoading
                  ? (lang === 'de' ? '⏳ KI erstellt Rezept...' : lang === 'fr' ? '⏳ Recette IA...' : lang === 'en' ? '⏳ Creating AI recipe...' : '⏳ Creazione ricetta AI...')
                  : (lang === 'de' ? '✨ KI-Rezept aus Vorrat' : lang === 'fr' ? '✨ Créer recette IA' : lang === 'en' ? '✨ Create AI recipe' : '✨ Crea ricetta AI con ciò che ho')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={pantryAiLoading}
              onPress={() => handlePickPantryPhoto(true)}
              style={{
                flex: 1,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: pantryPhotoData ? '#16A34A' : '#94A3B8',
                backgroundColor: pantryPhotoData ? '#DCFCE7' : '#F8FAFC',
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 6,
              }}
            >
              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: pantryPhotoData ? '#166534' : '#334155', textAlign: 'center' }}>
                {pantryPhotoData ? '📷 OK ✓' : (lang === 'de' ? '📷 Kühlschrank' : lang === 'fr' ? '📷 Frigo' : lang === 'en' ? '📷 Fridge' : '📷 Foto frigo')}
              </Text>
            </TouchableOpacity>
          </View>
          {pantryPhotoData?.previewUrl ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, backgroundColor: '#F8FAFC', padding: 6, borderRadius: 6, borderWidth: 1, borderColor: '#CBD5E1' }}>
              <Image source={{ uri: pantryPhotoData.previewUrl }} style={{ width: 42, height: 42, borderRadius: 4 }} />
              <Text style={{ flex: 1, fontSize: 11, color: '#334155', marginLeft: 8 }}>
                {lang === 'de' ? 'Kühlschrank-Foto bereit' : lang === 'fr' ? 'Photo frigo prête' : lang === 'en' ? 'Fridge photo ready' : 'Foto del frigo pronta per la ricetta AI'}
              </Text>
              <TouchableOpacity onPress={() => setPantryPhotoData(null)}>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#DC2626', padding: 4 }}>✕</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          {pantryAiErr ? (
            <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#DC2626', marginTop: 6 }}>⚠️ {pantryAiErr}</Text>
          ) : null}
        </View>
      ) : null}
    </View>

    {pantryAiResults[meal] ? (() => {
      const aiRec = pantryAiResults[meal];
      const isAiConsumed = consumedRecipes?.[meal]?.id === aiRec.id;
      return (
        <View style={[s.rCard, { borderLeftColor: '#0284C7', borderLeftWidth: 4, backgroundColor: '#F0F9FF' }]}>
          <Text style={[s.badge, { backgroundColor: '#0284C7', color: '#FFFFFF', alignSelf: 'flex-start', marginBottom: 4 }]}>
            ✨ {lang === 'de' ? 'KI-SPEZIALREZEPT FÜR DICH' : lang === 'fr' ? 'RECETTE IA SUR MESURE' : lang === 'en' ? 'AI CUSTOM RECIPE' : 'RICETTA AI SU MISURA'}
          </Text>
          <Text style={s.rTitle}>{aiRec.title}</Text>
          <Text style={[s.txt, { marginBottom: 6 }]}>
            <Text style={s.bTxt}>{t.useWord} </Text>{aiRec.ingredientsLabel}.
          </Text>
          <Text style={s.txt}>{aiRec.steps}</Text>
          {aiRec.warning ? (
            <Text style={{ fontSize: 10.5, color: '#B45309', marginTop: 4 }}>⚠️ {aiRec.warning}</Text>
          ) : null}
          <TouchableOpacity
            style={{
              marginTop: 8,
              paddingVertical: 8,
              paddingHorizontal: 10,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: isAiConsumed ? '#16A34A' : '#0284C7',
              backgroundColor: isAiConsumed ? '#DCFCE7' : '#FFFFFF',
              alignItems: 'center',
            }}
            onPress={() => handleToggleConsumedRecipe(aiRec, meal)}
          >
            <Text style={{ fontSize: 12, fontWeight: 'bold', color: isAiConsumed ? '#166534' : '#0369A1' }}>
              {isAiConsumed
                ? (lang === 'de' ? '☑️ Heute gegessen (in Tagebuch & Teller)' : lang === 'fr' ? '☑️ Mangée aujourd’hui (Journal & Assiette)' : lang === 'en' ? '☑️ Eaten today (in Diary & Plate)' : '☑️ Ho mangiato questa ricetta (sincronizzata)')
                : (lang === 'de' ? '🍽️ Als gegessen markieren' : lang === 'fr' ? '🍽️ J’ai mangé cette recette' : lang === 'en' ? '🍽️ I ate this recipe' : '🍽️ Ho mangiato questa ricetta')}
            </Text>
          </TouchableOpacity>
        </View>
      );
    })() : null}

    {(results[meal] || []).map((it, i) => (
          <RecipeCard
            key={it.id}
            it={it}
            isBest={i === 0}
            isPeriWorkout={curTarget.isPeriWorkout}
            isAdded={weekPlan[shopDay]?.[it.m]?.id === it.id}
            isFav={favs.includes(it.id)}
            isConsumed={consumedRecipes?.[it.m || meal]?.id === it.id}
            shopDay={shopDay}
            flt={flt}
            showMacro={showMacro}
            lang={lang}
            onToggleFav={() => setFavs((p) => (p.includes(it.id) ? p.filter((x) => x !== it.id) : [...p, it.id]))}
            onAdd={() => {
              setWeekPlan((p) => ({ ...p, [shopDay]: { ...p[shopDay], [it.m]: it } }));
              if (pickingFromShop) {
                setPickingFromShop(false);
                setTab('shop');
              }
            }}
            onToggleConsumed={(recWithDosi) => handleToggleConsumedRecipe(recWithDosi, it.m || meal)}
          />
        ))}
        <TouchableOpacity
          style={[s.btn, { backgroundColor: LIME_ACCENT, borderWidth: 1, borderColor: LIME_DARK, marginTop: 6, marginBottom: 12 }]}
          onPress={shuffleMeal}
        >
          <Text style={[s.btnTxt, { color: TEXT_DARK }]}>{t.shuffleBtn} ({t.meals[meal] || meal})</Text>
        </TouchableOpacity>
      </View>
) : null}

{/* Modalità 3: Diario Libero */}
{dietMode === 'DIARIO' ? (
  <DiarioLiberoView
    daily={daily}
    diaryEntries={diaryEntries}
    prevDiaryEntries={prevDiaryEntries}
    onAddEntry={handleAddDiaryEntry}
    onRemoveEntry={handleRemoveDiaryEntry}
    consumedPlateItems={consumedPlateItems}
    periConsumed={periConsumed}
    onTogglePeri={handleTogglePeriConsumed}
    allowCustomIntra={Boolean(normPaz?.allow_custom_intra_diario && normPaz?.metodo === 'ATLETA')}
    customIntraC={customIntraC}
    onChangeCustomIntra={handleChangeCustomIntra}
    intraAdjustMode={intraAdjustMode}
    onChangeIntraAdjustMode={setIntraAdjustMode}
    allowSelfRecovery={Boolean(normPaz?.metodo === 'ATLETA' && normPaz?.allow_self_kj_atleta)}
    allowAiDiario={Boolean(normPaz?.allow_ai_diario)}
    patientCode={paziente?.codice || ''}
    customRecovery={customRecovery}
    onChangeCustomRecovery={setCustomRecovery}
    customFoods={customFoods}
    onAddCustomFood={handleAddCustomFood}
    onRemoveCustomFood={handleRemoveCustomFood}
    weekPlan={weekPlan}
    shopDay={shopDay}
    todayDayKey={todayMenuDayKey}
    hideMacros={hideMacros}
    consumedRecipes={consumedRecipes}
    onRemoveConsumedRecipe={handleRemoveConsumedRecipe}
    onLoadPlannedRecipe={(mKey, rec) => {
      if (rec && daily?.mealTargets?.[mKey]) {
        const tm = daily.mealTargets[mKey];
        handleToggleConsumedRecipe(M.calcOne(rec, tm.c, tm.p, tm.f, M.shouldOmitPeriVeggies(tm, daily?.peso)), mKey);
      } else if (rec) {
        handleToggleConsumedRecipe(rec, mKey);
      }
    }}
    onSaveDayToMenu={(dayMealsPayload) => {
      setWeekPlan((prev) => ({
        ...prev,
        [todayMenuDayKey]: dayMealsPayload,
      }));
    }}
    onRemovePlateItem={(mKey, itemId) => handleToggleConsumedPlate(mKey, itemId, {})}
    flt={flt}
    bad={bad ? bad.split(',').map((x) => x.trim()) : []}
    lang={lang}
  />
) : null}
          </View>
        ) : null}

        {tab === 'tips' ? (
          <TipsTab lang={lang} metodo={normPaz?.metodo} />
        ) : null}

        {tab === 'prefs' ? (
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

        {tab === 'favs' ? (
          <FavsTab
            recipes={RECIPES}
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

        {tab === 'shop' ? (
          <ShopTab
            targetDays={allTargetDays}
            shopDay={shopDay}
            setShopDay={setShopDay}
            weekPlan={weekPlan}
            setWeekPlan={setWeekPlan}
            flt={flt}
            bad={bad ? bad.split(',').map((x) => x.trim()).filter(Boolean) : []}
            allowAiDiario={Boolean(normPaz?.allow_ai_diario)}
            patientCode={paziente?.codice || ''}
            daily={daily}
            paziente={normPaz}
            athleteDays={athleteDays}
            customFoods={customFoods}
            hideMacros={hideMacros}
            lang={lang}
            onSelectMealToPick={(m) => {
              setPickingFromShop(true);
              setMeal(m);
              setDietMode('RICETTE');
              setQuizDone(true);
              if (daily && (!results[m] || results[m].length === 0)) {
                setResults(M.generateAllMeals(RECIPES, { daily, prepMode, mealKinds, flt, season, bad, pantry }));
              }
              setTab('calc');
            }}
            onFillDay={(targetDay, overwrite) => {
              setWeekPlan((prev) =>
                M.fillDayMeals(
                  prev,
                  targetDay,
                  RECIPES,
                  { daily, prepMode, mealKinds, flt, season, bad, pantry },
                  overwrite
                )
              );
            }}
          />
        ) : null}

        {tab === 'profile' ? (
          <ProfileTab
            paziente={normPaz}
            daily={daily}
            results={results}
            weekPlan={weekPlan}
            setWeekPlan={setWeekPlan}
            shopDay={shopDay}
            flt={flt}
            setFlt={setFlt}
            season={season}
            setSeason={setSeason}
            bad={bad}
            setBad={setBad}
            favs={favs}
            setFavs={setFavs}
            recipes={RECIPES}
            meal={meal}
            setMeal={setMeal}
            showMacro={showMacro}
            onLogout={handleLogout}
            lang={lang}
            setLang={setLang}
            pesoOggi={pesoOggi}
            setPesoOggi={setPesoOggi}
            handleSaveWeight={handleSaveWeight}
            onDeleteWeight={handleDeleteWeight}
            pesoMsg={pesoMsg}
            onOpenTour={() => setShowTour(true)}
            onManualSync={() => checkSilentUpdate(true)}
            stravaStatus={stravaStatus}
            stravaLoading={stravaLoading}
            stravaErr={stravaErr}
            onConnectStrava={handleConnectStrava}
            onSyncStrava={handleSyncStravaToday}
            onDisconnectStrava={handleDisconnectStrava}
          />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
  }

  const rootBg = (!role && !paziente) || (role !== 'doctor' && !paziente && !loading) ? '#050505' : '#F8FAFC';

  return (
    <ErrorBoundary>
      <View style={{ flex: 1, minHeight: 0, width: '100%', backgroundColor: rootBg }}>
        {screenContent}
        {silentUpdateMsg ? (
          <View
            style={{
              position: 'absolute',
              top: 20,
              left: 20,
              right: 20,
              zIndex: 99999,
              backgroundColor: '#0F172A',
              borderColor: LIME_ACCENT,
              borderWidth: 1.5,
              borderRadius: 12,
              paddingVertical: 12,
              paddingHorizontal: 16,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.35,
              shadowRadius: 8,
              elevation: 8,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: 13, textAlign: 'center' }}>
              {silentUpdateMsg}
            </Text>
          </View>
        ) : null}
        {showTour ? (
          <TourGuidatoModal
            visible={showTour}
            onClose={() => setShowTour(false)}
            paziente={normPaz}
            lang={lang}
          />
        ) : null}
        {showFitnessBuilder && normPaz?.metodo === 'FITNESS' ? (
          <Modal visible={true} transparent animationType="fade" onRequestClose={closeFitnessBuilder}>
            <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.72)', justifyContent: 'center', alignItems: 'center', padding: 14 }}>
              <View style={{ backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, width: '100%', maxWidth: 460, maxHeight: '92%' }}>
                <View style={s.rowBet}>
                  <Text style={[s.bold, { fontSize: 15, color: '#0F172A' }]}>
                    ⚡ {lang === 'de' ? 'Heutiges Training anpassen' : lang === 'fr' ? 'Séance d’entraînement du jour' : lang === 'en' ? 'Set Today’s Workout' : 'Allenamento libero di oggi'}
                  </Text>
                  <TouchableOpacity onPress={closeFitnessBuilder}>
                    <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#64748B', padding: 4 }}>✕</Text>
                  </TouchableOpacity>
                </View>

                <ScrollView style={{ maxHeight: 510, marginTop: 8 }} showsVerticalScrollIndicator={false}>
                  {/* Sincronia Strava se abilitata dal Dottore */}
                  {normPaz?.allow_strava_amatore ? (
                    <View style={{ backgroundColor: '#FFF7ED', borderWidth: 1, borderColor: '#FDBA74', borderRadius: 10, padding: 10, marginBottom: 10 }}>
                      <View style={s.rowBet}>
                        <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#9A3412', flex: 1 }}>
                          🟠 Strava {stravaStatus?.connected ? `(${stravaStatus.athleteName || 'OK'})` : ''}
                        </Text>
                        <TouchableOpacity
                          disabled={stravaLoading}
                          onPress={async () => {
                            if (!stravaStatus?.connected) {
                              handleConnectStrava();
                              return;
                            }
                            const res = await handleSyncStravaToday();
                            const w = res?.todayWorkout;
                            if (w) {
                              setFitDraft({
                                activity: w.activity || 'cycling',
                                durationMin: String(w.durationMin || 60),
                                intensity: w.intensity || 'leggera',
                                slot: w.slot || 'lunch',
                                summary: w.activityName || '',
                                transcript: '',
                              });
                            }
                          }}
                          style={{ backgroundColor: '#EA580C', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 7 }}
                        >
                          <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#FFFFFF' }}>
                            {stravaLoading
                              ? '⏳...'
                              : stravaStatus?.connected
                              ? (lang === 'de' ? '🔄 Von Strava laden' : lang === 'fr' ? '🔄 Charger de Strava' : lang === 'en' ? '🔄 Sync from Strava' : '🔄 Carica da Strava')
                              : (lang === 'de' ? 'Mit Strava verbinden' : lang === 'fr' ? 'Connecter Strava' : lang === 'en' ? 'Connect Strava' : 'Collega Strava')}
                          </Text>
                        </TouchableOpacity>
                      </View>
                      {stravaErr ? (
                        <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#DC2626', marginTop: 4 }}>⚠️ {stravaErr}</Text>
                      ) : null}
                    </View>
                  ) : null}

                  {/* Dettatura AI (se allow_ai_diario attivo) */}
                  {normPaz?.allow_ai_diario ? (
                    <View style={{ backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#6EE7B7', borderRadius: 10, padding: 10, marginBottom: 12 }}>
                      <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#065F46', marginBottom: 6 }}>
                        🎙️ {lang === 'de' ? 'Training diktieren oder beschreiben (KI)' : lang === 'fr' ? 'Dicter ou décrire la séance (IA)' : lang === 'en' ? 'Dictate or describe your workout (AI)' : 'Detta o scrivi l’allenamento (AI)'}
                      </Text>
                      <TouchableOpacity
                        disabled={fitAiLoading}
                        onPress={handleToggleFitVoice}
                        style={{
                          backgroundColor: fitAiRecording ? '#DC2626' : '#047857',
                          borderRadius: 8,
                          paddingVertical: 10,
                          alignItems: 'center',
                          marginBottom: 8,
                        }}
                      >
                        <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#FFFFFF' }}>
                          {fitAiRecording
                            ? (lang === 'de' ? '⏹️ Stoppen & ausfüllen' : lang === 'fr' ? '⏹️ Arrêter & préremplir' : lang === 'en' ? '⏹️ Stop & fill preview' : '⏹️ Ferma e compila riepilogo')
                            : fitAiLoading
                            ? (lang === 'de' ? '⏳ KI analysiert...' : lang === 'fr' ? '⏳ Analyse IA...' : lang === 'en' ? '⏳ Analyzing...' : '⏳ Analisi AI...')
                            : (lang === 'de' ? '🎙️ Sprachaufnahme starten' : lang === 'fr' ? '🎙️ Enregistrer à la voix' : lang === 'en' ? '🎙️ Speak workout' : '🎙️ Tocca per dettare a voce')}
                        </Text>
                      </TouchableOpacity>
                      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                        <TextInput
                          style={[s.inp, { flex: 1, marginBottom: 0, outlineStyle: 'none', backgroundColor: '#FFFFFF' }]}
                          placeholder={lang === 'de' ? 'z.B. 1h30 locker Rad in der Mittagspause' : lang === 'fr' ? 'Ex. 1h30 vélo facile à midi' : lang === 'en' ? 'E.g. 1h30 easy ride at lunchtime' : 'Es. 1h30 bici blanda in pausa pranzo'}
                          value={fitAiText}
                          onChangeText={setFitAiText}
                        />
                        <TouchableOpacity
                          disabled={!fitAiText.trim() || fitAiLoading || fitAiRecording}
                          onPress={() => runFitnessAiParse({ mode: 'workout_text', textStr: fitAiText })}
                          style={{
                            backgroundColor: !fitAiText.trim() || fitAiLoading ? '#94A3B8' : '#0F172A',
                            borderRadius: 8,
                            paddingVertical: 9,
                            paddingHorizontal: 10,
                          }}
                        >
                          <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#FFFFFF' }}>✨ OK</Text>
                        </TouchableOpacity>
                      </View>
                      {fitDraft.transcript ? (
                        <Text style={{ fontSize: 10.5, color: '#047857', fontStyle: 'italic', marginTop: 6 }}>
                          🗣️ "{fitDraft.transcript}"
                        </Text>
                      ) : null}
                      {fitAiErr ? (
                        <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#DC2626', marginTop: 6 }}>⚠️ {fitAiErr}</Text>
                      ) : null}
                    </View>
                  ) : null}

                  {/* 1. Attività */}
                  <Text style={s.lbl}>
                    1. {lang === 'de' ? 'Sportart' : lang === 'fr' ? 'Activité' : lang === 'en' ? 'Activity' : 'Attività'}
                  </Text>
                  <View style={[s.chips, { marginBottom: 10 }]}>
                    {[
                      ['cycling', lang === 'de' ? '🚴 Rad' : lang === 'fr' ? '🚴 Vélo' : lang === 'en' ? '🚴 Cycling' : '🚴 Bici'],
                      ['running', lang === 'de' ? '🏃 Laufen' : lang === 'fr' ? '🏃 Course' : lang === 'en' ? '🏃 Running' : '🏃 Corsa'],
                      ['swimming', lang === 'de' ? '🏊 Schwimmen' : lang === 'fr' ? '🏊 Natation' : lang === 'en' ? '🏊 Swimming' : '🏊 Nuoto'],
                      ['gym', lang === 'de' ? '🏋️ Kraft' : lang === 'fr' ? '🏋️ Muscu' : lang === 'en' ? '🏋️ Gym' : '🏋️ Palestra'],
                      ['walking', lang === 'de' ? '🚶 Gehen' : lang === 'fr' ? '🚶 Marche' : lang === 'en' ? '🚶 Walking' : '🚶 Camminata'],
                    ].map(([actId, actLbl]) => (
                      <TouchableOpacity
                        key={actId}
                        onPress={() => setFitDraft((p) => ({ ...p, activity: actId }))}
                        style={[s.chip, fitDraft.activity === actId && s.chipAct]}
                      >
                        <Text style={[s.cTxt, fitDraft.activity === actId && s.cTxtAct]}>{actLbl}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {/* 2. Durata */}
                  <Text style={s.lbl}>
                    2. {lang === 'de' ? 'Dauer (Minuten)' : lang === 'fr' ? 'Durée (minutes)' : lang === 'en' ? 'Duration (minutes)' : 'Durata (minuti)'}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                    {[30, 45, 60, 90, 120].map((mVal) => (
                      <TouchableOpacity
                        key={mVal}
                        onPress={() => setFitDraft((p) => ({ ...p, durationMin: String(mVal) }))}
                        style={[s.chip, Number(fitDraft.durationMin) === mVal && s.chipAct]}
                      >
                        <Text style={[s.cTxt, Number(fitDraft.durationMin) === mVal && s.cTxtAct]}>{mVal}'</Text>
                      </TouchableOpacity>
                    ))}
                    <TextInput
                      value={String(fitDraft.durationMin || '')}
                      onChangeText={(txt) => setFitDraft((p) => ({ ...p, durationMin: txt.replace(/[^0-9]/g, '') }))}
                      keyboardType="numeric"
                      style={[s.inp, { width: 64, textAlign: 'center', marginBottom: 0, paddingVertical: 5, outlineStyle: 'none' }]}
                    />
                  </View>

                  {/* 3. Intensità a 4 livelli */}
                  <Text style={s.lbl}>
                    3. {lang === 'de' ? 'Intensität (4 Stufen)' : lang === 'fr' ? 'Intensité (4 niveaux)' : lang === 'en' ? 'Intensity (4 levels)' : 'Intensità (4 livelli)'}
                  </Text>
                  <View style={{ gap: 6, marginBottom: 10 }}>
                    {[
                      ['recupero', lang === 'de' ? '🟢 Erholung (sehr leicht / lockeres Ausrollen)' : lang === 'fr' ? '🟢 Récupération (très facile / décrassage)' : lang === 'en' ? '🟢 Recovery (very easy / spin)' : '🟢 Recupero (molto facile / defaticamento)'],
                      ['leggera', lang === 'de' ? '🔵 Leicht (ruhiges Tempo, lockeres Reden möglich)' : lang === 'fr' ? '🔵 Légère (allure douce, discussion facile)' : lang === 'en' ? '🔵 Light (easy conversational pace)' : '🔵 Leggera (ritmo blando, parli senza fatica)'],
                      ['media', lang === 'de' ? '🟡 Mittel (zügiges Tempo, kurze Sätze)' : lang === 'fr' ? '🟡 Modérée (rythme soutenu, phrases courtes)' : lang === 'en' ? '🟡 Moderate (steady pace, short phrases)' : '🟡 Media (ritmo sostenuto, frasi brevi)'],
                      ['intensa', lang === 'de' ? '🔴 Intensiv (hart, Intervalle / Wettkampf)' : lang === 'fr' ? '🔴 Intense (effort élevé / fractionné)' : lang === 'en' ? '🔴 Intense (hard intervals / race pace)' : '🔴 Intensa (alta fatica / ripetute / gara)'],
                    ].map(([intId, intLbl]) => {
                      const act = fitDraft.intensity === intId;
                      return (
                        <TouchableOpacity
                          key={intId}
                          onPress={() => setFitDraft((p) => ({ ...p, intensity: intId }))}
                          style={{
                            paddingVertical: 7,
                            paddingHorizontal: 10,
                            borderRadius: 8,
                            borderWidth: 1.5,
                            borderColor: act ? '#0284C7' : '#E2E8F0',
                            backgroundColor: act ? '#E0F2FE' : '#F8FAFC',
                          }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: act ? 'bold' : '600', color: '#0F172A' }}>{intLbl}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* 4. Fascia oraria */}
                  <Text style={s.lbl}>
                    4. {lang === 'de' ? 'Wann trainierst du?' : lang === 'fr' ? 'Moment de la séance :' : lang === 'en' ? 'Workout time:' : 'Quando ti alleni?'}
                  </Text>
                  <View style={[s.chips, { marginBottom: 12 }]}>
                    {M.WORKOUT_SLOTS.filter(([k]) => k !== 'none').map(([k]) => (
                      <TouchableOpacity
                        key={k}
                        onPress={() => setFitDraft((p) => ({ ...p, slot: k }))}
                        style={[s.chip, fitDraft.slot === k && s.chipAct]}
                      >
                        <Text style={[s.cTxt, fitDraft.slot === k && s.cTxtAct]}>{t.slots?.[k] || k}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {/* RIEPILOGO PRIMA DI APPLICARE */}
                  {(() => {
                    const pesoVal = M.toNum(normPaz?.peso_visita) || 70;
                    const mins = Math.max(10, Math.min(480, parseFloat(String(fitDraft.durationMin || '60')) || 60));
                    const est = M.estimateFitnessWorkoutDelta({
                      activity: fitDraft.activity,
                      durationMin: mins,
                      intensity: fitDraft.intensity,
                      peso: pesoVal,
                      reintegroPct: normPaz?.fitness_reintegro_pct ?? 85,
                      riposo: normPaz?.piano_dati?.riposo_fitness || normPaz?.piano_dati?.off,
                    });
                    const rip = normPaz?.piano_dati?.riposo_fitness || { p: 135, f: 60, c: 180 };
                    const ripKcal = (M.toNum(rip.p) * 4) + (M.toNum(rip.f) * 9) + (M.toNum(rip.c) * 4);
                    const totPreviewKcal = ripKcal + est.deltaKcal;
                    const ml = macroLetters(lang);
                    return (
                      <View style={{ backgroundColor: '#0F172A', borderRadius: 10, padding: 12, marginBottom: 10 }}>
                        <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#38BDF8', textTransform: 'uppercase', marginBottom: 4 }}>
                          📋 {lang === 'de' ? 'Zusammenfassung vor dem Übernehmen' : lang === 'fr' ? 'Récapitulatif avant d’appliquer' : lang === 'en' ? 'Summary before applying' : 'Riepilogo prima di applicare'}
                        </Text>
                        <Text style={{ fontSize: 13.5, fontWeight: 'bold', color: '#FFFFFF' }}>
                          +{est.deltaKcal} kcal → {lang === 'de' ? 'Tagesziel' : lang === 'fr' ? 'Objectif jour' : lang === 'en' ? 'Daily target' : 'Totale giornata'}: ~{totPreviewKcal} kcal
                        </Text>
                        <Text style={{ fontSize: 11, color: est.isCarbBoost ? '#FBBF24' : est.isRestSplit ? '#4ADE80' : '#A3E635', fontWeight: 'bold', marginTop: 4 }}>
                          {est.isRestSplit
                            ? (lang === 'de'
                                ? `🟢 Gleiche Makroverteilung wie Ruhetag (${est.carbPct}% ${ml.c} / ${est.protPct}% ${ml.p} / ${est.fatPct}% ${ml.f}) — Erholung`
                                : lang === 'fr'
                                ? `🟢 Mêmes proportions que le jour de repos (${est.carbPct}% ${ml.c} / ${est.protPct}% ${ml.p} / ${est.fatPct}% ${ml.f}) — Récupération`
                                : lang === 'en'
                                ? `🟢 Same proportions as rest day (${est.carbPct}% ${ml.c} / ${est.protPct}% ${ml.p} / ${est.fatPct}% ${ml.f}) — Recovery`
                                : `🟢 Stesse proporzioni del giorno di riposo (${est.carbPct}% ${ml.c} / ${est.protPct}% ${ml.p} / ${est.fatPct}% ${ml.f}) — Recupero`)
                            : est.isCarbBoost
                            ? (lang === 'de'
                                ? `⚡ Kohlenhydrat-Fokus (${est.carbPct}% ${ml.c} / ${est.protPct}% ${ml.p} / ${est.fatPct}% ${ml.f}) für langes/intensives Training`
                                : lang === 'fr'
                                ? `⚡ Priorité glucides (${est.carbPct}% ${ml.c} / ${est.protPct}% ${ml.p} / ${est.fatPct}% ${ml.f}) pour séance longue/intense`
                                : lang === 'en'
                                ? `⚡ Higher-carb split (${est.carbPct}% ${ml.c} / ${est.protPct}% ${ml.p} / ${est.fatPct}% ${ml.f}) for long/intense session`
                                : `⚡ Ripartizione spinta sui carboidrati (${est.carbPct}% ${ml.c} / ${est.protPct}% ${ml.p} / ${est.fatPct}% ${ml.f}) — allenamento lungo o intenso`)
                            : (lang === 'de'
                                ? `✓ Ausgewogene Fitness-Aufteilung (${est.carbPct}% ${ml.c} / ${est.protPct}% ${ml.p} / ${est.fatPct}% ${ml.f})`
                                : lang === 'fr'
                                ? `✓ Répartition Fitness standard (${est.carbPct}% ${ml.c} / ${est.protPct}% ${ml.p} / ${est.fatPct}% ${ml.f})`
                                : lang === 'en'
                                ? `✓ Standard Fitness split (${est.carbPct}% ${ml.c} / ${est.protPct}% ${ml.p} / ${est.fatPct}% ${ml.f})`
                                : `✓ Ripartizione Fitness standard (${est.carbPct}% ${ml.c} / ${est.protPct}% ${ml.p} / ${est.fatPct}% ${ml.f})`)}
                        </Text>
                        <Text style={{ fontSize: 10.5, color: '#94A3B8', marginTop: 3 }}>
                          {lang === 'de'
                            ? `Kohlenhydrate werden automatisch um "${t.slots?.[fitDraft.slot] || fitDraft.slot}" gebündelt.`
                            : lang === 'fr'
                            ? `Glucides concentrés autour de « ${t.slots?.[fitDraft.slot] || fitDraft.slot} ».`
                            : lang === 'en'
                            ? `Carbs automatically focused around "${t.slots?.[fitDraft.slot] || fitDraft.slot}".`
                            : `I carboidrati vengono distribuiti automaticamente attorno a "${t.slots?.[fitDraft.slot] || fitDraft.slot}".`}
                        </Text>
                        {mins >= 90 && fitDraft.intensity === 'intensa' ? (
                          <View style={{ marginTop: 8, backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#F59E0B', borderRadius: 7, padding: 8 }}>
                            <Text style={{ fontSize: 11, fontWeight: '700', color: '#92400E', lineHeight: 15 }}>
                              {getFitnessIntraCarbAdvice(lang)}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    );
                  })()}
                </ScrollView>

                <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                  {selfFitnessWorkout?.active ? (
                    <TouchableOpacity
                      onPress={() => {
                        stravaAutoAppliedRef.current = `${(normPaz?.codice || '').trim().toUpperCase()}_${todayIsoKey}`;
                        setSelfFitnessWorkout(null);
                        closeFitnessBuilder();
                      }}
                      style={{ flex: 1, paddingVertical: 11, borderRadius: 8, backgroundColor: '#E2E8F0', alignItems: 'center' }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155' }}>
                        ↺ {lang === 'de' ? 'Zurücksetzen' : lang === 'fr' ? 'Réinitialiser' : lang === 'en' ? 'Reset' : 'Ripristina'}
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      onPress={closeFitnessBuilder}
                      style={{ flex: 1, paddingVertical: 11, borderRadius: 8, backgroundColor: '#E2E8F0', alignItems: 'center' }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155' }}>
                        {lang === 'de' ? 'Abbrechen' : lang === 'fr' ? 'Annuler' : lang === 'en' ? 'Cancel' : 'Annulla'}
                      </Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    onPress={applyFitDraftToDay}
                    style={{ flex: 2, paddingVertical: 11, borderRadius: 8, backgroundColor: '#16A34A', alignItems: 'center' }}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#FFFFFF' }}>
                      ✓ {lang === 'de' ? 'Für heute übernehmen' : lang === 'fr' ? 'Appliquer à la journée' : lang === 'en' ? 'Apply to today' : 'Applica alla giornata'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        ) : null}
        <ConfirmModalContainer />
      </View>
    </ErrorBoundary>
  );
}
