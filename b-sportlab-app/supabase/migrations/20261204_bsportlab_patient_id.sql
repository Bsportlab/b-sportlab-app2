-- ============================================================================
-- B-SPORTLAB: patient_id per collegare più piani/codici allo stesso paziente
-- Migrazione sicura, idempotente e retrocompatibile (non modifica i codici esistenti)
-- ============================================================================

-- 1. Aggiunge la colonna patient_id alla tabella pazienti (se non esiste già)
ALTER TABLE public.pazienti
  ADD COLUMN IF NOT EXISTS patient_id TEXT;

-- 2. Indice per velocizzare le query e la sincronizzazione per patient_id
CREATE INDEX IF NOT EXISTS idx_pazienti_patient_id
  ON public.pazienti (patient_id);

-- 3. Backfill sicuro per tutti i pazienti già presenti:
--    assegna un patient_id univoco basato sul codice esistente senza alterare nulla.
UPDATE public.pazienti
SET patient_id = 'PAT_' || UPPER(REGEXP_REPLACE(codice, '[^A-Za-z0-9]', '', 'g'))
WHERE patient_id IS NULL OR BTRIM(patient_id) = '';

-- 4. Trigger di sincronizzazione automatica dei dati longitudinali del paziente
--    (diario_peso, alimenti_personali, diario_alimentare) tra tutte le schede/codici
--    che condividono lo stesso patient_id.
--    Usa pg_trigger_depth() = 1 per evitare ricorsioni e non altera alcuna RPC esistente.
CREATE OR REPLACE FUNCTION public.sync_paziente_shared_logs()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  IF NEW.patient_id IS NULL OR BTRIM(NEW.patient_id) = '' THEN
    RETURN NEW;
  END IF;

  IF (
    NEW.diario_peso IS DISTINCT FROM OLD.diario_peso
    OR NEW.alimenti_personali IS DISTINCT FROM OLD.alimenti_personali
    OR NEW.diario_alimentare IS DISTINCT FROM OLD.diario_alimentare
  ) THEN
    UPDATE public.pazienti
    SET
      diario_peso = CASE
        WHEN NEW.diario_peso IS DISTINCT FROM OLD.diario_peso THEN NEW.diario_peso
        ELSE diario_peso
      END,
      alimenti_personali = CASE
        WHEN NEW.alimenti_personali IS DISTINCT FROM OLD.alimenti_personali THEN NEW.alimenti_personali
        ELSE alimenti_personali
      END,
      diario_alimentare = CASE
        WHEN NEW.diario_alimentare IS DISTINCT FROM OLD.diario_alimentare THEN NEW.diario_alimentare
        ELSE diario_alimentare
      END
    WHERE patient_id = NEW.patient_id
      AND codice <> NEW.codice;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_paziente_shared_logs ON public.pazienti;

CREATE TRIGGER trg_sync_paziente_shared_logs
AFTER UPDATE OF diario_peso, alimenti_personali, diario_alimentare ON public.pazienti
FOR EACH ROW
EXECUTE FUNCTION public.sync_paziente_shared_logs();
