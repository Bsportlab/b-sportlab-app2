// Supabase Edge Function: analyze-meal
// Handles Gemini multimodal food recognition from dish photos ("Foto piatto")
// and natural-language voice/text dictation ("Detta pasto") in IT / EN / FR / DE.

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
};

const DAILY_AI_LIMIT = 25;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

function getLangName(lang: string): string {
  if (lang === 'en') return 'English';
  if (lang === 'fr') return 'French';
  if (lang === 'de') return 'German';
  return 'Italian';
}

function buildSystemPrompt(lang: string, mode: string): string {
  const targetLang = getLangName(lang);
  const photoCaveat = mode === 'photo'
    ? 'Because this is from a photo, include a short warning reminding the user that portion sizes and hidden dressings (oil, butter, sauces) are estimates and should be verified.'
    : 'Include a brief reminder if dressings/oils or portion weights were not specified explicitly.';

  return [
    'You are an experienced sports nutritionist assistant.',
    `Always write food names, dishTitle, and warning in natural ${targetLang} (regardless of which language the user spoke or wrote in, parse any Italian, English, French, or German food input accurately and output clean ${targetLang} labels).`,
    'Decompose the meal into individual food items with realistic estimated weights in grams (raw weight by default, unless the user explicitly specified cooked food such as cooked rice/pasta, in which case set isCooked=true and give cooked weight).',
    'Compute accurate macronutrients (kcal, c=carbs g, p=protein g, f=fat g) matching those exact grams.',
    'Do NOT invent items that are not mentioned or visible.',
    photoCaveat,
    'Return strictly valid JSON with this exact schema:',
    '{',
    '  "dishTitle": string,',
    '  "transcript": string,',
    '  "warning": string,',
    '  "items": [',
    '    { "nome": string, "grams": number, "kcal": number, "c": number, "p": number, "f": number, "isCooked": boolean }',
    '  ]',
    '}',
  ].join('\n');
}

function buildWorkoutPrompt(lang: string): string {
  const targetLang = getLangName(lang);
  return [
    'You are a sports physiology assistant.',
    'Parse the athlete’s planned or completed workout description (in Italian, English, French, or German).',
    'Map it strictly to the closest values in these enums:',
    '- "activity": one of "cycling" | "running" | "swimming" | "gym" | "walking"',
    '- "durationMin": integer number of minutes (e.g. "1h30" -> 90, "45 min" -> 45; default 60 if omitted)',
    '- "intensity": one of "recupero" (very easy / recovery spin or walk) | "leggera" (easy / Z1-Z2 / conversational / rhythm blando) | "media" (moderate / steady Z3 / tempo) | "intensa" (hard / intervals / climbing / race / Z4-Z5)',
    '- "slot": one of "fasted" (early morning before breakfast / digiuno) | "morning" (mattina) | "lunch" (pausa pranzo / mezzogiorno / lunchtime) | "afternoon" (pomeriggio) | "evening" (sera / evening / night)',
    `- "summary": short clean 1-line summary in natural ${targetLang}`,
    '- "transcript": clean transcription of what the user said/wrote in its original language',
    'Return strictly valid JSON:',
    '{ "activity": string, "durationMin": number, "intensity": string, "slot": string, "summary": string, "transcript": string }',
  ].join('\n');
}

function buildLabelPrompt(lang: string): string {
  const targetLang = getLangName(lang);
  return [
    'You are a sports nutrition data extractor.',
    'Read the packaged food nutrition facts table in the image carefully.',
    'Always normalize macros strictly to PER 100g (or 100ml). If the table only shows per serving (e.g. per 30g bar or 40g biscuit), convert mathematically to per 100g.',
    `Write "nome" and "note" in natural ${targetLang}.`,
    'Return strictly valid JSON:',
    '{ "nome": string, "c": number, "p": number, "f": number, "kcal": number, "note": string }',
  ].join('\n');
}

function buildPantryRecipePrompt(lang: string): string {
  const targetLang = getLangName(lang);
  return [
    'You are an experienced sports nutrition chef.',
    'Create 1 practical, tasty, balanced single-portion meal recipe using ONLY the user’s available pantry/fridge ingredients (plus basic pantry staples like spices, herbs, lemon, garlic, water, olive oil if needed), matching the provided target macronutrients as closely as possible and strictly respecting all intolerances/excluded foods.',
    `Write everything ("title", "ingredientsLabel", "steps", "warning") in natural ${targetLang}.`,
    'In "ingredientsLabel", list exact grams of each ingredient cleanly (e.g. "150g pollo, 80g riso basmati, 150g zucchine, 10g olio EVO").',
    'Return strictly valid JSON:',
    '{ "title": string, "ingredientsLabel": string, "steps": string, "kcal": number, "c": number, "p": number, "f": number, "warning": string }',
  ].join('\n');
}

function buildCompareProductsPrompt(lang: string): string {
  const targetLang = getLangName(lang);
  return [
    'You are an attentive sports nutritionist & food label expert.',
    'Analyze 1 packaged food product OR compare Product A vs Product B from their photos (reading BOTH ingredient lists and nutrition facts carefully).',
    'Pay special attention to: degree of processing (refined vs whole), added sugars/glucose-fructose syrups, refined palm/seed oils, artificial sweeteners, preservatives, emulsifiers, E-number additives, and patient intolerances.',
    `Write ALL text ("verdict", product "name", "pros", "warnings", "additives", "intoleranceAlert") in clear, practical ${targetLang}.`,
    'Return strictly valid JSON:',
    '{',
    '  "winner": "A" | "B" | "tie" | "single",',
    '  "verdict": string,',
    '  "products": [',
    '    {',
    '      "label": "A" | "B",',
    '      "name": string,',
    '      "qualityLevel": "clean" | "moderate" | "processed",',
    '      "pros": string[],',
    '      "warnings": string[],',
    '      "additives": string[],',
    '      "intoleranceAlert": string',
    '    }',
    '  ]',
    '}',
  ].join('\n');
}

