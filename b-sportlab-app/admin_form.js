import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Text, View, TextInput, TouchableOpacity, ScrollView, Linking, Alert, Modal, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { confirmAction } from './confirm';
import { s } from './stile';
import * as M from './motore';
import { calcolaAntropometria, generaCodiceSicuro, COLORBLIND_PALETTE, formatDiagnosiClinica } from './antropometria';
import {
  calcolaAntropometriaServer,
  scansionaSettimanaScreenshotAI,
  estraiAntropometriaAI,
  getIntervalsConfig,
  saveIntervalsConfig,
  importIntervalsWeek,
  syncIntervalsReports,
  getIntervalsReports,
  getPatientStravaDoctorSummary,
} from './supabase';
import { pickAndCompressPhotoWeb, openAntropoReportPdf, AntropoReportDetails } from './paziente_tabs';
import PlanAssistantModal from './plan_assistant_modal';

const LIME_DARK = '#4D7C0F';
const LIME_TEXT = '#3F6212';
const LIME_SOFT = '#F7FEE7';
const DOC_SUPP_STORAGE_KEY = '@bsportlab_doc_supplements_v1';

const safeNum = (v) => parseFloat(String(v ?? 0).replace(',', '.')) || 0;

const PROFILI_LIST = [
  {
    id: 'BENESSERE',
    label: '🌱 Benessere & Salute',
    desc: '1 sola giornata standard equilibrata, passi giornalieri (NEAT) e idratazione',
  },
  {
    id: 'FITNESS',
    label: '⚡ Fitness / Amatoriale',
    desc: 'Giorno di riposo muscolare + 1-3 tipologie di allenamento con calorie e carboidrati aumentati',
  },
  {
    id: 'ATLETA',
    label: '🔥 Atleta / Performance',
    desc: 'BMR x LAF + dispendio reale in kJ, peri-workout (intra/post) e microciclo a date reali (GG/MM/AAAA)',
  },
];

