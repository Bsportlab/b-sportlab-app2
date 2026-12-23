// Supabase Edge Function: strava-sync
// Collegamento Strava per Pazienti Amatori (abilitato per paziente con `allow_strava_amatore`):
// 1. OAuth2 Strava (`auth_url`, `exchange_code`, `disconnect`)
// 2. Sync deterministico durata / sport / intensita 4-livelli (NO AI per policy Strava)
// 3. Webhook Strava (`GET` hub.challenge handshake + `POST` aggiornamento automatico)

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Max-Age': '86400',
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

function getRomeIsoDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function getTodayRomeStartUnix(): number {
  const iso = getRomeIsoDate();
  const [y, m, d] = iso.split('-').map(Number);
  // Start of day in Rome (approx UTC-1h/UTC-2h safe window: midnight UTC - 2h)
  return Math.floor(Date.UTC(y, m - 1, d, 0, 0, 0) / 1000) - 7200;
}

function mapStravaSportToFitness(sportType: string): 'cycling' | 'running' | 'swimming' | 'gym' | 'walking' {
  const s = String(sportType || '').toLowerCase();
  if (s.includes('ride') || s.includes('cycling') || s.includes('bike')) return 'cycling';
  if (s.includes('run')) return 'running';
  if (s.includes('swim')) return 'swimming';
  if (s.includes('weight') || s.includes('crossfit') || s.includes('workout') || s.includes('yoga')) return 'gym';
  if (s.includes('walk') || s.includes('hike')) return 'walking';
  return 'cycling';
}

function inferIntensity4Levels(act: Record<string, unknown>, activityKind: string): 'recupero' | 'leggera' | 'media' | 'intensa' {
  const avgHr = Number(act.average_heartrate || 0) || 0;
  if (avgHr > 0) {
    if (avgHr < 118) return 'recupero';
    if (avgHr < 138) return 'leggera';
    if (avgHr < 158) return 'media';
    return 'intensa';
  }
  const elev = Number(act.total_elevation_gain || 0) || 0;
  const durH = Math.max(0.25, (Number(act.moving_time || 0) || 0) / 3600);
  const vamLike = elev / durH;
  if (activityKind === 'walking') return vamLike > 350 ? 'media' : 'leggera';
  if (vamLike > 650) return 'intensa';
  if (vamLike > 320) return 'media';
  return 'leggera';
}

function inferSlotFromLocalIso(startLocal: string): 'fasted' | 'morning' | 'lunch' | 'afternoon' | 'evening' {
  const m = String(startLocal || '').match(/T(\d{2}):/);
  const hh = m ? Number(m[1]) : 12;
  if (hh < 8) return 'fasted';
  if (hh < 12) return 'morning';
  if (hh < 15) return 'lunch';
  if (hh < 19) return 'afternoon';
  return 'evening';
}

function buildMappedWorkout(activities: Array<Record<string, unknown>>) {
  const todayIso = getRomeIsoDate();
  const todays = (activities || []).filter((a) => String(a.start_date_local || '').slice(0, 10) === todayIso);
  if (todays.length === 0) return null;

  // Se c'è più di un'attività oggi, prende la principale e somma durata/calorie
  const sorted = [...todays].sort((a, b) => (Number(b.moving_time) || 0) - (Number(a.moving_time) || 0));
  const primary = sorted[0];
  const activity = mapStravaSportToFitness(String(primary.sport_type || primary.type || ''));
  const totalSec = todays.reduce((acc, x) => acc + (Number(x.moving_time) || 0), 0);
  const durationMin = Math.max(10, Math.min(480, Math.round(totalSec / 60)));
  const intensity = inferIntensity4Levels(primary, activity);
  const slot = inferSlotFromLocalIso(String(primary.start_date_local || ''));
  const rawCalories = todays.reduce((acc, x) => acc + (Number(x.calories) || 0), 0);
  const kilojoules = todays.reduce((acc, x) => acc + (Number(x.kilojoules) || 0), 0);

  return {
    dateIso: todayIso,
    stravaActivityId: primary.id,
    activityName: todays.map((x) => String(x.name || '').trim()).filter(Boolean).join(' + ') || 'Allenamento Strava',
    sportType: String(primary.sport_type || primary.type || ''),
    activity,
    durationMin,
    intensity,
    slot,
    averageHeartrate: primary.average_heartrate ? Math.round(Number(primary.average_heartrate)) : null,
    rawCalories: Math.round(rawCalories),
    kilojoules: Math.round(kilojoules),
    startDateLocal: String(primary.start_date_local || ''),
  };
}