function buildRestaurantMenuPrompt(lang: string): string {
  const targetLang = getLangName(lang);
  return [
    'You are an attentive sports nutritionist advising an athlete or client dining at a restaurant.',
    'Inspect the restaurant menu (from photo and/or text) along with the patient’s remaining macro/calorie budget for the meal/day and their dietary intolerances/exclusions.',
    'Recommend the top 2 or 3 best dishes from that menu that fit their remaining budget and intolerances cleanly, plus practical ordering tips (e.g. asking for dressing on the side, swapping fries for vegetables/potatoes).',
    'For each suggested dish, estimate realistic broken-down food items so the user can log it directly if they want.',
    `Write all prose ("summary", "title", "why", "tip", item "nome") in natural ${targetLang}.`,
    'Return strictly valid JSON:',
    '{',
    '  "summary": string,',
    '  "suggestions": [',
    '    {',
    '      "title": string,',
    '      "why": string,',
    '      "tip": string,',
    '      "items": [{ "nome": string, "grams": number, "kcal": number, "c": number, "p": number, "f": number, "isCooked": boolean }]',
    '    }',
    '  ]',
    '}',
  ].join('\n');
}

function buildWeeklyShopPrompt(lang: string, hideMacros: boolean): string {
  const targetLang = getLangName(lang);
  const macroRule = hideMacros
    ? 'CRITICAL: Macros and calories are HIDDEN for this user. Do NOT mention grams of protein/carbs/fat or kcal numbers anywhere in "summary", "tip", or "note". Show ONLY supermarket food weights, counts, or packages.'
    : 'Keep descriptions practical and supermarket-friendly (packages, pieces, grams/kg/liters). You may briefly mention the weekly balance in "summary" if helpful.';

  return [
    'You are an experienced sports nutritionist creating a practical 7-day supermarket shopping list.',
    'Convert the exact 7-day nutrition totals (and any user food preferences / already-planned meals) into realistic, practical grocery quantities rounded to normal supermarket packaging (e.g. "600g", "500g (1 pacco)", "6 uova", "4 vasetti (da 150g)", "1.5 kg", "2 avocado"), NOT awkward micro-weights like "387g".',
    'Group items cleanly into supermarket aisles (e.g. Carne, Pesce & Uova; Cereali, Pasta & Pane; Latticini & Alternative; Grassi Buoni & Frutta Secca; Verdure & Frutta).',
    'Strictly respect every dietary intolerance and excluded food provided, and exclude or reduce anything the user says they already have at home.',
    macroRule,
    `Write ALL text ("title", "summary", aisle "name", item "item", "qty", "note", "tip") in natural ${targetLang}.`,
    'Return strictly valid JSON with this exact schema:',
    '{',
    '  "title": string,',
    '  "summary": string,',
    '  "aisles": [',
    '    {',
    '      "name": string,',
    '      "items": [',
    '        { "id": string, "item": string, "qty": string, "note": string }',
    '      ]',
    '    }',
    '  ],',
    '  "tip": string',
    '}',
  ].join('\n');
}

function buildScheduleScreenshotPrompt(lang: string): string {
  const targetLang = getLangName(lang);
  return [
    'You are a sports physiology data extractor helping a sports nutritionist.',
    'Read the screenshot of a weekly or multi-day training schedule (such as CoachPeaking, TrainingPeaks, Garmin Connect, Intervals.icu, or a PDF/table).',
    'Extract each visible day in chronological order with its date if visible (DD/MM/YYYY), day name (e.g. "Lunedì"), planned mechanical work in kJ (integer, 0 if rest day / no bike work; if only duration & intensity are shown without kJ on endurance rides estimate conservatively or set 0 and note durationMin), workout duration in minutes, and short workout title.',
    'If values are explicitly written in kcal or kJ for cycling, treat kJ as the direct mechanical work kJ.',
    `Write "dayName", "workoutTitle", and "summary" in natural ${targetLang}.`,
    'Return strictly valid JSON:',
    '{',
    '  "summary": string,',
    '  "days": [',
    '    { "date": string, "dayName": string, "kj": number, "durationMin": number, "workoutTitle": string }',
    '  ]',
    '}',
  ].join('\n');
}

