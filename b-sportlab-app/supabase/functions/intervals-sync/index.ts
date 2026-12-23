// Supabase Edge Function: intervals-sync
// Gestisce in modo 100% riservato al Dottore:
// 1. Importazione automatica kJ programmati da Intervals.icu (`import_week`)
// 2. Sync & Report Previsto vs Svolto con controllo scarto > 10% (`sync_reports` + Webhook istantaneo Intervals.icu)
// 3. Invio Notifiche Web Push (Livello B) tramite VAPID (`save_push_sub`, `test_push`, `get_vapid_public_key`)

import webpush from 'npm:web-push@3.6.7';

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

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function htmlResponse(html: string, status = 200) {
  return new Response(html, {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'text/html; charset=utf-8' },
  });
}

function isoToDMY(iso: string): string {
  const m = String(iso || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return '';
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function dmyToIso(dmy: string): string {
  const s = String(dmy || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return '';
  return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

function getRomeIsoDate(offsetDays = 0): string {
  const now = new Date();
  const romeNow = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const [y, m, d] = romeNow.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return utcDate.toISOString().slice(0, 10);
}

function getIntervalsAuthHeader(apiKey: string): string {
  return `Basic ${btoa(`API_KEY:${apiKey}`)}`;
}

async function verifyDoctorAuth(req: Request, sbUrl: string, sbKey: string): Promise<boolean> {
  const auth = req.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ') || !sbUrl || !sbKey) return false;
  const res = await fetch(`${sbUrl}/auth/v1/user`, {
    headers: {
      apikey: sbKey,
      Authorization: auth,
    },
  });
  return res.ok;
}

function extractPlannedKjFromDay(pianoDati: Record<string, unknown>, targetIso: string): number {
  const days = Array.isArray(pianoDati?.giorni_atleta) ? pianoDati.giorni_atleta : [];
  const targetDMY = isoToDMY(targetIso);
  for (const rawDay of days) {
    const g = (rawDay as Record<string, unknown>) || {};
    const gData = String(g.data || '').trim();
    const gIso = dmyToIso(gData);
    if (gData === targetDMY || gIso === targetIso) {
      const val = parseFloat(String(g.kj ?? 0).replace(',', '.'));
      return Number.isFinite(val) ? Math.max(0, Math.round(val)) : 0;
    }
  }
  return 0;
}

async function sendWebPushAlerts(
  sbUrl: string,
  sbServiceKey: string,
  payloadObj: { title: string; body: string; url?: string; tag?: string },
): Promise<{ sent: number; failed: number; totalSubs: number; lastError: string }> {
  const vapidPub = (Deno.env.get('VAPID_PUBLIC_KEY') || '').trim();
  const vapidPriv = (Deno.env.get('VAPID_PRIVATE_KEY') || '').trim();
  const vapidSubject = (Deno.env.get('VAPID_SUBJECT') || 'mailto:federicobaldassarre00@gmail.com').trim();
  if (!vapidPub || !vapidPriv) {
    return { sent: 0, failed: 0, totalSubs: 0, lastError: 'VAPID_PUBLIC_KEY o VAPID_PRIVATE_KEY mancanti nei Secrets Supabase.' };
  }

  webpush.setVapidDetails(vapidSubject, vapidPub, vapidPriv);

  const subRes = await fetch(`${sbUrl}/rest/v1/doctor_push_subscriptions?select=*`, {
    headers: {
      apikey: sbServiceKey,
      Authorization: `Bearer ${sbServiceKey}`,
    },
  });
  if (!subRes.ok) {
    return { sent: 0, failed: 0, totalSubs: 0, lastError: `Errore lettura sottoscrizioni (${subRes.status})` };
  }
  const subs = (await subRes.json()) as Array<{ endpoint: string; p256dh: string; auth: string }>;
  if (!Array.isArray(subs) || subs.length === 0) {
    return { sent: 0, failed: 0, totalSubs: 0, lastError: '' };
  }

  let sent = 0;
  let failed = 0;
  let lastError = '';
  const msgStr = JSON.stringify(payloadObj);

  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        msgStr,
      );
      sent += 1;
    } catch (err: unknown) {
      failed += 1;
      const errObj = err as { statusCode?: number; body?: string; message?: string };
      const statusCode = errObj?.statusCode;
      lastError = `${statusCode ? `HTTP ${statusCode} ` : ''}${errObj?.body || errObj?.message || 'Push error'}`.slice(0, 160);
      if (statusCode === 404 || statusCode === 410) {
        fetch(`${sbUrl}/rest/v1/doctor_push_subscriptions?endpoint=eq.${encodeURIComponent(sub.endpoint)}`, {
          method: 'DELETE',
          headers: {
            apikey: sbServiceKey,
            Authorization: `Bearer ${sbServiceKey}`,
          },
        }).catch(() => {});
      }
    }
  }
  return { sent, failed, totalSubs: subs.length, lastError };
}

async function processActivityForIntegration(opts: {
  sbUrl: string;
  sbServiceKey: string;
  integration: Record<string, unknown>;
  patientRow: Record<string, unknown>;
  activity: Record<string, unknown>;
  shouldNotifyPush: boolean;
}) {
  const { sbUrl, sbServiceKey, integration, patientRow, activity, shouldNotifyPush } = opts;
  const actId = String(activity.id || '').trim();
  const actDateIso = String(activity.start_date_local || activity.start_date || '').slice(0, 10);
  if (!actId || !actDateIso) return null;

  const rawJoules = Number(activity.icu_joules ?? activity.joules ?? 0) || 0;
  const actualKj = rawJoules > 5000 ? Math.round(rawJoules / 1000) : Math.round(rawJoules);
  const movingTimeSec = Math.max(0, Math.round(Number(activity.moving_time ?? activity.elapsed_time ?? 0) || 0));
  // Se l'attività non ha misuratore di potenza (0 kJ) e durata 0, salta
  if (actualKj <= 0 && movingTimeSec <= 0) return null;

  const pianoDati = (patientRow.piano_dati as Record<string, unknown>) || {};
  const anag = (pianoDati.anagrafica as Record<string, unknown>) || {};
  const patientName = [anag.nome, anag.cognome].filter(Boolean).join(' ').trim() || String(patientRow.codice || '');
  const plannedKj = extractPlannedKjFromDay(pianoDati, actDateIso);
  const thresholdPct = Math.max(1, Number(integration.intervals_threshold_pct ?? 10) || 10);
  const alertEnabled = integration.intervals_alert_enabled !== false;

  const deltaKj = actualKj - plannedKj;
  let deltaPct = 0;
  let exceedsThreshold = false;
  if (plannedKj > 0 && actualKj > 0) {
    deltaPct = Math.round(((actualKj - plannedKj) / plannedKj) * 1000) / 10;
    exceedsThreshold = Math.abs(deltaPct) > thresholdPct;
  } else if (plannedKj === 0 && actualKj >= 150) {
    deltaPct = 100;
    exceedsThreshold = true;
  }

  const athId = String(integration.intervals_athlete_id || '').trim();

  // Verifica se questa attività è già stata notificata per evitare doppie push
  let alreadyNotified = false;
  const chkRes = await fetch(
    `${sbUrl}/rest/v1/intervals_activity_reports?intervals_athlete_id=eq.${encodeURIComponent(athId)}&activity_id=eq.${encodeURIComponent(actId)}&select=id,notified`,
    {
      headers: {
        apikey: sbServiceKey,
        Authorization: `Bearer ${sbServiceKey}`,
      },
    },
  );
  if (chkRes.ok) {
    const existing = await chkRes.json();
    if (Array.isArray(existing) && existing[0]?.notified) {
      alreadyNotified = true;
    }
  }

  let notifiedNow = alreadyNotified;
  if (shouldNotifyPush && alertEnabled && exceedsThreshold && !alreadyNotified) {
    const sign = deltaPct > 0 ? '+' : '';
    const actTitle = String(activity.name || 'Allenamento').trim();
    const pushRes = await sendWebPushAlerts(sbUrl, sbServiceKey, {
      title: `B-sportlab • ${patientName} (${sign}${deltaPct}%)`,
      body: `Svolti ${actualKj} kJ vs ${plannedKj} kJ previsti (${actTitle}, ${isoToDMY(actDateIso)})`,
      url: '/',
      tag: `intervals_${athId}_${actId}`,
    });
    if (pushRes.sent > 0) notifiedNow = true;
  }

  const upsertPayload = {
    codice: String(patientRow.codice || integration.codice || '').trim().toUpperCase(),
    patient_id: String(patientRow.patient_id || integration.patient_id || ''),
    patient_name: patientName,
    intervals_athlete_id: athId,
    activity_id: actId,
    activity_date: actDateIso,
    activity_name: String(activity.name || 'Allenamento').trim(),
    planned_kj: plannedKj,
    actual_kj: actualKj,
    moving_time_sec: movingTimeSec,
    delta_kj: deltaKj,
    delta_pct: deltaPct,
    exceeds_threshold: exceedsThreshold,
    notified: notifiedNow,
  };

  await fetch(`${sbUrl}/rest/v1/intervals_activity_reports?on_conflict=intervals_athlete_id,activity_id`, {
    method: 'POST',
    headers: {
      apikey: sbServiceKey,
      Authorization: `Bearer ${sbServiceKey}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    },
    body: JSON.stringify(upsertPayload),
  });

  return upsertPayload;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: CORS_HEADERS });
  }

  const sbUrl = (Deno.env.get('SUPABASE_URL') || '').replace(/\/+$/, '');
  const sbServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const sbAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || sbServiceKey;
  const intervalsKey = (Deno.env.get('INTERVALS_API_KEY') || '').trim();

  if (!sbUrl || !sbServiceKey) {
    return jsonResponse({ error: 'Configurazione Supabase incompleta (SERVICE_ROLE_KEY).' }, 500);
  }

  try {
    const urlObj = new URL(req.url);

    // ─── 0. OAUTH CALLBACK INTERVALS.ICU (autorizzazione atleta OAuth App) ───
    if (req.method === 'GET' && urlObj.searchParams.get('code')) {
      const code = String(urlObj.searchParams.get('code') || '').trim();
      const ivClientId = (Deno.env.get('INTERVALS_CLIENT_ID') || '').trim();
      const ivClientSecret = (Deno.env.get('INTERVALS_CLIENT_SECRET') || '').trim();
      if (!ivClientId || !ivClientSecret) {
        return htmlResponse(
          '<!doctype html><html><body style="font-family:sans-serif;padding:24px;max-width:520px;margin:auto;">' +
            '<h2>Configurazione incompleta</h2>' +
            '<p>Imposta <code>INTERVALS_CLIENT_ID</code> e <code>INTERVALS_CLIENT_SECRET</code> nei Secrets di Supabase per completare il collegamento OAuth Intervals.icu.</p>' +
            '</body></html>',
          500,
        );
      }

      const formBody = new URLSearchParams({
        client_id: ivClientId,
        client_secret: ivClientSecret,
        code,
      });
      const tokRes = await fetch('https://intervals.icu/api/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formBody.toString(),
      });
      const tokData = (await tokRes.json().catch(() => ({}))) as {
        access_token?: string;
        athlete?: { id?: string; name?: string };
        error?: string;
      };
      if (!tokRes.ok || !tokData?.access_token) {
        return htmlResponse(
          '<!doctype html><html><body style="font-family:sans-serif;padding:24px;max-width:520px;margin:auto;">' +
            '<h2>❌ Autorizzazione non riuscita</h2>' +
            `<p>${escapeHtml(String(tokData?.error || `HTTP ${tokRes.status}`))}</p>` +
            '</body></html>',
          400,
        );
      }

      const authAthleteName = escapeHtml(String(tokData.athlete?.name || 'Atleta'));
      const authAthleteId = escapeHtml(String(tokData.athlete?.id || ''));
      return htmlResponse(
        '<!doctype html><html><body style="font-family:-apple-system,sans-serif;padding:28px;max-width:520px;margin:auto;text-align:center;">' +
          '<h2 style="color:#15803D;">✅ Intervals.icu collegato!</h2>' +
          `<p style="font-size:16px;color:#0F172A;">Grazie <strong>${authAthleteName}</strong>${authAthleteId ? ` (ID: <code>${authAthleteId}</code>)` : ''}.</p>` +
          '<p style="font-size:14px;color:#475569;">Il tuo profilo è ora autorizzato con B-sportlab. Puoi chiudere questa pagina.</p>' +
          '</body></html>',
      );
    }

    const body = req.method === 'POST' ? await req.json().catch(() => null) : null;

    // ─── 1. WEBHOOK ISTANTANEO DA INTERVALS.ICU ───────────────────────────────
    if (body && Array.isArray(body.events)) {
      const expectedSecret = (Deno.env.get('INTERVALS_WEBHOOK_SECRET') || '').trim();
      const incomingSecret = String(
        body.secret || urlObj.searchParams.get('secret') || req.headers.get('x-webhook-secret') || '',
      ).trim();
      if (expectedSecret && incomingSecret !== expectedSecret) {
        return jsonResponse({ error: 'Webhook secret non valido.' }, 401);
      }

      const processed: unknown[] = [];
      const touchedCodes = new Set<string>();
      for (const ev of body.events as Array<Record<string, unknown>>) {
        const evType = String(ev.type || '').trim().toUpperCase();
        if (evType !== 'ACTIVITY_UPLOADED' && evType !== 'ACTIVITY_ANALYZED' && evType !== 'ACTIVITY_UPDATED') continue;
        const athId = String(ev.athlete_id || '').trim();
        let act = (ev.activity as Record<string, unknown>) || null;
        if (!athId || !act) continue;

        const rawActJoules = Number(act.icu_joules ?? act.joules ?? 0) || 0;
        const actId = String(act.id || '').trim();
        if (rawActJoules <= 0 && actId && intervalsKey) {
          try {
            const fullActRes = await fetch(
              `https://intervals.icu/api/v1/activity/${encodeURIComponent(actId)}`,
              { headers: { Authorization: getIntervalsAuthHeader(intervalsKey) } },
            );
            if (fullActRes.ok) {
              const fullAct = (await fullActRes.json().catch(() => null)) as Record<string, unknown> | null;
              if (fullAct && typeof fullAct === 'object') {
                act = { ...act, ...fullAct };
              }
            }
          } catch (_) {
            // Fallback silenzioso sui dati del payload webhook
          }
        }

        const intRes = await fetch(
          `${sbUrl}/rest/v1/doctor_athlete_integrations?intervals_athlete_id=eq.${encodeURIComponent(athId)}&select=*`,
          {
            headers: { apikey: sbServiceKey, Authorization: `Bearer ${sbServiceKey}` },
          },
        );
        if (!intRes.ok) continue;
        const integrations = (await intRes.json()) as Array<Record<string, unknown>>;
        for (const integ of integrations || []) {
          const cod = String(integ.codice || '').trim().toUpperCase();
          if (!cod) continue;
          const pRes = await fetch(
            `${sbUrl}/rest/v1/pazienti?codice=eq.${encodeURIComponent(cod)}&select=codice,patient_id,attivo,piano_dati`,
            { headers: { apikey: sbServiceKey, Authorization: `Bearer ${sbServiceKey}` } },
          );
          const pRows = pRes.ok ? await pRes.json() : [];
          const patientRow = Array.isArray(pRows) && pRows[0] ? pRows[0] : null;
          if (!patientRow) continue;

          const row = await processActivityForIntegration({
            sbUrl,
            sbServiceKey,
            integration: integ,
            patientRow,
            activity: act,
            shouldNotifyPush: true,
          });
          if (row) {
            processed.push(row);
            touchedCodes.add(cod);
          }
        }
      }

      for (const cod of touchedCodes) {
        await fetch(`${sbUrl}/rest/v1/doctor_athlete_integrations?codice=eq.${encodeURIComponent(cod)}`, {
          method: 'PATCH',
          headers: {
            apikey: sbServiceKey,
            Authorization: `Bearer ${sbServiceKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ last_synced_at: new Date().toISOString() }),
        }).catch(() => {});
      }

      return jsonResponse({ ok: true, processedCount: processed.length });
    }

    // ─── 2. VERIFICA AUTH DOTTORE O CRON ──────────────────────────────────────
    const cronSecret = (Deno.env.get('CRON_SECRET') || '').trim();
    const authHdr = req.headers.get('Authorization') || '';
    const isCronAuth = Boolean(
      (cronSecret && authHdr === `Bearer ${cronSecret}`) ||
      authHdr === `Bearer ${sbServiceKey}`,
    );
    const isDoctor = await verifyDoctorAuth(req, sbUrl, sbAnonKey || sbServiceKey);

    if (!isDoctor && !isCronAuth) {
      return jsonResponse({ error: 'Accesso riservato al Dottore autenticato.' }, 401);
    }

    const action = String(body?.action || urlObj.searchParams.get('action') || '').trim();

    if (action === 'get_vapid_public_key') {
      const publicKey = (Deno.env.get('VAPID_PUBLIC_KEY') || '').trim();
      if (!publicKey) {
        return jsonResponse({ error: 'VAPID_PUBLIC_KEY non configurata nei Secrets Supabase.' }, 500);
      }
      return jsonResponse({ publicKey });
    }

    if (action === 'save_push_sub') {
      const sub = body?.subscription as { endpoint?: string; keys?: { p256dh?: string; auth?: string } } | undefined;
      if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
        return jsonResponse({ error: 'Sottoscrizione Web Push non valida.' }, 400);
      }
      const saveRes = await fetch(`${sbUrl}/rest/v1/doctor_push_subscriptions?on_conflict=endpoint`, {
        method: 'POST',
        headers: {
          apikey: sbServiceKey,
          Authorization: `Bearer ${sbServiceKey}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates',
        },
        body: JSON.stringify({
          endpoint: sub.endpoint,
          p256dh: sub.keys.p256dh,
          auth: sub.keys.auth,
          user_agent: String(body?.userAgent || '').slice(0, 200),
          updated_at: new Date().toISOString(),
        }),
      });
      if (!saveRes.ok) {
        return jsonResponse({ error: 'Errore salvataggio sottoscrizione push.' }, 500);
      }
      return jsonResponse({ ok: true });
    }

    if (action === 'test_push') {
      const pushRes = await sendWebPushAlerts(sbUrl, sbServiceKey, {
        title: 'B-sportlab • Notifiche attive',
        body: 'Riceverai qui gli alert quando un atleta supera il ±10% dei kJ previsti su Intervals.icu o ha un piano in scadenza.',
        url: '/',
        tag: 'bsportlab-test',
      });
      return jsonResponse({ ok: pushRes.sent > 0, ...pushRes });
    }

    if (action === 'check_expiring_push') {
      const pRes = await fetch(
        `${sbUrl}/rest/v1/pazienti?select=codice,attivo,metodo,patient_id,aggiornato_il,piano_dati&attivo=eq.true&order=aggiornato_il.desc`,
        {
          headers: {
            apikey: sbServiceKey,
            Authorization: `Bearer ${sbServiceKey}`,
          },
        },
      );
      if (!pRes.ok) {
        return jsonResponse({ error: 'Errore lettura piani su Supabase.' }, 502);
      }
      const allPatients = ((await pRes.json()) as Array<Record<string, unknown>>) || [];
      const tomorrowIso = getRomeIsoDate(1);
      const tomorrowDMY = isoToDMY(tomorrowIso);

      const latestByPatient = new Map<string, Record<string, unknown>>();
      for (const p of allPatients) {
        const piano = (p.piano_dati as Record<string, unknown>) || {};
        const metodo = String(piano.metodo || p.metodo || '');
        if (metodo !== 'ATLETA' && metodo !== 'KJ') continue;
        if (piano.allow_self_kj_atleta || p.allow_self_kj_atleta) continue;

        const key = String(p.patient_id || piano.patient_id || p.codice || '');
        const prev = latestByPatient.get(key);
        const curTs = new Date(String(p.aggiornato_il || 0)).getTime() || 0;
        const prevTs = prev ? (new Date(String(prev.aggiornato_il || 0)).getTime() || 0) : -1;
        if (!prev || curTs > prevTs) {
          latestByPatient.set(key, p);
        }
      }

      const expiringTomorrow: Array<{ codice: string; fullName: string; endDate: string }> = [];
      for (const p of latestByPatient.values()) {
        const piano = (p.piano_dati as Record<string, unknown>) || {};
        const days = Array.isArray(piano.giorni_atleta) ? piano.giorni_atleta : [];
        if (days.length === 0) continue;
        const lastDay = (days[days.length - 1] as Record<string, unknown>) || {};
        const lastIso = dmyToIso(String(lastDay.data || ''));
        if (lastIso === tomorrowIso) {
          const anag = (piano.anagrafica as Record<string, unknown>) || {};
          const fullName = [anag.nome, anag.cognome].filter(Boolean).join(' ').trim() || String(p.codice || '');
          expiringTomorrow.push({
            codice: String(p.codice || ''),
            fullName,
            endDate: String(lastDay.data || tomorrowDMY),
          });
        }
      }

      if (expiringTomorrow.length === 0) {
        return jsonResponse({ ok: true, tomorrow: tomorrowIso, expiringCount: 0, sent: 0 });
      }

      const title = expiringTomorrow.length === 1
        ? '⏰ B-sportlab • Piano in scadenza domani'
        : `⏰ B-sportlab • ${expiringTomorrow.length} piani scadono domani`;
      const pushBody = expiringTomorrow.length === 1
        ? `${expiringTomorrow[0].fullName} (${expiringTomorrow[0].codice}) termina domani ${expiringTomorrow[0].endDate}.`
        : `${expiringTomorrow.map((x) => `${x.fullName} (${x.codice})`).join(', ')} • scadenza ${tomorrowDMY}.`;

      const pushRes = await sendWebPushAlerts(sbUrl, sbServiceKey, {
        title,
        body: pushBody,
        url: '/',
        tag: `bsportlab-expiring-${tomorrowIso}`,
      });

      return jsonResponse({
        ok: true,
        tomorrow: tomorrowIso,
        expiringCount: expiringTomorrow.length,
        ...pushRes,
      });
    }

    if (!intervalsKey) {
      return jsonResponse({ error: 'INTERVALS_API_KEY non configurata nei Secrets di Supabase.' }, 500);
    }

    // ─── 3. IMPORTAZIONE PROGRAMMA FUTURO DA INTERVALS.ICU ──────────────────
    if (action === 'import_week') {
      const athleteId = String(body?.athleteId || '').trim();
      const startIso = dmyToIso(String(body?.startDate || '')) || getRomeIsoDate(0);
      const numDays = Math.max(1, Math.min(21, Number(body?.numDays) || 7));
      if (!athleteId) {
        return jsonResponse({ error: 'Inserisci l’Athlete ID di Intervals.icu (es. i12345).' }, 400);
      }

      const [sy, sm, sd] = startIso.split('-').map(Number);
      const endDate = new Date(Date.UTC(sy, sm - 1, sd + numDays - 1));
      const endIso = endDate.toISOString().slice(0, 10);

      const ivRes = await fetch(
        `https://intervals.icu/api/v1/athlete/${encodeURIComponent(athleteId)}/events?oldest=${startIso}&newest=${endIso}&resolve=true`,
        {
          headers: { Authorization: getIntervalsAuthHeader(intervalsKey) },
        },
      );
      if (!ivRes.ok) {
        const errTxt = await ivRes.text().catch(() => '');
        return jsonResponse({ error: `Errore Intervals.icu (${ivRes.status}): ${errTxt.slice(0, 180)}` }, 502);
      }
      const events = (await ivRes.json()) as Array<Record<string, unknown>>;

      const byIso = new Map<string, { kj: number; titles: string[]; movingTimeSec: number; hasUnstructured: boolean }>();
      for (const ev of events || []) {
        const cat = String(ev.category || '').toUpperCase();
        if (cat && cat !== 'WORKOUT' && cat !== 'RACE_A' && cat !== 'RACE_B' && cat !== 'RACE_C') continue;
        const evIso = String(ev.start_date_local || '').slice(0, 10);
        if (!evIso) continue;

        const wDoc = (ev.workout_doc as Record<string, unknown>) || {};
        const wDocWatts = Number(wDoc.average_watts ?? 0) || 0;
        const wDocDur = Number(wDoc.duration ?? 0) || 0;
        const wDocComputedJoules = wDocWatts > 0 && wDocDur > 0 ? Math.round(wDocWatts * wDocDur) : 0;
        const resolvedWDocJoules = Number(wDoc.joules ?? 0) || wDocComputedJoules;
        const evJoules = Number(ev.joules ?? ev.icu_joules ?? 0) || 0;
        // Preferiamo i kJ risolti in workout_doc sulla FTP attuale (resolve=true) rispetto a ev.joules cachato
        const rawJoules = resolvedWDocJoules > 0 ? resolvedWDocJoules : evJoules;
        const kj = rawJoules > 5000 ? Math.round(rawJoules / 1000) : Math.round(rawJoules);
        const dur = Math.max(0, Math.round(wDocDur > 0 ? wDocDur : Number(ev.moving_time ?? 0) || 0));
        const name = String(ev.name || '').trim();

        const curr = byIso.get(evIso) || { kj: 0, titles: [], movingTimeSec: 0, hasUnstructured: false };
        curr.kj += kj;
        curr.movingTimeSec += dur;
        if (name) curr.titles.push(name);
        if (kj === 0 && (name || dur > 0)) curr.hasUnstructured = true;
        byIso.set(evIso, curr);
      }

      const days: Array<Record<string, unknown>> = [];
      for (let idx = 0; idx < numDays; idx++) {
        const dObj = new Date(Date.UTC(sy, sm - 1, sd + idx));
        const iso = dObj.toISOString().slice(0, 10);
        const info = byIso.get(iso) || { kj: 0, titles: [], movingTimeSec: 0, hasUnstructured: false };
        days.push({
          dateIso: iso,
          dateDMY: isoToDMY(iso),
          kj: info.kj,
          titles: info.titles,
          movingTimeSec: info.movingTimeSec,
          hasUnstructured: info.hasUnstructured,
        });
      }

      return jsonResponse({ ok: true, athleteId, startIso, endIso, days });
    }

    // ─── 4. SYNC REPORT PREVISTO VS SVOLTO ───────────────────────────────────
    if (action === 'sync_reports') {
      const targetCodice = String(body?.codice || '').trim().toUpperCase();
      const daysBack = Math.max(1, Math.min(30, Number(body?.daysBack) || 7));
      const oldestIso = getRomeIsoDate(-daysBack);
      const newestIso = getRomeIsoDate(0);

      let integQuery = `${sbUrl}/rest/v1/doctor_athlete_integrations?select=*`;
      if (targetCodice) integQuery += `&codice=eq.${encodeURIComponent(targetCodice)}`;
      const iRes = await fetch(integQuery, {
        headers: { apikey: sbServiceKey, Authorization: `Bearer ${sbServiceKey}` },
      });
      if (!iRes.ok) {
        return jsonResponse({ error: 'Errore lettura integrazioni Intervals.' }, 500);
      }
      const integrations = ((await iRes.json()) as Array<Record<string, unknown>>) || [];
      const activeList = integrations.filter((x) => String(x.intervals_athlete_id || '').trim() !== '');

      const syncedReports: unknown[] = [];
      let totalPushTriggered = 0;

      for (const integ of activeList) {
        const cod = String(integ.codice || '').trim().toUpperCase();
        const athId = String(integ.intervals_athlete_id || '').trim();
        if (!cod || !athId) continue;

        const pRes = await fetch(
          `${sbUrl}/rest/v1/pazienti?codice=eq.${encodeURIComponent(cod)}&select=codice,patient_id,attivo,piano_dati`,
          { headers: { apikey: sbServiceKey, Authorization: `Bearer ${sbServiceKey}` } },
        );
        const pRows = pRes.ok ? await pRes.json() : [];
        const patientRow = Array.isArray(pRows) && pRows[0] ? pRows[0] : null;
        if (!patientRow) continue;

        const actRes = await fetch(
          `https://intervals.icu/api/v1/athlete/${encodeURIComponent(athId)}/activities?oldest=${oldestIso}&newest=${newestIso}`,
          { headers: { Authorization: getIntervalsAuthHeader(intervalsKey) } },
        );
        if (!actRes.ok) continue;
        const activities = (await actRes.json()) as Array<Record<string, unknown>>;

        for (const act of activities || []) {
          const rep = await processActivityForIntegration({
            sbUrl,
            sbServiceKey,
            integration: integ,
            patientRow,
            activity: act,
            shouldNotifyPush: Boolean(body?.sendPush ?? isCronAuth),
          });
          if (rep) {
            syncedReports.push(rep);
            if (rep.notified) totalPushTriggered += 1;
          }
        }

        await fetch(`${sbUrl}/rest/v1/doctor_athlete_integrations?codice=eq.${encodeURIComponent(cod)}`, {
          method: 'PATCH',
          headers: {
            apikey: sbServiceKey,
            Authorization: `Bearer ${sbServiceKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ last_synced_at: new Date().toISOString() }),
        }).catch(() => {});
      }

      return jsonResponse({
        ok: true,
        checkedAthletes: activeList.length,
        syncedCount: syncedReports.length,
        notifiedCount: totalPushTriggered,
      });
    }

    return jsonResponse({ error: 'Azione non riconosciuta.' }, 400);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return jsonResponse({ error: msg || 'Errore interno intervals-sync' }, 500);
  }
});
