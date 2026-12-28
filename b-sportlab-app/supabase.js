import AsyncStorage from '@react-native-async-storage/async-storage';

const SUPABASE_URL = 'https://jkfhpjtzbkhjtxuktjag.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_-ZcWi99q9MV9fUfhAX31Mg_74vG3Xrr';

const cleanUrl = SUPABASE_URL.trim().replace(/\/+$/,'');
const AUTH_STORAGE_KEY = '@bsportlab_auth_v1';

// ─── Sessione interna ──────────────────────────────────
let cachedSession = null;

function makeHeaders(accessToken) {
  const token = accessToken || SUPABASE_ANON_KEY;
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

export async function refreshDoctorToken() {
  const session = await getSession();
  if (!session?.refresh_token) {
    cachedSession = null;
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY).catch(() => {});
    return null;
  }

  try {
    const rRes = await fetch(`${cleanUrl}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    });

    if (rRes.ok) {
      const fresh = await rRes.json();
      cachedSession = fresh;
      await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
  } catch (err) {
    console.warn('Errore refresh token sessione:', err);
  }

  cachedSession = null;
  await AsyncStorage.removeItem(AUTH_STORAGE_KEY).catch(() => {});
  return null;
}

async function getAccessToken() {
  let s = await getSession();
  if (!s?.access_token) return null;

  // Rinnovo proattivo se il token scade entro 60 secondi
  const now = Math.floor(Date.now() / 1000);
  if (s.expires_at && s.expires_at - now < 60 && s.refresh_token) {
    const fresh = await refreshDoctorToken();
    if (fresh?.access_token) return fresh.access_token;
  }

  return s.access_token || null;
}

// ─── Auth Dottore ──────────────────────────────────────
export async function getSession() {
  if (cachedSession) return cachedSession;
  try {
    const raw = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
    if (raw) cachedSession = JSON.parse(raw);
  } catch (err) {
    console.warn('Errore recupero sessione locale:', err);
  }
  return cachedSession;
}

export function isAuthenticated() {
  return Boolean(cachedSession?.access_token);
}

export async function signInDoctor(email, password) {
  const res = await fetch(`${cleanUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error_description || err.msg || 'Email o password non validi.');
  }

  const data = await res.json();
  cachedSession = data;
  await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(data));
  return data;
}

export async function signOutDoctor() {
  const session = cachedSession;
  cachedSession = null;
  await AsyncStorage.removeItem(AUTH_STORAGE_KEY).catch(() => {});

  if (session?.access_token) {
    fetch(`${cleanUrl}/auth/v1/logout`, {
      method: 'POST',
      headers: makeHeaders(session.access_token),
    }).catch(() => {});
  }
}

let restoreSessionPromise = null;

export async function restoreSession() {
  if (restoreSessionPromise) return restoreSessionPromise;

  restoreSessionPromise = (async () => {
    const session = await getSession();
    if (!session?.access_token) return null;

    // Verifica che il token sia ancora valido
    const res = await fetch(`${cleanUrl}/auth/v1/user`, {
      headers: makeHeaders(session.access_token),
    });

    if (res.ok) return session;

    // Token scaduto → prova refresh
    return await refreshDoctorToken();
  })();

  try {
    return await restoreSessionPromise;
  } finally {
    restoreSessionPromise = null;
  }
}

// ─── API Dati Pazienti ─────────────────────────────────
export async function getPaziente(codice) {
  const clean = codice.trim().toUpperCase();
  const res = await fetch(
    `${cleanUrl}/rest/v1/pazienti?codice=eq.${encodeURIComponent(clean)}&select=*`,
    { headers: makeHeaders() },
  );
  if (!res.ok) throw new Error('Errore connessione database');
  const rows = await res.json();
  if (rows.length === 0) return null;
const row = rows[0];
if (!row.integratori && row.piano_dati?.integratori) {
  row.integratori = row.piano_dati.integratori;
}
// Sanificazione rigorosa di privacy clinica: le note private del dottore NON devono MAI raggiungere l'app del paziente
if (row.piano_dati?.note_private_dottore) {
  delete row.piano_dati.note_private_dottore;
}
if (row.note_private_dottore) {
  delete row.note_private_dottore;
}
if (row.piano_dati?.intervals_athlete_id) {
  delete row.piano_dati.intervals_athlete_id;
}
return row;
}