function buildPlanAssistantPrompt(): string {
  return [
    'You are an attentive, methodical AI Assistant helping coach Federico Baldassarre build or update a B-sportlab user program via multi-turn voice/text conversation.',
    'CRITICAL RULES:',
    '1. NEVER invent, guess, or silently fill in missing parameters unless the coach explicitly gave them or explicitly asked to use standard/previous values.',
    '2. Check the current "draft" and any "activePatient" context provided. Only put fields explicitly stated/confirmed in this turn inside "draftPatch" (partial updates ONLY — do not erase already-filled draft fields).',
    '3. Carefully check what is STILL MISSING for a complete, high-quality plan and list clear numbered questions in Italian in "assistantMessage" and short items in "missingFields". Group remaining questions clearly so the coach can answer them quickly.',
    '4. Required checklist to check before setting "readyToApply": true:',
    '   - User identification: Is this a NEW user ("new_user"), a NEW linked plan for an existing user ("existing_new_plan"), or updating an existing card ("existing_update_card")? Match existing users from "patientDirectory" by name/surname/codice and set "matchedCodice". If ambiguous (e.g. multiple people with same first name), ask which one.',
    '   - If "activePatient" has "lastAntropo" (recent body-composition measurement with peso/bmr) and peso or bmr is not yet decided, proactively mention it (e.g. "Ho visto dall’ultima rilevazione del X: peso Y kg, BMR Z kcal. Li uso come base?") and set "useLastAntropo": true if the coach confirms.',
    '   - Core profile & body stats: nome, cognome (if new user), peso_visita (kg), altezza (cm), sesso (M/F), data_nascita or age (can convert age -> approx birth year DD/MM/YYYY if coach confirms, or ask), metodo ("BENESSERE" | "FITNESS" | "ATLETA").',
    '   - Settings: modalita_uso ("LIBERA" | "PIATTO" | "RICETTE" | "DIARIO"), lingua ("it"|"en"|"fr"|"de"), intolleranze (subset of ["gf","lf","veg","vegan"]), bad (specific excluded foods), allow_ai_diario (true/false), macro_nascosti (true/false).',
    '   - Profile-specific targets:',
    '     * BENESSERE: target_benessere { p, f, c } and passi_target.',
    '     * FITNESS: riposo_fitness { p, f, c } and workouts_fitness (each workout: nome, kj optional, or p/f/c, intra { nome, ore, gh_carbo } optional, recovery { nome, p, c, f } optional), allow_self_fitness_workout, allow_strava_amatore.',
    '     * ATLETA: bmr_base, coeff_laf (default 1.2 if sedentary outside training), data_inizio (DD/MM/YYYY), num_giorni, giorni_atleta (kJ per day, intra/recovery if any), allow_self_kj_atleta, allow_custom_intra_diario.',
    '     * If "activePatient" has "intervalsConnected": true and metodo is "ATLETA", ask if they want to import scheduled kJ from Intervals.icu; if coach says yes, set "importIntervals": true.',
    '   - Supplements & Notes: integratori (array of { nome, dose, momento } where momento is one of "risveglio"|"colazione"|"pranzo"|"pre_wo"|"intra_wo"|"post_wo"|"cena"|"sera"|"dopo_allenamento").',
    '   - STRICTLY SEPARATE public notes for the user ("note_dottore") vs private coach-only notes/anamnesis/injuries ("note_private_dottore"). Never put private coach reminders into "note_dottore".',
    '   - Optional NEW anthropometric/skinfold measurement ("nuova_rilevazione"): If the coach dictates new physical measurements (skinfolds: tricipite, scapola/sottoscapolare, torace/petto, addominale, iliaca/sovrailiaca, coscia; circumferences: braccio, vita, fianchi, cosciaRadice, cosciaMediana; bone diameters: polso, gomito, ginocchio, caviglia; or fcr resting HR), extract ONLY the spoken numbers into "draftPatch.nuova_rilevazione" (do NOT invent values). If they started a measurement, tell them which of the 6 skinfolds/5 circumferences are still missing; if not mentioned, do NOT ask for skinfolds.',
    '   - COPY TEMPLATE: If the coach says "copia impostazioni da [Nome]" / "usa il modello di [Nome]", find that user in "patientDirectory" and set "copyFromCodice" to their codice.',
    '   - ASSISTED MACRO PROPOSAL: If the coach gives body stats + goal (e.g. fat loss / recomposition / maintenance / endurance) WITHOUT specifying exact grams for BENESSERE or FITNESS riposo, calculate a balanced realistic P/F/C suggestion in "macroProposal", explain the rationale in "assistantMessage", and ask the coach to confirm (once confirmed in the next turn, write them into "draftPatch").',
    'Return STRICTLY valid JSON matching this schema:',
    '{',
    '  "transcript": string,',
    '  "action": "new_user" | "existing_new_plan" | "existing_update_card" | "unknown",',
    '  "matchedCodice": string,',
    '  "copyFromCodice": string,',
    '  "useLastAntropo": boolean | null,',
    '  "importIntervals": boolean | null,',
    '  "draftPatch": {',
    '    "nome"?: string, "cognome"?: string, "sesso"?: "M"|"F", "altezza"?: string, "data_nascita"?: string, "peso_visita"?: string,',
    '    "metodo"?: "BENESSERE"|"FITNESS"|"ATLETA", "lingua"?: "it"|"en"|"fr"|"de", "modalita_uso"?: "LIBERA"|"PIATTO"|"RICETTE"|"DIARIO",',
    '    "intolleranze"?: string[], "bad"?: string, "passi_target"?: number,',
    '    "macro_nascosti"?: boolean, "allow_ai_diario"?: boolean, "allow_custom_intra_diario"?: boolean,',
    '    "allow_self_kj_atleta"?: boolean, "allow_self_fitness_workout"?: boolean, "allow_strava_amatore"?: boolean, "fitness_reintegro_pct"?: number,',
    '    "note_dottore"?: string, "note_private_dottore"?: string,',
    '    "integratori"?: [{ "nome": string, "dose": string, "momento": string }],',
    '    "target_benessere"?: { "p": string, "f": string, "c": string },',
    '    "riposo_fitness"?: { "p": string, "f": string, "c": string },',
    '    "workouts_fitness"?: [{ "nome": string, "kj"?: string, "p"?: string, "f"?: string, "c"?: string, "intra"?: { "nome": string, "ore": string, "gh_carbo": string }, "recovery"?: { "nome": string, "p": string, "c": string, "f": string } }],',
    '    "bmr_base"?: string, "coeff_laf"?: string, "data_inizio"?: string, "num_giorni"?: number,',
    '    "giorni_atleta"?: [{ "giorno_idx": number, "kj": string, "intra"?: { "nome": string, "ore": string, "gh_carbo": string }, "recovery"?: { "nome": string, "p": string, "c": string, "f": string }, "nota_giorno"?: string }],',
    '    "nuova_rilevazione"?: { "dataVisita"?: string, "peso"?: string, "altezza"?: string, "fcr"?: string, "tricipite"?: string, "scapola"?: string, "torace"?: string, "addominale"?: string, "iliaca"?: string, "coscia"?: string, "braccio"?: string, "vita"?: string, "fianchi"?: string, "cosciaRadice"?: string, "cosciaMediana"?: string, "polso"?: string, "gomito"?: string, "ginocchio"?: string, "caviglia"?: string }',
    '  },',
    '  "macroProposal": { "appliesTo": "benessere"|"fitness_rest"|null, "p": number, "f": number, "c": number, "kcal": number, "rationale": string } | null,',
    '  "assistantMessage": string,',
    '  "missingFields": string[],',
    '  "readyToApply": boolean',
    '}',
  ].join('\n');
}

