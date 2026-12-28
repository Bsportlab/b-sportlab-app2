import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { s } from './stile';
import * as M from './motore';
import { calcolaAntropometria, generaCodiceSicuro } from './antropometria';
import { assistiPianoAI, getIntervalsConfig, importIntervalsWeek } from './supabase';

const safeNum = (v) => parseFloat(String(v ?? 0).replace(',', '.')) || 0;

function extractLastAntropo(p) {
  const visits = Array.isArray(p?.visite_antropometriche) ? p.visite_antropometriche : [];
  if (visits.length === 0) return null;
  const last = visits[visits.length - 1];
  const pesoVal = last?.peso || last?.risultati?.peso || p?.peso_visita || '';
  const bmrVal = last?.risultati?.metabolismo?.bmr || last?.risultati?.bmr || '';
  return {
    data: last?.data || '',
    peso: pesoVal ? String(pesoVal) : '',
    bmr: bmrVal ? String(Math.round(safeNum(bmrVal))) : '',
  };
}

function buildCompactDirectory(allPatients = []) {
  const byKey = new Map();
  (allPatients || []).forEach((p) => {
    const key = p.patient_id || p.codice;
    const prev = byKey.get(key);
    const curTs = new Date(p.aggiornato_il || p.created_at || 0).getTime() || 0;
    const prevTs = prev ? (new Date(prev.aggiornato_il || prev.created_at || 0).getTime() || 0) : -1;
    if (!prev || curTs >= prevTs) {
      byKey.set(key, p);
    }
  });
  return Array.from(byKey.values()).map((p) => {
    const lastAnt = extractLastAntropo(p);
    return {
      codice: p.codice,
      nome: p.anagrafica?.nome || '',
      cognome: p.anagrafica?.cognome || '',
      metodo: p.metodo || 'BENESSERE',
      modalita_uso: p.modalita_uso || 'LIBERA',
      lastWeight: lastAnt?.peso || p.peso_visita || '',
      lastBmr: lastAnt?.bmr || p.piano_dati?.bmr_base || '',
    };
  });
}

function buildPatientContext(p, ivAthleteId = '') {
  if (!p) return null;
  const norm = M.normalizePaziente(p);
  const lastAntropo = extractLastAntropo(norm);
  return {
    codice: norm.codice,
    patient_id: norm.patient_id || '',
    anagrafica: {
      nome: norm.anagrafica?.nome || '',
      cognome: norm.anagrafica?.cognome || '',
      sesso: norm.anagrafica?.sesso || 'M',
      altezza: norm.anagrafica?.altezza || '',
      data_nascita: norm.anagrafica?.data_nascita || '',
    },
    peso_visita: norm.peso_visita || '',
    metodo: norm.metodo || 'BENESSERE',
    lingua: norm.piano_dati?.lingua || 'it',
    modalita_uso: norm.modalita_uso || 'LIBERA',
    intolleranze: norm.intolleranze || [],
    bad: norm.piano_dati?.bad || norm.bad || '',
    macro_nascosti: norm.piano_dati?.mostra_macro === false,
    allow_ai_diario: Boolean(norm.allow_ai_diario),
    allow_custom_intra_diario: Boolean(norm.allow_custom_intra_diario),
    allow_self_kj_atleta: Boolean(norm.allow_self_kj_atleta),
    allow_self_fitness_workout: Boolean(norm.allow_self_fitness_workout),
    allow_strava_amatore: Boolean(norm.allow_strava_amatore),
    fitness_reintegro_pct: norm.fitness_reintegro_pct ?? 85,
    passi_target: norm.passi_target ?? 8000,
    integratori: norm.integratori || [],
    note_dottore: norm.note_dottore || '',
    note_private_dottore: norm.note_private_dottore || '',
    target_benessere: norm.piano_dati?.target_benessere || null,
    riposo_fitness: norm.piano_dati?.riposo_fitness || null,
    workouts_fitness: norm.piano_dati?.workouts_fitness || [],
    bmr_base: norm.piano_dati?.bmr_base || '',
    coeff_laf: norm.piano_dati?.coeff_laf || '1.2',
    lastAntropo,
    intervalsConnected: Boolean(String(ivAthleteId || '').trim()),
  };
}

function buildCopyTemplateContext(p) {
  if (!p) return null;
  const norm = M.normalizePaziente(p);
  return {
    codice: norm.codice,
    nome: `${norm.anagrafica?.nome || ''} ${norm.anagrafica?.cognome || ''}`.trim() || norm.codice,
    metodo: norm.metodo || 'BENESSERE',
    lingua: norm.piano_dati?.lingua || 'it',
    modalita_uso: norm.modalita_uso || 'LIBERA',
    intolleranze: norm.intolleranze || [],
    bad: norm.piano_dati?.bad || norm.bad || '',
    macro_nascosti: norm.piano_dati?.mostra_macro === false,
    allow_ai_diario: Boolean(norm.allow_ai_diario),
    allow_custom_intra_diario: Boolean(norm.allow_custom_intra_diario),
    allow_self_kj_atleta: Boolean(norm.allow_self_kj_atleta),
    allow_self_fitness_workout: Boolean(norm.allow_self_fitness_workout),
    allow_strava_amatore: Boolean(norm.allow_strava_amatore),
    fitness_reintegro_pct: norm.fitness_reintegro_pct ?? 85,
    passi_target: norm.passi_target ?? 8000,
    integratori: norm.integratori || [],
  };
}

function mergeDraft(prevDraft, patch) {
  if (!patch || typeof patch !== 'object') return prevDraft || {};
  const next = { ...(prevDraft || {}) };
  Object.keys(patch).forEach((k) => {
    const val = patch[k];
    if (val === undefined || val === null) return;
    if (k === 'target_benessere' || k === 'riposo_fitness') {
      next[k] = { ...(next[k] || {}), ...val };
    } else if (k === 'nuova_rilevazione' && typeof val === 'object') {
      next.nuova_rilevazione = { ...(next.nuova_rilevazione || {}), ...val };
    } else if (k === 'workouts_fitness' && Array.isArray(val) && val.length > 0) {
      next.workouts_fitness = val;
    } else if (k === 'giorni_atleta' && Array.isArray(val) && val.length > 0) {
      next.giorni_atleta = val;
    } else if (k === 'integratori' && Array.isArray(val)) {
      next.integratori = val;
    } else if (k === 'intolleranze' && Array.isArray(val)) {
      next.intolleranze = val;
    } else {
      next[k] = val;
    }
  });
  return next;
}

