// Vercel Serverless Function + Cron Job (ogni giorno alle 06:00 ora italiana)
// Controlla i piani Atleta attivi che scadono domani e invia una email riepilogativa via Resend.

const DEFAULT_SUPABASE_URL = 'https://jkfhpjtzbkhjtxuktjag.supabase.co';

function getRomeIsoDate(offsetDays = 0) {
  const now = new Date();
  const romeNowStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const [y, m, d] = romeNowStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return utcDate.toISOString().slice(0, 10);
}

function toIsoDate(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  return null;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = req.headers.authorization || '';
    if (authHeader !== `Bearer ${cronSecret}`) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
  }

  const supabaseUrl = (process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL).trim().replace(/\/+$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  const notifyEmail = process.env.NOTIFY_EMAIL;

  if (!serviceKey) {
    return res.status(500).json({ error: 'Missing SUPABASE_SERVICE_ROLE_KEY env var' });
  }

  try {
    const supaRes = await fetch(
      `${supabaseUrl}/rest/v1/pazienti?select=codice,attivo,metodo,patient_id,aggiornato_il,piano_dati&attivo=eq.true&order=aggiornato_il.desc`,
      {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!supaRes.ok) {
      const errText = await supaRes.text();
      return res.status(502).json({ error: 'Supabase query failed', details: errText });
    }

    const pazienti = (await supaRes.json()) || [];
    const tomorrowIso = getRomeIsoDate(1);
    const [ty, tm, td] = tomorrowIso.split('-');
    const tomorrowDMY = `${td}/${tm}/${ty}`;

    // Tiene solo l'ultimo piano per ogni patient_id
    const latestByPatient = new Map();
    for (const p of pazienti) {
      const piano = p.piano_dati || {};
      const metodo = piano.metodo || p.metodo || '';
      if (metodo !== 'ATLETA' && metodo !== 'KJ' && metodo !== 'FITNESS') continue;

      const key = p.patient_id || piano.patient_id || p.codice;
      const prev = latestByPatient.get(key);
      const curTs = new Date(p.aggiornato_il || 0).getTime() || 0;
      const prevTs = prev ? (new Date(prev.aggiornato_il || 0).getTime() || 0) : -1;
      if (!prev || curTs > prevTs) {
        latestByPatient.set(key, p);
      }
    }

    const expiringTomorrow = [];

    for (const p of latestByPatient.values()) {
      const piano = p.piano_dati || {};
      const metodo = piano.metodo || p.metodo || '';
      let rawEndDate = '';
      if (metodo === 'FITNESS') {
        rawEndDate = String(piano.data_fine_fitness || '').trim();
      } else if (piano.allow_self_kj_atleta) {
        rawEndDate = String(piano.data_fine_atleta || '').trim();
      } else {
        const days = piano.giorni_atleta;
        if (!Array.isArray(days) || days.length === 0) continue;
        rawEndDate = days[days.length - 1]?.data || '';
      }
      const lastIso = toIsoDate(rawEndDate);
      if (!lastIso) continue;

      if (lastIso === tomorrowIso) {
        const nome = piano.anagrafica?.nome || '';
        const cognome = piano.anagrafica?.cognome || '';
        const fullName = `${nome} ${cognome}`.trim() || p.codice;
        expiringTomorrow.push({
          codice: p.codice,
          fullName,
          metodo: metodo === 'FITNESS' ? 'Fitness' : (piano.allow_self_kj_atleta ? 'Atleta Autogestito' : 'Atleta'),
          endDate: rawEndDate || tomorrowDMY,
        });
      }
    }

    if (expiringTomorrow.length === 0) {
      return res.status(200).json({
        ok: true,
        checked: pazienti.length,
        tomorrow: tomorrowIso,
        expiringCount: 0,
        emailSent: false,
      });
    }

    // 1. Invia Notifica Web Push Livello B tramite Edge Function Supabase
    let pushSent = 0;
    let pushError = null;
    try {
      const pushRes = await fetch(`${supabaseUrl}/functions/v1/intervals-sync`, {
        method: 'POST',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'check_expiring_push' }),
      });
      if (pushRes.ok) {
        const pushData = await pushRes.json().catch(() => ({}));
        pushSent = Number(pushData?.sent || 0);
      } else {
        pushError = await pushRes.text().catch(() => `HTTP ${pushRes.status}`);
      }
    } catch (pe) {
      pushError = pe?.message || 'Push call failed';
    }

    // 2. Se configurati RESEND_API_KEY + NOTIFY_EMAIL, invia anche il riepilogo email
    if (!resendKey || !notifyEmail) {
      return res.status(200).json({
        ok: true,
        checked: pazienti.length,
        tomorrow: tomorrowIso,
        expiringCount: expiringTomorrow.length,
        pushSent,
        pushError,
        emailSent: false,
      });
    }

    const fromEmail = process.env.RESEND_FROM_EMAIL || 'B-sportlab Notifiche <onboarding@resend.dev>';
    const subject =
      expiringTomorrow.length === 1
        ? `⚠️ B-sportlab: 1 piano scade domani (${expiringTomorrow[0].fullName})`
        : `⚠️ B-sportlab: ${expiringTomorrow.length} piani scadono domani (${tomorrowDMY})`;

    const listText = expiringTomorrow
      .map((item) => `- ${item.fullName} [${item.metodo}] (Codice: ${item.codice}) • Scadenza: ${item.endDate}`)
      .join('\n');

    const listHtml = expiringTomorrow
      .map(
        (item) =>
          `<li style="margin-bottom:8px;"><strong>${escapeHtml(item.fullName)}</strong> (${escapeHtml(item.metodo)}) — Codice: <code>${escapeHtml(item.codice)}</code> — Scadenza: <strong>${escapeHtml(item.endDate)}</strong></li>`
      )
      .join('');

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0F172A; max-width: 560px;">
        <h2 style="color: #B45309; margin-bottom: 8px;">⚠️ Piani in scadenza domani (${escapeHtml(tomorrowDMY)})</h2>
        <p style="font-size: 14px; color: #334155;">Ciao Federico, i seguenti piani terminano domani:</p>
        <ul style="font-size: 14px; color: #0F172A; padding-left: 18px;">${listHtml}</ul>
        <p style="font-size: 12px; color: #64748B; margin-top: 16px;">Apri il Pannello Dottore su B-sportlab per preparare o aggiornare la prossima settimana.</p>
      </div>
    `;

    const text = `Piani in scadenza domani (${tomorrowDMY}):\n\n${listText}\n\nApri il Pannello Dottore su B-sportlab per aggiornare il piano.`;

    const emailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [notifyEmail],
        subject,
        html,
        text,
      }),
    });

    if (!emailRes.ok) {
      const emailErr = await emailRes.text();
      return res.status(502).json({ error: 'Resend API failed', details: emailErr });
    }

    const emailData = await emailRes.json();
    return res.status(200).json({
      ok: true,
      checked: pazienti.length,
      tomorrow: tomorrowIso,
      expiringCount: expiringTomorrow.length,
      pushSent,
      pushError,
      emailSent: true,
      emailId: emailData.id || null,
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Unexpected error' });
  }
};