function buildAnthropometryPrompt(): string {
  return [
    'You are a precision sports anthropometry assistant helping coach Federico Baldassarre transcribe skinfolds, circumferences, bone diameters, resting HR, weight, and height from voice or text.',
    'Extract ONLY the values explicitly stated by the coach into "fields" (strings formatted with dot decimal if decimal, e.g. "74.2", "8.5"). NEVER guess or invent any unmentioned measurement.',
    'Recognize common Italian synonyms accurately:',
    '- peso (kg), altezza (cm), fcr / frequenza cardiaca a riposo / battiti (bpm), dataVisita (DD/MM/YYYY)',
    '- Skinfolds in mm: tricipite, scapola (sottoscapolare / sottoscapola), torace (petto / pettorale), addominale (addome), iliaca (sovrailiaca / soprailiaca / cresta iliaca), coscia (plica coscia)',
    '- Circumferences in cm: braccio, vita (addome stretto), fianchi (bacino / trocantere), cosciaRadice (radice coscia / piega glutea), cosciaMediana (coscia metà / metà coscia)',
    '- Bone diameters in cm: polso, gomito, ginocchio, caviglia',
    'Compare extracted values combined with any "currentValues" provided to list which key skinfolds/circumferences (out of the 6 skinfolds + 5 circumferences) are still empty in "missingFields" (in Italian).',
    'Return strictly valid JSON:',
    '{',
    '  "transcript": string,',
    '  "fields": {',
    '    "dataVisita"?: string, "peso"?: string, "altezza"?: string, "fcr"?: string,',
    '    "tricipite"?: string, "scapola"?: string, "torace"?: string, "addominale"?: string, "iliaca"?: string, "coscia"?: string,',
    '    "braccio"?: string, "vita"?: string, "fianchi"?: string, "cosciaRadice"?: string, "cosciaMediana"?: string,',
    '    "polso"?: string, "gomito"?: string, "ginocchio"?: string, "caviglia"?: string',
    '  },',
    '  "missingFields": string[],',
    '  "summary": string',
    '}',
  ].join('\n');
}

