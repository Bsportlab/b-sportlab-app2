import { Platform } from 'react-native';
import { searchAlimenti } from './alimenti_db';

export const LIME_DARK = '#4D7C0F';
export const LIME_TEXT = '#3F6212';
export const DOCTOR_WHATSAPP_NUMBER = '393519246513';

// Helper condiviso per compressione immagini (Foto piatto, Etichetta, Frigo, Confronto Prodotti, Menu)
export function compressImageFileToJpeg(file, lang = 'it', maxSide = 1200, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(
      lang === 'de' ? 'Bild konnte nicht gelesen werden.'
      : lang === 'fr' ? 'Impossible de lire l’image.'
      : lang === 'en' ? 'Could not read image.'
      : 'Impossibile leggere l’immagine.'
    ));
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round((img.width || 1) * scale));
        const h = Math.max(1, Math.round((img.height || 1) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const commaIdx = dataUrl.indexOf(',');
        const b64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
        resolve({ base64: b64, mimeType: 'image/jpeg', previewUrl: dataUrl });
      };
      img.onerror = () => reject(new Error(
        lang === 'de' ? 'Ungültiges Bildformat.'
        : lang === 'fr' ? 'Format d’image non valide.'
        : lang === 'en' ? 'Invalid image format.'
        : 'Formato immagine non valido.'
      ));
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function pickAndCompressPhotoWeb(lang = 'it', maxSide = 1200, quality = 0.82, preferCamera = false) {
  return new Promise((resolve, reject) => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      reject(new Error(
        lang === 'de' ? 'Foto-Upload ist derzeit in der Web-App verfügbar.'
        : lang === 'fr' ? 'L’import photo est disponible dans l’app web.'
        : lang === 'en' ? 'Photo upload is available in the web app.'
        : 'Il caricamento foto è disponibile nella web app.'
      ));
      return;
    }
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    if (preferCamera) {
      inp.setAttribute('capture', 'environment');
    }
    inp.onchange = async (e) => {
      const file = e.target?.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      try {
        const compressed = await compressImageFileToJpeg(file, lang, maxSide, quality);
        resolve(compressed);
      } catch (err) {
        reject(err);
      }
    };
    inp.click();
  });
}

export async function startWebVoiceRecording({ mediaRecorderRef, mediaStreamRef, chunksRef, lang = 'it', onAudioReady, onError }) {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder === 'undefined') {
    onError && onError(
      lang === 'de'
        ? 'Mikrofon wird in diesem Browser nicht unterstützt.'
        : lang === 'fr'
        ? 'Micro non supporté ici.'
        : lang === 'en'
        ? 'Microphone not supported here.'
        : 'Microfono non supportato su questo browser.'
    );
    return false;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    mediaStreamRef.current = stream;
    const candidateTypes = ['audio/webm', 'audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg', 'audio/ogg;codecs=opus'];
    const chosenType = candidateTypes.find((mt) => window.MediaRecorder.isTypeSupported && window.MediaRecorder.isTypeSupported(mt)) || '';
    const recorder = chosenType ? new window.MediaRecorder(stream, { mimeType: chosenType }) : new window.MediaRecorder(stream);
    chunksRef.current = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
    };
    recorder.onstop = () => {
      const rawMime = recorder.mimeType || chosenType || 'audio/webm';
      const mimeType = String(rawMime).split(';')[0].trim().toLowerCase() || 'audio/webm';
      const blob = new Blob(chunksRef.current, { type: rawMime });
      try { stream.getTracks().forEach((tr) => tr.stop()); } catch (_) {}
      mediaStreamRef.current = null;
      mediaRecorderRef.current = null;
      if (!blob || blob.size < 400) {
        onError && onError(
          lang === 'de' ? 'Aufnahme zu kurz. Bitte erneut versuchen.' : lang === 'fr' ? 'Enregistrement trop court. Réessayez.' : lang === 'en' ? 'Recording too short. Please try again.' : 'Registrazione troppo breve. Riprova.'
        );
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataStr = String(reader.result || '');
        const commaIdx = dataStr.indexOf(',');
        const base64 = commaIdx !== -1 ? dataStr.slice(commaIdx + 1) : dataStr.replace(/^data:.*?;base64,/, '');
        onAudioReady && onAudioReady({ base64, mimeType });
      };
      reader.onerror = () => onError && onError('Errore lettura audio.');
      reader.readAsDataURL(blob);
    };
    mediaRecorderRef.current = recorder;
    recorder.start(250);
    return true;
  } catch (err) {
    onError && onError(
      lang === 'de'
        ? 'Mikrofonzugriff verweigert.'
        : lang === 'fr'
        ? 'Accès au micro refusé.'
        : lang === 'en'
        ? 'Microphone permission denied.'
        : 'Permesso microfono negato. Abilitalo dalle impostazioni del browser.'
    );
    return false;
  }
}

export function filterPatientFoods(query, flt = [], customFoods = []) {
  if (!query || query.trim().length < 2) return [];
  const norm = (str) => String(str || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const tokens = norm(query).split(/\s+/).filter(Boolean);
  const matchingCustom = (customFoods || []).filter((cf) => {
    const hay = norm(cf.nome);
    return tokens.every((tk) => hay.includes(tk));
  });
  const dbHits = searchAlimenti(query, {
    glutenFree: flt.includes('gf'),
    dairyFree: flt.includes('lf'),
    vegetarian: flt.includes('veg'),
  });
  return [...matchingCustom, ...dbHits];
}

export function suggestFoodGramsForTarget(item, mTarget = {}, curMacros = {}) {
  let suggested = 100;
  if (item.cat === 'C' && item.c > 0) {
    const remC = Math.max(0, (mTarget.c || 0) - (curMacros.c || 0));
    suggested = remC > 3 ? Math.round(remC / (item.c / 100)) : 30;
    suggested = Math.max(15, Math.min(350, suggested));
  } else if (item.cat === 'P' && item.p > 0) {
    const remP = Math.max(0, (mTarget.p || 0) - (curMacros.p || 0));
    suggested = remP > 2 ? Math.round(remP / (item.p / 100)) : 50;
    suggested = Math.max(20, Math.min(300, suggested));
  } else if (item.cat === 'F' && item.f > 0) {
    const remF = Math.max(0, (mTarget.f || 0) - (curMacros.f || 0));
    suggested = remF > 1 ? Math.round(remF / (item.f / 100)) : (String(item.id || '').includes('olio') ? 5 : 10);
    const maxFatG = String(item.id || '').includes('olio') || String(item.id || '').includes('burro_ghee') ? 40 : 120;
    suggested = Math.max(3, Math.min(maxFatG, suggested));
  } else if (item.cat === 'V') {
    suggested = 200;
  } else if (item.cat === 'FR') {
    suggested = 150;
  }
  return suggested;
}

export const trCookedShort = (label, lang = 'it') => {
  const base = label ? String(label).split('/')[0].split('(')[0].trim() : '';
  if (lang === 'it') return base || 'cotto';
  if (lang === 'de') return 'gegart';
  return lang === 'fr' ? 'cuit' : 'cooked';
};
