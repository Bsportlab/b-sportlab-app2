import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Text, View, TextInput, TouchableOpacity, ScrollView, Linking, Alert, Modal, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { confirmAction } from './confirm';
import { s } from './stile';
import * as M from './motore';
import { calcolaAntropometria, COLORBLIND_PALETTE, formatDiagnosiClinica } from './antropometria';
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
import { pickAndCompressPhotoWeb, openAntropoReportPdf, openDoctorClinicalPdf, AntropoReportDetails } from './paziente_tabs';
import PlanAssistantModal from './plan_assistant_modal';

const LIME_DARK = '#4D7C0F';
const LIME_TEXT = '#3F6212';
const LIME_SOFT = '#F7FEE7';
const DOC_SUPP_STORAGE_KEY = '@bsportlab_doc_supplements_v1';

const safeNum = (v) => parseFloat(String(v ?? 0).replace(',', '.')) || 0;

const formatDateMaskInput = (raw, prev = '') => {
  const s = String(raw || '');
  const p = String(prev || '');
  const isoMatch = s.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  const isDeleting = s.length < p.length;
  let digits = s.replace(/\D/g, '').slice(0, 8);
  if (isDeleting && p.endsWith('/') && s === p.slice(0, -1) && digits.length > 0) {
    digits = digits.slice(0, -1);
  } else if (!isDeleting && s.endsWith('/')) {
    if (digits.length === 1) digits = `0${digits}`;
    else if (digits.length === 3) digits = `${digits.slice(0, 2)}0${digits.slice(2)}`;
  }
  if (digits.length < 2) return digits;
  if (digits.length === 2) {
    return (!isDeleting || s.endsWith('/')) ? `${digits}/` : digits;
  }
  if (digits.length < 4) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  if (digits.length === 4) {
    return (!isDeleting || s.endsWith('/'))
      ? `${digits.slice(0, 2)}/${digits.slice(2)}/`
      : `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
};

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
  onBaselineSync = null,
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

  // Stato per copia selettiva allenamenti Fitness da altro paziente
  const [showFitCopyModal, setShowFitCopyModal] = useState(false);
  const [fitCopySearch, setFitCopySearch] = useState('');
  const [fitCopySourceCode, setFitCopySourceCode] = useState(null);
  const [fitCopySelectedIdxs, setFitCopySelectedIdxs] = useState([]);
  const [fitCopyMode, setFitCopyMode] = useState('append'); // 'append' | 'replace'

  // Stato per la generazione guidata del microciclo Atleta (data nel formato GG/MM/AAAA)
  const [athStartDate, setAthStartDate] = useState(
    cur.piano_dati?.data_inizio ? M.formatDateDMY(cur.piano_dati.data_inizio) : M.formatDateDMY(new Date())
  );
  const [athNumDays, setAthNumDays] = useState(String(cur.piano_dati?.giorni_atleta?.length || 5));

  // Stato per Visita Antropometrica & Plicometria (FITcompX)
  const [showAntropoModal, setShowAntropoModal] = useState(false);
  const [showComparisonModal, setShowComparisonModal] = useState(false);
  const getDefaultActivityLevel = () => {
    const m = String(cur?.metodo || cur?.piano_dati?.metodo || '').toUpperCase();
    if (m === 'BENESSERE') return 'sedentario';
    if (m === 'ATLETA' || m === 'KJ') return 'atleta';
    return 'attivo_moderato';
  };

  const computeDecimalAge = (dobStr, visitDateStr) => {
    if (!dobStr) return 0;
    const parts = String(dobStr).trim().split(/[\/\-\.]/);
    if (parts.length !== 3) return 0;
    const isIso = parts[0].length === 4;
    const d = parseInt(isIso ? parts[2] : parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const y = parseInt(isIso ? parts[0] : parts[2], 10);
    if (!y || y < 1900 || isNaN(d) || isNaN(m)) return 0;
    const birth = new Date(y, m, d);
    if (isNaN(birth.getTime())) return 0;
    let refDate = new Date();
    if (visitDateStr) {
      const vp = String(visitDateStr).trim().split(/[\/\-\.]/);
      if (vp.length === 3) {
        const vIso = vp[0].length === 4;
        const vd = new Date(
          parseInt(vIso ? vp[0] : vp[2], 10),
          parseInt(vp[1], 10) - 1,
          parseInt(vIso ? vp[2] : vp[0], 10)
        );
        if (!isNaN(vd.getTime())) refDate = vd;
      }
    }
    const diffMs = refDate.getTime() - birth.getTime();
    const yrs = diffMs / (365.25 * 24 * 60 * 60 * 1000);
    return yrs > 5 && yrs < 120 ? Number(yrs.toFixed(1)) : 0;
  };

  const [editingVisitId, setEditingVisitId] = useState(null);
  const [antropoForm, setAntropoForm] = useState({
    dataVisita: new Date().toLocaleDateString('it-IT'),
    statoIdratazione: 'normale',
    livelloAttivita: getDefaultActivityLevel(),
    stressSonno: null,
    ultimoAllenamento: '',
    statoAlimentare: '',
    faseCiclo: '',
    obiettivoFatPct: '',
    obiettivoPesoKg: '',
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
    cosciaMedianaRepere: '',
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

  const codeManuallyEditedRef = useRef(false);
  useEffect(() => {
    codeManuallyEditedRef.current = false;
  }, [isNew, cur?._initialCodice]);

  const updAnagrafica = (field, val) => {
    setCur((prev) => {
      const nextAnag = {
        ...(prev?.anagrafica || {}),
        [field]: val,
      };
      let nextCodice = prev?.codice || '';
      if (isNew && !codeManuallyEditedRef.current && (field === 'nome' || field === 'cognome')) {
        const fresh = M.generaNuovoCodicePiano({ ...prev, anagrafica: nextAnag }, existingCodes);
        const freshPrefix = fresh.split('-')[0] || 'BS';
        const curParts = String(prev?.codice || '').trim().toUpperCase().split('-');
        const curSuffix = curParts.length === 2 ? curParts[1] : '';
        if (curSuffix && /^[A-Z0-9]{4}$/.test(curSuffix)) {
          const candidate = `${freshPrefix}-${curSuffix}`;
          const usedSet = new Set((existingCodes || []).map((c) => String(c || '').trim().toUpperCase()));
          nextCodice = usedSet.has(candidate) ? fresh : candidate;
        } else {
          nextCodice = fresh;
        }
      }
      return {
        ...prev,
        codice: nextCodice,
        anagrafica: nextAnag,
      };
    });
  };

  const getVisitSortTs = (v, idx = 0) => {
    const ds = v?.data || v?.input?.dataVisita;
    if (ds) {
      const vp = String(ds).split(/[-/.]/);
      if (vp.length === 3) {
        const d = vp[0].length === 4
          ? new Date(parseInt(vp[0], 10), parseInt(vp[1], 10) - 1, parseInt(vp[2], 10))
          : new Date(parseInt(vp[2], 10), parseInt(vp[1], 10) - 1, parseInt(vp[0], 10));
        if (!isNaN(d.getTime())) return d.getTime();
      }
    }
    return v?.timestamp || idx;
  };

  const sortedVisitsChrono = useMemo(() => {
    const rawList = cur.visite_antropometriche || [];
    return rawList
      .map((v, idx) => ({ v, idx, ts: getVisitSortTs(v, idx) }))
      .sort((a, b) => (a.ts - b.ts) || ((a.v?.timestamp || 0) - (b.v?.timestamp || 0)) || (a.idx - b.idx))
      .map((x) => x.v);
  }, [cur.visite_antropometriche]);

  const lastVisit = sortedVisitsChrono.length > 0
    ? sortedVisitsChrono[sortedVisitsChrono.length - 1]
    : null;

  const extractVisitFormData = (visit) => {
    if (!visit) return null;
    const inp = visit.input || {};
    const res = visit.risultati || {};
    const pl = res.pliche || {};
    const ci = res.circ || {};
    const di = res.diam || {};
    const ctx = res.contesto || {};
    const tgt = res.targetConsigliati || {};
    const rawLvl = inp.livelloAttivita || res.livelloAttivita || getDefaultActivityLevel();
    const normLvl = rawLvl === 'attivo' ? 'attivo_moderato' : rawLvl;
    return {
      dataVisita: visit.data || inp.dataVisita || new Date().toLocaleDateString('it-IT'),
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
      cosciaMedianaRepere: inp.cosciaMedianaRepere !== undefined && inp.cosciaMedianaRepere !== "" ? String(inp.cosciaMedianaRepere) : (res.repereCosciaMediana ? String(res.repereCosciaMediana) : ""),
      livelloAttivita: normLvl,
      statoIdratazione: inp.statoIdratazione || res.statoIdratazione || 'normale',
      stressSonno: inp.stressSonno ?? ctx.stressSonno ?? null,
      ultimoAllenamento: inp.ultimoAllenamento || ctx.ultimoAllenamento || '',
      statoAlimentare: inp.statoAlimentare || ctx.statoAlimentare || '',
      faseCiclo: inp.faseCiclo || ctx.faseCiclo || '',
      obiettivoFatPct: inp.obiettivoFatPct !== undefined && inp.obiettivoFatPct !== '' ? String(inp.obiettivoFatPct) : (tgt.obiettivoFatPct ? String(tgt.obiettivoFatPct) : ''),
      obiettivoPesoKg: inp.obiettivoPesoKg !== undefined && inp.obiettivoPesoKg !== '' ? String(inp.obiettivoPesoKg) : (tgt.obiettivoPesoKg ? String(tgt.obiettivoPesoKg) : ''),
      polso: inp.polso !== undefined && inp.polso !== "" ? String(inp.polso) : (di.polso !== undefined ? String(di.polso) : ""),
      gomito: inp.gomito !== undefined && inp.gomito !== "" ? String(inp.gomito) : (di.gomito !== undefined ? String(di.gomito) : ""),
      ginocchio: inp.ginocchio !== undefined && inp.ginocchio !== "" ? String(inp.ginocchio) : (di.ginocchio !== undefined ? String(di.ginocchio) : ""),
      caviglia: inp.caviglia !== undefined && inp.caviglia !== "" ? String(inp.caviglia) : (di.caviglia !== undefined ? String(di.caviglia) : ""),
    };
  };

  const getLastVisitData = () => extractVisitFormData(lastVisit);

  const handlePrefillAllFromLast = () => {
    const lastData = getLastVisitData();
    if (!lastData) return;
    setAntropoForm((prev) => ({
      ...prev,
      ...lastData,
      statoIdratazione: 'normale',
      stressSonno: null,
      ultimoAllenamento: '',
      statoAlimentare: '',
      faseCiclo: '',
      dataVisita: prev.dataVisita || new Date().toLocaleDateString("it-IT"),
      peso: cur.peso_visita ? String(cur.peso_visita) : (lastData.peso || prev.peso),
      altezza: cur.anagrafica?.altezza ? String(cur.anagrafica.altezza) : (lastData.altezza || prev.altezza),
    }));
  };

  const handleResetPlicheOnly = () => {
    const lastData = getLastVisitData() || {};
    setAntropoForm((prev) => ({
      ...prev,
      statoIdratazione: 'normale',
      livelloAttivita: lastData.livelloAttivita || prev.livelloAttivita || getDefaultActivityLevel(),
      stressSonno: null,
      ultimoAllenamento: '',
      statoAlimentare: '',
      faseCiclo: '',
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
      // Mantiene intatto il repere coscia e i diametri ossei (scheletrici) e altezza
      cosciaMedianaRepere: lastData.cosciaMedianaRepere || prev.cosciaMedianaRepere || "",
      polso: lastData.polso || prev.polso || "",
      gomito: lastData.gomito || prev.gomito || "",
      ginocchio: lastData.ginocchio || prev.ginocchio || "",
      caviglia: lastData.caviglia || prev.caviglia || "",
    }));
  };

  const comparisonData = useMemo(() => {
    if (sortedVisitsChrono.length === 0) return null;
    const sorted = sortedVisitsChrono;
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
  }, [sortedVisitsChrono]);

  const compLang = (cur.piano_dati?.lingua || 'it') === 'it' ? 'it' : 'en';
  const compEn = compLang === 'en';

  const handleOpenAntropoModal = () => {
    setEditingVisitId(null);
    const lastData = getLastVisitData();
    if (lastData) {
      setAntropoForm({
        ...lastData,
        statoIdratazione: 'normale',
        stressSonno: null,
        ultimoAllenamento: '',
        statoAlimentare: '',
        faseCiclo: '',
        livelloAttivita: lastData.livelloAttivita || getDefaultActivityLevel(),
        dataVisita: new Date().toLocaleDateString("it-IT"),
        peso: cur.peso_visita ? String(cur.peso_visita) : (lastData.peso || ""),
        altezza: cur.anagrafica?.altezza ? String(cur.anagrafica?.altezza) : (lastData.altezza || ""),
      });
    } else {
      setAntropoForm({
        dataVisita: new Date().toLocaleDateString("it-IT"),
        statoIdratazione: 'normale',
        livelloAttivita: getDefaultActivityLevel(),
        stressSonno: null,
        ultimoAllenamento: '',
        statoAlimentare: '',
        faseCiclo: '',
        obiettivoFatPct: '',
        obiettivoPesoKg: '',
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
        cosciaMedianaRepere: "",
        polso: "",
        gomito: "",
        ginocchio: "",
        caviglia: "",
      });
    }
    setAntropoPreview(null);
    setShowAntropoModal(true);
  };

  const handleEditVisit = (visit) => {
    if (!visit) return;
    const data = extractVisitFormData(visit);
    if (!data) return;
    setEditingVisitId(visit.id || `__idx_${(cur.visite_antropometriche || []).indexOf(visit)}`);
    setAntropoForm(data);
    setAntropoPreview(null);
    setShowAntropoModal(true);
  };

  const getPrevVisitFor = (targetId, visitDateStr) => {
    if (!targetId) return lastVisit;
    const targetTs = getVisitSortTs({ data: visitDateStr }, 0);
    const candidates = sortedVisitsChrono.filter((v, idx) => {
      const vid = v.id || `__idx_${(cur.visite_antropometriche || []).indexOf(v)}`;
      if (vid === targetId) return false;
      return getVisitSortTs(v, idx) <= targetTs;
    });
    return candidates.length > 0 ? candidates[candidates.length - 1] : null;
  };

  const getAntropoParams = () => {
    const dobRaw = cur.anagrafica?.data_nascita || cur.piano_dati?.anagrafica?.data_nascita;
    let calculatedEta = computeDecimalAge(dobRaw, antropoForm.dataVisita);
    if (!calculatedEta) {
      calculatedEta = safeNum(cur.anagrafica?.eta) || safeNum(cur.piano_dati?.anagrafica?.eta);
    }
    const safeEta = calculatedEta > 5 ? calculatedEta : 25;
    const refPrevVisit = editingVisitId ? getPrevVisitFor(editingVisitId, antropoForm.dataVisita) : lastVisit;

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
      cosciaMedianaRepere: String(antropoForm.cosciaMedianaRepere || '').trim(),
      polso: safeNum(antropoForm.polso),
      gomito: safeNum(antropoForm.gomito),
      ginocchio: safeNum(antropoForm.ginocchio),
      caviglia: safeNum(antropoForm.caviglia),
      dataVisita: antropoForm.dataVisita || new Date().toLocaleDateString('it-IT'),
      statoIdratazione: antropoForm.statoIdratazione || 'normale',
      livelloAttivita: antropoForm.livelloAttivita || getDefaultActivityLevel(),
      stressSonno: antropoForm.stressSonno || null,
      ultimoAllenamento: antropoForm.ultimoAllenamento || '',
      statoAlimentare: antropoForm.statoAlimentare || '',
      faseCiclo: antropoForm.faseCiclo || '',
      obiettivoFatPct: safeNum(antropoForm.obiettivoFatPct),
      obiettivoPesoKg: safeNum(antropoForm.obiettivoPesoKg),
      formulaVersion: 'v3',
      prevRisultati: refPrevVisit?.risultati || null,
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
    const params = getAntropoParams();
    const res = calcolaAntropometria(params);

    const existingList = [...(cur.visite_antropometriche || [])];
    let updatedVisite;

    if (editingVisitId) {
      updatedVisite = existingList.map((v, idx) => {
        const vid = v.id || `__idx_${idx}`;
        if (vid !== editingVisitId) return v;
        return {
          ...v,
          id: v.id || `vis_${Date.now()}`,
          data: res.dataVisita,
          timestamp: v.timestamp || getVisitSortTs({ data: res.dataVisita }, Date.now()),
          risultati: res,
          input: { ...antropoForm },
        };
      });
    } else {
      const nuovaVisita = {
        id: `vis_${Date.now()}`,
        data: res.dataVisita,
        timestamp: Date.now(),
        risultati: res,
        input: { ...antropoForm },
      };
      updatedVisite = [...existingList, nuovaVisita];
    }

    // Riallinea cronologicamente tutte le visite (cosi' un edit su visita passata aggiorna la catena FFM delle successive)
    const indexedSave = updatedVisite.map((v, idx) => ({ v, idx, ts: getVisitSortTs(v, idx) }));
    indexedSave.sort((a, b) => (a.ts - b.ts) || ((a.v?.timestamp || 0) - (b.v?.timestamp || 0)) || (a.idx - b.idx));
    let chainPrev = null;
    const dobNow = cur.piano_dati?.anagrafica?.data_nascita || cur.anagrafica?.data_nascita || '';
    const syncedVisite = indexedSave.map(({ v }) => {
      const vin = v.input || {};
      const vr = v.risultati || {};
      const hasRaw = safeNum(vin.tricipite || vr.pliche?.tricipite) > 0;
      if (!hasRaw) {
        if (vr.grasso) chainPrev = vr;
        return v;
      }
      const vEta = computeDecimalAge(dobNow, v.data || vin.dataVisita) || safeNum(vr.eta) || 25;
      const cosR = safeNum(vin.cosciaRadice || vr.circ?.cosciaRadice) || 54;
      const reRes = calcolaAntropometria({
        formulaVersion: 'v3',
        statoIdratazione: vin.statoIdratazione || vr.statoIdratazione || 'normale',
        livelloAttivita: vin.livelloAttivita || vr.livelloAttivita || getDefaultActivityLevel(),
        stressSonno: vin.stressSonno ?? vr.contesto?.stressSonno ?? null,
        ultimoAllenamento: vin.ultimoAllenamento || vr.contesto?.ultimoAllenamento || '',
        statoAlimentare: vin.statoAlimentare || vr.contesto?.statoAlimentare || '',
        faseCiclo: vin.faseCiclo || vr.contesto?.faseCiclo || '',
        obiettivoFatPct: safeNum(vin.obiettivoFatPct || vr.targetConsigliati?.obiettivoFatPct),
        obiettivoPesoKg: safeNum(vin.obiettivoPesoKg || vr.targetConsigliati?.obiettivoPesoKg),
        prevRisultati: chainPrev,
        peso: safeNum(vin.peso || vr.peso) || 70,
        altezza: safeNum(vin.altezza || vr.altezza || cur.anagrafica?.altezza) || 175,
        sesso: vin.sesso || vr.sesso || cur.anagrafica?.sesso || cur.piano_dati?.anagrafica?.sesso || 'M',
        eta: vEta,
        fcr: safeNum(vin.fcr || vr.fcr) || 60,
        tricipite: safeNum(vin.tricipite ?? vr.pliche?.tricipite),
        scapola: safeNum(vin.scapola ?? vin.sottoscapola ?? vr.pliche?.scapola),
        torace: safeNum(vin.torace ?? vr.pliche?.torace),
        addominale: safeNum(vin.addominale ?? vr.pliche?.addominale),
        iliaca: safeNum(vin.iliaca ?? vr.pliche?.iliaca),
        coscia: safeNum(vin.coscia ?? vr.pliche?.coscia),
        braccio: safeNum(vin.braccio ?? vr.circ?.braccio) || 30,
        vita: safeNum(vin.vita ?? vr.circ?.vita) || 78,
        fianchi: safeNum(vin.fianchi ?? vr.circ?.fianchi) || 95,
        cosciaRadice: cosR,
        cosciaMediana: safeNum(vin.cosciaMediana ?? vr.circ?.cosciaMediana) || Number((cosR * 0.93).toFixed(1)),
        cosciaMedianaRepere: String(vin.cosciaMedianaRepere || vr.repereCosciaMediana || '').trim(),
        polso: safeNum(vin.polso ?? vr.diam?.polso) || 5.5,
        gomito: safeNum(vin.gomito ?? vr.diam?.gomito) || 6.8,
        ginocchio: safeNum(vin.ginocchio ?? vr.diam?.ginocchio) || 9.5,
        caviglia: safeNum(vin.caviglia ?? vr.diam?.caviglia) || 7.0,
        dataVisita: v.data || vin.dataVisita || '',
      });
      chainPrev = reRes;
      return { ...v, risultati: reRes };
    });

    const latestVisitAfterSave = syncedVisite.length > 0 ? syncedVisite[syncedVisite.length - 1] : null;
    const latestPeso = latestVisitAfterSave?.risultati?.peso || res.peso;
    const latestAltezza = latestVisitAfterSave?.risultati?.altezza || res.altezza;

    const nextCur = {
      ...cur,
      peso_visita: String(latestPeso),
      visite_antropometriche: syncedVisite,
      ha_antropometria: true,
      anagrafica: {
        ...(cur.anagrafica || {}),
        altezza: String(latestAltezza),
      },
      piano_dati: {
        ...(cur.piano_dati || {}),
        visite_antropometriche: syncedVisite,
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
      setEditingVisitId(null);
      setAntropoPreview(null);
    }, 1500);
  };

  const handleViewAntropoPdf = async (visit) => {
    const targetVisit = visit || lastVisit || ((cur.visite_antropometriche || []).length > 0 ? cur.visite_antropometriche[cur.visite_antropometriche.length - 1] : null);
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

  const findComparisonVisits = (visit = null) => {
    if (sortedVisitsChrono.length === 0) return { curVisit: null, prevVisit: null, yearAgoVisit: null };
    let idx = visit
      ? sortedVisitsChrono.findIndex((v) => v === visit || (visit?.id && v.id === visit.id))
      : sortedVisitsChrono.length - 1;
    if (idx < 0) idx = sortedVisitsChrono.length - 1;
    const curVisit = sortedVisitsChrono[idx];
    const prevVisit = idx > 0 ? sortedVisitsChrono[idx - 1] : null;
    const curTs = getVisitSortTs(curVisit, idx);
    const dayMs = 86400000;
    let yearAgoVisit = null;
    let bestDiff = Infinity;
    for (let i = 0; i < idx; i++) {
      const cand = sortedVisitsChrono[i];
      if (cand === prevVisit) continue;
      const candTs = getVisitSortTs(cand, i);
      const daysDiff = (curTs - candTs) / dayMs;
      if (daysDiff >= 305 && daysDiff <= 425) {
        const distFrom365 = Math.abs(daysDiff - 365);
        if (distFrom365 < bestDiff) {
          bestDiff = distFrom365;
          yearAgoVisit = cand;
        }
      }
    }
    return { curVisit, prevVisit, yearAgoVisit };
  };

  const handleViewDoctorClinicalPdf = async (visit = null) => {
    const { curVisit, prevVisit, yearAgoVisit } = findComparisonVisits(visit);
    if (!curVisit || !curVisit.risultati?.grasso) return;
    try {
      await openDoctorClinicalPdf({
        norm: cur,
        curVisit,
        prevVisit,
        yearAgoVisit,
        mode: 'open',
      });
    } catch (err) {
      setAntropoSuccessMsg(`⚠️ Errore apertura PDF Clinico: ${err?.message || 'Riprova'}`);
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

  // Auto-allineamento visite: aggiorna in ordine cronologico tutte le visite gia' inserite alla formula v3
  useEffect(() => {
    const rawVisite = cur.visite_antropometriche || [];
    if (rawVisite.length === 0) return;

    const parseNum = (val, fb = 0) => {
      if (typeof val === 'number') return isNaN(val) ? fb : val;
      if (!val) return fb;
      const n = parseFloat(String(val).replace(',', '.').trim());
      return isNaN(n) ? fb : n;
    };

    const indexed = rawVisite.map((v, idx) => ({ v, idx, ts: getVisitSortTs(v, idx) }));
    indexed.sort((a, b) => (a.ts - b.ts) || ((a.v?.timestamp || 0) - (b.v?.timestamp || 0)) || (a.idx - b.idx));

    let hasMismatch = false;
    const repaired = [...rawVisite];
    let prevV3Res = null;

    indexed.forEach(({ v, idx }) => {
      const inp = v.input || {};
      const oldR = v.risultati || null;
      const pl = oldR?.pliche || {};
      const ci = oldR?.circ || {};
      const di = oldR?.diam || {};

      const tri = parseNum(inp.tricipite, parseNum(pl.tricipite, 0));
      const sca = parseNum(inp.scapola ?? inp.sottoscapola, parseNum(pl.scapola, 0));
      const tor = parseNum(inp.torace, parseNum(pl.torace, 0));
      const add = parseNum(inp.addominale, parseNum(pl.addominale, 0));
      const ili = parseNum(inp.iliaca, parseNum(pl.iliaca, 0));
      const cos = parseNum(inp.coscia, parseNum(pl.coscia, 0));
      const inputSum = tri + sca + tor + add + ili + cos;

      if (inputSum > 0) {
        const dataNascita = cur.piano_dati?.anagrafica?.data_nascita || cur.anagrafica?.data_nascita || '';
        const dobTrim = String(dataNascita || '').trim();
        const isDobComplete = !dobTrim || /^\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4}$/.test(dobTrim) || /^\d{4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,2}$/.test(dobTrim);
        if (!isDobComplete) return;
        let etaCalc = computeDecimalAge(dataNascita, v.data || inp.dataVisita);
        if (!etaCalc || etaCalc <= 0) {
          etaCalc = parseNum(inp.eta, 0) || parseNum(oldR?.eta, 0) || safeNum(cur.anagrafica?.eta) || safeNum(cur.piano_dati?.anagrafica?.eta) || 25;
        }
        const cosRad = parseNum(inp.cosciaRadice, parseNum(ci.cosciaRadice, 54));
        const fallbackAlt = parseNum(cur.anagrafica?.altezza, parseNum(cur.piano_dati?.anagrafica?.altezza, 175));
        const newRes = calcolaAntropometria({
          formulaVersion: 'v3',
          statoIdratazione: inp.statoIdratazione || oldR?.statoIdratazione || 'normale',
          livelloAttivita: inp.livelloAttivita || oldR?.livelloAttivita || getDefaultActivityLevel(),
          stressSonno: inp.stressSonno ?? oldR?.contesto?.stressSonno ?? null,
          ultimoAllenamento: inp.ultimoAllenamento || oldR?.contesto?.ultimoAllenamento || '',
          statoAlimentare: inp.statoAlimentare || oldR?.contesto?.statoAlimentare || '',
          faseCiclo: inp.faseCiclo || oldR?.contesto?.faseCiclo || '',
          obiettivoFatPct: parseNum(inp.obiettivoFatPct, parseNum(oldR?.targetConsigliati?.obiettivoFatPct, 0)),
          obiettivoPesoKg: parseNum(inp.obiettivoPesoKg, parseNum(oldR?.targetConsigliati?.obiettivoPesoKg, 0)),
          prevRisultati: prevV3Res,
          peso: parseNum(inp.peso, parseNum(oldR?.peso, cur.peso_visita || 70)),
          altezza: parseNum(inp.altezza, parseNum(oldR?.altezza, fallbackAlt)),
          sesso: inp.sesso || oldR?.sesso || cur.piano_dati?.anagrafica?.sesso || cur.anagrafica?.sesso || 'M',
          eta: etaCalc,
          fcr: parseNum(inp.fcr, parseNum(oldR?.fcr, 60)),
          tricipite: tri,
          scapola: sca,
          torace: tor,
          addominale: add,
          iliaca: ili,
          coscia: cos,
          braccio: parseNum(inp.braccio, parseNum(ci.braccio, 30)),
          vita: parseNum(inp.vita, parseNum(ci.vita, 78)),
          fianchi: parseNum(inp.fianchi, parseNum(ci.fianchi, 95)),
          cosciaRadice: cosRad,
          cosciaMediana: parseNum(inp.cosciaMediana, parseNum(ci.cosciaMediana, Number((cosRad * 0.93).toFixed(1)))),
          cosciaMedianaRepere: String(inp.cosciaMedianaRepere || oldR?.repereCosciaMediana || '').trim(),
          polso: parseNum(inp.polso, parseNum(di.polso, 5.5)),
          gomito: parseNum(inp.gomito, parseNum(di.gomito, 6.8)),
          ginocchio: parseNum(inp.ginocchio, parseNum(di.ginocchio, 9.5)),
          caviglia: parseNum(inp.caviglia, parseNum(di.caviglia, 7.0)),
          dataVisita: v.data || inp.dataVisita || '',
        });
        prevV3Res = newRes;

        const needsRepair = !oldR
          || oldR.formulaVersion !== 'v3'
          || Math.abs((oldR.eta || 0) - newRes.eta) > 0.2
          || (Math.abs(inputSum - 44) > 1 && oldR.sommaPliche === 44)
          || Math.abs((oldR.grasso?.pct || 0) - newRes.grasso.pct) > 0.15
          || Math.abs((oldR.ossa?.kg || 0) - newRes.ossa.kg) > 0.15
          || Math.abs((oldR.muscolo?.kg || 0) - newRes.muscolo.kg) > 0.15
          || Math.abs((oldR.metabolismo?.bmrFITcompX || 0) - newRes.metabolismo.bmrFITcompX) > 10
          || Math.abs((oldR.fisiologia?.tbwLitri || 0) - newRes.fisiologia.tbwLitri) > 0.25
          || oldR.ossa?.biotipo !== newRes.ossa.biotipo;
        if (needsRepair) {
          hasMismatch = true;
          repaired[idx] = { ...v, risultati: newRes };
        }
      } else if (oldR) {
        prevV3Res = oldR;
      }
    });

    if (hasMismatch) {
      setCur((prev) => {
        const nextCur = {
          ...prev,
          visite_antropometriche: repaired,
          piano_dati: {
            ...(prev.piano_dati || {}),
            visite_antropometriche: repaired,
          },
        };
        if (onBaselineSync) onBaselineSync(prev, nextCur);
        if (!isNew && prev.codice && onPersistImmediate) {
          Promise.resolve(onPersistImmediate(nextCur)).catch(() => {});
        }
        return nextCur;
      });
    }
  }, [cur.codice, cur.anagrafica?.data_nascita]);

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

      let updatedRiposoFit = prevPiano.riposo_fitness;
      if (curMetodo === 'FITNESS') {
        const calcRest = M.calcAthleteMacrosFromKj({
          peso: curPeso,
          bmr: nextBmr,
          coeffLaf: nextLaf,
          kj: 0,
        });
        updatedRiposoFit = {
          ...(prevPiano.riposo_fitness || {}),
          p: String(calcRest.p),
          f: String(calcRest.f),
          c: String(calcRest.c),
          target_macro: {
            ...(prevPiano.riposo_fitness?.target_macro || {}),
            p: String(calcRest.p),
            f: String(calcRest.f),
            c: String(calcRest.c),
          },
        };
      }

      const updatedWorkouts =
        curMetodo === 'FITNESS' && Array.isArray(prevPiano.workouts_fitness)
          ? prevPiano.workouts_fitness.map((w) => {
              const wKj = (safeNum(w.kj) || 0) + (w.has_wo2 ? (safeNum(w.kj2) || 0) : 0);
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
                target_macro: {
                  ...(w.target_macro || {}),
                  p: String(calc.p),
                  f: String(calc.f),
                  c: String(calc.c),
                },
              };
            })
          : prevPiano.workouts_fitness;

      return {
        ...prev,
        piano_dati: {
          ...prevPiano,
          [field]: val,
          ...(updatedGiorni ? { giorni_atleta: updatedGiorni } : {}),
          ...(curMetodo === 'FITNESS' ? { riposo_fitness: updatedRiposoFit } : {}),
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
    setDupSourceIdx(null);
    setOpenMealCustomDayIdx(null);
    setCur((prev) => {
      const prevPiano = prev?.piano_dati || {};
      let nextRiposoFit = prevPiano.riposo_fitness;
      if (m === 'FITNESS') {
        const curRest = prevPiano.riposo_fitness;
        const isUneditedRest =
          !curRest ||
          (String(curRest.p ?? '135') === '135' &&
           String(curRest.f ?? '60') === '60' &&
           String(curRest.c ?? '180') === '180' &&
           !curRest.pasti_custom);
        if (isUneditedRest) {
          const calcRest = M.calcAthleteMacrosFromKj({
            peso: safeNum(prev?.peso_visita) || 70,
            bmr: safeNum(prevPiano.bmr_base) || 1500,
            coeffLaf: safeNum(prevPiano.coeff_laf) || 1.2,
            kj: 0,
          });
          nextRiposoFit = {
            ...(curRest || {}),
            p: String(calcRest.p),
            f: String(calcRest.f),
            c: String(calcRest.c),
            target_macro: { p: String(calcRest.p), f: String(calcRest.f), c: String(calcRest.c) },
          };
        }
      }
      return {
        ...prev,
        metodo: m,
        piano_dati: {
          ...prevPiano,
          metodo: m,
          ...(m === 'FITNESS' ? { riposo_fitness: nextRiposoFit } : {}),
        },
      };
    });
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
    setCur((prev) => {
      const prevPiano = prev?.piano_dati || {};
      const list = prevPiano.workouts_fitness || [];
      if (list.length >= 10) return prev;
      const nextIdx = list.length + 1;
      const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'L'];
      const letter = letters[nextIdx - 1] || String(nextIdx);
      const calc = M.calcAthleteMacrosFromKj({
        peso: safeNum(prev?.peso_visita) || 70,
        bmr: safeNum(prevPiano.bmr_base) || 1500,
        coeffLaf: safeNum(prevPiano.coeff_laf) || 1.2,
        kj: 500,
      });
      const newW = {
        id: `w_${Date.now()}`,
        nome: `Allenamento ${letter}`,
        kj: '500',
        p: String(calc.p),
        f: String(calc.f),
        c: String(calc.c),
        target_macro: { p: String(calc.p), f: String(calc.f), c: String(calc.c) },
        intra: { ore: '0', gh_carbo: '60', nome: 'Maltodestrine / Gel' },
        recovery: { p: '0', c: '0', f: '0', nome: '' },
        pasti_custom: {},
        nota_giorno: '',
        mostra_nota_giorno: true,
      };
      return {
        ...prev,
        piano_dati: { ...prevPiano, workouts_fitness: [...list, newW] },
      };
    });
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
    const target = list.find((w, i) => (id ? w.id === id : i === idxFallback));
    const targetName = target?.nome || `Allenamento ${(idxFallback ?? 0) + 1}`;
    confirmAction({
      title: 'Rimuovi Giorno dal Piano',
      message: `Sei sicuro di voler eliminare "${targetName}" dal piano?`,
      confirmText: 'Rimuovi',
      cancelText: 'Annulla',
      isDestructive: true,
      onConfirm: () => {
        setCur((prev) => {
          const prevPiano = prev?.piano_dati || {};
          const curList = prevPiano.workouts_fitness || [];
          if (curList.length <= 1) return prev;
          return {
            ...prev,
            piano_dati: {
              ...prevPiano,
              workouts_fitness: curList.filter((w, i) => (id ? w.id !== id : i !== idxFallback)),
            },
          };
        });
      },
    });
  };

  // Copia selettiva allenamenti Fitness da un altro paziente con ricalcolo automatico macro
  const fitnessCopySources = useMemo(() => {
    const curCode = String(cur?.codice || '').trim().toUpperCase();
    return (allPatients || [])
      .filter((p) => {
        if (!p) return false;
        const pCode = String(p.codice || '').trim().toUpperCase();
        if (curCode && pCode === curCode) return false;
        const pMetodo = p.metodo || p.piano_dati?.metodo;
        const wList = p.piano_dati?.workouts_fitness;
        return pMetodo === 'FITNESS' && Array.isArray(wList) && wList.length > 0;
      })
      .sort((a, b) => {
        const na = `${a.anagrafica?.cognome || ''} ${a.anagrafica?.nome || ''} ${a.codice || ''}`.trim().toLowerCase();
        const nb = `${b.anagrafica?.cognome || ''} ${b.anagrafica?.nome || ''} ${b.codice || ''}`.trim().toLowerCase();
        return na.localeCompare(nb);
      });
  }, [allPatients, cur?.codice]);

  const handleOpenFitCopyModal = () => {
    setFitCopySearch('');
    setFitCopySourceCode(null);
    setFitCopySelectedIdxs([]);
    const curCount = (cur?.piano_dati?.workouts_fitness || []).length;
    setFitCopyMode(curCount >= 10 ? 'replace' : 'append');
    setShowFitCopyModal(true);
  };

  const handleConfirmFitCopy = () => {
    const srcPatient = fitnessCopySources.find(
      (p) => String(p.codice || '').trim().toUpperCase() === String(fitCopySourceCode || '').trim().toUpperCase()
    );
    if (!srcPatient) return;
    const srcList = Array.isArray(srcPatient.piano_dati?.workouts_fitness) ? srcPatient.piano_dati.workouts_fitness : [];
    const chosenIdxs = [...fitCopySelectedIdxs]
      .filter((idx) => Number.isInteger(idx) && idx >= 0 && idx < srcList.length)
      .sort((a, b) => a - b);
    if (chosenIdxs.length === 0) return;

    const currentCount = (cur?.piano_dati?.workouts_fitness || []).length;
    if (fitCopyMode === 'append' && currentCount + chosenIdxs.length > 10) return;

    const baseTs = Date.now();
    setCur((prev) => {
      const prevPiano = prev?.piano_dati || {};
      const destPeso = safeNum(prev?.peso_visita) || 70;
      const destBmr = safeNum(prevPiano.bmr_base) || 1500;
      const destLaf = safeNum(prevPiano.coeff_laf) || 1.2;

      const clonedWorkouts = chosenIdxs.map((srcIdx, seq) => {
        const srcW = srcList[srcIdx] || {};
        const hasWo2 = Boolean(srcW.has_wo2);
        const kj1Num = Math.max(0, safeNum(srcW.kj) || 0);
        const kj2Num = hasWo2 ? Math.max(0, safeNum(srcW.kj2) || 0) : 0;
        const totalKj = kj1Num + kj2Num;
        const calc = M.calcAthleteMacrosFromKj({
          peso: destPeso,
          bmr: destBmr,
          coeffLaf: destLaf,
          kj: totalKj,
        });
        const pStr = String(calc.p);
        const fStr = String(calc.f);
        const cStr = String(calc.c);

        return {
          id: `w_${baseTs}_${seq}`,
          nome: String(srcW.nome || `Allenamento ${seq + 1}`),
          kj: String(srcW.kj ?? kj1Num),
          has_wo2: hasWo2,
          kj2: hasWo2 ? String(srcW.kj2 ?? kj2Num) : '0',
          intra: JSON.parse(JSON.stringify(srcW.intra || { ore: '0', gh_carbo: '60', nome: 'Maltodestrine / Gel' })),
          intra2: hasWo2
            ? JSON.parse(JSON.stringify(srcW.intra2 || { ore: '0', gh_carbo: '0', nome: '' }))
            : { ore: '0', gh_carbo: '0', nome: '' },
          recovery: JSON.parse(JSON.stringify(srcW.recovery || { p: '0', c: '0', f: '0', nome: '' })),
          recovery2: hasWo2
            ? JSON.parse(JSON.stringify(srcW.recovery2 || { p: '0', c: '0', f: '0', nome: '' }))
            : { p: '0', c: '0', f: '0', nome: '' },
          nota_giorno: srcW.nota_giorno || '',
          mostra_nota_giorno: srcW.mostra_nota_giorno !== undefined ? Boolean(srcW.mostra_nota_giorno) : true,
          note: srcW.note || '',
          pasti_custom: {},
          p: pStr,
          f: fStr,
          c: cStr,
          target_macro: { p: pStr, f: fStr, c: cStr },
        };
      });

      const prevWorkouts = Array.isArray(prevPiano.workouts_fitness) ? prevPiano.workouts_fitness : [];
      const nextWorkouts = fitCopyMode === 'replace'
        ? clonedWorkouts.slice(0, 10)
        : [...prevWorkouts, ...clonedWorkouts].slice(0, 10);

      return {
        ...prev,
        piano_dati: {
          ...prevPiano,
          workouts_fitness: nextWorkouts,
        },
      };
    });

    const srcName = [srcPatient.anagrafica?.nome, srcPatient.anagrafica?.cognome].filter(Boolean).join(' ').trim() || srcPatient.codice;
    setShowFitCopyModal(false);
    setDupFeedback(
      `✅ ${chosenIdxs.length === 1 ? 'Copiato 1 allenamento' : `Copiati ${chosenIdxs.length} allenamenti`} da ${srcName} (macro ricalcolati, pasti su Auto).`
    );
    setTimeout(() => setDupFeedback(''), 5000);
  };

  // ─── GESTIONE ATLETA MICROCICLO & UNIFICATA FITNESS/ATLETA ────────────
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

  // Helper unificato per modificare Giorni Atleta, Riposo Fitness o Allenamenti Fitness
  const mutateTargetDay = (targetSpec, mutatorFn) => {
    setCur((prev) => {
      const prevPiano = prev?.piano_dati || {};
      const mode = targetSpec?.mode || 'ATLETA';

      if (mode === 'FIT_REST') {
        const rawRest = prevPiano.riposo_fitness || { p: '135', f: '60', c: '180' };
        const dayShape = {
          ...rawRest,
          nome: rawRest.nome || 'Giorno di Riposo (Base)',
          kj: '0',
          target_macro: rawRest.target_macro || {
            p: String(rawRest.p ?? '135'),
            f: String(rawRest.f ?? '60'),
            c: String(rawRest.c ?? '180'),
          },
        };
        const updated = mutatorFn(dayShape, prev);
        if (!updated) return prev;
        const tm = updated.target_macro || {};
        const pVal = tm.p !== undefined ? String(tm.p) : String(updated.p ?? rawRest.p ?? '135');
        const fVal = tm.f !== undefined ? String(tm.f) : String(updated.f ?? rawRest.f ?? '60');
        const cVal = tm.c !== undefined ? String(tm.c) : String(updated.c ?? rawRest.c ?? '180');
        const syncedRest = {
          ...updated,
          kj: '0',
          p: pVal,
          f: fVal,
          c: cVal,
          target_macro: { p: pVal, f: fVal, c: cVal },
        };
        return { ...prev, piano_dati: { ...prevPiano, riposo_fitness: syncedRest } };
      }

      if (mode === 'FIT_WO') {
        const list = [...(prevPiano.workouts_fitness || [])];
        const idx = targetSpec.idx;
        const rawW = list[idx];
        if (!rawW) return prev;
        const baseP = safeNum(prevPiano.riposo_fitness?.p ?? 135);
        const baseF = safeNum(prevPiano.riposo_fitness?.f ?? 60);
        const baseC = safeNum(prevPiano.riposo_fitness?.c ?? 180);
        const eff = getWorkoutEffectiveMacros(rawW, baseP, baseF, baseC, {
          peso: safeNum(prev?.peso_visita) || 70,
          bmr: safeNum(prevPiano.bmr_base) || 1500,
          coeffLaf: safeNum(prevPiano.coeff_laf) || 1.2,
        });
        const dayShape = {
          ...rawW,
          kj: rawW.kj !== undefined ? rawW.kj : '0',
          target_macro: rawW.target_macro || {
            p: String(rawW.p !== undefined ? rawW.p : eff.p),
            f: String(rawW.f !== undefined ? rawW.f : eff.f),
            c: String(rawW.c !== undefined ? rawW.c : eff.c),
          },
        };
        const updated = mutatorFn(dayShape, prev);
        if (!updated) return prev;
        const tm = updated.target_macro || {};
        const pVal = tm.p !== undefined ? String(tm.p) : String(updated.p ?? eff.p);
        const fVal = tm.f !== undefined ? String(tm.f) : String(updated.f ?? eff.f);
        const cVal = tm.c !== undefined ? String(tm.c) : String(updated.c ?? eff.c);
        list[idx] = {
          ...updated,
          p: pVal,
          f: fVal,
          c: cVal,
          target_macro: { p: pVal, f: fVal, c: cVal },
        };
        return { ...prev, piano_dati: { ...prevPiano, workouts_fitness: list } };
      }

      const list = [...(prevPiano.giorni_atleta || [])];
      const idx = targetSpec?.idx;
      if (!list[idx]) return prev;
      const updated = mutatorFn(list[idx], prev);
      if (!updated) return prev;
      list[idx] = updated;
      return { ...prev, piano_dati: { ...prevPiano, giorni_atleta: list } };
    });
  };

  const handleUpdTargetDay = (targetSpec, field, val) => {
    mutateTargetDay(targetSpec, (day) => ({ ...day, [field]: val }));
  };

  const handleUpdTargetNested = (targetSpec, parent, field, val) => {
    mutateTargetDay(targetSpec, (day) => ({
      ...day,
      [parent]: { ...(day[parent] || {}), [field]: val },
    }));
  };

  const handleUpdTargetKj = (targetSpec, val, isSecond = false) => {
    mutateTargetDay(targetSpec, (day, prev) =>
      isSecond
        ? recalcDayWithState(prev, day, day.kj ?? '0', val)
        : recalcDayWithState(prev, day, val, day.kj2 ?? '0')
    );
  };

  const handleRecalcFitRestFromBmr = () => {
    mutateTargetDay({ mode: 'FIT_REST' }, (day, prev) =>
      recalcDayWithState(prev, day, '0', '0')
    );
  };

  const handleToggleTargetSecondWorkout = (targetSpec) => {
    mutateTargetDay(targetSpec, (day, prev) => {
      const enabling = !Boolean(day.has_wo2);
      const updatedDay = {
        ...day,
        has_wo2: enabling,
        kj2: enabling ? (day.kj2 && safeNum(day.kj2) > 0 ? day.kj2 : '600') : '0',
        intra2: enabling
          ? (day.intra2 && (safeNum(day.intra2.ore) > 0 || safeNum(day.intra2.gh_carbo) > 0)
              ? day.intra2
              : { ore: '1', gh_carbo: '50', nome: 'Gel / Maltodestrine (2° WO)' })
          : { ore: '0', gh_carbo: '0', nome: '' },
        recovery2: enabling
          ? (day.recovery2 || { nome: 'Recovery Shake (2° WO)', p: '25', c: '30', f: '2' })
          : { p: '0', c: '0', f: '0', nome: '' },
      };
      return recalcDayWithState(prev, updatedDay, updatedDay.kj ?? '0', updatedDay.kj2 ?? '0');
    });
  };

  const handleResetTargetPeriWorkout = (targetSpec) => {
    mutateTargetDay(targetSpec, (day) => ({
      ...day,
      intra: { ore: '0', gh_carbo: '0', nome: '' },
      recovery: { p: '0', c: '0', f: '0', nome: '' },
      ...(day.has_wo2
        ? {
            intra2: { ore: '0', gh_carbo: '0', nome: '' },
            recovery2: { p: '0', c: '0', f: '0', nome: '' },
          }
        : {}),
    }));
  };

  const handleResetTargetRecovery = (targetSpec, isSecond = false) => {
    mutateTargetDay(targetSpec, (day) => ({
      ...day,
      [isSecond ? 'recovery2' : 'recovery']: { p: '0', c: '0', f: '0', nome: '' },
    }));
  };

  const handleApplyTargetRecoveryPreset = (targetSpec, preset, isSecond = false) => {
    const recKey = isSecond ? 'recovery2' : 'recovery';
    mutateTargetDay(targetSpec, (day) => ({
      ...day,
      [recKey]: {
        nome: preset.nome,
        p: String(preset.p),
        c: String(preset.c),
        f: String(preset.f),
      },
    }));
  };

  const handleUpdTargetCustomMeal = (targetSpec, mealName, macroField, val) => {
    mutateTargetDay(targetSpec, (day) => {
      const existingPasti = day.pasti_custom || {};
      const existingMeal = existingPasti[mealName] || {};
      return {
        ...day,
        pasti_custom: {
          ...existingPasti,
          [mealName]: { ...existingMeal, [macroField]: val },
        },
      };
    });
  };

  const handleResetTargetCustomMeals = (targetSpec) => {
    mutateTargetDay(targetSpec, (day) => ({ ...day, pasti_custom: {} }));
  };

  const handlePrefillTargetSingleMeal = (targetSpec, mealName, autoM) => {
    mutateTargetDay(targetSpec, (day) => ({
      ...day,
      pasti_custom: {
        ...(day.pasti_custom || {}),
        [mealName]: { c: String(autoM.c), p: String(autoM.p), f: String(autoM.f) },
      },
    }));
  };

  const handleResetTargetSingleMeal = (targetSpec, mealName) => {
    mutateTargetDay(targetSpec, (day) => {
      const existingPasti = { ...(day.pasti_custom || {}) };
      delete existingPasti[mealName];
      return { ...day, pasti_custom: existingPasti };
    });
  };

  const handlePrefillTargetAllMeals = (targetSpec, autoTargets, mealsList = null) => {
    mutateTargetDay(targetSpec, (day) => {
      const dayKj = (safeNum(day.kj) || 0) + (day.has_wo2 ? (safeNum(day.kj2) || 0) : 0);
      const fallbackMeals = targetSpec?.mode === 'ATLETA'
        ? (dayKj > 0
            ? (M.ATHLETE_MEALS || ['Colazione', 'Pranzo', 'Merenda', 'Cena', 'Pre-nanna'])
            : (M.ATHLETE_REST_MEALS || ['Colazione', 'Spuntino mattina', 'Pranzo', 'Merenda', 'Cena', 'Pre-nanna']))
        : (M.COMPONI_MEALS_WITH_SNACK || ['Colazione', 'Spuntino mattina', 'Pranzo', 'Merenda', 'Cena']);
      const targetMeals = Array.isArray(mealsList) && mealsList.length > 0 ? mealsList : fallbackMeals;
      const allCustom = {};
      targetMeals.forEach((m) => {
        const at = autoTargets[m] || { c: 0, p: 0, f: 0 };
        allCustom[m] = { c: String(at.c), p: String(at.p), f: String(at.f) };
      });
      return { ...day, pasti_custom: allCustom };
    });
  };

  const copyEnergyFields = (src, dest) => {
    const tm = JSON.parse(JSON.stringify(src.target_macro || {
      p: src.p !== undefined ? String(src.p) : undefined,
      f: src.f !== undefined ? String(src.f) : undefined,
      c: src.c !== undefined ? String(src.c) : undefined,
    }));
    return {
      ...dest,
      kj: src.kj,
      has_wo2: Boolean(src.has_wo2),
      kj2: src.kj2 || '0',
      intra: JSON.parse(JSON.stringify(src.intra || {})),
      intra2: JSON.parse(JSON.stringify(src.intra2 || {})),
      recovery: JSON.parse(JSON.stringify(src.recovery || {})),
      recovery2: JSON.parse(JSON.stringify(src.recovery2 || {})),
      target_macro: tm,
      ...(tm.p !== undefined ? { p: String(tm.p) } : {}),
      ...(tm.f !== undefined ? { f: String(tm.f) } : {}),
      ...(tm.c !== undefined ? { c: String(tm.c) } : {}),
      nota_giorno: src.nota_giorno || '',
      mostra_nota_giorno: src.mostra_nota_giorno !== undefined ? src.mostra_nota_giorno : true,
      pasti_custom: JSON.parse(JSON.stringify(src.pasti_custom || {})),
      note: src.note || '',
    };
  };

  const handleCopyParamsToDay = (srcIdx, destIdx, listKey = 'giorni_atleta') => {
    const list = [...(cur.piano_dati?.[listKey] || [])];
    const src = list[srcIdx];
    const dest = list[destIdx];
    if (!src || !dest) return;
    const isAth = listKey === 'giorni_atleta';

    confirmAction({
      title: isAth ? 'Conferma Duplicazione Giornata' : 'Conferma Duplicazione Allenamento',
      message: `Vuoi copiare i parametri energetici, peri-workout e note di "${src.nome}" in "${dest.nome}"${isAth && dest.data ? ` (${dest.data})` : ''}?\n\nIl nome${isAth ? ' e la data' : ''} di "${dest.nome}" non cambieranno, ma i valori attuali verranno sovrascritti.`,
      confirmText: 'Duplica',
      cancelText: 'Annulla',
      isDestructive: false,
      onConfirm: () => {
        setCur((prev) => {
          const prevPiano = prev?.piano_dati || {};
          const curList = [...(prevPiano[listKey] || [])];
          if (!curList[srcIdx] || !curList[destIdx]) return prev;
          curList[destIdx] = copyEnergyFields(curList[srcIdx], curList[destIdx]);
          return { ...prev, piano_dati: { ...prevPiano, [listKey]: curList } };
        });
        setDupSourceIdx(null);
        setDupFeedback(`✅ Parametri di "${src.nome}" copiati in "${dest.nome}"!`);
        setTimeout(() => setDupFeedback(''), 4000);
      },
    });
  };

  const handleCopyParamsToAllDays = (srcIdx, listKey = 'giorni_atleta') => {
    const list = [...(cur.piano_dati?.[listKey] || [])];
    const src = list[srcIdx];
    if (!src) return;
    const isAth = listKey === 'giorni_atleta';

    confirmAction({
      title: isAth ? 'Duplica su Tutti i Giorni' : 'Duplica su Tutti gli Allenamenti',
      message: `Vuoi applicare i parametri di "${src.nome}" a TUTTI gli altri ${list.length - 1} ${isAth ? 'giorni del microciclo' : 'allenamenti'}?\n\nI nomi${isAth ? ' e le date' : ''} rimarranno invariati.`,
      confirmText: 'Duplica su Tutti',
      cancelText: 'Annulla',
      isDestructive: false,
      onConfirm: () => {
        setCur((prev) => {
          const prevPiano = prev?.piano_dati || {};
          const curList = [...(prevPiano[listKey] || [])];
          if (!curList[srcIdx]) return prev;
          const srcItem = curList[srcIdx];
          const updated = curList.map((dest, i) => (i === srcIdx ? dest : copyEnergyFields(srcItem, dest)));
          return { ...prev, piano_dati: { ...prevPiano, [listKey]: updated } };
        });
        setDupSourceIdx(null);
        setDupFeedback(`✅ Parametri di "${src.nome}" copiati in tutti gli altri!`);
        setTimeout(() => setDupFeedback(''), 4000);
      },
    });
  };

  // Alias compatibilità per eventuali chiamate dirette Atleta
  const handleUpdAthleteDay = (idx, field, val) => handleUpdTargetDay({ mode: 'ATLETA', idx }, field, val);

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

  // Box riutilizzabile per scadenza piano opzionale (Fitness & Atleta Autogestito)
  const renderPlanEndDateBox = (fieldKey, title, hintText) => (
    <View style={{ marginTop: 8, marginBottom: 10, padding: 10, borderRadius: 10, backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A' }}>
      <Text style={[s.bold, { color: '#92400E', marginBottom: 4 }]}>{title}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <TextInput
          style={[s.inp, { flex: 1, minWidth: 150, marginBottom: 0, backgroundColor: '#FFFFFF', borderColor: '#F59E0B' }]}
          keyboardType="numeric"
          maxLength={10}
          placeholder="GG/MM/AAAA (es. 31/01/2027)"
          value={String(cur.piano_dati?.[fieldKey] || '')}
          onChangeText={(v) => updPianoRoot(fieldKey, formatDateMaskInput(v, cur.piano_dati?.[fieldKey] || ''))}
        />
        {cur.piano_dati?.[fieldKey] ? (
          <TouchableOpacity
            onPress={() => updPianoRoot(fieldKey, '')}
            style={{ backgroundColor: '#FEE2E2', borderWidth: 1, borderColor: '#FCA5A5', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8 }}
          >
            <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#991B1B' }}>✕ Nessuna</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
        {[4, 6, 8, 12].map((weeks) => (
          <TouchableOpacity
            key={weeks}
            onPress={() => {
              const d = new Date();
              d.setDate(d.getDate() + weeks * 7);
              updPianoRoot(fieldKey, M.formatDateDMY(d));
            }}
            style={{ backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F59E0B', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}
          >
            <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#92400E' }}>+{weeks} sett.</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={{ fontSize: 10.5, color: '#78350F', marginTop: 5 }}>{hintText}</Text>
    </View>
  );

  // Card unificata di compilazione (identica per Atleta, Fitness Riposo e Fitness Allenamenti)
  const renderAthleteStyleDayCard = ({
    targetSpec,
    rawDay,
    collapseKey,
    defaultCollapsed = true,
    listForDup = [],
    dupIdx = -1,
    athleteSelfKj = null,
    onRemove = null,
  }) => {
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
                      <Text style={s.lbl}>{hasWo2 ? '1° Allenamento (kJ):' : 'Spesa Energetica (kJ):'}</Text>
                      <TextInput
                        style={s.inp}
                        keyboardType="numeric"
                        value={String(g.kj ?? 0)}
                        onChangeText={(v) => handleUpdTargetKj(targetSpec, v, false)}
                      />
                    </View>
                    {hasWo2 ? (
                      <View style={s.col}>
                        <Text style={s.lbl}>2° Allenamento (kJ):</Text>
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
                  onChangeText={(v) => handleUpdTargetNested(targetSpec, 'intra', 'nome', v)}
                />
              ) : null}
              <View style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={s.lbl}>Ore allenamento:</Text>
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
                  🍶 Borraccia 1: {rawIntra1C}g Carbo ({rawIntra1C * 4} kcal) — {g.intra?.nome || 'Maltodestrine/Gel'}{!hasWorkoutDay ? ' (⚠️ attivo solo con allenamento)' : ''}
                </Text>
              ) : null}
            </View>

            {/* 2B. Secondo Intra-Workout */}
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
                  onChangeText={(v) => handleUpdTargetNested(targetSpec, 'intra2', 'nome', v)}
                />
                <View style={s.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.lbl}>Ore 2° WO:</Text>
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
                    🥤 Recovery 2° Allenamento:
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
                        🔄 Azzera Recovery 2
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
                  placeholder="Shake post 2° allenamento (es. Recovery Shake 2)"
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
          </>
        )}
      </View>
    );
  };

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
              keyboardType="numeric"
              maxLength={10}
              placeholder="GG/MM/AAAA"
              value={cur.anagrafica?.data_nascita || ''}
              onChangeText={(v) => updAnagrafica('data_nascita', formatDateMaskInput(v, cur.anagrafica?.data_nascita || ''))}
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
                codeManuallyEditedRef.current = false;
                const nuovoCod = M.generaNuovoCodicePiano(cur, existingCodes);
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
            onChangeText={(v) => {
              codeManuallyEditedRef.current = true;
              setCur({ ...cur, codice: v.toUpperCase() });
            }}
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
                <TouchableOpacity
                  style={[
                    s.btn,
                    {
                      marginTop: 0,
                      paddingVertical: 8,
                      paddingHorizontal: 12,
                      backgroundColor: '#78350F',
                      borderColor: '#D97706',
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 5,
                    },
                  ]}
                  onPress={() => handleViewDoctorClinicalPdf()}
                >
                  <Text style={[s.btnTxt, { color: '#FEF3C7', fontSize: 12, fontWeight: 'bold' }]}>
                    🔒 PDF Clinico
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
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <TouchableOpacity
                        onPress={() => handleEditVisit(v)}
                        style={{ backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FCD34D', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}
                      >
                        <Text style={{ fontSize: 11.5, color: '#92400E', fontWeight: 'bold' }}>✏️ Modifica</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleViewAntropoPdf(v)}
                        style={{ backgroundColor: '#E0F2FE', borderWidth: 1, borderColor: '#7DD3FC', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}
                      >
                        <Text style={{ fontSize: 11.5, color: '#0369A1', fontWeight: 'bold' }}>📄 Vedi PDF</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleViewDoctorClinicalPdf(v)}
                        style={{ backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#F59E0B', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}
                      >
                        <Text style={{ fontSize: 11.5, color: '#92400E', fontWeight: 'bold' }}>🔒 Clinico</Text>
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
              🛌 Giorno di Riposo (Base — Calcolo 0 kJ):
            </Text>

            {renderAthleteStyleDayCard({
              targetSpec: { mode: 'FIT_REST' },
              rawDay: cur.piano_dati?.riposo_fitness || {},
              collapseKey: 'fit_rest',
              defaultCollapsed: true,
            })}

            <View style={{ marginTop: 10, marginBottom: 4 }}>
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

            {/* Scadenza / Fine Piano opzionale per utenti Fitness */}
            {renderPlanEndDateBox(
              'data_fine_fitness',
              '🏁 Fine Piano / Data di Scadenza Fitness (Opzionale):',
              'Se impostata, riceverai avvisi in Admin e email/Push il giorno prima della scadenza (e l’utente vedrà il promemoria rinnovo senza bloccare l’app).'
            )}

            {dupFeedback ? (
              <View style={{ marginTop: 8, padding: 8, backgroundColor: '#DCFCE7', borderRadius: 6, borderWidth: 1, borderColor: '#86EFAC' }}>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>{dupFeedback}</Text>
              </View>
            ) : null}

            <View style={{ marginTop: 14 }}>
              <View style={[s.rowBet, { flexWrap: 'wrap', gap: 6, marginBottom: 4 }]}>
                <Text style={[s.bold, { color: LIME_TEXT }]}>🔥 Tipologie Giorni di Allenamento (Fino a 10):</Text>
                {(cur.piano_dati?.workouts_fitness || []).length > 0 ? (() => {
                  const fitList = cur.piano_dati?.workouts_fitness || [];
                  const allFitCollapsed = fitList.every((w, i) => collapsedAthleteDays[w.id || `fit_w_${i}`] !== false);
                  return (
                    <TouchableOpacity
                      onPress={() => {
                        const next = { ...collapsedAthleteDays };
                        fitList.forEach((w, i) => {
                          next[w.id || `fit_w_${i}`] = allFitCollapsed ? false : true;
                        });
                        setCollapsedAthleteDays(next);
                      }}
                      style={{ backgroundColor: '#F1F5F9', borderColor: '#CBD5E1', borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#334155' }}>
                        {allFitCollapsed ? '▸ Apri Tutti' : '▾ Chiudi Tutti'}
                      </Text>
                    </TouchableOpacity>
                  );
                })() : null}
              </View>

              {(cur.piano_dati?.workouts_fitness || []).map((w, idx, arr) =>
                renderAthleteStyleDayCard({
                  targetSpec: { mode: 'FIT_WO', idx },
                  rawDay: w,
                  collapseKey: w.id || `fit_w_${idx}`,
                  defaultCollapsed: true,
                  listForDup: arr,
                  dupIdx: idx,
                  onRemove: arr.length > 1 ? () => handleRemoveWorkout(w.id, idx) : null,
                })
              )}

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                {(cur.piano_dati?.workouts_fitness || []).length < 10 ? (
                  <TouchableOpacity
                    onPress={handleAddWorkout}
                    style={[s.sBtn, { flex: 1, minWidth: 180, marginTop: 0, backgroundColor: '#F7FEE7', borderColor: '#84CC16' }]}
                  >
                    <Text style={[s.sBtnTxt, { color: LIME_TEXT }]}>+ Aggiungi Tipo Allenamento (max 10)</Text>
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity
                  onPress={handleOpenFitCopyModal}
                  style={[s.sBtn, { flex: 1, minWidth: 180, marginTop: 0, backgroundColor: '#EFF6FF', borderColor: '#93C5FD' }]}
                >
                  <Text style={[s.sBtnTxt, { color: '#1D4ED8' }]}>📥 Copia da altro paziente</Text>
                </TouchableOpacity>
              </View>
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

            {cur.piano_dati?.allow_self_kj_atleta
              ? renderPlanEndDateBox(
                  'data_fine_atleta',
                  '🏁 Fine Piano / Data di Scadenza Atleta in Autogestione (Opzionale):',
                  'Se impostata, riceverai avvisi in Admin e email/Push il giorno prima della scadenza anche per l’atleta autogestito (senza bloccare l’app).'
                )
              : null}
            <View style={{ marginTop: 8 }}>
              <Text style={[s.bold, { color: LIME_TEXT }]}>📅 Creazione Microciclo a Date Reali:</Text>
              <View style={s.row}>
                <View style={{ flex: 2 }}>
                  <Text style={s.lbl}>Data Inizio (GG/MM/AAAA):</Text>
                  <TextInput
                    style={s.inp}
                    keyboardType="numeric"
                    maxLength={10}
                    placeholder="es. 26/11/2026"
                    value={athStartDate}
                    onChangeText={(v) => setAthStartDate(formatDateMaskInput(v, athStartDate))}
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
                  return renderAthleteStyleDayCard({
                    targetSpec: { mode: 'ATLETA', idx },
                    rawDay: g,
                    collapseKey: g.id || `idx_${idx}`,
                    defaultCollapsed: true,
                    listForDup: rawAthDays,
                    dupIdx: idx,
                    athleteSelfKj,
                  });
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
        const mealsOrder = M.ALL_COMPONI_MEALS_ORDER || ['Colazione', 'Spuntino mattina', 'Pranzo', 'Merenda', 'Cena', 'Pre-nanna'];
        const canCustomIntraDiary = Boolean(cur?.allow_custom_intra_diario || cur?.piano_dati?.allow_custom_intra_diario) && metodo === 'ATLETA';
        const baseIntraTarget = Number(dayLog?.target?.baseIntraC || 0);
        const hasCustomIntraLog = canCustomIntraDiary && dayLog?.customIntraC !== null && dayLog?.customIntraC !== undefined && dayLog?.customIntraC !== '';
        const effIntraVal = hasCustomIntraLog
          ? Math.round(parseFloat(String(dayLog.customIntraC).replace(',', '.')) || 0)
          : baseIntraTarget;
        const effIntraDelta = effIntraVal - baseIntraTarget;
        const effIntraAdjust = (dayLog?.periConsumed?.intra && dayLog?.intraAdjustMode === 'duration_changed' && hasCustomIntraLog && effIntraDelta !== 0)
          ? effIntraDelta
          : 0;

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
          if (dayLog.periConsumed?.intra && effIntraVal > 0) {
            consC += effIntraVal;
            consKcal += effIntraVal * 4;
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
                {(baseIntraTarget > 0 || hasCustomIntraLog || dayLog.periConsumed?.intra || dayLog.periConsumed?.post) ? (
                  <View style={{ backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A', borderRadius: 8, padding: 8, marginBottom: 10, gap: 4 }}>
                    <Text style={{ fontSize: 11.5, color: '#92400E', fontWeight: '600' }}>
                      {dayLog.periConsumed?.intra ? '☑️' : '⚪'} 🚴 Intra-Workout: {effIntraVal}g C
                      {dayLog.target?.hasWorkout2 && !hasCustomIntraLog && (dayLog.target?.intra1C > 0 || dayLog.target?.intra2C > 0)
                        ? ` (1° ${dayLog.target.intra1C || 0}g + 2° ${dayLog.target.intra2C || 0}g)`
                        : ''}
                      {hasCustomIntraLog && effIntraDelta !== 0 ? ` (piano: ${baseIntraTarget}g)` : ''}
                    </Text>
                    {hasCustomIntraLog && effIntraDelta !== 0 && dayLog.intraAdjustMode ? (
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
                  {editingVisitId
                    ? `✏️ Modifica Visita del ${antropoForm.dataVisita || '-'}`
                    : (lastVisit ? `🩺 Visita di Controllo (Visita #${(cur.visite_antropometriche || []).length + 1})` : '🩺 Nuova Visita Antropometrica (Prima Visita)')}
                </Text>
                <Text style={{ fontSize: 12, color: '#64748B' }}>
                  {cur.anagrafica?.nome ? `${cur.anagrafica.nome} ${cur.anagrafica.cognome || ''}` : cur.codice}
                </Text>
              </View>
              <TouchableOpacity onPress={() => { setShowAntropoModal(false); setEditingVisitId(null); }} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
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
                      keyboardType="numeric"
                      maxLength={10}
                      placeholder="GG/MM/AAAA"
                      value={antropoForm.dataVisita}
                      onChangeText={(v) => setAntropoForm({ ...antropoForm, dataVisita: formatDateMaskInput(v, antropoForm.dataVisita) })}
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
                {(() => {
                  const dobNow = cur.anagrafica?.data_nascita || cur.piano_dati?.anagrafica?.data_nascita;
                  const decAge = computeDecimalAge(dobNow, antropoForm.dataVisita);
                  return decAge > 5 ? (
                    <Text style={{ fontSize: 11, color: '#0369A1', fontWeight: '600', marginTop: 4 }}>
                      🎂 Età alla visita: <Text style={{ fontWeight: 'bold' }}>{decAge} anni</Text> (da Data di Nascita {dobNow})
                    </Text>
                  ) : (
                    <View style={{ backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FCA5A5', borderRadius: 6, padding: 6, marginTop: 6 }}>
                      <Text style={{ fontSize: 11, color: '#B91C1C', fontWeight: 'bold' }}>
                        ⚠️ Data di nascita mancante in Anagrafica: il calcolo userà 25 anni di default (può alterare % grasso e ossa).
                      </Text>
                    </View>
                  );
                })()}
                <View style={{ marginTop: 8 }}>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#475569', marginBottom: 4 }}>🏃 Profilo Paziente (target & valutazione):</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {[
                      ['sedentario', '🛋️ Sedentario'],
                      ['attivo_moderato', '🚶 Attivo Moderato'],
                      ['attivo_intenso', '🏃 Attivo Intenso'],
                      ['atleta', '🏅 Atleta'],
                    ].map(([val, lbl]) => {
                      const rawCurLvl = antropoForm.livelloAttivita || getDefaultActivityLevel();
                      const normCurLvl = rawCurLvl === 'attivo' ? 'attivo_moderato' : rawCurLvl;
                      const act = normCurLvl === val;
                      return (
                        <TouchableOpacity
                          key={val}
                          onPress={() => setAntropoForm({ ...antropoForm, livelloAttivita: val })}
                          style={{
                            paddingVertical: 5,
                            paddingHorizontal: 9,
                            borderRadius: 7,
                            borderWidth: 1,
                            borderColor: act ? '#15803D' : '#CBD5E1',
                            backgroundColor: act ? '#DCFCE7' : '#FFFFFF',
                          }}
                        >
                          <Text style={{ fontSize: 11, fontWeight: act ? 'bold' : '600', color: act ? '#166534' : '#475569' }}>{lbl}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
                <View style={{ marginTop: 8 }}>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#475569', marginBottom: 4 }}>💧 Stato Idratazione / Glicogeno alla visita:</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {[
                      ['normale', '💧 Normale'],
                      ['disidratato', '🏜️ Disidratato / Scarico'],
                      ['ritenzione', '🌊 Ritenzione / Carico'],
                    ].map(([val, lbl]) => {
                      const act = (antropoForm.statoIdratazione || 'normale') === val;
                      return (
                        <TouchableOpacity
                          key={val}
                          onPress={() => setAntropoForm({ ...antropoForm, statoIdratazione: val })}
                          style={{
                            paddingVertical: 5,
                            paddingHorizontal: 9,
                            borderRadius: 7,
                            borderWidth: 1,
                            borderColor: act ? '#0284C7' : '#CBD5E1',
                            backgroundColor: act ? '#E0F2FE' : '#FFFFFF',
                          }}
                        >
                          <Text style={{ fontSize: 11, fontWeight: act ? 'bold' : '600', color: act ? '#0369A1' : '#475569' }}>{lbl}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {/* Contesto Visita Rapido */}
                <View style={{ marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderColor: '#E2E8F0' }}>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#0369A1', marginBottom: 6 }}>📝 Contesto Visita (compare nel PDF):</Text>
                  <View style={{ marginBottom: 6 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: '600', color: '#475569', marginBottom: 3 }}>😴 Voto Sonno / Stress (1 = pessimo, 5 = ottimo):</Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {[1, 2, 3, 4, 5].map((num) => {
                        const act = Number(antropoForm.stressSonno) === num;
                        return (
                          <TouchableOpacity
                            key={num}
                            onPress={() => setAntropoForm({ ...antropoForm, stressSonno: act ? null : num })}
                            style={{
                              width: 32,
                              height: 28,
                              borderRadius: 6,
                              borderWidth: 1,
                              borderColor: act ? '#7C3AED' : '#CBD5E1',
                              backgroundColor: act ? '#EDE9FE' : '#FFFFFF',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: act ? '#5B21B6' : '#475569' }}>{num}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                  <View style={{ marginBottom: 6 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: '600', color: '#475569', marginBottom: 3 }}>🏋️ Ultimo Allenamento:</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {[
                        ['riposo', '🛋️ Riposo 24h+'],
                        ['ieri', '🏋️ Allenato ieri'],
                        ['oggi', '⚡ Allenato oggi'],
                      ].map(([val, lbl]) => {
                        const act = antropoForm.ultimoAllenamento === val;
                        return (
                          <TouchableOpacity
                            key={val}
                            onPress={() => setAntropoForm({ ...antropoForm, ultimoAllenamento: act ? '' : val })}
                            style={{
                              paddingVertical: 4,
                              paddingHorizontal: 8,
                              borderRadius: 6,
                              borderWidth: 1,
                              borderColor: act ? '#0284C7' : '#CBD5E1',
                              backgroundColor: act ? '#E0F2FE' : '#FFFFFF',
                            }}
                          >
                            <Text style={{ fontSize: 10.5, fontWeight: act ? 'bold' : '600', color: act ? '#0369A1' : '#475569' }}>{lbl}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                  <View style={{ marginBottom: String(cur.anagrafica?.sesso || cur.piano_dati?.anagrafica?.sesso || 'M').toUpperCase() === 'F' ? 6 : 0 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: '600', color: '#475569', marginBottom: 3 }}>🍽️ Stato Alimentare alla visita:</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {[
                        ['digiuno', '🌅 Digiuno'],
                        ['normale', '🍽️ Normale'],
                        ['post_pasto', '🍲 Post-pasto'],
                      ].map(([val, lbl]) => {
                        const act = antropoForm.statoAlimentare === val;
                        return (
                          <TouchableOpacity
                            key={val}
                            onPress={() => setAntropoForm({ ...antropoForm, statoAlimentare: act ? '' : val })}
                            style={{
                              paddingVertical: 4,
                              paddingHorizontal: 8,
                              borderRadius: 6,
                              borderWidth: 1,
                              borderColor: act ? '#0284C7' : '#CBD5E1',
                              backgroundColor: act ? '#E0F2FE' : '#FFFFFF',
                            }}
                          >
                            <Text style={{ fontSize: 10.5, fontWeight: act ? 'bold' : '600', color: act ? '#0369A1' : '#475569' }}>{lbl}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                  {String(cur.anagrafica?.sesso || cur.piano_dati?.anagrafica?.sesso || 'M').toUpperCase() === 'F' ? (
                    <View>
                      <Text style={{ fontSize: 10.5, fontWeight: '600', color: '#475569', marginBottom: 3 }}>🌸 Fase del Ciclo:</Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {[
                          ['normale', 'Normale'],
                          ['ovulazione', 'Ovulazione'],
                          ['premestruale', 'Premestruale'],
                          ['ciclo', 'Ciclo'],
                        ].map(([val, lbl]) => {
                          const act = antropoForm.faseCiclo === val;
                          return (
                            <TouchableOpacity
                              key={val}
                              onPress={() => setAntropoForm({ ...antropoForm, faseCiclo: act ? '' : val })}
                              style={{
                                paddingVertical: 4,
                                paddingHorizontal: 8,
                                borderRadius: 6,
                                borderWidth: 1,
                                borderColor: act ? '#DB2777' : '#CBD5E1',
                                backgroundColor: act ? '#FCE7F3' : '#FFFFFF',
                              }}
                            >
                              <Text style={{ fontSize: 10.5, fontWeight: act ? 'bold' : '600', color: act ? '#9D174D' : '#475569' }}>{lbl}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  ) : null}
                </View>

                {/* Obiettivi Personalizzati */}
                <View style={{ marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderColor: '#E2E8F0' }}>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#15803D', marginBottom: 4 }}>🎯 Obiettivi Personalizzati (opzionale — compare nel PDF):</Text>
                  <View style={s.row}>
                    <View style={{ flex: 1, marginRight: 6 }}>
                      <Text style={{ fontSize: 10.5, fontWeight: '600', color: '#475569' }}>% Grasso Target:</Text>
                      <TextInput
                        style={s.tInp}
                        keyboardType="numeric"
                        placeholder={
                          (antropoForm.livelloAttivita || getDefaultActivityLevel()) === 'atleta'
                            ? (String(cur.anagrafica?.sesso || cur.piano_dati?.anagrafica?.sesso || 'M').toUpperCase() === 'F' ? 'default 13%' : 'default 7%')
                            : 'automatico'
                        }
                        value={String(antropoForm.obiettivoFatPct || '')}
                        onChangeText={(v) => setAntropoForm({ ...antropoForm, obiettivoFatPct: v })}
                      />
                    </View>
                    <View style={{ flex: 1, marginLeft: 6 }}>
                      <Text style={{ fontSize: 10.5, fontWeight: '600', color: '#475569' }}>Peso Target (kg):</Text>
                      <TextInput
                        style={s.tInp}
                        keyboardType="numeric"
                        placeholder="automatico"
                        value={String(antropoForm.obiettivoPesoKg || '')}
                        onChangeText={(v) => setAntropoForm({ ...antropoForm, obiettivoPesoKg: v })}
                      />
                    </View>
                  </View>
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
                <View style={[s.rowBet, { alignItems: 'center', marginTop: 2 }]}>
                  <Text style={{ fontSize: 11.5, color: '#475569', flex: 1 }}>
                    📍 Repere coscia mediana {Boolean(getLastVisitData()?.cosciaMedianaRepere) ? <Text style={{ color: '#0284C7', fontSize: 11 }}>(prec: {getLastVisitData()?.cosciaMedianaRepere})</Text> : null}
                  </Text>
                  <TextInput
                    style={[s.inp, { width: 140, height: 34, paddingVertical: 0, fontSize: 11.5 }]}
                    placeholder="es. 18 cm da rotula"
                    value={String(antropoForm.cosciaMedianaRepere || '')}
                    onChangeText={(v) => setAntropoForm({ ...antropoForm, cosciaMedianaRepere: v })}
                  />
                </View>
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
                  {antropoPreview.targetConsigliati?.pesoTargetKg ? (
                    <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 6, padding: 6, marginBottom: 6 }}>
                      <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#166534' }}>
                        🎯 {antropoPreview.targetConsigliati.isCustom ? 'Obiettivo Personalizzato' : 'Obiettivo Profilo'}: {antropoPreview.targetConsigliati.pesoTargetKg} kg • {antropoPreview.targetConsigliati.fatPct}% grasso (Grasso {antropoPreview.targetConsigliati.deltaFatKg >= 0 ? '+' : ''}{antropoPreview.targetConsigliati.deltaFatKg} kg, Magra {antropoPreview.targetConsigliati.deltaMuscKg >= 0 ? '+' : ''}{antropoPreview.targetConsigliati.deltaMuscKg} kg)
                      </Text>
                    </View>
                  ) : null}

                  {(() => {
                    const compVisit = editingVisitId ? getPrevVisitFor(editingVisitId, antropoForm.dataVisita) : lastVisit;
                    const prevR = compVisit?.risultati;
                    if (!prevR) return null;
                    const fmtD = (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}`;
                    const dPeso = safeNum(antropoPreview.peso) - safeNum(prevR.peso);
                    const dMusc = safeNum(antropoPreview.muscolo?.kg) - safeNum(prevR.muscolo?.kg);
                    const dFat = safeNum(antropoPreview.grasso?.kg) - safeNum(prevR.grasso?.kg);
                    const dAltro = safeNum(antropoPreview.altro?.kg) - safeNum(prevR.altro?.kg);

                    const lastInp = extractVisitFormData(compVisit) || {};
                    const dMed = safeNum(antropoForm.cosciaMediana) > 0 && safeNum(lastInp.cosciaMediana) > 0
                      ? safeNum(antropoForm.cosciaMediana) - safeNum(lastInp.cosciaMediana)
                      : 0;
                    const dRad = safeNum(antropoForm.cosciaRadice) > 0 && safeNum(lastInp.cosciaRadice) > 0
                      ? safeNum(antropoForm.cosciaRadice) - safeNum(lastInp.cosciaRadice)
                      : 0;
                    const dBra = safeNum(antropoForm.braccio) > 0 && safeNum(lastInp.braccio) > 0
                      ? safeNum(antropoForm.braccio) - safeNum(lastInp.braccio)
                      : 0;
                    const dGom = safeNum(antropoForm.gomito) > 0 && safeNum(lastInp.gomito) > 0
                      ? safeNum(antropoForm.gomito) - safeNum(lastInp.gomito)
                      : 0;
                    const dGin = safeNum(antropoForm.ginocchio) > 0 && safeNum(lastInp.ginocchio) > 0
                      ? safeNum(antropoForm.ginocchio) - safeNum(lastInp.ginocchio)
                      : 0;

                    const warnings = [];
                    const curMed = safeNum(antropoForm.cosciaMediana);
                    const curRad = safeNum(antropoForm.cosciaRadice);
                    if (curMed > 0 && curRad > 0 && curMed > curRad) {
                      warnings.push(`Coscia Mediana (${curMed} cm) maggiore di Coscia Radice (${curRad} cm): verifica di non aver invertito le misure o preso la mediana troppo in alto.`);
                    }
                    if (Math.abs(dMed) >= 1.5) {
                      const repNote = lastInp.cosciaMedianaRepere ? ` (repere prec: ${lastInp.cosciaMedianaRepere})` : '';
                      warnings.push(`Coscia Mediana ${fmtD(dMed)} cm rispetto al controllo precedente${repNote}: verifica di averla presa allo stesso punto.`);
                    }
                    if (Math.abs(dRad) >= 2.0) {
                      warnings.push(`Coscia Radice ${fmtD(dRad)} cm rispetto al controllo precedente: verifica la misura.`);
                    }
                    if (Math.abs(dBra) >= 1.5) {
                      warnings.push(`Braccio ${fmtD(dBra)} cm rispetto al controllo precedente: verifica la misura.`);
                    }
                    if (Math.abs(dGom) >= 0.3 || Math.abs(dGin) >= 0.3) {
                      warnings.push(`Diametro osseo (gomito/ginocchio) variato rispetto al controllo precedente: i diametri influenzano il calcolo del muscolo.`);
                    }
                    if (Math.abs(dAltro) >= 1.5) {
                      warnings.push(`Oscillazione elevata su Liquidi/Altro (${fmtD(dAltro)} kg): ricontrolla circonferenze, pliche o stato di idratazione.`);
                    }
                    const isLikelyHydrationShift = Math.abs(dAltro) >= 0.8 && Math.abs(dFat) < 0.5;

                    return (
                      <View style={{ marginBottom: 6 }}>
                        <View style={{ backgroundColor: '#EFF6FF', borderRadius: 6, padding: 7, marginBottom: warnings.length > 0 ? 6 : 0 }}>
                          <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#1E40AF', marginBottom: 2 }}>
                            📈 Delta vs visita precedente ({compVisit.data || '-'}):
                          </Text>
                          <Text style={{ fontSize: 11, color: '#1E3A8A' }}>
                            Peso {fmtD(dPeso)} kg • Muscolo {fmtD(dMusc)} kg • Grasso {fmtD(dFat)} kg • Liquidi/Altro {fmtD(dAltro)} kg
                          </Text>
                          {isLikelyHydrationShift ? (
                            <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#0369A1', marginTop: 3 }}>
                              💧 Probabile variazione idrica / glicogeno ({fmtD(dAltro)} kg su Liquidi/Altro a grasso stabile).
                            </Text>
                          ) : null}
                        </View>
                        {warnings.length > 0 ? (
                          <View style={{ backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#F59E0B', borderRadius: 6, padding: 8 }}>
                            <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#B45309', marginBottom: 3 }}>
                              ⚠️ Controllo Qualità Misure (prima di salvare):
                            </Text>
                            {warnings.map((w, wi) => (
                              <Text key={wi} style={{ fontSize: 11, color: '#92400E', marginBottom: wi < warnings.length - 1 ? 2 : 0 }}>
                                • {w}
                              </Text>
                            ))}
                          </View>
                        ) : null}
                      </View>
                    );
                  })()}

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
                <Text style={[s.btnTxt, { color: '#FFFFFF', fontSize: 15 }]}>
                  {editingVisitId ? '💾 Salva Modifiche Visita' : '💾 Salva Visita nello Storico'}
                </Text>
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

      {/* ─── MODAL COPIA SELETTIVA ALLENAMENTI FITNESS DA ALTRO PAZIENTE ──── */}
      <Modal
        visible={showFitCopyModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowFitCopyModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.72)', justifyContent: 'center', alignItems: 'center', padding: 14 }}>
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 14,
              padding: 16,
              width: '100%',
              maxWidth: 620,
              maxHeight: '90%',
              borderWidth: 1,
              borderColor: '#CBD5E1',
            }}
          >
            <View style={[s.rowBet, { borderBottomWidth: 1, borderColor: '#E2E8F0', paddingBottom: 10, marginBottom: 10 }]}>
              <Text style={{ fontSize: 15, fontWeight: 'bold', color: '#0F172A', flex: 1 }}>
                📥 Copia Allenamenti Fitness da altro Paziente
              </Text>
              <TouchableOpacity onPress={() => setShowFitCopyModal(false)} style={{ paddingHorizontal: 6, paddingVertical: 2 }}>
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#64748B' }}>✕</Text>
              </TouchableOpacity>
            </View>

            {(() => {
              const destPeso = safeNum(cur?.peso_visita) || 70;
              const destBmr = safeNum(cur?.piano_dati?.bmr_base) || 1500;
              const destLaf = safeNum(cur?.piano_dati?.coeff_laf) || 1.2;
              const existingCount = (cur?.piano_dati?.workouts_fitness || []).length;
              const q = fitCopySearch.trim().toLowerCase();
              const filteredSources = fitnessCopySources.filter((p) => {
                if (!q) return true;
                const full = `${p.anagrafica?.nome || ''} ${p.anagrafica?.cognome || ''} ${p.codice || ''}`.toLowerCase();
                return full.includes(q);
              });
              const srcPatient = fitnessCopySources.find(
                (p) => String(p.codice || '').trim().toUpperCase() === String(fitCopySourceCode || '').trim().toUpperCase()
              );
              const srcWorkouts = Array.isArray(srcPatient?.piano_dati?.workouts_fitness) ? srcPatient.piano_dati.workouts_fitness : [];
              const wouldExceedAppend = fitCopyMode === 'append' && existingCount + fitCopySelectedIdxs.length > 10;

              return (
                <ScrollView style={{ maxHeight: 520 }} nestedScrollEnabled>
                  <View style={{ backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#BAE6FD', borderRadius: 8, padding: 9, marginBottom: 10 }}>
                    <Text style={{ fontSize: 11.5, color: '#0369A1', fontWeight: 'bold' }}>
                      Ricalcolo automatico su questo paziente: {destPeso} kg • BMR {destBmr} kcal • LAF {destLaf}
                    </Text>
                    <Text style={{ fontSize: 10.5, color: '#475569', marginTop: 2 }}>
                      Mantiene kJ, 1°/2° allenamento, intra, recovery e note; rimette i pasti su Auto e non tocca il giorno di riposo.
                    </Text>
                  </View>

                  {!srcPatient ? (
                    <View>
                      <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155', marginBottom: 6 }}>
                        1. Scegli il paziente Fitness sorgente ({filteredSources.length}):
                      </Text>
                      <TextInput
                        style={[s.inp, { textAlign: 'left', fontSize: 12.5, paddingHorizontal: 10, marginBottom: 8 }]}
                        placeholder="🔍 Cerca per nome, cognome o codice..."
                        value={fitCopySearch}
                        onChangeText={setFitCopySearch}
                      />
                      {filteredSources.length === 0 ? (
                        <Text style={{ fontSize: 12, color: '#64748B', fontStyle: 'italic', paddingVertical: 14, textAlign: 'center' }}>
                          Nessun altro paziente Fitness con allenamenti trovati.
                        </Text>
                      ) : (
                        <View style={{ gap: 6 }}>
                          {filteredSources.map((p) => {
                            const fullName = [p.anagrafica?.nome, p.anagrafica?.cognome].filter(Boolean).join(' ').trim().toUpperCase();
                            const wCount = (p.piano_dati?.workouts_fitness || []).length;
                            return (
                              <TouchableOpacity
                                key={p.codice}
                                onPress={() => {
                                  setFitCopySourceCode(p.codice);
                                  setFitCopySelectedIdxs([]);
                                }}
                                style={{
                                  borderWidth: 1,
                                  borderColor: '#CBD5E1',
                                  borderRadius: 8,
                                  padding: 10,
                                  backgroundColor: '#F8FAFC',
                                  flexDirection: 'row',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                }}
                              >
                                <View style={{ flex: 1, marginRight: 8 }}>
                                  <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>
                                    {fullName || p.codice}
                                  </Text>
                                  <Text style={{ fontSize: 11, color: '#64748B' }}>
                                    🔑 {p.codice} • {p.peso_visita || '?'} kg • {wCount} {wCount === 1 ? 'allenamento' : 'allenamenti'}
                                  </Text>
                                </View>
                                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1D4ED8' }}>Scegli →</Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      )}
                    </View>
                  ) : (
                    <View>
                      <View style={[s.rowBet, { marginBottom: 8 }]}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>
                            Sorgente: {[srcPatient.anagrafica?.nome, srcPatient.anagrafica?.cognome].filter(Boolean).join(' ').trim().toUpperCase() || srcPatient.codice} ({srcPatient.codice})
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => {
                            setFitCopySourceCode(null);
                            setFitCopySelectedIdxs([]);
                          }}
                          style={{ backgroundColor: '#F1F5F9', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}
                        >
                          <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#334155' }}>← Cambia paziente</Text>
                        </TouchableOpacity>
                      </View>

                      <View style={[s.rowBet, { marginBottom: 6 }]}>
                        <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155' }}>
                          2. Spunta gli allenamenti da copiare ({fitCopySelectedIdxs.length}/{srcWorkouts.length}):
                        </Text>
                        <TouchableOpacity
                          onPress={() => {
                            if (fitCopySelectedIdxs.length === srcWorkouts.length) {
                              setFitCopySelectedIdxs([]);
                            } else {
                              setFitCopySelectedIdxs(srcWorkouts.map((_, i) => i));
                            }
                          }}
                        >
                          <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#1D4ED8' }}>
                            {fitCopySelectedIdxs.length === srcWorkouts.length ? 'Deseleziona tutti' : 'Seleziona tutti'}
                          </Text>
                        </TouchableOpacity>
                      </View>

                      <View style={{ gap: 6, marginBottom: 12 }}>
                        {srcWorkouts.map((w, idx) => {
                          const isChecked = fitCopySelectedIdxs.includes(idx);
                          const kj1 = Math.max(0, safeNum(w.kj) || 0);
                          const hasWo2 = Boolean(w.has_wo2);
                          const kj2 = hasWo2 ? Math.max(0, safeNum(w.kj2) || 0) : 0;
                          const totKj = kj1 + kj2;
                          const previewMacros = M.calcAthleteMacrosFromKj({
                            peso: destPeso,
                            bmr: destBmr,
                            coeffLaf: destLaf,
                            kj: totKj,
                          });
                          return (
                            <TouchableOpacity
                              key={w.id || `src_w_${idx}`}
                              onPress={() => {
                                setFitCopySelectedIdxs((prev) =>
                                  prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]
                                );
                              }}
                              style={{
                                borderWidth: 1.5,
                                borderColor: isChecked ? '#2563EB' : '#CBD5E1',
                                backgroundColor: isChecked ? '#EFF6FF' : '#FFFFFF',
                                borderRadius: 8,
                                padding: 9,
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 10,
                              }}
                            >
                              <View
                                style={{
                                  width: 20,
                                  height: 20,
                                  borderRadius: 5,
                                  borderWidth: 1.5,
                                  borderColor: isChecked ? '#2563EB' : '#94A3B8',
                                  backgroundColor: isChecked ? '#2563EB' : '#FFFFFF',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                {isChecked ? <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: 'bold' }}>✓</Text> : null}
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>
                                  {w.nome || `Allenamento ${idx + 1}`}
                                  {hasWo2 ? ' (Doppio WO)' : ''}
                                </Text>
                                <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                                  ⚡ {hasWo2 ? `${kj1} + ${kj2} = ${totKj} kJ` : `${kj1} kJ`} → Nuovi target: {previewMacros.p}g P • {previewMacros.c}g C • {previewMacros.f}g G ({previewMacros.kcalGiorno} kcal)
                                </Text>
                              </View>
                            </TouchableOpacity>
                          );
                        })}
                      </View>

                      <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155', marginBottom: 6 }}>
                        3. Modalità di inserimento (attuali in scheda: {existingCount}/10):
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                        <TouchableOpacity
                          onPress={() => setFitCopyMode('append')}
                          style={{
                            flex: 1,
                            paddingVertical: 8,
                            paddingHorizontal: 10,
                            borderRadius: 8,
                            borderWidth: 1.5,
                            borderColor: fitCopyMode === 'append' ? '#16A34A' : '#CBD5E1',
                            backgroundColor: fitCopyMode === 'append' ? '#DCFCE7' : '#F8FAFC',
                            alignItems: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: fitCopyMode === 'append' ? '#166534' : '#475569' }}>
                            ➕ Aggiungi ai presenti
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => setFitCopyMode('replace')}
                          style={{
                            flex: 1,
                            paddingVertical: 8,
                            paddingHorizontal: 10,
                            borderRadius: 8,
                            borderWidth: 1.5,
                            borderColor: fitCopyMode === 'replace' ? '#DC2626' : '#CBD5E1',
                            backgroundColor: fitCopyMode === 'replace' ? '#FEE2E2' : '#F8FAFC',
                            alignItems: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: fitCopyMode === 'replace' ? '#991B1B' : '#475569' }}>
                            🔄 Sostituisci gli attuali
                          </Text>
                        </TouchableOpacity>
                      </View>

                      {wouldExceedAppend ? (
                        <View style={{ backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FCA5A5', borderRadius: 8, padding: 8, marginBottom: 10 }}>
                          <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#B91C1C' }}>
                            ⚠️ Hai già {existingCount} allenamenti e ne hai selezionati {fitCopySelectedIdxs.length} (massimo 10). Deseleziona qualcosa o scegli «Sostituisci gli attuali».
                          </Text>
                        </View>
                      ) : null}

                      <TouchableOpacity
                        disabled={fitCopySelectedIdxs.length === 0 || wouldExceedAppend}
                        onPress={handleConfirmFitCopy}
                        style={{
                          backgroundColor: fitCopySelectedIdxs.length === 0 || wouldExceedAppend ? '#CBD5E1' : '#1D4ED8',
                          paddingVertical: 11,
                          borderRadius: 9,
                          alignItems: 'center',
                        }}
                      >
                        <Text style={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: 13 }}>
                          {fitCopyMode === 'replace'
                            ? `📥 Sostituisci con ${fitCopySelectedIdxs.length} allenamenti`
                            : `📥 Aggiungi ${fitCopySelectedIdxs.length} allenamenti`}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </ScrollView>
              );
            })()}
          </View>
        </View>
      </Modal>

    </View>
  );
}