function extractJsonFromText(rawText: string) {
  const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('Risposta AI non interpretabile');
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const geminiKey = Deno.env.get('GEMINI_API_KEY') || '';
    if (!geminiKey) {
      return jsonResponse({ error: 'GEMINI_API_KEY non configurata nei Secrets di Supabase.' }, 500);
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonResponse({ error: 'Richiesta non valida.' }, 400);
    }

    const codice = String(body.codice || '').trim().toUpperCase();
    const mode = String(body.mode || 'text').toLowerCase();
    const lang = ['it', 'en', 'fr', 'de'].includes(String(body.lang || '').toLowerCase())
      ? String(body.lang).toLowerCase()
      : 'it';
    const note = String(body.note || '').trim();
    const textInput = String(body.text || '').trim();
    const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.replace(/^data:.*?;base64,/, '') : '';
    const imageBase64B = typeof body.imageBase64B === 'string' ? body.imageBase64B.replace(/^data:.*?;base64,/, '') : '';
    const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.replace(/^data:.*?;base64,/, '') : '';
    const rawMime = String(body.mimeType || (mode.includes('photo') || mode.includes('compare') ? 'image/jpeg' : 'audio/webm'));
    const mimeType = rawMime.split(';')[0].trim().toLowerCase() || 'image/jpeg';
    const mimeTypeB = String(body.mimeTypeB || 'image/jpeg').split(';')[0].trim().toLowerCase() || 'image/jpeg';

    if ((mode === 'photo' || mode === 'label_photo' || mode === 'compare_products' || mode === 'schedule_screenshot') && !imageBase64) {
      return jsonResponse({ error: 'Immagine mancante.' }, 400);
    }
    if ((mode === 'audio' || mode === 'workout_audio') && !audioBase64) {
      return jsonResponse({ error: 'Audio mancante.' }, 400);
    }
    if ((mode === 'text' || mode === 'workout_text') && !textInput) {
      return jsonResponse({ error: 'Testo mancante.' }, 400);
    }
    if ((mode === 'plan_assistant' || mode === 'anthropometry_dictation') && !audioBase64 && !textInput) {
      return jsonResponse({ error: 'Inserisci un messaggio vocale o di testo.' }, 400);
    }
    if ((mode === 'pantry_recipe' || mode === 'restaurant_menu') && !imageBase64 && !textInput) {
      return jsonResponse({ error: 'Inserisci almeno una foto o una descrizione.' }, 400);
    }

    // Verifica autorizzazione: se è il Dottore autenticato in schedule_screenshot, plan_assistant o anthropometry_dictation salta il limite giornaliero paziente
    const sbUrl = (Deno.env.get('SUPABASE_URL') || '').replace(/\/+$/, '');
    const sbServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SUPABASE_ANON_KEY') || '';
    const hasServiceRole = Boolean(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));

    const isScheduleMode = mode === 'schedule_screenshot';
    const isPlanAssistantMode = mode === 'plan_assistant';
    const isAntropoMode = mode === 'anthropometry_dictation';
    const isWeeklyShopMode = mode === 'weekly_shop';
    let isDoctorRequest = false;
    const authHeader = req.headers.get('Authorization') || '';
    if (isScheduleMode || isPlanAssistantMode || isAntropoMode) {
      if (!authHeader.startsWith('Bearer ') || !sbUrl || !sbServiceKey) {
        return jsonResponse({ error: 'Accesso Coach richiesto.' }, 401);
      }
      const userRes = await fetch(`${sbUrl}/auth/v1/user`, {
        headers: {
          apikey: sbServiceKey,
          Authorization: authHeader,
        },
      });
      if (!userRes.ok) {
        return jsonResponse({ error: 'Sessione Coach non valida o scaduta.' }, 401);
      }
      isDoctorRequest = true;
    } else if (isWeeklyShopMode && authHeader.startsWith('Bearer ') && authHeader.slice(7) !== (Deno.env.get('SUPABASE_ANON_KEY') || '') && sbUrl && sbServiceKey) {
      // Consente anteprima Coach autenticata anche se in preview
      const userRes = await fetch(`${sbUrl}/auth/v1/user`, {
        headers: {
          apikey: sbServiceKey,
          Authorization: authHeader,
        },
      }).catch(() => null);
      if (userRes?.ok) isDoctorRequest = true;
    }

    if (!isDoctorRequest && !codice) {
      return jsonResponse({ error: 'Codice paziente mancante.' }, 400);
    }

    let patientRow: Record<string, unknown> | null = null;
    if (!isDoctorRequest && sbUrl && sbServiceKey) {
      const pRes = await fetch(
        `${sbUrl}/rest/v1/pazienti?codice=eq.${encodeURIComponent(codice)}&select=codice,attivo,piano_dati,diario_alimentare`,
        {
          headers: {
            apikey: sbServiceKey,
            Authorization: `Bearer ${sbServiceKey}`,
          },
        },
      );
      if (pRes.ok) {
        const rows = await pRes.json();
        patientRow = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
      }
    }

    if (!isDoctorRequest) {
      if (!patientRow || !patientRow.attivo) {
        return jsonResponse({ error: 'Paziente non trovato o disattivato.' }, 403);
      }

      const pianoDati = (patientRow.piano_dati as Record<string, unknown>) || {};
      const isAiEnabled = Boolean((patientRow as Record<string, unknown>).allow_ai_diario || pianoDati.allow_ai_diario);
      if (!isWeeklyShopMode && !isAiEnabled) {
        return jsonResponse({ error: 'Funzione AI non abilitata per questo paziente.' }, 403);
      }
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const diaryMap = (patientRow?.diario_alimentare as Record<string, unknown>) || {};
    const aiUsage = (diaryMap.__ai_usage as Record<string, number>) || {};
    const usedToday = Number(aiUsage[todayIso] || 0);
    if (!isDoctorRequest && usedToday >= DAILY_AI_LIMIT) {
      return jsonResponse({ error: `Limite giornaliero raggiunto (${DAILY_AI_LIMIT} analisi al giorno).` }, 429);
    }

    // Costruzione parti multimodali per Gemini
    const isWorkoutMode = mode === 'workout_audio' || mode === 'workout_text';
    const isLabelMode = mode === 'label_photo';
    const isPantryMode = mode === 'pantry_recipe';
    const isCompareMode = mode === 'compare_products';
    const isRestaurantMode = mode === 'restaurant_menu';

    const intolerancesText = body.intolerances
      ? `Patient dietary restrictions / excluded foods: filters=${JSON.stringify(body.intolerances.flt || [])}, excluded="${String(body.intolerances.bad || '')}".`
      : '';

    const systemPrompt = isPlanAssistantMode
      ? buildPlanAssistantPrompt()
      : isAntropoMode
      ? buildAnthropometryPrompt()
      : isWeeklyShopMode
      ? buildWeeklyShopPrompt(lang, Boolean(body.hideMacros))
      : isScheduleMode
      ? buildScheduleScreenshotPrompt(lang)
      : isWorkoutMode
      ? buildWorkoutPrompt(lang)
      : isLabelMode
      ? buildLabelPrompt(lang)
      : isPantryMode
      ? buildPantryRecipePrompt(lang)
      : isCompareMode
      ? buildCompareProductsPrompt(lang)
      : isRestaurantMode
      ? buildRestaurantMenuPrompt(lang)
      : buildSystemPrompt(lang, mode);

    const parts: Array<Record<string, unknown>> = [{ text: systemPrompt }];

    if (isPlanAssistantMode) {
      const ctxLines = [
        `Today's date (Italy): ${new Date().toLocaleDateString('it-IT')}`,
        body.activePatient ? `Currently selected existing user context:\n${JSON.stringify(body.activePatient)}` : 'No existing user pre-selected yet (check patientDirectory if coach names an existing user).',
        Array.isArray(body.patientDirectory) && body.patientDirectory.length > 0
          ? `Compact patientDirectory (for matching existing users or copyFromCodice):\n${JSON.stringify(body.patientDirectory)}`
          : 'patientDirectory is empty.',
        body.copyFromPatient ? `Resolved copyFromPatient template data:\n${JSON.stringify(body.copyFromPatient)}` : '',
        body.draft ? `Current accumulated draft:\n${JSON.stringify(body.draft)}` : 'Current draft: empty.',
        Array.isArray(body.history) && body.history.length > 0
          ? `Conversation history:\n${body.history.map((h: Record<string, unknown>) => `${String(h.role || 'coach').toUpperCase()}: ${String(h.text || '')}`).join('\n')}`
          : '',
      ].filter(Boolean).join('\n\n');
      parts.push({ text: ctxLines });
      if (audioBase64) {
        parts.push({ inlineData: { mimeType: mimeType || 'audio/webm', data: audioBase64 } });
        parts.push({
          text: textInput
            ? `Listen to the coach's voice message AND read their note: "${textInput}". Transcribe the audio cleanly into "transcript", update "draftPatch", ask clearly about missing fields, or finalize if complete.`
            : 'Listen to the coach’s voice message in Italian, transcribe it cleanly into "transcript", extract all specified parameters into "draftPatch", and ask clearly for any missing required details.',
        });
      } else {
        parts.push({
          text: `Coach's text message: "${textInput}". Put it in "transcript", update "draftPatch", and reply with any missing questions or confirmation.`,
        });
      }
    } else if (isAntropoMode) {
      if (body.currentValues) {
        parts.push({ text: `Current form values already filled/inherited:\n${JSON.stringify(body.currentValues)}` });
      }
      if (audioBase64) {
        parts.push({ inlineData: { mimeType: mimeType || 'audio/webm', data: audioBase64 } });
        parts.push({
          text: textInput
            ? `Listen to the coach dictating anthropometric measurements AND consider note: "${textInput}". Transcribe cleanly into "transcript" and extract all spoken measurements into "fields".`
            : 'Listen to the coach dictating anthropometric measurements in Italian, transcribe cleanly into "transcript", and extract all stated measurements into "fields".',
        });
      } else {
        parts.push({
          text: `Coach's anthropometric measurements text: "${textInput}". Put in "transcript" and extract all stated measurements into "fields".`,
        });
      }
    } else if (isWeeklyShopMode) {
      const wt = (body.weeklyTotals as Record<string, unknown>) || {};
      parts.push({
        text: [
          `Weekly 7-day nutrition budget: ${Number(wt.totalKcal) || 14000} kcal, Carbs ${Number(wt.totC) || 1400}g, Protein ${Number(wt.totP) || 950}g, Fat ${Number(wt.totF) || 420}g.`,
          wt.breakdownLabel ? `Weekly structure: ${String(wt.breakdownLabel)}.` : '',
          intolerancesText,
          Array.isArray(body.plannedMealsSample) && body.plannedMealsSample.length > 0
            ? `Meals/foods already selected by the user in their menu (prioritize ingredients compatible with these): ${JSON.stringify(body.plannedMealsSample)}`
            : '',
          textInput ? `User preferences / items already at home: "${textInput}".` : 'Choose balanced, versatile Mediterranean & athletic staples.',
        ].filter(Boolean).join('\n'),
      });
    } else if (isScheduleMode) {
      parts.push({ inlineData: { mimeType: mimeType || 'image/jpeg', data: imageBase64 } });
      parts.push({
        text: note
          ? `Extract weekly training days and kJ from this CoachPeaking / training calendar screenshot. Context: "${note}".`
          : 'Extract every training day, date if shown, workout title, duration, and planned kJ from this CoachPeaking / training calendar screenshot.',
      });
    } else if (mode === 'photo') {
      parts.push({ inlineData: { mimeType: mimeType || 'image/jpeg', data: imageBase64 } });
      parts.push({
        text: note
          ? `Analyze the dish in this photo. User note about portions/ingredients: "${note}".`
          : 'Analyze the dish in this photo and estimate all visible components and realistic grams.',
      });
    } else if (isLabelMode) {
      parts.push({ inlineData: { mimeType: mimeType || 'image/jpeg', data: imageBase64 } });
      parts.push({
        text: note
          ? `Extract the product name and macros per 100g from this nutrition label. Note: "${note}".`
          : 'Extract the product name and macros per 100g from this nutrition label.',
      });
    } else if (isPantryMode) {
      if (imageBase64) parts.push({ inlineData: { mimeType: mimeType || 'image/jpeg', data: imageBase64 } });
      const tgt = (body.targets as Record<string, unknown>) || {};
      parts.push({
        text: [
          `Meal slot: ${String(body.meal || 'Pranzo')}.`,
          `Target macros for this meal: ${Number(tgt.kcal) || 500} kcal, Carbs ${Number(tgt.c) || 50}g, Protein ${Number(tgt.p) || 25}g, Fat ${Number(tgt.f) || 12}g.`,
          intolerancesText,
          textInput ? `Pantry/Fridge ingredients available: "${textInput}".` : 'Use the visible ingredients in the fridge/pantry photo.',
        ].filter(Boolean).join('\n'),
      });
    } else if (isCompareMode) {
      parts.push({ text: 'Product A:' });
      parts.push({ inlineData: { mimeType: mimeType || 'image/jpeg', data: imageBase64 } });
      if (imageBase64B) {
        parts.push({ text: 'Product B:' });
        parts.push({ inlineData: { mimeType: mimeTypeB || 'image/jpeg', data: imageBase64B } });
      }
      parts.push({
        text: [
          imageBase64B ? 'Compare Product A vs Product B thoroughly (ingredients, additives, E-numbers, refined sugars/oils, macros).' : 'Analyze Product A thoroughly (ingredients, additives, E-numbers, refined sugars/oils, quality).',
          intolerancesText,
          note ? `User question/context: "${note}".` : '',
        ].filter(Boolean).join('\n'),
      });
    } else if (isRestaurantMode) {
      if (imageBase64) parts.push({ inlineData: { mimeType: mimeType || 'image/jpeg', data: imageBase64 } });
      const rem = (body.remaining as Record<string, unknown>) || {};
      parts.push({
        text: [
          `Meal: ${String(body.meal || 'Cena')}.`,
          `Remaining daily budget: ${Number(rem.kcal) || 600} kcal, Carbs ${Number(rem.c) || 60}g, Protein ${Number(rem.p) || 35}g, Fat ${Number(rem.f) || 18}g.`,
          intolerancesText,
          textInput ? `Menu options / notes: "${textInput}".` : 'Read the restaurant menu photo and recommend the top 2-3 dishes.',
        ].filter(Boolean).join('\n'),
      });
    } else if (mode === 'audio') {
      parts.push({ inlineData: { mimeType: mimeType || 'audio/webm', data: audioBase64 } });
      parts.push({
        text: note
          ? `Listen to the patient describing their meal (in Italian, English, French, or German), transcribe it in "transcript", and break down every food item with realistic grams and macros. Extra note: "${note}".`
          : 'Listen to the patient describing their meal (in Italian, English, French, or German), transcribe it in "transcript", and break down every food item with realistic grams and macros.',
      });
    } else if (mode === 'workout_audio') {
      parts.push({ inlineData: { mimeType: mimeType || 'audio/webm', data: audioBase64 } });
      parts.push({
        text: 'Listen to the athlete describing their workout (activity, duration, intensity, time of day) in IT/EN/FR/DE, transcribe it in "transcript", and extract the structured JSON fields.',
      });
    } else if (mode === 'workout_text') {
      parts.push({
        text: `Workout description (IT/EN/FR/DE): "${textInput}". Put this text in "transcript" and extract activity, durationMin, intensity, slot, summary.`,
      });
    } else {
      parts.push({
        text: `Meal description (Italian, English, French, or German): "${textInput}". Put this cleaned description in "transcript" and extract every food item with realistic grams and macros.`,
      });
    }

    const envModel = Deno.env.get('GEMINI_MODEL') || '';
    const modelsToTry = [envModel, 'gemini-2.5-flash', 'gemini-flash-latest']
      .filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i);

    let geminiData: Record<string, unknown> | null = null;
    let lastErrStatus = 500;
    let lastErrMsg = 'Gemini request failed';

    for (const modelName of modelsToTry) {
      const gRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': geminiKey,
          },
          body: JSON.stringify({
            contents: [{ role: 'user', parts }],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: 'application/json',
            },
          }),
        },
      );

      if (gRes.ok) {
        geminiData = await gRes.json();
        break;
      }
      lastErrStatus = gRes.status;
      lastErrMsg = await gRes.text().catch(() => 'Gemini error');
      if (gRes.status !== 404) break;
    }

    if (!geminiData) {
      return jsonResponse({ error: `Errore Gemini (${lastErrStatus}): ${lastErrMsg.slice(0, 200)}` }, 502);
    }

    const candidates = (geminiData.candidates as Array<Record<string, unknown>>) || [];
    const content = (candidates[0]?.content as Record<string, unknown>) || {};
    const outParts = (content.parts as Array<Record<string, unknown>>) || [];
    const rawText = outParts.map((p) => String(p.text || '')).join('').trim();

    if (!rawText) {
      return jsonResponse({ error: 'Nessun alimento riconosciuto.' }, 422);
    }

    const parsed = extractJsonFromText(rawText);

    const bumpAiUsage = () => {
      if (!isDoctorRequest && codice && sbUrl && hasServiceRole && sbServiceKey) {
        const nextUsage = { ...aiUsage, [todayIso]: usedToday + 1 };
        const nextDiary = { ...diaryMap, __ai_usage: nextUsage };
        fetch(`${sbUrl}/rest/v1/pazienti?codice=eq.${encodeURIComponent(codice)}`, {
          method: 'PATCH',
          headers: {
            apikey: sbServiceKey,
            Authorization: `Bearer ${sbServiceKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ diario_alimentare: nextDiary }),
        }).catch(() => {});
      }
    };

    if (isPlanAssistantMode) {
      return jsonResponse({
        planReply: {
          transcript: String(parsed?.transcript || textInput || '').trim(),
          action: ['new_user', 'existing_new_plan', 'existing_update_card', 'unknown'].includes(String(parsed?.action || ''))
            ? String(parsed.action)
            : 'unknown',
          matchedCodice: String(parsed?.matchedCodice || '').trim().toUpperCase(),
          copyFromCodice: String(parsed?.copyFromCodice || '').trim().toUpperCase(),
          useLastAntropo: typeof parsed?.useLastAntropo === 'boolean' ? parsed.useLastAntropo : null,
          importIntervals: typeof parsed?.importIntervals === 'boolean' ? parsed.importIntervals : null,
          draftPatch: (parsed?.draftPatch && typeof parsed.draftPatch === 'object') ? parsed.draftPatch : {},
          macroProposal: (parsed?.macroProposal && typeof parsed.macroProposal === 'object') ? parsed.macroProposal : null,
          assistantMessage: String(parsed?.assistantMessage || '').trim() || 'Ho aggiornato la bozza. Dimmi cos’altro impostare!',
          missingFields: Array.isArray(parsed?.missingFields) ? parsed.missingFields.map((x: unknown) => String(x)).filter(Boolean) : [],
          readyToApply: Boolean(parsed?.readyToApply),
        },
      });
    }

    if (isAntropoMode) {
      const rawFields = (parsed?.fields && typeof parsed.fields === 'object') ? parsed.fields : {};
      const cleanFields: Record<string, string> = {};
      const allowedKeys = [
        'dataVisita', 'peso', 'altezza', 'fcr',
        'tricipite', 'scapola', 'torace', 'addominale', 'iliaca', 'coscia',
        'braccio', 'vita', 'fianchi', 'cosciaRadice', 'cosciaMediana',
        'polso', 'gomito', 'ginocchio', 'caviglia',
      ];
      for (const k of allowedKeys) {
        if (rawFields[k] !== undefined && rawFields[k] !== null && String(rawFields[k]).trim() !== '') {
          cleanFields[k] = String(rawFields[k]).trim().replace(',', '.');
        }
      }
      return jsonResponse({
        antropo: {
          transcript: String(parsed?.transcript || textInput || '').trim(),
          fields: cleanFields,
          missingFields: Array.isArray(parsed?.missingFields) ? parsed.missingFields.map((x: unknown) => String(x)).filter(Boolean) : [],
          summary: String(parsed?.summary || '').trim(),
        },
      });
    }

    if (isWeeklyShopMode) {
      const aisles = (Array.isArray(parsed?.aisles) ? parsed.aisles : [])
        .map((a: Record<string, unknown>, aIdx: number) => ({
          name: String(a?.name || `Reparto ${aIdx + 1}`).trim(),
          items: (Array.isArray(a?.items) ? a.items : [])
            .map((it: Record<string, unknown>, iIdx: number) => ({
              id: String(it?.id || `wsi_${aIdx}_${iIdx}`).trim(),
              item: String(it?.item || '').trim(),
              qty: String(it?.qty || '').trim(),
              note: String(it?.note || '').trim(),
            }))
            .filter((it: { item: string }) => Boolean(it.item)),
        }))
        .filter((a: { items: unknown[] }) => a.items.length > 0);
      bumpAiUsage();
      return jsonResponse({
        weeklyShop: {
          title: String(parsed?.title || '').trim(),
          summary: String(parsed?.summary || '').trim(),
          aisles,
          tip: String(parsed?.tip || '').trim(),
        },
        remainingToday: Math.max(0, DAILY_AI_LIMIT - (usedToday + 1)),
      });
    }

    if (isScheduleMode) {
      const days = (Array.isArray(parsed?.days) ? parsed.days : []).map((d: Record<string, unknown>) => ({
        date: String(d?.date || '').trim(),
        dayName: String(d?.dayName || '').trim(),
        kj: Math.max(0, Math.round(Number(d?.kj) || 0)),
        durationMin: Math.max(0, Math.round(Number(d?.durationMin) || 0)),
        workoutTitle: String(d?.workoutTitle || '').trim(),
      }));
      return jsonResponse({
        schedule: {
          summary: String(parsed?.summary || '').trim(),
          days,
        },
      });
    }

    if (isWorkoutMode) {
      const validActs = ['cycling', 'running', 'swimming', 'gym', 'walking'];
      const validInts = ['recupero', 'leggera', 'media', 'intensa'];
      const validSlots = ['fasted', 'morning', 'lunch', 'afternoon', 'evening'];
      const rawAct = String(parsed?.activity || '').toLowerCase();
      const rawInt = String(parsed?.intensity || '').toLowerCase();
      const rawSlot = String(parsed?.slot || '').toLowerCase();
      const durNum = Math.max(10, Math.min(480, Math.round(Number(parsed?.durationMin) || 60)));

      bumpAiUsage();
      return jsonResponse({
        workout: {
          activity: validActs.includes(rawAct) ? rawAct : 'cycling',
          durationMin: durNum,
          intensity: validInts.includes(rawInt) ? rawInt : 'leggera',
          slot: validSlots.includes(rawSlot) ? rawSlot : 'lunch',
          summary: String(parsed?.summary || '').trim(),
          transcript: String(parsed?.transcript || textInput || '').trim(),
        },
        remainingToday: Math.max(0, DAILY_AI_LIMIT - (usedToday + 1)),
      });
    }

    if (isLabelMode) {
      const c = Math.max(0, Math.round((Number(parsed?.c) || 0) * 10) / 10);
      const p = Math.max(0, Math.round((Number(parsed?.p) || 0) * 10) / 10);
      const f = Math.max(0, Math.round((Number(parsed?.f) || 0) * 10) / 10);
      const kcal = Math.max(0, Math.round(Number(parsed?.kcal) || (c * 4 + p * 4 + f * 9)));
      bumpAiUsage();
      return jsonResponse({
        label: {
          nome: String(parsed?.nome || '').trim(),
          c,
          p,
          f,
          kcal,
          note: String(parsed?.note || '').trim(),
        },
        remainingToday: Math.max(0, DAILY_AI_LIMIT - (usedToday + 1)),
      });
    }

    if (isPantryMode) {
      const c = Math.max(0, Math.round(Number(parsed?.c) || 0));
      const p = Math.max(0, Math.round(Number(parsed?.p) || 0));
      const f = Math.max(0, Math.round(Number(parsed?.f) || 0));
      const kcal = Math.max(0, Math.round(Number(parsed?.kcal) || (c * 4 + p * 4 + f * 9)));
      bumpAiUsage();
      return jsonResponse({
        recipe: {
          title: String(parsed?.title || '').trim(),
          ingredientsLabel: String(parsed?.ingredientsLabel || '').trim(),
          steps: String(parsed?.steps || '').trim(),
          kcal,
          c,
          p,
          f,
          warning: String(parsed?.warning || '').trim(),
        },
        remainingToday: Math.max(0, DAILY_AI_LIMIT - (usedToday + 1)),
      });
    }

    if (isCompareMode) {
      const products = (Array.isArray(parsed?.products) ? parsed.products : []).map((pr: Record<string, unknown>, idx: number) => ({
        label: String(pr?.label || (idx === 0 ? 'A' : 'B')),
        name: String(pr?.name || '').trim(),
        qualityLevel: ['clean', 'moderate', 'processed'].includes(String(pr?.qualityLevel || '')) ? String(pr.qualityLevel) : 'moderate',
        pros: Array.isArray(pr?.pros) ? pr.pros.map((x) => String(x)) : [],
        warnings: Array.isArray(pr?.warnings) ? pr.warnings.map((x) => String(x)) : [],
        additives: Array.isArray(pr?.additives) ? pr.additives.map((x) => String(x)) : [],
        intoleranceAlert: String(pr?.intoleranceAlert || '').trim(),
      }));
      bumpAiUsage();
      return jsonResponse({
        comparison: {
          winner: String(parsed?.winner || (products.length > 1 ? 'tie' : 'single')),
          verdict: String(parsed?.verdict || '').trim(),
          products,
        },
        remainingToday: Math.max(0, DAILY_AI_LIMIT - (usedToday + 1)),
      });
    }

    if (isRestaurantMode) {
      const suggestions = (Array.isArray(parsed?.suggestions) ? parsed.suggestions : []).map((sg: Record<string, unknown>) => ({
        title: String(sg?.title || '').trim(),
        why: String(sg?.why || '').trim(),
        tip: String(sg?.tip || '').trim(),
        items: (Array.isArray(sg?.items) ? sg.items : []).map((it: Record<string, unknown>) => {
          const grams = Math.max(1, Math.round(Number(it?.grams) || 100));
          const c = Math.max(0, Math.round((Number(it?.c) || 0) * 10) / 10);
          const p = Math.max(0, Math.round((Number(it?.p) || 0) * 10) / 10);
          const f = Math.max(0, Math.round((Number(it?.f) || 0) * 10) / 10);
          const kcal = Math.max(0, Math.round(Number(it?.kcal) || (c * 4 + p * 4 + f * 9)));
          return { nome: String(it?.nome || '').trim(), grams, kcal, c, p, f, isCooked: Boolean(it?.isCooked) };
        }).filter((it: { nome: string }) => Boolean(it.nome)),
      }));
      bumpAiUsage();
      return jsonResponse({
        menuAdvice: {
          summary: String(parsed?.summary || '').trim(),
          suggestions,
        },
        remainingToday: Math.max(0, DAILY_AI_LIMIT - (usedToday + 1)),
      });
    }

    const items = (Array.isArray(parsed?.items) ? parsed.items : [])
      .map((it: Record<string, unknown>) => {
        const grams = Math.max(1, Math.round(Number(it.grams) || 100));
        const kcal = Math.max(0, Math.round(Number(it.kcal) || 0));
        const c = Math.max(0, Math.round((Number(it.c) || 0) * 10) / 10);
        const p = Math.max(0, Math.round((Number(it.p) || 0) * 10) / 10);
        const f = Math.max(0, Math.round((Number(it.f) || 0) * 10) / 10);
        return {
          nome: String(it.nome || '').trim(),
          grams,
          kcal: kcal || Math.round(c * 4 + p * 4 + f * 9),
          c,
          p,
          f,
          isCooked: Boolean(it.isCooked),
        };
      })
      .filter((it: { nome: string }) => Boolean(it.nome));

    // Aggiorna contatore giornaliero in background se disponibile service role
    if (sbUrl && hasServiceRole && sbServiceKey) {
      const nextUsage = { ...aiUsage, [todayIso]: usedToday + 1 };
      const nextDiary = { ...diaryMap, __ai_usage: nextUsage };
      fetch(`${sbUrl}/rest/v1/pazienti?codice=eq.${encodeURIComponent(codice)}`, {
        method: 'PATCH',
        headers: {
          apikey: sbServiceKey,
          Authorization: `Bearer ${sbServiceKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ diario_alimentare: nextDiary }),
      }).catch(() => {});
    }

    return jsonResponse({
      dishTitle: String(parsed?.dishTitle || '').trim(),
      transcript: String(parsed?.transcript || '').trim(),
      warning: String(parsed?.warning || '').trim(),
      items,
      remainingToday: Math.max(0, DAILY_AI_LIMIT - (usedToday + 1)),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return jsonResponse({ error: msg || 'Errore interno analisi AI' }, 500);
  }
});
