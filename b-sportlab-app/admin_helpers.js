export const LIME_DARK = '#4D7C0F';
export const LIME_TEXT = '#3F6212';
export const LIME_SOFT = '#F7FEE7';
export const DOC_SUPP_STORAGE_KEY = '@bsportlab_doc_supplements_v1';

export const safeNum = (v) => parseFloat(String(v ?? 0).replace(',', '.')) || 0;

export const formatDateMaskInput = (raw, prev = '') => {
  const s = String(raw || '');
  const p = String(prev || '');
  const isoMatch = s.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  const isDeleting = s.length < p.length;
  let digits = s.replace(/\D/g, '').slice(0, 8);
  if (isDeleting && p.endsWith('/') && s === p.slice(0, -1) && digits.length > 0) {
    digits = digits.slice(0, -1);
  } else if (!isDeleting && s.endsWith('/')) {
    if (digits.length === 1) digits = `0${digits}`;
    else if (digits.length === 3) digits = `${digits.slice(0, 2)}0${digits.slice(2)}`;
  }
  if (digits.length < 2) return digits;
  if (digits.length === 2) {
    return (!isDeleting || s.endsWith('/')) ? `${digits}/` : digits;
  }
  if (digits.length < 4) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  if (digits.length === 4) {
    return (!isDeleting || s.endsWith('/'))
      ? `${digits.slice(0, 2)}/${digits.slice(2)}/`
      : `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
};

export const PROFILI_LIST = [
  {
    id: 'BENESSERE',
    label: '🌱 Benessere & Salute',
    desc: '1 sola giornata standard equilibrata, passi giornalieri (NEAT) e idratazione',
  },
  {
    id: 'FITNESS',
    label: '⚡ Fitness / Amatoriale',
    desc: 'Giorno di riposo muscolare + 1-3 tipologie di allenamento con calorie e carboidrati aumentati',
  },
  {
    id: 'ATLETA',
    label: '🔥 Atleta / Performance',
    desc: 'BMR x LAF + dispendio reale in kJ, peri-workout (intra/post) e microciclo a date reali (GG/MM/AAAA)',
  },
];