export async function getAllPazienti() {
  let token = await getAccessToken();
  if (!token) throw new Error('Accesso non autorizzato. Effettua il login.');

  let res = await fetch(
    `${cleanUrl}/rest/v1/pazienti?select=*&order=aggiornato_il.desc`,
    { headers: makeHeaders(token) },
  );

  if (!res.ok) {
    const errText = await res.text();
    if (res.status === 401 || errText.includes('PGRST303') || errText.includes('JWT expired')) {
      const fresh = await refreshDoctorToken();
      if (fresh?.access_token) {
        res = await fetch(
          `${cleanUrl}/rest/v1/pazienti?select=*&order=aggiornato_il.desc`,
          { headers: makeHeaders(fresh.access_token) },
        );
        if (res.ok) {
          const list = await res.json();
          return list.map((row) => {
            if (!row.integratori && row.piano_dati?.integratori) {
              row.integratori = row.piano_dati.integratori;
            }
            return row;
          });
        }
      }
    }
    throw new Error('Errore lettura pazienti');
  }

  const list = await res.json();
  return list.map((row) => {
    if (!row.integratori && row.piano_dati?.integratori) {
      row.integratori = row.piano_dati.integratori;
    }
    return row;
  });
}

export async function savePaziente(paziente) {
  let token = await getAccessToken();

  const pesoNum = parseFloat(String(paziente.peso_visita || '70').replace(',', '.')) || 70;
  const coeffNum = parseFloat(String(paziente.coeff_carbo || '2.0').replace(',', '.')) || 2.0;

  const rawMetodo = paziente.metodo || paziente.piano_dati?.metodo || 'BENESSERE';

  const resolvedPatientId = String(
    paziente.patient_id ||
      paziente.piano_dati?.patient_id ||
      `PAT_${paziente.codice.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')}`
  ).trim();

  const pianoDati = {
    ...(paziente.piano_dati || {}),
    patient_id: resolvedPatientId,
    metodo: rawMetodo,
    passi_target: Number(paziente.passi_target ?? 8000),
    integratori: Array.isArray(paziente.integratori) ? paziente.integratori : (Array.isArray(paziente.piano_dati?.integratori) ? paziente.piano_dati.integratori : []),
    storico_piani: Array.isArray(paziente.storico_piani) ? paziente.storico_piani : [],
    anagrafica: paziente.anagrafica || paziente.piano_dati?.anagrafica || {},
    note_private_dottore: paziente.note_private_dottore || paziente.piano_dati?.note_private_dottore || '',
    mostra_note_dottore: paziente.mostra_note_dottore !== undefined ? Boolean(paziente.mostra_note_dottore) : (paziente.piano_dati?.mostra_note_dottore !== undefined ? Boolean(paziente.piano_dati.mostra_note_dottore) : true),
    visite_antropometriche: Array.isArray(paziente.visite_antropometriche) ? paziente.visite_antropometriche : (Array.isArray(paziente.piano_dati?.visite_antropometriche) ? paziente.piano_dati.visite_antropometriche : []),
  };

  const payload = {
    codice: paziente.codice.trim().toUpperCase(),
    patient_id: resolvedPatientId,
    attivo: Boolean(paziente.attivo),
    peso_visita: pesoNum,
    metodo: rawMetodo,
    coeff_carbo: coeffNum,
    note_dottore: paziente.note_dottore || '',
    intolleranze: Array.isArray(paziente.intolleranze) ? paziente.intolleranze : [],
    stagione: paziente.stagione || 'all',
    piano_dati: pianoDati,
    peri_workout: paziente.peri_workout || {},
    diario_peso: Array.isArray(paziente.diario_peso) ? paziente.diario_peso : [],
    aggiornato_il: new Date().toISOString(),
  };

  let res = await fetch(`${cleanUrl}/rest/v1/pazienti?on_conflict=codice`, {
    method: 'POST',
    headers: {
      ...makeHeaders(token),
      Prefer: 'resolution=merge-duplicates,return=representation',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    let errText = await res.text();

    // Auto-refresh reattivo se il token è scaduto (PGRST303 / JWT expired / 401)
    if (res.status === 401 || errText.includes('PGRST303') || errText.includes('JWT expired')) {
      const fresh = await refreshDoctorToken();
      if (fresh?.access_token) {
        token = fresh.access_token;
        res = await fetch(`${cleanUrl}/rest/v1/pazienti?on_conflict=codice`, {
          method: 'POST',
          headers: {
            ...makeHeaders(token),
            Prefer: 'resolution=merge-duplicates,return=representation',
          },
          body: JSON.stringify(payload),
        });
        if (res.ok) return await res.json();
        errText = await res.text();
      } else {
        throw new Error('Sessione scaduta. Effettua nuovamente il login per salvare la scheda.');
      }
    }

    // Se la colonna 'patient_id' non è ancora stata aggiunta su Supabase, riprova senza colonna top-level
    // (preservando comunque patient_id dentro piano_dati)
    if (errText.includes('patient_id')) {
      const { patient_id: _omitPatientId, ...payloadWithoutPatientId } = payload;
      res = await fetch(`${cleanUrl}/rest/v1/pazienti?on_conflict=codice`, {
        method: 'POST',
        headers: {
          ...makeHeaders(token),
          Prefer: 'resolution=merge-duplicates,return=representation',
        },
        body: JSON.stringify(payloadWithoutPatientId),
      });
      if (!res.ok) {
        const fallbackErr = await res.text();
        console.log('Dettaglio errore fallback patient_id Supabase:', fallbackErr);
        throw new Error(fallbackErr);
      }
      return await res.json();
    }

    // Se la colonna 'metodo' su Supabase ha un vincolo legacy check (es. solo ON_OFF / KJ),
    // salva il metodo legacy nella colonna ma preserva rawMetodo ('BENESSERE') in piano_dati
    if (errText.includes('check constraint') || errText.includes('violates') || errText.includes('metodo')) {
      const legacyDbMetodo = rawMetodo === 'ATLETA' ? 'KJ' : 'ON_OFF';
      const fallbackPayload = { ...payload, metodo: legacyDbMetodo };
      res = await fetch(`${cleanUrl}/rest/v1/pazienti?on_conflict=codice`, {
        method: 'POST',
        headers: {
          ...makeHeaders(token),
          Prefer: 'resolution=merge-duplicates,return=representation',
        },
        body: JSON.stringify(fallbackPayload),
      });
      if (!res.ok) {
        const fallbackErr = await res.text();
        console.log('Dettaglio errore fallback Supabase:', fallbackErr);
        throw new Error(fallbackErr);
      }
    } else {
      console.log('Dettaglio errore Supabase:', errText);
      throw new Error(errText);
    }
  }
  return await res.json();
}

export async function salvaPesoPaziente(codice, peso, data) {
  const res = await fetch(`${cleanUrl}/rest/v1/rpc/salva_peso_paziente`, {
    method: 'POST',
    headers: makeHeaders(),
    body: JSON.stringify({
      p_codice: codice.trim().toUpperCase(),
      p_peso: peso,
      p_data: data,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.warn('Dettaglio errore salvataggio peso:', errText);
    throw new Error('Impossibile salvare il peso sul database.');
  }

  return await res.json();
}

export async function deletePaziente(codice) {
  let token = await getAccessToken();
  if (!token) throw new Error('Accesso non autorizzato. Effettua il login.');

  let res = await fetch(
    `${cleanUrl}/rest/v1/pazienti?codice=eq.${encodeURIComponent(codice.trim().toUpperCase())}`,
    {
      method: 'DELETE',
      headers: makeHeaders(token),
    },
  );

  if (!res.ok) {
    let errText = await res.text();
    if (res.status === 401 || errText.includes('PGRST303') || errText.includes('JWT expired')) {
      const fresh = await refreshDoctorToken();
      if (fresh?.access_token) {
        res = await fetch(
          `${cleanUrl}/rest/v1/pazienti?codice=eq.${encodeURIComponent(codice.trim().toUpperCase())}`,
          {
            method: 'DELETE',
            headers: makeHeaders(fresh.access_token),
          },
        );
        if (res.ok) return true;
        errText = await res.text();
      }
    }
    console.warn('Dettaglio errore eliminazione Supabase:', errText);
    throw new Error(errText || 'Impossibile eliminare il paziente.');
  }

  return true;
}

export async function eliminaPesoPaziente(codice, data) {
  const res = await fetch(`${cleanUrl}/rest/v1/rpc/elimina_peso_paziente`, {
    method: 'POST',
    headers: makeHeaders(),
    body: JSON.stringify({
      p_codice: codice.trim().toUpperCase(),
      p_data: data,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.warn('Dettaglio errore eliminazione peso:', errText);
    throw new Error('Impossibile eliminare il peso sul database.');
  }

  return await res.json();
}

export async function salvaDiarioPaziente(codice, dataIso, logPayload) {
  if (!codice || !dataIso) return null;
  try {
    const res = await fetch(`${cleanUrl}/rest/v1/rpc/salva_diario_paziente`, {
      method: 'POST',
      headers: makeHeaders(),
      body: JSON.stringify({
        p_codice: codice.trim().toUpperCase(),
        p_data: String(dataIso).trim(),
        p_log: logPayload || {},
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn('Sync cloud diario non riuscito:', errText);
      return null;
    }
    return await res.json();
  } catch (err) {
    console.warn('Sync cloud diario offline:', err);
    return null;
  }
}

export async function salvaAlimentiPersonali(codice, foods) {
  if (!codice) return null;
  try {
    const res = await fetch(`${cleanUrl}/rest/v1/rpc/salva_alimenti_personali`, {
      method: 'POST',
      headers: makeHeaders(),
      body: JSON.stringify({
        p_codice: codice.trim().toUpperCase(),
        p_foods: Array.isArray(foods) ? foods : [],
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn('Sync cloud alimenti personali non riuscito:', errText);
      return null;
    }
    return await res.json();
  } catch (err) {
    console.warn('Sync cloud alimenti personali offline:', err);
    return null;
  }
}

export async function getPatientFoodPreferences(codice) {
  if (!codice) return {};
  try {
    const res = await fetch(`${cleanUrl}/rest/v1/rpc/get_patient_food_preferences`, {
      method: 'POST',
      headers: makeHeaders(),
      body: JSON.stringify({
        p_codice: codice.trim().toUpperCase(),
      }),
    });
    if (!res.ok) return {};
    const data = await res.json().catch(() => ({}));
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch (_) {
    return {};
  }
}

export async function recordPatientFoodChoice(codice, meal, cat, foodId, delta = 1) {
  if (!codice || !meal || !cat || !foodId) return null;
  try {
    const res = await fetch(`${cleanUrl}/rest/v1/rpc/record_patient_food_choice`, {
      method: 'POST',
      headers: makeHeaders(),
      body: JSON.stringify({
        p_codice: codice.trim().toUpperCase(),
        p_meal: String(meal).trim(),
        p_cat: String(cat).trim().toUpperCase(),
        p_food_id: String(foodId).trim(),
        p_delta: Number(delta) || 1,
      }),
    });
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch (_) {
    return null;
  }
}

export async function rinominaCodicePaziente(vecchioCodice, nuovoCodice) {
  const oldCode = String(vecchioCodice || '').trim().toUpperCase();
  const newCode = String(nuovoCodice || '').trim().toUpperCase();
  if (!oldCode || !newCode || oldCode === newCode) return { ok: true, renamed: false };

  let token = await getAccessToken();
  if (!token) throw new Error('Sessione scaduta. Effettua nuovamente il login per rinominare il codice.');

  const callRenameRpc = (tok) =>
    fetch(`${cleanUrl}/rest/v1/rpc/rinomina_codice_paziente`, {
      method: 'POST',
      headers: makeHeaders(tok),
      body: JSON.stringify({ p_vecchio_codice: oldCode, p_nuovo_codice: newCode }),
    });

  let res = await callRenameRpc(token);
  if (res.status === 401) {
    const fresh = await refreshDoctorToken();
    if (fresh?.access_token) {
      token = fresh.access_token;
      res = await callRenameRpc(token);
    }
  }

  if (res.ok) return await res.json();

  // Fallback se la RPC non è ancora stata eseguita su Supabase: PATCH diretto sulla riga
  const rpcErr = await res.text().catch(() => '');
  if (res.status === 404 || rpcErr.includes('PGRST202') || rpcErr.includes('Could not find')) {
    const patchRes = await fetch(
      `${cleanUrl}/rest/v1/pazienti?codice=eq.${encodeURIComponent(oldCode)}`,
      {
        method: 'PATCH',
        headers: { ...makeHeaders(token), Prefer: 'return=representation' },
        body: JSON.stringify({ codice: newCode, aggiornato_il: new Date().toISOString() }),
      },
    );
    if (patchRes.ok) return { ok: true, renamed: true, fallback: true };
    const patchErr = await patchRes.text().catch(() => '');
    throw new Error(patchErr || 'Impossibile rinominare il codice paziente.');
  }

  throw new Error(rpcErr || 'Impossibile rinominare il codice paziente.');
}

export async function analizzaPastoAI({
  codice,
  mode,
  imageBase64,
  imageBase64B,
  audioBase64,
  mimeType,
  mimeTypeB,
  text,
  note,
  meal,
  targets,
  remaining,
  intolerances,
  lang = 'it',
}) {
  const cleanCode = String(codice || '').trim().toUpperCase();
  if (!cleanCode) throw new Error('Codice paziente mancante.');

  const res = await fetch(`${cleanUrl}/functions/v1/analyze-meal`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      codice: cleanCode,
      mode,
      imageBase64: imageBase64 || undefined,
      imageBase64B: imageBase64B || undefined,
      audioBase64: audioBase64 || undefined,
      mimeType: mimeType || undefined,
      mimeTypeB: mimeTypeB || undefined,
      text: text || undefined,
      note: note || undefined,
      meal: meal || undefined,
      targets: targets || undefined,
      remaining: remaining || undefined,
      intolerances: intolerances || undefined,
      lang,
    }),
  });

  const rawText = await res.text().catch(() => '');
  let parsed = null;
  try {
    parsed = rawText ? JSON.parse(rawText) : null;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    const serverMsg = parsed?.error || rawText || `HTTP ${res.status}`;
    throw new Error(serverMsg);
  }
  return parsed || { items: [] };
}

// ─── LISTA SPESA SETTIMANALE PRATICA AI (PAZIENTE / ANTEPRIMA COACH) ─────────
export async function generaSpesaSettimanaAI({
  codice,
  weeklyTotals,
  intolerances,
  plannedMealsSample = [],
  text = '',
  hideMacros = false,
  lang = 'it',
}) {
  const cleanCode = String(codice || '').trim().toUpperCase();
  if (!cleanCode) throw new Error('Codice utente mancante.');

  let authToken = '';
  try {
    authToken = (await getAccessToken()) || '';
  } catch (_) {}

  const res = await fetch(`${cleanUrl}/functions/v1/analyze-meal`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      codice: cleanCode,
      mode: 'weekly_shop',
      weeklyTotals,
      intolerances,
      plannedMealsSample,
      text: text || undefined,
      hideMacros: Boolean(hideMacros),
      lang,
    }),
  });

  const rawText = await res.text().catch(() => '');
  let parsed = null;
  try {
    parsed = rawText ? JSON.parse(rawText) : null;
  } catch {
    parsed = null;
  }
  if (!res.ok) {
    throw new Error(parsed?.error || rawText || `HTTP ${res.status}`);
  }
  return parsed || {};
}

export async function calcolaAntropometriaServer(misure) {
  try {
    const formattedPayload = {
      peso: parseFloat(String(misure.peso || 70).replace(',', '.')),
      altezza: parseFloat(String(misure.altezza || 175).replace(',', '.')),
      sesso: String(misure.sesso || 'M').toUpperCase(),
      eta: parseFloat(String(misure.eta || 25).replace(',', '.')),
      fcr: parseFloat(String(misure.fcr || 60).replace(',', '.')),
      pliche: {
        tricipite: parseFloat(String(misure.tricipite || misure.pliche?.tricipite || 6).replace(',', '.')),
        sottoscapola: parseFloat(String(misure.scapola || misure.sottoscapola || misure.pliche?.sottoscapola || 8).replace(',', '.')),
        scapola: parseFloat(String(misure.scapola || misure.sottoscapola || misure.pliche?.scapola || 8).replace(',', '.')),
        torace: parseFloat(String(misure.torace || misure.pliche?.torace || 6).replace(',', '.')),
        addominale: parseFloat(String(misure.addominale || misure.pliche?.addominale || 10).replace(',', '.')),
        iliaca: parseFloat(String(misure.iliaca || misure.pliche?.iliaca || 6).replace(',', '.')),
        coscia: parseFloat(String(misure.coscia || misure.pliche?.coscia || 8).replace(',', '.')),
      },
      circonferenze: {
        braccio: parseFloat(String(misure.braccio || misure.circonferenze?.braccio || 30).replace(',', '.')),
        vita: parseFloat(String(misure.vita || misure.circonferenze?.vita || 78).replace(',', '.')),
        fianchi: parseFloat(String(misure.fianchi || misure.circonferenze?.fianchi || 95).replace(',', '.')),
        coscia_radice: parseFloat(String(misure.cosciaRadice || misure.coscia_radice || misure.circonferenze?.coscia_radice || 54).replace(',', '.')),
        coscia_mediana: parseFloat(String(misure.cosciaMediana || misure.coscia_mediana || misure.circonferenze?.coscia_mediana || 50).replace(',', '.')),
      },
      diametri: {
        polso: parseFloat(String(misure.polso || misure.diametri?.polso || 5.5).replace(',', '.')),
        gomito: parseFloat(String(misure.gomito || misure.diametri?.gomito || 6.8).replace(',', '.')),
        ginocchio: parseFloat(String(misure.ginocchio || misure.diametri?.ginocchio || 9.5).replace(',', '.')),
        caviglia: parseFloat(String(misure.caviglia || misure.diametri?.caviglia || 7.0).replace(',', '.')),
      },
      ...misure,
    };
    const res = await fetch(`${cleanUrl}/rest/v1/rpc/calcola_antropometria`, {
      method: 'POST',
      headers: makeHeaders(),
      body: JSON.stringify({ p_misure: formattedPayload }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.grasso && data.muscolo) {
        return data;
      }
    }
  } catch (e) {
    console.warn('Fallback calcolo antropometria locale:', e);
  }
  return null;
}

// ─── Helper condivisi per Edge Function & REST autenticate (Dottore) ──────────
async function callAuthenticatedDoctorApi(url, method = 'GET', bodyObj = null, extraHeaders = {}) {
  let token = await getAccessToken();
  if (!token) throw new Error('Sessione dottore non attiva.');

  const doFetch = (tok) =>
    fetch(url, {
      method,
      headers: {
        ...makeHeaders(tok),
        ...extraHeaders,
      },
      ...(bodyObj !== null ? { body: JSON.stringify(bodyObj) } : {}),
    });

  let res = await doFetch(token);
  if (res.status === 401) {
    const fresh = await refreshDoctorToken();
    if (fresh?.access_token) {
      res = await doFetch(fresh.access_token);
    }
  }
  const raw = await res.text().catch(() => '');
  let parsed = null;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
    parsed = null;
  }
  if (!res.ok) {
    throw new Error(parsed?.error || parsed?.message || raw || `HTTP ${res.status}`);
  }
  return parsed;
}

async function callPublicFunction(fnName, bodyObj) {
  const res = await fetch(`${cleanUrl}/functions/v1/${fnName}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(bodyObj || {}),
  });
  const raw = await res.text().catch(() => '');
  let parsed = null;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
    parsed = null;
  }
  if (!res.ok) {
    throw new Error(parsed?.error || raw || `HTTP ${res.status}`);
  }
  return parsed || {};
}

// ─── COACHPEAKING / SCREENSHOT IMPORT (AI DOTTORE) ────────────────────────────
export async function scansionaSettimanaScreenshotAI({ imageBase64, mimeType = 'image/jpeg', note = '', lang = 'it' }) {
  return await callAuthenticatedDoctorApi(`${cleanUrl}/functions/v1/analyze-meal`, 'POST', {
    mode: 'schedule_screenshot',
    imageBase64,
    mimeType,
    note,
    lang,
  });
}

// ─── ASSISTENTE AI PIANI COACH (VOCE / TESTO MULTI-TURNO) ───────────────────
export async function assistiPianoAI({
  audioBase64 = '',
  mimeType = 'audio/webm',
  text = '',
  draft = null,
  history = [],
  patientDirectory = [],
  activePatient = null,
  copyFromPatient = null,
  lang = 'it',
}) {
  return await callAuthenticatedDoctorApi(`${cleanUrl}/functions/v1/analyze-meal`, 'POST', {
    mode: 'plan_assistant',
    audioBase64: audioBase64 || undefined,
    mimeType: audioBase64 ? mimeType : undefined,
    text: text || undefined,
    draft,
    history,
    patientDirectory,
    activePatient,
    copyFromPatient,
    lang,
  });
}

// ─── DETTATURA MISURE ANTROPOMETRICHE / PLICOMETRIA (AI COACH) ───────────────
export async function estraiAntropometriaAI({
  audioBase64 = '',
  mimeType = 'audio/webm',
  text = '',
  currentValues = null,
  lang = 'it',
}) {
  return await callAuthenticatedDoctorApi(`${cleanUrl}/functions/v1/analyze-meal`, 'POST', {
    mode: 'anthropometry_dictation',
    audioBase64: audioBase64 || undefined,
    mimeType: audioBase64 ? mimeType : undefined,
    text: text || undefined,
    currentValues,
    lang,
  });
}

// ─── INTERVALS.ICU (SOLO DOTTORE) & WEB PUSH LIVELLO B ────────────────────────
export async function getIntervalsConfig(codice, patientId = '', fallbackCodes = []) {
  const clean = String(codice || '').trim().toUpperCase();
  if (clean) {
    const rows = await callAuthenticatedDoctorApi(
      `${cleanUrl}/rest/v1/doctor_athlete_integrations?codice=eq.${encodeURIComponent(clean)}&select=*`,
      'GET',
    );
    if (Array.isArray(rows) && rows[0]) return rows[0];
  }

  const cleanPid = String(patientId || '').trim();
  if (cleanPid) {
    const pidRows = await callAuthenticatedDoctorApi(
      `${cleanUrl}/rest/v1/doctor_athlete_integrations?patient_id=eq.${encodeURIComponent(cleanPid)}&select=*&order=updated_at.desc&limit=5`,
      'GET',
    ).catch(() => []);
    if (Array.isArray(pidRows) && pidRows.length > 0) {
      const withId = pidRows.find((r) => String(r?.intervals_athlete_id || '').trim() !== '');
      if (withId) return withId;
      return pidRows[0];
    }
  }

  const siblingCodes = Array.from(
    new Set(
      (Array.isArray(fallbackCodes) ? fallbackCodes : [])
        .map((c) => String(c || '').trim().toUpperCase())
        .filter((c) => c && c !== clean),
    ),
  );
  if (siblingCodes.length > 0) {
    const inList = siblingCodes.slice(0, 20).map((c) => `"${c.replace(/"/g, '')}"`).join(',');
    const sibRows = await callAuthenticatedDoctorApi(
      `${cleanUrl}/rest/v1/doctor_athlete_integrations?codice=in.(${encodeURIComponent(inList)})&select=*&order=updated_at.desc&limit=10`,
      'GET',
    ).catch(() => []);
    if (Array.isArray(sibRows) && sibRows.length > 0) {
      const withId = sibRows.find((r) => String(r?.intervals_athlete_id || '').trim() !== '');
      if (withId) return withId;
      return sibRows[0];
    }
  }

  return null;
}

export async function saveIntervalsConfig({
  codice,
  patient_id = '',
  intervals_athlete_id = '',
  intervals_alert_enabled = true,
  intervals_threshold_pct = 10,
}) {
  const clean = String(codice || '').trim().toUpperCase();
  if (!clean) throw new Error('Codice paziente mancante.');
  const payload = {
    codice: clean,
    patient_id: String(patient_id || ''),
    intervals_athlete_id: String(intervals_athlete_id || '').trim(),
    intervals_alert_enabled: Boolean(intervals_alert_enabled),
    intervals_threshold_pct: Math.max(1, Math.min(100, Number(intervals_threshold_pct) || 10)),
    updated_at: new Date().toISOString(),
  };
  return await callAuthenticatedDoctorApi(
    `${cleanUrl}/rest/v1/doctor_athlete_integrations?on_conflict=codice`,
    'POST',
    payload,
    { Prefer: 'resolution=merge-duplicates,return=representation' },
  );
}

export async function importIntervalsWeek({ athleteId, startDate, numDays = 7 }) {
  return await callAuthenticatedDoctorApi(`${cleanUrl}/functions/v1/intervals-sync`, 'POST', {
    action: 'import_week',
    athleteId,
    startDate,
    numDays,
  });
}

export async function syncIntervalsReports({ codice = '', daysBack = 7, sendPush = true } = {}) {
  return await callAuthenticatedDoctorApi(`${cleanUrl}/functions/v1/intervals-sync`, 'POST', {
    action: 'sync_reports',
    codice,
    daysBack,
    sendPush,
  });
}

export async function getIntervalsReports({ codice = '', onlyPending = false, limit = 30 } = {}) {
  const params = [`select=*`, `order=activity_date.desc,created_at.desc`, `limit=${Math.max(1, Math.min(100, limit))}`];
  if (codice) params.push(`codice=eq.${encodeURIComponent(String(codice).trim().toUpperCase())}`);
  if (onlyPending) {
    params.push('dismissed=eq.false');
    params.push('exceeds_threshold=eq.true');
  }
  const rows = await callAuthenticatedDoctorApi(`${cleanUrl}/rest/v1/intervals_activity_reports?${params.join('&')}`, 'GET');
  return Array.isArray(rows) ? rows : [];
}

export async function updateIntervalsReportStatus(id, patch) {
  if (!id) return null;
  return await callAuthenticatedDoctorApi(
    `${cleanUrl}/rest/v1/intervals_activity_reports?id=eq.${encodeURIComponent(String(id))}`,
    'PATCH',
    patch,
    { Prefer: 'return=representation' },
  );
}

export async function syncIntervalsNotes({ codice = '', seedOnly = false } = {}) {
  return await callAuthenticatedDoctorApi(`${cleanUrl}/functions/v1/intervals-sync`, 'POST', {
    action: 'sync_notes',
    codice,
    seedOnly,
  });
}

export async function getIntervalsNoteAlerts({ onlyPending = true, limit = 25 } = {}) {
  const params = [`select=*`, `order=created_at.desc`, `limit=${Math.max(1, Math.min(100, limit))}`];
  if (onlyPending) {
    params.push('dismissed=eq.false');
  }
  const rows = await callAuthenticatedDoctorApi(`${cleanUrl}/rest/v1/intervals_note_alerts?${params.join('&')}`, 'GET');
  return Array.isArray(rows) ? rows : [];
}

export async function dismissIntervalsNoteAlert(id) {
  if (!id) return null;
  return await callAuthenticatedDoctorApi(
    `${cleanUrl}/rest/v1/intervals_note_alerts?id=eq.${encodeURIComponent(String(id))}`,
    'PATCH',
    { dismissed: true },
    { Prefer: 'return=representation' },
  );
}

export async function getPushPublicKey() {
  const res = await callAuthenticatedDoctorApi(`${cleanUrl}/functions/v1/intervals-sync`, 'POST', {
    action: 'get_vapid_public_key',
  });
  return res?.publicKey || '';
}

export async function savePushSubscription(subscription, userAgent = '') {
  return await callAuthenticatedDoctorApi(`${cleanUrl}/functions/v1/intervals-sync`, 'POST', {
    action: 'save_push_sub',
    subscription,
    userAgent,
  });
}

export async function sendTestPushNotification() {
  return await callAuthenticatedDoctorApi(`${cleanUrl}/functions/v1/intervals-sync`, 'POST', {
    action: 'test_push',
  });
}

export async function sendExpiringPlansPush() {
  return await callAuthenticatedDoctorApi(`${cleanUrl}/functions/v1/intervals-sync`, 'POST', {
    action: 'check_expiring_push',
  });
}

// ─── STRAVA AMATORE (PAZIENTE + RIEPILOGO DOTTORE) ─────────────────────────────
export async function getPatientStravaDoctorSummary(codice) {
  const clean = String(codice || '').trim().toUpperCase();
  if (!clean) return { connected: false };
  return await callAuthenticatedDoctorApi(`${cleanUrl}/functions/v1/strava-sync`, 'POST', {
    action: 'doctor_summary',
    codice: clean,
  });
}

export async function getStravaAuthUrl(codice, redirectUri) {
  return await callPublicFunction('strava-sync', {
    action: 'auth_url',
    codice: String(codice || '').trim().toUpperCase(),
    redirectUri,
  });
}

export async function exchangeStravaCode(codice, oauthCode) {
  return await callPublicFunction('strava-sync', {
    action: 'exchange_code',
    codice: String(codice || '').trim().toUpperCase(),
    oauthCode,
  });
}

export async function getPatientStravaStatus(codice) {
  return await callPublicFunction('strava-sync', {
    action: 'status',
    codice: String(codice || '').trim().toUpperCase(),
  });
}

export async function syncPatientStravaToday(codice) {
  return await callPublicFunction('strava-sync', {
    action: 'sync_today',
    codice: String(codice || '').trim().toUpperCase(),
  });
}

export async function disconnectPatientStrava(codice) {
  return await callPublicFunction('strava-sync', {
    action: 'disconnect',
    codice: String(codice || '').trim().toUpperCase(),
  });
}
