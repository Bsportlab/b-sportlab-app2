-- ==============================================================================
-- B-SPORTLAB - DOTT. FEDERICO BALDASSARRE
-- MIGRAZIONE SUPABASE: DIARIO ALIMENTARE CLOUD, ALIMENTI PERSONALI & CAMBIO CODICE
-- ==============================================================================

-- 1. Colonne dedicate su `pazienti` (separate da `piano_dati` per evitare sovrascritture)
ALTER TABLE public.pazienti
  ADD COLUMN IF NOT EXISTS diario_alimentare JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.pazienti
  ADD COLUMN IF NOT EXISTS alimenti_personali JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 2. RPC: salva_diario_paziente
-- Permette al paziente (via codice) di salvare il log della giornata (p_data = 'YYYY-MM-DD')
-- mantenendo automaticamente gli ultimi 60 giorni compilati, senza toccare il piano clinico.
CREATE OR REPLACE FUNCTION public.salva_diario_paziente(
  p_codice TEXT,
  p_data TEXT,
  p_log JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code TEXT := UPPER(TRIM(COALESCE(p_codice, '')));
  v_date TEXT := COALESCE(NULLIF(TRIM(p_data), ''), to_char(CURRENT_DATE, 'YYYY-MM-DD'));
  v_curr JSONB;
  v_merged JSONB;
  v_trimmed JSONB;
BEGIN
  IF v_code = '' THEN
    RAISE EXCEPTION 'Codice paziente mancante';
  END IF;

  SELECT COALESCE(diario_alimentare, '{}'::jsonb)
  INTO v_curr
  FROM public.pazienti
  WHERE codice = v_code
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Paziente non trovato';
  END IF;

  v_merged := v_curr || jsonb_build_object(v_date, COALESCE(p_log, '{}'::jsonb));

  SELECT COALESCE(jsonb_object_agg(k, v), '{}'::jsonb)
  INTO v_trimmed
  FROM (
    SELECT key AS k, value AS v
    FROM jsonb_each(v_merged)
    ORDER BY key DESC
    LIMIT 60
  ) sub;

  UPDATE public.pazienti
  SET diario_alimentare = v_trimmed
  WHERE codice = v_code;

  RETURN jsonb_build_object(
    'ok', true,
    'codice', v_code,
    'data', v_date
  );
END;
$$;

-- 3. RPC: salva_alimenti_personali
-- Salva l'elenco persistente degli alimenti personali del singolo paziente.
CREATE OR REPLACE FUNCTION public.salva_alimenti_personali(
  p_codice TEXT,
  p_foods JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code TEXT := UPPER(TRIM(COALESCE(p_codice, '')));
  v_foods JSONB := CASE
    WHEN jsonb_typeof(p_foods) = 'array' THEN p_foods
    ELSE '[]'::jsonb
  END;
BEGIN
  IF v_code = '' THEN
    RAISE EXCEPTION 'Codice paziente mancante';
  END IF;

  UPDATE public.pazienti
  SET alimenti_personali = v_foods
  WHERE codice = v_code;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Paziente non trovato';
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'codice', v_code,
    'count', jsonb_array_length(v_foods)
  );
END;
$$;

-- 4. RPC (solo Medico autenticato): rinomina_codice_paziente
-- Rinomina il codice paziente in-place preservando diario_alimentare, alimenti_personali e diario_peso,
-- evitando righe duplicate su Supabase.
CREATE OR REPLACE FUNCTION public.rinomina_codice_paziente(
  p_vecchio_codice TEXT,
  p_nuovo_codice TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old TEXT := UPPER(TRIM(COALESCE(p_vecchio_codice, '')));
  v_new TEXT := UPPER(TRIM(COALESCE(p_nuovo_codice, '')));
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Accesso non autorizzato';
  END IF;

  IF v_old = '' OR v_new = '' THEN
    RAISE EXCEPTION 'Codici non validi';
  END IF;

  IF v_old = v_new THEN
    RETURN jsonb_build_object('ok', true, 'codice', v_new, 'renamed', false);
  END IF;

  IF EXISTS (SELECT 1 FROM public.pazienti WHERE codice = v_new) THEN
    RAISE EXCEPTION 'Esiste già un paziente con codice %', v_new;
  END IF;

  UPDATE public.pazienti
  SET codice = v_new,
      aggiornato_il = NOW()
  WHERE codice = v_old;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Paziente originale (%) non trovato', v_old;
  END IF;

  RETURN jsonb_build_object('ok', true, 'vecchio', v_old, 'nuovo', v_new, 'renamed', true);
END;
$$;

-- Permessi di esecuzione RPC
GRANT EXECUTE ON FUNCTION public.salva_diario_paziente(TEXT, TEXT, JSONB) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.salva_alimenti_personali(TEXT, JSONB) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.rinomina_codice_paziente(TEXT, TEXT) TO authenticated, service_role;
