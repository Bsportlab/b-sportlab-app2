import React, { useState, useEffect, useRef } from 'react';
import { Text, View, TextInput, TouchableOpacity, ScrollView, SafeAreaView, ActivityIndicator, Image } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { s } from './stile';
import {
  getAllPazienti,
  savePaziente,
  deletePaziente,
  rinominaCodicePaziente,
  saveIntervalsConfig,
  getIntervalsReports,
  syncIntervalsReports,
  updateIntervalsReportStatus,
  syncIntervalsNotes,
  getIntervalsNoteAlerts,
  dismissIntervalsNoteAlert,
  getPushPublicKey,
  savePushSubscription,
  sendTestPushNotification,
  sendExpiringPlansPush,
} from './supabase';
import AdminForm from './admin_form';
import PlanAssistantModal from './plan_assistant_modal';
import { confirmAction } from './confirm';
import { normalizePaziente, parseDMY, formatDateDMY, generaNuovoCodicePiano, getPatientAiUsageStats, recalcAthleteDayWithKj } from './motore';

const LIME_DARK = '#4D7C0F';
const DRAFT_KEY = '@bsportlab_admin_draft_v1';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

const isoToDMYShort = (iso) => {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso || '');
};

const parseStrictCalendarDate = (raw) => {
  const s = String(raw || '').trim();
  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmy) {
    const dt = new Date(parseInt(dmy[3], 10), parseInt(dmy[2], 10) - 1, parseInt(dmy[1], 10));
    return isNaN(dt.getTime()) ? null : dt;
  }
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    const dt = new Date(parseInt(iso[1], 10), parseInt(iso[2], 10) - 1, parseInt(iso[3], 10));
    return isNaN(dt.getTime()) ? null : dt;
  }
  return null;
};