export default function AdminForm({
  cur,
  setCur,
  onBack,
  onSave,
  onPersistImmediate = null,
  onDelete,
  onNewPlanForExisting,
  linkedPlans = [],
  onSelectPlan,
  existingCodes = [],
  allPatients = [],
  isNew = false,
  initialCodice = '',
  onOpenPatientView = null,
  loading,
  msg,
}) {
  const [appUrl, setAppUrl] = useState(() => {
    if (typeof window !== 'undefined' && window.location && window.location.origin) {
      return window.location.origin;
    }
    return 'https://b-sportlab-app2.vercel.app';
  });

  // Stato per l'aggiunta rapida di un nuovo integratore
  const [newIntNome, setNewIntNome] = useState('');
  const [newIntDose, setNewIntDose] = useState('');
  const [newIntMomento, setNewIntMomento] = useState('colazione');

  // Libreria integratori frequenti del dottore
  const [docSuppLibrary, setDocSuppLibrary] = useState(M.DEFAULT_DOCTOR_SUPPLEMENTS || []);

  // Stato per la duplicazione mirata dei giorni Atleta
  const [dupSourceIdx, setDupSourceIdx] = useState(null);
  const [dupFeedback, setDupFeedback] = useState('');
  const [openMealCustomDayIdx, setOpenMealCustomDayIdx] = useState(null);
  const [collapsedAthleteDays, setCollapsedAthleteDays] = useState({});
  const [selectedFoodDiaryDate, setSelectedFoodDiaryDate] = useState(null);
  const [adminTab, setAdminTab] = useState('anagrafica'); // 'anagrafica' | 'piano' | 'note' | 'diario'

  // Stato per la generazione guidata del microciclo Atleta (data nel formato GG/MM/AAAA)
  const [athStartDate, setAthStartDate] = useState(
    cur.piano_dati?.data_inizio ? M.formatDateDMY(cur.piano_dati.data_inizio) : M.formatDateDMY(new Date())
  );
  const [athNumDays, setAthNumDays] = useState(String(cur.piano_dati?.giorni_atleta?.length || 5));

  // Stato per Visita Antropometrica & Plicometria (FITcompX)
  const [showAntropoModal, setShowAntropoModal] = useState(false);
  const [showComparisonModal, setShowComparisonModal] = useState(false);
  const [antropoForm, setAntropoForm] = useState({
    dataVisita: new Date().toLocaleDateString('it-IT'),
    peso: cur.peso_visita ? String(cur.peso_visita) : '',
    altezza: cur.anagrafica?.altezza ? String(cur.anagrafica.altezza) : '',
    fcr: '',
    tricipite: '',
    scapola: '',
    torace: '',
    addominale: '',
    iliaca: '',
    coscia: '',
    braccio: '',
    vita: '',
    fianchi: '',
    cosciaRadice: '',
    cosciaMediana: '',
    polso: '',
    gomito: '',
    ginocchio: '',
    caviglia: '',
  });
  const [antropoPreview, setAntropoPreview] = useState(null);
  const [antropoSuccessMsg, setAntropoSuccessMsg] = useState('');

  // Stato CoachPeaking / Screenshot AI (Solo Dottore)
  const [screenshotLoading, setScreenshotLoading] = useState(false);
  const [screenshotErr, setScreenshotErr] = useState('');
  const [screenshotPreview, setScreenshotPreview] = useState(null);

  // Stato Intervals.icu (Solo Dottore — invisibile al paziente)
  const [ivAthleteId, setIvAthleteId] = useState('');
  const [ivAlertEnabled, setIvAlertEnabled] = useState(true);
  const [ivLoading, setIvLoading] = useState(false);
  const [ivMsg, setIvMsg] = useState('');
  const [ivReports, setIvReports] = useState([]);

  // Stato Strava Amatore (Riepilogo sola lettura lato Dottore)
  const [stravaDocSummary, setStravaDocSummary] = useState(null);
  const [showAiAssistant, setShowAiAssistant] = useState(false);

  // Stato dettatura vocale / testo misure antropometriche (AI)
  const [antropoAiText, setAntropoAiText] = useState('');
  const [antropoAiLoading, setAntropoAiLoading] = useState(false);
  const [antropoAiRecording, setAntropoAiRecording] = useState(false);
  const [antropoAiFeedback, setAntropoAiFeedback] = useState(null);
  const [antropoAiErr, setAntropoAiErr] = useState('');
  const antropoRecorderRef = useRef(null);
  const antropoStreamRef = useRef(null);
  const antropoChunksRef = useRef([]);

  useEffect(() => {
    if (!showAntropoModal) {
      if (antropoStreamRef.current) {
        antropoStreamRef.current.getTracks().forEach((tr) => tr.stop());
        antropoStreamRef.current = null;
      }
      setAntropoAiRecording(false);
      setAntropoAiErr('');
      setAntropoAiFeedback(null);
    }
  }, [showAntropoModal]);

  const runAntropoAiExtract = async ({ audioBase64 = '', mimeType = 'audio/webm', text = '' } = {}) => {
    const cleanTxt = String(text || '').trim();
    if (!audioBase64 && !cleanTxt) return;
    setAntropoAiLoading(true);
    setAntropoAiErr('');
    try {
      const res = await estraiAntropometriaAI({
        audioBase64,
        mimeType,
        text: cleanTxt,
        currentValues: antropoForm,
        lang: 'it',
      });
      const ant = res?.antropo;
      if (!ant || !ant.fields || Object.keys(ant.fields).length === 0) {
        setAntropoAiErr('Nessuna misura riconosciuta: riprova specificando i valori (es. tricipite 8, vita 78).');
      } else {
        setAntropoForm((prev) => ({ ...prev, ...ant.fields }));
        setAntropoPreview(null);
        setAntropoAiFeedback({
          transcript: ant.transcript,
          count: Object.keys(ant.fields).length,
          missingFields: Array.isArray(ant.missingFields) ? ant.missingFields : [],
        });
        if (cleanTxt) setAntropoAiText('');
      }
    } catch (e) {
      setAntropoAiErr(`⚠️ ${e?.message || 'Errore estrazione AI'}`);
    } finally {
      setAntropoAiLoading(false);
    }
  };

  const handleToggleAntropoVoice = async () => {
    if (antropoAiRecording) {
      try {
        antropoRecorderRef.current?.stop();
      } catch (_) {}
      return;
    }
    if (
      Platform.OS !== 'web' ||
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof window.MediaRecorder === 'undefined'
    ) {
      setAntropoAiErr('Microfono disponibile da browser web (puoi comunque scrivere le misure qui sotto).');
      return;
    }
    try {
      setAntropoAiErr('');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      antropoStreamRef.current = stream;
      antropoChunksRef.current = [];
      const candidateTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/aac', 'audio/ogg'];
      const chosenType = candidateTypes.find((mt) => window.MediaRecorder.isTypeSupported && window.MediaRecorder.isTypeSupported(mt)) || '';
      const recorder = chosenType ? new window.MediaRecorder(stream, { mimeType: chosenType }) : new window.MediaRecorder(stream);
      antropoRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) antropoChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        setAntropoAiRecording(false);
        stream.getTracks().forEach((tr) => tr.stop());
        antropoStreamRef.current = null;
        const mimeType = recorder.mimeType || chosenType || 'audio/webm';
        const blob = new Blob(antropoChunksRef.current, { type: mimeType });
        if (blob.size < 400) {
          setAntropoAiErr('Audio troppo breve, riprova.');
          return;
        }
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result || '');
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
          runAntropoAiExtract({ audioBase64: base64, mimeType });
        };
        reader.readAsDataURL(blob);
      };
      recorder.start();
      setAntropoAiRecording(true);
    } catch (e) {
      setAntropoAiErr('Permesso microfono negato o non disponibile.');
      setAntropoAiRecording(false);
    }
  };

  useEffect(() => {
    const code = String(cur?.codice || '').trim().toUpperCase();
    const m = cur?.metodo || cur?.piano_dati?.metodo || 'BENESSERE';
    if (!code || isNew) {
      setIvAthleteId('');
      setIvReports([]);
      setStravaDocSummary(null);
      return;
    }
    if (m === 'ATLETA') {
      getIntervalsConfig(code).then((cfg) => {
        if (cfg) {
          setIvAthleteId(cfg.intervals_athlete_id || '');
          setIvAlertEnabled(cfg.intervals_alert_enabled !== false);
        }
      }).catch(() => {});
      getIntervalsReports({ codice: code, limit: 14 }).then((rows) => {
        setIvReports(Array.isArray(rows) ? rows : []);
      }).catch(() => {});
    }
    if (m === 'FITNESS' && (cur.allow_strava_amatore || cur.piano_dati?.allow_strava_amatore)) {
      getPatientStravaDoctorSummary(code).then((res) => {
        setStravaDocSummary(res || null);
      }).catch(() => {});
    }
  }, [cur?.codice, cur?.metodo, cur?.piano_dati?.metodo, isNew, cur?.allow_strava_amatore, cur?.piano_dati?.allow_strava_amatore]);

  const handleScanScheduleScreenshot = async () => {
    setScreenshotErr('');
    setScreenshotPreview(null);
    let pic = null;
    try {
      pic = await pickAndCompressPhotoWeb('it', 1400, 0.85);
    } catch (e) {
      setScreenshotErr(e?.message || 'Errore immagine');
      return;
    }
    if (!pic) return;
    setScreenshotLoading(true);
    try {
      const res = await scansionaSettimanaScreenshotAI({
        imageBase64: pic.base64,
        mimeType: pic.mimeType,
        note: `Data inizio microciclo corrente: ${athStartDate}`,
      });
      if (!res?.schedule?.days || res.schedule.days.length === 0) {
        throw new Error('Nessun giorno riconosciuto nello screenshot. Prova un’immagine più nitida.');
      }
      setScreenshotPreview(res.schedule);
    } catch (e) {
      setScreenshotErr(e?.message || 'Errore analisi screenshot AI');
    }
    setScreenshotLoading(false);
  };

  const applyExtractedDaysToAthlete = (extractedDays, sourceLabel) => {
    setCur((prev) => {
      const prevPiano = prev?.piano_dati || {};
      const existing = [...(prevPiano.giorni_atleta || [])];
      const hasSingleDatedItem =
        extractedDays.length === 1 &&
        Boolean(extractedDays[0]?.dateDMY || extractedDays[0]?.date || extractedDays[0]?.dateIso);

      let updated = existing;
      if (existing.length === 0) {
        const startD = M.parseDMY(athStartDate || M.formatDateDMY(new Date()));
        updated = extractedDays.map((d, i) => {
          const dt = new Date(startD.getTime());
          dt.setDate(dt.getDate() + i);
          const dateStr = M.formatDateDMY(d.dateDMY || d.date || d.dateIso || dt);
          const kjStr = String(Math.round(Number(d.kj) || 0));
          const baseDay = {
            id: `ath_imp_${i + 1}_${Date.now()}`,
            data: dateStr,
            nome: d.dayName || `Giorno ${i + 1}`,
            kj: kjStr,
            intra: { ore: '0', gh_carbo: '60', nome: 'Maltodestrine / Gel' },
            recovery: { p: '0', c: '0', f: '0', nome: '' },
            nota_giorno: d.workoutTitle || (Array.isArray(d.titles) ? d.titles.join(', ') : '') || '',
            mostra_nota_giorno: true,
            pasti_custom: {},
          };
          return recalcDayWithState(prev, baseDay, kjStr);
        });
      } else {
        updated = existing.map((g, idx) => {
          const gDateDMY = M.formatDateDMY(g.data);
          const byDate = extractedDays.find((x) => {
            const rawXd = x.dateDMY || x.date || x.dateIso;
            if (!rawXd) return false;
            const xd = M.formatDateDMY(rawXd);
            return Boolean(xd && gDateDMY && gDateDMY === xd);
          });
          const match = byDate || (hasSingleDatedItem ? null : extractedDays[idx]);
          if (!match) return g;
          const kjStr = String(Math.round(Number(match.kj) || 0));
          const wTitle = match.workoutTitle || (Array.isArray(match.titles) ? match.titles.join(', ') : '');
          const mergedDay = {
            ...g,
            ...(wTitle ? { nota_giorno: g.nota_giorno ? g.nota_giorno : wTitle } : {}),
          };
          return recalcDayWithState(prev, mergedDay, kjStr);
        });
      }

      return {
        ...prev,
        piano_dati: { ...prevPiano, giorni_atleta: updated },
      };
    });
    setDupFeedback(`✅ ${sourceLabel}: kJ e target giornaliero aggiornati (${extractedDays.length} giorni, ricorda di premere Salva in basso).`);
    setTimeout(() => setDupFeedback(''), 6000);
  };

  const handleSaveIntervalsOnly = async () => {
    const code = String(cur?.codice || '').trim().toUpperCase();
    if (!code || isNew) {
      setIvMsg('⚠️ Salva prima la scheda del paziente per collegare Intervals.icu.');
      return;
    }
    setIvLoading(true);
    setIvMsg('');
    try {
      await saveIntervalsConfig({
        codice: code,
        patient_id: cur.patient_id || cur.piano_dati?.patient_id || '',
        intervals_athlete_id: ivAthleteId.trim(),
        intervals_alert_enabled: ivAlertEnabled,
        intervals_threshold_pct: 10,
      });
      setIvMsg('✅ Configurazione Intervals.icu salvata (invisibile al paziente).');
    } catch (e) {
      setIvMsg(`❌ ${e?.message || 'Errore salvataggio config Intervals'}`);
    }
    setIvLoading(false);
  };

  const handleImportWeekIntervals = async () => {
    const code = String(cur?.codice || '').trim().toUpperCase();
    if (!ivAthleteId.trim()) {
      setIvMsg('⚠️ Inserisci prima l’Athlete ID di Intervals.icu (es. i12345).');
      return;
    }
    setIvLoading(true);
    setIvMsg('');
    try {
      if (code && !isNew) {
        await saveIntervalsConfig({
          codice: code,
          patient_id: cur.patient_id || cur.piano_dati?.patient_id || '',
          intervals_athlete_id: ivAthleteId.trim(),
          intervals_alert_enabled: ivAlertEnabled,
          intervals_threshold_pct: 10,
        });
      }
      const nDays = (cur.piano_dati?.giorni_atleta || []).length || Number(athNumDays) || 7;
      const sDate = cur.piano_dati?.giorni_atleta?.[0]?.data || athStartDate;
      const res = await importIntervalsWeek({
        athleteId: ivAthleteId.trim(),
        startDate: sDate,
        numDays: nDays,
      });
      if (!res?.days || res.days.length === 0) {
        throw new Error('Nessun giorno restituito da Intervals.icu.');
      }
      applyExtractedDaysToAthlete(res.days, 'Importato da Intervals.icu');
      const unstruct = res.days.filter((d) => d.hasUnstructured && d.kj === 0).length;
      setIvMsg(
        unstruct > 0
          ? `✅ kJ importati! Nota: ${unstruct} allenamenti su Intervals non hanno target potenza strutturati (0 kJ stimati).`
          : '✅ Settimana kJ importata da Intervals.icu! Premi Salva in fondo alla scheda.',
      );
    } catch (e) {
      setIvMsg(`❌ ${e?.message || 'Errore importazione Intervals.icu'}`);
    }
    setIvLoading(false);
  };

  const handleRefreshPatientIntervalsReport = async () => {
    const code = String(cur?.codice || '').trim().toUpperCase();
    if (!code || isNew) return;
    setIvLoading(true);
    setIvMsg('');
    try {
      if (ivAthleteId.trim()) {
        await saveIntervalsConfig({
          codice: code,
          patient_id: cur.patient_id || cur.piano_dati?.patient_id || '',
          intervals_athlete_id: ivAthleteId.trim(),
          intervals_alert_enabled: ivAlertEnabled,
          intervals_threshold_pct: 10,
        });
      }
      await syncIntervalsReports({ codice: code, daysBack: 14, sendPush: false });
      const rows = await getIntervalsReports({ codice: code, limit: 14 });
      setIvReports(Array.isArray(rows) ? rows : []);
      setIvMsg('✅ Report Intervals aggiornato (ultimi 14 giorni).');
    } catch (e) {
      setIvMsg(`❌ ${e?.message || 'Errore report Intervals'}`);
    }
    setIvLoading(false);
  };

  const updAnagrafica = (field, val) => {
    setCur((prev) => ({
      ...prev,
      anagrafica: {
        ...(prev?.anagrafica || {}),
        [field]: val,
      },
    }));
  };

  const lastVisit = (cur.visite_antropometriche || []).length > 0
    ? cur.visite_antropometriche[cur.visite_antropometriche.length - 1]
    : null;

  const getLastVisitData = () => {
    if (!lastVisit) return null;
    const inp = lastVisit.input || {};
    const res = lastVisit.risultati || {};
    const pl = res.pliche || {};
    const ci = res.circ || {};
    const di = res.diam || {};
    return {
      peso: inp.peso !== undefined && inp.peso !== "" ? String(inp.peso) : (res.peso ? String(res.peso) : ""),
      altezza: inp.altezza !== undefined && inp.altezza !== "" ? String(inp.altezza) : (res.altezza ? String(res.altezza) : ""),
      fcr: inp.fcr !== undefined && inp.fcr !== "" ? String(inp.fcr) : (res.fcr ? String(res.fcr) : ""),
      tricipite: inp.tricipite !== undefined && inp.tricipite !== "" ? String(inp.tricipite) : (pl.tricipite !== undefined ? String(pl.tricipite) : ""),
      scapola: inp.scapola !== undefined && inp.scapola !== "" ? String(inp.scapola) : (pl.scapola !== undefined ? String(pl.scapola) : ""),
      torace: inp.torace !== undefined && inp.torace !== "" ? String(inp.torace) : (pl.torace !== undefined ? String(pl.torace) : ""),
      addominale: inp.addominale !== undefined && inp.addominale !== "" ? String(inp.addominale) : (pl.addominale !== undefined ? String(pl.addominale) : ""),
      iliaca: inp.iliaca !== undefined && inp.iliaca !== "" ? String(inp.iliaca) : (pl.iliaca !== undefined ? String(pl.iliaca) : ""),
      coscia: inp.coscia !== undefined && inp.coscia !== "" ? String(inp.coscia) : (pl.coscia !== undefined ? String(pl.coscia) : ""),
      braccio: inp.braccio !== undefined && inp.braccio !== "" ? String(inp.braccio) : (ci.braccio !== undefined ? String(ci.braccio) : ""),
      vita: inp.vita !== undefined && inp.vita !== "" ? String(inp.vita) : (ci.vita !== undefined ? String(ci.vita) : ""),
      fianchi: inp.fianchi !== undefined && inp.fianchi !== "" ? String(inp.fianchi) : (ci.fianchi !== undefined ? String(ci.fianchi) : ""),
      cosciaRadice: inp.cosciaRadice !== undefined && inp.cosciaRadice !== "" ? String(inp.cosciaRadice) : (ci.cosciaRadice !== undefined ? String(ci.cosciaRadice) : ""),
      cosciaMediana: inp.cosciaMediana !== undefined && inp.cosciaMediana !== "" ? String(inp.cosciaMediana) : (ci.cosciaMediana !== undefined ? String(ci.cosciaMediana) : ""),
      polso: inp.polso !== undefined && inp.polso !== "" ? String(inp.polso) : (di.polso !== undefined ? String(di.polso) : ""),
      gomito: inp.gomito !== undefined && inp.gomito !== "" ? String(inp.gomito) : (di.gomito !== undefined ? String(di.gomito) : ""),
      ginocchio: inp.ginocchio !== undefined && inp.ginocchio !== "" ? String(inp.ginocchio) : (di.ginocchio !== undefined ? String(di.ginocchio) : ""),
      caviglia: inp.caviglia !== undefined && inp.caviglia !== "" ? String(inp.caviglia) : (di.caviglia !== undefined ? String(di.caviglia) : ""),
    };
  };

  const handlePrefillAllFromLast = () => {
    const lastData = getLastVisitData();
    if (!lastData) return;
    setAntropoForm((prev) => ({
      ...prev,
      ...lastData,
      dataVisita: prev.dataVisita || new Date().toLocaleDateString("it-IT"),
      peso: cur.peso_visita ? String(cur.peso_visita) : (lastData.peso || prev.peso),
      altezza: cur.anagrafica?.altezza ? String(cur.anagrafica.altezza) : (lastData.altezza || prev.altezza),
    }));
  };

  const handleResetPlicheOnly = () => {
    const lastData = getLastVisitData() || {};
    setAntropoForm((prev) => ({
      ...prev,
      fcr: "",
      tricipite: "",
      scapola: "",
      torace: "",
      addominale: "",
      iliaca: "",
      coscia: "",
      braccio: "",
      vita: "",
      fianchi: "",
      cosciaRadice: "",
      cosciaMediana: "",
      // Mantiene intatti i diametri ossei (scheletrici) e altezza
      polso: lastData.polso || prev.polso || "",
      gomito: lastData.gomito || prev.gomito || "",
      ginocchio: lastData.ginocchio || prev.ginocchio || "",
      caviglia: lastData.caviglia || prev.caviglia || "",
    }));
  };

  const comparisonData = useMemo(() => {
    const rawList = cur.visite_antropometriche || [];
    if (rawList.length === 0) return null;
    const sorted = [...rawList].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const prev = sorted.length >= 2 ? sorted[sorted.length - 2] : null;

    const fRes = first?.risultati || {};
    const lRes = last?.risultati || {};
    const pRes = prev?.risultati || {};

    const diff = (a, b) => {
      const vA = safeNum(a);
      const vB = safeNum(b);
      const d = vA - vB;
      return {
        val: d,
        fmt: d > 0 ? `+${d.toFixed(1)}` : d.toFixed(1),
        str: d === 0 ? "0.0" : (d > 0 ? `+${d.toFixed(1)}` : d.toFixed(1)),
      };
    };

    return {
      sorted,
      count: sorted.length,
      first,
      last,
      prev,
      fRes,
      lRes,
      pRes,
      deltaTot: {
        peso: diff(lRes.peso, fRes.peso),
        fatKg: diff(lRes.grasso?.kg, fRes.grasso?.kg),
        fatPct: diff(lRes.grasso?.pct, fRes.grasso?.pct),
        muscKg: diff(lRes.muscolo?.kg, fRes.muscolo?.kg),
        muscPct: diff(lRes.muscolo?.pct, fRes.muscolo?.pct),
        supKg: diff(lRes.muscolo?.superioreKg, fRes.muscolo?.superioreKg),
        infKg: diff(lRes.muscolo?.inferioreKg, fRes.muscolo?.inferioreKg),
        sommaPliche: diff(lRes.sommaPliche ?? lRes.pliche?.sommaPliche, fRes.sommaPliche ?? fRes.pliche?.sommaPliche),
        vita: diff(lRes.circ?.vita, fRes.circ?.vita),
        fianchi: diff(lRes.circ?.fianchi, fRes.circ?.fianchi),
        braccio: diff(lRes.circ?.braccio, fRes.circ?.braccio),
        bmr: diff(lRes.metabolismo?.bmrFITcompX, fRes.metabolismo?.bmrFITcompX),
      },
      deltaLast: prev ? {
        peso: diff(lRes.peso, pRes.peso),
        fatKg: diff(lRes.grasso?.kg, pRes.grasso?.kg),
        fatPct: diff(lRes.grasso?.pct, pRes.grasso?.pct),
        muscKg: diff(lRes.muscolo?.kg, pRes.muscolo?.kg),
        muscPct: diff(lRes.muscolo?.pct, pRes.muscolo?.pct),
        sommaPliche: diff(lRes.sommaPliche ?? lRes.pliche?.sommaPliche, pRes.sommaPliche ?? pRes.pliche?.sommaPliche),
        vita: diff(lRes.circ?.vita, pRes.circ?.vita),
        fianchi: diff(lRes.circ?.fianchi, pRes.circ?.fianchi),
      } : null,
    };
  }, [cur.visite_antropometriche]);

  const compLang = (cur.piano_dati?.lingua || 'it') === 'it' ? 'it' : 'en';
  const compEn = compLang === 'en';

  const handleOpenAntropoModal = () => {
    const lastData = getLastVisitData();
    if (lastData) {
      setAntropoForm({
        ...lastData,
        dataVisita: new Date().toLocaleDateString("it-IT"),
        peso: cur.peso_visita ? String(cur.peso_visita) : (lastData.peso || ""),
        altezza: cur.anagrafica?.altezza ? String(cur.anagrafica.altezza) : (lastData.altezza || ""),
      });
    } else {
      setAntropoForm({
        dataVisita: new Date().toLocaleDateString("it-IT"),
        peso: cur.peso_visita ? String(cur.peso_visita) : "",
        altezza: cur.anagrafica?.altezza ? String(cur.anagrafica.altezza) : "",
        fcr: "",
        tricipite: "",
        scapola: "",
        torace: "",
        addominale: "",
        iliaca: "",
        coscia: "",
        braccio: "",
        vita: "",
        fianchi: "",
        cosciaRadice: "",
        cosciaMediana: "",
        polso: "",
        gomito: "",
        ginocchio: "",
        caviglia: "",
      });
    }
    setAntropoPreview(null);
    setShowAntropoModal(true);
  };

  const getAntropoParams = () => {
    let calculatedEta = safeNum(cur.anagrafica?.eta) || safeNum(cur.piano_dati?.anagrafica?.eta);
    const dobRaw = cur.anagrafica?.data_nascita || cur.piano_dati?.anagrafica?.data_nascita;
    if (!calculatedEta && dobRaw) {
      const parts = String(dobRaw).split(/[\/\-\.]/);
      if (parts.length === 3) {
        const isIso = parts[0].length === 4;
        const d = parseInt(isIso ? parts[2] : parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const y = parseInt(isIso ? parts[0] : parts[2], 10);
        const birth = new Date(y, m, d);
        if (!isNaN(birth.getTime())) {
          const now = new Date();
          calculatedEta = now.getFullYear() - birth.getFullYear();
          if (now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())) {
            calculatedEta--;
          }
        }
      }
    }
    const safeEta = calculatedEta > 5 ? calculatedEta : 25;

    const base = {
      sesso: cur.anagrafica?.sesso || cur.piano_dati?.anagrafica?.sesso || 'M',
      eta: safeEta,
      altezza: safeNum(antropoForm.altezza) || safeNum(cur.anagrafica?.altezza) || safeNum(cur.piano_dati?.anagrafica?.altezza) || 175,
      peso: safeNum(antropoForm.peso) || safeNum(cur.peso_visita) || 70,
      fcr: safeNum(antropoForm.fcr) || 60,
      tricipite: safeNum(antropoForm.tricipite),
      scapola: safeNum(antropoForm.scapola),
      torace: safeNum(antropoForm.torace),
      addominale: safeNum(antropoForm.addominale),
      iliaca: safeNum(antropoForm.iliaca),
      coscia: safeNum(antropoForm.coscia),
      braccio: safeNum(antropoForm.braccio),
      vita: safeNum(antropoForm.vita),
      fianchi: safeNum(antropoForm.fianchi),
      cosciaRadice: safeNum(antropoForm.cosciaRadice),
      cosciaMediana: safeNum(antropoForm.cosciaMediana),
      polso: safeNum(antropoForm.polso),
      gomito: safeNum(antropoForm.gomito),
      ginocchio: safeNum(antropoForm.ginocchio),
      caviglia: safeNum(antropoForm.caviglia),
      dataVisita: antropoForm.dataVisita || new Date().toLocaleDateString('it-IT'),
    };

    return {
      ...base,
      pliche: {
        tricipite: base.tricipite,
        sottoscapola: base.scapola,
        scapola: base.scapola,
        torace: base.torace,
        addominale: base.addominale,
        iliaca: base.iliaca,
        coscia: base.coscia,
      },
      circonferenze: {
        braccio: base.braccio,
        vita: base.vita,
        fianchi: base.fianchi,
        coscia_radice: base.cosciaRadice,
        coscia_mediana: base.cosciaMediana,
      },
      diametri: {
        polso: base.polso,
        gomito: base.gomito,
        ginocchio: base.ginocchio,
        caviglia: base.caviglia,
      },
    };
  };

  const handleCalcAntropo = () => {
    const params = getAntropoParams();
    const res = calcolaAntropometria(params);
    setAntropoPreview(res);
  };

  const handleSaveAntropo = async () => {
    let res = antropoPreview;
    if (!res) {
      const params = getAntropoParams();
      res = calcolaAntropometria(params);
    }

    const nuovaVisita = {
      id: `vis_${Date.now()}`,
      data: res.dataVisita,
      timestamp: Date.now(),
      risultati: res,
      input: { ...antropoForm },
    };

    const updatedVisite = [...(cur.visite_antropometriche || []), nuovaVisita];

    const nextCur = {
      ...cur,
      peso_visita: String(res.peso),
      visite_antropometriche: updatedVisite,
      ha_antropometria: true,
      anagrafica: {
        ...(cur.anagrafica || {}),
        altezza: String(res.altezza),
      },
      piano_dati: {
        ...(cur.piano_dati || {}),
        visite_antropometriche: updatedVisite,
        ha_antropometria: true,
      },
    };

    setCur(nextCur);

    if (!isNew && cur.codice && onPersistImmediate) {
      try {
        setAntropoSuccessMsg('⏳ Salvataggio rilevazione su database...');
        await onPersistImmediate(nextCur);
        setAntropoSuccessMsg('✅ Rilevazione salvata sul database!');
      } catch (e) {
        setAntropoSuccessMsg(`⚠️ Salvata in bozza locale (premi Salva Scheda): ${e?.message || ''}`);
      }
    } else {
      setAntropoSuccessMsg('✅ Rilevazione aggiunta! Premi Salva Scheda per confermare il nuovo utente.');
    }

    setTimeout(() => {
      setAntropoSuccessMsg('');
      setShowAntropoModal(false);
      setAntropoPreview(null);
    }, 1500);
  };

  const handleViewAntropoPdf = async (visit) => {
    const targetVisit = visit || ((cur.visite_antropometriche || []).length > 0 ? cur.visite_antropometriche[cur.visite_antropometriche.length - 1] : null);
    if (!targetVisit || !targetVisit.risultati?.grasso) return;
    try {
      const pdfLang = (cur.piano_dati?.lingua || 'it') === 'it' ? 'it' : 'en';
      await openAntropoReportPdf({
        norm: cur,
        visit: targetVisit,
        lang: pdfLang,
        mode: 'open',
      });
    } catch (err) {
      setAntropoSuccessMsg(`⚠️ Errore apertura PDF: ${err?.message || 'Riprova'}`);
      setTimeout(() => setAntropoSuccessMsg(''), 3500);
    }
  };

  const handleDeleteVisit = (vId) => {
    confirmAction({
      title: 'Elimina Visita',
      message: 'Sei sicuro di voler eliminare questa visita dallo storico del paziente?',
      confirmText: 'Elimina',
      cancelText: 'Annulla',
      isDestructive: true,
      onConfirm: async () => {
        const updated = (cur.visite_antropometriche || []).filter((v) => v.id !== vId);
        const nextCur = {
          ...cur,
          visite_antropometriche: updated,
          ha_antropometria: updated.length > 0,
          piano_dati: {
            ...(cur.piano_dati || {}),
            visite_antropometriche: updated,
            ha_antropometria: updated.length > 0,
          },
        };
        setCur(nextCur);
        if (!isNew && cur.codice && onPersistImmediate) {
          try {
            await onPersistImmediate(nextCur);
          } catch (_) {}
        }
      },
    });
  };

  // Auto-allineamento visite: se una visita salvata ha il vecchio calcolo o il default 44 mm, ricalcola con le formule FITcompX calibrate
  useEffect(() => {
    const rawVisite = cur.visite_antropometriche || [];
    let hasMismatch = false;
    const repaired = rawVisite.map((v) => {
      const inp = v.input || {};
      const tri = parseFloat(String(inp.tricipite || 0).replace(',', '.'));
      const sca = parseFloat(String(inp.scapola || inp.sottoscapola || 0).replace(',', '.'));
      const tor = parseFloat(String(inp.torace || 0).replace(',', '.'));
      const add = parseFloat(String(inp.addominale || 0).replace(',', '.'));
      const ili = parseFloat(String(inp.iliaca || 0).replace(',', '.'));
      const cos = parseFloat(String(inp.coscia || 0).replace(',', '.'));
      const inputSum = tri + sca + tor + add + ili + cos;
      if (inputSum > 0) {
        const parseNum = (val, fb = 0) => {
          if (typeof val === 'number') return isNaN(val) ? fb : val;
          if (!val) return fb;
          const n = parseFloat(String(val).replace(',', '.').trim());
          return isNaN(n) ? fb : n;
        };
        let etaCalc = parseNum(inp.eta, 0);
        const dataNascita = cur.piano_dati?.anagrafica?.data_nascita || cur.anagrafica?.data_nascita || '';
        if (!etaCalc && dataNascita) {
          const parts = dataNascita.split(/[-/.]/);
          if (parts.length === 3) {
            const bDate = parts[0].length === 4
              ? new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10))
              : new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
            if (!isNaN(bDate.getTime())) {
              let refDate = new Date();
              const vDateStr = v.data || inp.dataVisita;
              if (vDateStr) {
                const vp = vDateStr.split(/[-/.]/);
                if (vp.length === 3) {
                  refDate = vp[0].length === 4
                    ? new Date(parseInt(vp[0], 10), parseInt(vp[1], 10) - 1, parseInt(vp[2], 10))
                    : new Date(parseInt(vp[2], 10), parseInt(vp[1], 10) - 1, parseInt(vp[0], 10));
                }
              }
              const diffMs = refDate.getTime() - bDate.getTime();
              etaCalc = Number((diffMs / (365.25 * 24 * 60 * 60 * 1000)).toFixed(1));
            }
          }
        }
        if (!etaCalc || etaCalc <= 0) etaCalc = safeNum(cur.anagrafica?.eta) || safeNum(cur.piano_dati?.anagrafica?.eta) || 25;
        const cosRad = parseNum(inp.cosciaRadice, 54);
        const fallbackAlt = parseNum(cur.anagrafica?.altezza, parseNum(cur.piano_dati?.anagrafica?.altezza, 175));
        const newRes = calcolaAntropometria({
          peso: parseNum(inp.peso, cur.peso_visita || 70),
          altezza: parseNum(inp.altezza, fallbackAlt),
          sesso: inp.sesso || cur.piano_dati?.anagrafica?.sesso || cur.anagrafica?.sesso || 'M',
          eta: etaCalc,
          fcr: parseNum(inp.fcr, 60),
          tricipite: tri,
          scapola: sca,
          torace: tor,
          addominale: add,
          iliaca: ili,
          coscia: cos,
          braccio: parseNum(inp.braccio, 30),
          vita: parseNum(inp.vita, 78),
          fianchi: parseNum(inp.fianchi, 95),
          cosciaRadice: cosRad,
          cosciaMediana: parseNum(inp.cosciaMediana, Number((cosRad * 0.93).toFixed(1))),
          polso: parseNum(inp.polso, 5.5),
          gomito: parseNum(inp.gomito, 6.8),
          ginocchio: parseNum(inp.ginocchio, 9.5),
          caviglia: parseNum(inp.caviglia, 7.0),
          dataVisita: v.data || inp.dataVisita || '',
        });
        const oldR = v.risultati;
        const needsRepair = !oldR
          || (Math.abs(inputSum - 44) > 1 && oldR.sommaPliche === 44)
          || Math.abs((oldR.grasso?.pct || 0) - newRes.grasso.pct) > 0.25
          || Math.abs((oldR.ossa?.kg || 0) - newRes.ossa.kg) > 0.25
          || Math.abs((oldR.muscolo?.kg || 0) - newRes.muscolo.kg) > 0.25
          || Math.abs((oldR.metabolismo?.bmrFITcompX || 0) - newRes.metabolismo.bmrFITcompX) > 10
          || Math.abs((oldR.fisiologia?.tbwLitri || 0) - newRes.fisiologia.tbwLitri) > 0.25
          || oldR.ossa?.biotipo !== newRes.ossa.biotipo;
        if (needsRepair) {
          hasMismatch = true;
          return { ...v, risultati: newRes };
        }
      }
      return v;
    });
    if (hasMismatch) {
      setCur((prev) => ({
        ...prev,
        visite_antropometriche: repaired,
        piano_dati: {
          ...(prev.piano_dati || {}),
          visite_antropometriche: repaired,
        },
      }));
    }
  }, [cur.codice]);

  // Carica libreria integratori frequenti salvata
  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(DOC_SUPP_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setDocSuppLibrary(parsed);
          }
        }
      } catch (e) {
        console.warn('Errore lettura memoria integratori:', e);
      }
    })();
  }, []);

  const saveDocSuppLibrary = async (newList) => {
    setDocSuppLibrary(newList);
    try {
      await AsyncStorage.setItem(DOC_SUPP_STORAGE_KEY, JSON.stringify(newList));
    } catch (e) {
      console.warn('Errore salvataggio memoria integratori:', e);
    }
  };

  const metodo = cur.metodo || 'BENESSERE';
  const showMacro = cur.piano_dati?.mostra_macro ?? true;
  const startWeight = safeNum(cur.peso_visita || 70);

  const updPiano = (sec, k, v) =>
    setCur((prev) => {
      const prevPiano = prev?.piano_dati || {};
      return {
        ...prev,
        piano_dati: {
          ...prevPiano,
          [sec]: { ...(prevPiano[sec] || {}), [k]: v },
        },
      };
    });

  // Aggiorna bmr_base / coeff_laf e ricalcola i macro basati su kJ (Atleta e Fitness)
  const handleUpdBmrOrLaf = (field, val) => {
    setCur((prev) => {
      const prevPiano = prev?.piano_dati || {};
      const nextBmr = field === 'bmr_base' ? (safeNum(val) || 1500) : (safeNum(prevPiano.bmr_base) || 1500);
      const nextLaf = field === 'coeff_laf' ? (safeNum(val) || 1.2) : (safeNum(prevPiano.coeff_laf) || 1.2);
      const curPeso = safeNum(prev?.peso_visita) || 70;
      const curMetodo = prev?.metodo || prevPiano.metodo;

      const updatedGiorni =
        curMetodo === 'ATLETA' && Array.isArray(prevPiano.giorni_atleta)
          ? prevPiano.giorni_atleta.map((g) => {
              const calc = M.calcAthleteMacrosFromKj({
                peso: curPeso,
                bmr: nextBmr,
                coeffLaf: nextLaf,
                kj: (safeNum(g.kj) || 0) + (g.has_wo2 ? (safeNum(g.kj2) || 0) : 0),
              });
              return {
                ...g,
                target_macro: {
                  ...(g.target_macro || {}),
                  p: String(calc.p),
                  f: String(calc.f),
                  c: String(calc.c),
                },
              };
            })
          : prevPiano.giorni_atleta;

      const updatedWorkouts =
        curMetodo === 'FITNESS' && Array.isArray(prevPiano.workouts_fitness)
          ? prevPiano.workouts_fitness.map((w) => {
              const wKj = safeNum(w.kj) || 0;
              if (!(wKj > 0)) return w;
              const calc = M.calcAthleteMacrosFromKj({
                peso: curPeso,
                bmr: nextBmr,
                coeffLaf: nextLaf,
                kj: wKj,
              });
              return {
                ...w,
                p: String(calc.p),
                f: String(calc.f),
                c: String(calc.c),
              };
            })
          : prevPiano.workouts_fitness;

      return {
        ...prev,
        piano_dati: {
          ...prevPiano,
          [field]: val,
          ...(updatedGiorni ? { giorni_atleta: updatedGiorni } : {}),
          ...(updatedWorkouts ? { workouts_fitness: updatedWorkouts } : {}),
        },
      };
    });
  };

  const updPianoRoot = (k, v) =>
    setCur((prev) => ({
      ...prev,
      piano_dati: { ...(prev?.piano_dati || {}), [k]: v },
    }));

  const handleSelectMetodo = (m) => {
    setCur((prev) => ({
      ...prev,
      metodo: m,
      piano_dati: {
        ...(prev?.piano_dati || {}),
        metodo: m,
      },
    }));
  };

  // ─── GESTIONE INTEGRATORI ──────────────────────────────────────────────
  const handleSelectSuppPreset = (preset) => {
    setNewIntNome(preset.nome || '');
    setNewIntDose(preset.dose || '');
    setNewIntMomento(preset.momento || 'colazione');
  };

  const handleDeleteFromLibrary = (suppName) => {
    confirmAction({
      title: 'Elimina da Memoria',
      message: `Vuoi rimuovere "${suppName}" dalla lista dei tuoi integratori abituali salvati in memoria?`,
      confirmText: 'Rimuovi',
      cancelText: 'Annulla',
      isDestructive: true,
      onConfirm: () => {
        const updatedLib = docSuppLibrary.filter(
          (x) => x.nome.toLowerCase() !== (suppName || '').toLowerCase()
        );
        saveDocSuppLibrary(updatedLib);
      },
    });
  };

  const filteredSuppSuggestions = useMemo(() => {
    const q = newIntNome.trim().toLowerCase();
    if (!q) return [];
    return docSuppLibrary.filter((pst) =>
      (pst.nome || '').toLowerCase().includes(q)
    );
  }, [newIntNome, docSuppLibrary]);

  const handleAddIntegratore = () => {
    if (!newIntNome.trim()) return;
    const item = {
      id: `int_${Date.now()}`,
      nome: newIntNome.trim(),
      dose: newIntDose.trim(),
      momento: newIntMomento,
    };
    setCur({
      ...cur,
      integratori: [...(cur.integratori || []), item],
    });

    // Salva nella memoria degli integratori frequenti del dottore se nuovo
    const exists = docSuppLibrary.some(
      (x) => x.nome.toLowerCase() === item.nome.toLowerCase() && x.dose.toLowerCase() === item.dose.toLowerCase()
    );
    if (!exists) {
      const updatedLib = [
        { nome: item.nome, dose: item.dose, momento: item.momento },
        ...docSuppLibrary,
      ].slice(0, 30);
      saveDocSuppLibrary(updatedLib);
    }

    setNewIntNome('');
    setNewIntDose('');
  };

  const handleRemoveIntegratore = (id) => {
    setCur({
      ...cur,
      integratori: (cur.integratori || []).filter((x) => x.id !== id),
    });
  };

  // ─── GESTIONE FITNESS WORKOUTS (FINO A 10 TIPOLOGIE) ───────────────────
  const handleAddWorkout = () => {
    const list = cur.piano_dati?.workouts_fitness || [];
    if (list.length >= 10) return;
    const nextIdx = list.length + 1;
    const nextId = `w_${Date.now()}`;
    const baseP = safeNum(cur.piano_dati?.riposo_fitness?.p) || 135;
    const baseF = safeNum(cur.piano_dati?.riposo_fitness?.f) || 60;
    const baseC = safeNum(cur.piano_dati?.riposo_fitness?.c) || 180;
    const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'L'];
    const letter = letters[nextIdx - 1] || String(nextIdx);
    
    // Stima di default bilanciata (+352 kcal: +15g Proteine, +8g Lipidi, +55g Carbo)
    const newW = {
      id: nextId,
      nome: `Allenamento ${letter}`,
      p: String(Math.round(baseP + 15)),
      f: String(Math.round(baseF + 8)),
      c: String(Math.round(baseC + 55)),
      delta_kcal: '350',
    };
    updPianoRoot('workouts_fitness', [...list, newW]);
  };

  const getWorkoutEffectiveMacros = (w, baseP, baseF, baseC, { peso = 70, bmr = 1500, coeffLaf = 1.2 } = {}) => {
    const isLegacyUninitialized = w.p === undefined && w.f === undefined && w.c === undefined;
    if (isLegacyUninitialized) {
      if (safeNum(w.kj) > 0) {
        const calc = M.calcAthleteMacrosFromKj({
          peso,
          bmr,
          coeffLaf,
          kj: safeNum(w.kj),
        });
        return { p: calc.p, f: calc.f, c: calc.c };
      }
      const deltaKcal = safeNum(w.delta_kcal) || 350;
      return {
        p: baseP + Math.round((deltaKcal * 0.20) / 4),
        f: baseF + Math.round((deltaKcal * 0.20) / 9),
        c: baseC + Math.round((deltaKcal * 0.60) / 4),
      };
    }
    return {
      p: w.p !== undefined ? safeNum(w.p) : baseP,
      f: w.f !== undefined ? safeNum(w.f) : baseF,
      c: w.c !== undefined ? safeNum(w.c) : baseC,
    };
  };

  const handleRemoveWorkout = (id, idxFallback = null) => {
    const list = cur.piano_dati?.workouts_fitness || [];
    if (list.length <= 1) return;
    updPianoRoot(
      'workouts_fitness',
      list.filter((w, i) => (id ? w.id !== id : i !== idxFallback))
    );
  };

  const handleUpdWorkout = (id, fieldOrPatch, val, idxFallback = null) => {
    const patch = typeof fieldOrPatch === 'object' && fieldOrPatch !== null
      ? fieldOrPatch
      : { [fieldOrPatch]: val };
    setCur((prev) => {
      const prevPiano = prev?.piano_dati || {};
      const list = prevPiano.workouts_fitness || [];
      const baseP = safeNum(prevPiano.riposo_fitness?.p ?? 135);
      const baseF = safeNum(prevPiano.riposo_fitness?.f ?? 60);
      const baseC = safeNum(prevPiano.riposo_fitness?.c ?? 180);
      const curPeso = safeNum(prev?.peso_visita) || 70;
      const curBmr = safeNum(prevPiano.bmr_base) || 1500;
      const curLaf = safeNum(prevPiano.coeff_laf) || 1.2;

      const updated = list.map((w, i) => {
        const isMatch = id ? w.id === id : i === idxFallback;
        if (!isMatch) return w;
        const eff = getWorkoutEffectiveMacros(w, baseP, baseF, baseC, {
          peso: curPeso,
          bmr: curBmr,
          coeffLaf: curLaf,
        });
        const merged = {
          ...w,
          p: w.p !== undefined ? w.p : String(eff.p),
          f: w.f !== undefined ? w.f : String(eff.f),
          c: w.c !== undefined ? w.c : String(eff.c),
          ...patch,
        };

        // Quando vengono inseriti o modificati i kJ consumati, applica la formula Atleta pura (BMR x LAF + kJ)
        if (Object.prototype.hasOwnProperty.call(patch, 'kj')) {
          const nextKjRaw = String(patch.kj ?? '').replace(/[^0-9]/g, '');
          merged.kj = nextKjRaw;
          if (nextKjRaw !== '') {
            const nextKj = safeNum(nextKjRaw) || 0;
            const calc = M.calcAthleteMacrosFromKj({
              peso: curPeso,
              bmr: curBmr,
              coeffLaf: curLaf,
              kj: nextKj,
            });
            merged.p = String(calc.p);
            merged.f = String(calc.f);
            merged.c = String(calc.c);
          } else {
            merged.p = String(Math.round(baseP));
            merged.f = String(Math.round(baseF));
            merged.c = String(Math.round(baseC));
          }
        }

        return merged;
      });
      return {
        ...prev,
        piano_dati: {
          ...prevPiano,
          workouts_fitness: updated,
        },
      };
    });
  };

  // ─── GESTIONE ATLETA MICROCICLO & DUPLICAZIONE MIRATA ───────────────────
  const handleRegenerateAthleteCycle = () => {
    const generated = M.generateAthleteDates(athStartDate, athNumDays);
    setCur({
      ...cur,
      piano_dati: {
        ...cur.piano_dati,
        data_inizio: athStartDate,
        giorni_atleta: generated,
      },
    });
  };

  const handleUpdAthleteDay = (idx, field, val) => {
    const list = [...(cur.piano_dati?.giorni_atleta || [])];
    if (!list[idx]) return;
    list[idx] = { ...list[idx], [field]: val };
    updPianoRoot('giorni_atleta', list);
  };

  const handleUpdAthleteNested = (idx, parent, field, val) => {
    setCur((prev) => {
      const prevPiano = prev?.piano_dati || {};
      const list = [...(prevPiano.giorni_atleta || [])];
      if (!list[idx]) return prev;
      list[idx] = {
        ...list[idx],
        [parent]: {
          ...(list[idx][parent] || {}),
          [field]: val,
        },
      };
      return {
        ...prev,
        piano_dati: {
          ...prevPiano,
          giorni_atleta: list,
        },
      };
    });
  };

  // Aggiornamento kJ (1° o 2° allenamento) con ricalcolo automatico dei macro
  const recalcDayWithState = (prevState, dayObj, nextKj1Val, nextKj2Val) => {
    const prevPiano = prevState?.piano_dati || {};
    return M.recalcAthleteDayWithKj({
      dayObj,
      nextKj1: nextKj1Val,
      nextKj2: nextKj2Val,
      peso: safeNum(prevState?.peso_visita) || 70,
      bmr: safeNum(prevPiano.bmr_base) || 1500,
      coeffLaf: safeNum(prevPiano.coeff_laf) || 1.2,
      defaultPost: prevState?.peri_workout?.post || null,
    });
  };

  const handleUpdAthleteKj = (idx, val) => {
    setCur((prev) => {
      const prevPiano = prev?.piano_dati || {};
      const list = [...(prevPiano.giorni_atleta || [])];
      if (!list[idx]) return prev;
      list[idx] = recalcDayWithState(prev, list[idx], val, list[idx].kj2 ?? '0');
      return { ...prev, piano_dati: { ...prevPiano, giorni_atleta: list } };
    });
  };

  const handleUpdAthleteKj2 = (idx, val) => {
    setCur((prev) => {
      const prevPiano = prev?.piano_dati || {};
      const list = [...(prevPiano.giorni_atleta || [])];
      if (!list[idx]) return prev;
      list[idx] = recalcDayWithState(prev, list[idx], list[idx].kj ?? '0', val);
      return { ...prev, piano_dati: { ...prevPiano, giorni_atleta: list } };
    });
  };

  const handleToggleSecondWorkout = (idx) => {
    setCur((prev) => {
      const prevPiano = prev?.piano_dati || {};
      const list = [...(prevPiano.giorni_atleta || [])];
      if (!list[idx]) return prev;
      const enabling = !Boolean(list[idx].has_wo2);
      const updatedDay = {
        ...list[idx],
        has_wo2: enabling,
        kj2: enabling ? (list[idx].kj2 && safeNum(list[idx].kj2) > 0 ? list[idx].kj2 : '600') : '0',
        intra2: enabling
          ? (list[idx].intra2 && (safeNum(list[idx].intra2.ore) > 0 || safeNum(list[idx].intra2.gh_carbo) > 0)
              ? list[idx].intra2
              : { ore: '1', gh_carbo: '50', nome: 'Gel / Maltodestrine (2° WO)' })
          : { ore: '0', gh_carbo: '0', nome: '' },
        recovery2: enabling
          ? (list[idx].recovery2 || { nome: 'Recovery Shake (2° WO)', p: '25', c: '30', f: '2' })
          : { p: '0', c: '0', f: '0', nome: '' },
      };
      list[idx] = recalcDayWithState(prev, updatedDay, updatedDay.kj ?? '0', updatedDay.kj2 ?? '0');
      return { ...prev, piano_dati: { ...prevPiano, giorni_atleta: list } };
    });
  };

  // Tasto per azzerare Intra e Post Workout
  const handleResetPeriWorkout = (idx) => {
    const list = [...(cur.piano_dati?.giorni_atleta || [])];
    if (!list[idx]) return;
    list[idx] = {
      ...list[idx],
      intra: { ore: '0', gh_carbo: '0', nome: '' },
      recovery: { p: '0', c: '0', f: '0', nome: '' },
      ...(list[idx].has_wo2
        ? {
            intra2: { ore: '0', gh_carbo: '0', nome: '' },
            recovery2: { p: '0', c: '0', f: '0', nome: '' },
          }
        : {}),
    };
    updPianoRoot('giorni_atleta', list);
  };

  // Tasto dedicato per azzerare SOLO il Recovery
  const handleResetRecovery = (idx, isSecond = false) => {
    const list = [...(cur.piano_dati?.giorni_atleta || [])];
    if (!list[idx]) return;
    list[idx] = {
      ...list[idx],
      [isSecond ? 'recovery2' : 'recovery']: { p: '0', c: '0', f: '0', nome: '' },
    };
    updPianoRoot('giorni_atleta', list);
  };

  // Aggiornamento macro custom di un singolo pasto per la giornata selezionata
  const handleUpdAthleteCustomMeal = (dayIdx, mealName, macroField, val) => {
    setCur((prev) => {
      const prevPiano = prev?.piano_dati || {};
      const list = [...(prevPiano.giorni_atleta || [])];
      if (!list[dayIdx]) return prev;
      const existingPasti = list[dayIdx].pasti_custom || {};
      const existingMeal = existingPasti[mealName] || {};

      list[dayIdx] = {
        ...list[dayIdx],
        pasti_custom: {
          ...existingPasti,
          [mealName]: {
            ...existingMeal,
            [macroField]: val,
          },
        },
      };
      return { ...prev, piano_dati: { ...prevPiano, giorni_atleta: list } };
    });
  };

  // Reset dei macro custom di tutti i pasti della giornata selezionata
  const handleResetAthleteCustomMeals = (dayIdx) => {
    setCur((prev) => {
      const prevPiano = prev?.piano_dati || {};
      const list = [...(prevPiano.giorni_atleta || [])];
      if (!list[dayIdx]) return prev;
      list[dayIdx] = {
        ...list[dayIdx],
        pasti_custom: {},
      };
      return { ...prev, piano_dati: { ...prevPiano, giorni_atleta: list } };
    });
  };

  // Precompilazione di un singolo pasto con i valori calcolati in automatico
  const handlePrefillSingleMeal = (dayIdx, mealName, autoM) => {
    setCur((prev) => {
      const prevPiano = prev?.piano_dati || {};
      const list = [...(prevPiano.giorni_atleta || [])];
      if (!list[dayIdx]) return prev;
      const existingPasti = list[dayIdx].pasti_custom || {};
      list[dayIdx] = {
        ...list[dayIdx],
        pasti_custom: {
          ...existingPasti,
          [mealName]: {
            c: String(autoM.c),
            p: String(autoM.p),
            f: String(autoM.f),
          },
        },
      };
      return { ...prev, piano_dati: { ...prevPiano, giorni_atleta: list } };
    });
  };

  // Reimposta un singolo pasto su ripartizione automatica
  const handleResetSingleMeal = (dayIdx, mealName) => {
    setCur((prev) => {
      const prevPiano = prev?.piano_dati || {};
      const list = [...(prevPiano.giorni_atleta || [])];
      if (!list[dayIdx]) return prev;
      const existingPasti = { ...(list[dayIdx].pasti_custom || {}) };
      delete existingPasti[mealName];
      list[dayIdx] = {
        ...list[dayIdx],
        pasti_custom: existingPasti,
      };
      return { ...prev, piano_dati: { ...prevPiano, giorni_atleta: list } };
    });
  };

  // Precompila tutti i pasti con i valori calcolati in automatico
  const handlePrefillAllMeals = (dayIdx, autoTargets, mealsList = null) => {
    setCur((prev) => {
      const prevPiano = prev?.piano_dati || {};
      const list = [...(prevPiano.giorni_atleta || [])];
      if (!list[dayIdx]) return prev;
      const day = list[dayIdx];
      const dayKj = (safeNum(day.kj) || 0) + (day.has_wo2 ? (safeNum(day.kj2) || 0) : 0);
      const targetMeals =
        Array.isArray(mealsList) && mealsList.length > 0
          ? mealsList
          : dayKj > 0
          ? (M.ATHLETE_MEALS || ['Colazione', 'Pranzo', 'Merenda', 'Cena', 'Pre-nanna'])
          : (M.ATHLETE_REST_MEALS || ['Colazione', 'Spuntino mattina', 'Pranzo', 'Merenda', 'Cena', 'Pre-nanna']);
      const allCustom = {};
      targetMeals.forEach((m) => {
        const at = autoTargets[m] || { c: 0, p: 0, f: 0 };
        allCustom[m] = {
          c: String(at.c),
          p: String(at.p),
          f: String(at.f),
        };
      });
      list[dayIdx] = {
        ...day,
        pasti_custom: allCustom,
      };
      return { ...prev, piano_dati: { ...prevPiano, giorni_atleta: list } };
    });
  };

  // Copia i parametri dal giorno sorgente al giorno destinazione MANTENENDO nome e data del giorno destinazione
  const handleCopyParamsToDay = (srcIdx, destIdx) => {
    const list = [...(cur.piano_dati?.giorni_atleta || [])];
    const src = list[srcIdx];
    const dest = list[destIdx];
    if (!src || !dest) return;

    confirmAction({
      title: 'Conferma Duplicazione Giornata',
      message: `Vuoi copiare i parametri energetici, peri-workout e note di "${src.nome}" nel giorno "${dest.nome}" (${dest.data})?\n\nIl nome e la data di "${dest.nome}" non cambieranno, ma i valori attuali verranno sovrascritti.`,
      confirmText: 'Duplica',
      cancelText: 'Annulla',
      isDestructive: false,
      onConfirm: () => {
        list[destIdx] = {
          ...dest, // Mantiene dest.id, dest.data, dest.nome invariati!
          kj: src.kj,
          has_wo2: Boolean(src.has_wo2),
          kj2: src.kj2 || '0',
          intra: JSON.parse(JSON.stringify(src.intra || {})),
          intra2: JSON.parse(JSON.stringify(src.intra2 || {})),
          recovery: JSON.parse(JSON.stringify(src.recovery || {})),
          recovery2: JSON.parse(JSON.stringify(src.recovery2 || {})),
          target_macro: JSON.parse(JSON.stringify(src.target_macro || {})),
          nota_giorno: src.nota_giorno || '',
          mostra_nota_giorno: src.mostra_nota_giorno !== undefined ? src.mostra_nota_giorno : true,
          pasti_custom: JSON.parse(JSON.stringify(src.pasti_custom || {})),
          note: src.note || '',
        };
        updPianoRoot('giorni_atleta', list);
        setDupSourceIdx(null);
        setDupFeedback(`✅ Parametri di "${src.nome}" copiati in "${dest.nome}"!`);
        setTimeout(() => setDupFeedback(''), 4000);
      },
    });
  };

  // Copia i parametri a TUTTI gli altri giorni del microciclo (mantenendo nomi e date)
  const handleCopyParamsToAllDays = (srcIdx) => {
    const list = [...(cur.piano_dati?.giorni_atleta || [])];
    const src = list[srcIdx];
    if (!src) return;

    confirmAction({
      title: 'Duplica su Tutti i Giorni',
      message: `Vuoi applicare i parametri di "${src.nome}" a TUTTI gli altri ${list.length - 1} giorni del microciclo?\n\nI nomi e le date dei singoli giorni rimarranno invariati.`,
      confirmText: 'Duplica su Tutti',
      cancelText: 'Annulla',
      isDestructive: false,
      onConfirm: () => {
        const updated = list.map((dest, i) => {
          if (i === srcIdx) return dest;
          return {
            ...dest, // Mantiene nome e data
            kj: src.kj,
            has_wo2: Boolean(src.has_wo2),
            kj2: src.kj2 || '0',
            intra: JSON.parse(JSON.stringify(src.intra || {})),
            intra2: JSON.parse(JSON.stringify(src.intra2 || {})),
            recovery: JSON.parse(JSON.stringify(src.recovery || {})),
            recovery2: JSON.parse(JSON.stringify(src.recovery2 || {})),
            target_macro: JSON.parse(JSON.stringify(src.target_macro || {})),
            nota_giorno: src.nota_giorno || '',
            mostra_nota_giorno: src.mostra_nota_giorno !== undefined ? src.mostra_nota_giorno : true,
            pasti_custom: JSON.parse(JSON.stringify(src.pasti_custom || {})),
            note: src.note || '',
          };
        });
        updPianoRoot('giorni_atleta', updated);
        setDupSourceIdx(null);
        setDupFeedback(`✅ Parametri di "${src.nome}" copiati in tutti gli altri giorni!`);
        setTimeout(() => setDupFeedback(''), 4000);
      },
    });
  };

  // Preset post-workout per il giorno Atleta (1° o 2° allenamento)
  const handleApplyPostWorkoutPreset = (dayIdx, preset, isSecond = false) => {
    const recKey = isSecond ? 'recovery2' : 'recovery';
    setCur((prev) => {
      const prevPiano = prev?.piano_dati || {};
      const list = [...(prevPiano.giorni_atleta || [])];
      if (!list[dayIdx]) return prev;
      list[dayIdx] = {
        ...list[dayIdx],
        [recKey]: {
          nome: preset.nome,
          p: String(preset.p),
          c: String(preset.c),
          f: String(preset.f),
        },
      };
      return {
        ...prev,
        piano_dati: {
          ...prevPiano,
          giorni_atleta: list,
        },
      };
    });
  };

  const sendWhatsApp = () => {
    const code = cur.codice ? cur.codice.trim().toUpperCase() : '';
    if (!code) return;
    const l = cur.piano_dati?.lingua || 'it';
    const directLink = `${appUrl}/?code=${encodeURIComponent(code)}`;
    const pNome = (cur.anagrafica?.nome || '').trim();
    const ciaoStr = pNome ? `Ciao ${pNome}!` : 'Ciao!';
    let text = `${ciaoStr} Ecco il tuo accesso personale al programma B-sportlab (Federico Baldassarre).\n\n🔗 Link Diretto al tuo Programma:\n${directLink}\n\n🔑 Il tuo Codice Personale: ${code}\n\n(Toccando il link troverai il tuo codice già inserito: tocca "ENTRA NEL PROGRAMMA" per iniziare!)`;
    if (l === 'en') {
      const hiStr = pNome ? `Hi ${pNome}!` : 'Hi!';
      text = `${hiStr} Here is your personal access to your B-sportlab program (Federico Baldassarre).\n\n🔗 Direct Link:\n${directLink}\n\n🔑 Personal Code: ${code}\n\n(Tap the link above to access your program directly!)`;
    } else if (l === 'fr') {
      const bnjStr = pNome ? `Bonjour ${pNome} !` : 'Bonjour !';
      text = `${bnjStr} Voici votre accès personnel à votre programme B-sportlab (Federico Baldassarre).\n\n🔗 Lien direct:\n${directLink}\n\n🔑 Code personnel: ${code}\n\n(Appuyez sur le lien ci-dessus pour accéder directement à votre programme !)`;
    } else if (l === 'de') {
      const halloStr = pNome ? `Hallo ${pNome}!` : 'Hallo!';
      text = `${halloStr} Hier ist dein persönlicher Zugang zu deinem B-sportlab Programm (Federico Baldassarre).\n\n🔗 Direkter Link zum Programm:\n${directLink}\n\n🔑 Persönlicher Code: ${code}\n\n(Tippe auf den Link oben, um direkt auf dein Programm zuzugreifen!)`;
    }
    const url = `https://wa.me/?text=${encodeURI(text)}`;
    Linking.openURL(url).catch(() => {
      Alert.alert('Errore', 'Impossibile aprire WhatsApp');
    });
  };

  const diary = cur.diario_peso || [];
  const lastWeight = diary.length > 0 ? safeNum(diary[diary.length - 1].peso) : null;
  const diffWeight = lastWeight !== null && startWeight > 0 ? (lastWeight - startWeight).toFixed(1) : null;

  // Calcolo Basale e LAF comune a tutti i profili
  const curBmr = safeNum(cur.piano_dati?.bmr_base) || 1500;
  const curLaf = safeNum(cur.piano_dati?.coeff_laf) || 1.2;
  const bmrLafKcal = Math.round(curBmr * curLaf);

  // Controllo codice duplicato
  const trimmedCode = (cur.codice || '').trim().toUpperCase();
  const isDuplicateCode =
    Boolean(trimmedCode) &&
    existingCodes.some((c) => c.trim().toUpperCase() === trimmedCode) &&
    (isNew || (initialCodice && initialCodice.trim().toUpperCase() !== trimmedCode));

  return (
    <View style={{ marginBottom: 40 }}>
      <Text style={[s.sec, { fontSize: 20, marginBottom: 8 }]}>
        {cur.codice ? `Scheda Paziente: ${cur.codice}` : 'Nuovo Paziente'}
      </Text>

      {Boolean(cur.patient_id) && (
        <View style={{ backgroundColor: '#F1F5F9', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, marginBottom: 10, alignSelf: 'flex-start' }}>
          <Text style={{ fontSize: 11, color: '#475569', fontWeight: '600' }}>
            🔗 ID Paziente collegato: {cur.patient_id}
          </Text>
        </View>
      )}

      {onSelectPlan && linkedPlans.length > (isNew ? 0 : 1) && (
        <View style={[s.card, { borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', marginBottom: 12, padding: 10 }]}>
          <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155', marginBottom: 6 }}>
            📂 Schede salvate di questo paziente ({linkedPlans.length})
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {linkedPlans.map((lp) => {
              const isCurrent = !isNew && lp.codice === cur.codice;
              return (
                <TouchableOpacity
                  key={lp.codice}
                  disabled={isCurrent}
                  onPress={() => onSelectPlan(lp)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 6,
                    borderWidth: 1,
                    borderColor: isCurrent ? '#0284C7' : '#CBD5E1',
                    backgroundColor: isCurrent ? '#E0F2FE' : '#FFFFFF',
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: isCurrent ? '#0369A1' : '#1E293B' }}>
                    🔑 {lp.codice} {lp.attivo ? '• ● ATTIVO' : '• ● BLOCCATO'}{isCurrent ? ' (attuale)' : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      {!isNew && onNewPlanForExisting && (
        <View style={[s.card, { borderWidth: 1.5, borderColor: '#0EA5E9', backgroundColor: '#F0F9FF', marginBottom: 14, padding: 12 }]}>
          <View style={[s.rowBet, { flexWrap: 'wrap', gap: 10 }]}>
            <View style={{ flex: 1, minWidth: 210 }}>
              <Text style={{ fontSize: 13.5, fontWeight: 'bold', color: '#0369A1' }}>
                Prepara un nuovo piano senza sovrascrivere quello attivo
              </Text>
              <Text style={{ fontSize: 11.5, color: '#0C4A6E', marginTop: 2 }}>
                Genera un nuovo codice dalle iniziali del paziente mantenendo anagrafica, visite, diario peso e alimenti personali.
              </Text>
            </View>
            <TouchableOpacity
              style={{ backgroundColor: '#0284C7', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8 }}
              onPress={() => {
                confirmAction({
                  title: 'Crea nuovo piano con nuovo codice',
                  message: `Vuoi creare un nuovo piano collegato a questo paziente con un codice generato automaticamente? Il piano attuale (${cur.codice}) resterà attivo e invariato.`,
                  confirmText: 'Crea Nuovo Piano',
                  cancelText: 'Annulla',
                  onConfirm: onNewPlanForExisting,
                });
              }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: 12.5 }}>
                📋 Nuovo Piano (nuovo codice)
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ─── BARRA SALVATAGGIO RAPIDO + 4 TAB PULITI ─────────────────────── */}
      <View
        style={[
          s.card,
          {
            marginTop: 6,
            marginBottom: 10,
            padding: 10,
            borderWidth: 1.5,
            borderColor: '#CBD5E1',
            backgroundColor: '#FFFFFF',
          },
          Platform.OS === 'web' ? { position: 'sticky', top: 6, zIndex: 30, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8 } : {},
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
          <View style={{ flex: 1, minWidth: 160 }}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: '#0F172A' }}>
              {cur.anagrafica?.nome || cur.anagrafica?.cognome
                ? `${cur.anagrafica?.nome || ''} ${cur.anagrafica?.cognome || ''}`.trim()
                : 'Scheda Clinica'}
              {cur.codice ? ` • ${cur.codice}` : ''}
            </Text>
            {msg ? (
              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: msg.includes('✅') ? '#16A34A' : '#DC2626', marginTop: 2 }}>
                {msg}
              </Text>
            ) : (
              <Text style={{ fontSize: 11, color: '#64748B' }}>
                {metodo === 'BENESSERE' ? '🌱 Benessere' : metodo === 'FITNESS' ? '⚡ Fitness' : '🔥 Atleta'} • Salva in qualsiasi scheda
              </Text>
            )}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <TouchableOpacity
              style={{
                backgroundColor: '#0F172A',
                paddingHorizontal: 11,
                paddingVertical: 9,
                borderRadius: 8,
              }}
              onPress={() => setShowAiAssistant(true)}
            >
              <Text style={{ color: '#A3E635', fontWeight: '800', fontSize: 12.5 }}>
                🎙️ AI Piano
              </Text>
            </TouchableOpacity>
            {onOpenPatientView ? (
              <TouchableOpacity
                style={{
                  backgroundColor: '#E0F2FE',
                  borderWidth: 1,
                  borderColor: '#38BDF8',
                  paddingHorizontal: 11,
                  paddingVertical: 9,
                  borderRadius: 8,
                }}
                onPress={() => onOpenPatientView(cur)}
              >
                <Text style={{ color: '#0369A1', fontWeight: '800', fontSize: 12.5 }}>
                  👁️ App Paziente
                </Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={{
                backgroundColor: LIME_DARK,
                paddingHorizontal: 14,
                paddingVertical: 9,
                borderRadius: 8,
                opacity: loading ? 0.7 : 1,
              }}
              onPress={onSave}
              disabled={loading}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: 13 }}>
                {loading ? 'Salvataggio...' : '💾 Salva Scheda Paziente'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {[
            { id: 'anagrafica', lbl: `👤 Anagrafica & Visite (${(cur.visite_antropometriche || []).length})` },
            { id: 'piano', lbl: metodo === 'ATLETA' ? `📅 Piano & Macro (${(cur.piano_dati?.giorni_atleta || []).length}g)` : '📅 Piano & Macro' },
            { id: 'note', lbl: `💊 Integratori & Note (${(cur.integratori || []).length})` },
            { id: 'diario', lbl: `📊 Diario & Alimenti (${diary.length})` },
          ].map((tb) => {
            const active = adminTab === tb.id;
            return (
              <TouchableOpacity
                key={tb.id}
                onPress={() => setAdminTab(tb.id)}
                style={{
                  flexGrow: 1,
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                  borderRadius: 8,
                  borderWidth: 1.5,
                  borderColor: active ? LIME_DARK : '#E2E8F0',
                  backgroundColor: active ? LIME_SOFT : '#F8FAFC',
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: active ? '800' : '600', color: active ? LIME_TEXT : '#475569' }}>
                  {tb.lbl}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {adminTab === 'anagrafica' ? (<>
      {/* ─── 1. SELEZIONE MODELLO CLINICO (I 3 PROFILI) ─────────────────── */}
      <View style={[s.card, { borderWidth: 2, borderColor: LIME_DARK }]}>
        <Text style={[s.sec, { color: LIME_TEXT, marginBottom: 4 }]}>
          1. Tipo di Profilo Paziente
        </Text>
        <Text style={[s.txt, { fontSize: 12, marginBottom: 10, color: '#64748B' }]}>
          Tocca il modello clinico desiderato per configurare la scheda del paziente:
        </Text>
        <View style={{ gap: 8 }}>
          {PROFILI_LIST.map((prof) => {
            const active = metodo === prof.id;
            return (
              <TouchableOpacity
                key={prof.id}
                style={[
                  s.card,
                  {
                    marginTop: 0,
                    marginBottom: 0,
                    padding: 12,
                    borderWidth: 2,
                    borderColor: active ? LIME_DARK : '#CBD5E1',
                    backgroundColor: active ? LIME_SOFT : '#FFFFFF',
                  },
                ]}
                onPress={() => handleSelectMetodo(prof.id)}
              >
                <View style={s.rowBet}>
                  <Text style={{ fontSize: 15, fontWeight: 'bold', color: active ? LIME_TEXT : '#1E293B' }}>
                    {prof.label}
                  </Text>
                  {active ? (
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: LIME_TEXT }}>● ATTIVO</Text>
                  ) : null}
                </View>
                <Text style={{ fontSize: 12, color: active ? '#3F6212' : '#64748B', marginTop: 4 }}>
                  {prof.desc}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

{/* ─── MODALITÀ D’USO PER IL PAZIENTE NELL’APP ────────────────────────── */}
<View style={[s.card, { borderWidth: 1.5, borderColor: '#3B82F6', backgroundColor: '#F8FAFC' }]}>
  <Text style={[s.sec, { color: '#1D4ED8', fontSize: 16, marginBottom: 4 }]}>
    Modalità d’Uso per il Paziente nell’App
  </Text>
  <Text style={[s.txt, { fontSize: 12, marginBottom: 10, color: '#64748B' }]}>
    Scegli se lasciare al paziente la libertà di navigare tra le modalità o fissarne una:
  </Text>
  <View style={{ gap: 8 }}>
    {[
      {
        id: 'LIBERA',
        label: '✨ Libera Scelta (Consigliata)',
        desc: 'Il paziente sceglie liberamente tra Componi Piatto Semplice, Ricettario e Diario Libero.',
      },
      {
        id: 'PIATTO',
        label: '🍽️ Solo Componi Piatto Semplice',
        desc: 'Visualizza solo le 4 alternative pulite con grammature crudo/cotto e misure pratiche. Zero distrazioni.',
      },
      {
        id: 'RICETTE',
        label: '🥗 Solo Ricettario B-sportlab',
        desc: 'Visualizza solo i piatti bilanciati e le ricette con tempi di preparazione.',
      },
      {
        id: 'DIARIO',
        label: '🎯 Solo Diario Libero',
        desc: 'Visualizza il tracciamento a bersaglio con barra di ricerca alimenti dal database CREA.',
      },
    ].map((mOpt) => {
      const active = (cur.modalita_uso || cur.piano_dati?.modalita_uso || 'LIBERA') === mOpt.id;
      return (
        <TouchableOpacity
          key={mOpt.id}
          style={[
            s.card,
            {
              marginTop: 0,
              marginBottom: 0,
              padding: 10,
              borderWidth: 1.5,
              borderColor: active ? '#2563EB' : '#CBD5E1',
              backgroundColor: active ? '#EFF6FF' : '#FFFFFF',
            },
          ]}
          onPress={() => {
            setCur({
              ...cur,
              modalita_uso: mOpt.id,
              piano_dati: {
                ...(cur.piano_dati || {}),
                modalita_uso: mOpt.id,
              },
            });
          }}
        >
          <View style={s.rowBet}>
            <Text style={{ fontSize: 13.5, fontWeight: 'bold', color: active ? '#1D4ED8' : '#1E293B' }}>
              {mOpt.label}
            </Text>
            {active ? (
              <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#2563EB' }}>● ATTIVA</Text>
            ) : null}
          </View>
          <Text style={{ fontSize: 11.5, color: active ? '#1E40AF' : '#64748B', marginTop: 2 }}>
            {mOpt.desc}
          </Text>
        </TouchableOpacity>
      );
    })}
  </View>
</View>


      {/* ─── 2. ANAGRAFICA & ACCESSO ──────────────────────────────────────── */}
      <View style={s.card}>
        <Text style={s.sec}>2. Anagrafica Paziente & Accesso</Text>

        <View style={s.row}>
          <View style={{ flex: 1, marginRight: 6 }}>
            <Text style={s.lbl}>Nome:</Text>
            <TextInput
              style={s.tInp}
              placeholder="Nome"
              value={cur.anagrafica?.nome || ''}
              onChangeText={(v) => updAnagrafica('nome', v)}
            />
          </View>
          <View style={{ flex: 1, marginLeft: 6 }}>
            <Text style={s.lbl}>Cognome:</Text>
            <TextInput
              style={s.tInp}
              placeholder="Cognome"
              value={cur.anagrafica?.cognome || ''}
              onChangeText={(v) => updAnagrafica('cognome', v)}
            />
          </View>
        </View>

        <View style={s.row}>
          <View style={{ flex: 1, marginRight: 6 }}>
            <Text style={s.lbl}>Sesso:</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {[['M', '👨 Uomo'], ['F', '👩 Donna']].map(([sKey, sLbl]) => {
                const isAct = (cur.anagrafica?.sesso || 'M') === sKey;
                return (
                  <TouchableOpacity
                    key={sKey}
                    style={[s.mBtn, isAct && s.mAct, { marginHorizontal: 0 }]}
                    onPress={() => updAnagrafica('sesso', sKey)}
                  >
                    <Text style={[s.mTxt, isAct && s.mTxtAct]}>{sLbl}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
          <View style={{ flex: 1, marginLeft: 6 }}>
            <Text style={s.lbl}>Data di Nascita:</Text>
            <TextInput
              style={s.tInp}
              placeholder="GG/MM/AAAA"
              value={cur.anagrafica?.data_nascita || ''}
              onChangeText={(v) => updAnagrafica('data_nascita', v)}
            />
          </View>
        </View>

        <View style={s.row}>
          <View style={{ flex: 1, marginRight: 6 }}>
            <Text style={s.lbl}>Codice Fiscale:</Text>
            <TextInput
              style={s.tInp}
              autoCapitalize="characters"
              placeholder="Codice Fiscale"
              value={cur.anagrafica?.codice_fiscale || ''}
              onChangeText={(v) => updAnagrafica('codice_fiscale', v)}
            />
          </View>
          <View style={{ flex: 1, marginLeft: 6 }}>
            <Text style={s.lbl}>Cellulare:</Text>
            <TextInput
              style={s.tInp}
              keyboardType="phone-pad"
              placeholder="Cellulare"
              value={cur.anagrafica?.telefono || ''}
              onChangeText={(v) => updAnagrafica('telefono', v)}
            />
          </View>
        </View>

        <View style={s.row}>
          <View style={{ flex: 1, marginRight: 6 }}>
            <Text style={s.lbl}>Email:</Text>
            <TextInput
              style={s.tInp}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="Email"
              value={cur.anagrafica?.email || ''}
              onChangeText={(v) => updAnagrafica('email', v)}
            />
          </View>
          <View style={{ flex: 1, marginLeft: 6 }}>
            <Text style={s.lbl}>Residenza / Città:</Text>
            <TextInput
              style={s.tInp}
              placeholder="Città"
              value={cur.anagrafica?.residenza || ''}
              onChangeText={(v) => updAnagrafica('residenza', v)}
            />
          </View>
        </View>

        {/* Codice Paziente & Generazione Sicura */}
        <View style={{ marginTop: 8, padding: 12, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8 }}>
          <View style={s.rowBet}>
            <Text style={[s.lbl, { marginTop: 0 }]}>🔑 Codice Personale (Accesso App):</Text>
            <TouchableOpacity
              onPress={() => {
                const nuovoCod = generaCodiceSicuro(cur.anagrafica?.nome, cur.anagrafica?.cognome);
                setCur({ ...cur, codice: nuovoCod });
              }}
              style={{ backgroundColor: LIME_SOFT, borderWidth: 1, borderColor: LIME_DARK, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}
            >
              <Text style={{ fontSize: 11, fontWeight: 'bold', color: LIME_TEXT }}>🎲 Genera Codice Sicuro</Text>
            </TouchableOpacity>
          </View>
          <TextInput
            style={[s.tInp, { marginTop: 6, fontWeight: 'bold', fontSize: 15, letterSpacing: 1 }, isDuplicateCode && { borderColor: '#EAB308', borderWidth: 2, backgroundColor: '#FEFCE8' }]}
            autoCapitalize="characters"
            placeholder="es. EP-8392"
            value={cur.codice || ''}
            onChangeText={(v) => setCur({ ...cur, codice: v })}
          />
          <Text style={{ fontSize: 11, color: '#64748B', fontStyle: 'italic' }}>
            Codice con suffisso casuale sicuro: non deducibile dal solo nome per garantire la privacy del paziente.
          </Text>
        </View>

        {/* Avviso Codice Già Esistente */}
        {isDuplicateCode ? (
          <View
            style={{
              backgroundColor: '#FEF3C7',
              borderColor: '#F59E0B',
              borderWidth: 1,
              borderRadius: 8,
              padding: 10,
              marginTop: 8,
              marginBottom: 10,
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#92400E' }}>
              ⚠️ ATTENZIONE: Il codice "{trimmedCode}" esiste già nel tuo elenco pazienti.
            </Text>
            <Text style={{ fontSize: 11, color: '#B45309', marginTop: 2 }}>
              Se salvi questa scheda, sovrascriverai completamente i dati del paziente esistente.
            </Text>
          </View>
        ) : null}

        <View style={[s.row, { marginTop: 10 }]}>
          <View style={{ flex: 1, marginRight: 6 }}>
            <Text style={s.lbl}>Peso Visita (kg):</Text>
            <TextInput
              style={s.inp}
              keyboardType="numeric"
              placeholder="kg"
              value={cur.peso_visita !== undefined && cur.peso_visita !== null && cur.peso_visita !== '' ? String(cur.peso_visita) : ''}
              onChangeText={(v) => setCur({ ...cur, peso_visita: v })}
            />
          </View>
          <View style={{ flex: 1, marginLeft: 6 }}>
            <Text style={s.lbl}>Altezza (cm):</Text>
            <TextInput
              style={s.inp}
              keyboardType="numeric"
              placeholder="cm"
              value={cur.anagrafica?.altezza ? String(cur.anagrafica.altezza) : ''}
              onChangeText={(v) => updAnagrafica('altezza', v)}
            />
          </View>
        </View>

        <Text style={[s.lbl, { marginTop: 10 }]}>Lingua predefinita paziente:</Text>
        <View style={[s.row, { flexWrap: 'wrap', gap: 6 }]}>
          {[['it', '🇮🇹 Italiano'], ['en', '🇬🇧 English'], ['fr', '🇫🇷 Français'], ['de', '🇩🇪 Deutsch']].map(([k, l]) => (
            <TouchableOpacity
              key={k}
              style={[s.mBtn, (cur.piano_dati?.lingua || 'it') === k && s.mAct, { minWidth: 90 }]}
              onPress={() => setCur({ ...cur, piano_dati: { ...(cur.piano_dati || {}), lingua: k } })}
            >
              <Text style={[s.mTxt, (cur.piano_dati?.lingua || 'it') === k && s.mTxtAct]}>{l}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={[
            s.sBtn,
            { backgroundColor: showMacro ? LIME_SOFT : '#F8FAFC', borderColor: showMacro ? LIME_DARK : '#E2E8F0', marginTop: 10 },
          ]}
          onPress={() => setCur({ ...cur, piano_dati: { ...(cur.piano_dati || {}), mostra_macro: !showMacro } })}
        >
          <Text style={s.sBtnTxt}>
            {showMacro ? '👁️ Macro e Kcal VISIBILI al paziente' : '🙈 Macro e Kcal NASCOSTI (solo dosi a crudo)'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            s.sBtn,
            { backgroundColor: cur.attivo ? '#DCFCE7' : '#FEE2E2', borderColor: cur.attivo ? '#16A34A' : '#DC2626' },
          ]}
          onPress={() => setCur({ ...cur, attivo: !cur.attivo })}
        >
          <Text style={s.sBtnTxt}>
            {cur.attivo ? '✅ ATTIVO (Tocca per bloccare)' : '⛔ BLOCCATO (Tocca per riattivare)'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            s.sBtn,
            {
              backgroundColor: (cur.allow_ai_diario || cur.piano_dati?.allow_ai_diario) ? '#EFF6FF' : '#F8FAFC',
              borderColor: (cur.allow_ai_diario || cur.piano_dati?.allow_ai_diario) ? '#2563EB' : '#CBD5E1',
              marginTop: 6,
            },
          ]}
          onPress={() => {
            const nextAi = !Boolean(cur.allow_ai_diario || cur.piano_dati?.allow_ai_diario);
            setCur({
              ...cur,
              allow_ai_diario: nextAi,
              piano_dati: { ...(cur.piano_dati || {}), allow_ai_diario: nextAi },
            });
          }}
        >
          <Text style={[s.sBtnTxt, { color: (cur.allow_ai_diario || cur.piano_dati?.allow_ai_diario) ? '#1D4ED8' : '#475569' }]}>
            {(cur.allow_ai_diario || cur.piano_dati?.allow_ai_diario)
              ? '🤖 AI Foto & Voce nel Diario Libero: ATTIVA'
              : '🤖 AI Foto & Voce nel Diario Libero: DISATTIVATA'}
          </Text>
        </TouchableOpacity>
        {(() => {
          const aiStats = M.getPatientAiUsageStats(cur);
          if (!aiStats.aiEnabled && aiStats.total === 0) return null;
          return (
            <View style={{ marginTop: 6, backgroundColor: '#F5F3FF', borderWidth: 1, borderColor: '#DDD6FE', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#5B21B6' }}>
                📊 Tocchi AI: Oggi {aiStats.today}/{aiStats.dailyLimit} • Ultimi 7 gg: {aiStats.last7Days} • Mese: {aiStats.month} • Totale: {aiStats.total}
                {aiStats.lastIso ? ` (ultimo: ${aiStats.lastIso.split('-').reverse().join('/')})` : ''}
              </Text>
            </View>
          );
        })()}

        <View style={{ marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderColor: '#E2E8F0' }}>
          <Text style={s.lbl}>Link App da inviare al paziente:</Text>
          <TextInput style={s.tInp} value={appUrl} onChangeText={setAppUrl} placeholder="https://..." />
          <TouchableOpacity
            style={[s.sBtn, { backgroundColor: '#25D366', borderColor: '#16A34A' }]}
            onPress={sendWhatsApp}
          >
            <Text style={[s.sBtnTxt, { color: '#FFF' }]}>📲 Invia Codice & Link su WhatsApp</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ─── VISITE ANTROPOMETRICHE & PLICOMETRIA (FITCOMPX) ──────────────── */}
      <View style={[s.card, { borderWidth: 1.5, borderColor: '#0284C7', backgroundColor: '#F0F9FF' }]}>
        <View style={s.rowBet}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <Text style={[s.sec, { color: '#0369A1', marginBottom: 2, fontSize: 16 }]}>
              🩺 Visite Antropometriche & Plicometria
            </Text>
            <Text style={{ fontSize: 12, color: '#0284C7' }}>
              Modello a 4 compartimenti (Grasso, Muscolo, Ossa, Liquidi - Stile FITcompX)
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            {(cur.visite_antropometriche || []).length >= 1 ? (
              <>
                <TouchableOpacity
                  style={[
                    s.btn,
                    {
                      marginTop: 0,
                      paddingVertical: 8,
                      paddingHorizontal: 12,
                      backgroundColor: '#10B981',
                      borderColor: '#059669',
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 5,
                    },
                  ]}
                  onPress={() => setShowComparisonModal(true)}
                >
                  <Text style={[s.btnTxt, { color: '#FFFFFF', fontSize: 12, fontWeight: 'bold' }]}>
                    🖥️ Mostra Confronto al Paziente
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    s.btn,
                    {
                      marginTop: 0,
                      paddingVertical: 8,
                      paddingHorizontal: 12,
                      backgroundColor: '#0F172A',
                      borderColor: '#334155',
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 5,
                    },
                  ]}
                  onPress={() => handleViewAntropoPdf()}
                >
                  <Text style={[s.btnTxt, { color: '#FFFFFF', fontSize: 12, fontWeight: 'bold' }]}>
                    📄 Vedi PDF
                  </Text>
                </TouchableOpacity>
              </>
            ) : null}
            <TouchableOpacity
              style={[s.btn, { marginTop: 0, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: '#0284C7', borderColor: '#0369A1' }]}
              onPress={handleOpenAntropoModal}
            >
              <Text style={[s.btnTxt, { color: '#FFFFFF', fontSize: 12 }]}>+ Nuova Visita</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Toggle Visibilità Referto al Paziente */}
        <TouchableOpacity
          onPress={() => {
            const nextVal = !cur.ha_antropometria;
            setCur({
              ...cur,
              ha_antropometria: nextVal,
              piano_dati: { ...(cur.piano_dati || {}), ha_antropometria: nextVal },
            });
          }}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            backgroundColor: cur.ha_antropometria ? '#DCFCE7' : '#FFFFFF',
            borderWidth: 1,
            borderColor: cur.ha_antropometria ? '#86EFAC' : '#CBD5E1',
            borderRadius: 8,
            padding: 10,
            marginTop: 10,
          }}
        >
          <View
            style={{
              width: 18,
              height: 18,
              borderRadius: 4,
              borderWidth: 1.5,
              borderColor: cur.ha_antropometria ? '#15803D' : '#94A3B8',
              backgroundColor: cur.ha_antropometria ? '#15803D' : '#FFFFFF',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {cur.ha_antropometria ? <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: 'bold' }}>✓</Text> : null}
          </View>
          <Text style={{ fontSize: 12, fontWeight: '600', color: cur.ha_antropometria ? '#166534' : '#64748B' }}>
            {cur.ha_antropometria
              ? '📊 Report Composizione Corporea ATTIVO e visibile nell’app dell’utente'
              : (cur.visite_antropometriche || []).length > 0
                ? '🙈 Report Composizione Corporea NASCOSTO nell’app dell’utente (attiva la spunta per mostrarlo)'
                : '🙈 Report Composizione Corporea NASCOSTO (nessuna rilevazione registrata)'}
          </Text>
        </TouchableOpacity>

        {/* Storico Visite Registrate */}
        <View style={{ marginTop: 12 }}>
          <Text style={[s.lbl, { color: '#0369A1' }]}>
            Storico Visite ({(cur.visite_antropometriche || []).length}):
          </Text>
          {(cur.visite_antropometriche || []).length === 0 ? (
            <Text style={{ fontSize: 12, color: '#64748B', fontStyle: 'italic', marginTop: 4 }}>
              Nessuna visita antropometrica ancora registrata. Tocca "+ Nuova Visita" per inserire pliche, circonferenze e diametri.
            </Text>
          ) : (
            (cur.visite_antropometriche || []).map((v, vIdx) => {
              const r = v.risultati || {};
              return (
                <View
                  key={v.id || vIdx}
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderWidth: 1,
                    borderColor: '#BAE6FD',
                    borderRadius: 8,
                    padding: 10,
                    marginTop: 6,
                  }}
                >
                  <View style={s.rowBet}>
                    <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>
                      📅 Visita del {v.data} ({r.peso || cur.peso_visita} kg)
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <TouchableOpacity
                        onPress={() => handleViewAntropoPdf(v)}
                        style={{ backgroundColor: '#E0F2FE', borderWidth: 1, borderColor: '#7DD3FC', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}
                      >
                        <Text style={{ fontSize: 11.5, color: '#0369A1', fontWeight: 'bold' }}>📄 Vedi PDF</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDeleteVisit(v.id)} style={{ padding: 2 }}>
                        <Text style={{ fontSize: 12, color: '#EF4444', fontWeight: 'bold' }}>🗑️ Elimina</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                  <Text style={{ fontSize: 12, color: '#334155', marginTop: 4 }}>
                    • Grasso: <Text style={{ fontWeight: 'bold' }}>{r.grasso?.pct ?? '-'}%</Text> ({r.grasso?.kg ?? '-'} kg) • Muscolo: <Text style={{ fontWeight: 'bold' }}>{r.muscolo?.pct ?? '-'}%</Text> ({r.muscolo?.kg ?? '-'} kg)
                  </Text>
                  <Text style={{ fontSize: 11.5, color: '#1E293B', marginTop: 2 }}>
                    🔥 BMR FITcompX: <Text style={{ fontWeight: 'bold', color: '#166534' }}>{r.metabolismo?.bmrFITcompX ?? '-'} kcal</Text> • BMR Harris-Benedict: <Text style={{ fontWeight: 'bold', color: '#1D4ED8' }}>{r.metabolismo?.bmrHarrisBenedict ?? '-'} kcal</Text>
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                    {r.metabolismo?.bmrFITcompX ? (
                      <TouchableOpacity
                        onPress={() => {
                          const bmrVal = String(r.metabolismo.bmrFITcompX);
                          updPianoRoot('bmr_base', bmrVal);
                          setAntropoSuccessMsg(`✅ BMR FITcompX applicato al piano: ${bmrVal} kcal!`);
                          setTimeout(() => setAntropoSuccessMsg(''), 2500);
                        }}
                        style={{ backgroundColor: '#F0FDF4', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: '#86EFAC' }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#166534' }}>
                          ⚡ Applica FITcompX ({r.metabolismo.bmrFITcompX} kcal)
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                    {r.metabolismo?.bmrHarrisBenedict ? (
                      <TouchableOpacity
                        onPress={() => {
                          const bmrVal = String(r.metabolismo.bmrHarrisBenedict);
                          updPianoRoot('bmr_base', bmrVal);
                          setAntropoSuccessMsg(`✅ BMR Harris-Benedict applicato al piano: ${bmrVal} kcal!`);
                          setTimeout(() => setAntropoSuccessMsg(''), 2500);
                        }}
                        style={{ backgroundColor: '#EFF6FF', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: '#93C5FD' }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#1D4ED8' }}>
                          📊 Applica Harris-Benedict ({r.metabolismo.bmrHarrisBenedict} kcal)
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              );
            })
          )}
        </View>

        {antropoSuccessMsg ? (
          <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#15803D', textAlign: 'center', marginTop: 8 }}>
            {antropoSuccessMsg}
          </Text>
        ) : null}
      </View>
      </>) : null}

      {adminTab === 'piano' ? (<>
      {/* ─── 3. PARAMETRI NUTRIZIONALI & BASALE ─────────────────────────── */}
      <View style={s.card}>
        <Text style={s.sec}>
          3. Parametri: {metodo === 'BENESSERE' ? '🌱 Benessere' : metodo === 'FITNESS' ? '⚡ Fitness' : '🔥 Atleta'}
        </Text>

        {/* ─── FABBISOGNO BASALE (BMR & LAF) COMUNE A TUTTI I PROFILI ─────── */}
        <View style={[s.wBox, { backgroundColor: '#F8FAFC', borderColor: '#CBD5E1', marginBottom: 14 }]}>
          <Text style={[s.bold, { color: '#0F172A', fontSize: 13, marginBottom: 6 }]}>
            ⚙️ Fabbisogno Basale & Livello di Attività (BMR & LAF):
          </Text>
          <View style={s.row}>
            <View style={s.col}>
              <Text style={s.lbl}>Basale / BMR (kcal):</Text>
              <TextInput
                style={s.inp}
                keyboardType="numeric"
                value={String(cur.piano_dati?.bmr_base ?? '1500')}
                onChangeText={(v) => handleUpdBmrOrLaf('bmr_base', v)}
              />
            </View>
            <View style={s.col}>
              <Text style={s.lbl}>Moltiplicatore LAF:</Text>
              <TextInput
                style={s.inp}
                keyboardType="numeric"
                value={String(cur.piano_dati?.coeff_laf ?? '1.2')}
                onChangeText={(v) => handleUpdBmrOrLaf('coeff_laf', v)}
              />
            </View>
          </View>
          <Text style={[s.txt, { fontWeight: 'bold', color: LIME_TEXT, marginTop: 6 }]}>
            Basale stimato: {curBmr} × {curLaf} = ~{bmrLafKcal} kcal/giorno
          </Text>
        </View>

        {/* ─── CASO 1: BENESSERE ────────────────────────────────────────── */}
        {metodo === 'BENESSERE' ? (
          <View style={{ marginTop: 4 }}>
            <Text style={[s.bold, { color: LIME_TEXT, marginBottom: 4 }]}>
              🌱 Target Giornaliero Macro & Calorie:
            </Text>

            {(() => {
              const p = safeNum(cur.piano_dati?.target_benessere?.p || 130);
              const f = safeNum(cur.piano_dati?.target_benessere?.f || 55);
              const c = safeNum(cur.piano_dati?.target_benessere?.c || 180);
              const pKcal = Math.round(p * 4);
              const fKcal = Math.round(f * 9);
              const cKcal = Math.round(c * 4);
              const totKcal = pKcal + fKcal + cKcal;
              const pPct = totKcal > 0 ? Math.round((pKcal / totKcal) * 100) : 0;
              const fPct = totKcal > 0 ? Math.round((fKcal / totKcal) * 100) : 0;
              const cPct = totKcal > 0 ? Math.round((cKcal / totKcal) * 100) : 0;
              const waterEst = ((startWeight * 32) / 1000).toFixed(1);
              const deltaBmr = totKcal - bmrLafKcal;

              return (
                <View>
                  <View style={s.row}>
                    <View style={s.col}>
                      <Text style={s.lbl}>Carbo C (g):</Text>
                      <TextInput
                        style={s.inp}
                        keyboardType="numeric"
                        value={String(cur.piano_dati?.target_benessere?.c ?? '180')}
                        onChangeText={(v) => updPiano('target_benessere', 'c', v)}
                      />
                      <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                        {cKcal} kcal ({cPct}%)
                      </Text>
                      <Text style={{ fontSize: 10, color: '#64748B' }}>
                        {M.calcGPerKg(c, startWeight)} g/kg
                      </Text>
                    </View>

                    <View style={s.col}>
                      <Text style={s.lbl}>Prot P (g):</Text>
                      <TextInput
                        style={s.inp}
                        keyboardType="numeric"
                        value={String(cur.piano_dati?.target_benessere?.p ?? '130')}
                        onChangeText={(v) => updPiano('target_benessere', 'p', v)}
                      />
                      <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                        {pKcal} kcal ({pPct}%)
                      </Text>
                      <Text style={{ fontSize: 10, color: '#64748B' }}>
                        {M.calcGPerKg(p, startWeight)} g/kg
                      </Text>
                    </View>

                    <View style={s.col}>
                      <Text style={s.lbl}>Grassi L (g):</Text>
                      <TextInput
                        style={s.inp}
                        keyboardType="numeric"
                        value={String(cur.piano_dati?.target_benessere?.f ?? '55')}
                        onChangeText={(v) => updPiano('target_benessere', 'f', v)}
                      />
                      <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                        {fKcal} kcal ({fPct}%)
                      </Text>
                      <Text style={{ fontSize: 10, color: '#64748B' }}>
                        {M.calcGPerKg(f, startWeight)} g/kg
                      </Text>
                    </View>
                  </View>

                  <View style={[s.wBox, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0', marginTop: 10 }]}>
                    <Text style={[s.bold, { fontSize: 14, color: '#166534' }]}>
                      🔥 Totale: {totKcal} kcal/die (C: {cKcal} • P: {pKcal} • L: {fKcal} kcal)
                    </Text>
                    <Text style={[s.txt, { fontSize: 12, color: '#15803D', marginTop: 2 }]}>
                      Bilancio vs Fabbisogno ({bmrLafKcal} kcal):{' '}
                      {deltaBmr > 0 ? `+${deltaBmr} kcal (surplus)` : deltaBmr < 0 ? `${deltaBmr} kcal (deficit)` : 'In pareggio'}
                    </Text>
                    <Text style={[s.txt, { fontSize: 11, color: '#64748B', marginTop: 2 }]}>
                      💧 Idratazione stimata: {waterEst} L/giorno
                    </Text>
                  </View>
                </View>
              );
            })()}

            <View style={{ marginTop: 12 }}>
              <Text style={s.lbl}>Target Passi Giornalieri (NEAT):</Text>
              <TextInput
                style={s.tInp}
                keyboardType="numeric"
                placeholder="es. 8000 o 10000"
                value={String(cur.passi_target ?? 8000)}
                onChangeText={(v) => setCur({ ...cur, passi_target: parseInt(v, 10) || 0 })}
              />
            </View>
          </View>
        ) : null}

        {/* ─── CASO 2: FITNESS / AMATORIALE ─────────────────────────────── */}
        {metodo === 'FITNESS' ? (
          <View style={{ marginTop: 4 }}>
            <Text style={[s.bold, { color: LIME_TEXT, marginBottom: 4 }]}>
              🛌 Giorno di Riposo (Base):
            </Text>

            {(() => {
              const p = safeNum(cur.piano_dati?.riposo_fitness?.p || 135);
              const f = safeNum(cur.piano_dati?.riposo_fitness?.f || 60);
              const c = safeNum(cur.piano_dati?.riposo_fitness?.c || 180);
              const pKcal = Math.round(p * 4);
              const fKcal = Math.round(f * 9);
              const cKcal = Math.round(c * 4);
              const totKcal = pKcal + fKcal + cKcal;
              const pPct = totKcal > 0 ? Math.round((pKcal / totKcal) * 100) : 0;
              const fPct = totKcal > 0 ? Math.round((fKcal / totKcal) * 100) : 0;
              const cPct = totKcal > 0 ? Math.round((cKcal / totKcal) * 100) : 0;

              return (
                <View>
                  <View style={s.row}>
                    <View style={s.col}>
                      <Text style={s.lbl}>Carbo C (g):</Text>
                      <TextInput
                        style={s.inp}
                        keyboardType="numeric"
                        value={String(cur.piano_dati?.riposo_fitness?.c ?? '180')}
                        onChangeText={(v) => updPiano('riposo_fitness', 'c', v)}
                      />
                      <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>{cKcal} kcal ({cPct}%)</Text>
                      <Text style={{ fontSize: 10, color: '#64748B' }}>{M.calcGPerKg(c, startWeight)} g/kg</Text>
                    </View>
                    <View style={s.col}>
                      <Text style={s.lbl}>Prot P (g):</Text>
                      <TextInput
                        style={s.inp}
                        keyboardType="numeric"
                        value={String(cur.piano_dati?.riposo_fitness?.p ?? '135')}
                        onChangeText={(v) => updPiano('riposo_fitness', 'p', v)}
                      />
                      <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>{pKcal} kcal ({pPct}%)</Text>
                      <Text style={{ fontSize: 10, color: '#64748B' }}>{M.calcGPerKg(p, startWeight)} g/kg</Text>
                    </View>
                    <View style={s.col}>
                      <Text style={s.lbl}>Grassi L (g):</Text>
                      <TextInput
                        style={s.inp}
                        keyboardType="numeric"
                        value={String(cur.piano_dati?.riposo_fitness?.f ?? '60')}
                        onChangeText={(v) => updPiano('riposo_fitness', 'f', v)}
                      />
                      <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>{fKcal} kcal ({fPct}%)</Text>
                      <Text style={{ fontSize: 10, color: '#64748B' }}>{M.calcGPerKg(f, startWeight)} g/kg</Text>
                    </View>
                  </View>

                  <View style={[s.wBox, { backgroundColor: '#F8FAFC', borderColor: '#CBD5E1', marginTop: 6 }]}>
                    <Text style={[s.bold, { color: '#0F172A', fontSize: 13 }]}>
                      Riposo: {totKcal} kcal (C: {cKcal} • P: {pKcal} • L: {fKcal} kcal)
                    </Text>
                    <Text style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                      C: {M.calcGPerKg(c, startWeight)} • P: {M.calcGPerKg(p, startWeight)} • L: {M.calcGPerKg(f, startWeight)} g/kg
                    </Text>
                  </View>

                  <View style={{ marginTop: 8, marginBottom: 4 }}>
                    <TouchableOpacity
                      style={[
                        s.sBtn,
                        {
                          backgroundColor: (cur.allow_self_fitness_workout || cur.piano_dati?.allow_self_fitness_workout) ? '#ECFDF5' : '#F8FAFC',
                          borderColor: (cur.allow_self_fitness_workout || cur.piano_dati?.allow_self_fitness_workout) ? '#16A34A' : '#CBD5E1',
                          marginTop: 0,
                        },
                      ]}
                      onPress={() => {
                        const nextVal = !Boolean(cur.allow_self_fitness_workout || cur.piano_dati?.allow_self_fitness_workout);
                        updPianoRoot('allow_self_fitness_workout', nextVal);
                      }}
                    >
                      <Text style={[s.sBtnTxt, { color: (cur.allow_self_fitness_workout || cur.piano_dati?.allow_self_fitness_workout) ? '#15803D' : '#475569' }]}>
                        {(cur.allow_self_fitness_workout || cur.piano_dati?.allow_self_fitness_workout)
                          ? '⚡ Autogestione allenamento giornaliero: ATTIVA'
                          : '⚡ Autogestione allenamento giornaliero: DISATTIVATA'}
                      </Text>
                    </TouchableOpacity>
                    <Text style={{ fontSize: 10.5, color: '#64748B', marginTop: 3 }}>
                      Permette all’amatore di inserire durata, intensità (4 livelli) e orario dell’allenamento di oggi (con dettatura vocale AI se abilitata sopra).
                    </Text>

                    {(cur.allow_self_fitness_workout || cur.piano_dati?.allow_self_fitness_workout) ? (
                      <View style={{ marginTop: 8, padding: 8, backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8 }}>
                        <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#166534', marginBottom: 6 }}>
                          🎯 % Reintegro kcal allenamento (su stima MET × peso):
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                          {[60, 75, 85, 100].map((pctOpt) => {
                            const curPct = safeNum(cur.piano_dati?.fitness_reintegro_pct ?? 85) || 85;
                            const act = curPct === pctOpt;
                            return (
                              <TouchableOpacity
                                key={pctOpt}
                                onPress={() => updPianoRoot('fitness_reintegro_pct', pctOpt)}
                                style={[s.chip, act && s.chipAct, { paddingVertical: 5, paddingHorizontal: 10 }]}
                              >
                                <Text style={[s.cTxt, act && s.cTxtAct]}>{pctOpt}%</Text>
                              </TouchableOpacity>
                            );
                          })}
                          <TextInput
                            style={[s.inp, { width: 58, textAlign: 'center', marginBottom: 0, paddingVertical: 4, backgroundColor: '#FFFFFF' }]}
                            keyboardType="numeric"
                            value={String(cur.piano_dati?.fitness_reintegro_pct ?? 85)}
                            onChangeText={(v) => updPianoRoot('fitness_reintegro_pct', v.replace(/[^0-9]/g, ''))}
                          />
                          <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#166534' }}>%</Text>
                        </View>
                        <Text style={{ fontSize: 10, color: '#15803D', marginTop: 5, lineHeight: 14 }}>
                          Formula: MET(sport, 4 livelli) × peso(kg) × ore × % scelta{'\n'}
                          • 60–75%: dimagrimento / ricomposizione (reintegro parziale){'\n'}
                          • 85%: standard amatore (compensa pause e stime teoriche) • 100%: reintegro pieno{'\n'}
                          • Split surplus: Recupero = % riposo (default 40/30/30) • Leggera/Media = 60/20/20 • ≥ 90 min o Intensa = 75% C / 15% P / 10% G
                        </Text>
                      </View>
                    ) : null}

                    {/* Toggle 2° orario di allenamento in giornata (Fitness) */}
                    <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderColor: '#E2E8F0' }}>
                      <TouchableOpacity
                        style={[
                          s.sBtn,
                          {
                            backgroundColor: (cur.allow_fitness_second_slot || cur.piano_dati?.allow_fitness_second_slot) ? '#ECFDF5' : '#F8FAFC',
                            borderColor: (cur.allow_fitness_second_slot || cur.piano_dati?.allow_fitness_second_slot) ? '#16A34A' : '#CBD5E1',
                            marginTop: 0,
                          },
                        ]}
                        onPress={() => {
                          const nextSecond = !Boolean(cur.allow_fitness_second_slot || cur.piano_dati?.allow_fitness_second_slot);
                          updPianoRoot('allow_fitness_second_slot', nextSecond);
                        }}
                      >
                        <Text style={[s.sBtnTxt, { color: (cur.allow_fitness_second_slot || cur.piano_dati?.allow_fitness_second_slot) ? '#15803D' : '#475569' }]}>
                          {(cur.allow_fitness_second_slot || cur.piano_dati?.allow_fitness_second_slot)
                            ? '⚡ 2° orario di allenamento in giornata: ATTIVO'
                            : '⚡ 2° orario di allenamento in giornata: DISATTIVATO'}
                        </Text>
                      </TouchableOpacity>
                      <Text style={{ fontSize: 10.5, color: '#64748B', marginTop: 3 }}>
                        Consente al paziente di aggiungere un 2° orario (es. Mattina + Sera) per distribuire i carboidrati su entrambi i momenti, mantenendo i kJ totali della giornata scelta.
                      </Text>
                    </View>

                    {/* Toggle Strava Amatore */}
                    <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderColor: '#E2E8F0' }}>
                      <TouchableOpacity
                        style={[
                          s.sBtn,
                          {
                            backgroundColor: (cur.allow_strava_amatore || cur.piano_dati?.allow_strava_amatore) ? '#FFF7ED' : '#F8FAFC',
                            borderColor: (cur.allow_strava_amatore || cur.piano_dati?.allow_strava_amatore) ? '#EA580C' : '#CBD5E1',
                            marginTop: 0,
                          },
                        ]}
                        onPress={() => {
                          const nextStrava = !Boolean(cur.allow_strava_amatore || cur.piano_dati?.allow_strava_amatore);
                          setCur((prev) => ({
                            ...prev,
                            allow_strava_amatore: nextStrava,
                            piano_dati: { ...(prev?.piano_dati || {}), allow_strava_amatore: nextStrava },
                          }));
                        }}
                      >
                        <Text style={[s.sBtnTxt, { color: (cur.allow_strava_amatore || cur.piano_dati?.allow_strava_amatore) ? '#C2410C' : '#475569' }]}>
                          {(cur.allow_strava_amatore || cur.piano_dati?.allow_strava_amatore)
                            ? '🟠 Collegamento Strava (Garmin/Watch): ATTIVO'
                            : '🟠 Collegamento Strava (Garmin/Watch): DISATTIVATO'}
                        </Text>
                      </TouchableOpacity>
                      <Text style={{ fontSize: 10.5, color: '#64748B', marginTop: 3 }}>
                        Consente all’amatore di collegare Strava per importare in automatico durata, sport e intensità di oggi nella formula B-sportlab.
                      </Text>

                      {(cur.allow_strava_amatore || cur.piano_dati?.allow_strava_amatore) && !isNew ? (
                        <View style={{ marginTop: 6, padding: 8, borderRadius: 8, backgroundColor: '#FFF7ED', borderWidth: 1, borderColor: '#FDBA74' }}>
                          {stravaDocSummary?.connected ? (
                            <View>
                              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#9A3412' }}>
                                🟠 Strava collegato: {stravaDocSummary.athleteName || 'Atleta'}
                              </Text>
                              {stravaDocSummary.lastActivity ? (
                                <Text style={{ fontSize: 11, color: '#7C2D12', marginTop: 2 }}>
                                  Ultima sincronia ({stravaDocSummary.lastActivity.dateIso}): {stravaDocSummary.lastActivity.activityName} • {stravaDocSummary.lastActivity.durationMin}' ({stravaDocSummary.lastActivity.intensity})
                                  {stravaDocSummary.lastActivity.averageHeartrate ? ` • FC ${stravaDocSummary.lastActivity.averageHeartrate}` : ''}
                                  {stravaDocSummary.lastActivity.rawCalories ? ` • Stima orologio: ${stravaDocSummary.lastActivity.rawCalories} kcal` : ''}
                                </Text>
                              ) : (
                                <Text style={{ fontSize: 11, color: '#9A3412', marginTop: 2 }}>Nessuna attività recente ancora importata.</Text>
                              )}
                            </View>
                          ) : (
                            <Text style={{ fontSize: 11, color: '#9A3412' }}>
                              ⏳ In attesa che il paziente prema «Collega Strava» dal suo Profilo.
                            </Text>
                          )}
                        </View>
                      ) : null}
                    </View>
                  </View>
                </View>
              );
            })()}

            <View style={{ marginTop: 14 }}>
              <View style={s.rowBet}>
                <Text style={[s.bold, { color: LIME_TEXT }]}>🔥 Tipologie Giorni di Allenamento (Fino a 10):</Text>
              </View>

              {(cur.piano_dati?.workouts_fitness || []).map((w, idx) => {
                const baseP = safeNum(cur.piano_dati?.riposo_fitness?.p || 135);
                const baseF = safeNum(cur.piano_dati?.riposo_fitness?.f || 60);
                const baseC = safeNum(cur.piano_dati?.riposo_fitness?.c || 180);
                const restKcal = (baseP * 4) + (baseF * 9) + (baseC * 4);
                const fitBmr = safeNum(cur.piano_dati?.bmr_base) || 1500;
                const fitLaf = safeNum(cur.piano_dati?.coeff_laf) || 1.2;

                const { p, f, c } = getWorkoutEffectiveMacros(w, baseP, baseF, baseC, {
                  peso: startWeight,
                  bmr: fitBmr,
                  coeffLaf: fitLaf,
                });

                const pKcal = Math.round(p * 4);
                const fKcal = Math.round(f * 9);
                const cKcal = Math.round(c * 4);
                const totKcal = pKcal + fKcal + cKcal;
                const pPct = totKcal > 0 ? Math.round((pKcal / totKcal) * 100) : 0;
                const fPct = totKcal > 0 ? Math.round((fKcal / totKcal) * 100) : 0;
                const cPct = totKcal > 0 ? Math.round((cKcal / totKcal) * 100) : 0;
                const diffKcal = totKcal - restKcal;
                const kjNum = safeNum(w.kj) || 0;
                const athCalcPreview = M.calcAthleteMacrosFromKj({
                  peso: startWeight,
                  bmr: fitBmr,
                  coeffLaf: fitLaf,
                  kj: kjNum,
                });

                return (
                  <View key={w.id || idx} style={[s.card, { marginTop: 10, padding: 12, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1' }]}>
                    <View style={s.rowBet}>
                      <TextInput
                        style={[s.bold, { flex: 1, fontSize: 14, color: '#0F172A', borderBottomWidth: 1, borderColor: '#E2E8F0', paddingBottom: 4 }]}
                        value={w.nome}
                        placeholder={`Allenamento ${idx + 1}`}
                        onChangeText={(v) => handleUpdWorkout(w.id, 'nome', v, idx)}
                      />
                      {(cur.piano_dati?.workouts_fitness || []).length > 1 ? (
                        <TouchableOpacity onPress={() => handleRemoveWorkout(w.id, idx)} style={{ paddingLeft: 8 }}>
                          <Text style={{ color: '#E53E3E', fontWeight: 'bold' }}>✕ Rimuovi</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>

                    {/* kJ consumati -> formula Atleta pura (BMR x LAF + kJ) */}
                    <View style={{ marginTop: 8, padding: 8, backgroundColor: '#EFF6FF', borderRadius: 8, borderWidth: 1, borderColor: '#BFDBFE' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#1E3A8A' }}>⚡ kJ consumati allenamento:</Text>
                          <Text style={{ fontSize: 10.5, color: '#1D4ED8', marginTop: 2 }}>
                            {kjNum > 0
                              ? `Formula Atleta (${Math.round(fitBmr * fitLaf)} + ${kjNum} kJ = ${athCalcPreview.kcalGiorno} kcal): ${athCalcPreview.c}C • ${athCalcPreview.p}P • ${athCalcPreview.f}L`
                              : 'Inserisci i kJ per calcolare C, P, L con formula Atleta (BMR × LAF + kJ)'}
                          </Text>
                        </View>
                        <TextInput
                          style={[s.inp, { width: 92, textAlign: 'center', marginBottom: 0, backgroundColor: '#FFFFFF', borderColor: '#93C5FD', fontWeight: 'bold' }]}
                          keyboardType="numeric"
                          placeholder="es. 400"
                          value={String(w.kj ?? '')}
                          onChangeText={(v) => {
                            const cleanKj = v.replace(/[^0-9]/g, '');
                            handleUpdWorkout(w.id, { kj: cleanKj }, undefined, idx);
                          }}
                        />
                      </View>
                    </View>

                    {/* Macro Inputs per questo giorno di allenamento */}
                    <View style={[s.row, { marginTop: 8 }]}>
                      <View style={s.col}>
                        <Text style={s.lbl}>Carbo C (g):</Text>
                        <TextInput
                          style={s.inp}
                          keyboardType="numeric"
                          value={String(w.c !== undefined ? w.c : c)}
                          onChangeText={(v) => handleUpdWorkout(w.id, 'c', v.replace(/[^0-9.,]/g, ''), idx)}
                        />
                        <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>{cKcal} kcal ({cPct}%)</Text>
                        <Text style={{ fontSize: 10, color: '#64748B' }}>{M.calcGPerKg(c, startWeight)} g/kg</Text>
                      </View>
                      <View style={s.col}>
                        <Text style={s.lbl}>Prot P (g):</Text>
                        <TextInput
                          style={s.inp}
                          keyboardType="numeric"
                          value={String(w.p !== undefined ? w.p : p)}
                          onChangeText={(v) => handleUpdWorkout(w.id, 'p', v.replace(/[^0-9.,]/g, ''), idx)}
                        />
                        <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>{pKcal} kcal ({pPct}%)</Text>
                        <Text style={{ fontSize: 10, color: '#64748B' }}>{M.calcGPerKg(p, startWeight)} g/kg</Text>
                      </View>
                      <View style={s.col}>
                        <Text style={s.lbl}>Grassi L (g):</Text>
                        <TextInput
                          style={s.inp}
                          keyboardType="numeric"
                          value={String(w.f !== undefined ? w.f : f)}
                          onChangeText={(v) => handleUpdWorkout(w.id, 'f', v.replace(/[^0-9.,]/g, ''), idx)}
                        />
                        <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>{fKcal} kcal ({fPct}%)</Text>
                        <Text style={{ fontSize: 10, color: '#64748B' }}>{M.calcGPerKg(f, startWeight)} g/kg</Text>
                      </View>
                    </View>

                    {/* 🚴 Carbo in Bici / Intra-Workout (opzionale) */}
                    {(() => {
                      const intraOre = safeNum(w.intra?.ore) || 0;
                      const intraGh = safeNum(w.intra?.gh_carbo) || 0;
                      const intraC = Math.round(intraOre * intraGh);
                      const recP = safeNum(w.recovery?.p) || 0;
                      const recC = safeNum(w.recovery?.c) || 0;
                      const recF = safeNum(w.recovery?.f) || 0;
                      const recKcal = Math.round((recP * 4) + (recC * 4) + (recF * 9));
                      const remMealsC = Math.max(0, c - intraC - recC);
                      const remMealsP = Math.max(0, p - recP);
                      const remMealsF = Math.max(0, f - recF);

                      return (
                        <View>
                          <View style={{ backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FCD34D', borderRadius: 8, padding: 9, marginTop: 6 }}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, flexWrap: 'wrap', gap: 4 }}>
                              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#B45309' }}>
                                🚴 Carbo in Bici / Intra-Workout:
                              </Text>
                              <View style={{ backgroundColor: '#FEF3C7', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5, borderWidth: 1, borderColor: '#FDE68A' }}>
                                <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#92400E' }}>
                                  {intraC}g C • {intraC * 4} kcal
                                </Text>
                              </View>
                            </View>
                            <TextInput
                              style={[s.tInp, { marginBottom: 6, backgroundColor: '#FFFFFF' }]}
                              placeholder="Prodotto Intra (es. Maltodestrine / Gel)"
                              value={w.intra?.nome || ''}
                              onChangeText={(v) => handleUpdWorkout(w.id, { intra: { ...(w.intra || {}), nome: v } }, undefined, idx)}
                            />
                            <View style={s.row}>
                              <View style={{ flex: 1 }}>
                                <Text style={s.lbl}>Ore:</Text>
                                <TextInput
                                  style={s.inp}
                                  keyboardType="numeric"
                                  value={String(w.intra?.ore ?? '0')}
                                  onChangeText={(v) => handleUpdWorkout(w.id, { intra: { ...(w.intra || {}), ore: v.replace(/[^0-9.,]/g, '') } }, undefined, idx)}
                                />
                              </View>
                              <View style={{ flex: 1, marginLeft: 8 }}>
                                <Text style={s.lbl}>g/h Carbo:</Text>
                                <TextInput
                                  style={s.inp}
                                  keyboardType="numeric"
                                  value={String(w.intra?.gh_carbo ?? '0')}
                                  onChangeText={(v) => handleUpdWorkout(w.id, { intra: { ...(w.intra || {}), gh_carbo: v.replace(/[^0-9.,]/g, '') } }, undefined, idx)}
                                />
                              </View>
                            </View>
                          </View>

                          {/* 🥤 Post-Workout Recovery (opzionale) */}
                          <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 9, marginTop: 6 }}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, flexWrap: 'wrap', gap: 4 }}>
                              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#166534' }}>
                                🥤 Post-Workout Recovery:
                              </Text>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5, borderWidth: 1, borderColor: '#BBF7D0' }}>
                                  <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#166534' }}>
                                    {recC}C • {recP}P • {recF}L (~{recKcal} kcal)
                                  </Text>
                                </View>
                                <TouchableOpacity
                                  onPress={() => handleUpdWorkout(w.id, { recovery: { nome: '', p: '0', c: '0', f: '0' } }, undefined, idx)}
                                  style={{ backgroundColor: '#FEF2F2', borderColor: '#FCA5A5', borderWidth: 1, borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2 }}
                                >
                                  <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#DC2626' }}>🔄 Azzera</Text>
                                </TouchableOpacity>
                              </View>
                            </View>

                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginVertical: 4 }}>
                              {M.POST_WORKOUT_PRESETS.map((pst, pIdx) => (
                                <TouchableOpacity
                                  key={pIdx}
                                  style={{ backgroundColor: '#DCFCE7', borderColor: '#4ADE80', borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 }}
                                  onPress={() => handleUpdWorkout(w.id, {
                                    recovery: { nome: pst.nome, p: String(pst.p), c: String(pst.c), f: String(pst.f) },
                                  }, undefined, idx)}
                                >
                                  <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#14532D' }}>{pst.label}</Text>
                                </TouchableOpacity>
                              ))}
                            </ScrollView>

                            <TextInput
                              style={[s.tInp, { marginTop: 2, backgroundColor: '#FFFFFF' }]}
                              placeholder="Shake post-workout (es. Recovery Shake 40C/30P)"
                              value={w.recovery?.nome || ''}
                              onChangeText={(v) => handleUpdWorkout(w.id, { recovery: { ...(w.recovery || {}), nome: v } }, undefined, idx)}
                            />
                            <View style={s.row}>
                              <View style={s.col}>
                                <Text style={s.lbl}>Carbo C (g):</Text>
                                <TextInput
                                  style={s.inp}
                                  keyboardType="numeric"
                                  value={String(w.recovery?.c ?? '0')}
                                  onChangeText={(v) => handleUpdWorkout(w.id, { recovery: { ...(w.recovery || {}), c: v.replace(/[^0-9.,]/g, '') } }, undefined, idx)}
                                />
                              </View>
                              <View style={s.col}>
                                <Text style={s.lbl}>Prot P (g):</Text>
                                <TextInput
                                  style={s.inp}
                                  keyboardType="numeric"
                                  value={String(w.recovery?.p ?? '0')}
                                  onChangeText={(v) => handleUpdWorkout(w.id, { recovery: { ...(w.recovery || {}), p: v.replace(/[^0-9.,]/g, '') } }, undefined, idx)}
                                />
                              </View>
                              <View style={s.col}>
                                <Text style={s.lbl}>Grassi L (g):</Text>
                                <TextInput
                                  style={s.inp}
                                  keyboardType="numeric"
                                  value={String(w.recovery?.f ?? '0')}
                                  onChangeText={(v) => handleUpdWorkout(w.id, { recovery: { ...(w.recovery || {}), f: v.replace(/[^0-9.,]/g, '') } }, undefined, idx)}
                                />
                              </View>
                            </View>
                          </View>

                          {/* Box Riepilogo Calorie e Surplus rispetto al Riposo */}
                          <View style={[s.wBox, { backgroundColor: '#F0FDF4', borderColor: '#86EFAC', marginTop: 6, marginBottom: 4, padding: 8 }]}>
                            <View style={s.rowBet}>
                              <Text style={[s.bold, { color: '#166534', fontSize: 12.5 }]}>
                                Totale: ~{totKcal} kcal ({diffKcal >= 0 ? `+${diffKcal}` : diffKcal} kcal vs Riposo)
                              </Text>
                              <TouchableOpacity
                                onPress={() => {
                                  // Reimposta stima di default bilanciata (+15g P, +8g F, +55g C) in un unico aggiornamento
                                  handleUpdWorkout(w.id, {
                                    kj: '',
                                    p: String(Math.round(baseP + 15)),
                                    f: String(Math.round(baseF + 8)),
                                    c: String(Math.round(baseC + 55)),
                                    intra: { ore: '0', gh_carbo: '0', nome: '' },
                                    recovery: { nome: '', p: '0', c: '0', f: '0' },
                                  }, undefined, idx);
                                }}
                                style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1, borderColor: '#86EFAC' }}
                              >
                                <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#166534' }}>⚡ Reset Stima (+350 kcal)</Text>
                              </TouchableOpacity>
                            </View>
                            <Text style={{ fontSize: 10.5, color: '#15803D', marginTop: 2 }}>
                              C: {M.calcGPerKg(c, startWeight)} • P: {M.calcGPerKg(p, startWeight)} • L: {M.calcGPerKg(f, startWeight)} g/kg • Acqua: +500ml
                            </Text>
                            {(intraC > 0 || recP > 0 || recC > 0 || recF > 0) ? (
                              <Text style={{ fontSize: 10.5, color: '#0F766E', fontWeight: 'bold', marginTop: 3 }}>
                                🍽️ Restante ai pasti (tolto Bici/Recovery): {remMealsC}g C • {remMealsP}g P • {remMealsF}g L
                              </Text>
                            ) : null}
                          </View>
                        </View>
                      );
                    })()}
                  </View>
                );
              })}

              {(cur.piano_dati?.workouts_fitness || []).length < 10 ? (
                <TouchableOpacity
                  onPress={handleAddWorkout}
                  style={[s.sBtn, { marginTop: 10, backgroundColor: '#F7FEE7', borderColor: '#84CC16' }]}
                >
                  <Text style={[s.sBtnTxt, { color: LIME_TEXT }]}>+ Aggiungi Tipo Allenamento (max 10)</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        ) : null}

        {/* ─── CASO 3: ATLETA / PERFORMANCE ─────────────────────────────── */}
        {metodo === 'ATLETA' ? (
          <View style={{ marginTop: 4 }}>
            <TouchableOpacity
              onPress={() => {
                const nextVal = !Boolean(cur.piano_dati?.allow_custom_intra_diario);
                setCur((prev) => ({
                  ...prev,
                  allow_custom_intra_diario: nextVal,
                  piano_dati: {
                    ...(prev?.piano_dati || {}),
                    allow_custom_intra_diario: nextVal,
                  },
                }));
              }}
              activeOpacity={0.8}
              style={{
                marginBottom: 10,
                padding: 10,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: cur.piano_dati?.allow_custom_intra_diario ? '#F59E0B' : '#E2E8F0',
                backgroundColor: cur.piano_dati?.allow_custom_intra_diario ? '#FFFBEB' : '#F8FAFC',
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: cur.piano_dati?.allow_custom_intra_diario ? '#92400E' : '#334155' }}>
                  🚴 Carbo Intra-Workout modificabili nel Diario Libero
                </Text>
                <Text style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                  Permette a questo atleta di modificare i grammi di carboidrati in bici nella giornata in corso.
                </Text>
              </View>
              <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: cur.piano_dati?.allow_custom_intra_diario ? '#D97706' : '#CBD5E1' }}>
                <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#FFF' }}>
                  {cur.piano_dati?.allow_custom_intra_diario ? '✅ ABILITATO' : '🔒 DISABILITATO'}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                const nextVal = !Boolean(cur.piano_dati?.allow_self_kj_atleta);
                setCur((prev) => ({
                  ...prev,
                  allow_self_kj_atleta: nextVal,
                  piano_dati: {
                    ...(prev?.piano_dati || {}),
                    allow_self_kj_atleta: nextVal,
                  },
                }));
              }}
              activeOpacity={0.8}
              style={{
                marginBottom: 10,
                padding: 10,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: cur.piano_dati?.allow_self_kj_atleta ? '#16A34A' : '#E2E8F0',
                backgroundColor: cur.piano_dati?.allow_self_kj_atleta ? '#F0FDF4' : '#F8FAFC',
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: cur.piano_dati?.allow_self_kj_atleta ? '#166534' : '#334155' }}>
                  ⚡ Consenti modifica kJ allenamento in autonomia (max 7000 kJ)
                </Text>
                <Text style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                  L’atleta può inserire o correggere i kJ di ogni giornata (es. settimana Lun–Dom) ricalcolando calorie e carboidrati senza modificare la tua scheda.
                </Text>
              </View>
              <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: cur.piano_dati?.allow_self_kj_atleta ? '#16A34A' : '#CBD5E1' }}>
                <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#FFF' }}>
                  {cur.piano_dati?.allow_self_kj_atleta ? '✅ ABILITATO' : '🔒 DISABILITATO'}
                </Text>
              </View>
            </TouchableOpacity>
            <View style={{ marginTop: 8 }}>
              <Text style={[s.bold, { color: LIME_TEXT }]}>📅 Creazione Microciclo a Date Reali:</Text>
              <View style={s.row}>
                <View style={{ flex: 2 }}>
                  <Text style={s.lbl}>Data Inizio (GG/MM/AAAA):</Text>
                  <TextInput
                    style={s.inp}
                    placeholder="es. 26/11/2026"
                    value={athStartDate}
                    onChangeText={setAthStartDate}
                  />
                </View>
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={s.lbl}>N° Giorni:</Text>
                  <TextInput
                    style={s.inp}
                    keyboardType="numeric"
                    value={athNumDays}
                    onChangeText={setAthNumDays}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={[s.sBtn, { backgroundColor: LIME_SOFT, borderColor: LIME_DARK, marginTop: 8 }]}
                onPress={handleRegenerateAthleteCycle}
              >
                <Text style={[s.sBtnTxt, { color: LIME_TEXT }]}>
                  📅 Genera / Ricalcola Microciclo ({athNumDays} giorni)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[s.sBtn, { backgroundColor: '#F0FDF4', borderColor: '#16A34A', marginTop: 6 }]}
                onPress={() => {
                  const weekLabels = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
                  const rawD = M.parseDMY(athStartDate || M.formatDateDMY(new Date()));
                  const dow = rawD.getDay();
                  const diffToMon = dow === 0 ? -6 : (1 - dow);
                  const startD = new Date(rawD.getTime());
                  startD.setDate(startD.getDate() + diffToMon);
                  setAthStartDate(M.formatDateDMY(startD));
                  const weekDays = weekLabels.map((lbl, idx) => {
                    const d = new Date(startD.getTime());
                    d.setDate(d.getDate() + idx);
                    return {
                      id: `ath_week_${idx + 1}_${Date.now()}`,
                      data: M.formatDateDMY(d),
                      nome: lbl,
                      kj: '0',
                      intra: { ore: '0', gh_carbo: '60', nome: 'Maltodestrine / Gel' },
                      recovery: { nome: 'Recovery Shake', p: '30', c: '40', f: '2' },
                      nota_giorno: '',
                      mostra_nota_giorno: true,
                      pasti_custom: {},
                    };
                  });
                  setCur((prev) => ({
                    ...prev,
                    piano_dati: {
                      ...(prev?.piano_dati || {}),
                      giorni_atleta: weekDays,
                    },
                  }));
                }}
              >
                <Text style={[s.sBtnTxt, { color: '#166534' }]}>
                  🗓️ Genera Settimana Lun–Dom (0 kJ, ideale per autonomia)
                </Text>
              </TouchableOpacity>

              {/* CoachPeaking / Calendario: Import da Screenshot (AI) */}
              <TouchableOpacity
                disabled={screenshotLoading}
                style={[s.sBtn, { backgroundColor: screenshotLoading ? '#E2E8F0' : '#EFF6FF', borderColor: '#2563EB', marginTop: 6 }]}
                onPress={handleScanScheduleScreenshot}
              >
                <Text style={[s.sBtnTxt, { color: '#1D4ED8' }]}>
                  {screenshotLoading
                    ? '⏳ Lettura screenshot CoachPeaking / Piano in corso...'
                    : '📷 Importa kJ da Screenshot CoachPeaking / Piano (AI)'}
                </Text>
              </TouchableOpacity>

              {screenshotErr ? (
                <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#DC2626', marginTop: 6 }}>
                  ⚠️ {screenshotErr}
                </Text>
              ) : null}

              {screenshotPreview ? (
                <View style={{ marginTop: 8, padding: 10, borderRadius: 8, backgroundColor: '#EFF6FF', borderWidth: 1.5, borderColor: '#3B82F6' }}>
                  <View style={s.rowBet}>
                    <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#1E3A8A' }}>
                      📋 Anteprima giorni letti ({screenshotPreview.days.length}):
                    </Text>
                    <TouchableOpacity onPress={() => setScreenshotPreview(null)}>
                      <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#64748B' }}>✕</Text>
                    </TouchableOpacity>
                  </View>
                  {screenshotPreview.summary ? (
                    <Text style={{ fontSize: 11, color: '#1D4ED8', marginTop: 2, marginBottom: 6 }}>{screenshotPreview.summary}</Text>
                  ) : null}
                  {screenshotPreview.days.map((d, idx) => (
                    <Text key={`scp_${idx}`} style={{ fontSize: 11.5, color: '#0F172A', marginTop: 2 }}>
                      • <Text style={{ fontWeight: 'bold' }}>{d.dayName || d.date || `Giorno ${idx + 1}`}</Text>
                      {d.date ? ` (${d.date})` : ''}: <Text style={{ fontWeight: 'bold', color: '#15803D' }}>{d.kj} kJ</Text>
                      {d.durationMin ? ` (${d.durationMin}')` : ''}
                      {d.workoutTitle ? ` — ${d.workoutTitle}` : ''}
                    </Text>
                  ))}
                  <TouchableOpacity
                    style={[s.sBtn, { backgroundColor: '#16A34A', borderColor: '#15803D', marginTop: 8 }]}
                    onPress={() => {
                      applyExtractedDaysToAthlete(screenshotPreview.days, 'Screenshot AI');
                      setScreenshotPreview(null);
                    }}
                  >
                    <Text style={[s.sBtnTxt, { color: '#FFFFFF' }]}>✓ Applica alla Tabella Giornate</Text>
                  </TouchableOpacity>
                </View>
              ) : null}

              {/* Intervals.icu (Solo Dottore — 100% invisibile al paziente) */}
              <View style={{ marginTop: 12, padding: 12, borderRadius: 10, backgroundColor: '#0F172A', borderWidth: 1, borderColor: '#334155' }}>
                <View style={s.rowBet}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#38BDF8' }}>
                      🔗 Intervals.icu (Solo Coach • invisibile all’utente)
                    </Text>
                    <Text style={{ fontSize: 10.5, color: '#94A3B8', marginTop: 2 }}>
                      Importa i kJ programmati dal tuo profilo Coach e controlla gli scarti &gt; 10%.
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, alignItems: 'flex-end' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#CBD5E1', marginBottom: 4 }}>
                      Intervals.icu Athlete ID (es. i12345):
                    </Text>
                    <TextInput
                      style={[s.inp, { backgroundColor: '#1E293B', color: '#FFFFFF', borderColor: '#475569', marginBottom: 0, textAlign: 'left', paddingHorizontal: 10 }]}
                      placeholder="i12345"
                      placeholderTextColor="#64748B"
                      value={ivAthleteId}
                      onChangeText={setIvAthleteId}
                      autoCapitalize="none"
                    />
                  </View>
                  <TouchableOpacity
                    disabled={ivLoading}
                    onPress={handleSaveIntervalsOnly}
                    style={{ backgroundColor: '#334155', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8 }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: 'bold' }}>💾 Salva ID</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  onPress={() => setIvAlertEnabled((v) => !v)}
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, padding: 8, borderRadius: 8, backgroundColor: '#1E293B', borderWidth: 1, borderColor: ivAlertEnabled ? '#38BDF8' : '#334155' }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: '#E2E8F0', flex: 1 }}>
                    🔔 Notifica Push sul tuo dispositivo se scarto &gt; 10%
                  </Text>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: ivAlertEnabled ? '#4ADE80' : '#94A3B8' }}>
                    {ivAlertEnabled ? 'ATTIVA' : 'OFF'}
                  </Text>
                </TouchableOpacity>

                <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                  <TouchableOpacity
                    disabled={ivLoading || !ivAthleteId.trim()}
                    onPress={handleImportWeekIntervals}
                    style={{ flex: 1, backgroundColor: '#0284C7', paddingVertical: 9, paddingHorizontal: 8, borderRadius: 8, alignItems: 'center' }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: 'bold', textAlign: 'center' }}>
                      {ivLoading ? '⏳ Attendi...' : '📥 Importa kJ Settimana'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={ivLoading || isNew}
                    onPress={handleRefreshPatientIntervalsReport}
                    style={{ flex: 1, backgroundColor: '#1E293B', borderWidth: 1, borderColor: '#475569', paddingVertical: 9, paddingHorizontal: 8, borderRadius: 8, alignItems: 'center' }}
                  >
                    <Text style={{ color: '#A3E635', fontSize: 11.5, fontWeight: 'bold', textAlign: 'center' }}>
                      📊 Report 14 gg
                    </Text>
                  </TouchableOpacity>
                </View>

                {ivMsg ? (
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: ivMsg.startsWith('❌') ? '#FCA5A5' : '#4ADE80', marginTop: 8 }}>
                    {ivMsg}
                  </Text>
                ) : null}

                {ivReports.length > 0 ? (
                  <View style={{ marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderColor: '#334155', gap: 6 }}>
                    <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#CBD5E1' }}>
                      Confronto Previsto vs Svolto (ultimi {ivReports.length} allenamenti):
                    </Text>
                    {ivReports.map((r) => {
                      const sign = Number(r.delta_pct) > 0 ? '+' : '';
                      const isAlert = Boolean(r.exceeds_threshold);
                      return (
                        <View
                          key={`ivd_${r.id}`}
                          style={{ backgroundColor: '#1E293B', borderRadius: 7, padding: 8, borderWidth: 1, borderColor: isAlert ? '#EF4444' : '#334155' }}
                        >
                          <View style={s.rowBet}>
                            <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#FFFFFF', flex: 1 }}>
                              {r.activity_date.split('-').reverse().join('/')} • {r.activity_name}
                            </Text>
                            <Text style={{ fontSize: 11, fontWeight: 'bold', color: isAlert ? '#FCA5A5' : '#4ADE80' }}>
                              {sign}{r.delta_pct}%
                            </Text>
                          </View>
                          <View style={[s.rowBet, { marginTop: 3 }]}>
                            <Text style={{ fontSize: 11, color: '#94A3B8' }}>
                              Prev: {r.planned_kj} kJ → Svolti: <Text style={{ color: '#FFFFFF', fontWeight: 'bold' }}>{r.actual_kj} kJ</Text>
                            </Text>
                            {r.actual_kj > 0 ? (
                              <TouchableOpacity
                                onPress={() => applyExtractedDaysToAthlete([{ dateDMY: r.activity_date.split('-').reverse().join('/'), kj: r.actual_kj, workoutTitle: r.activity_name }], 'Report Intervals')}
                                style={{ backgroundColor: '#0284C7', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 5 }}
                              >
                                <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: 'bold' }}>↺ Usa {r.actual_kj} kJ</Text>
                              </TouchableOpacity>
                            ) : null}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                ) : null}
              </View>
            </View>

            {dupFeedback ? (
              <View style={{ marginTop: 8, padding: 8, backgroundColor: '#DCFCE7', borderRadius: 6, borderWidth: 1, borderColor: '#86EFAC' }}>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>{dupFeedback}</Text>
              </View>
            ) : null}

            <View style={{ marginTop: 14 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, flexWrap: 'wrap', gap: 8 }}>
                <Text style={[s.bold, { color: '#0F172A', marginBottom: 0 }]}>
                  Tabella Giornate Microciclo ({(cur.piano_dati?.giorni_atleta || []).length} giorni):
                </Text>
                {(cur.piano_dati?.giorni_atleta || []).length > 0 ? (() => {
                  const allList = cur.piano_dati?.giorni_atleta || [];
                  const allCollapsed = allList.every((d, i) => collapsedAthleteDays[d.id || `idx_${i}`] !== false);
                  return (
                    <TouchableOpacity
                      onPress={() => {
                        const next = {};
                        if (allCollapsed) {
                          allList.forEach((d, i) => { next[d.id || `idx_${i}`] = false; });
                        }
                        setCollapsedAthleteDays(next);
                      }}
                      style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5E1' }}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#334155' }}>
                        {allCollapsed ? '📂 Apri tutti i giorni' : '📁 Chiudi tutti i giorni'}
                      </Text>
                    </TouchableOpacity>
                  );
                })() : null}
              </View>

              {(() => {
                const isSelfAth = Boolean(cur.piano_dati?.allow_self_kj_atleta);
                const liveSelfWeek = isSelfAth && M.getSelfManagedAthleteWeek
                  ? M.getSelfManagedAthleteWeek(cur.piano_dati?.giorni_atleta || [])
                  : [];
                const selfKjWeek = cur.diario_alimentare?.__self_kj_week;
                const selfDaysWithVal = (selfKjWeek?.days || []).filter((d) => d.kj !== null && d.kj !== undefined && d.kj !== '');
                if (selfDaysWithVal.length === 0 && !isSelfAth) return null;
                return (
                  <View style={{ backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#6EE7B7', borderRadius: 8, padding: 10, marginBottom: 8 }}>
                    {isSelfAth ? (
                      <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#047857', marginBottom: selfDaysWithVal.length > 0 ? 6 : 0 }}>
                        🔄 Autogestione attiva: date allineate alla settimana corrente ({liveSelfWeek[0]?.data || ''} → {liveSelfWeek[liveSelfWeek.length - 1]?.data || ''})
                      </Text>
                    ) : null}
                    {selfDaysWithVal.length > 0 ? (
                      <>
                        <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#065F46', marginBottom: 4 }}>
                          🏃 kJ inseriti dall’atleta in autogestione:
                        </Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                          {selfDaysWithVal.map((sd, sIdx) => {
                            const matchedLive = liveSelfWeek.find((lw) => (sd.id && lw.id === sd.id) || (sd.nome && lw.nome === sd.nome));
                            const lblNome = matchedLive?.nome || sd.nome || '';
                            const lblData = matchedLive?.data || sd.data || '';
                            return (
                              <View key={sd.id || sIdx} style={{ backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#A7F3D0', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 }}>
                                <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#047857' }}>
                                  {lblNome}{lblData ? ` (${lblData})` : ''}: {sd.kj} kJ
                                </Text>
                              </View>
                            );
                          })}
                        </View>
                      </>
                    ) : null}
                  </View>
                );
              })()}

              {(() => {
                const rawAthDays = cur.piano_dati?.giorni_atleta || [];
                const isSelfAth = Boolean(cur.piano_dati?.allow_self_kj_atleta);
                const orderedDays = isSelfAth && M.getSelfManagedAthleteWeek
                  ? M.getSelfManagedAthleteWeek(rawAthDays)
                  : rawAthDays.map((g, i) => ({ ...g, _origIdx: i }));
                return orderedDays.map((g, displayIdx) => {
                  const idx = g._origIdx !== undefined ? g._origIdx : displayIdx;
                  const selfKjWeek = cur.diario_alimentare?.__self_kj_week;
                  const hasSelfWeekSnap = Boolean(selfKjWeek && (selfKjWeek.map || (Array.isArray(selfKjWeek.days) && selfKjWeek.days.length > 0)));
                  const gIso = g.data && String(g.data).includes('/') ? String(g.data).split('/').reverse().join('-') : null;
                  const rawSelfFromMap = selfKjWeek?.map?.[g.id] ?? selfKjWeek?.map?.[g.data] ?? selfKjWeek?.days?.find((d) => (g.id && d.id === g.id) || (g.data && d.data === g.data))?.kj;
                  const rawSelfFromDiary = (!hasSelfWeekSnap && gIso) ? cur.diario_alimentare?.[gIso]?.customKj : null;
                  const athleteSelfKj = (rawSelfFromMap !== undefined && rawSelfFromMap !== null && rawSelfFromMap !== '')
                    ? rawSelfFromMap
                    : ((rawSelfFromDiary !== undefined && rawSelfFromDiary !== null && rawSelfFromDiary !== '') ? rawSelfFromDiary : null);
                const b = safeNum(cur.piano_dati?.bmr_base) || 1500;
                const c = safeNum(cur.piano_dati?.coeff_laf) || 1.2;
                const kj1 = safeNum(g.kj) || 0;
                const hasWo2 = Boolean(g.has_wo2);
                const kj2 = hasWo2 ? (safeNum(g.kj2) || 0) : 0;
                const kj = kj1 + kj2;
                const totKcalEst = Math.round((b * c) + kj);
                const hasWorkoutDay = kj > 0;
                const hasWorkout2Day = hasWorkoutDay && hasWo2 && (kj2 > 0 || (safeNum(g.intra2?.ore) > 0 && safeNum(g.intra2?.gh_carbo) > 0));

                const ore1 = safeNum(g.intra?.ore) || 0;
                const gh1 = safeNum(g.intra?.gh_carbo) || 0;
                const rawIntra1C = Math.round(ore1 * gh1);
                const ore2 = hasWo2 ? (safeNum(g.intra2?.ore) || 0) : 0;
                const gh2 = hasWo2 ? (safeNum(g.intra2?.gh_carbo) || 0) : 0;
                const rawIntra2C = hasWo2 ? Math.round(ore2 * gh2) : 0;
                const rawIntraC = rawIntra1C + rawIntra2C;
                const rawIntraKcal = rawIntraC * 4;

                // Calcolo post workout (1° + eventuale 2° allenamento)
                const rawPost1P = (g.recovery?.p !== undefined && g.recovery?.p !== '') ? safeNum(g.recovery.p) : 0;
                const rawPost1C = (g.recovery?.c !== undefined && g.recovery?.c !== '') ? safeNum(g.recovery.c) : 0;
                const rawPost1F = (g.recovery?.f !== undefined && g.recovery?.f !== '') ? safeNum(g.recovery.f) : 0;
                const rawPost2P = hasWo2 && (g.recovery2?.p !== undefined && g.recovery2?.p !== '') ? safeNum(g.recovery2.p) : 0;
                const rawPost2C = hasWo2 && (g.recovery2?.c !== undefined && g.recovery2?.c !== '') ? safeNum(g.recovery2.c) : 0;
                const rawPost2F = hasWo2 && (g.recovery2?.f !== undefined && g.recovery2?.f !== '') ? safeNum(g.recovery2.f) : 0;
                const rawPostP = rawPost1P + rawPost2P;
                const rawPostC = rawPost1C + rawPost2C;
                const rawPostF = rawPost1F + rawPost2F;
                const rawPostKcal = Math.round((rawPostP * 4) + (rawPostC * 4) + (rawPostF * 9));

                // In motore.js Intra & Post si applicano nei giorni di allenamento (kJ > 0)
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

                // Macro target giornata (0.8 g/kg grassi a kj=0)
                const totP = safeNum(g.target_macro?.p) || Math.round(startWeight * 1.8);
                const totF = safeNum(g.target_macro?.f) || Math.round(startWeight * 0.8);
                const totC = safeNum(g.target_macro?.c) || Math.max(100, Math.round((totKcalEst - (totP * 4) - (totF * 9)) / 4));
                const pKcal = Math.round(totP * 4);
                const fKcal = Math.round(totF * 9);
                const cKcal = Math.round(totC * 4);
                const totKcalMacro = pKcal + fKcal + cKcal;
                const pPct = totKcalMacro > 0 ? Math.round((pKcal / totKcalMacro) * 100) : 0;
                const fPct = totKcalMacro > 0 ? Math.round((fKcal / totKcalMacro) * 100) : 0;
                const cPct = totKcalMacro > 0 ? Math.round((cKcal / totKcalMacro) * 100) : 0;

                // Ripartizione automatica esatta per ciascun pasto (allineata al 100% a motore.js)
                const pnCust = g.pasti_custom?.['Pre-nanna'];
                const pnC = pnCust?.c !== undefined && pnCust?.c !== '' ? safeNum(pnCust.c) : 7;
                const pnP = pnCust?.p !== undefined && pnCust?.p !== '' ? safeNum(pnCust.p) : 0;
                const pnF = pnCust?.f !== undefined && pnCust?.f !== '' ? safeNum(pnCust.f) : 0;

                const remAutoP = Math.max(0, totP - postP - pnP);
                const remAutoF = Math.max(0, totF - postF - pnF);
                const remAutoC = Math.max(0, totC - intraC - postC - pnC);
                const mealCarbs = M.calcAthleteMealCarbs({ peso: startWeight, remC: remAutoC, kjOggi: kj });

                const autoWeightsP = hasWorkoutDay
                  ? { Colazione: 0.22, Pranzo: 0.33, Merenda: 0.15, Cena: 0.30 }
                  : { Colazione: 0.20, 'Spuntino mattina': 0.10, Pranzo: 0.30, Merenda: 0.12, Cena: 0.28 };
                const autoWeightsF = hasWorkoutDay
                  ? { Colazione: 0.20, Pranzo: 0.35, Merenda: 0.15, Cena: 0.30 }
                  : { Colazione: 0.18, 'Spuntino mattina': 0.10, Pranzo: 0.32, Merenda: 0.12, Cena: 0.28 };
                const dayMealsOrder = hasWorkoutDay ? M.MEALS : M.COMPONI_MEALS_WITH_SNACK;

                const dayAutoMealTargets = {};
                dayMealsOrder.forEach((m) => {
                  const pVal = Math.round(remAutoP * (autoWeightsP[m] || 0));
                  const fVal = Math.round(remAutoF * (autoWeightsF[m] || 0));
                  const cVal = mealCarbs[m] !== undefined ? mealCarbs[m] : 0;
                  const kcalVal = (pVal * 4) + (fVal * 9) + (cVal * 4);
                  dayAutoMealTargets[m] = { p: pVal, f: fVal, c: cVal, kcal: kcalVal };
                });
                dayAutoMealTargets['Pre-nanna'] = { p: pnP, f: pnF, c: pnC, kcal: (pnP * 4) + (pnF * 9) + (pnC * 4) };

                const hasAnyCustomInDay = Object.keys(g.pasti_custom || {}).some(
                  (k) => g.pasti_custom[k]?.c || g.pasti_custom[k]?.p || g.pasti_custom[k]?.f
                );

                // Somma macro dei pasti solidi (5 con allenamento, 6 a riposo con Spuntino mattina) + Bici (Intra) + Post-Workout vs Target Giornata
                const athleteMealsList = hasWorkoutDay
                  ? (M.ATHLETE_MEALS || ['Colazione', 'Pranzo', 'Merenda', 'Cena', 'Pre-nanna'])
                  : (M.ATHLETE_REST_MEALS || ['Colazione', 'Spuntino mattina', 'Pranzo', 'Merenda', 'Cena', 'Pre-nanna']);
                const effMealsMap = {};
                let sumMealsC = 0;
                let sumMealsP = 0;
                let sumMealsF = 0;
                athleteMealsList.forEach((mName) => {
                  const at = dayAutoMealTargets[mName] || { p: 0, c: 0, f: 0 };
                  const cm = g.pasti_custom?.[mName] || {};
                  const mC = (cm.c !== undefined && cm.c !== null && cm.c !== '') ? safeNum(cm.c) : at.c;
                  const mP = (cm.p !== undefined && cm.p !== null && cm.p !== '') ? safeNum(cm.p) : at.p;
                  const mF = (cm.f !== undefined && cm.f !== null && cm.f !== '') ? safeNum(cm.f) : at.f;
                  effMealsMap[mName] = { c: mC, p: mP, f: mF, kcal: (mP * 4) + (mC * 4) + (mF * 9), isCustom: Boolean(cm.c || cm.p || cm.f) };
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
                const hasPeriSupplements = (intraC > 0 || postC > 0 || postP > 0 || postF > 0);
                const isCloseToTarget = Math.abs(diffC) <= 5 && Math.abs(diffP) <= 3 && Math.abs(diffF) <= 3;
                const isPeriCarboOverflow = (intraC + postC + pnC) > totC;

                const isDupOpen = dupSourceIdx === idx;
                const dayCollapseKey = g.id || `idx_${idx}`;
                const isDayCollapsed = collapsedAthleteDays[dayCollapseKey] !== false;

                return (
                  <View key={g.id || idx} style={[s.card, { marginTop: 10, padding: 12, backgroundColor: '#F8FAFC' }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
                      <TextInput
                        style={[s.bold, { flex: 1, minWidth: 140, fontSize: 15, color: LIME_TEXT, paddingVertical: 4 }]}
                        value={g.nome}
                        onChangeText={(v) => handleUpdAthleteDay(idx, 'nome', v)}
                      />
                      <TouchableOpacity
                        onPress={() => setCollapsedAthleteDays((prev) => ({ ...prev, [dayCollapseKey]: isDayCollapsed ? false : true }))}
                        style={{ flexShrink: 0, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: isDayCollapsed ? '#DCFCE7' : '#F1F5F9', borderRadius: 6, borderWidth: 1, borderColor: isDayCollapsed ? '#16A34A' : '#CBD5E1' }}
                      >
                        <Text style={{ color: isDayCollapsed ? '#166534' : '#334155', fontSize: 12, fontWeight: 'bold' }}>
                          {isDayCollapsed ? '▸ Apri' : '▾ Chiudi'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => setDupSourceIdx(isDupOpen ? null : idx)}
                        style={{ flexShrink: 0, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: isDupOpen ? '#DBEAFE' : '#FFFFFF', borderRadius: 6, borderWidth: 1, borderColor: '#3B82F6' }}
                      >
                        <Text style={{ color: '#1D4ED8', fontSize: 12, fontWeight: 'bold' }}>
                          {isDupOpen ? '✕ Chiudi' : '📋 Duplica'}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {/* SELETTORE DESTINAZIONE DUPLICAZIONE (Visibile anche a giornata chiusa) */}
                    {isDupOpen ? (
                      <View style={{ backgroundColor: '#EFF6FF', borderColor: '#3B82F6', borderWidth: 1.5, borderRadius: 8, padding: 10, marginVertical: 8 }}>
                        <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1E40AF', marginBottom: 4 }}>
                          📋 Duplica parametri di "{g.nome}" in:
                        </Text>
                        <Text style={{ fontSize: 11, color: '#1E3A8A', marginBottom: 8 }}>
                          Tocca il giorno di destinazione (il nome e la data del giorno scelto non cambieranno):
                        </Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                          {(cur.piano_dati?.giorni_atleta || []).map((targetDay, tIdx) => {
                            if (tIdx === idx) return null;
                            return (
                              <TouchableOpacity
                                key={targetDay.id || tIdx}
                                style={{ backgroundColor: '#FFFFFF', borderColor: '#3B82F6', borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5 }}
                                onPress={() => handleCopyParamsToDay(idx, tIdx)}
                              >
                                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1D4ED8' }}>
                                  👉 {targetDay.nome}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                          <TouchableOpacity
                            style={{ backgroundColor: '#1E40AF', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 5 }}
                            onPress={() => handleCopyParamsToAllDays(idx)}
                          >
                            <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#FFFFFF' }}>
                              🌟 Tutti gli altri giorni
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ) : null}

                    {isDayCollapsed ? (
                      <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                        📅 {g.data} • ⚡ {kj} kJ{athleteSelfKj !== null ? ` (🏃 Atleta: ${athleteSelfKj} kJ)` : ''} • 🔥 {totKcalEst} kcal (P:{totP}g • C:{totC}g • G:{totF}g)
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

                    <Text style={[s.lbl, { marginTop: 4 }]}>Data: {g.data}</Text>

                    {/* 1. Spesa Energetica & Fabbisogno Stimato */}
                    <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10, marginTop: 6 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, flexWrap: 'wrap', gap: 6 }}>
                        <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155' }}>
                          ⚡ Spesa Energetica & Fabbisogno Stimato:
                        </Text>
                        <TouchableOpacity
                          onPress={() => handleToggleSecondWorkout(idx)}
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
                      </View>
                      <View style={s.row}>
                        <View style={s.col}>
                          <Text style={s.lbl}>{hasWo2 ? '1° Allenamento (kJ):' : 'Spesa Energetica (kJ):'}</Text>
                          <TextInput
                            style={s.inp}
                            keyboardType="numeric"
                            value={String(g.kj ?? 0)}
                            onChangeText={(v) => handleUpdAthleteKj(idx, v)}
                          />
                        </View>
                        {hasWo2 ? (
                          <View style={s.col}>
                            <Text style={s.lbl}>2° Allenamento (kJ):</Text>
                            <TextInput
                              style={s.inp}
                              keyboardType="numeric"
                              value={String(g.kj2 ?? 0)}
                              onChangeText={(v) => handleUpdAthleteKj2(idx, v)}
                            />
                          </View>
                        ) : null}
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
                    </View>

                    {/* Intestazione Strategia Bici & Recovery con Tasto Azzeramento / Stato Riposo */}
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, marginBottom: 4, flexWrap: 'wrap', gap: 6 }}>
                      <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>
                        ⚡ Strategia in Bici &amp; Post-Workout:
                      </Text>
                      {hasWorkoutDay ? (
                        <TouchableOpacity
                          style={{
                            backgroundColor: '#FEF2F2',
                            borderColor: '#FCA5A5',
                            borderWidth: 1,
                            borderRadius: 6,
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                          }}
                          onPress={() => handleResetPeriWorkout(idx)}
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
                          {hasWo2 ? '🚴 Intra 1° Allenamento (borraccia / gel):' : '🚴 Intra-Workout (in bici / borraccia):'}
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
                          placeholder="Nome Intra 1° WO (es. Borraccia Bici / Maltodestrine)"
                          value={g.intra?.nome || ''}
                          onChangeText={(v) => handleUpdAthleteNested(idx, 'intra', 'nome', v)}
                        />
                      ) : null}
                      <View style={s.row}>
                        <View style={{ flex: 1 }}>
                          <Text style={s.lbl}>Ore allenamento:</Text>
                          <TextInput
                            style={s.inp}
                            keyboardType="numeric"
                            value={String(g.intra?.ore ?? 0)}
                            onChangeText={(v) => handleUpdAthleteNested(idx, 'intra', 'ore', v)}
                          />
                        </View>
                        <View style={{ flex: 1, marginLeft: 8 }}>
                          <Text style={s.lbl}>g/h Carboidrati:</Text>
                          <TextInput
                            style={s.inp}
                            keyboardType="numeric"
                            value={String(g.intra?.gh_carbo ?? 0)}
                            onChangeText={(v) => handleUpdAthleteNested(idx, 'intra', 'gh_carbo', v)}
                          />
                        </View>
                      </View>
                      {rawIntra1C > 0 ? (
                        <Text style={{ fontSize: 11, color: hasWorkoutDay ? '#92400E' : '#64748B', fontWeight: 'bold', marginTop: 4 }}>
                          🍶 Borraccia 1: {rawIntra1C}g Carbo ({rawIntra1C * 4} kcal) — {g.intra?.nome || 'Maltodestrine/Gel'}{!hasWorkoutDay ? ' (⚠️ imposta kJ > 0 per conteggiarlo)' : ''}
                        </Text>
                      ) : null}
                    </View>

                    {/* 2B. Secondo Intra-Workout (solo se 2° allenamento attivo) */}
                    {hasWo2 ? (
                      <View style={{ backgroundColor: hasWorkout2Day ? '#FFFBEB' : '#F8FAFC', borderWidth: 1, borderColor: hasWorkout2Day ? '#F59E0B' : '#CBD5E1', borderRadius: 8, padding: 10, marginTop: 6, opacity: hasWorkout2Day ? 1 : 0.72 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, flexWrap: 'wrap', gap: 4 }}>
                          <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#B45309' }}>
                            🏃‍♂️ Intra 2° Allenamento:
                          </Text>
                          <View style={{ backgroundColor: '#FEF3C7', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5, borderWidth: 1, borderColor: '#FDE68A' }}>
                            <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#92400E' }}>
                              {intra2C}g C • {intra2C * 4} kcal {hasWorkout2Day ? `(${M.calcGPerKg(intra2C, startWeight)} g/kg)` : '(inattivo)'}
                            </Text>
                          </View>
                        </View>
                        <TextInput
                          style={[s.tInp, { marginBottom: 6, backgroundColor: '#FFFFFF' }]}
                          placeholder="Nome Intra 2° WO (es. Gel Corsa / Palestra)"
                          value={g.intra2?.nome || ''}
                          onChangeText={(v) => handleUpdAthleteNested(idx, 'intra2', 'nome', v)}
                        />
                        <View style={s.row}>
                          <View style={{ flex: 1 }}>
                            <Text style={s.lbl}>Ore 2° WO:</Text>
                            <TextInput
                              style={s.inp}
                              keyboardType="numeric"
                              value={String(g.intra2?.ore ?? 0)}
                              onChangeText={(v) => handleUpdAthleteNested(idx, 'intra2', 'ore', v)}
                            />
                          </View>
                          <View style={{ flex: 1, marginLeft: 8 }}>
                            <Text style={s.lbl}>g/h Carboidrati:</Text>
                            <TextInput
                              style={s.inp}
                              keyboardType="numeric"
                              value={String(g.intra2?.gh_carbo ?? 0)}
                              onChangeText={(v) => handleUpdAthleteNested(idx, 'intra2', 'gh_carbo', v)}
                            />
                          </View>
                        </View>
                        {rawIntra2C > 0 ? (
                          <Text style={{ fontSize: 11, color: hasWorkout2Day ? '#92400E' : '#64748B', fontWeight: 'bold', marginTop: 4 }}>
                            🍶 Borraccia/Gel 2: {rawIntra2C}g Carbo ({rawIntra2C * 4} kcal) — {g.intra2?.nome || 'Gel / Maltodestrine'}
                          </Text>
                        ) : null}
                      </View>
                    ) : null}

                    {/* 3. Post-Workout Recovery Shake */}
                    <View style={{ backgroundColor: hasWorkoutDay ? '#F0FDF4' : '#F8FAFC', borderWidth: 1, borderColor: hasWorkoutDay ? '#86EFAC' : '#CBD5E1', borderRadius: 8, padding: 10, marginTop: 8, opacity: hasWorkoutDay ? 1 : 0.72 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, flexWrap: 'wrap', gap: 4 }}>
                        <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>
                          {hasWo2 ? '🥤 Recovery 1° Allenamento:' : '🥤 Post-Workout Recovery:'}
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5, borderWidth: 1, borderColor: '#BBF7D0' }}>
                            <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#166534' }}>
                              {post1C}C • {post1P}P • {post1F}L (~{Math.round((post1P * 4) + (post1C * 4) + (post1F * 9))} kcal){!hasWorkoutDay && (rawPost1P + rawPost1C > 0) ? ' [inattivo]' : ''}
                            </Text>
                          </View>
                          <TouchableOpacity
                            onPress={() => handleResetRecovery(idx, false)}
                            style={{ backgroundColor: '#FEF2F2', borderColor: '#FCA5A5', borderWidth: 1, borderRadius: 5, paddingHorizontal: 7, paddingVertical: 2 }}
                          >
                            <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#DC2626' }}>
                              🔄 Azzera Recovery
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>

                      {/* Preset rapidi per il recovery */}
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginVertical: 4 }}>
                        {M.POST_WORKOUT_PRESETS.map((pst, pIdx) => (
                          <TouchableOpacity
                            key={pIdx}
                            style={{ backgroundColor: '#DCFCE7', borderColor: '#4ADE80', borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 }}
                            onPress={() => handleApplyPostWorkoutPreset(idx, pst)}
                          >
                            <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#14532D' }}>{pst.label}</Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>

                      <TextInput
                        style={[s.tInp, { marginTop: 2, backgroundColor: '#FFFFFF' }]}
                        placeholder="Shake post-workout (es. Recovery Shake 40C/30P)"
                        value={g.recovery?.nome || ''}
                        onChangeText={(v) => handleUpdAthleteNested(idx, 'recovery', 'nome', v)}
                        autoComplete="one-time-code"
                        textContentType="none"
                        autoCorrect={false}
                        spellCheck={false}
                        importantForAutofill="no"
                        inputMode="search"
                      />

                      <View style={s.row}>
                        <View style={s.col}>
                          <Text style={s.lbl}>Carbo C (g):</Text>
                          <TextInput
                            style={s.inp}
                            keyboardType="numeric"
                            value={String(g.recovery?.c ?? '0')}
                            onChangeText={(v) => handleUpdAthleteNested(idx, 'recovery', 'c', v)}
                          />
                        </View>
                        <View style={s.col}>
                          <Text style={s.lbl}>Prot P (g):</Text>
                          <TextInput
                            style={s.inp}
                            keyboardType="numeric"
                            value={String(g.recovery?.p ?? '0')}
                            onChangeText={(v) => handleUpdAthleteNested(idx, 'recovery', 'p', v)}
                          />
                        </View>
                        <View style={s.col}>
                          <Text style={s.lbl}>Grassi L (g):</Text>
                          <TextInput
                            style={s.inp}
                            keyboardType="numeric"
                            value={String(g.recovery?.f ?? '0')}
                            onChangeText={(v) => handleUpdAthleteNested(idx, 'recovery', 'f', v)}
                          />
                        </View>
                      </View>
                    </View>

                    {/* 3B. Post-Workout Recovery 2° Allenamento */}
                    {hasWo2 ? (
                      <View style={{ backgroundColor: hasWorkout2Day ? '#F0FDF4' : '#F8FAFC', borderWidth: 1, borderColor: hasWorkout2Day ? '#4ADE80' : '#CBD5E1', borderRadius: 8, padding: 10, marginTop: 6, opacity: hasWorkout2Day ? 1 : 0.72 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, flexWrap: 'wrap', gap: 4 }}>
                          <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>
                            🥤 Recovery 2° Allenamento:
                          </Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5, borderWidth: 1, borderColor: '#BBF7D0' }}>
                              <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#166534' }}>
                                {post2C}C • {post2P}P • {post2F}L (~{Math.round((post2P * 4) + (post2C * 4) + (post2F * 9))} kcal)
                              </Text>
                            </View>
                            <TouchableOpacity
                              onPress={() => handleResetRecovery(idx, true)}
                              style={{ backgroundColor: '#FEF2F2', borderColor: '#FCA5A5', borderWidth: 1, borderRadius: 5, paddingHorizontal: 7, paddingVertical: 2 }}
                            >
                              <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#DC2626' }}>
                                🔄 Azzera Recovery 2
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                        {/* Preset rapidi per il 2° recovery */}
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginVertical: 4 }}>
                          {M.POST_WORKOUT_PRESETS.map((pst, pIdx) => (
                            <TouchableOpacity
                              key={pIdx}
                              style={{ backgroundColor: '#DCFCE7', borderColor: '#4ADE80', borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 }}
                              onPress={() => handleApplyPostWorkoutPreset(idx, pst, true)}
                            >
                              <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#14532D' }}>{pst.label}</Text>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                        <TextInput
                          style={[s.tInp, { marginTop: 2, backgroundColor: '#FFFFFF' }]}
                          placeholder="Shake post 2° allenamento (es. Recovery Shake 2)"
                          value={g.recovery2?.nome || ''}
                          onChangeText={(v) => handleUpdAthleteNested(idx, 'recovery2', 'nome', v)}
                        />
                        <View style={s.row}>
                          <View style={s.col}>
                            <Text style={s.lbl}>Carbo C (g):</Text>
                            <TextInput
                              style={s.inp}
                              keyboardType="numeric"
                              value={String(g.recovery2?.c ?? '0')}
                              onChangeText={(v) => handleUpdAthleteNested(idx, 'recovery2', 'c', v)}
                            />
                          </View>
                          <View style={s.col}>
                            <Text style={s.lbl}>Prot P (g):</Text>
                            <TextInput
                              style={s.inp}
                              keyboardType="numeric"
                              value={String(g.recovery2?.p ?? '0')}
                              onChangeText={(v) => handleUpdAthleteNested(idx, 'recovery2', 'p', v)}
                            />
                          </View>
                          <View style={s.col}>
                            <Text style={s.lbl}>Grassi L (g):</Text>
                            <TextInput
                              style={s.inp}
                              keyboardType="numeric"
                              value={String(g.recovery2?.f ?? '0')}
                              onChangeText={(v) => handleUpdAthleteNested(idx, 'recovery2', 'f', v)}
                            />
                          </View>
                        </View>
                      </View>
                    ) : null}

                    {/* 4. Cruscotto Unificato: Target Giornata + Bilancio Completo (Pasti + Bici + Post-WO) */}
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
                            onChangeText={(v) => handleUpdAthleteNested(idx, 'target_macro', 'c', v)}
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
                            onChangeText={(v) => handleUpdAthleteNested(idx, 'target_macro', 'p', v)}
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
                            onChangeText={(v) => handleUpdAthleteNested(idx, 'target_macro', 'f', v)}
                          />
                          <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                            {fKcal} kcal ({fPct}%)
                          </Text>
                          <Text style={{ fontSize: 10, color: '#64748B' }}>
                            {M.calcGPerKg(totF, startWeight)} g/kg
                          </Text>
                        </View>
                      </View>

                      {/* Tabella Bilancio Sempre Visibile: 5 Pasti + Bici + Recovery = Totale vs Target */}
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

                        {/* Righe Tabella Compatta */}
                        <View style={{ borderTopWidth: 1, borderColor: '#E2E8F0', paddingTop: 4, gap: 4 }}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Text style={{ fontSize: 11, fontWeight: '600', color: '#334155', flex: 1.4 }}>🍽️ 5 Pasti Solidi</Text>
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
                              ⚠️ Attenzione: Bici ({intraC}g) + Post ({postC}g) + Pre-nanna ({pnC}g) = {intraC + postC + pnC}g superano il Target Carbo ({totC}g)! Aumenta il Target Carbo C o riduci Intra/Post.
                            </Text>
                          </View>
                        ) : null}

                        {/* Pillole rapide per ogni pasto (Grammi + Kcal insieme) */}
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

                        {/* Tasto unico per modificare subito i grammi di macro nei pasti */}
                        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 }}>
                          <TouchableOpacity
                            onPress={() => {
                              if (openMealCustomDayIdx === idx) {
                                setOpenMealCustomDayIdx(null);
                              } else {
                                if (!hasAnyCustomInDay) {
                                  handlePrefillAllMeals(idx, dayAutoMealTargets);
                                }
                                setOpenMealCustomDayIdx(idx);
                              }
                            }}
                            style={{
                              backgroundColor: openMealCustomDayIdx === idx ? '#334155' : '#0284C7',
                              paddingHorizontal: 12,
                              paddingVertical: 7,
                              borderRadius: 6,
                            }}
                          >
                            <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: 'bold' }}>
                              {openMealCustomDayIdx === idx ? '✓ Chiudi modifica macro pasti' : '✏️ Modifica Macro Pasti'}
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
                            backgroundColor: openMealCustomDayIdx === idx ? '#F1F5F9' : '#FFFFFF',
                          }}
                          onPress={() => setOpenMealCustomDayIdx(openMealCustomDayIdx === idx ? null : idx)}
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
                            {openMealCustomDayIdx === idx ? '▲ Chiudi' : '▼ Apri'}
                          </Text>
                        </TouchableOpacity>

                        {openMealCustomDayIdx === idx ? (
                          <View style={{ padding: 10, borderTopWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#F8FAFC' }}>
                            {/* Azioni rapide precompilazione/ripristino */}
                            <View style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 8, padding: 10, marginBottom: 10 }}>
                              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#1E40AF', marginBottom: 4 }}>
                                💡 Ripartizione Automatica Calcolata per {g.nome} (al netto di {intraC}g C in bici e {postC}C/{postP}P recovery):
                              </Text>
                              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                                {athleteMealsList.map((mName) => {
                                      const at = dayAutoMealTargets[mName];
                                      const isCust = Boolean(g.pasti_custom?.[mName]?.c || g.pasti_custom?.[mName]?.p || g.pasti_custom?.[mName]?.f);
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
                                      onPress={() => handlePrefillAllMeals(idx, dayAutoMealTargets, athleteMealsList)}
                                    >
                                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: 'bold' }}>
                                        ⚡ Precompila tutti i pasti con i valori calcolati
                                      </Text>
                                    </TouchableOpacity>
                                    {hasAnyCustomInDay ? (
                                      <TouchableOpacity
                                        style={{ backgroundColor: '#FEE2E2', borderWidth: 1, borderColor: '#FCA5A5', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 }}
                                        onPress={() => handleResetAthleteCustomMeals(idx)}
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
                                    shadowColor: '#000',
                                    shadowOpacity: 0.04,
                                    shadowRadius: 3,
                                    elevation: 2,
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
                                      backgroundColor: (diffC === 0 && diffP === 0 && diffF === 0)
                                        ? '#DCFCE7'
                                        : isCloseToTarget
                                          ? '#ECFDF5'
                                          : '#FEF3C7',
                                      paddingHorizontal: 8,
                                      paddingVertical: 3,
                                      borderRadius: 6,
                                    }}>
                                      <Text style={{
                                        fontSize: 11,
                                        fontWeight: 'bold',
                                        color: isCloseToTarget ? '#166534' : '#92400E',
                                      }}>
                                        {(diffC === 0 && diffP === 0 && diffF === 0)
                                          ? '✅ 100% In Target'
                                          : isCloseToTarget
                                            ? '✅ In Target (± tolleranza)'
                                            : '⚠️ Disallineato dal target'}
                                      </Text>
                                    </View>
                                  </View>

                                  {/* Griglia 4 macro: C, P, F, Kcal */}
                                  <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                                    {/* Carboidrati */}
                                    <View style={{
                                      flex: 1,
                                      minWidth: 105,
                                      backgroundColor: diffC === 0 ? '#F0FDF4' : Math.abs(diffC) <= 5 ? '#F8FAFC' : '#FFFBEB',
                                      borderWidth: 1,
                                      borderColor: diffC === 0 ? '#86EFAC' : Math.abs(diffC) <= 5 ? '#CBD5E1' : '#FCD34D',
                                      borderRadius: 6,
                                      padding: 6,
                                    }}>
                                      <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#475569' }}>CARBO (C)</Text>
                                      <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#0F172A', marginTop: 2 }}>
                                        {effDayC}g <Text style={{ fontSize: 10.5, fontWeight: 'normal', color: '#64748B' }}>/ {totC}g</Text>
                                      </Text>
                                      <Text style={{
                                        fontSize: 10,
                                        fontWeight: 'bold',
                                        marginTop: 2,
                                        color: diffC === 0 ? '#166534' : diffC > 0 ? '#B45309' : '#B91C1C',
                                      }}>
                                        {diffC === 0 ? '✅ In target' : `${diffC > 0 ? '+' : ''}${diffC}g vs target`}
                                      </Text>
                                      {hasPeriSupplements && (intraC + postC > 0) ? (
                                        <Text style={{ fontSize: 9, color: '#64748B', marginTop: 1 }}>
                                          Pasti {sumMealsC}g{intraC > 0 ? ` + Bici ${intraC}g` : ''}{postC > 0 ? ` + Post ${postC}g` : ''}
                                        </Text>
                                      ) : null}
                                    </View>

                                    {/* Proteine */}
                                    <View style={{
                                      flex: 1,
                                      minWidth: 105,
                                      backgroundColor: diffP === 0 ? '#F0FDF4' : Math.abs(diffP) <= 3 ? '#F8FAFC' : '#FFFBEB',
                                      borderWidth: 1,
                                      borderColor: diffP === 0 ? '#86EFAC' : Math.abs(diffP) <= 3 ? '#CBD5E1' : '#FCD34D',
                                      borderRadius: 6,
                                      padding: 6,
                                    }}>
                                      <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#475569' }}>PROTEINE (P)</Text>
                                      <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#0F172A', marginTop: 2 }}>
                                        {effDayP}g <Text style={{ fontSize: 10.5, fontWeight: 'normal', color: '#64748B' }}>/ {totP}g</Text>
                                      </Text>
                                      <Text style={{
                                        fontSize: 10,
                                        fontWeight: 'bold',
                                        marginTop: 2,
                                        color: diffP === 0 ? '#166534' : diffP > 0 ? '#B45309' : '#B91C1C',
                                      }}>
                                        {diffP === 0 ? '✅ In target' : `${diffP > 0 ? '+' : ''}${diffP}g vs target`}
                                      </Text>
                                      {hasPeriSupplements && postP > 0 ? (
                                        <Text style={{ fontSize: 9, color: '#64748B', marginTop: 1 }}>
                                          Pasti {sumMealsP}g + Post {postP}g
                                        </Text>
                                      ) : null}
                                    </View>

                                    {/* Grassi */}
                                    <View style={{
                                      flex: 1,
                                      minWidth: 105,
                                      backgroundColor: diffF === 0 ? '#F0FDF4' : Math.abs(diffF) <= 3 ? '#F8FAFC' : '#FFFBEB',
                                      borderWidth: 1,
                                      borderColor: diffF === 0 ? '#86EFAC' : Math.abs(diffF) <= 3 ? '#CBD5E1' : '#FCD34D',
                                      borderRadius: 6,
                                      padding: 6,
                                    }}>
                                      <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#475569' }}>GRASSI (F)</Text>
                                      <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#0F172A', marginTop: 2 }}>
                                        {effDayF}g <Text style={{ fontSize: 10.5, fontWeight: 'normal', color: '#64748B' }}>/ {totF}g</Text>
                                      </Text>
                                      <Text style={{
                                        fontSize: 10,
                                        fontWeight: 'bold',
                                        marginTop: 2,
                                        color: diffF === 0 ? '#166534' : diffF > 0 ? '#B45309' : '#B91C1C',
                                      }}>
                                        {diffF === 0 ? '✅ In target' : `${diffF > 0 ? '+' : ''}${diffF}g vs target`}
                                      </Text>
                                      {hasPeriSupplements && postF > 0 ? (
                                        <Text style={{ fontSize: 9, color: '#64748B', marginTop: 1 }}>
                                          Pasti {sumMealsF}g + Post {postF}g
                                        </Text>
                                      ) : null}
                                    </View>

                                    {/* Calorie Totali */}
                                    <View style={{
                                      flex: 1,
                                      minWidth: 105,
                                      backgroundColor: Math.abs(diffKcal) <= 15 ? '#F0FDF4' : '#FFFBEB',
                                      borderWidth: 1,
                                      borderColor: Math.abs(diffKcal) <= 15 ? '#86EFAC' : '#FCD34D',
                                      borderRadius: 6,
                                      padding: 6,
                                    }}>
                                      <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#475569' }}>CALORIE TOTALI</Text>
                                      <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#0F172A', marginTop: 2 }}>
                                        ~{effDayKcal} <Text style={{ fontSize: 10.5, fontWeight: 'normal', color: '#64748B' }}>/ {totKcalMacro} kcal</Text>
                                      </Text>
                                      <Text style={{
                                        fontSize: 10,
                                        fontWeight: 'bold',
                                        marginTop: 2,
                                        color: Math.abs(diffKcal) <= 15 ? '#166534' : diffKcal > 0 ? '#B45309' : '#B91C1C',
                                      }}>
                                        {diffKcal === 0 ? '✅ In target' : `${diffKcal > 0 ? '+' : ''}${diffKcal} kcal`}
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
                                              onPress={() => handleResetSingleMeal(idx, meal)}
                                              style={{ paddingHorizontal: 6, paddingVertical: 2, backgroundColor: '#FEE2E2', borderRadius: 4 }}
                                            >
                                              <Text style={{ fontSize: 10, color: '#991B1B', fontWeight: 'bold' }}>↩️ Reimposta Auto</Text>
                                            </TouchableOpacity>
                                          ) : (
                                            <TouchableOpacity
                                              onPress={() => handlePrefillSingleMeal(idx, meal, autoM)}
                                              style={{ paddingHorizontal: 6, paddingVertical: 2, backgroundColor: '#EFF6FF', borderRadius: 4 }}
                                            >
                                              <Text style={{ fontSize: 10, color: '#1D4ED8', fontWeight: 'bold' }}>✏️ Modifica</Text>
                                            </TouchableOpacity>
                                          )}
                                        </View>
                                      </View>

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
                                            onChangeText={(v) => handleUpdAthleteCustomMeal(idx, meal, 'c', v)}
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
                                            onChangeText={(v) => handleUpdAthleteCustomMeal(idx, meal, 'p', v)}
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
                                            onChangeText={(v) => handleUpdAthleteCustomMeal(idx, meal, 'f', v)}
                                          />
                                        </View>
                                      </View>
                                    </View>
                                  );
                                })}

                                {/* Barra di Controllo Rapido a Fondo Lista Pasti */}
                                <View style={{ backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 6, padding: 8, marginTop: 4, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#334155' }}>
                                    Totale Giornata: {effDayC}g C • {effDayP}g P • {effDayF}g F (~{effDayKcal} kcal)
                                  </Text>
                                  <Text style={{
                                    fontSize: 11,
                                    fontWeight: 'bold',
                                    color: isCloseToTarget ? '#166534' : '#B45309',
                                  }}>
                                    {(diffC === 0 && diffP === 0 && diffF === 0)
                                      ? '✅ Somma 100% In Target'
                                      : `Delta: ${(diffC >= 0 ? '+' : '')}${diffC}C • ${(diffP >= 0 ? '+' : '')}${diffP}P • ${(diffF >= 0 ? '+' : '')}${diffF}F`}
                                  </Text>
                                </View>

                                {hasAnyCustomInDay ? (
                                  <TouchableOpacity
                                    style={{ alignSelf: 'flex-end', marginTop: 4, paddingVertical: 4, paddingHorizontal: 8 }}
                                    onPress={() => handleResetAthleteCustomMeals(idx)}
                                  >
                                    <Text style={{ fontSize: 11, color: '#DC2626', fontWeight: 'bold' }}>
                                      🔄 Ripristina ripartizione automatica per tutti i pasti
                                    </Text>
                                  </TouchableOpacity>
                                ) : null}
                              </View>
                            ) : null}
                          </View>

                      {/* 6. Nota Giornaliera al Paziente (Specifica per questo giorno) */}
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
                            onPress={() => handleUpdAthleteDay(idx, 'mostra_nota_giorno', !(g.mostra_nota_giorno !== false))}
                          >
                            <Text style={{ fontSize: 11, fontWeight: 'bold', color: g.mostra_nota_giorno !== false ? '#0284C7' : '#64748B' }}>
                              {g.mostra_nota_giorno !== false ? '👁️ Visibile al paziente' : '🙈 Nascosta'}
                            </Text>
                          </TouchableOpacity>
                        </View>
                        <TextInput
                          style={[s.tInp, { minHeight: 46, backgroundColor: '#FFFFFF', fontSize: 12 }]}
                          placeholder="Indicazioni specifiche per questo giorno (es. borraccia con 45g carbo in palestra, riso a pranzo, ecc.)..."
                          multiline
                          value={g.nota_giorno || ''}
                          onChangeText={(v) => handleUpdAthleteDay(idx, 'nota_giorno', v)}
                        />
                        <Text style={{ fontSize: 10, color: '#0284C7', marginTop: 3 }}>
                          💡 Questa nota è specifica per {g.nome}. La Nota Generale di Federico Baldassarre resterà comunque visibile su tutte le giornate.
                        </Text>
                      </View>
                    </View>
                      </>
                    )}
                  </View>
                );
              });
              })()}
            </View>
          </View>
        ) : null}
      </View>
      </>) : null}

      {adminTab === 'note' ? (<>
      {/* ─── 4. NOTE CLINICHE DEL NUTRIZIONISTA ──────────────────────────── */}
      <View style={s.card}>
        <View style={s.rowBet}>
          <Text style={s.sec}>4. Note Nutrizionali per il Paziente</Text>
          <TouchableOpacity
            onPress={() => setCur({ ...cur, mostra_note_dottore: cur.mostra_note_dottore === false ? true : false })}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              backgroundColor: cur.mostra_note_dottore !== false ? '#DCFCE7' : '#F1F5F9',
              paddingHorizontal: 8,
              paddingVertical: 4,
              borderRadius: 6,
              borderWidth: 1,
              borderColor: cur.mostra_note_dottore !== false ? '#86EFAC' : '#CBD5E1',
            }}
          >
            <Text style={{ fontSize: 11, fontWeight: 'bold', color: cur.mostra_note_dottore !== false ? '#166534' : '#64748B' }}>
              {cur.mostra_note_dottore !== false ? '👁️ VISIBILI NEL PIANO' : '🙈 NASCOSTE NEL PIANO'}
            </Text>
          </TouchableOpacity>
        </View>
        <TextInput
          style={[s.tInp, { minHeight: 70, textAlignVertical: 'top' }]}
          multiline
          placeholder="Indicazioni generali, idratazione, orari pasti, raccomandazioni..."
          value={cur.note_dottore || ''}
          onChangeText={(v) => setCur({ ...cur, note_dottore: v })}
        />

        {/* ─── NOTE PRIVATE RISERVATE DEL DOTTORE ─── */}
        <View style={{ marginTop: 12, padding: 12, backgroundColor: '#FEFCE8', borderWidth: 1.5, borderColor: '#F59E0B', borderRadius: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <Text style={{ fontSize: 14 }}>🔒</Text>
            <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#92400E' }}>
              Note Private Coach (Riservate a te - MAI visibili all’utente)
            </Text>
          </View>
          <Text style={{ fontSize: 11, color: '#B45309', marginBottom: 6 }}>
            Scrivi qui preferenze, obiettivi, impressioni e promemoria per i check-in futuri. Restano sempre visibili quando prepari o aggiorni il programma.
          </Text>
          <TextInput
            style={[s.tInp, { minHeight: 70, textAlignVertical: 'top', backgroundColor: '#FFFFFF', borderColor: '#FDE68A' }]}
            multiline
            placeholder="Es. Riferisce gonfiore coi legumi, monitorare aderenza, esami tiroidei da richiedere..."
            value={cur.note_private_dottore || ''}
            onChangeText={(v) => setCur({ ...cur, note_private_dottore: v })}
          />
        </View>
      </View>

      {/* ─── 5. PROTOCOLLO INTEGRATORI CON MEMORIA FREQUENTI ────────────── */}
      <View style={s.card}>
        <Text style={s.sec}>5. Protocollo Integratori</Text>

        {/* Memoria integratori frequenti del dottore */}
        <Text style={[s.lbl, { fontWeight: 'bold', color: LIME_TEXT }]}>
          ⭐ I tuoi Integratori Frequenti (Tocca per compilare rapido, ✕ per rimuovere):
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginVertical: 6 }}>
          {docSuppLibrary.map((pst, idx) => (
            <View
              key={idx}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: '#F0FDF4',
                borderColor: '#86EFAC',
                borderWidth: 1,
                borderRadius: 20,
                paddingLeft: 10,
                paddingRight: 6,
                paddingVertical: 4,
              }}
            >
              <TouchableOpacity onPress={() => handleSelectSuppPreset(pst)}>
                <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#166534' }}>
                  +{pst.nome} ({pst.dose})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleDeleteFromLibrary(pst.nome)}
                style={{ marginLeft: 6, padding: 2 }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={{ fontSize: 12, color: '#EF4444', fontWeight: 'bold' }}>✕</Text>
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>

        <View style={{ gap: 6, marginTop: 4 }}>
          <TextInput
            style={s.tInp}
            placeholder="Cerca integratore (es. Creatina, Omega 3, Vitamina D)"
            value={newIntNome}
            onChangeText={setNewIntNome}
            autoComplete="one-time-code"
            textContentType="none"
            autoCorrect={false}
            spellCheck={false}
            importantForAutofill="no"
            inputMode="search"
            name="search_supplements"
            id="search_supplements"
          />

          {/* Suggerimenti reattivi mentre il dottore digita */}
          {filteredSuppSuggestions.length > 0 && (
            <View
              style={{
                backgroundColor: '#FFFFFF',
                borderWidth: 1,
                borderColor: '#CBD5E1',
                borderRadius: 8,
                padding: 4,
                marginTop: -2,
                marginBottom: 4,
                shadowColor: '#000',
                shadowOpacity: 0.06,
                shadowRadius: 4,
                elevation: 3,
              }}
            >
              <Text style={{ fontSize: 10, color: '#64748B', fontWeight: 'bold', paddingHorizontal: 6, paddingVertical: 2 }}>
                SUGGERIMENTI DALLA TUA MEMORIA (TOCCA PER SELEZIONARE):
              </Text>
              {filteredSuppSuggestions.slice(0, 5).map((sug, sIdx) => (
                <TouchableOpacity
                  key={sIdx}
                  style={{
                    paddingVertical: 6,
                    paddingHorizontal: 8,
                    borderBottomWidth: sIdx === Math.min(filteredSuppSuggestions.length, 5) - 1 ? 0 : 1,
                    borderColor: '#F1F5F9',
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                  onPress={() => handleSelectSuppPreset(sug)}
                >
                  <Text style={{ fontSize: 13, color: '#0F172A', fontWeight: '600' }}>
                    🔍 {sug.nome} <Text style={{ color: '#64748B', fontWeight: 'normal' }}>({sug.dose})</Text>
                  </Text>
                  <Text style={{ fontSize: 11, color: '#16A34A', fontWeight: 'bold' }}>Seleziona</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          <View style={{ marginTop: 6 }}>
            <TextInput
              style={s.tInp}
              placeholder="Dose (es. 5g, 2 cps)"
              value={newIntDose}
              onChangeText={setNewIntDose}
            />
          </View>

          <View style={{ marginTop: 6, marginBottom: 6 }}>
            <Text style={[s.lbl, { marginBottom: 4, fontSize: 11 }]}>Momento di assunzione:</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {M.MOMENTI_INTEGRATORI.map((m) => {
                const mId = Array.isArray(m) ? m[0] : m.id;
                const mLabel = Array.isArray(m) ? m[1] : m.label;
                const sel = newIntMomento === mId;
                return (
                  <TouchableOpacity
                    key={mId}
                    style={[
                      s.chip,
                      sel && s.chipAct,
                      { paddingVertical: 5, paddingHorizontal: 8 },
                      (mId === 'dopo_allenamento' || mId === 'post_wo') && !sel && { backgroundColor: '#F0FDF4', borderColor: '#86EFAC' },
                    ]}
                    onPress={() => setNewIntMomento(mId)}
                  >
                    <Text style={[s.cTxt, sel && s.cTxtAct, { fontSize: 11, fontWeight: sel ? 'bold' : '600' }]}>
                      {mLabel}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <TouchableOpacity
            style={[s.sBtn, { backgroundColor: LIME_SOFT, borderColor: LIME_DARK, marginTop: 4 }]}
            onPress={handleAddIntegratore}
          >
            <Text style={[s.sBtnTxt, { color: LIME_TEXT }]}>+ Aggiungi Integratore alla Scheda</Text>
          </TouchableOpacity>
        </View>

        {(cur.integratori || []).length > 0 ? (
          <View style={{ marginTop: 10 }}>
            {cur.integratori.map((it) => {
              const mEntry = M.MOMENTI_INTEGRATORI.find((m) => (Array.isArray(m) ? m[0] === it.momento : m.id === it.momento));
              const mLabel = Array.isArray(mEntry) ? mEntry[1] : (mEntry?.label || it.momento);
              return (
                <View
                  key={it.id}
                  style={[s.rowBet, { paddingVertical: 6, borderBottomWidth: 1, borderColor: '#F1F5F9' }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[s.bold, { fontSize: 13 }]}>{it.nome} ({it.dose || it.dosaggio || 'standard'})</Text>
                    <Text style={{ fontSize: 11, color: '#64748B' }}>Momento: {mLabel}</Text>
                  </View>
                  <TouchableOpacity onPress={() => handleRemoveIntegratore(it.id)}>
                    <Text style={{ color: '#E53E3E', fontWeight: 'bold', fontSize: 14, paddingHorizontal: 8 }}>✕</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        ) : (
          <Text style={[s.txt, { fontStyle: 'italic', marginTop: 6, color: '#94A3B8' }]}>
            Nessun integratore consigliato.
          </Text>
        )}
      </View>
      </>) : null}

      {adminTab === 'diario' ? (<>
      {/* ─── 6. DIARIO PESO DEL PAZIENTE ─────────────────────────────────── */}
      <View style={s.card}>
        <Text style={s.sec}>6. Diario Peso ({diary.length} pesate)</Text>
        {diary.length > 0 ? (
          <View>
            <Text style={[s.txt, { fontWeight: 'bold', marginBottom: 8 }]}>
              Visita: {startWeight} kg • Ultimo: {lastWeight} kg ({Number(diffWeight) > 0 ? `+${diffWeight}` : diffWeight} kg)
            </Text>
            {diary.map((e, idx) => (
              <View key={idx} style={[s.rowBet, { paddingVertical: 4, borderBottomWidth: 1, borderColor: '#F1F5F9' }]}>
                <Text style={s.txt}>{e.data}</Text>
                <Text style={[s.bold, { color: '#0F172A' }]}>{e.peso} kg</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={[s.txt, { fontStyle: 'italic', color: '#94A3B8' }]}>
            Nessuna pesata registrata dal paziente.
          </Text>
        )}
      </View>

      {/* ─── 7. DIARIO ALIMENTARE & ALIMENTI PERSONALI DEL PAZIENTE ──────── */}
      {(() => {
        const diaryMap = cur.diario_alimentare && typeof cur.diario_alimentare === 'object' ? cur.diario_alimentare : {};
        const foodDiaryDates = Object.keys(diaryMap).filter((k) => !k.startsWith('__')).sort().reverse();
        const activeDiaryDate = (selectedFoodDiaryDate && diaryMap[selectedFoodDiaryDate]) ? selectedFoodDiaryDate : (foodDiaryDates[0] || null);
        const dayLog = activeDiaryDate ? diaryMap[activeDiaryDate] : null;
        const personalFoods = Array.isArray(cur.alimenti_personali) ? cur.alimenti_personali : [];

        let consKcal = 0, consC = 0, consP = 0, consF = 0;
        const mealsOrder = ['Colazione', 'Pranzo', 'Merenda', 'Cena', 'Pre-nanna'];
        if (dayLog) {
          Object.values(dayLog.diaryEntries || {}).forEach((arr) => {
            (arr || []).forEach((e) => {
              consKcal += Number(e?.kcal || 0);
              consC += Number(e?.c || 0);
              consP += Number(e?.p || 0);
              consF += Number(e?.f || 0);
            });
          });
          Object.values(dayLog.consumedPlateItems || {}).forEach((it) => {
            if (it) {
              consKcal += Number(it.kcal || 0);
              consC += Number(it.c || 0);
              consP += Number(it.p || 0);
              consF += Number(it.f || 0);
            }
          });
          const baseIntra = Number(dayLog.target?.baseIntraC || 0);
          const customIntra = (dayLog.customIntraC !== undefined && dayLog.customIntraC !== null && dayLog.customIntraC !== '')
            ? (parseFloat(String(dayLog.customIntraC).replace(',', '.')) || 0)
            : baseIntra;
          if (dayLog.periConsumed?.intra && customIntra > 0) {
            consC += customIntra;
            consKcal += customIntra * 4;
          }
          if (dayLog.periConsumed?.post) {
            const pC = Number(dayLog.target?.postC || 0);
            const pP = Number(dayLog.target?.postP || 0);
            const pF = Number(dayLog.target?.postF || 0);
            consC += pC;
            consP += pP;
            consF += pF;
            consKcal += (pC * 4) + (pP * 4) + (pF * 9);
          }
        }

        const baseIntraTarget = Number(dayLog?.target?.baseIntraC || 0);
        const effIntraVal = (dayLog?.customIntraC !== undefined && dayLog?.customIntraC !== null && dayLog?.customIntraC !== '')
          ? Math.round(parseFloat(String(dayLog.customIntraC).replace(',', '.')) || 0)
          : baseIntraTarget;
        const effIntraDelta = effIntraVal - baseIntraTarget;
        const effIntraAdjust = (dayLog?.periConsumed?.intra && dayLog?.intraAdjustMode === 'duration_changed' && dayLog?.customIntraC !== null && effIntraDelta !== 0)
          ? effIntraDelta
          : 0;
        const dayTargetC = Math.max(0, Math.round((dayLog?.target?.c || 0) + effIntraAdjust));
        const dayTargetKcal = Math.max(0, Math.round((dayLog?.target?.kcal || 0) + (effIntraAdjust * 4)));

        return (
          <View style={s.card}>
            <Text style={s.sec}>7. Diario Alimentare Cloud ({foodDiaryDates.length} giorni)</Text>
            {foodDiaryDates.length > 0 && dayLog ? (
              <View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                  {foodDiaryDates.slice(0, 14).map((dKey) => {
                    const active = dKey === activeDiaryDate;
                    return (
                      <TouchableOpacity
                        key={dKey}
                        onPress={() => setSelectedFoodDiaryDate(dKey)}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: active ? '#4D7C0F' : '#CBD5E1',
                          backgroundColor: active ? '#ECFCCB' : '#F8FAFC',
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: 'bold', color: active ? '#3F6212' : '#475569' }}>{dKey}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Riepilogo Consumato vs Target (ordine C -> P -> G) */}
                <View style={{ backgroundColor: '#0F172A', borderRadius: 8, padding: 10, marginBottom: 10 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#A3E635' }}>
                      📅 {activeDiaryDate} • {dayLog.dietMode || 'DIARIO'}
                    </Text>
                    <Text style={{ fontSize: 11, color: '#CBD5E1', fontWeight: 'bold' }}>
                      {Math.round(consKcal)} / {dayTargetKcal} kcal
                    </Text>
                  </View>
                  {dayLog.selfFitnessWorkout?.active ? (
                    <Text style={{ fontSize: 11, color: '#38BDF8', fontWeight: 'bold', marginBottom: 6 }}>
                      ⚡ Allenamento dichiarato: {dayLog.selfFitnessWorkout.activity} • {dayLog.selfFitnessWorkout.durationMin} min • {dayLog.selfFitnessWorkout.intensity} • {dayLog.selfFitnessWorkout.slot} (+{dayLog.selfFitnessWorkout.deltaKcal} kcal)
                    </Text>
                  ) : null}
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <View style={{ flex: 1, backgroundColor: '#1E293B', borderRadius: 6, padding: 6 }}>
                      <Text style={{ fontSize: 10, color: '#FBBF24', fontWeight: 'bold' }}>CARBO</Text>
                      <Text style={{ fontSize: 12, color: '#FFF', fontWeight: 'bold' }}>
                        {Math.round(consC)}g / {dayTargetC}g
                      </Text>
                    </View>
                    <View style={{ flex: 1, backgroundColor: '#1E293B', borderRadius: 6, padding: 6 }}>
                      <Text style={{ fontSize: 10, color: '#60A5FA', fontWeight: 'bold' }}>PROTEINE</Text>
                      <Text style={{ fontSize: 12, color: '#FFF', fontWeight: 'bold' }}>
                        {Math.round(consP)}g / {Math.round(dayLog.target?.p || 0)}g
                      </Text>
                    </View>
                    <View style={{ flex: 1, backgroundColor: '#1E293B', borderRadius: 6, padding: 6 }}>
                      <Text style={{ fontSize: 10, color: '#34D399', fontWeight: 'bold' }}>GRASSI</Text>
                      <Text style={{ fontSize: 12, color: '#FFF', fontWeight: 'bold' }}>
                        {Math.round(consF)}g / {Math.round(dayLog.target?.f || 0)}g
                      </Text>
                    </View>
                  </View>
                </View>

                {/* kJ modificati in autonomia dall'atleta */}
                {dayLog?.customKj !== undefined && dayLog?.customKj !== null && dayLog?.customKj !== '' ? (
                  <View style={{ backgroundColor: '#ECFCCB', borderWidth: 1, borderColor: '#84CC16', borderRadius: 8, padding: 8, marginBottom: 10 }}>
                    <Text style={{ fontSize: 11.5, color: '#3F6212', fontWeight: 'bold' }}>
                      ⚡ kJ allenamento modificati dall’atleta: {dayLog.customKj} kJ{dayLog.baseKj !== undefined ? ` (piano: ${dayLog.baseKj} kJ)` : ''}
                    </Text>
                  </View>
                ) : null}

                {dayLog?.customRecovery ? (
                  <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 8, marginBottom: 10 }}>
                    <Text style={{ fontSize: 11.5, color: '#166534', fontWeight: 'bold' }}>
                      🥤 Recovery Shake personalizzato dall’atleta: {dayLog.customRecovery.p || 0}P • {dayLog.customRecovery.c || 0}C • {dayLog.customRecovery.f || 0}G
                    </Text>
                  </View>
                ) : null}

                {/* Peri-Workout del giorno */}
                {(baseIntraTarget > 0 || dayLog.customIntraC !== null || dayLog.periConsumed?.intra || dayLog.periConsumed?.post) ? (
                  <View style={{ backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A', borderRadius: 8, padding: 8, marginBottom: 10, gap: 4 }}>
                    <Text style={{ fontSize: 11.5, color: '#92400E', fontWeight: '600' }}>
                      {dayLog.periConsumed?.intra ? '☑️' : '⚪'} 🚴 Intra-Workout: {effIntraVal}g C {dayLog.customIntraC !== null && effIntraDelta !== 0 ? `(piano: ${baseIntraTarget}g)` : ''}
                    </Text>
                    {dayLog.customIntraC !== null && effIntraDelta !== 0 && dayLog.intraAdjustMode ? (
                      <Text style={{ fontSize: 10.5, color: '#0F766E', fontWeight: 'bold' }}>
                        {dayLog.intraAdjustMode === 'duration_changed'
                          ? (effIntraDelta < 0 ? '⏱️ Allenamento accorciato (target ridotto)' : '⏱️ Allenamento più lungo del previsto (target aumentato)')
                          : '🚴 Durata uguale (target invariato)'}
                      </Text>
                    ) : null}
                    {(dayLog.target?.postC > 0 || dayLog.target?.postP > 0 || dayLog.periConsumed?.post) ? (
                      <Text style={{ fontSize: 11.5, color: '#166534', fontWeight: '600' }}>
                        {dayLog.periConsumed?.post ? '☑️' : '⚪'} 🥤 Post-Workout: {dayLog.target?.postC || 0}C • {dayLog.target?.postP || 0}P • {dayLog.target?.postF || 0}G
                      </Text>
                    ) : null}
                  </View>
                ) : null}

                {/* Dettaglio pasti compilati */}
                {mealsOrder.map((mealKey) => {
                  const entries = dayLog.diaryEntries?.[mealKey] || [];
                  const plateItems = Object.values(dayLog.consumedPlateItems || {}).filter((x) => x && x.meal === mealKey);
                  if (entries.length === 0 && plateItems.length === 0) return null;
                  return (
                    <View key={mealKey} style={{ marginBottom: 8, padding: 8, backgroundColor: '#F8FAFC', borderRadius: 8, borderWidth: 1, borderColor: '#E2E8F0' }}>
                      <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#0F172A', marginBottom: 4 }}>🍽️ {mealKey}</Text>
                      {plateItems.map((it, i) => (
                        <Text key={`pl_${i}`} style={{ fontSize: 11, color: '#166534', marginBottom: 2 }}>
                          • ☑️ {it.nome} ({it.gCrudo}g crudo) — {it.kcal} kcal | C {it.c}g • P {it.p}g • G {it.f}g
                        </Text>
                      ))}
                      {entries.map((en, i) => (
                        <Text key={`en_${i}`} style={{ fontSize: 11, color: '#334155', marginBottom: 2 }}>
                          • {en.nome} ({en.grams}g {en.isCooked ? 'cotto' : 'crudo'}) — {en.kcal} kcal | C {en.c}g • P {en.p}g • G {en.f}g
                        </Text>
                      ))}
                    </View>
                  );
                })}
              </View>
            ) : (
              <Text style={[s.txt, { fontStyle: 'italic', color: '#94A3B8' }]}>
                Nessuna giornata registrata nel Diario Alimentare Cloud.
              </Text>
            )}

            {/* Alimenti Personali creati dal paziente */}
            <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#E2E8F0' }}>
              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#1D4ED8', marginBottom: 6 }}>
                ⭐ Alimenti Personali del Paziente ({personalFoods.length})
              </Text>
              {personalFoods.length > 0 ? (
                <View style={{ gap: 4 }}>
                  {personalFoods.map((pf, idx) => (
                    <View key={pf.id || idx} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderBottomWidth: 1, borderColor: '#F1F5F9' }}>
                      <Text style={{ fontSize: 11.5, fontWeight: '600', color: '#0F172A', flex: 1, marginRight: 8 }}>{pf.nome}</Text>
                      <Text style={{ fontSize: 11, color: '#475569' }}>
                        100g: {pf.kcal} kcal | C {pf.c}g • P {pf.p}g • G {pf.f}g
                      </Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={{ fontSize: 11.5, fontStyle: 'italic', color: '#94A3B8' }}>
                  Nessun alimento personale aggiunto dal paziente.
                </Text>
              )}
            </View>
          </View>
        );
      })()}
      </>) : null}

      {/* ─── SALVATAGGIO & ELIMINAZIONE ─────────────────────────────────── */}
      <TouchableOpacity
        style={[s.btn, { backgroundColor: LIME_DARK, marginTop: 12, paddingVertical: 14 }]}
        onPress={onSave}
        disabled={loading}
      >
        <Text style={[s.btnTxt, { fontSize: 16 }]}>
          {loading ? 'Salvataggio in corso...' : '💾 Salva Scheda Paziente'}
        </Text>
      </TouchableOpacity>

      {!isNew && onDelete ? (
        <TouchableOpacity
          style={[
            s.sBtn,
            { backgroundColor: '#FEF2F2', borderColor: '#EF4444', marginTop: 10, paddingVertical: 12 },
          ]}
          onPress={onDelete}
          disabled={loading}
        >
          <Text style={[s.sBtnTxt, { color: '#DC2626', fontWeight: 'bold', fontSize: 14 }]}>
            🗑️ Elimina Paziente dall’Elenco
          </Text>
        </TouchableOpacity>
      ) : null}

      {msg ? (
        <Text style={[s.txt, { color: msg.includes('✅') ? '#16A34A' : '#DC2626', fontWeight: 'bold', textAlign: 'center', marginTop: 10 }]}>
          {msg}
        </Text>
      ) : null}

      {/* ─── MODAL COMPILAZIONE VISITA ANTROPOMETRICA (FITCOMPX) ─────────── */}
      <Modal visible={showAntropoModal} transparent animationType="slide" onRequestClose={() => setShowAntropoModal(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.75)', justifyContent: 'center', alignItems: 'center', padding: 12 }}>
          <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, padding: 18, width: '100%', maxWidth: 560, maxHeight: '92%', borderWidth: 1, borderColor: '#CBD5E1' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <View>
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#0F172A' }}>
                  {lastVisit ? `🩺 Visita di Controllo (Visita #${(cur.visite_antropometriche || []).length + 1})` : '🩺 Nuova Visita Antropometrica (Prima Visita)'}
                </Text>
                <Text style={{ fontSize: 12, color: '#64748B' }}>
                  {cur.anagrafica?.nome ? `${cur.anagrafica.nome} ${cur.anagrafica.cognome || ''}` : cur.codice}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowAntropoModal(false)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Text style={{ fontSize: 14, color: '#94A3B8', fontWeight: 'bold' }}>✕ Chiudi</Text>
              </TouchableOpacity>
            </View>

            {/* Banner Visita Successiva con Azioni Rapide */}
            {lastVisit ? (
              <View style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#93C5FD', borderRadius: 8, padding: 10, marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                  <View style={{ flex: 1, minWidth: 200 }}>
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1E40AF' }}>
                      🔄 Dati Visita Precedente ({lastVisit.data || 'Registrata'})
                    </Text>
                    <Text style={{ fontSize: 11, color: '#3B82F6', marginTop: 1 }}>
                      Altezza e diametri ossei fissi ereditati. I valori precedenti sono indicati accanto ad ogni voce.
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <TouchableOpacity
                      onPress={handlePrefillAllFromLast}
                      style={{ backgroundColor: '#DBEAFE', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6, borderWidth: 1, borderColor: '#93C5FD' }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#1E40AF' }}>📋 Clona Pliche</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleResetPlicheOnly}
                      style={{ backgroundColor: '#F8FAFC', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6, borderWidth: 1, borderColor: '#CBD5E1' }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#475569' }}>🧹 Azzera Pliche</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ) : null}

            {/* Dettatura AI Misure Antropometriche */}
            <View style={{ backgroundColor: '#ECFDF5', borderWidth: 1.5, borderColor: '#34D399', borderRadius: 10, padding: 10, marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#065F46' }}>
                  🎙️ Detta o Scrivi Pliche &amp; Misure (AI)
                </Text>
                <TouchableOpacity
                  disabled={antropoAiLoading}
                  onPress={handleToggleAntropoVoice}
                  style={{
                    backgroundColor: antropoAiRecording ? '#DC2626' : '#0F172A',
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 7,
                  }}
                >
                  <Text style={{ color: antropoAiRecording ? '#FFFFFF' : '#A3E635', fontWeight: 'bold', fontSize: 11.5 }}>
                    {antropoAiRecording ? '⏹️ Ferma e Compila' : antropoAiLoading ? '⏳ Analisi...' : '🎙️ Detta a Voce'}
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                <TextInput
                  style={[s.tInp, { flex: 1, marginBottom: 0, backgroundColor: '#FFFFFF', height: 36, paddingVertical: 4 }]}
                  placeholder="Es. Peso 74.2, tricipite 8, scapola 11, vita 78..."
                  value={antropoAiText}
                  onChangeText={setAntropoAiText}
                  onSubmitEditing={() => !antropoAiLoading && antropoAiText.trim() && runAntropoAiExtract({ text: antropoAiText })}
                />
                <TouchableOpacity
                  disabled={antropoAiLoading || antropoAiRecording || !antropoAiText.trim()}
                  onPress={() => runAntropoAiExtract({ text: antropoAiText })}
                  style={{
                    backgroundColor: antropoAiLoading || !antropoAiText.trim() ? '#94A3B8' : '#047857',
                    paddingHorizontal: 10,
                    paddingVertical: 8,
                    borderRadius: 7,
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: 11.5 }}>✨ OK</Text>
                </TouchableOpacity>
              </View>
              {antropoAiFeedback ? (
                <View style={{ marginTop: 6 }}>
                  <Text style={{ fontSize: 11, color: '#065F46', fontWeight: '700' }}>
                    ✅ Inseriti {antropoAiFeedback.count} valori{antropoAiFeedback.transcript ? ` («${antropoAiFeedback.transcript}»)` : ''}.
                  </Text>
                  {antropoAiFeedback.missingFields.length > 0 ? (
                    <Text style={{ fontSize: 10.5, color: '#B45309', marginTop: 2, fontWeight: '600' }}>
                      ⏳ Mancano ancora: {antropoAiFeedback.missingFields.join(', ')}
                    </Text>
                  ) : null}
                </View>
              ) : null}
              {antropoAiErr ? (
                <Text style={{ fontSize: 11, color: '#DC2626', fontWeight: 'bold', marginTop: 5 }}>{antropoAiErr}</Text>
              ) : null}
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 520 }}>
              {/* 1. Dati Generali */}
              <View style={[s.card, { padding: 10, marginBottom: 10 }]}>
                <Text style={[s.lbl, { color: '#0369A1', marginBottom: 6 }]}>1. Parametri Generali:</Text>
                <View style={s.row}>
                  <View style={{ flex: 1, marginRight: 4 }}>
                    <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#475569' }}>Data Visita:</Text>
                    <TextInput
                      style={s.tInp}
                      value={antropoForm.dataVisita}
                      onChangeText={(v) => setAntropoForm({ ...antropoForm, dataVisita: v })}
                    />
                  </View>
                  <View style={{ flex: 1, marginHorizontal: 4 }}>
                    <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#475569' }}>Peso (kg):</Text>
                    <TextInput
                      style={s.tInp}
                      keyboardType="numeric"
                      value={antropoForm.peso}
                      onChangeText={(v) => setAntropoForm({ ...antropoForm, peso: v })}
                    />
                  </View>
                  <View style={{ flex: 1, marginLeft: 4 }}>
                    <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#475569' }}>Altezza (cm):</Text>
                    <TextInput
                      style={s.tInp}
                      keyboardType="numeric"
                      value={antropoForm.altezza}
                      onChangeText={(v) => setAntropoForm({ ...antropoForm, altezza: v })}
                    />
                  </View>
                </View>
                <View style={{ marginTop: 4 }}>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#475569' }}>Frequenza Cardiaca a Riposo (bpm):</Text>
                  <TextInput
                    style={[s.tInp, { width: 120 }]}
                    keyboardType="numeric"
                    placeholder="es. 55"
                    value={antropoForm.fcr}
                    onChangeText={(v) => setAntropoForm({ ...antropoForm, fcr: v })}
                  />
                </View>
              </View>

              {/* 2. Plicometria */}
              <View style={[s.card, { padding: 10, marginBottom: 10 }]}>
                <Text style={[s.lbl, { color: '#0369A1', marginBottom: 6 }]}>2. Plicometria (6 Pliche in mm):</Text>
                {[
                  ['tricipite', 'Tricipite', getLastVisitData()?.tricipite],
                  ['scapola', 'Sottoscapolare', getLastVisitData()?.scapola],
                  ['torace', 'Torace / Petto', getLastVisitData()?.torace],
                  ['addominale', 'Addominale', getLastVisitData()?.addominale],
                  ['iliaca', 'Soprailiaca', getLastVisitData()?.iliaca],
                  ['coscia', 'Coscia', getLastVisitData()?.coscia],
                ].map(([fKey, fLbl, pVal]) => (
                  <View key={fKey} style={[s.rowBet, { alignItems: 'center', marginBottom: 6 }]}>
                    <Text style={{ fontSize: 12, color: '#334155', flex: 1 }}>
                      • {fLbl} {Boolean(pVal) ? <Text style={{ color: '#94A3B8', fontSize: 11 }}>(prec: {pVal}mm)</Text> : null}
                    </Text>
                    <TextInput
                      style={[s.inp, { width: 90, height: 38, paddingVertical: 0 }]}
                      keyboardType="numeric"
                      value={String(antropoForm[fKey] || '')}
                      onChangeText={(v) => setAntropoForm({ ...antropoForm, [fKey]: v })}
                    />
                  </View>
                ))}
              </View>

              {/* 3. Circonferenze */}
              <View style={[s.card, { padding: 10, marginBottom: 10 }]}>
                <Text style={[s.lbl, { color: '#0369A1', marginBottom: 6 }]}>3. Circonferenze Corporee (cm):</Text>
                {[
                  ['braccio', 'Braccio', getLastVisitData()?.braccio],
                  ['vita', 'Vita (addome stretto)', getLastVisitData()?.vita],
                  ['fianchi', 'Fianchi (massimo trocantere)', getLastVisitData()?.fianchi],
                  ['cosciaRadice', 'Coscia Radice (piega glutea)', getLastVisitData()?.cosciaRadice],
                  ['cosciaMediana', 'Coscia Mediana (metà)', getLastVisitData()?.cosciaMediana],
                ].map(([fKey, fLbl, pVal]) => (
                  <View key={fKey} style={[s.rowBet, { alignItems: 'center', marginBottom: 6 }]}>
                    <Text style={{ fontSize: 12, color: '#334155', flex: 1 }}>
                      • {fLbl} {Boolean(pVal) ? <Text style={{ color: '#94A3B8', fontSize: 11 }}>(prec: {pVal}cm)</Text> : null}
                    </Text>
                    <TextInput
                      style={[s.inp, { width: 90, height: 38, paddingVertical: 0 }]}
                      keyboardType="numeric"
                      value={String(antropoForm[fKey] || '')}
                      onChangeText={(v) => setAntropoForm({ ...antropoForm, [fKey]: v })}
                    />
                  </View>
                ))}
              </View>

              {/* 4. Diametri Ossei */}
              <View style={[s.card, { padding: 10, marginBottom: 10 }]}>
                <Text style={[s.lbl, { color: '#0369A1', marginBottom: 6 }]}>4. Diametri Ossei (cm con calibro):</Text>
                {[
                  ['polso', 'Polso (bistiloideo)', getLastVisitData()?.polso],
                  ['gomito', 'Gomito (omero)', getLastVisitData()?.gomito],
                  ['ginocchio', 'Ginocchio (femore)', getLastVisitData()?.ginocchio],
                  ['caviglia', 'Caviglia (bimalleolare)', getLastVisitData()?.caviglia],
                ].map(([fKey, fLbl, pVal]) => (
                  <View key={fKey} style={[s.rowBet, { alignItems: 'center', marginBottom: 6 }]}>
                    <Text style={{ fontSize: 12, color: '#334155', flex: 1 }}>
                      • {fLbl} {Boolean(pVal) ? <Text style={{ color: '#94A3B8', fontSize: 11 }}>(prec: {pVal}cm)</Text> : null}
                    </Text>
                    <TextInput
                      style={[s.inp, { width: 90, height: 38, paddingVertical: 0 }]}
                      keyboardType="numeric"
                      value={String(antropoForm[fKey] || '')}
                      onChangeText={(v) => setAntropoForm({ ...antropoForm, [fKey]: v })}
                    />
                  </View>
                ))}
              </View>

              {/* Tasto Calcola Referto */}
              <TouchableOpacity
                style={[s.btn, { backgroundColor: '#0284C7', borderColor: '#0369A1', marginVertical: 8 }]}
                onPress={handleCalcAntropo}
              >
                <Text style={[s.btnTxt, { color: '#FFFFFF', fontSize: 14 }]}>⚡ Calcola Report (Anteprima)</Text>
              </TouchableOpacity>

              {/* Anteprima Risultati Calcolati */}
              {antropoPreview ? (
                <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#38BDF8', borderRadius: 10, padding: 12, marginVertical: 8 }}>
                  <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#0284C7', marginBottom: 8 }}>
                    📊 Risultati a 4 Compartimenti:
                  </Text>

                  {/* Barra Multicolore Accessibile Daltonici */}
                  <View style={{ height: 26, flexDirection: 'row', borderRadius: 6, overflow: 'hidden', marginBottom: 10 }}>
                    <View style={{ flex: antropoPreview.muscolo.pct, backgroundColor: COLORBLIND_PALETTE.muscolo.bg, justifyContent: 'center', alignItems: 'center' }}>
                      <Text style={{ color: '#FFF', fontSize: 10, fontWeight: 'bold' }}>{antropoPreview.muscolo.pct}%</Text>
                    </View>
                    <View style={{ flex: antropoPreview.grasso.pct, backgroundColor: COLORBLIND_PALETTE.grasso.bg, justifyContent: 'center', alignItems: 'center' }}>
                      <Text style={{ color: '#FFF', fontSize: 10, fontWeight: 'bold' }}>{antropoPreview.grasso.pct}%</Text>
                    </View>
                    <View style={{ flex: antropoPreview.ossa.pct, backgroundColor: COLORBLIND_PALETTE.ossa.bg, justifyContent: 'center', alignItems: 'center' }}>
                      <Text style={{ color: '#FFF', fontSize: 10, fontWeight: 'bold' }}>{antropoPreview.ossa.pct}%</Text>
                    </View>
                    <View style={{ flex: antropoPreview.altro.pct, backgroundColor: COLORBLIND_PALETTE.altro.bg, justifyContent: 'center', alignItems: 'center' }}>
                      <Text style={{ color: '#FFF', fontSize: 10, fontWeight: 'bold' }}>{antropoPreview.altro.pct}%</Text>
                    </View>
                  </View>

                  <Text style={{ fontSize: 12, color: '#0F172A', marginBottom: 2 }}>
                    🥩 <Text style={{ fontWeight: 'bold' }}>Muscolo:</Text> {antropoPreview.muscolo.kg} kg ({antropoPreview.muscolo.pct}% peso, {antropoPreview.muscolo.suMassaMagraPct}% FFM)
                  </Text>
                  <Text style={{ fontSize: 12, color: '#0F172A', marginBottom: 2 }}>
                    ⚪ <Text style={{ fontWeight: 'bold' }}>Grasso:</Text> {antropoPreview.grasso.kg} kg ({antropoPreview.grasso.pct}%)
                  </Text>
                  <Text style={{ fontSize: 12, color: '#0F172A', marginBottom: 2 }}>
                    🟡 <Text style={{ fontWeight: 'bold' }}>Ossa:</Text> {antropoPreview.ossa.kg} kg ({antropoPreview.ossa.pct}%, biotipo {antropoPreview.ossa.biotipo})
                  </Text>
                  <Text style={{ fontSize: 12, color: '#0F172A', marginBottom: 6 }}>
                    💧 <Text style={{ fontWeight: 'bold' }}>Liquidi / Altro:</Text> {antropoPreview.altro.kg} kg ({antropoPreview.altro.pct}%)
                  </Text>

                  <View style={{ borderTopWidth: 1, borderColor: '#E2E8F0', paddingTop: 6, marginTop: 4 }}>
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534', marginBottom: 6 }}>
                      🔥 BMR FITcompX: {antropoPreview.metabolismo.bmrFITcompX} kcal • Harris-Benedict: {antropoPreview.metabolismo.bmrHarrisBenedict} kcal
                    </Text>
                    <View style={{ gap: 6 }}>
                      <TouchableOpacity
                        onPress={() => {
                          const bmrVal = String(antropoPreview.metabolismo.bmrFITcompX);
                          updPianoRoot('bmr_base', bmrVal);
                          setAntropoSuccessMsg(`✅ BMR del piano aggiornato a ${bmrVal} kcal (FITcompX)!`);
                          setTimeout(() => setAntropoSuccessMsg(''), 2500);
                        }}
                        style={{ backgroundColor: '#DCFCE7', borderWidth: 1, borderColor: '#86EFAC', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 6, alignItems: 'center' }}
                      >
                        <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#15803D' }}>
                          ⚡ Applica FITcompX ({antropoPreview.metabolismo.bmrFITcompX} kcal) come BMR del piano
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => {
                          const bmrVal = String(antropoPreview.metabolismo.bmrHarrisBenedict);
                          updPianoRoot('bmr_base', bmrVal);
                          setAntropoSuccessMsg(`✅ BMR del piano aggiornato a ${bmrVal} kcal (Harris-Benedict)!`);
                          setTimeout(() => setAntropoSuccessMsg(''), 2500);
                        }}
                        style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#93C5FD', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 6, alignItems: 'center' }}
                      >
                        <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#1D4ED8' }}>
                          📊 Applica Harris-Benedict ({antropoPreview.metabolismo.bmrHarrisBenedict} kcal) come BMR del piano
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ) : null}

              {antropoSuccessMsg ? (
                <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#15803D', textAlign: 'center', marginVertical: 8 }}>
                  {antropoSuccessMsg}
                </Text>
              ) : null}

              {/* Pulsante Salva Visita */}
              <TouchableOpacity
                style={[s.btn, { backgroundColor: LIME_DARK, borderColor: '#3F6212', marginVertical: 10 }]}
                onPress={handleSaveAntropo}
              >
                <Text style={[s.btnTxt, { color: '#FFFFFF', fontSize: 15 }]}>💾 Salva Visita nello Storico</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
      {/* ─── MODAL PRESENTAZIONE STUDIO: CONFRONTO PROGRESSI AL PAZIENTE ─── */}
      <Modal
        visible={showComparisonModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowComparisonModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: "rgba(15, 23, 42, 0.85)", justifyContent: "center", alignItems: "center", padding: 12 }}>
          <View
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: 16,
              padding: 20,
              width: "100%",
              maxWidth: 960,
              maxHeight: "94%",
              borderWidth: 1,
              borderColor: "#CBD5E1",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* Header Presentazione Studio */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                paddingBottom: 14,
                borderBottomWidth: 1,
                borderColor: "#E2E8F0",
                marginBottom: 14,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1, minWidth: 0 }}>
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 10,
                    backgroundColor: "#0284C7",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <Text style={{ fontSize: 24 }}>📈</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <Text style={{ fontSize: 18, fontWeight: "800", color: "#0F172A" }}>
                      {compEn ? "Body Recomposition & Progress" : "Evoluzione & Ricomposizione Corporea"}
                    </Text>
                    <View style={{ backgroundColor: "#E0F2FE", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 }}>
                      <Text style={{ fontSize: 11, fontWeight: "bold", color: "#0369A1" }}>FITcompX</Text>
                    </View>
                    <View style={{ backgroundColor: "#DCFCE7", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 }}>
                      <Text style={{ fontSize: 11, fontWeight: "bold", color: "#166534" }}>{compEn ? "🖥️ Clinic Mode" : "🖥️ Modalità Studio"}</Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 13, color: "#64748B", marginTop: 2 }}>
                    {compEn ? "Patient: " : "Paziente: "}
                    <Text style={{ fontWeight: "bold", color: "#0F172A" }}>
                      {cur.anagrafica?.nome ? `${cur.anagrafica.nome} ${cur.anagrafica.cognome || ""}` : cur.codice}
                    </Text>{" "}
                    • {compEn ? "Code" : "Codice"}: <Text style={{ fontWeight: "bold" }}>{cur.codice}</Text> •{" "}
                    <Text style={{ fontWeight: "600", color: "#0284C7" }}>
                      {comparisonData?.count || 0}{" "}
                      {compEn
                        ? ((comparisonData?.count || 0) === 1 ? "Assessment recorded" : "Check-ups recorded")
                        : ((comparisonData?.count || 0) === 1 ? "Rilevazione registrata" : "Controlli registrati")}
                    </Text>
                  </Text>
                </View>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 0 }}>
                {comparisonData?.last ? (
                  <TouchableOpacity
                    onPress={() => handleViewAntropoPdf(comparisonData.last)}
                    style={{
                      backgroundColor: "#0284C7",
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderRadius: 8,
                    }}
                  >
                    <Text style={{ fontSize: 12.5, color: "#FFFFFF", fontWeight: "bold" }}>{compEn ? "📄 View PDF" : "📄 Vedi PDF"}</Text>
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity
                  onPress={() => setShowComparisonModal(false)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  style={{ flexShrink: 0 }}
                >
                  <View
                    style={{
                      backgroundColor: "#F1F5F9",
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: "#CBD5E1",
                    }}
                  >
                    <Text style={{ fontSize: 13, color: "#475569", fontWeight: "bold" }}>{compEn ? "✕ Close" : "✕ Chiudi"}</Text>
                  </View>
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 20 }}>
              {!comparisonData || comparisonData.count === 0 ? (
                <View style={{ padding: 20, alignItems: "center" }}>
                  <Text style={{ fontSize: 14, color: "#64748B" }}>{compEn ? "No visits recorded." : "Nessuna visita registrata."}</Text>
                </View>
              ) : comparisonData.count === 1 ? (
                <View>
                  <View style={{ backgroundColor: "#EFF6FF", borderWidth: 1, borderColor: "#93C5FD", borderRadius: 10, padding: 14, marginBottom: 14 }}>
                    <Text style={{ fontSize: 14, fontWeight: "bold", color: "#1E40AF", marginBottom: 4 }}>
                      {compEn ? `ℹ️ First Visit (Initial Baseline on ${comparisonData.first.data})` : `ℹ️ Prima Visita (Baseline Iniziale del ${comparisonData.first.data})`}
                    </Text>
                    <Text style={{ fontSize: 12, color: "#2563EB", lineHeight: 18 }}>
                      {compEn
                        ? "This is the patient's initial anthropometric assessment. On the next follow-up visit, historical progress charts and deltas will appear automatically."
                        : "Questa è la prima rilevazione antropometrica del paziente. Alla prossima visita di controllo compariranno anche i delta storici rispetto a oggi."}
                    </Text>
                  </View>
                  <View style={[s.card, { padding: 14, marginBottom: 12 }]}>
                    <Text style={{ fontSize: 14, fontWeight: "bold", color: "#0F172A", marginBottom: 6 }}>
                      {compEn ? "4-Compartment Breakdown (Total 100%):" : "Ripartizione a 4 Compartimenti (Totale 100%):"}
                    </Text>
                    <View style={{ height: 32, flexDirection: "row", borderRadius: 8, overflow: "hidden", borderWidth: 1, borderColor: "#CBD5E1", marginBottom: 8 }}>
                      <View style={{ flex: comparisonData.fRes.muscolo?.pct || 40, backgroundColor: COLORBLIND_PALETTE.muscolo.bg, justifyContent: "center", alignItems: "center" }}>
                        <Text style={{ color: "#FFF", fontSize: 11, fontWeight: "bold" }}>{comparisonData.fRes.muscolo?.pct}%</Text>
                      </View>
                      <View style={{ flex: comparisonData.fRes.grasso?.pct || 20, backgroundColor: COLORBLIND_PALETTE.grasso.bg, justifyContent: "center", alignItems: "center" }}>
                        <Text style={{ color: "#FFF", fontSize: 11, fontWeight: "bold" }}>{comparisonData.fRes.grasso?.pct}%</Text>
                      </View>
                      <View style={{ flex: comparisonData.fRes.ossa?.pct || 15, backgroundColor: COLORBLIND_PALETTE.ossa.bg, justifyContent: "center", alignItems: "center" }}>
                        <Text style={{ color: "#FFF", fontSize: 11, fontWeight: "bold" }}>{comparisonData.fRes.ossa?.pct}%</Text>
                      </View>
                      <View style={{ flex: comparisonData.fRes.altro?.pct || 25, backgroundColor: COLORBLIND_PALETTE.altro.bg, justifyContent: "center", alignItems: "center" }}>
                        <Text style={{ color: "#FFF", fontSize: 11, fontWeight: "bold" }}>{comparisonData.fRes.altro?.pct}%</Text>
                      </View>
                    </View>
                    <Text style={{ fontSize: 12.5, color: "#0F172A", fontWeight: "600" }}>
                      🔥 BMR FITcompX: <Text style={{ fontWeight: "800", color: "#166534" }}>{comparisonData.fRes.metabolismo?.bmrFITcompX ?? "-"} {compEn ? "kcal/day" : "kcal/die"}</Text> • Harris-Benedict: {comparisonData.fRes.metabolismo?.bmrHarrisBenedict ? Math.round(comparisonData.fRes.metabolismo.bmrHarrisBenedict) : "-"} {compEn ? "kcal/day" : "kcal/die"}
                    </Text>
                    <AntropoReportDetails
                      visit={comparisonData.last}
                      res={comparisonData.lRes}
                      lang={compLang}
                      showMeasurements
                    />
                  </View>
                  {formatDiagnosiClinica(comparisonData.lRes, compLang) ? (
                    <View style={{ backgroundColor: "#F0FDF4", borderWidth: 1, borderColor: "#86EFAC", borderRadius: 10, padding: 12 }}>
                      <Text style={{ fontSize: 12.5, fontWeight: "bold", color: "#166534", marginBottom: 4 }}>
                        {compEn ? `🩺 Clinical Assessment (${comparisonData.last.data}):` : `🩺 Valutazione Clinica (${comparisonData.last.data}):`}
                      </Text>
                      <Text style={{ fontSize: 12, color: "#14532D", lineHeight: 18 }}>
                        {formatDiagnosiClinica(comparisonData.lRes, compLang)}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : (
                <View>
                  {/* SEZIONE 1: 4 KPI CARD DI IMPATTO (DALL INIZIO DEL PERCORSO) */}
                  <View style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 13, fontWeight: "bold", color: "#0369A1", marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.5 }}>
                      {compEn
                        ? `🏆 Overall Progress Since Start (${comparisonData.first.data} ➔ ${comparisonData.last.data}):`
                        : `🏆 Variazioni Complessive dall’Inizio Percorso (${comparisonData.first.data} ➔ ${comparisonData.last.data}):`}
                    </Text>

                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                      {/* KPI 1: PESO */}
                      <View style={{ flex: 1, minWidth: 200, backgroundColor: "#F8FAFC", borderRadius: 10, padding: 12, borderWidth: 1, borderColor: "#E2E8F0" }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                          <Text style={{ fontSize: 12, fontWeight: "bold", color: "#64748B" }}>{compEn ? "⚖️ Body Weight" : "⚖️ Peso Corporeo"}</Text>
                          <Text style={{ fontSize: 11, color: "#94A3B8" }}>{comparisonData.first.risultati?.peso} ➔ {comparisonData.last.risultati?.peso} kg</Text>
                        </View>
                        <Text style={{ fontSize: 22, fontWeight: "800", color: "#0F172A", marginTop: 4 }}>
                          {comparisonData.last.risultati?.peso} <Text style={{ fontSize: 13, fontWeight: "normal", color: "#64748B" }}>kg</Text>
                        </Text>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 }}>
                          <Text style={{ fontSize: 12, fontWeight: "bold", color: comparisonData.deltaTot.peso.val <= 0 ? "#166534" : "#1E40AF" }}>
                            {comparisonData.deltaTot.peso.str} kg
                          </Text>
                          <Text style={{ fontSize: 11, color: "#64748B" }}>{compEn ? "total" : "totale"}</Text>
                        </View>
                      </View>

                      {/* KPI 2: MASSA GRASSA */}
                      <View style={{ flex: 1, minWidth: 200, backgroundColor: comparisonData.deltaTot.fatKg.val <= 0 ? "#F0FDF4" : "#FEF2F2", borderRadius: 10, padding: 12, borderWidth: 1, borderColor: comparisonData.deltaTot.fatKg.val <= 0 ? "#86EFAC" : "#FECACA" }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                          <Text style={{ fontSize: 12, fontWeight: "bold", color: comparisonData.deltaTot.fatKg.val <= 0 ? "#15803D" : "#B91C1C" }}>
                            {compEn ? "⚪ Fat Mass (FM)" : "⚪ Massa Grassa (Adipe)"}
                          </Text>
                          <Text style={{ fontSize: 11, color: comparisonData.deltaTot.fatKg.val <= 0 ? "#166534" : "#991B1B" }}>
                            {comparisonData.first.risultati?.grasso?.pct}% ➔ {comparisonData.last.risultati?.grasso?.pct}%
                          </Text>
                        </View>
                        <Text style={{ fontSize: 22, fontWeight: "800", color: comparisonData.deltaTot.fatKg.val <= 0 ? "#14532D" : "#7F1D1D", marginTop: 4 }}>
                          {comparisonData.last.risultati?.grasso?.kg} <Text style={{ fontSize: 13, fontWeight: "normal" }}>kg ({comparisonData.last.risultati?.grasso?.pct}%)</Text>
                        </Text>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 }}>
                          <Text style={{ fontSize: 12, fontWeight: "bold", color: comparisonData.deltaTot.fatKg.val <= 0 ? "#15803D" : "#DC2626" }}>
                            {comparisonData.deltaTot.fatKg.val <= 0 ? "📉 " : "📈 "}{comparisonData.deltaTot.fatKg.str} kg ({comparisonData.deltaTot.fatPct.str}%)
                          </Text>
                        </View>
                      </View>

                      {/* KPI 3: MASSA MUSCOLARE */}
                      <View style={{ flex: 1, minWidth: 200, backgroundColor: comparisonData.deltaTot.muscKg.val >= 0 ? "#F0FDF4" : "#F8FAFC", borderRadius: 10, padding: 12, borderWidth: 1, borderColor: comparisonData.deltaTot.muscKg.val >= 0 ? "#86EFAC" : "#E2E8F0" }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                          <Text style={{ fontSize: 12, fontWeight: "bold", color: comparisonData.deltaTot.muscKg.val >= 0 ? "#15803D" : "#475569" }}>
                            {compEn ? "🥩 Active Muscle Mass" : "🥩 Massa Muscolare Attiva"}
                          </Text>
                          <Text style={{ fontSize: 11, color: "#64748B" }}>
                            {comparisonData.first.risultati?.muscolo?.pct}% ➔ {comparisonData.last.risultati?.muscolo?.pct}%
                          </Text>
                        </View>
                        <Text style={{ fontSize: 22, fontWeight: "800", color: comparisonData.deltaTot.muscKg.val >= 0 ? "#14532D" : "#0F172A", marginTop: 4 }}>
                          {comparisonData.last.risultati?.muscolo?.kg} <Text style={{ fontSize: 13, fontWeight: "normal" }}>kg ({comparisonData.last.risultati?.muscolo?.pct}%)</Text>
                        </Text>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 }}>
                          <Text style={{ fontSize: 12, fontWeight: "bold", color: comparisonData.deltaTot.muscKg.val >= 0 ? "#15803D" : "#64748B" }}>
                            {comparisonData.deltaTot.muscKg.val >= 0 ? "📈 " : ""}{comparisonData.deltaTot.muscKg.str} kg ({comparisonData.deltaTot.muscPct.str}%)
                          </Text>
                          <Text style={{ fontSize: 11, color: "#64748B" }}>{compEn ? "muscle" : "tonificazione"}</Text>
                        </View>
                      </View>

                      {/* KPI 4: PLICOMETRIA & CIRCONFERENZE */}
                      <View style={{ flex: 1, minWidth: 200, backgroundColor: "#F8FAFC", borderRadius: 10, padding: 12, borderWidth: 1, borderColor: "#E2E8F0" }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                          <Text style={{ fontSize: 12, fontWeight: "bold", color: "#64748B" }}>{compEn ? "📏 Sum 6 Skinfolds" : "📏 Somma 6 Pliche"}</Text>
                          <Text style={{ fontSize: 11, color: "#64748B" }}>{compEn ? "Waist" : "Vita"}: {comparisonData.last.risultati?.circ?.vita || "-"} cm</Text>
                        </View>
                        <Text style={{ fontSize: 22, fontWeight: "800", color: "#0F172A", marginTop: 4 }}>
                          {(() => {
                            const r = comparisonData.last.risultati || {};
                            const pl = r.pliche || {};
                            const s6 = (Number(pl.tricipite) || 0) + (Number(pl.scapola) || 0) + (Number(pl.torace) || 0) + (Number(pl.addominale) || 0) + (Number(pl.iliaca) || 0) + (Number(pl.coscia) || 0);
                            return s6 > 0 ? Number(s6.toFixed(1)) : (r.sommaPliche ?? pl.sommaPliche ?? "-");
                          })()} <Text style={{ fontSize: 13, fontWeight: "normal", color: "#64748B" }}>mm</Text>
                        </Text>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
                          <Text style={{ fontSize: 12, fontWeight: "bold", color: comparisonData.deltaTot.sommaPliche.val <= 0 ? "#166534" : "#DC2626" }}>
                            {comparisonData.deltaTot.sommaPliche.str} mm
                          </Text>
                          <Text style={{ fontSize: 11, color: "#64748B" }}>• {compEn ? "Waist" : "Vita"}: {comparisonData.deltaTot.vita.str} cm</Text>
                        </View>
                      </View>
                    </View>
                  </View>

                  {/* SEZIONE 2: CONFRONTO GRAFICO VISIVO PRIMA VS ULTIMA VISITA */}
                  <View style={[s.card, { padding: 14, marginBottom: 16 }]}>
                    <Text style={{ fontSize: 13, fontWeight: "bold", color: "#0369A1", marginBottom: 10, textTransform: "uppercase", letterSpacing: 0.5 }}>
                      {compEn ? "📊 Body Recomposition Visual Comparison (First Visit vs Today):" : "📊 Confronto Visivo Ricomposizione Corporea (Prima Visita vs Oggi):"}
                    </Text>

                    {/* Barra Prima Visita */}
                    <View style={{ marginBottom: 10 }}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 3 }}>
                        <Text style={{ fontSize: 12, fontWeight: "bold", color: "#475569" }}>
                          📅 {compEn ? "Start" : "Inizio"}: {comparisonData.first.data} ({comparisonData.first.risultati?.peso} kg)
                        </Text>
                        <Text style={{ fontSize: 11, color: "#64748B" }}>
                          {compEn ? "Muscle" : "Muscolo"} {comparisonData.first.risultati?.muscolo?.pct}% • {compEn ? "Fat" : "Grasso"} {comparisonData.first.risultati?.grasso?.pct}%
                        </Text>
                      </View>
                      <View style={{ height: 26, flexDirection: "row", borderRadius: 6, overflow: "hidden", borderWidth: 1, borderColor: "#CBD5E1" }}>
                        <View style={{ flex: comparisonData.first.risultati?.muscolo?.pct || 40, backgroundColor: COLORBLIND_PALETTE.muscolo.bg, justifyContent: "center", alignItems: "center" }}>
                          <Text style={{ color: "#FFF", fontSize: 10, fontWeight: "bold" }}>{comparisonData.first.risultati?.muscolo?.pct}%</Text>
                        </View>
                        <View style={{ flex: comparisonData.first.risultati?.grasso?.pct || 20, backgroundColor: COLORBLIND_PALETTE.grasso.bg, justifyContent: "center", alignItems: "center" }}>
                          <Text style={{ color: "#FFF", fontSize: 10, fontWeight: "bold" }}>{comparisonData.first.risultati?.grasso?.pct}%</Text>
                        </View>
                        <View style={{ flex: comparisonData.first.risultati?.ossa?.pct || 15, backgroundColor: COLORBLIND_PALETTE.ossa.bg, justifyContent: "center", alignItems: "center" }}>
                          <Text style={{ color: "#FFF", fontSize: 10, fontWeight: "bold" }}>{comparisonData.first.risultati?.ossa?.pct}%</Text>
                        </View>
                        <View style={{ flex: comparisonData.first.risultati?.altro?.pct || 25, backgroundColor: COLORBLIND_PALETTE.altro.bg, justifyContent: "center", alignItems: "center" }}>
                          <Text style={{ color: "#FFF", fontSize: 10, fontWeight: "bold" }}>{comparisonData.first.risultati?.altro?.pct}%</Text>
                        </View>
                      </View>
                    </View>

                    {/* Barra Ultima Visita */}
                    <View style={{ marginBottom: 10 }}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 3 }}>
                        <Text style={{ fontSize: 12, fontWeight: "bold", color: "#0F172A" }}>
                          📅 {compEn ? "Latest" : "Oggi"}: {comparisonData.last.data} ({comparisonData.last.risultati?.peso} kg)
                        </Text>
                        <Text style={{ fontSize: 11, fontWeight: "bold", color: "#166534" }}>
                          {compEn ? "Muscle" : "Muscolo"} {comparisonData.last.risultati?.muscolo?.pct}% • {compEn ? "Fat" : "Grasso"} {comparisonData.last.risultati?.grasso?.pct}%
                        </Text>
                      </View>
                      <View style={{ height: 26, flexDirection: "row", borderRadius: 6, overflow: "hidden", borderWidth: 1, borderColor: "#86EFAC" }}>
                        <View style={{ flex: comparisonData.last.risultati?.muscolo?.pct || 40, backgroundColor: COLORBLIND_PALETTE.muscolo.bg, justifyContent: "center", alignItems: "center" }}>
                          <Text style={{ color: "#FFF", fontSize: 10, fontWeight: "bold" }}>{comparisonData.last.risultati?.muscolo?.pct}%</Text>
                        </View>
                        <View style={{ flex: comparisonData.last.risultati?.grasso?.pct || 20, backgroundColor: COLORBLIND_PALETTE.grasso.bg, justifyContent: "center", alignItems: "center" }}>
                          <Text style={{ color: "#FFF", fontSize: 10, fontWeight: "bold" }}>{comparisonData.last.risultati?.grasso?.pct}%</Text>
                        </View>
                        <View style={{ flex: comparisonData.last.risultati?.ossa?.pct || 15, backgroundColor: COLORBLIND_PALETTE.ossa.bg, justifyContent: "center", alignItems: "center" }}>
                          <Text style={{ color: "#FFF", fontSize: 10, fontWeight: "bold" }}>{comparisonData.last.risultati?.ossa?.pct}%</Text>
                        </View>
                        <View style={{ flex: comparisonData.last.risultati?.altro?.pct || 25, backgroundColor: COLORBLIND_PALETTE.altro.bg, justifyContent: "center", alignItems: "center" }}>
                          <Text style={{ color: "#FFF", fontSize: 10, fontWeight: "bold" }}>{comparisonData.last.risultati?.altro?.pct}%</Text>
                        </View>
                      </View>
                    </View>

                    {/* Legenda Colori */}
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                        <View style={{ width: 12, height: 12, backgroundColor: COLORBLIND_PALETTE.muscolo.bg, borderRadius: 3 }} />
                        <Text style={{ fontSize: 11, color: "#475569" }}>{compEn ? "Muscle (Active SMM)" : "Muscolo (Massa Magra attiva)"}</Text>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                        <View style={{ width: 12, height: 12, backgroundColor: COLORBLIND_PALETTE.grasso.bg, borderRadius: 3 }} />
                        <Text style={{ fontSize: 11, color: "#475569" }}>{compEn ? "Fat Mass (Total FM)" : "Grasso (Adipe totale)"}</Text>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                        <View style={{ width: 12, height: 12, backgroundColor: COLORBLIND_PALETTE.ossa.bg, borderRadius: 3 }} />
                        <Text style={{ fontSize: 11, color: "#475569" }}>{compEn ? "Bone Mass (BM)" : "Ossa (Scheletro)"}</Text>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                        <View style={{ width: 12, height: 12, backgroundColor: COLORBLIND_PALETTE.altro.bg, borderRadius: 3 }} />
                        <Text style={{ fontSize: 11, color: "#475569" }}>{compEn ? "Other / Residual" : "Altro / Liquidi"}</Text>
                      </View>
                    </View>
                  </View>

                  {/* SEZIONE 3: TABELLA COMPARATIVA DETTAGLIATA MULTI-VISITA */}
                  <View style={[s.card, { padding: 14, marginBottom: 16 }]}>
                    <Text style={{ fontSize: 13, fontWeight: "bold", color: "#0369A1", marginBottom: 10, textTransform: "uppercase", letterSpacing: 0.5 }}>
                      {compEn ? "📋 Full Multi-Visit Comparison Table:" : "📋 Tabella Comparativa Completa di Tutte le Visite:"}
                    </Text>

                    <ScrollView horizontal showsHorizontalScrollIndicator>
                      <View style={{ minWidth: 620 }}>
                        {/* Riga Intestazione */}
                        <View style={{ flexDirection: "row", backgroundColor: "#0F172A", borderTopLeftRadius: 8, borderTopRightRadius: 8, paddingVertical: 8, paddingHorizontal: 6 }}>
                          <Text style={{ width: 190, fontSize: 11, fontWeight: "bold", color: "#FFFFFF" }}>{compEn ? "CLINICAL PARAMETER" : "PARAMETRO CLINICO"}</Text>
                          {comparisonData.sorted.map((v, i) => (
                            <Text key={v.id || i} style={{ width: 100, fontSize: 11, fontWeight: "bold", color: "#38BDF8", textAlign: "center" }}>
                              {i === 0 ? `V1 (${v.data})` : (i === comparisonData.sorted.length - 1 ? `${compEn ? "Latest" : "Oggi"} (${v.data})` : `V${i+1} (${v.data})`)}
                            </Text>
                          ))}
                          <Text style={{ width: 90, fontSize: 11, fontWeight: "bold", color: "#4ADE80", textAlign: "center" }}>
                            {compEn ? "Δ TOTAL" : "Δ TOTALE"}
                          </Text>
                        </View>

                        {/* Righe Tabella */}
                        {[
                          [compEn ? "Body Weight" : "Peso Corporeo", (r) => `${r.peso || "-"} kg`, comparisonData.deltaTot.peso.str + " kg", true],
                          [compEn ? "Muscle Mass (kg)" : "Massa Muscolare (kg)", (r) => `${r.muscolo?.kg || "-"} kg`, comparisonData.deltaTot.muscKg.str + " kg", true, "#F0FDF4"],
                          [compEn ? "Muscle Mass (%)" : "Massa Muscolare (%)", (r) => `${r.muscolo?.pct || "-"}%`, comparisonData.deltaTot.muscPct.str + "%", true, "#F0FDF4"],
                          [compEn ? "• Upper Body" : "• Distretto Superiore", (r) => `${r.muscolo?.superioreKg ?? "-"} kg (${r.muscolo?.superioreScore ?? "-"}/10)`, comparisonData.deltaTot.supKg.str + " kg", false, "#F0F9FF"],
                          [compEn ? "• Lower Body" : "• Distretto Inferiore", (r) => `${r.muscolo?.inferioreKg ?? "-"} kg (${r.muscolo?.inferioreScore ?? "-"}/10)`, comparisonData.deltaTot.infKg.str + " kg", false, "#F0F9FF"],
                          [compEn ? "Fat Mass (kg)" : "Massa Grassa (kg)", (r) => `${r.grasso?.kg || "-"} kg`, comparisonData.deltaTot.fatKg.str + " kg", true, "#FEF2F2"],
                          [compEn ? "Fat Mass (%)" : "Massa Grassa (%)", (r) => `${r.grasso?.pct || "-"}%`, comparisonData.deltaTot.fatPct.str + "%", true, "#FEF2F2"],
                          [compEn ? "• Subcutaneous Fat" : "• Grasso Sottocutaneo", (r) => `${r.grasso?.sottocutaneoKg ?? "-"} kg (${r.grasso?.sottocutaneo ?? "-"}%)`, "-", false],
                          [compEn ? "• Visceral Fat" : "• Grasso Viscerale", (r) => `${r.grasso?.visceraleKg ?? "-"} kg (${r.grasso?.viscerale ?? "-"}%)`, "-", false],
                          [compEn ? "• Essential Fat" : "• Grasso Essenziale", (r) => `${r.grasso?.essenzialeKg ?? "-"} kg (${r.grasso?.essenziale ?? "-"}%)`, "-", false],
                          [compEn ? "Bone Mass & Frame" : "Massa Ossea & Biotipo", (r) => `${r.ossa?.kg || "-"} kg (${r.ossa?.biotipo || "-"})`, "-", false],
                          [compEn ? "Residual / Other (kg)" : "Residua / Altro (kg)", (r) => `${r.altro?.kg || "-"} kg`, "-", false],
                          ["BMR FITcompX (kcal)", (r) => `${r.metabolismo?.bmrFITcompX || "-"}`, comparisonData.deltaTot.bmr.str, false],
                          [compEn ? "SUM 6 SKINFOLDS (mm)" : "SOMMA 6 PLICHE (mm)", (r) => {
                            const pl = r.pliche || {};
                            const s6 = (Number(pl.tricipite) || 0) + (Number(pl.scapola) || 0) + (Number(pl.torace) || 0) + (Number(pl.addominale) || 0) + (Number(pl.iliaca) || 0) + (Number(pl.coscia) || 0);
                            const v = s6 > 0 ? Number(s6.toFixed(1)) : (r.sommaPliche ?? pl.sommaPliche);
                            return `${v ?? "-"} mm`;
                          }, comparisonData.deltaTot.sommaPliche.str + " mm", true, "#EFF6FF"],
                          [compEn ? "• Triceps (mm)" : "• Tricipite (mm)", (r) => `${r.pliche?.tricipite || "-"}`, "-", false],
                          [compEn ? "• Subscapular (mm)" : "• Sottoscapolare (mm)", (r) => `${r.pliche?.scapola || "-"}`, "-", false],
                          [compEn ? "• Chest (mm)" : "• Torace / Petto (mm)", (r) => `${r.pliche?.torace || "-"}`, "-", false],
                          [compEn ? "• Abdominal (mm)" : "• Addominale (mm)", (r) => `${r.pliche?.addominale || "-"}`, "-", false],
                          [compEn ? "• Suprailiac (mm)" : "• Soprailiaca (mm)", (r) => `${r.pliche?.iliaca || "-"}`, "-", false],
                          [compEn ? "• Thigh (mm)" : "• Coscia (mm)", (r) => `${r.pliche?.coscia || "-"}`, "-", false],
                          [compEn ? "Waist Circumf. (cm)" : "Circonferenza Vita (cm)", (r) => `${r.circ?.vita || "-"} cm`, comparisonData.deltaTot.vita.str + " cm", true],
                          [compEn ? "Hip Circumf. (cm)" : "Circonferenza Fianchi (cm)", (r) => `${r.circ?.fianchi || "-"} cm`, comparisonData.deltaTot.fianchi.str + " cm", false],
                          [compEn ? "Arm Circumf. (cm)" : "Circonferenza Braccio (cm)", (r) => `${r.circ?.braccio || "-"} cm`, comparisonData.deltaTot.braccio.str + " cm", false],
                        ].map(([label, getVal, dVal, isBold, bgCol], rowIdx) => (
                          <View
                            key={rowIdx}
                            style={{
                              flexDirection: "row",
                              paddingVertical: 6,
                              paddingHorizontal: 6,
                              backgroundColor: bgCol || (rowIdx % 2 === 0 ? "#FFFFFF" : "#F8FAFC"),
                              borderBottomWidth: 1,
                              borderColor: "#E2E8F0",
                              alignItems: "center",
                            }}
                          >
                            <Text style={{ width: 190, fontSize: 11, fontWeight: isBold ? "bold" : "normal", color: "#1E293B" }}>
                              {label}
                            </Text>
                            {comparisonData.sorted.map((v, i) => (
                              <Text key={v.id || i} style={{ width: 100, fontSize: 11, color: "#334155", textAlign: "center", fontWeight: isBold ? "600" : "normal" }}>
                                {getVal(v.risultati || {})}
                              </Text>
                            ))}
                            <Text style={{ width: 90, fontSize: 11, fontWeight: "bold", color: "#166534", textAlign: "center" }}>
                              {dVal}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </ScrollView>
                  </View>

                  {/* SEZIONE 3B: DETTAGLIO COMPLETO ULTIMA VISITA ALLINEATO AL PDF */}
                  <View style={[s.card, { padding: 14, marginBottom: 16 }]}>
                    <Text style={{ fontSize: 13, fontWeight: "bold", color: "#0369A1", marginBottom: 4, textTransform: "uppercase", letterSpacing: 0.5 }}>
                      {compEn
                        ? `📄 Latest Visit Details (Aligned with PDF Report — ${comparisonData.last.data}):`
                        : `📄 Dettaglio Ultimo Check-in (Allineato al Report PDF — ${comparisonData.last.data}):`}
                    </Text>
                    <AntropoReportDetails
                      visit={comparisonData.last}
                      res={comparisonData.lRes}
                      lang={compLang}
                      showMeasurements
                    />
                  </View>

                  {/* SEZIONE 4: DIAGNOSI CLINICA DELL ULTIMA VISITA */}
                  {formatDiagnosiClinica(comparisonData.last.risultati, compLang) ? (
                    <View style={{ backgroundColor: "#F0FDF4", borderWidth: 1, borderColor: "#86EFAC", borderRadius: 10, padding: 12 }}>
                      <Text style={{ fontSize: 12, fontWeight: "bold", color: "#166534", marginBottom: 4 }}>
                        {compEn
                          ? `🩺 Latest Clinical Assessment (${comparisonData.last.data}):`
                          : `🩺 Valutazione Clinica Ultima Visita (${comparisonData.last.data}):`}
                      </Text>
                      <Text style={{ fontSize: 12, color: "#14532D", lineHeight: 18 }}>
                        {formatDiagnosiClinica(comparisonData.last.risultati, compLang)}
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <PlanAssistantModal
        visible={showAiAssistant}
        onClose={() => setShowAiAssistant(false)}
        allPatients={allPatients}
        currentPatient={cur}
        currentIvAthleteId={ivAthleteId}
        existingCodes={existingCodes}
        onApplyToPatient={(built) => {
          setCur(built);
          if (built?.piano_dati?.data_inizio) setAthStartDate(built.piano_dati.data_inizio);
          if (Array.isArray(built?.piano_dati?.giorni_atleta) && built.piano_dati.giorni_atleta.length > 0) {
            setAthNumDays(String(built.piano_dati.giorni_atleta.length));
          }
          setShowAiAssistant(false);
        }}
      />

    </View>
  );
}
