import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Text, View, TextInput, TouchableOpacity, ScrollView, Linking, Alert, Platform } from 'react-native';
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
import { LIME_DARK, LIME_TEXT, LIME_SOFT, DOC_SUPP_STORAGE_KEY, safeNum, formatDateMaskInput, PROFILI_LIST } from './admin_helpers';
import AdminDayCard from './admin_day_card';
import AdminAntropoModal from './admin_antropo_modal';
import { AdminComparisonModal, AdminFitCopyModal } from './admin_extra_modals';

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
  onIntervalsStateChange = null,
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
  const [ivReportOpen, setIvReportOpen] = useState(false);
  const ivSessionKeyRef = useRef('');
  const ivConfigKeyRef = useRef('');

  useEffect(() => {
    onIntervalsStateChange?.({
      athleteId: String(ivAthleteId || '').trim(),
      alertEnabled: ivAlertEnabled !== false,
    });
  }, [ivAthleteId, ivAlertEnabled]);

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
    const patientId = String(cur?.patient_id || cur?.piano_dati?.patient_id || '').trim();
    const m = cur?.metodo || cur?.piano_dati?.metodo || 'BENESSERE';

    const curNome = String(cur?.anagrafica?.nome || '').trim().toLowerCase();
    const curCognome = String(cur?.anagrafica?.cognome || '').trim().toLowerCase();
    const siblingSet = new Set();
    (Array.isArray(linkedPlans) ? linkedPlans : []).forEach((lp) => {
      const c = String(lp?.codice || '').trim().toUpperCase();
      if (c && c !== code) siblingSet.add(c);
    });
    (Array.isArray(allPatients) ? allPatients : []).forEach((ap) => {
      const c = String(ap?.codice || '').trim().toUpperCase();
      if (!c || c === code) return;
      const samePid = Boolean(patientId && ap?.patient_id && String(ap.patient_id).trim() === patientId);
      const apN = String(ap?.anagrafica?.nome || '').trim().toLowerCase();
      const apC = String(ap?.anagrafica?.cognome || '').trim().toLowerCase();
      const sameName = Boolean(curNome && curCognome && apN === curNome && apC === curCognome);
      if (samePid || sameName) siblingSet.add(c);
    });
    const siblingCodes = Array.from(siblingSet);

    const sessionKey = isNew
      ? `NEW|${patientId || cur?._initialCodice || 'NEW'}`
      : `EDIT|${code}`;
    const isSameSession = ivSessionKeyRef.current === sessionKey;
    if (!isSameSession) {
      ivSessionKeyRef.current = sessionKey;
      ivConfigKeyRef.current = '';
      setIvAthleteId('');
      setIvAlertEnabled(true);
      setIvReports([]);
      setIvReportOpen(false);
      setStravaDocSummary(null);
      setAthNumDays(String(cur?.piano_dati?.giorni_atleta?.length || 5));
      setAthStartDate(cur?.piano_dati?.data_inizio ? M.formatDateDMY(cur.piano_dati.data_inizio) : M.formatDateDMY(new Date()));
    }

    if (m === 'ATLETA') {
      const configKey = `${sessionKey}|${siblingCodes.join(',')}`;
      if (ivConfigKeyRef.current !== configKey) {
        ivConfigKeyRef.current = configKey;
        if ((code && !isNew) || patientId || siblingCodes.length > 0) {
          getIntervalsConfig(isNew ? '' : code, patientId, siblingCodes).then((cfg) => {
            if (cfg?.intervals_athlete_id) {
              setIvAthleteId((prev) => (isSameSession && prev.trim() ? prev : (cfg.intervals_athlete_id || '')));
              setIvAlertEnabled(cfg.intervals_alert_enabled !== false);
            }
          }).catch(() => {});
        }
      }
      if (code && !isNew) {
        getIntervalsReports({ codice: code, limit: 14 }).then((rows) => {
          setIvReports(Array.isArray(rows) ? rows : []);
        }).catch(() => {});
      }
    }
    if (m === 'FITNESS' && !isNew && code && (cur.allow_strava_amatore || cur.piano_dati?.allow_strava_amatore)) {
      getPatientStravaDoctorSummary(code).then((res) => {
        setStravaDocSummary(res || null);
      }).catch(() => {});
    }
  }, [cur?.codice, cur?.patient_id, cur?.piano_dati?.patient_id, cur?.anagrafica?.nome, cur?.anagrafica?.cognome, cur?.metodo, cur?.piano_dati?.metodo, isNew, cur?.allow_strava_amatore, cur?.piano_dati?.allow_strava_amatore]);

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
    const applyImportedMatchToDay = (prevState, baseDay, match) => {
      const rawKj1 = Math.round(Number(match.kj) || 0);
      const kjStr = match.wo1IsGym
        ? (rawKj1 > 0 ? String(rawKj1) : (safeNum(baseDay.kj) > 0 ? String(baseDay.kj) : '400'))
        : String(rawKj1);
      const wTitle = match.workoutTitle || (Array.isArray(match.titles) ? match.titles.join(', ') : '');
      const titlesList = Array.isArray(match.titles) ? match.titles.map((x) => String(x || '').trim()).filter(Boolean) : [];
      const wo2TitleClean = String(match.wo2Title || '').trim();
      const wo1TitleClean = match.wo1IsGym && !match.hasWo2
        ? String(match.wo1GymTitle || titlesList[0] || wTitle || '').trim()
        : (titlesList.find((t) => !wo2TitleClean || t !== wo2TitleClean) || String(match.workoutTitle || '').trim());
      let mergedDay = {
        ...baseDay,
        ...(wo1TitleClean ? { wo1_nome: baseDay.wo1_nome ? baseDay.wo1_nome : wo1TitleClean } : {}),
        ...(wTitle ? { nota_giorno: baseDay.nota_giorno ? baseDay.nota_giorno : wTitle } : {}),
      };
      let nextKj2 = mergedDay.kj2 ?? '0';
      if (match.hasWo2) {
        const rawKj2 = Math.round(Number(match.kj2) || 0);
        nextKj2 = rawKj2 > 0
          ? String(rawKj2)
          : (mergedDay.has_wo2 && safeNum(mergedDay.kj2) > 0 ? String(mergedDay.kj2) : '400');
        const gymLabel = wo2TitleClean ? `Gel / Maltodestrine (${wo2TitleClean})` : 'Gel / Maltodestrine (2° WO)';
        const rec2Label = wo2TitleClean ? `Recovery Shake (${wo2TitleClean})` : 'Recovery Shake (2° WO)';
        mergedDay = {
          ...mergedDay,
          has_wo2: true,
          ...(wo2TitleClean ? { wo2_nome: baseDay.wo2_nome ? baseDay.wo2_nome : wo2TitleClean } : {}),
          kj2: nextKj2,
          intra2: { ore: '1', gh_carbo: '45', nome: gymLabel },
          recovery2:
            mergedDay.recovery2 && (safeNum(mergedDay.recovery2.p) > 0 || safeNum(mergedDay.recovery2.c) > 0 || safeNum(mergedDay.recovery2.f) > 0)
              ? mergedDay.recovery2
              : { nome: rec2Label, p: '25', c: '30', f: '2' },
        };
      }
      const recalculated = recalcDayWithState(prevState, mergedDay, kjStr, nextKj2);
      if (match.wo1IsGym && !match.hasWo2) {
        const gym1Label = match.wo1GymTitle ? `Gel / Maltodestrine (${match.wo1GymTitle})` : 'Gel / Maltodestrine (Gym)';
        const hasExistingRec1 =
          baseDay.recovery &&
          (safeNum(baseDay.recovery.p) > 0 || safeNum(baseDay.recovery.c) > 0 || safeNum(baseDay.recovery.f) > 0);
        return {
          ...recalculated,
          has_wo2: false,
          wo1_nome: baseDay.wo1_nome || match.wo1GymTitle || 'Palestra',
          intra: { ore: '1', gh_carbo: '45', nome: gym1Label },
          recovery: hasExistingRec1
            ? baseDay.recovery
            : { nome: 'Recovery Shake', p: '25', c: '30', f: '2' },
        };
      }
      return recalculated;
    };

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
          const baseDay = {
            id: `ath_imp_${i + 1}_${Date.now()}`,
            data: dateStr,
            nome: d.dayName || `Giorno ${i + 1}`,
            kj: String(Math.round(Number(d.kj) || 0)),
            intra: { ore: '0', gh_carbo: '60', nome: 'Maltodestrine / Gel' },
            recovery: { p: '0', c: '0', f: '0', nome: '' },
            nota_giorno: d.workoutTitle || (Array.isArray(d.titles) ? d.titles.join(', ') : '') || '',
            mostra_nota_giorno: true,
            pasti_custom: {},
          };
          return applyImportedMatchToDay(prev, baseDay, d);
        });
      } else {
        let baseDays = existing;
        if (!hasSingleDatedItem && extractedDays.length > existing.length) {
          const genBase = M.generateAthleteDates(athStartDate, Math.min(50, extractedDays.length));
          baseDays = [
            ...existing,
            ...genBase.slice(existing.length).map((g, extraIdx) => {
              const prevDay = existing[existing.length - 1];
              if (prevDay?.data) {
                const baseD = M.parseDMY(prevDay.data);
                baseD.setDate(baseD.getDate() + extraIdx + 1);
                return { ...g, data: M.formatDateDMY(baseD), nome: M.formatItalianDayLabel(baseD) };
              }
              return g;
            }),
          ];
        }
        updated = baseDays.map((g, idx) => {
          const gDateDMY = M.formatDateDMY(g.data);
          const byDate = extractedDays.find((x) => {
            const rawXd = x.dateDMY || x.date || x.dateIso;
            if (!rawXd) return false;
            const xd = M.formatDateDMY(rawXd);
            return Boolean(xd && gDateDMY && gDateDMY === xd);
          });
          const match = byDate || (hasSingleDatedItem ? null : extractedDays[idx]);
          if (!match) return g;
          return applyImportedMatchToDay(prev, g, match);
        });
      }

      if (updated.length > 0) {
        setAthNumDays(String(updated.length));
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
      const nDays = Math.max(1, Math.min(50, parseInt(athNumDays, 10) || (cur.piano_dati?.giorni_atleta || []).length || 7));
      const sDate = cur.piano_dati?.giorni_atleta?.[0]?.data || athStartDate;
      const res = await importIntervalsWeek({
        athleteId: ivAthleteId.trim(),
        startDate: sDate,
        numDays: nDays,
      });
      if (!res?.days || res.days.length === 0) {
        throw new Error('Nessun giorno restituito da Intervals.icu.');
      }
      if (typeof console !== 'undefined' && console.info) {
        console.info('[Intervals import_week]', res.syncVersion || 'legacy', res.days);
      }
      applyExtractedDaysToAthlete(res.days, 'Importato da Intervals.icu');
      const unstruct = res.days.filter((d) => d.hasUnstructured && d.kj === 0).length;
      const staleVersionWarn = !res.syncVersion
        ? ' ⚠️ Nota: su Supabase è ancora attiva la vecchia Edge Function intervals-sync (serve Deploy su Supabase).'
        : '';
      setIvMsg(
        unstruct > 0
          ? `✅ kJ importati! Nota: ${unstruct} allenamenti su Intervals non hanno target potenza strutturati (0 kJ stimati).${staleVersionWarn}`
          : `✅ Settimana kJ importata da Intervals.icu! Premi Salva in fondo alla scheda.${staleVersionWarn}`,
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
      setIvReportOpen(true);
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
    const clampedDays = Math.max(1, Math.min(50, parseInt(athNumDays, 10) || 5));
    setAthNumDays(String(clampedDays));
    const generated = M.generateAthleteDates(athStartDate, clampedDays);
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
      wo1_nome: src.wo1_nome || '',
      wo2_nome: src.wo2_nome || '',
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

  // Card unificata di compilazione (estratta in admin_day_card.js)
  const renderAthleteStyleDayCard = (cardProps) => (
    <AdminDayCard
      key={cardProps.collapseKey}
      {...cardProps}
      cur={cur}
      startWeight={startWeight}
      openMealCustomDayIdx={openMealCustomDayIdx}
      setOpenMealCustomDayIdx={setOpenMealCustomDayIdx}
      collapsedAthleteDays={collapsedAthleteDays}
      setCollapsedAthleteDays={setCollapsedAthleteDays}
      dupSourceIdx={dupSourceIdx}
      setDupSourceIdx={setDupSourceIdx}
      getWorkoutEffectiveMacros={getWorkoutEffectiveMacros}
      handleUpdTargetDay={handleUpdTargetDay}
      handleUpdTargetKj={handleUpdTargetKj}
      handleUpdTargetNested={handleUpdTargetNested}
      handleToggleTargetSecondWorkout={handleToggleTargetSecondWorkout}
      handleApplyTargetRecoveryPreset={handleApplyTargetRecoveryPreset}
      handleResetTargetRecovery={handleResetTargetRecovery}
      handleResetTargetPeriWorkout={handleResetTargetPeriWorkout}
      handleUpdTargetCustomMeal={handleUpdTargetCustomMeal}
      handleResetTargetCustomMeals={handleResetTargetCustomMeals}
      handlePrefillTargetSingleMeal={handlePrefillTargetSingleMeal}
      handleResetTargetSingleMeal={handleResetTargetSingleMeal}
      handlePrefillTargetAllMeals={handlePrefillTargetAllMeals}
      handleCopyParamsToDay={handleCopyParamsToDay}
      handleCopyParamsToAllDays={handleCopyParamsToAllDays}
      handleRecalcFitRestFromBmr={handleRecalcFitRestFromBmr}
    />
  );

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
                  <Text style={s.lbl}>N° Giorni (max 50):</Text>
                  <TextInput
                    style={s.inp}
                    keyboardType="numeric"
                    placeholder="es. 7 (1-50)"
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
                      {ivLoading ? '⏳ Attendi...' : `📥 Importa kJ (${Math.max(1, Math.min(50, parseInt(athNumDays, 10) || (cur.piano_dati?.giorni_atleta || []).length || 7))} gg)`}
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
                    <TouchableOpacity
                      onPress={() => setIvReportOpen((prev) => !prev)}
                      style={s.rowBet}
                    >
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#CBD5E1', flex: 1 }}>
                        📊 Confronto Previsto vs Svolto (ultimi {ivReports.length} allenamenti)
                      </Text>
                      <View style={{ backgroundColor: '#1E293B', borderWidth: 1, borderColor: '#475569', borderRadius: 5, paddingHorizontal: 8, paddingVertical: 3 }}>
                        <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#A3E635' }}>
                          {ivReportOpen ? '▴ Chiudi' : '▾ Apri'}
                        </Text>
                      </View>
                    </TouchableOpacity>
                    {ivReportOpen ? ivReports.map((r) => {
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
                    }) : null}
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
          Object.values(dayLog.consumedRecipes || {}).forEach((rec) => {
            if (rec) {
              consKcal += Number(rec.kcal || 0);
              consC += Number(rec.totC ?? rec.c ?? 0);
              consP += Number(rec.totP ?? rec.p ?? 0);
              consF += Number(rec.totF ?? rec.f ?? 0);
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
                {Array.from(
                  new Set([
                    ...mealsOrder,
                    ...Object.keys(dayLog.consumedRecipes || {}),
                    ...Object.keys(dayLog.diaryEntries || {}),
                  ]),
                ).map((mealKey) => {
                  const entries = dayLog.diaryEntries?.[mealKey] || [];
                  const plateItems = Object.values(dayLog.consumedPlateItems || {}).filter((x) => x && x.meal === mealKey);
                  const recItem = dayLog.consumedRecipes?.[mealKey] || null;
                  if (entries.length === 0 && plateItems.length === 0 && !recItem) return null;
                  const recKcal = recItem ? Math.round(Number(recItem.kcal || 0)) : 0;
                  const recC = recItem ? Math.round(Number(recItem.totC ?? recItem.c ?? 0) * 10) / 10 : 0;
                  const recP = recItem ? Math.round(Number(recItem.totP ?? recItem.p ?? 0) * 10) / 10 : 0;
                  const recF = recItem ? Math.round(Number(recItem.totF ?? recItem.f ?? 0) * 10) / 10 : 0;
                  return (
                    <View key={mealKey} style={{ marginBottom: 8, padding: 8, backgroundColor: '#F8FAFC', borderRadius: 8, borderWidth: 1, borderColor: '#E2E8F0' }}>
                      <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#0F172A', marginBottom: 4 }}>🍽️ {mealKey}</Text>
                      {recItem ? (
                        <Text style={{ fontSize: 11, color: '#0369A1', marginBottom: 2 }}>
                          • 📖 {recItem.title || 'Ricetta'}{recItem.ingredientsLabel ? ` (${recItem.ingredientsLabel})` : ''} — {recKcal} kcal | C {recC}g • P {recP}g • G {recF}g
                        </Text>
                      ) : null}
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

      <AdminAntropoModal
        cur={cur}
        showAntropoModal={showAntropoModal}
        setShowAntropoModal={setShowAntropoModal}
        editingVisitId={editingVisitId}
        setEditingVisitId={setEditingVisitId}
        lastVisit={lastVisit}
        antropoForm={antropoForm}
        setAntropoForm={setAntropoForm}
        antropoPreview={antropoPreview}
        antropoSuccessMsg={antropoSuccessMsg}
        setAntropoSuccessMsg={setAntropoSuccessMsg}
        antropoAiLoading={antropoAiLoading}
        antropoAiRecording={antropoAiRecording}
        antropoAiText={antropoAiText}
        setAntropoAiText={setAntropoAiText}
        antropoAiErr={antropoAiErr}
        antropoAiFeedback={antropoAiFeedback}
        handleToggleAntropoVoice={handleToggleAntropoVoice}
        runAntropoAiExtract={runAntropoAiExtract}
        handlePrefillAllFromLast={handlePrefillAllFromLast}
        handleResetPlicheOnly={handleResetPlicheOnly}
        handleCalcAntropo={handleCalcAntropo}
        handleSaveAntropo={handleSaveAntropo}
        getPrevVisitFor={getPrevVisitFor}
        getLastVisitData={getLastVisitData}
        getDefaultActivityLevel={getDefaultActivityLevel}
        extractVisitFormData={extractVisitFormData}
        computeDecimalAge={computeDecimalAge}
        updPianoRoot={updPianoRoot}
      />

      <AdminComparisonModal
        cur={cur}
        showComparisonModal={showComparisonModal}
        setShowComparisonModal={setShowComparisonModal}
        comparisonData={comparisonData}
        compLang={compLang}
        compEn={compEn}
        handleViewAntropoPdf={handleViewAntropoPdf}
      />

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

      <AdminFitCopyModal
        cur={cur}
        showFitCopyModal={showFitCopyModal}
        setShowFitCopyModal={setShowFitCopyModal}
        fitnessCopySources={fitnessCopySources}
        fitCopySearch={fitCopySearch}
        setFitCopySearch={setFitCopySearch}
        fitCopySourceCode={fitCopySourceCode}
        setFitCopySourceCode={setFitCopySourceCode}
        fitCopySelectedIdxs={fitCopySelectedIdxs}
        setFitCopySelectedIdxs={setFitCopySelectedIdxs}
        fitCopyMode={fitCopyMode}
        setFitCopyMode={setFitCopyMode}
        handleConfirmFitCopy={handleConfirmFitCopy}
      />

    </View>
  );
}