const getPlanEndInfo = (p) => {
  let rawEnd = '';
  if (p.metodo === 'ATLETA') {
    if (p.allow_self_kj_atleta || p.piano_dati?.allow_self_kj_atleta) {
      rawEnd = String(p.piano_dati?.data_fine_atleta || '').trim();
    } else {
      const days = p.piano_dati?.giorni_atleta;
      if (!Array.isArray(days) || days.length === 0) return null;
      rawEnd = days[days.length - 1]?.data || '';
    }
  } else if (p.metodo === 'FITNESS') {
    rawEnd = String(p.piano_dati?.data_fine_fitness || '').trim();
  } else {
    return null;
  }
  const end = parseStrictCalendarDate(rawEnd);
  if (!end) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  const diff = Math.round((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return {
    date: formatDateDMY(end),
    diff,
    isExpired: diff < 0,
    isToday: diff === 0,
    isTomorrow: diff === 1,
    metodo: p.metodo,
  };
};

export default function AdminPanel({ onLogout, onOpenPatientView, restoreCur, onConsumedRestoreCur }) {
  const [list, setList] = useState([]);
  const [cur, setCur] = useState(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);
  const [showAiAssistant, setShowAiAssistant] = useState(false);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState(null);
  const [collapsedPatients, setCollapsedPatients] = useState({});
  const [intervalsReports, setIntervalsReports] = useState([]);
  const [intervalsNotes, setIntervalsNotes] = useState([]);
  const [syncingIntervals, setSyncingIntervals] = useState(false);
  const [pushModalOpen, setPushModalOpen] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushMsg, setPushMsg] = useState('');
  const baselineSnapshotRef = useRef('');
  const pendingIntervalsRef = useRef({ athleteId: '', alertEnabled: true });

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
    navigator.serviceWorker.register('/sw.js').then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (sub) setPushSubscribed(true);
      })
      .catch(() => {});
  }, []);

  const handleEnableWebPush = async () => {
    setPushMsg('');
    if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      const isIos = typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent || '');
      setPushMsg(
        isIos
          ? 'Su iPhone apri B-sportlab da Safari → Condividi → "Aggiungi alla schermata Home", poi apri dall’icona per attivare le notifiche.'
          : 'Notifiche Web Push non supportate da questo browser.',
      );
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setPushMsg('Permesso notifiche negato dal browser.');
        return;
      }
      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const publicKey = await getPushPublicKey();
      if (!publicKey) {
        setPushMsg('VAPID_PUBLIC_KEY non configurata su Supabase.');
        return;
      }
      let sub = await reg.pushManager.getSubscription();
      if (sub) {
        try { await sub.unsubscribe(); } catch (_) {}
      }
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
      await savePushSubscription(sub.toJSON(), navigator.userAgent || '');
      setPushSubscribed(true);
      setPushMsg('✅ Notifiche Push attive e salvate per questo dispositivo!');
    } catch (e) {
      setPushMsg(`❌ Errore Push: ${e?.message || 'Impossibile attivare'}`);
    }
  };

  const handleTestWebPush = async () => {
    setPushMsg('');
    try {
      const res = await sendTestPushNotification();
      if (res?.sent > 0) {
        setPushMsg(`✅ Notifica di prova inviata (${res.sent})!`);
      } else if (res?.failed > 0) {
        setPushMsg(`❌ Errore invio Push (${res.failed} falliti): ${res.lastError || 'Verifica chiavi VAPID'}`);
      } else {
        setPushMsg(res?.lastError || 'Nessun dispositivo salvato nel DB: premi prima «🔔 Attiva Notifiche Push».');
      }
    } catch (e) {
      setPushMsg(`❌ Errore test: ${e?.message || 'Invio fallito'}`);
    }
  };

  const handleSendExpiringPush = async () => {
    setMsg('');
    try {
      const res = await sendExpiringPlansPush();
      if (!res?.expiringCount) {
        setMsg('ℹ️ Nessun piano in scadenza domani.');
      } else if (res?.sent > 0) {
        setMsg(`✅ Notifica Push inviata per ${res.expiringCount} piano/i in scadenza domani.`);
      } else {
        setMsg(`⚠️ ${res.expiringCount} piano/i in scadenza domani, ma nessun dispositivo Push registrato (premi 🔔 Push in alto).`);
      }
    } catch (e) {
      setMsg(`❌ Errore Push scadenze: ${e?.message || 'Invio fallito'}`);
    }
  };

  const loadIntervalsAlerts = async () => {
    try {
      const [rows, noteRows] = await Promise.all([
        getIntervalsReports({ onlyPending: false, limit: 30 }).catch(() => []),
        getIntervalsNoteAlerts({ onlyPending: true, limit: 25 }).catch(() => []),
      ]);
      setIntervalsReports(rows || []);
      setIntervalsNotes(noteRows || []);
    } catch (_) {
      // Tabelle opzionali finché la migrazione SQL non viene eseguita
    }
  };

  const handleSyncIntervalsAll = async () => {
    setSyncingIntervals(true);
    setMsg('');
    try {
      const [res, notesRes] = await Promise.all([
        syncIntervalsReports({ daysBack: 7, sendPush: true }),
        syncIntervalsNotes({ seedOnly: false }).catch(() => ({ notifiedNotesCount: 0 })),
      ]);
      await loadIntervalsAlerts();
      const extraNotes = Number(notesRes?.notifiedNotesCount || 0);
      setMsg(
        `🔄 Intervals.icu sincronizzato (${res?.checkedAthletes || 0} atleti, ${res?.syncedCount || 0} attività${extraNotes > 0 ? `, ${extraNotes} nuovi appunti/messaggi` : ''}).`,
      );
    } catch (e) {
      setMsg(`❌ Errore Intervals.icu: ${e?.message || 'Sync non riuscito'}`);
    }
    setSyncingIntervals(false);
  };

  const handleDismissNoteAlert = async (noteId) => {
    try {
      await dismissIntervalsNoteAlert(noteId);
      setIntervalsNotes((prev) => prev.filter((n) => n.id !== noteId));
    } catch (_) {}
  };

  const handleApplyReportKj = async (rep) => {
    const p = list.find((x) => x.codice === rep.codice);
    if (!p) return;
    const targetDMY = formatDateDMY(rep.activity_date) || isoToDMYShort(rep.activity_date);
    const giorni = Array.isArray(p.piano_dati?.giorni_atleta) ? p.piano_dati.giorni_atleta : [];
    const idx = giorni.findIndex((g) => formatDateDMY(g.data) === targetDMY || String(g.data || '').trim() === targetDMY);
    if (idx === -1) {
      setMsg(`⚠️ Giorno ${targetDMY} non presente nel microciclo di ${p.codice}: apri la scheda per modificarlo.`);
      return;
    }
    const nextKjStr = String(Math.round(Number(rep.actual_kj) || 0));
    const pesoNum = parseFloat(String(p.peso_visita || 70).replace(',', '.')) || 70;
    const bmrNum = parseFloat(String(p.piano_dati?.bmr_base || 1500).replace(',', '.')) || 1500;
    const lafNum = parseFloat(String(p.piano_dati?.coeff_laf || 1.2).replace(',', '.')) || 1.2;
    const defaultPost = p.peri_workout?.post || null;
    const updatedGiorni = giorni.map((g, i) =>
      i === idx
        ? recalcAthleteDayWithKj({
            dayObj: g,
            nextKj1: nextKjStr,
            peso: pesoNum,
            bmr: bmrNum,
            coeffLaf: lafNum,
            defaultPost,
          })
        : g,
    );
    const updatedPatient = {
      ...p,
      piano_dati: { ...(p.piano_dati || {}), giorni_atleta: updatedGiorni },
    };
    setLoading(true);
    try {
      await savePaziente(updatedPatient);
      await updateIntervalsReportStatus(rep.id, { applied_to_plan: true, dismissed: true });
      await loadList();
      setMsg(`✅ Aggiornati i kJ del ${targetDMY} (${rep.codice}) a ${rep.actual_kj} kJ.`);
    } catch (e) {
      setMsg(`❌ Errore aggiornamento: ${e?.message || 'Riprova'}`);
    }
    setLoading(false);
  };

  const handleDismissReport = async (repId) => {
    try {
      await updateIntervalsReportStatus(repId, { dismissed: true });
      setIntervalsReports((prev) => prev.map((r) => (r.id === repId ? { ...r, dismissed: true } : r)));
    } catch (_) {}
  };

  useEffect(() => {
    AsyncStorage.getItem(DRAFT_KEY).then((raw) => {
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.data) setDraft(parsed);
        } catch (e) {}
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!cur) return;
    const serialized = JSON.stringify(cur);
    if (baselineSnapshotRef.current && serialized === baselineSnapshotRef.current) {
      return;
    }
    const payload = {
      savedAt: new Date().toISOString(),
      codice: cur.codice || '',
      nome: cur.piano_dati?.anagrafica?.nome || cur.anagrafica?.nome || '',
      cognome: cur.piano_dati?.anagrafica?.cognome || cur.anagrafica?.cognome || '',
      data: cur,
    };
    setDraft(payload);
    AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(payload)).catch(() => {});
  }, [cur]);

  const loadList = async () => {
    setLoading(true);
    try {
      const raw = (await getAllPazienti()) || [];
      setList(raw.map(normalizePaziente));
      loadIntervalsAlerts();
    } catch (e) {
      setMsg('Errore Supabase.');
    }
    setLoading(false);
  };

  useEffect(() => {
    loadList();
  }, []);

  useEffect(() => {
    if (!restoreCur) return;
    baselineSnapshotRef.current = JSON.stringify(restoreCur);
    setCur(restoreCur);
    onConsumedRestoreCur?.();
  }, [restoreCur]);

  const openEdit = (p) => {
    setMsg('');
    setShowNewModal(false);
    if (!p) {
      setShowNewModal(true);
      return;
    }
    const norm = normalizePaziente(p);
    norm._initialCodice = norm.codice;
    norm._isNew = false;
    pendingIntervalsRef.current = { athleteId: '', alertEnabled: true };
    baselineSnapshotRef.current = JSON.stringify(norm);
    setCur(norm);
  };

  const openNewWithMetodo = (targetMetodo = 'BENESSERE') => {
    setMsg('');
    setShowNewModal(false);
    const existingCodesList = list.map((p) => p.codice).filter(Boolean);
    const autoInitCode = generaNuovoCodicePiano({ anagrafica: {} }, existingCodesList);
    const norm = normalizePaziente({
      codice: autoInitCode,
      attivo: true,
      peso_visita: '',
      metodo: targetMetodo,
      coeff_carbo: '2.0',
      note_dottore: '',
      passi_target: 8000,
      allow_ai_diario: true,
      intolleranze: [],
      stagione: 'all',
      integratori: [],
      storico_piani: [],
      anagrafica: {
        nome: '',
        cognome: '',
        sesso: 'M',
        data_nascita: '',
        codice_fiscale: '',
        telefono: '',
        email: '',
        residenza: '',
        altezza: '',
      },
      piano_dati: {
        metodo: targetMetodo,
        bmr_base: '',
        coeff_laf: '1.2',
        allow_ai_diario: true,
      },
    });
    norm._isNew = true;
    norm._initialCodice = '';
    pendingIntervalsRef.current = { athleteId: '', alertEnabled: true };
    baselineSnapshotRef.current = JSON.stringify(norm);
    setCur(norm);
  };

  const handleDeletePaziente = (codice) => {
    if (!codice) return;
    confirmAction({
      title: 'Elimina Paziente',
      message: `Sei sicuro di voler eliminare definitivamente il paziente ${codice}? Tutti i dati, il piano e il diario peso verranno cancellati per sempre.`,
      confirmText: 'Elimina',
      cancelText: 'Annulla',
      onConfirm: async () => {
        setLoading(true);
        setMsg('');
        try {
          await deletePaziente(codice);
          if (cur && cur.codice === codice) {
            setCur(null);
          }
          await loadList();
          setMsg(`✅ Paziente ${codice} eliminato con successo.`);
        } catch (e) {
          setMsg(`❌ Errore eliminazione: ${e?.message || 'Impossibile eliminare'}`);
        }
        setLoading(false);
      },
    });
  };

  const executeSave = async (afterSaveCb = null) => {
    setLoading(true);
    setMsg('');
    try {
      const existingCodesList = list.map((p) => p.codice).filter(Boolean);
      const rawNextCode = cur.codice ? cur.codice.trim().toUpperCase() : '';
      const nextCode = rawNextCode || (cur._isNew ? generaNuovoCodicePiano(cur, existingCodesList) : '');
      const payloadToSave = nextCode && nextCode !== rawNextCode ? { ...cur, codice: nextCode } : cur;
      const prevCode = cur._initialCodice ? cur._initialCodice.trim().toUpperCase() : '';
      if (!cur._isNew && prevCode && nextCode && prevCode !== nextCode) {
        await rinominaCodicePaziente(prevCode, nextCode);
      }
      await savePaziente(payloadToSave);
      const pendingIvId = String(pendingIntervalsRef.current?.athleteId || '').trim();
      const targetMetodo = payloadToSave.metodo || payloadToSave.piano_dati?.metodo || 'BENESSERE';
      if (nextCode && pendingIvId && targetMetodo === 'ATLETA') {
        const resolvedPid = String(
          payloadToSave.patient_id ||
            payloadToSave.piano_dati?.patient_id ||
            `PAT_${nextCode.replace(/[^A-Z0-9]/g, '')}`
        ).trim();
        await saveIntervalsConfig({
          codice: nextCode,
          patient_id: resolvedPid,
          intervals_athlete_id: pendingIvId,
          intervals_alert_enabled: pendingIntervalsRef.current?.alertEnabled !== false,
          intervals_threshold_pct: 10,
        }).catch(() => {});
      }
      if (nextCode) {
        setCur((prev) => {
          if (!prev) return prev;
          const updated = { ...prev, codice: nextCode, _initialCodice: nextCode, _isNew: false };
          baselineSnapshotRef.current = JSON.stringify(updated);
          return updated;
        });
      } else {
        baselineSnapshotRef.current = JSON.stringify(cur);
      }
      await AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
      setDraft(null);
      await loadList();
      setMsg('✅ Scheda salvata con successo!');
      if (typeof afterSaveCb === 'function') afterSaveCb();
    } catch (e) {
      if (typeof e?.message === 'string' && (e.message.includes('JWT expired') || e.message.includes('PGRST303') || e.message.includes('Sessione scaduta'))) {
        setMsg('❌ Sessione scaduta: effettua nuovamente il login per rinnovare la sessione e riprova a salvare.');
      } else {
        setMsg(`❌ Errore salvataggio: ${e?.message || 'Controlla la connessione'}`);
      }
    }
    setLoading(false);
  };

  const handleSavePatientImmediate = async (patientObj) => {
    if (!patientObj || !patientObj.codice || !String(patientObj.codice).trim()) return false;
    const cleanCode = String(patientObj.codice).trim().toUpperCase();
    const toSave = { ...patientObj, codice: cleanCode, _initialCodice: cleanCode, _isNew: false };
    await savePaziente(toSave);
    setCur((prev) => (prev ? toSave : prev));
    baselineSnapshotRef.current = JSON.stringify(toSave);
    await AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
    setDraft(null);
    await loadList();
    return true;
  };

  const handleSave = async (afterSaveCb = null) => {
    const onSuccess = typeof afterSaveCb === 'function' ? afterSaveCb : null;
    const code = cur.codice ? cur.codice.trim().toUpperCase() : '';
    if (!code) {
      setMsg('Inserisci un Codice Personale.');
      return;
    }

    const prevCode = cur._initialCodice ? cur._initialCodice.trim().toUpperCase() : '';
    const isCodeChanging = !cur._isNew && prevCode && prevCode !== code;
    const targetAlreadyExists = list.some((p) => p.codice.trim().toUpperCase() === code);

    if (isCodeChanging && targetAlreadyExists) {
      setMsg(`❌ Impossibile rinominare in "${code}": esiste già un altro paziente con questo codice.`);
      return;
    }

    const isDuplicate = cur._isNew && targetAlreadyExists;
    if (isDuplicate) {
      confirmAction({
        title: 'Codice Personale Già Esistente',
        message: `Attenzione: Esiste già un paziente con codice "${code}". Se procedi, la sua scheda verrà completamente SOVRASCRITTA. Vuoi davvero continuare?`,
        confirmText: 'Sì, sovrascrivi scheda',
        cancelText: 'Annulla',
        onConfirm: () => executeSave(onSuccess),
      });
      return;
    }

    await executeSave(onSuccess);
  };

  const handleNewPlanForExistingPatient = (basePlan = null) => {
    const src = basePlan && basePlan.codice ? basePlan : cur;
    if (!src || src._isNew) return;
    const existingCodes = list.map((p) => p.codice);
    const newCode = generaNuovoCodicePiano(src, existingCodes);
    const cloned = JSON.parse(JSON.stringify(src));
    const resolvedPatientId = String(
      cloned.patient_id ||
        cloned.piano_dati?.patient_id ||
        (cloned.codice ? `PAT_${String(cloned.codice).trim().toUpperCase().replace(/[^A-Z0-9]/g, '')}` : '')
    ).trim();

    const nextDraft = normalizePaziente({
      ...cloned,
      codice: newCode,
      patient_id: resolvedPatientId,
      attivo: true,
      allow_ai_diario: true,
      piano_dati: {
        ...(cloned.piano_dati || {}),
        patient_id: resolvedPatientId,
        allow_ai_diario: true,
      },
    });
    nextDraft._isNew = true;
    nextDraft._initialCodice = newCode;
    pendingIntervalsRef.current = { athleteId: '', alertEnabled: true };
    baselineSnapshotRef.current = JSON.stringify(nextDraft);
    setCur(nextDraft);
    setMsg(`📋 Nuovo piano preparato con codice ${newCode}. Il vecchio codice (${src.codice}) resta attivo e invariato fino a quando non deciderai tu.`);
  };

  const handleSyncBaselineIfClean = (prevObj, nextObj) => {
    if (prevObj && baselineSnapshotRef.current && JSON.stringify(prevObj) === baselineSnapshotRef.current) {
      baselineSnapshotRef.current = JSON.stringify(nextObj);
    }
  };

  const handleBackFromForm = () => {
    const isDirty = Boolean(
      cur && (!baselineSnapshotRef.current || JSON.stringify(cur) !== baselineSnapshotRef.current)
    );
    if (!isDirty) {
      AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
      setDraft(null);
      setCur(null);
      return;
    }
    confirmAction({
      title: 'Modifiche non salvate',
      message: 'Hai modificato questa scheda ma non hai ancora salvato. Vuoi salvare le modifiche prima di tornare all’elenco pazienti?',
      confirmText: '💾 Salva ed esci',
      secondaryText: 'Esci senza salvare',
      cancelText: 'Resta qui',
      isDestructive: false,
      onConfirm: () => {
        handleSave(() => {
          setCur(null);
        });
      },
      onSecondary: () => {
        AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
        setDraft(null);
        setCur(null);
      },
      onCancel: () => {},
    });
  };

  return (
    <SafeAreaView style={[s.bg, { flex: 1, minHeight: 0 }]}>
      <View style={s.top}>
        <Image
          source={require('./assets/logo.png')}
          style={{ width: 42, height: 42, borderRadius: 8, marginRight: 10, backgroundColor: '#000' }}
          resizeMode="contain"
        />
        <View style={{ flex: 1 }}>
          <Text style={s.brand}>B-sportlab • Coach</Text>
          <Text style={s.doc}>Federico Baldassarre</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <TouchableOpacity
            onPress={() => setPushModalOpen((v) => !v)}
            style={{
              backgroundColor: pushSubscribed ? '#DCFCE7' : '#1E293B',
              borderWidth: 1,
              borderColor: pushSubscribed ? '#16A34A' : '#475569',
              paddingHorizontal: 8,
              paddingVertical: 5,
              borderRadius: 8,
            }}
          >
            <Text style={{ fontSize: 11, fontWeight: '800', color: pushSubscribed ? '#166534' : '#E2E8F0' }}>
              {pushSubscribed ? '🔔 Push ✓' : '🔔 Push'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              confirmAction({
                title: 'Conferma uscita',
                message: 'Vuoi uscire dal pannello Coach?',
                confirmText: 'Esci',
                cancelText: 'Annulla',
                onConfirm: onLogout,
              });
            }}
          >
            <Text style={s.saveBadge}>🔒 Esci</Text>
          </TouchableOpacity>
        </View>
      </View>

      {cur ? (
        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderBottomWidth: 1,
            borderColor: '#E2E8F0',
            paddingHorizontal: 14,
            paddingVertical: 8,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <TouchableOpacity onPress={handleBackFromForm} style={{ paddingVertical: 4 }}>
            <Text style={{ color: '#3F6212', fontWeight: '800', fontSize: 13.5 }}>
              ← Torna all’elenco pazienti
            </Text>
          </TouchableOpacity>
          {onOpenPatientView ? (
            <TouchableOpacity
              onPress={() => onOpenPatientView(cur, cur)}
              style={{
                backgroundColor: '#E0F2FE',
                borderWidth: 1,
                borderColor: '#38BDF8',
                paddingHorizontal: 9,
                paddingVertical: 5,
                borderRadius: 7,
              }}
            >
              <Text style={{ color: '#0369A1', fontWeight: '800', fontSize: 11.5 }}>👁️ App Paziente</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      <ScrollView style={{ flex: 1, minHeight: 0 }} contentContainerStyle={[s.pad, { flexGrow: 1, paddingBottom: 120 }]}>
        {pushModalOpen ? (
          <View style={[s.card, { borderColor: '#0284C7', borderWidth: 1.5, backgroundColor: '#F0F9FF', marginBottom: 12 }]}>
            <View style={s.rowBet}>
              <Text style={[s.bold, { fontSize: 13.5, color: '#0369A1' }]}>🔔 Notifiche Push su questo dispositivo</Text>
              <TouchableOpacity onPress={() => setPushModalOpen(false)}>
                <Text style={{ fontSize: 15, fontWeight: 'bold', color: '#64748B', paddingHorizontal: 4 }}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={{ fontSize: 11.5, color: '#334155', marginTop: 4, lineHeight: 16 }}>
              Ricevi un avviso immediato quando un atleta collegato a Intervals.icu supera il ±10% dei kJ previsti.{'\n'}
              Su iPhone: salva prima l’app con Safari → Condividi → «Aggiungi alla schermata Home» e aprila da lì.
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <TouchableOpacity
                onPress={handleEnableWebPush}
                style={{ flex: 1, backgroundColor: '#0284C7', paddingVertical: 8, borderRadius: 8, alignItems: 'center' }}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: 12 }}>
                  {pushSubscribed ? '🔄 Riattiva Push' : '🔔 Attiva Notifiche Push'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleTestWebPush}
                style={{ flex: 1, backgroundColor: '#0F172A', paddingVertical: 8, borderRadius: 8, alignItems: 'center' }}
              >
                <Text style={{ color: '#A3E635', fontWeight: 'bold', fontSize: 12 }}>🧪 Invia Prova</Text>
              </TouchableOpacity>
            </View>
            {pushMsg ? (
              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: pushMsg.startsWith('❌') ? '#DC2626' : '#0369A1', marginTop: 8 }}>
                {pushMsg}
              </Text>
            ) : null}
          </View>
        ) : null}
        {!cur ? (
          <View>
            {draft && (
              <View style={{ backgroundColor: '#FEF3C7', borderColor: '#F59E0B', borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 14 }}>
                <Text style={{ fontWeight: 'bold', color: '#92400E', fontSize: 13 }}>
                  📝 Bozza non salvata trovata: {draft.nome} {draft.cognome} ({draft.codice || 'Nuovo Paziente'})
                </Text>
                <Text style={{ fontSize: 11, color: '#B45309', marginVertical: 4 }}>
                  Ultima modifica rilevata alle ore {new Date(draft.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                  <TouchableOpacity
                    style={{ backgroundColor: '#D97706', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 }}
                    onPress={() => {
                      setCur(draft.data);
                      setDraft(null);
                    }}
                  >
                    <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 12 }}>Ripristina Scheda</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={{ backgroundColor: '#E5E7EB', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 }}
                    onPress={() => {
                      AsyncStorage.removeItem(DRAFT_KEY).catch(() => {});
                      setDraft(null);
                    }}
                  >
                    <Text style={{ color: '#4B5563', fontSize: 12 }}>Scarta</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            <View style={s.rowBet}>
              <Text style={s.sec}>
                Utenti ({new Set(list.map((p) => p.patient_id || p.codice)).size})
                {list.length > new Set(list.map((p) => p.patient_id || p.codice)).size ? ` • ${list.length} piani` : ''}
              </Text>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                <TouchableOpacity
                  style={{ backgroundColor: '#0F172A', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8 }}
                  onPress={() => setShowAiAssistant(true)}
                >
                  <Text style={{ color: '#A3E635', fontWeight: 'bold', fontSize: 12 }}>🎙️ Assistente AI</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.btn, { marginTop: 0, paddingVertical: 8, paddingHorizontal: 12 }]}
                  onPress={() => setShowNewModal(!showNewModal)}
                >
                  <Text style={s.btnTxt}>{showNewModal ? '✕ Annulla' : '+ Nuovo'}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Barra Ricerca Pazienti */}
            <View style={{ marginVertical: 10 }}>
              <TextInput
                nativeID="admin-search"
                style={[s.inp, { textAlign: 'left', fontSize: 13, paddingHorizontal: 12, outlineStyle: 'none' }]}
                placeholder="🔍 Cerca paziente per nome, cognome o codice..."
                value={search}
                onChangeText={setSearch}
              />
            </View>

            {/* Riquadro Alert Intervals.icu (Scarto > 10% Previsto vs Svolto + Appunti/Messaggi) */}
            {(() => {
              const pendingAlerts = (intervalsReports || []).filter((r) => !r.dismissed && r.exceeds_threshold);
              const pendingNotes = (intervalsNotes || []).filter((n) => !n.dismissed);
              const hasAnyAlert = pendingAlerts.length > 0 || pendingNotes.length > 0;
              return (
                <View style={{ backgroundColor: pendingAlerts.length > 0 ? '#FEF2F2' : pendingNotes.length > 0 ? '#EFF6FF' : '#F8FAFC', borderWidth: 1.5, borderColor: pendingAlerts.length > 0 ? '#EF4444' : pendingNotes.length > 0 ? '#3B82F6' : '#CBD5E1', borderRadius: 10, padding: 12, marginBottom: 12 }}>
                  <View style={s.rowBet}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Text style={{ fontWeight: 'bold', color: pendingAlerts.length > 0 ? '#991B1B' : pendingNotes.length > 0 ? '#1E40AF' : '#334155', fontSize: 13 }}>
                        📊 Intervals.icu • Scarti ({pendingAlerts.length}) • Appunti/Chat ({pendingNotes.length})
                      </Text>
                      {!hasAnyAlert ? (
                        <Text style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                          Nessun nuovo scarto &gt; 10% o messaggio da controllare.
                        </Text>
                      ) : null}
                    </View>
                    <TouchableOpacity
                      disabled={syncingIntervals}
                      onPress={handleSyncIntervalsAll}
                      style={{ backgroundColor: '#0F172A', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 7 }}
                    >
                      <Text style={{ color: '#A3E635', fontSize: 11, fontWeight: 'bold' }}>
                        {syncingIntervals ? '⏳ Sync...' : '🔄 Aggiorna Report'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {pendingNotes.length > 0 ? (
                    <View style={{ gap: 8, marginTop: 8 }}>
                      {pendingNotes.slice(0, 8).map((nt) => {
                        const targetPatient = list.find((x) => x.codice === nt.codice);
                        const badgeLbl =
                          nt.source_type === 'CALENDAR_NOTE'
                            ? '📝 Appunto'
                            : nt.source_type === 'ACTIVITY_DESC'
                            ? '📝 Nota WO'
                            : nt.source_type === 'CHAT_MSG'
                            ? '💬 Chat'
                            : '💬 Commento';
                        return (
                          <View
                            key={`note_${nt.id}`}
                            style={{ backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#93C5FD', borderRadius: 8, padding: 9 }}
                          >
                            <View style={s.rowBet}>
                              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0F172A', flex: 1 }}>
                                {nt.patient_name || nt.codice}{nt.event_date ? ` • ${isoToDMYShort(nt.event_date)}` : ''}
                              </Text>
                              <View style={{ backgroundColor: '#DBEAFE', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10 }}>
                                <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#1E40AF' }}>
                                  {badgeLbl}
                                </Text>
                              </View>
                            </View>
                            <Text style={{ fontSize: 11.5, color: '#334155', marginTop: 2 }}>
                              {nt.author_name && nt.author_name !== nt.patient_name ? <Text style={{ fontWeight: 'bold' }}>{nt.author_name}: </Text> : null}
                              {nt.title && nt.title !== nt.message_text && nt.source_type !== 'CHAT_MSG' ? `${nt.title} — ` : ''}
                              {nt.message_text}
                            </Text>
                            <View style={{ flexDirection: 'row', gap: 6, marginTop: 7, flexWrap: 'wrap' }}>
                              {targetPatient ? (
                                <TouchableOpacity
                                  onPress={() => openEdit(targetPatient)}
                                  style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#93C5FD', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 6 }}
                                >
                                  <Text style={{ color: '#1D4ED8', fontSize: 11, fontWeight: 'bold' }}>📂 Apri Scheda</Text>
                                </TouchableOpacity>
                              ) : null}
                              <TouchableOpacity
                                onPress={() => handleDismissNoteAlert(nt.id)}
                                style={{ backgroundColor: '#F1F5F9', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 6 }}
                              >
                                <Text style={{ color: '#475569', fontSize: 11, fontWeight: 'bold' }}>✓ Letto</Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  ) : null}

                  {pendingAlerts.length > 0 ? (
                    <View style={{ gap: 8, marginTop: 8 }}>
                      {pendingAlerts.slice(0, 8).map((rep) => {
                        const sign = Number(rep.delta_pct) > 0 ? '+' : '';
                        const targetPatient = list.find((x) => x.codice === rep.codice);
                        return (
                          <View
                            key={`rep_${rep.id}`}
                            style={{ backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#FCA5A5', borderRadius: 8, padding: 9 }}
                          >
                            <View style={s.rowBet}>
                              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0F172A', flex: 1 }}>
                                {rep.patient_name || rep.codice} • {isoToDMYShort(rep.activity_date)}
                              </Text>
                              <View style={{ backgroundColor: '#FEE2E2', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10 }}>
                                <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#B91C1C' }}>
                                  {sign}{rep.delta_pct}% ({sign}{rep.delta_kj} kJ)
                                </Text>
                              </View>
                            </View>
                            <Text style={{ fontSize: 11.5, color: '#334155', marginTop: 2 }}>
                              {rep.activity_name} • Previsti: <Text style={{ fontWeight: 'bold' }}>{rep.planned_kj} kJ</Text> → Svolti: <Text style={{ fontWeight: 'bold', color: '#B91C1C' }}>{rep.actual_kj} kJ</Text>
                            </Text>
                            <View style={{ flexDirection: 'row', gap: 6, marginTop: 7, flexWrap: 'wrap' }}>
                              <TouchableOpacity
                                onPress={() => handleApplyReportKj(rep)}
                                style={{ backgroundColor: '#16A34A', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 6 }}
                              >
                                <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: 'bold' }}>
                                  ↺ Aggiorna giorno a {rep.actual_kj} kJ
                                </Text>
                              </TouchableOpacity>
                              {targetPatient ? (
                                <TouchableOpacity
                                  onPress={() => openEdit(targetPatient)}
                                  style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#93C5FD', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 6 }}
                                >
                                  <Text style={{ color: '#1D4ED8', fontSize: 11, fontWeight: 'bold' }}>📂 Apri Scheda</Text>
                                </TouchableOpacity>
                              ) : null}
                              <TouchableOpacity
                                onPress={() => handleDismissReport(rep.id)}
                                style={{ backgroundColor: '#F1F5F9', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 6 }}
                              >
                                <Text style={{ color: '#475569', fontSize: 11, fontWeight: 'bold' }}>✓ Letto</Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  ) : null}
                </View>
              );
            })()}

            {/* Riquadro Riepilogo Piani in Scadenza (Domani / Oggi / Scaduti) */}
            {(() => {
              // Per ogni paziente (patient_id), considera solo l'ultimo piano creato/aggiornato
              // (Atleta date reali / Atleta autogestito con data_fine_atleta / Fitness con data_fine_fitness)
              const latestByPatient = new Map();
              list.forEach((p) => {
                if (!p.attivo) return;
                if (p.metodo !== 'ATLETA' && p.metodo !== 'FITNESS') {
                  return;
                }
                const key = p.patient_id || p.codice;
                const prev = latestByPatient.get(key);
                const curTs = new Date(p.aggiornato_il || p.created_at || 0).getTime() || 0;
                const prevTs = prev ? (new Date(prev.aggiornato_il || prev.created_at || 0).getTime() || 0) : -1;
                if (!prev || curTs > prevTs) {
                  latestByPatient.set(key, p);
                }
              });

              const expiringItems = Array.from(latestByPatient.values())
                .map((p) => ({ p, info: getPlanEndInfo(p) }))
                .filter(({ info }) => info && (info.isTomorrow || info.isToday || info.isExpired))
                .sort((a, b) => a.info.diff - b.info.diff);

              if (expiringItems.length === 0) return null;

              const tomorrowCount = expiringItems.filter((x) => x.info.isTomorrow).length;
              const todayOrExpCount = expiringItems.length - tomorrowCount;

              return (
                <View style={{ backgroundColor: '#FFFBEB', borderWidth: 1.5, borderColor: '#F59E0B', borderRadius: 10, padding: 12, marginBottom: 12 }}>
                  <View style={[s.rowBet, { marginBottom: 4 }]}>
                    <Text style={{ fontWeight: 'bold', color: '#92400E', fontSize: 13.5, flex: 1, marginRight: 6 }}>
                      ⏰ Piani da aggiornare ({expiringItems.length})
                      {tomorrowCount > 0 ? ` • ${tomorrowCount} in scadenza DOMANI` : ''}
                      {todayOrExpCount > 0 ? ` • ${todayOrExpCount} oggi/scaduti` : ''}
                    </Text>
                    {tomorrowCount > 0 ? (
                      <TouchableOpacity
                        onPress={handleSendExpiringPush}
                        style={{ backgroundColor: '#B45309', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 }}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 10.5, fontWeight: 'bold' }}>🔔 Push Domani</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                  <View style={{ gap: 6, marginTop: 4 }}>
                    {expiringItems.map(({ p, info }) => {
                      const fullName = p.anagrafica?.nome || p.anagrafica?.cognome
                        ? `${p.anagrafica.nome || ''} ${p.anagrafica.cognome || ''}`.trim().toUpperCase()
                        : p.codice;
                      const badgeBg = info.isTomorrow ? '#FEF3C7' : '#FEE2E2';
                      const badgeCol = info.isTomorrow ? '#92400E' : '#991B1B';
                      const badgeTxt = info.isTomorrow
                        ? `⚠️ Scade DOMANI (${info.date})`
                        : info.isToday
                        ? `⚠️ Scade OGGI (${info.date})`
                        : `🔴 Terminato il ${info.date}`;
                      return (
                        <TouchableOpacity
                          key={`exp_${p.codice}`}
                          onPress={() => openEdit(p)}
                          style={{
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            backgroundColor: '#FFFFFF',
                            borderWidth: 1,
                            borderColor: info.isTomorrow ? '#FCD34D' : '#FCA5A5',
                            borderRadius: 7,
                            paddingHorizontal: 10,
                            paddingVertical: 7,
                            gap: 8,
                          }}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0F172A' }}>
                              {fullName} <Text style={{ fontSize: 11, color: '#64748B', fontWeight: '600' }}>({p.codice} • {p.metodo === 'FITNESS' ? '⚡ Fitness' : '🔥 Atleta'})</Text>
                            </Text>
                          </View>
                          <View style={{ backgroundColor: badgeBg, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 5 }}>
                            <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: badgeCol }}>{badgeTxt}</Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              );
            })()}

            {/* SELETTORE PROFILO INIZIALE PER IL NUOVO PAZIENTE */}
            {showNewModal ? (
              <View style={[s.card, { borderWidth: 2, borderColor: LIME_DARK, backgroundColor: '#F7FEE7', marginVertical: 12, padding: 14 }]}>
                <Text style={[s.bold, { fontSize: 16, color: '#166534', marginBottom: 2 }]}>
                  Seleziona il Profilo del Nuovo Paziente:
                </Text>
                <Text style={[s.txt, { fontSize: 12, marginBottom: 12, color: '#15803D' }]}>
                  Tocca il modello clinico desiderato per aprire la scheda preconfigurata:
                </Text>
                {[
                  { id: 'BENESSERE', label: '🌱 Benessere & Salute', desc: '1 sola giornata standard equilibrata, passi e idratazione' },
                  { id: 'FITNESS', label: '⚡ Fitness / Amatoriale', desc: 'Giorno di riposo + 1-3 allenamenti a calorie e carbo aumentati' },
                  { id: 'ATLETA', label: '🔥 Atleta / Performance', desc: 'BMR x coeff + kJ giornalieri, peri-workout (intra/post) e microciclo a date reali' },
                ].map((prof) => (
                  <TouchableOpacity
                    key={prof.id}
                    style={[s.card, { backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', marginBottom: 8, padding: 12 }]}
                    onPress={() => openNewWithMetodo(prof.id)}
                  >
                    <Text style={[s.bold, { fontSize: 15, color: '#0F172A' }]}>{prof.label}</Text>
                    <Text style={[s.txt, { fontSize: 12, color: '#64748B', marginTop: 2 }]}>{prof.desc}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}

            {loading ? <ActivityIndicator size="large" color={LIME_DARK} style={{ marginVertical: 16 }} /> : null}
            {msg ? <Text style={s.errTxt}>{msg}</Text> : null}

            {(() => {
              const filtered = list.filter((p) => {
                const q = search.trim().toLowerCase();
                if (!q) return true;
                const cod = (p.codice || '').toLowerCase();
                const pid = (p.patient_id || '').toLowerCase();
                const n = (p.anagrafica?.nome || '').toLowerCase();
                const c = (p.anagrafica?.cognome || '').toLowerCase();
                const full = `${n} ${c}`.trim();
                return cod.includes(q) || pid.includes(q) || n.includes(q) || c.includes(q) || full.includes(q);
              });

              const groupsMap = new Map();
              filtered.forEach((p) => {
                const key = p.patient_id || p.codice;
                if (!groupsMap.has(key)) groupsMap.set(key, []);
                groupsMap.get(key).push(p);
              });
              const getGroupSortMeta = (plans) => {
                const activePlans = plans.filter((pl) => Boolean(pl.attivo));
                const activeDiffs = activePlans
                  .map((pl) => getPlanEndInfo(pl))
                  .filter((info) => info && typeof info.diff === 'number')
                  .map((info) => info.diff);
                const endDiff = activeDiffs.length > 0 ? Math.max(...activeDiffs) : null;
                const latestTs = Math.max(
                  ...plans.map((pl) => new Date(pl.aggiornato_il || pl.created_at || 0).getTime() || 0),
                );
                return { endDiff, latestTs };
              };
              const groups = Array.from(groupsMap.entries()).sort(([, plansA], [, plansB]) => {
                const metaA = getGroupSortMeta(plansA);
                const metaB = getGroupSortMeta(plansB);
                const hasEndA = metaA.endDiff !== null;
                const hasEndB = metaB.endDiff !== null;
                if (hasEndA && hasEndB) {
                  if (metaA.endDiff !== metaB.endDiff) return metaA.endDiff - metaB.endDiff;
                  return metaB.latestTs - metaA.latestTs;
                }
                if (hasEndA !== hasEndB) return hasEndA ? -1 : 1;
                return metaB.latestTs - metaA.latestTs;
              });

              const renderPlanCard = (p, isSubCard = false) => {
                const athInfo = getPlanEndInfo(p);
                const fullName = p.anagrafica?.nome || p.anagrafica?.cognome
                  ? `${p.anagrafica.nome || ''} ${p.anagrafica.cognome || ''}`.trim().toUpperCase()
                  : '';
                const numVisite = (p.visite_antropometriche || []).length;
                const aiStats = getPatientAiUsageStats(p);

                return (
                  <TouchableOpacity
                    key={p.codice}
                    style={[
                      s.card,
                      {
                        borderLeftWidth: 4,
                        borderColor: p.attivo ? '#15803D' : '#E53E3E',
                        marginTop: isSubCard ? 8 : undefined,
                        marginBottom: isSubCard ? 0 : undefined,
                        backgroundColor: isSubCard ? '#F8FAFC' : '#FFFFFF',
                      },
                    ]}
                    onPress={() => openEdit(p)}
                  >
                    <View style={s.rowBet}>
                      <View style={{ flex: 1, marginRight: 8 }}>
                        {!isSubCard && (
                          <Text style={[s.rTitle, { fontSize: 15.5, color: '#0F172A', marginBottom: 2 }]}>
                            {fullName || p.codice}
                          </Text>
                        )}
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#64748B' }}>
                          🔑 Codice: <Text style={{ color: '#0F172A' }}>{p.codice}</Text>
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={{ fontWeight: 'bold', fontSize: 12, color: p.attivo ? '#15803D' : '#E53E3E' }}>
                          {p.attivo ? '● ATTIVO' : '● BLOCCATO'}
                        </Text>
                        <TouchableOpacity
                          onPress={(e) => {
                            e?.stopPropagation?.();
                            handleNewPlanForExistingPatient(p);
                          }}
                          style={{
                            backgroundColor: '#DCFCE7',
                            borderWidth: 1,
                            borderColor: '#86EFAC',
                            paddingHorizontal: 7,
                            paddingVertical: 2,
                            borderRadius: 6,
                            marginLeft: 2,
                          }}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '800', color: '#166534' }}>➕ Piano</Text>
                        </TouchableOpacity>
                        {onOpenPatientView ? (
                          <TouchableOpacity
                            onPress={(e) => {
                              e?.stopPropagation?.();
                              onOpenPatientView(p, null);
                            }}
                            style={{
                              backgroundColor: '#E0F2FE',
                              borderWidth: 1,
                              borderColor: '#7DD3FC',
                              paddingHorizontal: 7,
                              paddingVertical: 2,
                              borderRadius: 6,
                              marginLeft: 2,
                            }}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#0369A1' }}>👁️ App</Text>
                          </TouchableOpacity>
                        ) : null}
                        <TouchableOpacity
                          onPress={(e) => {
                            e?.stopPropagation?.();
                            handleDeletePaziente(p.codice);
                          }}
                          style={{ paddingHorizontal: 6, paddingVertical: 2, marginLeft: 2 }}
                        >
                          <Text style={{ fontSize: 15 }}>🗑️</Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                      <Text style={s.txt}>
                        {p.peso_visita} kg • {p.metodo === 'ATLETA' ? '🔥 Atleta' : p.metodo === 'BENESSERE' ? '🌱 Benessere' : '⚡ Fitness'}
                      </Text>
                      {numVisite > 0 ? (
                        <View style={{ backgroundColor: '#DBEAFE', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                          <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#1E40AF' }}>
                            📊 {numVisite} {numVisite === 1 ? 'visita' : 'visite'}
                          </Text>
                        </View>
                      ) : null}
                      {aiStats.aiEnabled || aiStats.total > 0 ? (
                        <View style={{ backgroundColor: '#EDE9FE', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                          <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#5B21B6' }}>
                            🤖 AI: {aiStats.today}/{aiStats.dailyLimit} oggi • {aiStats.total} tot.
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    {athInfo ? (
                      <View style={{ marginTop: 6, alignSelf: 'flex-start' }}>
                        <View
                          style={{
                            backgroundColor: athInfo.isExpired
                              ? '#FEE2E2'
                              : athInfo.isToday || athInfo.isTomorrow || athInfo.diff <= 2
                              ? '#FEF3C7'
                              : '#F0FDF4',
                            borderWidth: 1,
                            borderColor: athInfo.isExpired
                              ? '#FCA5A5'
                              : athInfo.isToday || athInfo.isTomorrow || athInfo.diff <= 2
                              ? '#FCD34D'
                              : '#86EFAC',
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                            borderRadius: 6,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: 'bold',
                              color: athInfo.isExpired
                                ? '#991B1B'
                                : athInfo.isToday || athInfo.isTomorrow || athInfo.diff <= 2
                                ? '#92400E'
                                : '#166534',
                            }}
                          >
                            {athInfo.isExpired
                              ? `🔴 Terminato il ${athInfo.date}`
                              : athInfo.isToday
                              ? `⚠️ Scade OGGI (${athInfo.date})`
                              : athInfo.isTomorrow
                              ? `⚠️ Scade DOMANI (${athInfo.date})`
                              : `🏁 Fine piano: ${athInfo.date} (${athInfo.diff} gg rimasti)`}
                          </Text>
                        </View>
                      </View>
                    ) : null}
                  </TouchableOpacity>
                );
              };

              return groups.map(([groupKey, plans]) => {
                if (plans.length === 1) {
                  return renderPlanCard(plans[0], false);
                }
                const activePlans = plans.filter((pl) => Boolean(pl.attivo));
                const inactivePlans = plans.filter((pl) => !pl.attivo);
                const basePlan = activePlans[0] || plans[0];
                const fullName = basePlan.anagrafica?.nome || basePlan.anagrafica?.cognome
                  ? `${basePlan.anagrafica.nome || ''} ${basePlan.anagrafica.cognome || ''}`.trim().toUpperCase()
                  : basePlan.codice;
                const isCollapsed = collapsedPatients[groupKey] !== false;
                const visiblePlans = isCollapsed ? activePlans : [...activePlans, ...inactivePlans];
                return (
                  <View key={groupKey} style={[s.card, { borderWidth: 1.5, borderColor: '#0EA5E9', backgroundColor: '#FFFFFF' }]}>
                    <View style={s.rowBet}>
                      <TouchableOpacity
                        style={{ flex: 1, marginRight: 8 }}
                        disabled={inactivePlans.length === 0}
                        onPress={() => {
                          if (inactivePlans.length === 0) return;
                          setCollapsedPatients((prev) => ({ ...prev, [groupKey]: isCollapsed ? false : true }));
                        }}
                      >
                        <Text style={[s.rTitle, { fontSize: 15.5, color: '#0F172A', marginBottom: 2 }]}>
                          {fullName}
                        </Text>
                        <Text style={{ fontSize: 11.5, color: '#0369A1', fontWeight: '700' }}>
                          📂 {plans.length} schede ({activePlans.length} {activePlans.length === 1 ? 'attiva' : 'attive'}) • ID {groupKey}
                        </Text>
                      </TouchableOpacity>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <TouchableOpacity
                          onPress={(e) => {
                            e?.stopPropagation?.();
                            handleNewPlanForExistingPatient(basePlan);
                          }}
                          style={{
                            backgroundColor: '#DCFCE7',
                            borderWidth: 1,
                            borderColor: '#86EFAC',
                            paddingHorizontal: 8,
                            paddingVertical: 4,
                            borderRadius: 6,
                          }}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '800', color: '#166534' }}>➕ Nuovo Piano</Text>
                        </TouchableOpacity>
                        {inactivePlans.length > 0 ? (
                          <TouchableOpacity
                            onPress={() =>
                              setCollapsedPatients((prev) => ({ ...prev, [groupKey]: isCollapsed ? false : true }))
                            }
                          >
                            <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0284C7' }}>
                              {isCollapsed ? `▼ Mostra (${inactivePlans.length})` : '▲ Nascondi'}
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    </View>
                    {visiblePlans.length > 0 ? (
                      <View style={{ marginTop: 4 }}>
                        {visiblePlans.map((plan) => renderPlanCard(plan, true))}
                      </View>
                    ) : null}
                  </View>
                );
              });
            })()}
          </View>
        ) : (
          <AdminForm
            cur={cur}
            setCur={setCur}
            onBack={handleBackFromForm}
            onSave={handleSave}
            onPersistImmediate={handleSavePatientImmediate}
            onBaselineSync={handleSyncBaselineIfClean}
            onDelete={() => handleDeletePaziente(cur.codice)}
            onNewPlanForExisting={handleNewPlanForExistingPatient}
            linkedPlans={list.filter((p) => p.patient_id && cur.patient_id && p.patient_id === cur.patient_id)}
            onSelectPlan={(targetPlan) => openEdit(targetPlan)}
            existingCodes={list.map((p) => p.codice)}
            allPatients={list}
            isNew={Boolean(cur._isNew)}
            initialCodice={cur._initialCodice || cur.codice}
            onIntervalsStateChange={(st) => {
              pendingIntervalsRef.current = st;
            }}
            onOpenPatientView={onOpenPatientView ? () => onOpenPatientView(cur, cur) : null}
            loading={loading}
            msg={msg}
          />
        )}
      </ScrollView>

      <PlanAssistantModal
        visible={showAiAssistant}
        onClose={() => setShowAiAssistant(false)}
        allPatients={list}
        existingCodes={list.map((p) => p.codice)}
        onApplyToPatient={(built, meta) => {
          baselineSnapshotRef.current = null;
          setCur(built);
          setShowAiAssistant(false);
          if (meta?.action === 'existing_new_plan') {
            setMsg(`✨ Nuovo piano preparato dall’AI (${built.codice}). Il codice precedente (${meta.prevCode}) resta attivo fino a quando salvi.`);
          } else if (meta?.action === 'existing_update_card') {
            setMsg(`✨ Scheda ${built.codice} aggiornata dall’AI: controlla i campi e premi Salva.`);
          } else {
            setMsg(`✨ Nuovo utente preparato dall’AI (${built.codice}): controlla i campi e premi Salva.`);
          }
        }}
      />
    </SafeAreaView>
  );
}