async function ensureValidStravaToken(
  sbUrl: string,
  sbServiceKey: string,
  conn: Record<string, unknown>,
  clientId: string,
  clientSecret: string,
): Promise<string | null> {
  const nowSec = Math.floor(Date.now() / 1000);
  const exp = Number(conn.expires_at || 0);
  if (conn.access_token && exp > nowSec + 120) {
    return String(conn.access_token);
  }
  const refRes = await fetch('https://www.strava.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'refresh_token',
      refresh_token: conn.refresh_token,
    }),
  });
  if (!refRes.ok) return null;
  const fresh = (await refRes.json()) as Record<string, unknown>;
  await fetch(`${sbUrl}/rest/v1/patient_strava_connections?codice=eq.${encodeURIComponent(String(conn.codice || ''))}`, {
    method: 'PATCH',
    headers: {
      apikey: sbServiceKey,
      Authorization: `Bearer ${sbServiceKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      access_token: fresh.access_token,
      refresh_token: fresh.refresh_token || conn.refresh_token,
      expires_at: Number(fresh.expires_at || nowSec + 18000),
      updated_at: new Date().toISOString(),
    }),
  });
  return String(fresh.access_token || '');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: CORS_HEADERS });
  }

  const urlObj = new URL(req.url);

  // ─── 1. STRAVA WEBHOOK VERIFICATION (GET hub.challenge) ──────────────────
  if (req.method === 'GET') {
    const mode = urlObj.searchParams.get('hub.mode');
    const token = urlObj.searchParams.get('hub.verify_token');
    const challenge = urlObj.searchParams.get('hub.challenge');
    const expectedToken = (Deno.env.get('STRAVA_VERIFY_TOKEN') || '').trim();
    if (mode === 'subscribe' && challenge && (!expectedToken || token === expectedToken)) {
      return jsonResponse({ 'hub.challenge': challenge }, 200);
    }
    return jsonResponse({ error: 'Verify token non valido' }, 403);
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const sbUrl = (Deno.env.get('SUPABASE_URL') || '').replace(/\/+$/, '');
  const sbServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const sbAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || sbServiceKey;
  const clientId = (Deno.env.get('STRAVA_CLIENT_ID') || '').trim();
  const clientSecret = (Deno.env.get('STRAVA_CLIENT_SECRET') || '').trim();

  if (!sbUrl || !sbServiceKey) {
    return jsonResponse({ error: 'Configurazione Supabase incompleta.' }, 500);
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonResponse({ error: 'Richiesta non valida.' }, 400);
    }

    // ─── 2. STRAVA WEBHOOK EVENT (POST) ────────────────────────────────────
    if (body.object_type === 'activity' && body.owner_id) {
      if (!clientId || !clientSecret) return jsonResponse({ ok: false }, 200);
      if (body.aspect_type !== 'create' && body.aspect_type !== 'update') {
        return jsonResponse({ ok: true, ignored: true }, 200);
      }

      const ownerId = Number(body.owner_id);
      const cRes = await fetch(
        `${sbUrl}/rest/v1/patient_strava_connections?strava_athlete_id=eq.${ownerId}&select=*`,
        { headers: { apikey: sbServiceKey, Authorization: `Bearer ${sbServiceKey}` } },
      );
      const cRows = cRes.ok ? await cRes.json() : [];
      const conn = Array.isArray(cRows) && cRows[0] ? cRows[0] : null;
      if (!conn) return jsonResponse({ ok: true, noConnection: true }, 200);

      const token = await ensureValidStravaToken(sbUrl, sbServiceKey, conn, clientId, clientSecret);
      if (!token) return jsonResponse({ ok: false, tokenError: true }, 200);

      const listRes = await fetch(
        `https://www.strava.com/api/v3/athlete/activities?after=${getTodayRomeStartUnix()}&per_page=10`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (listRes.ok) {
        const acts = (await listRes.json()) as Array<Record<string, unknown>>;
        // Scarica anche il dettaglio dell'attività appena creata per avere `calories` esatte
        const detailed: Array<Record<string, unknown>> = [];
        for (const a of acts || []) {
          const detRes = await fetch(`https://www.strava.com/api/v3/activities/${a.id}`, {
            headers: { Authorization: `Bearer ${token}` },
          }).catch(() => null);
          detailed.push(detRes && detRes.ok ? await detRes.json() : a);
        }
        const mapped = buildMappedWorkout(detailed);
        await fetch(
          `${sbUrl}/rest/v1/patient_strava_connections?codice=eq.${encodeURIComponent(String(conn.codice))}`,
          {
            method: 'PATCH',
            headers: {
              apikey: sbServiceKey,
              Authorization: `Bearer ${sbServiceKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              last_synced_at: new Date().toISOString(),
              last_activity: mapped,
              updated_at: new Date().toISOString(),
            }),
          },
        );
      }
      return jsonResponse({ ok: true });
    }

    const action = String(body.action || '').trim();
    const codice = String(body.codice || '').trim().toUpperCase();
    if (!codice) {
      return jsonResponse({ error: 'Codice paziente mancante.' }, 400);
    }

    // ─── 3. VISTA DOTTORE: STATO STRAVA DEL PAZIENTE ───────────────────────
    if (action === 'doctor_summary') {
      const auth = req.headers.get('Authorization') || '';
      if (!auth.startsWith('Bearer ')) return jsonResponse({ error: 'Non autorizzato' }, 401);
      const uRes = await fetch(`${sbUrl}/auth/v1/user`, {
        headers: { apikey: sbAnonKey, Authorization: auth },
      });
      if (!uRes.ok) return jsonResponse({ error: 'Sessione dottore non valida' }, 401);

      const cRes = await fetch(
        `${sbUrl}/rest/v1/patient_strava_connections?codice=eq.${encodeURIComponent(codice)}&select=codice,strava_athlete_id,athlete_name,last_synced_at,last_activity`,
        { headers: { apikey: sbServiceKey, Authorization: `Bearer ${sbServiceKey}` } },
      );
      const rows = cRes.ok ? await cRes.json() : [];
      const row = Array.isArray(rows) && rows[0] ? rows[0] : null;
      return jsonResponse({
        connected: Boolean(row),
        athleteName: row?.athlete_name || null,
        lastSyncedAt: row?.last_synced_at || null,
        lastActivity: row?.last_activity || null,
      });
    }

    // Verifica che il paziente sia attivo e abilitato a Strava dal Dottore
    const pRes = await fetch(
      `${sbUrl}/rest/v1/pazienti?codice=eq.${encodeURIComponent(codice)}&select=codice,attivo,piano_dati`,
      { headers: { apikey: sbServiceKey, Authorization: `Bearer ${sbServiceKey}` } },
    );
    const pRows = pRes.ok ? await pRes.json() : [];
    const patientRow = Array.isArray(pRows) && pRows[0] ? pRows[0] : null;
    const pianoDati = (patientRow?.piano_dati as Record<string, unknown>) || {};
    const stravaAllowed = Boolean(patientRow?.attivo && (patientRow?.allow_strava_amatore || pianoDati.allow_strava_amatore));

    if (!stravaAllowed) {
      return jsonResponse({ error: 'Collegamento Strava non abilitato dal medico.' }, 403);
    }

    if (!clientId || !clientSecret) {
      return jsonResponse({ error: 'STRAVA_CLIENT_ID / STRAVA_CLIENT_SECRET non configurati nei Secrets Supabase.' }, 500);
    }

    if (action === 'auth_url') {
      const redirectUri = String(body.redirectUri || '').trim();
      if (!redirectUri) return jsonResponse({ error: 'Redirect URI mancante.' }, 400);
      const state = `STRAVA_${codice}`;
      const authUrl = `https://www.strava.com/oauth/authorize?client_id=${encodeURIComponent(clientId)}&response_type=code&redirect_uri=${encodeURIComponent(redirectUri)}&approval_prompt=auto&scope=${encodeURIComponent('activity:read_all')}&state=${encodeURIComponent(state)}`;
      return jsonResponse({ url: authUrl });
    }

    if (action === 'exchange_code') {
      const oauthCode = String(body.oauthCode || '').trim();
      if (!oauthCode) return jsonResponse({ error: 'Codice autorizzazione Strava mancante.' }, 400);

      const tokRes = await fetch('https://www.strava.com/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          code: oauthCode,
          grant_type: 'authorization_code',
        }),
      });
      if (!tokRes.ok) {
        const errTxt = await tokRes.text().catch(() => '');
        return jsonResponse({ error: `Errore collegamento Strava (${tokRes.status}): ${errTxt.slice(0, 180)}` }, 502);
      }
      const tokData = (await tokRes.json()) as Record<string, unknown>;
      const ath = (tokData.athlete as Record<string, unknown>) || {};
      const athleteName = [ath.firstname, ath.lastname].filter(Boolean).join(' ').trim() || String(ath.username || 'Atleta Strava');

      const accessToken = String(tokData.access_token || '');
      let mappedWorkout = null;
      if (accessToken) {
        const listRes = await fetch(
          `https://www.strava.com/api/v3/athlete/activities?after=${getTodayRomeStartUnix()}&per_page=10`,
          { headers: { Authorization: `Bearer ${accessToken}` } },
        ).catch(() => null);
        if (listRes && listRes.ok) {
          const acts = (await listRes.json()) as Array<Record<string, unknown>>;
          const detailed: Array<Record<string, unknown>> = [];
          for (const a of (acts || []).slice(0, 4)) {
            const detRes = await fetch(`https://www.strava.com/api/v3/activities/${a.id}`, {
              headers: { Authorization: `Bearer ${accessToken}` },
            }).catch(() => null);
            detailed.push(detRes && detRes.ok ? await detRes.json() : a);
          }
          mappedWorkout = buildMappedWorkout(detailed);
        }
      }

      await fetch(`${sbUrl}/rest/v1/patient_strava_connections?on_conflict=codice`, {
        method: 'POST',
        headers: {
          apikey: sbServiceKey,
          Authorization: `Bearer ${sbServiceKey}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates',
        },
        body: JSON.stringify({
          codice,
          strava_athlete_id: ath.id ? Number(ath.id) : null,
          athlete_name: athleteName,
          access_token: accessToken,
          refresh_token: String(tokData.refresh_token || ''),
          expires_at: Number(tokData.expires_at || Math.floor(Date.now() / 1000) + 18000),
          last_synced_at: new Date().toISOString(),
          last_activity: mappedWorkout,
          updated_at: new Date().toISOString(),
        }),
      });

      return jsonResponse({
        connected: true,
        athleteName,
        lastSyncedAt: new Date().toISOString(),
        todayWorkout: mappedWorkout,
      });
    }

    if (action === 'disconnect') {
      const cRes = await fetch(
        `${sbUrl}/rest/v1/patient_strava_connections?codice=eq.${encodeURIComponent(codice)}&select=access_token`,
        { headers: { apikey: sbServiceKey, Authorization: `Bearer ${sbServiceKey}` } },
      );
      const rows = cRes.ok ? await cRes.json() : [];
      const tok = rows?.[0]?.access_token;
      if (tok) {
        fetch('https://www.strava.com/oauth/deauthorize', {
          method: 'POST',
          headers: { Authorization: `Bearer ${tok}` },
        }).catch(() => {});
      }
      await fetch(`${sbUrl}/rest/v1/patient_strava_connections?codice=eq.${encodeURIComponent(codice)}`, {
        method: 'DELETE',
        headers: { apikey: sbServiceKey, Authorization: `Bearer ${sbServiceKey}` },
      });
      return jsonResponse({ connected: false });
    }

    // ─── 4. STATUS / SYNC TODAY ────────────────────────────────────────────
    const cRes = await fetch(
      `${sbUrl}/rest/v1/patient_strava_connections?codice=eq.${encodeURIComponent(codice)}&select=*`,
      { headers: { apikey: sbServiceKey, Authorization: `Bearer ${sbServiceKey}` } },
    );
    const cRows = cRes.ok ? await cRes.json() : [];
    const conn = Array.isArray(cRows) && cRows[0] ? cRows[0] : null;
    if (!conn) {
      return jsonResponse({ connected: false, todayWorkout: null });
    }

    if (action === 'status') {
      const todayIso = getRomeIsoDate();
      const cached = conn.last_activity && conn.last_activity.dateIso === todayIso ? conn.last_activity : null;
      return jsonResponse({
        connected: true,
        athleteName: conn.athlete_name || null,
        lastSyncedAt: conn.last_synced_at || null,
        todayWorkout: cached,
      });
    }

    if (action === 'sync_today') {
      const token = await ensureValidStravaToken(sbUrl, sbServiceKey, conn, clientId, clientSecret);
      if (!token) {
        return jsonResponse({ error: 'Token Strava scaduto: ricollega Strava.' }, 401);
      }
      const listRes = await fetch(
        `https://www.strava.com/api/v3/athlete/activities?after=${getTodayRomeStartUnix()}&per_page=10`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!listRes.ok) {
        const errTxt = await listRes.text().catch(() => '');
        return jsonResponse({ error: `Errore sync Strava (${listRes.status}): ${errTxt.slice(0, 150)}` }, 502);
      }
      const acts = (await listRes.json()) as Array<Record<string, unknown>>;
      const detailed: Array<Record<string, unknown>> = [];
      for (const a of (acts || []).slice(0, 4)) {
        const detRes = await fetch(`https://www.strava.com/api/v3/activities/${a.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => null);
        detailed.push(detRes && detRes.ok ? await detRes.json() : a);
      }
      const mapped = buildMappedWorkout(detailed);
      const nowIso = new Date().toISOString();
      await fetch(`${sbUrl}/rest/v1/patient_strava_connections?codice=eq.${encodeURIComponent(codice)}`, {
        method: 'PATCH',
        headers: {
          apikey: sbServiceKey,
          Authorization: `Bearer ${sbServiceKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          last_synced_at: nowIso,
          last_activity: mapped,
          updated_at: nowIso,
        }),
      });
      return jsonResponse({
        connected: true,
        athleteName: conn.athlete_name || null,
        lastSyncedAt: nowIso,
        todayWorkout: mapped,
      });
    }

    return jsonResponse({ error: 'Azione non riconosciuta.' }, 400);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return jsonResponse({ error: msg || 'Errore interno strava-sync' }, 500);
  }
});