export default function PlanAssistantModal({
  visible,
  onClose,
  allPatients = [],
  currentPatient = null,
  currentIvAthleteId = '',
  existingCodes = [],
  onApplyToPatient,
}) {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState({});
  const [action, setAction] = useState('unknown');
  const [matchedPatient, setMatchedPatient] = useState(null);
  const [matchedIvId, setMatchedIvId] = useState('');
  const [copyTemplate, setCopyTemplate] = useState(null);
  const [macroProposal, setMacroProposal] = useState(null);
  const [missingFields, setMissingFields] = useState([]);
  const [readyToApply, setReadyToApply] = useState(false);

  const [textInput, setTextInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const audioChunksRef = useRef([]);
  const scrollRef = useRef(null);

  const patientDirectory = useMemo(() => buildCompactDirectory(allPatients), [allPatients]);

  // Reset modal state whenever opened
  useEffect(() => {
    if (!visible) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
      }
      setRecording(false);
      return;
    }
    setErrMsg('');
    setTextInput('');
    setMacroProposal(null);
    setMissingFields([]);
    setReadyToApply(false);
    setCopyTemplate(null);

    if (currentPatient && !currentPatient._isNew && currentPatient.codice) {
      const norm = M.normalizePaziente(currentPatient);
      setMatchedPatient(norm);
      setMatchedIvId(currentIvAthleteId || '');
      setAction('existing_new_plan');
      setDraft({
        nome: norm.anagrafica?.nome || '',
        cognome: norm.anagrafica?.cognome || '',
        sesso: norm.anagrafica?.sesso || 'M',
        altezza: norm.anagrafica?.altezza || '',
        data_nascita: norm.anagrafica?.data_nascita || '',
        peso_visita: norm.peso_visita || '',
        metodo: norm.metodo || 'BENESSERE',
        lingua: norm.piano_dati?.lingua || 'it',
        modalita_uso: norm.modalita_uso || 'LIBERA',
        intolleranze: norm.intolleranze || [],
        bad: norm.piano_dati?.bad || norm.bad || '',
        macro_nascosti: norm.piano_dati?.mostra_macro === false,
        allow_ai_diario: true,
        allow_custom_intra_diario: Boolean(norm.allow_custom_intra_diario),
        allow_self_kj_atleta: Boolean(norm.allow_self_kj_atleta),
        allow_self_fitness_workout: Boolean(norm.allow_self_fitness_workout),
        allow_strava_amatore: Boolean(norm.allow_strava_amatore),
        fitness_reintegro_pct: norm.fitness_reintegro_pct ?? 85,
        passi_target: norm.passi_target ?? 8000,
        note_dottore: norm.note_dottore || '',
        note_private_dottore: norm.note_private_dottore || '',
        integratori: norm.integratori || [],
        bmr_base: norm.piano_dati?.bmr_base || '',
        coeff_laf: norm.piano_dati?.coeff_laf || '1.2',
      });
      const fullName = `${norm.anagrafica?.nome || ''} ${norm.anagrafica?.cognome || ''}`.trim() || norm.codice;
      const lastAnt = extractLastAntropo(norm);
      const antLine = lastAnt?.peso
        ? `\n📊 Ultima rilevazione${lastAnt.data ? ` (${lastAnt.data})` : ''}: ${lastAnt.peso} kg${lastAnt.bmr ? ` • BMR ${lastAnt.bmr} kcal` : ''}.`
        : '';
      const ivLine = currentIvAthleteId ? '\n🔗 Intervals.icu collegato su questo atleta.' : '';
      setMessages([
        {
          role: 'ai',
          text: `Ciao Federico! Sto lavorando sul nuovo piano per **${fullName}** (${norm.codice}).${antLine}${ivLine}\nDetta o scrivi cosa vuoi impostare per il nuovo piano (profilo, macro, kJ, allenamenti, note o modifiche): ti chiederò io tutto ciò che manca.`,
        },
      ]);
    } else {
      setMatchedPatient(null);
      setMatchedIvId('');
      setAction('unknown');
      setDraft({ allow_ai_diario: true });
      setMessages([
        {
          role: 'ai',
          text: 'Ciao Federico! Dimmi pure se vuoi creare un **nuovo utente** o preparare un **nuovo piano per un utente esistente**, poi detta o scrivi tutti i dettagli che hai (dati, profilo, obiettivi/macro, allenamenti, intolleranze, integratori, note). Per tutto quello che non specifichi ti farò domande mirate.',
        },
      ]);
    }
  }, [visible, currentPatient?.codice, currentPatient?._isNew, currentIvAthleteId]);

  useEffect(() => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd?.({ animated: true });
    }, 100);
  }, [messages, loading]);

  const sendTurn = async ({ audioBase64 = '', mimeType = 'audio/webm', text = '' } = {}) => {
    const cleanText = String(text || '').trim();
    if (!audioBase64 && !cleanText) return;
    setLoading(true);
    setErrMsg('');

    const optimisticUserMsg = cleanText || '🎙️ Messaggio vocale inviato...';
    const nextHistoryPreview = [...messages, { role: 'coach', text: optimisticUserMsg }];
    setMessages(nextHistoryPreview);
    if (cleanText) setTextInput('');

    try {
      const res = await assistiPianoAI({
        audioBase64,
        mimeType,
        text: cleanText,
        draft,
        history: messages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
        patientDirectory,
        activePatient: matchedPatient ? buildPatientContext(matchedPatient, matchedIvId) : null,
        copyFromPatient: copyTemplate ? buildCopyTemplateContext(copyTemplate) : null,
        lang: 'it',
      });

      const reply = res?.planReply || {};
      const finalTranscript = reply.transcript || cleanText || '🎙️ Audio trascritto';

      // Replace optimistic voice placeholder with real transcript
      const updatedMsgs = nextHistoryPreview.map((m, i) =>
        i === nextHistoryPreview.length - 1 ? { ...m, text: finalTranscript } : m
      );

      if (reply.action && reply.action !== 'unknown') {
        setAction(reply.action);
      }

      // Resolve matched existing patient if found for the first time
      let activeMatched = matchedPatient;
      let activeIv = matchedIvId;
      if (reply.matchedCodice && (!matchedPatient || matchedPatient.codice !== reply.matchedCodice)) {
        const found = (allPatients || []).find(
          (p) => String(p.codice || '').trim().toUpperCase() === reply.matchedCodice
        );
        if (found) {
          const normFound = M.normalizePaziente(found);
          activeMatched = normFound;
          setMatchedPatient(normFound);
          try {
            const sibCodes = (allPatients || [])
              .filter((p) => {
                if (normFound.patient_id && p.patient_id === normFound.patient_id) return true;
                const fn = String(normFound.anagrafica?.nome || '').trim().toLowerCase();
                const ln = String(normFound.anagrafica?.cognome || '').trim().toLowerCase();
                const pn = String(p.anagrafica?.nome || '').trim().toLowerCase();
                const pl = String(p.anagrafica?.cognome || '').trim().toLowerCase();
                return Boolean(fn && ln && fn === pn && ln === pl);
              })
              .map((p) => p.codice)
              .filter(Boolean);
            const cfg = await getIntervalsConfig(normFound.codice, normFound.patient_id, sibCodes);
            if (cfg?.intervals_athlete_id) {
              activeIv = cfg.intervals_athlete_id;
              setMatchedIvId(cfg.intervals_athlete_id);
            }
          } catch (_) {}
        }
      }

      // Resolve copyFromCodice template (Point 6)
      const rawPatch = (reply.draftPatch && typeof reply.draftPatch === 'object') ? reply.draftPatch : {};
      let nextDraft = mergeDraft(draft, rawPatch);
      if (reply.copyFromCodice) {
        const tpl = (allPatients || []).find(
          (p) => String(p.codice || '').trim().toUpperCase() === reply.copyFromCodice
        );
        if (tpl) {
          setCopyTemplate(tpl);
          const tplCtx = buildCopyTemplateContext(tpl);
          const copyPatch = {
            ...(rawPatch.metodo === undefined ? { metodo: tplCtx.metodo } : {}),
            ...(rawPatch.lingua === undefined ? { lingua: tplCtx.lingua } : {}),
            ...(rawPatch.modalita_uso === undefined ? { modalita_uso: tplCtx.modalita_uso } : {}),
            ...(rawPatch.intolleranze === undefined ? { intolleranze: tplCtx.intolleranze } : {}),
            ...(rawPatch.bad === undefined ? { bad: tplCtx.bad } : {}),
            ...(rawPatch.macro_nascosti === undefined ? { macro_nascosti: tplCtx.macro_nascosti } : {}),
            ...(rawPatch.allow_ai_diario === undefined ? { allow_ai_diario: tplCtx.allow_ai_diario } : {}),
            ...(rawPatch.allow_custom_intra_diario === undefined ? { allow_custom_intra_diario: tplCtx.allow_custom_intra_diario } : {}),
            ...(rawPatch.allow_self_kj_atleta === undefined ? { allow_self_kj_atleta: tplCtx.allow_self_kj_atleta } : {}),
            ...(rawPatch.allow_self_fitness_workout === undefined ? { allow_self_fitness_workout: tplCtx.allow_self_fitness_workout } : {}),
            ...(rawPatch.allow_strava_amatore === undefined ? { allow_strava_amatore: tplCtx.allow_strava_amatore } : {}),
            ...(rawPatch.fitness_reintegro_pct === undefined ? { fitness_reintegro_pct: tplCtx.fitness_reintegro_pct } : {}),
            ...(rawPatch.passi_target === undefined ? { passi_target: tplCtx.passi_target } : {}),
            ...(rawPatch.integratori === undefined ? { integratori: tplCtx.integratori } : {}),
          };
          nextDraft = mergeDraft(nextDraft, copyPatch);
          updatedMsgs.push({
            role: 'system',
            text: `📋 Copiate impostazioni base da ${tplCtx.nome} (${tplCtx.codice}).`,
          });
        }
      }

      // Apply existing patient base fields if newly matched on this turn
      if (activeMatched && (!matchedPatient || matchedPatient.codice !== activeMatched.codice)) {
        nextDraft = {
          nome: nextDraft.nome || activeMatched.anagrafica?.nome || '',
          cognome: nextDraft.cognome || activeMatched.anagrafica?.cognome || '',
          sesso: nextDraft.sesso || activeMatched.anagrafica?.sesso || 'M',
          altezza: nextDraft.altezza || activeMatched.anagrafica?.altezza || '',
          data_nascita: nextDraft.data_nascita || activeMatched.anagrafica?.data_nascita || '',
          peso_visita: nextDraft.peso_visita || activeMatched.peso_visita || '',
          metodo: nextDraft.metodo || activeMatched.metodo || 'BENESSERE',
          lingua: nextDraft.lingua || activeMatched.lingua || 'it',
          modalita_uso: nextDraft.modalita_uso || activeMatched.modalita_uso || 'LIBERA',
          intolleranze: nextDraft.intolleranze ?? (activeMatched.intolleranze || []),
          bad: nextDraft.bad ?? (activeMatched.bad || ''),
          integratori: nextDraft.integratori ?? (activeMatched.integratori || []),
          bmr_base: nextDraft.bmr_base || activeMatched.piano_dati?.bmr_base || '',
          coeff_laf: nextDraft.coeff_laf || activeMatched.piano_dati?.coeff_laf || '1.2',
          ...nextDraft,
        };
      }

      // Point 3: useLastAntropo
      if (reply.useLastAntropo === true && activeMatched) {
        const lastAnt = extractLastAntropo(activeMatched);
        if (lastAnt) {
          if (lastAnt.peso) nextDraft.peso_visita = lastAnt.peso;
          if (lastAnt.bmr && (nextDraft.metodo === 'ATLETA' || activeMatched.metodo === 'ATLETA')) {
            nextDraft.bmr_base = lastAnt.bmr;
          }
        }
      }

      // Point 7: importIntervals
      if (reply.importIntervals === true && activeIv) {
        try {
          const startDate = nextDraft.data_inizio || M.formatDateDMY(new Date());
          const numDays = Math.max(1, Math.min(14, parseInt(nextDraft.num_giorni, 10) || 7));
          const ivRes = await importIntervalsWeek({
            athleteId: activeIv,
            startDate,
            numDays,
          });
          const ivDays = Array.isArray(ivRes?.days) ? ivRes.days : [];
          if (ivDays.length > 0) {
            nextDraft.data_inizio = startDate;
            nextDraft.num_giorni = ivDays.length;
            nextDraft.giorni_atleta = ivDays.map((d, i) => ({
              giorno_idx: i + 1,
              data: d.dateDMY || d.date || d.dateIso || '',
              kj: String(Math.round(Number(d.kj) || 0)),
              note_giorno: d.workoutTitle || (Array.isArray(d.titles) ? d.titles.join(', ') : '') || '',
              intra: Number(d.kj) >= 1500 ? { ore: '2', gh_carbo: '60', nome: 'Maltodestrine / Gel' } : { ore: '0', gh_carbo: '0', nome: '' },
              recovery: Number(d.kj) >= 1500 ? { nome: 'Recovery Shake', p: '30', c: '40', f: '2' } : { nome: '', p: '0', c: '0', f: '0' },
            }));
            updatedMsgs.push({
              role: 'system',
              text: `🔗 Importati ${ivDays.length} giorni da Intervals.icu (${startDate}).`,
            });
          }
        } catch (ivErr) {
          updatedMsgs.push({
            role: 'system',
            text: `⚠️ Impossibile importare da Intervals.icu: ${ivErr?.message || 'errore connessione'}`,
          });
        }
      }

      setDraft(nextDraft);
      setMacroProposal(reply.macroProposal || null);
      setMissingFields(Array.isArray(reply.missingFields) ? reply.missingFields : []);
      setReadyToApply(Boolean(reply.readyToApply));

      updatedMsgs.push({
        role: 'ai',
        text: reply.assistantMessage || 'Ho aggiornato la bozza.',
      });
      setMessages(updatedMsgs);
    } catch (e) {
      setErrMsg(`⚠️ ${e?.message || 'Errore Assistente AI'}`);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleVoice = async () => {
    if (recording) {
      try {
        mediaRecorderRef.current?.stop();
      } catch (_) {}
      return;
    }
    if (
      Platform.OS !== 'web' ||
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof window.MediaRecorder === 'undefined'
    ) {
      setErrMsg('Dettatura microfono disponibile da browser web (usa il campo testo qui sotto).');
      return;
    }
    try {
      setErrMsg('');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      audioChunksRef.current = [];
      const candidateTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/aac', 'audio/ogg'];
      const chosenType = candidateTypes.find((mt) => window.MediaRecorder.isTypeSupported && window.MediaRecorder.isTypeSupported(mt)) || '';
      const recorder = chosenType ? new window.MediaRecorder(stream, { mimeType: chosenType }) : new window.MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        setRecording(false);
        stream.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
        const mimeType = recorder.mimeType || chosenType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        if (blob.size < 400) {
          setErrMsg('Audio troppo breve, riprova.');
          return;
        }
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result || '');
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
          sendTurn({ audioBase64: base64, mimeType });
        };
        reader.readAsDataURL(blob);
      };
      recorder.start();
      setRecording(true);
    } catch (e) {
      setRecording(false);
      setErrMsg('Permesso microfono negato o non disponibile.');
    }
  };

  const handleAcceptMacroProposal = () => {
    if (!macroProposal) return;
    const pStr = String(Math.round(Number(macroProposal.p) || 0));
    const fStr = String(Math.round(Number(macroProposal.f) || 0));
    const cStr = String(Math.round(Number(macroProposal.c) || 0));
    const nextDraft = { ...draft };
    if (macroProposal.appliesTo === 'fitness_rest' || nextDraft.metodo === 'FITNESS') {
      nextDraft.riposo_fitness = { p: pStr, f: fStr, c: cStr };
    } else {
      nextDraft.target_benessere = { p: pStr, f: fStr, c: cStr };
    }
    setDraft(nextDraft);
    setMacroProposal(null);
    sendTurn({
      text: `Confermo i macro proposti (${cStr}g Carbo, ${pStr}g Proteine, ${fStr}g Grassi). Cosa manca ancora?`,
    });
  };

  const buildPatientPayloadAndApply = () => {
    const baseSrc = matchedPatient ? JSON.parse(JSON.stringify(matchedPatient)) : null;
    const isExistingUpdate = action === 'existing_update_card' && Boolean(baseSrc);
    const isExistingNewPlan = (action === 'existing_new_plan' || (!isExistingUpdate && Boolean(baseSrc))) && Boolean(baseSrc);

    const nomeVal = String(draft.nome ?? baseSrc?.anagrafica?.nome ?? '').trim();
    const cognomeVal = String(draft.cognome ?? baseSrc?.anagrafica?.cognome ?? '').trim();

    let nextCode = '';
    let nextPatientId = '';
    if (isExistingUpdate) {
      nextCode = baseSrc.codice;
      nextPatientId = baseSrc.patient_id || '';
    } else if (isExistingNewPlan) {
      nextCode = M.generaNuovoCodicePiano(baseSrc, existingCodes);
      nextPatientId = String(
        baseSrc.patient_id ||
          baseSrc.piano_dati?.patient_id ||
          `PAT_${String(baseSrc.codice || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '')}`
      ).trim();
    } else {
      let candidate = generaCodiceSicuro(nomeVal, cognomeVal);
      while (existingCodes.includes(candidate)) {
        candidate = generaCodiceSicuro(nomeVal, cognomeVal);
      }
      nextCode = candidate;
      nextPatientId = `PAT_${candidate}_${Date.now().toString(36).toUpperCase()}`;
    }

    const metodo = draft.metodo || baseSrc?.metodo || 'BENESSERE';
    const rawPiano = baseSrc?.piano_dati ? JSON.parse(JSON.stringify(baseSrc.piano_dati)) : {};

    // Calcolo eventuale nuova rilevazione antropometrica / plicometrica dettata all'AI
    let updatedVisites = Array.isArray(baseSrc?.visite_antropometriche)
      ? JSON.parse(JSON.stringify(baseSrc.visite_antropometriche))
      : (Array.isArray(rawPiano.visite_antropometriche) ? JSON.parse(JSON.stringify(rawPiano.visite_antropometriche)) : []);
    let haAntropoFlag = Boolean(baseSrc?.ha_antropometria || rawPiano.ha_antropometria || updatedVisites.length > 0);
    let computedFromNewAntropo = null;

    const nr = draft.nuova_rilevazione;
    const hasNewMeasurements = nr && typeof nr === 'object' && Object.values(nr).some((v) => String(v ?? '').trim() !== '');
    if (hasNewMeasurements) {
      const prevVisits = updatedVisites;
      const lastVis = prevVisits.length > 0 ? prevVisits[prevVisits.length - 1] : null;
      const prevInp = lastVis?.input || {};
      const dobRaw = draft.data_nascita ?? baseSrc?.anagrafica?.data_nascita ?? '';
      let calculatedEta = 25;
      if (dobRaw) {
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
      const mergedInput = {
        dataVisita: String(nr.dataVisita || M.formatDateDMY(new Date())),
        peso: String(nr.peso ?? draft.peso_visita ?? baseSrc?.peso_visita ?? '70'),
        altezza: String(nr.altezza ?? draft.altezza ?? baseSrc?.anagrafica?.altezza ?? prevInp.altezza ?? '175'),
        fcr: String(nr.fcr ?? prevInp.fcr ?? '60'),
        tricipite: String(nr.tricipite ?? ''),
        scapola: String(nr.scapola ?? ''),
        torace: String(nr.torace ?? ''),
        addominale: String(nr.addominale ?? ''),
        iliaca: String(nr.iliaca ?? ''),
        coscia: String(nr.coscia ?? ''),
        braccio: String(nr.braccio ?? ''),
        vita: String(nr.vita ?? ''),
        fianchi: String(nr.fianchi ?? ''),
        cosciaRadice: String(nr.cosciaRadice ?? ''),
        cosciaMediana: String(nr.cosciaMediana ?? ''),
        polso: String(nr.polso ?? prevInp.polso ?? ''),
        gomito: String(nr.gomito ?? prevInp.gomito ?? ''),
        ginocchio: String(nr.ginocchio ?? prevInp.ginocchio ?? ''),
        caviglia: String(nr.caviglia ?? prevInp.caviglia ?? ''),
      };
      const antParams = {
        sesso: draft.sesso ?? baseSrc?.anagrafica?.sesso ?? 'M',
        eta: safeEta,
        altezza: safeNum(mergedInput.altezza) || 175,
        peso: safeNum(mergedInput.peso) || 70,
        fcr: safeNum(mergedInput.fcr) || 60,
        tricipite: safeNum(mergedInput.tricipite),
        scapola: safeNum(mergedInput.scapola),
        torace: safeNum(mergedInput.torace),
        addominale: safeNum(mergedInput.addominale),
        iliaca: safeNum(mergedInput.iliaca),
        coscia: safeNum(mergedInput.coscia),
        braccio: safeNum(mergedInput.braccio),
        vita: safeNum(mergedInput.vita),
        fianchi: safeNum(mergedInput.fianchi),
        cosciaRadice: safeNum(mergedInput.cosciaRadice),
        cosciaMediana: safeNum(mergedInput.cosciaMediana),
        polso: safeNum(mergedInput.polso),
        gomito: safeNum(mergedInput.gomito),
        ginocchio: safeNum(mergedInput.ginocchio),
        caviglia: safeNum(mergedInput.caviglia),
        dataVisita: mergedInput.dataVisita,
        pliche: {
          tricipite: safeNum(mergedInput.tricipite),
          sottoscapola: safeNum(mergedInput.scapola),
          scapola: safeNum(mergedInput.scapola),
          torace: safeNum(mergedInput.torace),
          addominale: safeNum(mergedInput.addominale),
          iliaca: safeNum(mergedInput.iliaca),
          coscia: safeNum(mergedInput.coscia),
        },
        circonferenze: {
          braccio: safeNum(mergedInput.braccio),
          vita: safeNum(mergedInput.vita),
          fianchi: safeNum(mergedInput.fianchi),
          coscia_radice: safeNum(mergedInput.cosciaRadice),
          coscia_mediana: safeNum(mergedInput.cosciaMediana),
        },
        diametri: {
          polso: safeNum(mergedInput.polso),
          gomito: safeNum(mergedInput.gomito),
          ginocchio: safeNum(mergedInput.ginocchio),
          caviglia: safeNum(mergedInput.caviglia),
        },
      };
      const prevExistingVisit = updatedVisites.length > 0 ? updatedVisites[updatedVisites.length - 1] : null;
      const draftMetodo = String(draft.metodo || baseSrc?.metodo || 'FITNESS').toUpperCase();
      const defaultActLvl = draftMetodo === 'BENESSERE' ? 'sedentario' : (draftMetodo === 'ATLETA' || draftMetodo === 'KJ' ? 'atleta' : 'attivo_moderato');
      computedFromNewAntropo = calcolaAntropometria({
        ...antParams,
        formulaVersion: 'v3',
        livelloAttivita: nr.livelloAttivita || defaultActLvl,
        prevRisultati: prevExistingVisit?.risultati || null,
      });
      updatedVisites = [
        ...updatedVisites,
        {
          id: `vis_${Date.now()}`,
          data: computedFromNewAntropo.dataVisita,
          timestamp: Date.now(),
          risultati: computedFromNewAntropo,
          input: mergedInput,
        },
      ];
      haAntropoFlag = true;
    }

    const effectivePesoStr = String(
      computedFromNewAntropo?.peso ?? (draft.peso_visita ?? baseSrc?.peso_visita ?? '')
    );
    const effectiveAltezzaStr = String(
      computedFromNewAntropo?.altezza ?? (draft.altezza ?? baseSrc?.anagrafica?.altezza ?? '')
    );
    const pesoNum = safeNum(effectivePesoStr) || 70;

    // Build profile-specific targets
    if (metodo === 'BENESSERE' && draft.target_benessere) {
      rawPiano.target_benessere = {
        p: String(draft.target_benessere.p ?? rawPiano.target_benessere?.p ?? '130'),
        f: String(draft.target_benessere.f ?? rawPiano.target_benessere?.f ?? '55'),
        c: String(draft.target_benessere.c ?? rawPiano.target_benessere?.c ?? '180'),
      };
    }

    if (metodo === 'FITNESS') {
      const restObj = draft.riposo_fitness || rawPiano.riposo_fitness || { p: '135', f: '60', c: '180' };
      const baseP = safeNum(restObj.p) || 135;
      const baseF = safeNum(restObj.f) || 60;
      const baseC = safeNum(restObj.c) || 180;
      rawPiano.riposo_fitness = {
        p: String(baseP),
        f: String(baseF),
        c: String(baseC),
      };
      if (Array.isArray(draft.workouts_fitness) && draft.workouts_fitness.length > 0) {
        rawPiano.workouts_fitness = draft.workouts_fitness.map((w, idx) => {
          const kjNum = safeNum(w.kj) || 0;
          const autoC = kjNum > 0 ? Math.round(baseC + kjNum / 4) : Math.round(baseC + 55);
          const pVal = w.p !== undefined && w.p !== '' ? safeNum(w.p) : baseP;
          const fVal = w.f !== undefined && w.f !== '' ? safeNum(w.f) : baseF;
          const cVal = w.c !== undefined && w.c !== '' ? safeNum(w.c) : autoC;
          return {
            id: `w_${Date.now()}_${idx}`,
            nome: w.nome || `Allenamento ${idx + 1}`,
            kj: kjNum > 0 ? String(Math.round(kjNum)) : '',
            p: String(Math.round(pVal)),
            f: String(Math.round(fVal)),
            c: String(Math.round(cVal)),
            intra: {
              nome: w.intra?.nome || (safeNum(w.intra?.ore) > 0 ? 'Maltodestrine / Gel' : ''),
              ore: String(w.intra?.ore ?? '0'),
              gh_carbo: String(w.intra?.gh_carbo ?? '0'),
            },
            recovery: {
              nome: w.recovery?.nome || ((safeNum(w.recovery?.p) > 0 || safeNum(w.recovery?.c) > 0) ? 'Recovery Shake' : ''),
              p: String(w.recovery?.p ?? '0'),
              c: String(w.recovery?.c ?? '0'),
              f: String(w.recovery?.f ?? '0'),
            },
          };
        });
      }
    }

    if (metodo === 'ATLETA') {
      const bmrVal = String(
        draft.bmr_base ||
        (computedFromNewAntropo?.metabolismo?.bmr ? String(Math.round(computedFromNewAntropo.metabolismo.bmr)) : '') ||
        rawPiano.bmr_base ||
        '1500'
      );
      const lafVal = String(draft.coeff_laf ?? rawPiano.coeff_laf ?? '1.2');
      const startDate = draft.data_inizio || M.formatDateDMY(new Date());
      const numDays = Math.max(1, Math.min(50, parseInt(draft.num_giorni || draft.giorni_atleta?.length || 7, 10) || 7));
      rawPiano.bmr_base = bmrVal;
      rawPiano.coeff_laf = lafVal;
      rawPiano.data_inizio = startDate;
      const generated = M.generateAthleteDates(startDate, numDays);
      const aiDays = Array.isArray(draft.giorni_atleta) ? draft.giorni_atleta : [];
      rawPiano.giorni_atleta = generated.map((g, i) => {
        const matchAi = aiDays.find((ad) => ad.data === g.data || Number(ad.giorno_idx) === i + 1) || aiDays[i] || null;
        const kjNum = matchAi && matchAi.kj !== undefined && matchAi.kj !== '' ? Math.max(0, Math.round(safeNum(matchAi.kj))) : 0;
        const calc = M.calcAthleteMacrosFromKj({
          peso: pesoNum,
          bmr: safeNum(bmrVal) || 1500,
          coeffLaf: safeNum(lafVal) || 1.2,
          kj: kjNum,
        });
        const intraObj = matchAi?.intra
          ? {
              nome: matchAi.intra.nome || 'Maltodestrine / Gel',
              ore: String(matchAi.intra.ore ?? '0'),
              gh_carbo: String(matchAi.intra.gh_carbo ?? '0'),
            }
          : kjNum >= 1500
          ? { nome: 'Maltodestrine / Gel', ore: '2', gh_carbo: '60' }
          : { nome: '', ore: '0', gh_carbo: '0' };
        const recObj = matchAi?.recovery
          ? {
              nome: matchAi.recovery.nome || 'Recovery Shake',
              p: String(matchAi.recovery.p ?? '0'),
              c: String(matchAi.recovery.c ?? '0'),
              f: String(matchAi.recovery.f ?? '0'),
            }
          : kjNum >= 1500
          ? { nome: 'Recovery Shake', p: '30', c: '40', f: '2' }
          : { nome: '', p: '0', c: '0', f: '0' };
        return {
          ...g,
          kj: String(kjNum),
          intra: intraObj,
          recovery: recObj,
          target_macro: {
            p: String(calc.p),
            f: String(calc.f),
            c: String(calc.c),
          },
          note: matchAi?.nota_giorno || '',
        };
      });
    }

    const built = M.normalizePaziente({
      ...(baseSrc || {}),
      codice: nextCode,
      patient_id: nextPatientId,
      attivo: true,
      peso_visita: effectivePesoStr,
      visite_antropometriche: updatedVisites,
      ha_antropometria: haAntropoFlag,
      metodo,
      lingua: draft.lingua ?? baseSrc?.piano_dati?.lingua ?? 'it',
      modalita_uso: draft.modalita_uso ?? baseSrc?.modalita_uso ?? 'LIBERA',
      intolleranze: Array.isArray(draft.intolleranze) ? draft.intolleranze : (baseSrc?.intolleranze || []),
      passi_target: draft.passi_target ?? baseSrc?.passi_target ?? 8000,
      allow_ai_diario: draft.allow_ai_diario !== undefined ? Boolean(draft.allow_ai_diario) : (action === 'existing_update_card' ? Boolean(baseSrc?.allow_ai_diario) : true),
      allow_custom_intra_diario: draft.allow_custom_intra_diario !== undefined ? Boolean(draft.allow_custom_intra_diario) : Boolean(baseSrc?.allow_custom_intra_diario),
      allow_self_kj_atleta: draft.allow_self_kj_atleta !== undefined ? Boolean(draft.allow_self_kj_atleta) : Boolean(baseSrc?.allow_self_kj_atleta),
      allow_self_fitness_workout: draft.allow_self_fitness_workout !== undefined ? Boolean(draft.allow_self_fitness_workout) : Boolean(baseSrc?.allow_self_fitness_workout),
      allow_strava_amatore: draft.allow_strava_amatore !== undefined ? Boolean(draft.allow_strava_amatore) : Boolean(baseSrc?.allow_strava_amatore),
      fitness_reintegro_pct: draft.fitness_reintegro_pct ?? baseSrc?.fitness_reintegro_pct ?? 85,
      note_dottore: draft.note_dottore !== undefined ? String(draft.note_dottore) : (baseSrc?.note_dottore || ''),
      note_private_dottore: draft.note_private_dottore !== undefined ? String(draft.note_private_dottore) : (baseSrc?.note_private_dottore || ''),
      integratori: Array.isArray(draft.integratori) ? draft.integratori : (baseSrc?.integratori || []),
      anagrafica: {
        ...(baseSrc?.anagrafica || {}),
        nome: nomeVal,
        cognome: cognomeVal,
        sesso: draft.sesso ?? baseSrc?.anagrafica?.sesso ?? 'M',
        altezza: effectiveAltezzaStr,
        data_nascita: String(draft.data_nascita ?? baseSrc?.anagrafica?.data_nascita ?? ''),
      },
      piano_dati: {
        ...rawPiano,
        visite_antropometriche: updatedVisites,
        ha_antropometria: haAntropoFlag,
        patient_id: nextPatientId,
        metodo,
        lingua: draft.lingua ?? baseSrc?.piano_dati?.lingua ?? 'it',
        modalita_uso: draft.modalita_uso ?? baseSrc?.modalita_uso ?? 'LIBERA',
        bad: draft.bad !== undefined ? String(draft.bad) : (baseSrc?.piano_dati?.bad || ''),
        mostra_macro: draft.macro_nascosti !== undefined ? !Boolean(draft.macro_nascosti) : (baseSrc?.piano_dati?.mostra_macro !== false),
        allow_ai_diario: draft.allow_ai_diario !== undefined ? Boolean(draft.allow_ai_diario) : (action === 'existing_update_card' ? Boolean(baseSrc?.allow_ai_diario) : true),
        allow_custom_intra_diario: draft.allow_custom_intra_diario !== undefined ? Boolean(draft.allow_custom_intra_diario) : Boolean(baseSrc?.allow_custom_intra_diario),
        allow_self_kj_atleta: draft.allow_self_kj_atleta !== undefined ? Boolean(draft.allow_self_kj_atleta) : Boolean(baseSrc?.allow_self_kj_atleta),
        allow_self_fitness_workout: draft.allow_self_fitness_workout !== undefined ? Boolean(draft.allow_self_fitness_workout) : Boolean(baseSrc?.allow_self_fitness_workout),
        allow_strava_amatore: draft.allow_strava_amatore !== undefined ? Boolean(draft.allow_strava_amatore) : Boolean(baseSrc?.allow_strava_amatore),
        fitness_reintegro_pct: draft.fitness_reintegro_pct ?? baseSrc?.fitness_reintegro_pct ?? 85,
        note_private_dottore: draft.note_private_dottore !== undefined ? String(draft.note_private_dottore) : (baseSrc?.note_private_dottore || ''),
      },
      diario_alimentare: isExistingUpdate ? (baseSrc?.diario_alimentare || {}) : {},
    });

    built._isNew = !isExistingUpdate;
    built._initialCodice = isExistingUpdate ? nextCode : '';
    onApplyToPatient(built, {
      action: isExistingUpdate ? 'existing_update_card' : isExistingNewPlan ? 'existing_new_plan' : 'new_user',
      prevCode: baseSrc?.codice || '',
    });
  };

  const actionLabel = action === 'existing_update_card'
    ? `✏️ Aggiorna Scheda (${matchedPatient?.codice || ''})`
    : action === 'existing_new_plan' || matchedPatient
    ? `📄 Nuovo Piano per ${matchedPatient?.anagrafica?.nome || matchedPatient?.codice || 'Esistente'}`
    : action === 'new_user'
    ? '🆕 Nuovo Utente'
    : '🎙️ In ascolto...';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.75)', justifyContent: 'center', padding: 12 }}>
        <View style={{ backgroundColor: '#FFFFFF', borderRadius: 14, maxHeight: '92%', overflow: 'hidden', flex: 1 }}>
          {/* Header */}
          <View style={{ backgroundColor: '#0F172A', paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={{ color: '#A3E635', fontWeight: '900', fontSize: 15 }}>
                🎙️ Assistente AI Piani
              </Text>
              <Text style={{ color: '#CBD5E1', fontSize: 11, marginTop: 2 }} numberOfLines={1}>
                {actionLabel} {draft.metodo ? `• ${draft.metodo}` : ''}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ paddingHorizontal: 8, paddingVertical: 4, backgroundColor: '#1E293B', borderRadius: 8 }}>
              <Text style={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: 14 }}>✕ Chiudi</Text>
            </TouchableOpacity>
          </View>

          {/* Chat + Draft Scroll */}
          <ScrollView ref={scrollRef} style={{ flex: 1, paddingHorizontal: 12, paddingTop: 10 }} contentContainerStyle={{ paddingBottom: 16 }}>
            {messages.map((m, idx) => {
              const isAi = m.role === 'ai';
              const isSys = m.role === 'system';
              if (isSys) {
                return (
                  <View key={idx} style={{ backgroundColor: '#FEF3C7', borderColor: '#FCD34D', borderWidth: 1, borderRadius: 8, padding: 8, marginBottom: 8 }}>
                    <Text style={{ fontSize: 11.5, color: '#92400E', fontWeight: '700' }}>{m.text}</Text>
                  </View>
                );
              }
              return (
                <View
                  key={idx}
                  style={{
                    alignSelf: isAi ? 'flex-start' : 'flex-end',
                    maxWidth: '90%',
                    backgroundColor: isAi ? '#F1F5F9' : '#0F172A',
                    borderRadius: 12,
                    padding: 10,
                    marginBottom: 8,
                    borderWidth: isAi ? 1 : 0,
                    borderColor: '#CBD5E1',
                  }}
                >
                  <Text style={{ fontSize: 10, fontWeight: 'bold', color: isAi ? '#475569' : '#A3E635', marginBottom: 3 }}>
                    {isAi ? '🤖 Assistente AI' : '🗣️ Tu'}
                  </Text>
                  <Text style={{ fontSize: 12.5, color: isAi ? '#0F172A' : '#FFFFFF', lineHeight: 18 }}>
                    {m.text}
                  </Text>
                </View>
              );
            })}

            {loading ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8 }}>
                <ActivityIndicator size="small" color="#4D7C0F" />
                <Text style={{ fontSize: 12, color: '#475569', fontWeight: '600' }}>Analisi AI in corso...</Text>
              </View>
            ) : null}

            {/* Proposta Macro Assistita (Punto 2) */}
            {macroProposal && (macroProposal.p > 0 || macroProposal.c > 0) ? (
              <View style={{ backgroundColor: '#ECFDF5', borderWidth: 1.5, borderColor: '#10B981', borderRadius: 10, padding: 10, marginVertical: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#065F46' }}>
                  🎯 Proposta Macro AI ({macroProposal.appliesTo === 'fitness_rest' ? 'Fitness Riposo' : 'Benessere'}):
                </Text>
                <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#047857', marginTop: 3 }}>
                  ~{macroProposal.kcal} kcal • C: {macroProposal.c}g | P: {macroProposal.p}g | L: {macroProposal.f}g
                </Text>
                {macroProposal.rationale ? (
                  <Text style={{ fontSize: 11, color: '#065F46', marginTop: 2 }}>{macroProposal.rationale}</Text>
                ) : null}
                <TouchableOpacity
                  onPress={handleAcceptMacroProposal}
                  style={{ backgroundColor: '#16A34A', borderRadius: 8, paddingVertical: 8, alignItems: 'center', marginTop: 8 }}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: 12 }}>✅ Conferma questi Macro</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {/* Anteprima Bozza Live */}
            {Object.keys(draft).length > 0 ? (
              <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginTop: 6 }}>
                <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#334155', marginBottom: 4 }}>
                  📋 BOZZA ATTUALE ({readyToApply ? 'PRONTO' : `${missingFields.length} dettagli mancanti`})
                </Text>
                <Text style={{ fontSize: 11, color: '#0F172A', lineHeight: 16 }}>
                  • Utente: {[draft.nome, draft.cognome].filter(Boolean).join(' ') || '—'} {draft.peso_visita ? `(${draft.peso_visita} kg)` : ''} {draft.altezza ? `• ${draft.altezza} cm` : ''}{'\n'}
                  • Profilo: {draft.metodo || '—'} • Modalità: {draft.modalita_uso || '—'} • Lingua: {(draft.lingua || 'it').toUpperCase()}{'\n'}
                  • Opzioni: AI Diario {draft.allow_ai_diario ? 'ON' : 'OFF'} • Macro {draft.macro_nascosti ? 'Nascosti' : 'Visibili'}
                  {draft.intolleranze?.length ? `\n• Filtri: ${draft.intolleranze.join(', ')}` : ''}
                  {draft.bad ? `\n• Esclusi: ${draft.bad}` : ''}
                  {draft.target_benessere ? `\n• Benessere: C ${draft.target_benessere.c}g / P ${draft.target_benessere.p}g / L ${draft.target_benessere.f}g` : ''}
                  {draft.riposo_fitness ? `\n• Fitness Riposo: C ${draft.riposo_fitness.c}g / P ${draft.riposo_fitness.p}g / L ${draft.riposo_fitness.f}g` : ''}
                  {Array.isArray(draft.workouts_fitness) && draft.workouts_fitness.length > 0 ? `\n• Allenamenti Fitness: ${draft.workouts_fitness.map((w) => `${w.nome}${w.kj ? ` (${w.kj} kJ)` : ''}`).join(', ')}` : ''}
                  {draft.metodo === 'ATLETA' && (draft.bmr_base || draft.giorni_atleta?.length) ? `\n• Atleta: BMR ${draft.bmr_base || '—'} • LAF ${draft.coeff_laf || '1.2'} • ${draft.giorni_atleta?.length || draft.num_giorni || 0} giorni` : ''}
                  {draft.nuova_rilevazione && Object.keys(draft.nuova_rilevazione).length > 0 ? `\n📏 Nuova rilevazione: ${Object.entries(draft.nuova_rilevazione).filter(([, v]) => String(v ?? '').trim() !== '').map(([k, v]) => `${k}: ${v}`).join(' • ')}` : ''}
                  {Array.isArray(draft.integratori) && draft.integratori.length > 0 ? `\n• Integratori: ${draft.integratori.map((i) => `${i.nome} (${i.dose})`).join(', ')}` : ''}
                  {draft.note_dottore ? `\n📢 Note utente: ${draft.note_dottore}` : ''}
                  {draft.note_private_dottore ? `\n🔒 Note private: ${draft.note_private_dottore}` : ''}
                </Text>
                {missingFields.length > 0 ? (
                  <Text style={{ fontSize: 10.5, color: '#B45309', marginTop: 5, fontWeight: '600' }}>
                    ⏳ Da chiarire: {missingFields.join(' • ')}
                  </Text>
                ) : null}
              </View>
            ) : null}

            {errMsg ? (
              <Text style={{ fontSize: 11.5, color: '#DC2626', fontWeight: 'bold', marginTop: 6 }}>{errMsg}</Text>
            ) : null}
          </ScrollView>

          {/* Barra Controlli Input + Applica */}
          <View style={{ borderTopWidth: 1, borderColor: '#E2E8F0', padding: 10, backgroundColor: '#F8FAFC', gap: 8 }}>
            <TouchableOpacity
              disabled={loading}
              onPress={handleToggleVoice}
              style={{
                backgroundColor: recording ? '#DC2626' : '#0F172A',
                borderRadius: 10,
                paddingVertical: 11,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: recording ? '#FFFFFF' : '#A3E635', fontWeight: 'bold', fontSize: 13.5 }}>
                {recording ? '⏹️ Ferma e Invia Voce' : '🎙️ Tocca per Dettare / Rispondere'}
              </Text>
            </TouchableOpacity>

            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <TextInput
                style={[s.inp, { flex: 1, marginBottom: 0, backgroundColor: '#FFFFFF', textAlign: 'left', paddingHorizontal: 10 }]}
                placeholder="Oppure scrivi qui e premi Invia..."
                value={textInput}
                onChangeText={setTextInput}
                onSubmitEditing={() => !loading && textInput.trim() && sendTurn({ text: textInput })}
              />
              <TouchableOpacity
                disabled={loading || recording || !textInput.trim()}
                onPress={() => sendTurn({ text: textInput })}
                style={{
                  backgroundColor: loading || !textInput.trim() ? '#94A3B8' : '#4D7C0F',
                  borderRadius: 8,
                  paddingVertical: 10,
                  paddingHorizontal: 12,
                }}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: 12.5 }}>Invia</Text>
              </TouchableOpacity>
            </View>

            {Object.keys(draft).length > 0 ? (
              <TouchableOpacity
                disabled={loading || recording}
                onPress={buildPatientPayloadAndApply}
                style={{
                  backgroundColor: readyToApply ? '#16A34A' : '#3F6212',
                  borderRadius: 10,
                  paddingVertical: 10,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 13 }}>
                  ✅ Carica nella Scheda {readyToApply ? '' : '(anche con campi parziali)'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}
