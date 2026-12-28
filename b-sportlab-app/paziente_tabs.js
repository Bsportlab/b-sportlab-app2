import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Text, View, TextInput, TouchableOpacity, Linking, ScrollView, Share, Platform, Modal, Image } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { s } from './stile';
import * as M from './motore';
import { searchAlimenti, ALIMENTI_DB } from './alimenti_db';
import { UI, trFood, trRecipeText, LANGS, trDayLabel, macroLetters } from './lingue';
import { confirmAction } from './confirm';
import { copyToClipboard } from './clipboard';
import { TipsTab, CONSIGLI_DATA } from './consigli_guida';
import { COLORBLIND_PALETTE, formatDiagnosiClinica, buildDoctorClinicalComparison } from './antropometria';
import { analizzaPastoAI, generaSpesaSettimanaAI } from './supabase';

export { TipsTab, CONSIGLI_DATA };

// Logo B-sportlab in formato JPEG base64 compresso per inclusione vettoriale nel PDF (self-contained)
const BSPORTLAB_LOGO_JPG_B64 =
  '/9j/4AAQSkZJRgABAQAASABIAAD/4QBMRXhpZgAATU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAA6ABAAMAAAABAAEAAKACAAQAAAABAAAAeKADAAQAAAABAAAAeAAAAAD/wAARCAB4AHgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9sAQwACAgICAgIDAgIDBQMDAwUGBQUFBQYIBgYGBgYICggICAgICAoKCgoKCgoKDAwMDAwMDg4ODg4PDw8PDw8PDw8P/9sAQwECAgIEBAQHBAQHEAsJCxAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQ/90ABAAI/9oADAMBAAIRAxEAPwD8BYmZQ5U4OB/Oj7RN/fNIn3X+g/nUVAE32ib++aPtE3981DS7TRYCX7RN/fNH2ib++aiwaMGnYCX7RN/fNH2ib++aiwaMGiwEv2ib++aPtE3981Fg0YNFgJftE3980faJv75qLBowaLAS/aJv75o+0Tf3zUW09KSkBLKzNtLHJxUVSP0X6VHQB//Q/ARPuv8AQfzqKpU+6/0H86ioAK+wPDHhr4LeFvgNoPxK8f8Ah3UPEGpa3q9/YAWt+LRI47RImU4Mb5JL18f19YeK/wDk0HwF/wBjJrX/AKKt68fNoubo07tJy1s2vsye69DnxG8V5/ozP/4Tn9lv/om+s/8Ag6X/AOMUf8Jz+y3/ANE31n/wdL/8Yp3wX/ZF+Mfx78O3Xij4eWNrc2NlP9mkM1ykLeZt3cK3JGO9euy/8E1v2o4kLjRrFyB0W/iyfzFfOYvOcloVZUa2L5ZLRp1JXX4nLPFYeLcZTs/U8g/4Tn9lv/om+s/+Dpf/AIxR/wAJz+y3/wBE31n/AMHS/wDxiuG+K37P3xd+CskS/Ejw1c6RFcMVinYCSCQjssqFlJ9s5rxivdwmCwtemqtCq5RfVTk1+Z004wmuaLuvU+oP+E5/Zb/6JvrP/g6X/wCMUf8ACc/st/8ARN9Z/wDB0v8A8Yr5foro/sal/NL/AMDl/maexifUH/Cc/st/9E31n/wdL/8AGKP+E5/Zb/6JvrP/AIOl/wDjFfL9FH9jUv5pf+By/wAw9jE+hPEvi/8AZ4vvD99aeGPAmq6bq0qYtrmbVlmjifI5aPyV3DGeMivnuiiu7DYaNKPLFt+rb/MuEEtESP0X6VHUj9F+lR10FH//0fwET7r/AEH86iqVPuv9B/OoqACvrDxX/wAmgeAv+xk1r/0Vb18n19YeK/8Ak0DwF/2Mmtf+irevLzH+Lh/8f/tsjnr/ABQ9f0Z+rH/BKX/kiniT/sMf+0RWz+13+2x4y/Zt+MOieENM0W01bRbywhvLgSlkny8jowRhwOF4yOtY3/BKX/kiniT/ALDH/tEV6z+0p+xBpH7SHxN0nx7rXiabS7XT7OKzktYbcO0ixuzkiQsAud2PunFfy/jMVltLijGSzWN6fvdG9bK2x8bUnSjjKjrK61PbPizonhf44fs66yuo2gl0/W9DbUbdZRloZRAZ4mB7MjcZHv61/JxOhjkaM/wkj8jX9Nv7XnxXl/Z++AdzoHhTw7f6ibnT/wCyLe5jiY2llC0Xk+ZPN03Beg7nkkV/NNpeh614huTa6LZTahcAFikEbSNjucKCcV+k+CtGVLLq1ackqbldarTvfsexw9Hloyk3pcxaK7r/AIVl8QycDw1qP/gLL/8AE1xc8EttK0E6GOSMlWVhggjggj1FfstHE06l/ZyT9GmfQRqRl8LuQ0UUVsUFFFFAEj9F+lR1I/RfpUdAH//S/ARPuv8AQfzqKpU+6/0H86ioAK+sPFf/ACaB4C/7GTWv/RVvXyfX1h4r/wCTQfAX/Yya1/6Kt68rMf4uH/x/+2yOev8AFD1/Rn6sf8Epf+SKeJP+wx/7RFeL/wDBRf45fFr4U/HbQbfwB4ovdFtv7HguGggkxC8nnSZLIQQcgAHPavaP+CU3HwT8Rn/qMf8AtEV7F+0f+xF4a/aR+I2meO/EPiS50yKws47NrW3hRzIkbs+fMY/KTux0Nfzas4weA4rxlfHq9N8y2vq7dD5H28KeNnKotNT6I+HWpw/GT4JaFqfim2SWPxbo8f22IqNrefHsk46cnJHpX89HwT+M2n/sd/tA+KdSm0l9dgsjfaWkUcoiOPOwG3EHoE6V/QJ4/wDHvw//AGafhGdS1S5isNN8PWK29hbuw8yeSJNsMSL1ZmIGcD1Nfye+JtbufEviHUfEN4cz6lcS3D/70rFj/OvpPCHJXiMNjFXg/YVGkk7rv/wDtyLD88J8691n7TL/AMFd9CVgx+HlxgHPF6v/AMTX4v8Ai7W08S+KNW8QpGYRqd3PchCclBM5faT3xmucor9kyPhfA5bzfU6fLzb6t7ep9Bh8HTpX9mrXCiiivfOkKKKKAJH6L9KjqR+i/So6AP/T/ARPuv8AQfzqKpU+6/0H86ioAK+sPFf/ACaB4C/7GTWv/RVvXyfX1j4qGf2QfAIHfxLrX/oq3rysy/iYf/H/AO2SOevvD1/RnkXgf44fFz4a6ZNo3gLxXf6FZXEnnSQ2suxGkxjcR64rsz+1n+0mRg/EXWP/AAINRJ8ALy18K2ev+JfFei+H7/VLI6hZaXfXDx3dxbc7XGEaNPM2nYHdS2OBXgXlPyQMgdTRTw2DxDc1Ti3fVuP6tajj7OWqX4HU+LfH/jfx5drfeNNevdbnT7rXk7zbc/3dxIH4VyOc1KInbOBnFCwu3CjOa9OEFFcsVZI2VloRUV6h4e+EfjHX9bOgNbf2ddnS5tXQXWYxJaQxNLvXg53Kp2+teZiJ2OByTUU68JtqLvYSmnsMx3pK9H8N/D648ReC/FXi+O6WFPC4tC8RUlpftUhjG0jptxk5rzxo2QfN24pwqxk5Ri9Vo/uT/UUZp3SI6KKK0LJJARtz6VHU8/VfpUFAH//U/ARPuv8AQfzqKpU+6/0H86ioAK+sfFX/ACaF4Bx/0Mutf+irevk6vrDxVz+yB4B/7GTWv/RVvXlZl/Ew/wDj/wDbJHPX3h6/oz1/4feH/EHjPwrotr8c9L0jU/AdvpMwtfEIvIIr3S4Y0doYt0UgkdlkwohkRj82BxyO3stI8W2ejfCtfBVloI8KXmi2kmvyXkdkrvEZZA8l2Z8ShTEPlMfPp81fmCss6oYt7bOu3PH5V2nizx3rfi+z0Ky1IRxx6Bp8WmweUCu6GEsVL88t8xzXmYjhyU5L3lbXS2iv1Svv5q2utjCeCu9z7f0S2hOgof2a4tImzr+pJq/9ofZXkGn+d/oZb7aci2MOclPm/vc4rnPiP4t8G+BPCvi26+D40xUuvF0trBMIYbl1sjZgyLAJgzLC0udrY6YANfBitLHny2K54ODjIpuHxjtXTT4egpuU3dem+t9e9unZFrBq+rP1YfXfEfjXx74O1K5u7GbStV8CXdpZzCSztw+oNZSRyQswKFCGwAsmAD0rwP4MfCDxj4F8V6hf+JlgtL+DTZLiys4LjTLu4vmEqRukLSvLDGyBt5LfNtB2gmviYPOAAGOF6DPSlElwGDB2BHQ5qIZBKFOVKE0ou2nL2+f3/gJYOycU9H5H6x3xt7W9+ITfD8aRb+ItW0HQbiO3up7J1e/ErCYIOLZrgAcgAKDk4zivjr9oyEx6X4NfxTHYxeP5Le6OtrYeSFEfmKLPzltv3InK7923nbt3c18v7pgdwY59c0j+Y7FnJZj1JOTTy3h5YaopqV7W6a6RUdXfbS9u46GEUHe/9WsR0U7a3pRtb0r6Kx2Es/VfpUFSyknbn0qKkB//1fwET7r/AEH86iqVPuv9B/OoqACvqvwb8XvhKPhFpXww+JvhXUtYGj6jd38E9hfpaD/S1jVlZWjfONgwc18qU7cwGM1y4rBwrJKd9HdWdnfb9TOpTUtz6o/4S/8AZL/6J/4i/wDBzF/8Yo/4S/8AZL/6J/4i/wDBzF/8Yr5X3N60bm9a5/7Kh/PL/wACZH1aPd/efVH/AAl/7Jf/AET/AMRf+DmL/wCMUf8ACX/sl/8ARP8AxF/4OYv/AIxXyvub1o3N60f2VD+eX/gTD6tHu/vPqj/hL/2S/wDon/iL/wAHMX/xij/hL/2S/wDon/iL/wAHMX/xivlfc3rRub1o/sqH88v/AAJh9Wj3f3n1R/wl/wCyX/0T/wARf+DmL/4xR/wl/wCyX/0T/wARf+DmL/4xXyvub1o3N60f2VD+eX/gTD6tHu/vPqj/AIS/9kv/AKJ/4i/8HMX/AMYo/wCEv/ZL/wCif+Iv/BzF/wDGK+V9zetG5vWj+yofzy/8CYvq0e7+87v4iah4B1LXFuPhzpN5o2leUo8i9uVupfMGdzb1RBg+mK4KpHOQv0/rUdd9OCjFRXQ3irKx/9b8BIxlXA9B/Om7G9KdF1NPoAi2N6UbG9KlooAi2N6UbG9KlooAi2N6UbG9KlooAi2N6UbG9KlooAi2N6UbG9KlooAi2N6UbG9KlooAjkBG0H0qOpZeoqKgD//Z';

const LIME_DARK = '#4D7C0F';
const LIME_TEXT = '#3F6212';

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

export function RecipeCard({
  it,
  isBest,
  isPeriWorkout,
  isAdded,
  isFav,
  isConsumed = false,
  shopDay,
  flt,
  showMacro,
  lang = 'it',
  canAdd = true,
  onAdd,
  onToggleFav,
  onToggleConsumed = null,
}) {
  const t = UI[lang] || UI.it;
  const seaKey = it.sea.includes('summer') ? 'summer' : it.sea.includes('winter') ? 'winter' : 'all';
  const seaLabel = t.seaBadges[seaKey];
  const mealLabel = (t.meals[it.m] || it.m).toUpperCase();
  const dayLabel = t.days[shopDay] || shopDay;
  const trRec = trRecipeText(it, lang);

  const dosi = [];
  if (it.gP > 0) dosi.push(`${it.gP}g ${trFood(M.fmtName(it.nomeP, flt), lang)}`);
  if (it.gC > 0) dosi.push(`${it.gC}g ${trFood(M.fmtName(it.nomeC, flt), lang)}`);
  if (it.gF > 0) dosi.push(`${it.gF}g ${trFood(M.fmtName(it.nomeF, flt), lang)}`);
  if (it.gV > 10) dosi.push(`${it.gV}g ${trFood(M.fmtName(it.nomeV, flt), lang)}`);

  return (
    <View style={[s.rCard, isBest && s.best]}>
      <View style={[s.banner, { backgroundColor: it.bg }]}>
        <Text style={s.ico}>{it.ico}</Text>
        <Text style={s.seaPill}>{seaLabel}</Text>
        <Text style={s.mealPill}>{mealLabel}</Text>
      </View>
      <View style={s.rBody}>
        <View style={s.rowBet}>
          <View style={{ flex: 1 }}>
            {it.hits > 0 ? <Text style={s.gBadge}>{t.inPantry} ({it.hits})</Text> : null}
            {it.restOnly ? (
              <Text style={[s.gBadge, { backgroundColor: '#ECFDF5', color: '#047857', borderColor: '#6EE7B7', borderWidth: 1 }]}>
                🥗 {lang === 'de' ? 'Ideal für Ruhetage' : lang === 'fr' ? 'Idéal jour de repos' : lang === 'en' ? 'Rest-day bowl' : 'Insalatona • Giorno di riposo'}
              </Text>
            ) : null}
            {isPeriWorkout ? <Text style={s.badge}>{t.periBadge}</Text> : null}
            <Text style={s.rTitle}>{trRec.title}</Text>
          </View>
          <TouchableOpacity onPress={onToggleFav} style={{ paddingLeft: 8 }}>
            <Text style={{ fontSize: 22 }}>{isFav ? '❤️' : '🤍'}</Text>
          </TouchableOpacity>
        </View>
        {showMacro ? (
          <Text style={s.rTag}>~{it.kcal} kcal • {macroLetters(lang).p}: {it.totP}g | {macroLetters(lang).f}: {it.totF}g | {macroLetters(lang).c}: {it.totC}g</Text>
        ) : null}
        <Text style={s.bold}>{t.prepTitle}</Text>
        <Text style={[s.txt, { marginBottom: 6 }]}>
          <Text style={s.bTxt}>{t.useWord} </Text>{dosi.join(', ')}.
        </Text>
        {it.veggiesOmitted ? (
          <Text style={{ fontSize: 11, color: '#92400E', backgroundColor: '#FEF3C7', paddingHorizontal: 7, paddingVertical: 4, borderRadius: 6, marginBottom: 6, fontWeight: '600' }}>
            {lang === 'de'
              ? '🌿 Gemüsebeilage automatisch weggelassen (Peri-Workout / hohe Kohlenhydrate).'
              : lang === 'fr'
              ? '🌿 Légumes d’accompagnement retirés automatiquement (péri-workout / charge glucidique).'
              : lang === 'en'
              ? '🌿 Vegetable side omitted automatically (peri-workout / high-carb meal).'
              : '🌿 Verdure omesse automaticamente per digeribilità (pasto peri-workout / 2 g/kg carbo).'}
          </Text>
        ) : null}
        <Text style={s.txt}>{trRec.steps}</Text>
        {canAdd ? (
          <TouchableOpacity style={[s.sBtn, isAdded && s.sBtnOk]} onPress={onAdd}>
            <Text style={s.sBtnTxt}>
              {isAdded ? `${t.addedMenuBtn} (${dayLabel})` : `${t.addMenuBtn} (${dayLabel})`}
            </Text>
          </TouchableOpacity>
        ) : null}
        {onToggleConsumed ? (
          <TouchableOpacity
            style={{
              marginTop: 6,
              paddingVertical: 7,
              paddingHorizontal: 10,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: isConsumed ? '#16A34A' : '#86EFAC',
              backgroundColor: isConsumed ? '#DCFCE7' : '#F0FDF4',
              alignItems: 'center',
            }}
            onPress={() => onToggleConsumed({ ...it, title: trRec.title, ingredientsLabel: dosi.join(', ') })}
          >
            <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: isConsumed ? '#166534' : '#15803D' }}>
              {isConsumed
                ? (lang === 'de' ? '☑️ Heute gegessen (in Tagebuch & Teller)' : lang === 'fr' ? '☑️ Mangée aujourd’hui (Journal & Assiette)' : lang === 'en' ? '☑️ Eaten today (in Diary & Plate)' : '☑️ Ho mangiato questa ricetta (sincronizzata)')
                : (lang === 'de' ? '🍽️ Als gegessen markieren' : lang === 'fr' ? '🍽️ J’ai mangé cette recette' : lang === 'en' ? '🍽️ I ate this recipe' : '🍽️ Ho mangiato questa ricetta')}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

export function WeightTab({ paziente, pesoOggi, setPesoOggi, handleSaveWeight, onDeleteWeight, pesoMsg, lang = 'it' }) {
  const t = UI[lang] || UI.it;
  const startW = parseFloat(String(paziente?.peso_visita || '0').replace(',', '.')) || 0;
  const diary = paziente?.diario_peso || [];
  const lastW = diary.length > 0 ? Number(diary.at(-1).peso) : null;
  const diffW = lastW !== null && startW > 0 ? (lastW - startW).toFixed(1) : null;

  return (
    <View>
      <Text style={s.sec}>{t.weightTitle || '⚖️ Monitoraggio Peso Corporeo'}</Text>
      <View style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 10, padding: 10, marginBottom: 10 }}>
        <Text style={{ fontSize: 11.5, color: '#1E3A8A', fontWeight: '600', lineHeight: 16 }}>
          ⏰{' '}
          {lang === 'de'
            ? 'Tipp: Wiege dich immer morgens nüchtern nach dem Toilettengang, leicht bekleidet oder unbekleidet und vor dem Frühstück.'
            : lang === 'fr'
            ? 'Conseil : pesez-vous le matin à jeun après être allé aux toilettes, avant de boire ou manger, pour des données fiables.'
            : lang === 'en'
            ? 'Tip: always weigh yourself in the morning fasted, after using the bathroom and before breakfast, for consistent tracking.'
            : 'Consiglio: pesati sempre al mattino a digiuno dopo essere andato in bagno, prima di bere o fare colazione, per un dato reale e confrontabile.'}
        </Text>
      </View>
      <View style={s.card}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <TextInput
            style={[s.inp, { flex: 1, height: 44, paddingVertical: 0, paddingHorizontal: 12, outlineStyle: 'none' }]}
            inputMode="decimal"
            placeholder="es. 71.5"
            value={pesoOggi}
            onChangeText={setPesoOggi}
            onSubmitEditing={handleSaveWeight}
            returnKeyType="done"
          />
          <TouchableOpacity
            style={[s.btn, { marginTop: 0, height: 44, paddingHorizontal: 20, justifyContent: 'center', alignItems: 'center', flexShrink: 0 }]}
            onPress={handleSaveWeight}
          >
            <Text style={s.btnTxt}>{t.saveBtn || 'Salva'}</Text>
          </TouchableOpacity>
        </View>
        {pesoMsg ? <Text style={{ color: pesoMsg.includes('⚠️') ? '#DC2626' : '#15803D', fontWeight: 'bold', marginTop: 6, textAlign: 'center' }}>{pesoMsg}</Text> : null}
      </View>
      <View style={s.card}>
        <View style={s.rowBet}>
          <Text style={s.bold}>{t.historyLbl}</Text>
          {diffW !== null ? (
            <Text style={{ fontWeight: 'bold', color: LIME_TEXT, fontSize: 12 }}>
              Start: {startW} kg ({Number(diffW) > 0 ? `+${diffW}` : diffW} kg)
            </Text>
          ) : null}
        </View>
        {diary.length === 0 ? (
          <Text style={s.txt}>{t.noWeights}</Text>
        ) : (
          diary.slice().reverse().map((item, idx) => {
            const pct = startW > 0 ? Math.max(20, Math.min(100, Math.round((Number(item.peso) / (startW * 1.15)) * 100))) : 60;
            return (
              <View key={idx} style={{ marginTop: 6 }}>
                <View style={s.rowBet}>
                  <Text style={s.txt}>📅 {item.data}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={s.bTxt}>{item.peso} kg</Text>
                    {onDeleteWeight ? (
                      <TouchableOpacity
                        onPress={() => {
                          const wTitle = t?.confirmDeleteWeightTitle || 'Elimina pesata';
                          const wMsg = t?.confirmDeleteWeightMsg || 'Vuoi eliminare questa pesata dallo storico?';
                          confirmAction({
                            title: wTitle,
                            message: `${wMsg}\n(${item.data} • ${item.peso} kg)`,
                            confirmText: t?.deleteBtn || 'Elimina',
                            cancelText: t?.confirmCancelBtn || 'Annulla',
                            onConfirm: () => onDeleteWeight(item.data),
                          });
                        }}
                        style={{ marginLeft: 10, paddingHorizontal: 6, paddingVertical: 2 }}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Text style={{ color: '#94A3B8', fontSize: 13, fontWeight: 'bold' }}>✕</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
                <View style={{ height: 6, backgroundColor: '#EDF2F7', borderRadius: 4, overflow: 'hidden' }}>
                  <View style={{ width: `${pct}%`, height: '100%', backgroundColor: LIME_DARK }} />
                </View>
              </View>
            );
          })
        )}
      </View>
    </View>
  );
}

export function PrefsTab({ season, setSeason, flt, setFlt, bad, setBad, lang = 'it' }) {
  const t = UI[lang] || UI.it;
  return (
    <View>
      <Text style={s.sec}>{t.prefsTitle}</Text>
      <View style={s.card}>
        <Text style={s.lbl}>{t.seasonLbl}</Text>
        <View style={s.chips}>
          {M.SEASONS.map(([k]) => (
            <TouchableOpacity key={k} style={[s.chip, season === k && s.chipAct]} onPress={() => setSeason(k)}>
              <Text style={[s.cTxt, season === k && s.cTxtAct]}>{t.seasons[k]}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={s.lbl}>{t.fltLbl}</Text>
        <View style={s.chips}>
          {M.FILTERS.map(([k]) => (
            <TouchableOpacity key={k} style={[s.chip, flt.includes(k) && s.chipAct]} onPress={() => setFlt((p) => (p.includes(k) ? p.filter((i) => i !== k) : [...p, k]))}>
              <Text style={[s.cTxt, flt.includes(k) && s.cTxtAct]}>{t.filters[k]}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={s.lbl}>{t.badLbl}</Text>
        <TextInput style={s.tInp} placeholder={t.badPh} value={bad} onChangeText={setBad} />
      </View>
    </View>
  );
}

export function FavsTab({
  recipes,
  favs,
  setFavs,
  meal,
  setMeal,
  daily,
  shopDay,
  weekPlan,
  setWeekPlan,
  flt,
  bad = '',
  showMacro,
  lang = 'it',
}) {
  const t = UI[lang] || UI.it;
  const curTarget = daily?.mealTargets?.[meal] || { c: 50, p: 30, f: 15 };
  const favRecipes = useMemo(() => {
    return (recipes || [])
      .filter((r) => (favs || []).includes(r.id))
      .map((r) => {
        const compatible = M.isRecipeCompatible(r, flt, bad);
        const omitV = M.shouldOmitPeriVeggies(curTarget, daily?.peso);
        return {
          ...M.calcOne(r, curTarget.c, curTarget.p, curTarget.f, omitV),
          _isCompatible: compatible,
        };
      });
  }, [recipes, favs, curTarget.c, curTarget.p, curTarget.f, curTarget.isPeriWorkout, daily?.peso, flt, bad]);

  const warningText =
    t.favIncompatibleWarning ||
    '⚠️ Non più compatibile con le intolleranze o gli alimenti esclusi impostati.';

  return (
    <View>
      <Text style={s.sec}>{t.favTitle}</Text>
      <View style={s.row}>
        {M.MEALS.map((m) => (
          <TouchableOpacity key={m} style={[s.mBtn, meal === m && s.mAct]} onPress={() => setMeal(m)}>
            <Text style={[s.mTxt, meal === m && s.mTxtAct]}>{t.meals[m] || m}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {favRecipes.length === 0 ? (
        <View style={s.card}>
          <Text style={s.txt}>{t.favEmpty}</Text>
        </View>
      ) : (
        favRecipes.map((it) => (
          <View key={it.id} style={{ marginBottom: 8 }}>
            {!it._isCompatible ? (
              <View
                style={[
                  s.wBox,
                  {
                    backgroundColor: '#FFF5F5',
                    borderColor: '#E53E3E',
                    marginBottom: 6,
                  },
                ]}
              >
                <Text style={[s.txt, { color: '#9B2C2C', fontWeight: 'bold' }]}>{warningText}</Text>
              </View>
            ) : null}
            <RecipeCard
              it={it}
              isBest={false}
              isPeriWorkout={curTarget.isPeriWorkout}
              isAdded={weekPlan[shopDay]?.[meal]?.id === it.id}
              isFav={true}
              shopDay={shopDay}
              flt={flt}
              showMacro={showMacro}
              lang={lang}
              canAdd={it._isCompatible}
              onToggleFav={() => setFavs((p) => p.filter((x) => x !== it.id))}
              onAdd={() => {
                if (!it._isCompatible) return;
                setWeekPlan((p) => ({ ...p, [shopDay]: { ...p[shopDay], [meal]: it } }));
              }}
            />
          </View>
        ))
      )}
    </View>
  );
}

const DOCTOR_WHATSAPP_NUMBER = '393519246513';

async function startWebVoiceRecording({ mediaRecorderRef, mediaStreamRef, chunksRef, lang = 'it', onAudioReady, onError }) {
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

function filterPatientFoods(query, flt = [], customFoods = []) {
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

function suggestFoodGramsForTarget(item, mTarget = {}, curMacros = {}) {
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

export function ShopTab({
  shopDay,
  setShopDay,
  weekPlan,
  setWeekPlan,
  flt,
  lang = 'it',
  onSelectMealToPick,
  onFillDay,
  targetDays = [],
  allowAiDiario = false,
  patientCode = '',
  bad = [],
  daily = null,
  customFoods = [],
  hideMacros = false,
  paziente = null,
  athleteDays = [],
}) {
  const activeDaysList = targetDays.length > 0
    ? targetDays
    : M.DAYS.map((d) => ({ id: d, dayKey: d, shortLabel: UI[lang]?.days?.[d] || d, label: UI[lang]?.days?.[d] || d }));
  const t = UI[lang] || UI.it;
  const [selectedCopyDays, setSelectedCopyDays] = useState([]);
  const [copiedMsg, setCopiedMsg] = useState('');
  const [copyFeedback, setCopyFeedback] = useState('');
  const [freeMealKey, setFreeMealKey] = useState(null);
  const [freeQuery, setFreeQuery] = useState('');
  const [freeSelectedFood, setFreeSelectedFood] = useState(null);
  const [freeGrams, setFreeGrams] = useState('100');
  const [freeIsCooked, setFreeIsCooked] = useState(false);
  const [freeVoiceRec, setFreeVoiceRec] = useState(false);
  const [freeVoiceLoading, setFreeVoiceLoading] = useState(false);
  const [freeVoiceErr, setFreeVoiceErr] = useState('');
  const freeMediaStreamRef = useRef(null);
  const freeMediaRecorderRef = useRef(null);
  const freeAudioChunksRef = useRef([]);

  const handleToggleFreeVoice = async () => {
    if (freeVoiceRec) {
      try {
        if (freeMediaRecorderRef.current && freeMediaRecorderRef.current.state !== 'inactive') {
          freeMediaRecorderRef.current.stop();
        }
      } catch (_) {}
      setFreeVoiceRec(false);
      return;
    }
    if (!allowAiDiario || !patientCode) return;
    setFreeVoiceErr('');
    const targetMealOnStart = freeMealKey;
    const started = await startWebVoiceRecording({
      mediaRecorderRef: freeMediaRecorderRef,
      mediaStreamRef: freeMediaStreamRef,
      chunksRef: freeAudioChunksRef,
      lang,
      onError: (msg) => {
        setFreeVoiceRec(false);
        setFreeVoiceLoading(false);
        setFreeVoiceErr(msg);
      },
      onAudioReady: async ({ base64, mimeType }) => {
        setFreeVoiceRec(false);
        setFreeVoiceLoading(true);
        try {
          const res = await analizzaPastoAI({
            codice: patientCode,
            mode: 'audio',
            audioBase64: base64,
            mimeType,
            meal: targetMealOnStart,
            lang,
          });
          const rawItems = Array.isArray(res?.items) ? res.items : [];
          if (rawItems.length === 0) {
            throw new Error(lang === 'de' ? 'Keine Lebensmittel erkannt.' : lang === 'fr' ? 'Aucun aliment détecté.' : lang === 'en' ? 'No foods recognized.' : 'Nessun alimento riconosciuto, riprova.');
          }
          const mapped = rawItems.map((it, idx) => ({
            id: `wf_ai_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
            foodId: `ai_${idx}`,
            nome: String(it.nome || '').trim(),
            isCustom: true,
            grams: Math.max(1, Math.round(Number(it.grams) || 100)),
            gramsRaw: Math.max(1, Math.round(Number(it.grams) || 100)),
            isCooked: Boolean(it.isCooked),
            cookedRatio: 1.0,
            kcal: Math.max(0, Math.round(Number(it.kcal) || 0)),
            p: Math.max(0, Math.round(Number(it.p) || 0)),
            c: Math.max(0, Math.round(Number(it.c) || 0)),
            f: Math.max(0, Math.round(Number(it.f) || 0)),
          })).filter((x) => x.nome);
          const curExisting = weekPlan?.[shopDay]?.[targetMealOnStart];
          const prevItems = curExisting?.isCustomFree && Array.isArray(curExisting.items) ? curExisting.items : [];
          saveFreeMealItems(targetMealOnStart, [...prevItems, ...mapped]);
        } catch (err) {
          setFreeVoiceErr(err?.message || 'Errore AI');
        } finally {
          setFreeVoiceLoading(false);
        }
      },
    });
    if (started) setFreeVoiceRec(true);
  };

  const freeSearchResults = useMemo(() => {
    return filterPatientFoods(freeQuery, flt, customFoods);
  }, [freeQuery, flt, customFoods]);

  const currentFreeMealItems = useMemo(() => {
    if (!freeMealKey) return [];
    const existing = weekPlan?.[shopDay]?.[freeMealKey];
    return existing?.isCustomFree && Array.isArray(existing.items) ? existing.items : [];
  }, [freeMealKey, weekPlan, shopDay]);

  const openFreeFoodPlanner = (m) => {
    setFreeMealKey(m);
    setFreeQuery('');
    setFreeSelectedFood(null);
    setFreeGrams('100');
    setFreeIsCooked(false);
  };

  const selectFreeFoodForPlan = (item) => {
    setFreeSelectedFood(item);
    setFreeIsCooked(false);
    const mTarget = daily?.mealTargets?.[freeMealKey] || { c: 50, p: 30, f: 15 };
    const curTotals = currentFreeMealItems.reduce(
      (acc, it) => ({ c: acc.c + (it.c || 0), p: acc.p + (it.p || 0), f: acc.f + (it.f || 0) }),
      { c: 0, p: 0, f: 0 }
    );
    setFreeGrams(String(suggestFoodGramsForTarget(item, mTarget, curTotals)));
  };

  const saveFreeMealItems = (mealK, nextItems) => {
    setWeekPlan((prev) => {
      const nextDay = { ...(prev[shopDay] || {}) };
      if (!nextItems || nextItems.length === 0) {
        nextDay[mealK] = null;
      } else {
        const totKcal = nextItems.reduce((s0, x) => s0 + (x.kcal || 0), 0);
        const totC = nextItems.reduce((s0, x) => s0 + (x.c || 0), 0);
        const totP = nextItems.reduce((s0, x) => s0 + (x.p || 0), 0);
        const totF = nextItems.reduce((s0, x) => s0 + (x.f || 0), 0);
        nextDay[mealK] = {
          id: `custom_${shopDay}_${mealK}`,
          m: mealK,
          isCustomFree: true,
          n: nextItems.map((it) => `${it.nome} ${it.grams}g`).join(' + '),
          items: nextItems,
          kcal: Math.round(totKcal),
          totC: Math.round(totC * 10) / 10,
          totP: Math.round(totP * 10) / 10,
          totF: Math.round(totF * 10) / 10,
        };
      }
      return { ...prev, [shopDay]: nextDay };
    });
  };

  const handleConfirmAddFreeFood = () => {
    if (!freeSelectedFood || !freeMealKey) return;
    const gNum = parseFloat(String(freeGrams).replace(',', '.')) || 100;
    const effRaw = freeIsCooked && freeSelectedFood.cookedRatio > 0
      ? Math.round(gNum / freeSelectedFood.cookedRatio)
      : Math.round(gNum);
    const newItem = {
      id: `wf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      foodId: freeSelectedFood.id,
      nome: freeSelectedFood.nome,
      isCustom: Boolean(freeSelectedFood.isCustom),
      grams: Math.round(gNum),
      gramsRaw: effRaw,
      isCooked: freeIsCooked,
      cookedRatio: freeSelectedFood.cookedRatio || 1.0,
      kcal: Math.round(((freeSelectedFood.kcal || 0) * effRaw) / 100),
      p: Math.round(((freeSelectedFood.p || 0) * effRaw) / 100),
      c: Math.round(((freeSelectedFood.c || 0) * effRaw) / 100),
      f: Math.round(((freeSelectedFood.f || 0) * effRaw) / 100),
    };
    saveFreeMealItems(freeMealKey, [...currentFreeMealItems, newItem]);
    setFreeSelectedFood(null);
    setFreeQuery('');
    setFreeGrams('100');
    setFreeIsCooked(false);
  };

  const groupedAisles = useMemo(() => {
    return M.getWeekShopByAisle(weekPlan, flt);
  }, [weekPlan, flt]);

  const triggerCopyFeedback = (text) => {
    setCopyFeedback(text);
    setTimeout(() => setCopyFeedback(''), 2500);
  };

  const buildShoppingText = () => {
    const lines = [t.shopShareHeader, ''];
    groupedAisles.forEach((group) => {
      lines.push(t.aisles[group.aisle] || group.aisle);
      group.items.forEach(([k, g]) => {
        lines.push(`• ${trFood(k, lang)}: ${g}g`);
      });
      lines.push('');
    });
    return lines.join('\n').trim();
  };

  const handleShareWhatsApp = () => {
    if (groupedAisles.length === 0) return;
    const text = buildShoppingText();
    Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`);
  };

  const handleCopyClipboard = async () => {
    if (groupedAisles.length === 0) return;
    const text = buildShoppingText();
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedMsg(t.copiedClipboardMsg);
      setTimeout(() => setCopiedMsg(''), 2500);
    }
  };

  const activeDayObj = activeDaysList.find((x) => x.dayKey === shopDay || x.id === shopDay);
  const currentDayDisplay = activeDayObj ? (activeDayObj.shortLabel || activeDayObj.label) : (t.days[shopDay] || shopDay);

  const toggleCopyTarget = (d) => {
    if (d === shopDay) return;
    setSelectedCopyDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  };

  const applyCopyToSelected = () => {
    if (selectedCopyDays.length === 0) return;
    const targetsLabel = selectedCopyDays.map((dKey) => {
      const match = activeDaysList.find((x) => x.dayKey === dKey || x.id === dKey);
      return match ? (match.shortLabel || match.label) : (t.days[dKey] || dKey);
    }).join(', ');
    setWeekPlan((prev) => M.copyDayPlan(prev, shopDay, selectedCopyDays));
    setSelectedCopyDays([]);
    triggerCopyFeedback(`✅ ${currentDayDisplay} → ${targetsLabel}`);
  };

  const applyCopyToAll = () => {
    const cpTitle = t?.confirmCopyAllTitle || 'Copia su tutta la settimana';
    const cpMsg = t?.confirmCopyAllMsg || 'Vuoi copiare questo menù su tutti gli altri giorni? I pasti già scelti negli altri giorni verranno sostituiti.';
    confirmAction({
      title: cpTitle,
      message: `${cpMsg}\n(${currentDayDisplay})`,
      confirmText: t?.copyBtn || 'Copia',
      cancelText: t?.confirmCancelBtn || 'Annulla',
      isDestructive: false,
      onConfirm: () => {
        setWeekPlan((prev) => M.copyDayPlan(prev, shopDay, activeDaysList.map((x) => x.dayKey || x.id)));
        triggerCopyFeedback(`✅ ${t.copyAllDaysBtn || 'Copia'} (${currentDayDisplay})`);
      },
    });
  };

  // ─── LISTA SPESA SETTIMANALE PRATICA AI (POPUP MODAL) ──────────────────────
  const normPazShop = useMemo(() => (paziente ? M.normalizePaziente(paziente) : null), [paziente]);
  const fitnessWorkoutsList = useMemo(
    () => (normPazShop?.metodo === 'FITNESS' ? (normPazShop.piano_dati?.workouts_fitness || []) : []),
    [normPazShop]
  );
  const weeklyStorageKey = `@bsportlab_weekly_shop_${String(patientCode || 'guest').trim().toUpperCase()}`;

  const [showWeeklyModal, setShowWeeklyModal] = useState(false);
  const [wkWorkoutCounts, setWkWorkoutCounts] = useState({});
  const [wkSelfDays, setWkSelfDays] = useState(3);
  const [wkSelfDuration, setWkSelfDuration] = useState('60');
  const [wkSelfIntensity, setWkSelfIntensity] = useState('media');
  const [wkNotes, setWkNotes] = useState('');
  const [wkLoading, setWkLoading] = useState(false);
  const [wkError, setWkError] = useState('');
  const [wkResult, setWkResult] = useState(null);
  const [wkChecked, setWkChecked] = useState({});
  const [wkCopiedMsg, setWkCopiedMsg] = useState('');

  useEffect(() => {
    if (fitnessWorkoutsList.length > 0) {
      setWkWorkoutCounts((prev) => {
        if (Object.keys(prev).length > 0) return prev;
        const init = {};
        fitnessWorkoutsList.forEach((w, idx) => {
          init[w.id] = idx === 0 ? 2 : idx === 1 ? 1 : 0;
        });
        return init;
      });
    }
  }, [fitnessWorkoutsList]);

  useEffect(() => {
    AsyncStorage.getItem(weeklyStorageKey)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed?.result) setWkResult(parsed.result);
        if (parsed?.checked) setWkChecked(parsed.checked);
      })
      .catch(() => {});
  }, [weeklyStorageKey]);

  const persistWeeklyShop = (nextResult, nextChecked) => {
    AsyncStorage.setItem(
      weeklyStorageKey,
      JSON.stringify({ result: nextResult, checked: nextChecked, updatedAt: Date.now() })
    ).catch(() => {});
  };

  const totalSelectedWorkoutDays = useMemo(() => {
    if (normPazShop?.metodo !== 'FITNESS') return 0;
    if (normPazShop.allow_self_fitness_workout) return Math.max(0, Math.min(7, wkSelfDays));
    return Math.min(
      7,
      fitnessWorkoutsList.reduce((acc, w) => acc + (parseInt(wkWorkoutCounts[w.id], 10) || 0), 0)
    );
  }, [normPazShop, fitnessWorkoutsList, wkWorkoutCounts, wkSelfDays]);

  const adjustWorkoutCount = (wId, delta) => {
    setWkWorkoutCounts((prev) => {
      const curVal = parseInt(prev[wId], 10) || 0;
      const othersSum = fitnessWorkoutsList.reduce(
        (acc, w) => (w.id === wId ? acc : acc + (parseInt(prev[w.id], 10) || 0)),
        0
      );
      const maxForThis = Math.max(0, 7 - othersSum);
      const nextVal = Math.max(0, Math.min(maxForThis, curVal + delta));
      return { ...prev, [wId]: nextVal };
    });
  };

  const handleGenerateWeeklyShop = async () => {
    if (wkLoading) return;
    setWkLoading(true);
    setWkError('');
    try {
      const weeklyTotals = M.computeWeeklyNutritionBudget({
        paziente: normPazShop || paziente,
        workoutCounts: wkWorkoutCounts,
        selfWorkoutDays: wkSelfDays,
        selfWorkoutDurationMin: parseInt(wkSelfDuration, 10) || 60,
        selfWorkoutIntensity: wkSelfIntensity,
        athleteDays,
      });

      const sampleTitles = [];
      Object.values(weekPlan || {}).forEach((dayObj) => {
        Object.values(dayObj || {}).forEach((mealObj) => {
          if (mealObj && (mealObj.n || mealObj.title) && sampleTitles.length < 12) {
            const label = mealObj.title || mealObj.n;
            if (!sampleTitles.includes(label)) sampleTitles.push(label);
          }
        });
      });

      const res = await generaSpesaSettimanaAI({
        codice: String(patientCode || '').trim(),
        weeklyTotals,
        intolerances: { flt, bad },
        plannedMealsSample: sampleTitles,
        text: wkNotes.trim(),
        hideMacros: Boolean(hideMacros),
        lang,
      });
      if (!res?.weeklyShop || !Array.isArray(res.weeklyShop.aisles) || res.weeklyShop.aisles.length === 0) {
        throw new Error(
          lang === 'de' ? 'Keine Einkaufsliste erhalten.'
          : lang === 'fr' ? 'Aucune liste reçue.'
          : lang === 'en' ? 'No shopping list returned.'
          : 'Nessuna lista ricevuta dall’AI.'
        );
      }
      setWkResult(res.weeklyShop);
      setWkChecked({});
      persistWeeklyShop(res.weeklyShop, {});
    } catch (e) {
      setWkError(e?.message || 'Errore generazione lista');
    } finally {
      setWkLoading(false);
    }
  };

  const toggleWkItem = (itemId) => {
    setWkChecked((prev) => {
      const next = { ...prev, [itemId]: !prev[itemId] };
      persistWeeklyShop(wkResult, next);
      return next;
    });
  };

  const buildWeeklyAiShopText = () => {
    if (!wkResult) return '';
    const lines = [wkResult.title || (lang === 'en' ? '🛒 Weekly Shopping List' : '🛒 Lista della Spesa Settimanale'), ''];
    (wkResult.aisles || []).forEach((a) => {
      lines.push(a.name);
      (a.items || []).forEach((it) => {
        const mark = wkChecked[it.id] ? '✅' : '•';
        lines.push(`${mark} ${it.item}: ${it.qty}${it.note ? ` (${it.note})` : ''}`);
      });
      lines.push('');
    });
    return lines.join('\n').trim();
  };

  // ─── AI ANALISI & CONFRONTO PRODOTTI (LISTA SPESA) ─────────────────────────
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [cmpPhotoA, setCmpPhotoA] = useState(null);
  const [cmpPhotoB, setCmpPhotoB] = useState(null);
  const [cmpNote, setCmpNote] = useState('');
  const [cmpLoading, setCmpLoading] = useState(false);
  const [cmpError, setCmpError] = useState('');
  const [cmpResult, setCmpResult] = useState(null);

  const openCompareModal = () => {
    setShowCompareModal(true);
    setCmpError('');
    setCmpResult(null);
  };
  const handlePickCmpPhoto = async (slot, preferCamera = true) => {
    setCmpError('');
    try {
      const pic = await pickAndCompressPhotoWeb(lang, 1200, 0.82, preferCamera);
      if (!pic) return;
      if (slot === 'A') setCmpPhotoA(pic);
      else setCmpPhotoB(pic);
    } catch (e) {
      setCmpError(e?.message || 'Errore foto');
    }
  };
  const handleRunCompare = async () => {
    if (!cmpPhotoA?.base64 || cmpLoading) return;
    setCmpLoading(true);
    setCmpError('');
    try {
      const res = await analizzaPastoAI({
        codice: String(patientCode || '').trim() || undefined,
        mode: 'compare_products',
        imageBase64: cmpPhotoA.base64,
        mimeType: cmpPhotoA.mimeType,
        imageBase64B: cmpPhotoB?.base64 || undefined,
        mimeTypeB: cmpPhotoB?.mimeType || undefined,
        text: cmpNote.trim() || undefined,
        lang,
        intolerances: { flt, bad },
      });
      if (!res?.comparison) {
        throw new Error(
          lang === 'de' ? 'Keine Produktanalyse erhalten.'
          : lang === 'fr' ? 'Aucune analyse reçue.'
          : lang === 'en' ? 'No product analysis returned.'
          : 'Nessun risultato ricevuto dal confronto AI.'
        );
      }
      setCmpResult({ ...res.comparison, remainingToday: res.remainingToday });
    } catch (e) {
      setCmpError(e?.message || 'Errore AI');
    } finally {
      setCmpLoading(false);
    }
  };

  return (
    <View>
      <Text style={s.sec}>{t.shopTitle}</Text>
      {allowAiDiario ? (
        <View style={[s.card, { backgroundColor: '#EEF2FF', borderColor: '#818CF8', marginBottom: 12, paddingVertical: 10 }]}>
          <View style={s.rowBet}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#1E1B4B' }}>
                🔍 {lang === 'de' ? 'Supermarkt-Check & Produktvergleich (KI)' : lang === 'fr' ? 'Scanner & Comparer des Produits (IA)' : lang === 'en' ? 'Scan & Compare Products (AI)' : 'Analizza o Confronta Prodotti al Supermercato (AI)'}
              </Text>
              <Text style={{ fontSize: 11, color: '#3730A3', marginTop: 2 }}>
                {lang === 'de'
                  ? 'Prüft Zutatenliste, Zusatzstoffe/E-Nummern, Verarbeitungsgrad & Unverträglichkeiten.'
                  : lang === 'fr'
                  ? 'Analyse ingrédients, additifs/chimie, niveau de transformation et tolérances.'
                  : lang === 'en'
                  ? 'Checks ingredients, additives/chemicals, processing level & your intolerances.'
                  : 'Controlla lista ingredienti, additivi/chimica, raffinazione, valori e tue intolleranze (1 o 2 foto).'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={openCompareModal}
              style={{ backgroundColor: '#4338CA', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: 'bold' }}>
                {lang === 'de' ? 'Öffnen' : lang === 'fr' ? 'Comparer' : lang === 'en' ? 'Compare' : 'Confronta'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginBottom: 10 }}>
        {activeDaysList.map((d) => {
          const dKey = d.dayKey || d.id;
          const isActive = shopDay === dKey || shopDay === d.id;
          return (
            <TouchableOpacity
              key={d.id || dKey}
              style={[s.chip, isActive && s.chipAct, { paddingVertical: 6, paddingHorizontal: 12 }]}
              onPress={() => {
                setShopDay(dKey);
                setSelectedCopyDays((prev) => prev.filter((x) => x !== dKey));
              }}
            >
              <Text style={[s.cTxt, isActive && s.cTxtAct, { fontWeight: 'bold' }]}>
                {d.shortLabel || d.label || dKey}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={s.card}>
        <Text style={s.bold}>{t.menuLbl} {currentDayDisplay}:</Text>
        {M.MEALS.map((m) => (
          <View key={m} style={[s.sRow, { flexWrap: 'wrap', gap: 6, paddingVertical: 8 }]}>
            <View style={{ flex: 1, minWidth: 160 }}>
              <Text style={s.bTxt}>{t.meals[m] || m}:</Text>
              <Text style={{ fontSize: 12.5, color: weekPlan[shopDay]?.[m] ? '#0F172A' : '#64748B', marginTop: 1 }}>
                {weekPlan[shopDay]?.[m] ? trRecipeText(weekPlan[shopDay][m], lang).title : t.noneLbl}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {onSelectMealToPick ? (
                <TouchableOpacity
                  onPress={() => onSelectMealToPick(m)}
                  style={{ backgroundColor: '#F7FEE7', borderWidth: 1, borderColor: LIME_DARK, borderRadius: 6, paddingVertical: 5, paddingHorizontal: 8 }}
                >
                  <Text style={{ color: LIME_TEXT, fontWeight: 'bold', fontSize: 11.5 }}>
                    📖 {t.pickMealBtn || (lang === 'de' ? 'Rezept' : lang === 'fr' ? 'Recette' : lang === 'en' ? 'Recipe' : 'Ricettario')}
                  </Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                onPress={() => openFreeFoodPlanner(m)}
                style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#93C5FD', borderRadius: 6, paddingVertical: 5, paddingHorizontal: 8 }}
              >
                <Text style={{ color: '#1D4ED8', fontWeight: 'bold', fontSize: 11.5 }}>
                  ✏️ {lang === 'de' ? 'Freie Kost' : lang === 'fr' ? 'Aliments libres' : lang === 'en' ? 'Free foods' : 'Cibi liberi'}
                </Text>
              </TouchableOpacity>
              {weekPlan[shopDay]?.[m] ? (
                <TouchableOpacity
                  onPress={() => {
                    const mealName = t.meals[m] || m;
                    const dayName = trDayLabel(t.days[shopDay] || shopDay, lang);
                    const delTitle = t?.confirmDeleteMealTitle || 'Rimuovi pasto';
                    const delMsg = t?.confirmDeleteMealMsg || 'Vuoi rimuovere questo pasto dal menù?';
                    confirmAction({
                      title: delTitle,
                      message: `${delMsg}\n(${mealName} • ${dayName})`,
                      confirmText: t?.deleteBtn || 'Elimina',
                      cancelText: t?.confirmCancelBtn || 'Annulla',
                      isDestructive: true,
                      onConfirm: () => setWeekPlan((p) => ({ ...p, [shopDay]: { ...p[shopDay], [m]: null } })),
                    });
                  }}
                  style={{ paddingHorizontal: 4, paddingVertical: 4 }}
                >
                  <Text style={{ color: '#E53E3E', fontWeight: 'bold', fontSize: 14 }}>✕</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        ))}

        {onFillDay ? (
          <View style={[s.row, { marginTop: 10, marginBottom: 4 }]}>
            <TouchableOpacity style={[s.sBtn, { flex: 1, marginTop: 0, marginRight: 4 }]} onPress={() => onFillDay(shopDay, false)}>
              <Text style={s.sBtnTxt}>{t.fillMissingBtn}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.sBtn, { flex: 1, marginTop: 0, marginLeft: 4 }]}
              onPress={() => {
                const dayName = trDayLabel(t.days[shopDay] || shopDay, lang);
                const fillTitle = t?.confirmFillAllTitle || 'Rigenera pasti';
                const fillMsg = t?.confirmFillAllMsg || 'Vuoi rigenerare tutti i 4 pasti? I pasti già scelti per questa giornata verranno sostituiti.';
                confirmAction({
                  title: fillTitle,
                  message: `${fillMsg}\n(${dayName})`,
                  confirmText: t?.regenerateBtn || 'Rigenera',
                  cancelText: t?.confirmCancelBtn || 'Annulla',
                  isDestructive: false,
                  onConfirm: () => onFillDay(shopDay, true),
                });
              }}
            >
              <Text style={s.sBtnTxt}>{t.fillAllBtn}</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderColor: '#EDF2F7' }}>
          <TouchableOpacity style={[s.sBtn, { marginTop: 0 }]} onPress={applyCopyToAll}>
            <Text style={s.sBtnTxt}>{t.copyAllDaysBtn} ({currentDayDisplay})</Text>
          </TouchableOpacity>

          <Text style={[s.lbl, { marginTop: 8 }]}>{t.copySelectHint}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
            {activeDaysList.filter((d) => (d.dayKey || d.id) !== shopDay).map((d) => {
              const dKey = d.dayKey || d.id;
              const active = selectedCopyDays.includes(dKey);
              return (
                <TouchableOpacity
                  key={d.id || dKey}
                  style={[s.chip, active && s.chipAct, { paddingVertical: 5, paddingHorizontal: 10 }]}
                  onPress={() => toggleCopyTarget(dKey)}
                >
                  <Text style={[s.cTxt, active && s.cTxtAct]}>
                    {d.shortLabel || d.label || dKey}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {selectedCopyDays.length > 0 ? (
            <TouchableOpacity style={[s.sBtn, s.sBtnOk, { marginTop: 6 }]} onPress={applyCopyToSelected}>
              <Text style={s.sBtnTxt}>
                ✓ {currentDayDisplay} → {selectedCopyDays.map((dKey) => {
                  const match = activeDaysList.find((x) => x.dayKey === dKey || x.id === dKey);
                  return match ? (match.shortLabel || match.label) : (t.days[dKey] || dKey);
                }).join(', ')}
              </Text>
            </TouchableOpacity>
          ) : null}

          {copyFeedback ? (
            <Text style={{ color: '#15803D', fontWeight: 'bold', marginTop: 8, textAlign: 'center' }}>
              {copyFeedback}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={s.card}>
        <Text style={s.bold}>{t.shopListLbl}</Text>

        {/* Pulsante Lista della Spesa Pratica (Popup intuitivo da supermercato) */}
        <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1.5, borderColor: '#4ADE80', borderRadius: 10, padding: 10, marginTop: 8, marginBottom: 8 }}>
          <View style={[s.rowBet, { flexWrap: 'wrap', gap: 8 }]}>
            <View style={{ flex: 1, minWidth: 190 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: '#14532D' }}>
                🛒 {lang === 'de' ? 'Praktische 7-Tage-Einkaufsliste' : lang === 'fr' ? 'Liste de Courses Pratique (7 jours)' : lang === 'en' ? 'Practical 7-Day Shopping List' : 'Lista della Spesa Pratica (7 giorni)'}
              </Text>
              <Text style={{ fontSize: 11, color: '#166534', marginTop: 2, lineHeight: 15 }}>
                {normPazShop?.metodo === 'FITNESS'
                  ? (lang === 'de'
                      ? 'Wähle deine Trainingstage für diese Woche und erhalte reale Mengen für den Supermarkt.'
                      : lang === 'fr'
                      ? 'Indiquez vos jours d’entraînement et obtenez des quantités réalistes pour le supermarché.'
                      : lang === 'en'
                      ? 'Pick how many workout days you have this week and get realistic supermarket quantities.'
                      : 'Scegli quanti giorni ti alleni questa settimana e ottieni le dosi reali da supermercato, senza compilare Lun–Dom.')
                  : (lang === 'de'
                      ? 'Rechnet deinen 7-Tage-Bedarf automatisch in praktische Supermarkt-Mengen um.'
                      : lang === 'fr'
                      ? 'Convertit votre semaine en quantités pratiques adaptées aux courses.'
                      : lang === 'en'
                      ? 'Converts your 7-day plan into realistic supermarket quantities with checkboxes.'
                      : 'Trasforma il tuo programma di 7 giorni in quantità reali da supermercato con spunta al carrello.')}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                setWkError('');
                setShowWeeklyModal(true);
              }}
              style={{ backgroundColor: '#16A34A', paddingHorizontal: 12, paddingVertical: 9, borderRadius: 8 }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: 12 }}>
                {wkResult
                  ? (lang === 'de' ? '📋 Öffnen / Neu' : lang === 'fr' ? '📋 Ouvrir / Modifier' : lang === 'en' ? '📋 Open / Edit' : '📋 Apri / Crea')
                  : (lang === 'de' ? '✨ Erstellen' : lang === 'fr' ? '✨ Créer' : lang === 'en' ? '✨ Build List' : '✨ Crea Spesa')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {groupedAisles.length === 0 ? (
          <View style={{ marginTop: 8 }}>
            <Text style={[s.txt, { color: '#64748B', marginBottom: 4 }]}>
              {t.shopEmpty}
            </Text>
          </View>
        ) : (
          <View>
            {groupedAisles.map((group) => (
              <View key={group.aisle} style={{ marginTop: 8 }}>
                <Text style={[s.bold, { color: LIME_TEXT }]}>{t.aisles[group.aisle] || group.aisle}</Text>
                {group.items.map(([k, g]) => (
                  <Text key={k} style={s.sItem}>
                    ☑️ {trFood(k, lang)}: <Text style={s.bTxt}>{g}g</Text>
                  </Text>
                ))}
              </View>
            ))}

            <View style={{ marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderColor: '#EDF2F7' }}>
              <TouchableOpacity
                style={[s.sBtn, { backgroundColor: '#25D366', marginTop: 0 }]}
                onPress={handleShareWhatsApp}
              >
                <Text style={[s.sBtnTxt, { color: '#FFF' }]}>{t.shareWhatsAppBtn}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[s.sBtn, { marginTop: 8 }]}
                onPress={handleCopyClipboard}
              >
                <Text style={s.sBtnTxt}>{t.copyClipboardBtn}</Text>
              </TouchableOpacity>

              {copiedMsg ? (
                <Text style={{ color: '#15803D', fontWeight: 'bold', marginTop: 8, textAlign: 'center' }}>
                  {copiedMsg}
                </Text>
              ) : null}
            </View>
          </View>
        )}
      </View>

      {showWeeklyModal ? (
        <Modal
          visible={true}
          transparent
          animationType="slide"
          onRequestClose={() => setShowWeeklyModal(false)}
        >
          <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.75)', justifyContent: 'center', alignItems: 'center', padding: 12 }}>
            <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, width: '100%', maxWidth: 480, maxHeight: '92%', overflow: 'hidden', flex: 1 }}>
              {/* Header Modal */}
              <View style={{ backgroundColor: '#0F172A', paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={{ color: '#A3E635', fontWeight: '900', fontSize: 15 }}>
                    🛒 {lang === 'de' ? 'Praktische Einkaufsliste' : lang === 'fr' ? 'Liste de Courses Pratique' : lang === 'en' ? 'Practical Shopping List' : 'Spesa Settimanale Pratica'}
                  </Text>
                  <Text style={{ color: '#CBD5E1', fontSize: 11, marginTop: 2 }}>
                    {lang === 'de' ? 'Reale Mengen für deinen Einkaufswagen' : lang === 'fr' ? 'Quantités réelles pour le supermarché' : lang === 'en' ? 'Real grocery quantities for your cart' : 'Quantità reali da supermercato per tutta la settimana'}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setShowWeeklyModal(false)} style={{ paddingHorizontal: 9, paddingVertical: 5, backgroundColor: '#1E293B', borderRadius: 8 }}>
                  <Text style={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: 13 }}>✕ {lang === 'en' || lang === 'fr' ? 'Close' : lang === 'de' ? 'Zu' : 'Chiudi'}</Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={{ flex: 1, padding: 14 }} contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
                {/* 1. Selettore Allenamenti Settimana (solo su Fitness) */}
                {normPazShop?.metodo === 'FITNESS' ? (
                  <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, padding: 12, marginBottom: 12 }}>
                    <View style={[s.rowBet, { marginBottom: 8 }]}>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#0F172A' }}>
                        1. {lang === 'de' ? 'Trainingstage diese Woche:' : lang === 'fr' ? 'Séances cette semaine :' : lang === 'en' ? 'Workouts this week:' : 'Quanti allenamenti fai questa settimana?'}
                      </Text>
                      <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 }}>
                        <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#166534' }}>
                          🛌 {7 - totalSelectedWorkoutDays} {lang === 'de' ? 'Ruhetage' : lang === 'fr' ? 'jours repos' : lang === 'en' ? 'rest days' : 'gg Riposo'}
                        </Text>
                      </View>
                    </View>

                    {normPazShop.allow_self_fitness_workout ? (
                      <View style={{ gap: 8 }}>
                        <View style={[s.rowBet, { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }]}>
                          <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#0F172A', flex: 1 }}>
                            ⚡ {lang === 'de' ? 'Trainingstage (0–7)' : lang === 'fr' ? 'Jours d’entraînement (0–7)' : lang === 'en' ? 'Workout days (0–7)' : 'Giorni di allenamento (0–7)'}
                          </Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <TouchableOpacity
                              onPress={() => setWkSelfDays((d) => Math.max(0, d - 1))}
                              style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' }}
                            >
                              <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#0F172A' }}>-</Text>
                            </TouchableOpacity>
                            <Text style={{ fontSize: 15, fontWeight: '900', color: '#0F172A', minWidth: 20, textAlign: 'center' }}>{wkSelfDays}</Text>
                            <TouchableOpacity
                              onPress={() => setWkSelfDays((d) => Math.min(7, d + 1))}
                              style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center' }}
                            >
                              <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#A3E635' }}>+</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                          <Text style={{ fontSize: 11, color: '#475569', fontWeight: '600' }}>
                            {lang === 'de' ? 'Ø Dauer:' : lang === 'fr' ? 'Durée moy. :' : lang === 'en' ? 'Avg duration:' : 'Durata media:'}
                          </Text>
                          {['30', '45', '60', '90'].map((mOpt) => (
                            <TouchableOpacity
                              key={mOpt}
                              onPress={() => setWkSelfDuration(mOpt)}
                              style={[s.chip, wkSelfDuration === mOpt && s.chipAct, { paddingVertical: 4, paddingHorizontal: 8 }]}
                            >
                              <Text style={[s.cTxt, wkSelfDuration === mOpt && s.cTxtAct, { fontSize: 11 }]}>{mOpt}'</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </View>
                    ) : (
                      <View style={{ gap: 6 }}>
                        {fitnessWorkoutsList.map((w) => {
                          const cnt = parseInt(wkWorkoutCounts[w.id], 10) || 0;
                          return (
                            <View key={w.id} style={[s.rowBet, { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: cnt > 0 ? '#84CC16' : '#E2E8F0', borderRadius: 8, padding: 8 }]}>
                              <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#0F172A', flex: 1, marginRight: 8 }}>
                                🔥 {w.nome}
                              </Text>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                <TouchableOpacity
                                  onPress={() => adjustWorkoutCount(w.id, -1)}
                                  style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' }}
                                >
                                  <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#0F172A' }}>-</Text>
                                </TouchableOpacity>
                                <Text style={{ fontSize: 15, fontWeight: '900', color: '#0F172A', minWidth: 20, textAlign: 'center' }}>{cnt}</Text>
                                <TouchableOpacity
                                  onPress={() => adjustWorkoutCount(w.id, 1)}
                                  style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center' }}
                                >
                                  <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#A3E635' }}>+</Text>
                                </TouchableOpacity>
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    )}
                  </View>
                ) : null}

                {/* 2. Preferenze / Dispensa (opzionale) */}
                <View style={{ marginBottom: 12 }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 }}>
                    {normPazShop?.metodo === 'FITNESS' ? '2. ' : ''}{lang === 'de' ? 'Vorlieben / schon zu Hause (optional):' : lang === 'fr' ? 'Préférences / déjà à la maison (opt.) :' : lang === 'en' ? 'Preferences / already at home (opt.):' : 'Preferenze o cosa hai già in casa (opzionale):'}
                  </Text>
                  <TextInput
                    style={[s.inp, { textAlign: 'left', paddingHorizontal: 10, backgroundColor: '#F8FAFC', marginBottom: 0 }]}
                    placeholder={lang === 'de' ? 'z. B. Hähnchen und Eier, Reis ist schon da...' : lang === 'fr' ? 'Ex. poulet et œufs, j’ai déjà du riz...' : lang === 'en' ? 'E.g. prefer chicken and eggs, already have rice...' : 'Es. preferisco pollo e uova, ho già il riso in dispensa...'}
                    value={wkNotes}
                    onChangeText={setWkNotes}
                  />
                </View>

                <TouchableOpacity
                  disabled={wkLoading}
                  onPress={handleGenerateWeeklyShop}
                  style={{
                    backgroundColor: wkLoading ? '#94A3B8' : '#16A34A',
                    borderRadius: 10,
                    paddingVertical: 12,
                    alignItems: 'center',
                    marginBottom: 12,
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 13.5 }}>
                    {wkLoading
                      ? (lang === 'de' ? '⏳ Liste wird erstellt...' : lang === 'fr' ? '⏳ Génération en cours...' : lang === 'en' ? '⏳ Building shopping list...' : '⏳ Creazione lista carrello...')
                      : wkResult
                      ? (lang === 'de' ? '🔄 Liste neu generieren' : lang === 'fr' ? '🔄 Régénérer la liste' : lang === 'en' ? '🔄 Regenerate Shopping List' : '🔄 Aggiorna / Rigenera Spesa')
                      : (lang === 'de' ? '✨ Einkaufsliste erstellen' : lang === 'fr' ? '✨ Créer la liste de courses' : lang === 'en' ? '✨ Generate Shopping List' : '✨ Genera Spesa per il Carrello')}
                  </Text>
                </TouchableOpacity>

                {wkError ? (
                  <Text style={{ color: '#DC2626', fontSize: 12, fontWeight: 'bold', marginBottom: 10 }}>⚠️ {wkError}</Text>
                ) : null}

                {/* Risultato Spesa Pratica per Reparti */}
                {wkResult ? (
                  <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, padding: 12 }}>
                    <Text style={{ fontSize: 14, fontWeight: '900', color: '#0F172A' }}>
                      {wkResult.title || (lang === 'en' ? '🛒 Weekly Shopping List' : '🛒 La tua Spesa Settimanale')}
                    </Text>
                    {wkResult.summary ? (
                      <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 3, lineHeight: 16 }}>
                        {wkResult.summary}
                      </Text>
                    ) : null}

                    {(wkResult.aisles || []).map((aisle, aIdx) => (
                      <View key={aIdx} style={{ marginTop: 10 }}>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: LIME_TEXT, marginBottom: 4 }}>
                          {aisle.name}
                        </Text>
                        <View style={{ gap: 4 }}>
                          {(aisle.items || []).map((it) => {
                            const done = Boolean(wkChecked[it.id]);
                            return (
                              <TouchableOpacity
                                key={it.id}
                                onPress={() => toggleWkItem(it.id)}
                                style={{
                                  flexDirection: 'row',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  backgroundColor: done ? '#DCFCE7' : '#FFFFFF',
                                  borderWidth: 1,
                                  borderColor: done ? '#86EFAC' : '#E2E8F0',
                                  borderRadius: 8,
                                  paddingVertical: 8,
                                  paddingHorizontal: 10,
                                  gap: 8,
                                }}
                              >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                                  <Text style={{ fontSize: 15 }}>{done ? '☑️' : '⬜'}</Text>
                                  <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: done ? '#166534' : '#0F172A', textDecorationLine: done ? 'line-through' : 'none' }}>
                                      {it.item}
                                    </Text>
                                    {it.note ? (
                                      <Text style={{ fontSize: 10.5, color: '#64748B' }}>{it.note}</Text>
                                    ) : null}
                                  </View>
                                </View>
                                <View style={{ backgroundColor: done ? '#BBF7D0' : '#F1F5F9', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}>
                                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>{it.qty}</Text>
                                </View>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>
                    ))}

                    {wkResult.tip ? (
                      <Text style={{ fontSize: 11, color: '#15803D', marginTop: 10, fontStyle: 'italic' }}>
                        💡 {wkResult.tip}
                      </Text>
                    ) : null}

                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                      <TouchableOpacity
                        style={{ flex: 1, backgroundColor: '#25D366', paddingVertical: 9, borderRadius: 8, alignItems: 'center' }}
                        onPress={() => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(buildWeeklyAiShopText())}`)}
                      >
                        <Text style={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: 12 }}>📲 WhatsApp</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={{ flex: 1, backgroundColor: '#0F172A', paddingVertical: 9, borderRadius: 8, alignItems: 'center' }}
                        onPress={async () => {
                          const ok = await copyToClipboard(buildWeeklyAiShopText());
                          if (ok) {
                            setWkCopiedMsg('✅ Copiata!');
                            setTimeout(() => setWkCopiedMsg(''), 2000);
                          }
                        }}
                      >
                        <Text style={{ color: '#A3E635', fontWeight: 'bold', fontSize: 12 }}>{wkCopiedMsg || '📋 Copia'}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : null}
              </ScrollView>
            </View>
          </View>
        </Modal>
      ) : null}

      {allowAiDiario && showCompareModal ? (
        <Modal
          visible={true}
          transparent
          animationType="fade"
          onRequestClose={() => setShowCompareModal(false)}
        >
          <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.72)', justifyContent: 'center', alignItems: 'center', padding: 14 }}>
            <View style={{ backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, width: '100%', maxWidth: 460, maxHeight: '92%' }}>
              <View style={s.rowBet}>
                <Text style={[s.bold, { fontSize: 15, color: '#0F172A', flex: 1 }]}>
                  🔍 {lang === 'de' ? 'Produkt-Check / Vergleich (KI)' : lang === 'fr' ? 'Analyse / Comparaison Produits (IA)' : lang === 'en' ? 'Product Check / Comparison (AI)' : 'Analizza o Confronta Prodotti (AI)'}
                </Text>
                <TouchableOpacity onPress={() => setShowCompareModal(false)}>
                  <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#64748B', padding: 4 }}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={{ maxHeight: 490, marginTop: 10 }} showsVerticalScrollIndicator={false}>
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                  <View style={{ flex: 1 }}>
                    <TouchableOpacity
                      onPress={() => handlePickCmpPhoto('A', true)}
                      style={{ backgroundColor: '#F8FAFC', borderWidth: 1.5, borderStyle: 'dashed', borderColor: cmpPhotoA ? '#4338CA' : '#94A3B8', borderRadius: 10, padding: 10, alignItems: 'center' }}
                    >
                      {cmpPhotoA?.previewUrl ? (
                        <Image source={{ uri: cmpPhotoA.previewUrl }} style={{ width: '100%', height: 110, borderRadius: 6, marginBottom: 4 }} resizeMode="contain" />
                      ) : null}
                      <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#1E1B4B', textAlign: 'center' }}>
                        📷 {lang === 'de' ? 'Produkt A (Pflicht)' : lang === 'fr' ? 'Produit A (requis)' : lang === 'en' ? 'Product A (req.)' : 'Scatta Prodotto A'}
                      </Text>
                      <Text style={{ fontSize: 10, color: '#64748B', textAlign: 'center', marginTop: 2 }}>
                        {cmpPhotoA ? (lang === 'de' ? 'Neu aufnehmen' : lang === 'fr' ? 'Reprendre photo' : lang === 'en' ? 'Retake' : 'Scatta di nuovo') : (lang === 'de' ? 'Zutaten fotografieren' : lang === 'fr' ? 'Photo ingrédients' : lang === 'en' ? 'Camera ingredients' : 'Apri fotocamera')}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handlePickCmpPhoto('A', false)}
                      style={{ marginTop: 4, alignSelf: 'center', paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6, backgroundColor: '#EEF2FF' }}
                    >
                      <Text style={{ fontSize: 10.5, fontWeight: '600', color: '#4338CA' }}>
                        🖼️ {lang === 'de' ? 'Aus Galerie' : lang === 'fr' ? 'Galerie' : lang === 'en' ? 'From gallery' : 'Da galleria'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={{ flex: 1 }}>
                    <TouchableOpacity
                      onPress={() => handlePickCmpPhoto('B', true)}
                      style={{ backgroundColor: '#F8FAFC', borderWidth: 1.5, borderStyle: 'dashed', borderColor: cmpPhotoB ? '#4338CA' : '#CBD5E1', borderRadius: 10, padding: 10, alignItems: 'center' }}
                    >
                      {cmpPhotoB?.previewUrl ? (
                        <Image source={{ uri: cmpPhotoB.previewUrl }} style={{ width: '100%', height: 110, borderRadius: 6, marginBottom: 4 }} resizeMode="contain" />
                      ) : null}
                      <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#334155', textAlign: 'center' }}>
                        📷 {lang === 'de' ? 'Produkt B (opt.)' : lang === 'fr' ? 'Produit B (opt.)' : lang === 'en' ? 'Product B (opt.)' : 'Scatta B (opz.)'}
                      </Text>
                      <Text style={{ fontSize: 10, color: '#64748B', textAlign: 'center', marginTop: 2 }}>
                        {cmpPhotoB ? (lang === 'de' ? 'Neu aufnehmen' : lang === 'fr' ? 'Reprendre photo' : lang === 'en' ? 'Retake' : 'Scatta di nuovo') : (lang === 'de' ? 'Für Vergleich' : lang === 'fr' ? 'Pour comparer' : lang === 'en' ? 'To compare' : 'Apri fotocamera')}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handlePickCmpPhoto('B', false)}
                      style={{ marginTop: 4, alignSelf: 'center', paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6, backgroundColor: '#F1F5F9' }}
                    >
                      <Text style={{ fontSize: 10.5, fontWeight: '600', color: '#475569' }}>
                        🖼️ {lang === 'de' ? 'Aus Galerie' : lang === 'fr' ? 'Galerie' : lang === 'en' ? 'From gallery' : 'Da galleria'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {cmpPhotoB ? (
                  <TouchableOpacity onPress={() => setCmpPhotoB(null)} style={{ alignSelf: 'flex-end', marginBottom: 8 }}>
                    <Text style={{ fontSize: 11, color: '#DC2626', fontWeight: '600' }}>
                      ✕ {lang === 'de' ? 'Produkt B entfernen' : lang === 'fr' ? 'Retirer produit B' : lang === 'en' ? 'Remove Product B' : 'Rimuovi Prodotto B (analizza solo A)'}
                    </Text>
                  </TouchableOpacity>
                ) : null}

                <TextInput
                  style={[s.inp, { marginBottom: 10, outlineStyle: 'none' }]}
                  placeholder={lang === 'de' ? 'Frage (optional): z.B. Welcher hat weniger Zusatzstoffe?' : lang === 'fr' ? 'Question (optionnelle) : ex. Lequel est moins transformé ?' : lang === 'en' ? 'Optional question: e.g. Which has fewer additives?' : 'Domanda opzionale (es. Qual è meno raffinato / adatto ogni giorno?)'}
                  value={cmpNote}
                  onChangeText={setCmpNote}
                />

                <TouchableOpacity
                  disabled={!cmpPhotoA || cmpLoading}
                  onPress={handleRunCompare}
                  style={[s.btn, { backgroundColor: !cmpPhotoA || cmpLoading ? '#94A3B8' : '#4338CA', marginTop: 0, marginBottom: 10 }]}
                >
                  <Text style={[s.btnTxt, { color: '#FFFFFF' }]}>
                    {cmpLoading
                      ? (lang === 'de' ? '⏳ KI prüft...' : lang === 'fr' ? '⏳ Analyse IA...' : lang === 'en' ? '⏳ Analyzing...' : '⏳ Analisi AI in corso...')
                      : cmpPhotoB
                      ? (lang === 'de' ? '⚖️ A vs B vergleichen' : lang === 'fr' ? '⚖️ Comparer A vs B' : lang === 'en' ? '⚖️ Compare A vs B' : '⚖️ Confronta A vs B')
                      : (lang === 'de' ? '🔍 Produkt A prüfen' : lang === 'fr' ? '🔍 Analyser Produit A' : lang === 'en' ? '🔍 Analyze Product A' : '🔍 Analizza Prodotto A')}
                  </Text>
                </TouchableOpacity>

                {cmpError ? (
                  <View style={{ backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FCA5A5', borderRadius: 8, padding: 8, marginBottom: 10 }}>
                    <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#B91C1C' }}>⚠️ {cmpError}</Text>
                  </View>
                ) : null}

                {cmpResult ? (
                  <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 12 }}>
                    <View style={{ backgroundColor: '#0F172A', borderRadius: 8, padding: 10, marginBottom: 10 }}>
                      <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#A3E635', marginBottom: 3 }}>
                        🏆 {cmpResult.winner || (lang === 'de' ? 'Ergebnis' : lang === 'fr' ? 'Verdict' : lang === 'en' ? 'Verdict' : 'Verdetto')}
                      </Text>
                      <Text style={{ fontSize: 12, color: '#FFFFFF', lineHeight: 17 }}>{cmpResult.verdict}</Text>
                    </View>

                    {(cmpResult.products || []).map((prod, pIdx) => {
                      const qColor = prod.qualityLevel === 'good' ? '#16A34A' : prod.qualityLevel === 'avoid' ? '#DC2626' : '#D97706';
                      const qBg = prod.qualityLevel === 'good' ? '#DCFCE7' : prod.qualityLevel === 'avoid' ? '#FEF2F2' : '#FFFBEB';
                      return (
                        <View key={`${prod.label}_${pIdx}`} style={{ backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: qColor, borderRadius: 8, padding: 10, marginBottom: 8 }}>
                          <View style={s.rowBet}>
                            <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A', flex: 1 }}>
                              [{prod.label || (pIdx === 0 ? 'A' : 'B')}] {prod.name || 'Prodotto'}
                            </Text>
                            <View style={{ backgroundColor: qBg, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12 }}>
                              <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: qColor }}>
                                {prod.qualityLevel === 'good' ? '✓ OK' : prod.qualityLevel === 'avoid' ? '⚠️ Limit' : '● Medio'}
                              </Text>
                            </View>
                          </View>
                          {prod.intoleranceAlert ? (
                            <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#DC2626', marginTop: 4 }}>
                              🚫 {prod.intoleranceAlert}
                            </Text>
                          ) : null}
                          {(prod.pros || []).length > 0 ? (
                            <Text style={{ fontSize: 11, color: '#166534', marginTop: 4, lineHeight: 16 }}>
                              ✓ {prod.pros.join(' • ')}
                            </Text>
                          ) : null}
                          {(prod.warnings || []).length > 0 ? (
                            <Text style={{ fontSize: 11, color: '#B45309', marginTop: 3, lineHeight: 16 }}>
                              ⚠️ {prod.warnings.join(' • ')}
                            </Text>
                          ) : null}
                          {(prod.additives || []).length > 0 ? (
                            <Text style={{ fontSize: 10.5, color: '#64748B', marginTop: 3, lineHeight: 15 }}>
                              🧪 {lang === 'de' ? 'Zusatzstoffe:' : lang === 'fr' ? 'Additifs :' : lang === 'en' ? 'Additives:' : 'Additivi/Ingredienti critici:'} {prod.additives.join(', ')}
                            </Text>
                          ) : null}
                        </View>
                      );
                    })}

                    {typeof cmpResult.remainingToday === 'number' ? (
                      <Text style={{ fontSize: 10, color: '#64748B', textAlign: 'center', marginTop: 2 }}>
                        {lang === 'de' ? `Verbleibende KI-Analysen heute: ${cmpResult.remainingToday}` : lang === 'fr' ? `Analyses IA restantes aujourd’hui : ${cmpResult.remainingToday}` : lang === 'en' ? `AI checks left today: ${cmpResult.remainingToday}` : `Analisi AI rimaste oggi: ${cmpResult.remainingToday}`}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
              </ScrollView>
            </View>
          </View>
        </Modal>
      ) : null}

      {/* ─── MODALE ALIMENTI LIBERI NEL MENÙ SETTIMANALE ─────────────────── */}
      {freeMealKey ? (
        <Modal
          visible={true}
          transparent
          animationType="fade"
          onRequestClose={() => setFreeMealKey(null)}
        >
          <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.72)', justifyContent: 'center', alignItems: 'center', padding: 14 }}>
            <View style={{ backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, width: '100%', maxWidth: 460, maxHeight: '92%' }}>
              <View style={s.rowBet}>
                <Text style={[s.bold, { fontSize: 15, color: '#0F172A', flex: 1 }]}>
                  ✏️ {currentDayDisplay} • {t.meals[freeMealKey] || freeMealKey}
                </Text>
                <TouchableOpacity onPress={() => setFreeMealKey(null)}>
                  <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#64748B', padding: 4 }}>✕</Text>
                </TouchableOpacity>
              </View>

              {!hideMacros && daily?.mealTargets?.[freeMealKey] ? (() => {
                const mt = daily.mealTargets[freeMealKey];
                const mtK = Math.round(((mt.c || 0) * 4) + ((mt.p || 0) * 4) + ((mt.f || 0) * 9));
                const curK = currentFreeMealItems.reduce((acc, x) => acc + (x.kcal || 0), 0);
                const ml = macroLetters(lang);
                return (
                  <Text style={{ fontSize: 11, color: '#475569', marginTop: 4, marginBottom: 6 }}>
                    {lang === 'de' ? 'Ziel:' : lang === 'fr' ? 'Objectif :' : lang === 'en' ? 'Target:' : 'Target pasto:'} {mtK} kcal ({ml.c} {mt.c}g | {ml.p} {mt.p}g | {ml.f} {mt.f}g) • {lang === 'de' ? 'Aktuell:' : lang === 'fr' ? 'Actuel :' : lang === 'en' ? 'Planned:' : 'Nel pasto:'} {curK} kcal
                  </Text>
                );
              })() : null}

              {/* Lista alimenti attualmente aggiunti al pasto */}
              {currentFreeMealItems.length > 0 ? (
                <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 8, marginTop: 4, marginBottom: 8 }}>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#166534', marginBottom: 4 }}>
                    📋 {lang === 'de' ? 'Geplante Lebensmittel:' : lang === 'fr' ? 'Aliments prévus :' : lang === 'en' ? 'Planned foods:' : 'Alimenti inseriti in questo pasto:'}
                  </Text>
                  {currentFreeMealItems.map((it) => (
                    <View key={it.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 3 }}>
                      <Text style={{ fontSize: 12, fontWeight: '600', color: '#14532D', flex: 1, marginRight: 8 }}>
                        • {it.isCustom ? it.nome : trFood(it.nome, lang)} ({it.grams}g{it.cookedRatio && it.cookedRatio !== 1.0 ? ` ${it.isCooked ? (lang === 'de' ? 'gegart' : lang === 'fr' ? 'cuit' : lang === 'en' ? 'cooked' : 'cotto') : (lang === 'de' ? 'roh' : lang === 'fr' ? 'cru' : lang === 'en' ? 'raw' : 'crudo')}` : ''})
                        {!hideMacros ? ` — ${it.kcal} kcal` : ''}
                      </Text>
                      <TouchableOpacity onPress={() => saveFreeMealItems(freeMealKey, currentFreeMealItems.filter((x) => x.id !== it.id))}>
                        <Text style={{ color: '#EF4444', fontWeight: 'bold', fontSize: 13, paddingHorizontal: 4 }}>✕</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={{ flexDirection: 'row', gap: 6, marginTop: 4, marginBottom: 8, alignItems: 'center' }}>
                <TextInput
                  style={[s.inp, { flex: 1, marginBottom: 0, outlineStyle: 'none' }]}
                  placeholder={lang === 'de' ? '🔍 Lebensmittel suchen...' : lang === 'fr' ? '🔍 Chercher aliment...' : lang === 'en' ? '🔍 Search food...' : '🔍 Cerca alimento (es. yogurt, avena...)'}
                  value={freeQuery}
                  onChangeText={(txt) => {
                    setFreeQuery(txt);
                    if (freeSelectedFood) setFreeSelectedFood(null);
                  }}
                />
                {allowAiDiario ? (
                  <TouchableOpacity
                    disabled={freeVoiceLoading}
                    onPress={handleToggleFreeVoice}
                    style={{
                      backgroundColor: freeVoiceRec ? '#DC2626' : '#047857',
                      paddingVertical: 10,
                      paddingHorizontal: 10,
                      borderRadius: 8,
                    }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#FFFFFF' }}>
                      {freeVoiceLoading
                        ? '⏳'
                        : freeVoiceRec
                        ? (lang === 'de' ? '⏹️ Stop' : lang === 'fr' ? '⏹️ Stop' : lang === 'en' ? '⏹️ Stop' : '⏹️ Ferma')
                        : (lang === 'de' ? '🎙️ Sprache' : lang === 'fr' ? '🎙️ Dicter' : lang === 'en' ? '🎙️ Voice' : '🎙️ Detta')}
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              {freeVoiceErr ? (
                <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#DC2626', marginBottom: 6 }}>⚠️ {freeVoiceErr}</Text>
              ) : null}

              <ScrollView style={{ maxHeight: 270 }} showsVerticalScrollIndicator={false}>
                {!freeSelectedFood && freeQuery.trim().length < 2 && (customFoods || []).length > 0 ? (
                  <View style={{ marginBottom: 8 }}>
                    <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#1D4ED8', marginBottom: 4 }}>
                      ⭐ {lang === 'de' ? 'Deine gespeicherten Lebensmittel:' : lang === 'fr' ? 'Vos aliments personnels :' : lang === 'en' ? 'Your personal foods:' : 'I tuoi alimenti personali:'}
                    </Text>
                    {customFoods.map((item) => (
                      <TouchableOpacity
                        key={item.id}
                        onPress={() => selectFreeFoodForPlan(item)}
                        style={{ paddingVertical: 7, borderBottomWidth: 1, borderColor: '#F1F5F9' }}
                      >
                        <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#0F172A' }}>⭐ {item.nome}</Text>
                        {!hideMacros ? (
                          <Text style={{ fontSize: 10.5, color: '#64748B' }}>
                            100g: {item.kcal} kcal | {macroLetters(lang).c} {item.c}g | {macroLetters(lang).p} {item.p}g | {macroLetters(lang).f} {item.f}g
                          </Text>
                        ) : null}
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : null}

                {!freeSelectedFood && freeSearchResults.length > 0 ? (
                  <View>
                    {freeSearchResults.map((item) => (
                      <TouchableOpacity
                        key={item.id}
                        onPress={() => selectFreeFoodForPlan(item)}
                        style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: '#F1F5F9' }}
                      >
                        <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#0F172A' }}>
                          {item.isCustom ? '⭐ ' : ''}{item.isCustom ? item.nome : trFood(item.nome, lang)}
                        </Text>
                        {!hideMacros ? (
                          <Text style={{ fontSize: 10.5, color: '#64748B' }}>
                            100g: {item.kcal} kcal | {macroLetters(lang).c} {item.c}g | {macroLetters(lang).p} {item.p}g | {macroLetters(lang).f} {item.f}g
                          </Text>
                        ) : null}
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : null}

                {!freeSelectedFood && freeQuery.trim().length >= 2 && freeSearchResults.length === 0 ? (
                  <Text style={{ fontSize: 12, color: '#64748B', fontStyle: 'italic', textAlign: 'center', paddingVertical: 10 }}>
                    {lang === 'de' ? 'Kein Lebensmittel gefunden.' : lang === 'fr' ? 'Aucun aliment trouvé.' : lang === 'en' ? 'No food found.' : 'Nessun alimento trovato.'}
                  </Text>
                ) : null}

                {freeSelectedFood ? (
                  <View style={{ backgroundColor: '#F8FAFC', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#CBD5E1', marginTop: 4 }}>
                    <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A', marginBottom: 6 }}>
                      {freeSelectedFood.isCustom ? freeSelectedFood.nome : trFood(freeSelectedFood.nome, lang)}
                    </Text>

                    {freeSelectedFood.cookedRatio && freeSelectedFood.cookedRatio !== 1.0 ? (
                      <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8 }}>
                        <TouchableOpacity
                          onPress={() => {
                            if (freeIsCooked) {
                              const curG = parseFloat(String(freeGrams).replace(',', '.'));
                              if (Number.isFinite(curG) && curG > 0 && freeSelectedFood.cookedRatio > 0) {
                                setFreeGrams(String(Math.round(curG / freeSelectedFood.cookedRatio)));
                              }
                              setFreeIsCooked(false);
                            }
                          }}
                          style={[s.chip, !freeIsCooked && s.chipAct, { flex: 1, alignItems: 'center' }]}
                        >
                          <Text style={[s.cTxt, !freeIsCooked && s.cTxtAct]}>{lang === 'de' ? 'Rohgewicht' : lang === 'fr' ? 'Poids Cru' : lang === 'en' ? 'Raw Weight' : 'Peso a Crudo'}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => {
                            if (!freeIsCooked) {
                              const curG = parseFloat(String(freeGrams).replace(',', '.'));
                              if (Number.isFinite(curG) && curG > 0 && freeSelectedFood.cookedRatio > 0) {
                                setFreeGrams(String(Math.round(curG * freeSelectedFood.cookedRatio)));
                              }
                              setFreeIsCooked(true);
                            }
                          }}
                          style={[s.chip, freeIsCooked && s.chipAct, { flex: 1, alignItems: 'center' }]}
                        >
                          <Text style={[s.cTxt, freeIsCooked && s.cTxtAct]}>{lang === 'de' ? 'Gegart' : lang === 'fr' ? 'Poids Cuit' : lang === 'en' ? 'Cooked Weight' : 'Peso da Cotto'}</Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#475569' }}>
                        {lang === 'de' ? 'Gramm einplanen:' : lang === 'fr' ? 'Grammes à prévoir :' : lang === 'en' ? 'Grams to plan:' : 'Grammi da inserire:'}
                      </Text>
                      <Text style={{ fontSize: 10.5, color: '#0284C7', fontWeight: 'bold' }}>
                        💡 {lang === 'de' ? `Vorschlag: ${freeGrams}g` : lang === 'fr' ? `Suggérés : ${freeGrams}g` : lang === 'en' ? `Suggested: ${freeGrams}g` : `Suggeriti: ${freeGrams}g`}
                      </Text>
                    </View>
                    <TextInput
                      style={[s.inp, { textAlign: 'center', marginBottom: 6, outlineStyle: 'none' }]}
                      inputMode="decimal"
                      value={freeGrams}
                      onChangeText={setFreeGrams}
                    />
                    {!hideMacros ? (() => {
                      const gNum = parseFloat(String(freeGrams).replace(',', '.')) || 0;
                      const effRaw = freeIsCooked && freeSelectedFood.cookedRatio > 0 ? (gNum / freeSelectedFood.cookedRatio) : gNum;
                      const ml = macroLetters(lang);
                      return (
                        <Text style={{ fontSize: 11, color: '#475569', textAlign: 'center', marginBottom: 8, fontWeight: '600' }}>
                          {Math.round(((freeSelectedFood.kcal || 0) * effRaw) / 100)} kcal • {ml.c}: {Math.round(((freeSelectedFood.c || 0) * effRaw) / 100)}g • {ml.p}: {Math.round(((freeSelectedFood.p || 0) * effRaw) / 100)}g • {ml.f}: {Math.round(((freeSelectedFood.f || 0) * effRaw) / 100)}g
                        </Text>
                      );
                    })() : null}

                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        onPress={() => setFreeSelectedFood(null)}
                        style={{ flex: 1, paddingVertical: 9, borderRadius: 8, backgroundColor: '#E2E8F0', alignItems: 'center' }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155' }}>← {lang === 'de' ? 'Zurück' : lang === 'fr' ? 'Retour' : lang === 'en' ? 'Back' : 'Indietro'}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={handleConfirmAddFreeFood}
                        style={{ flex: 2, paddingVertical: 9, borderRadius: 8, backgroundColor: '#2563EB', alignItems: 'center' }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#FFFFFF' }}>
                          + {lang === 'de' ? 'Zur Mahlzeit hinzufügen' : lang === 'fr' ? 'Ajouter au repas' : lang === 'en' ? 'Add to meal' : 'Aggiungi al pasto'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : null}
              </ScrollView>

              <TouchableOpacity
                onPress={() => setFreeMealKey(null)}
                style={[s.btn, { backgroundColor: '#0F172A', marginTop: 10 }]}
              >
                <Text style={[s.btnTxt, { color: '#A3E635' }]}>
                  ✓ {lang === 'de' ? 'Fertig & im Wochenplan speichern' : lang === 'fr' ? 'Terminer & Enregistrer' : lang === 'en' ? 'Done & Save in Menu' : 'Chiudi e Salva nel Menù'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

// ─── PANNELLO INTEGRATORI (3 PROFILI) ─────────────────────────────────────────
export function SupplementsPanel({ paziente, daily, lang = 'it' }) {
  const t = UI[lang] || UI.it;
  const [open, setOpen] = useState(false);
  const norm = M.normalizePaziente(paziente);
  const nomePaziente = [norm.anagrafica?.nome, norm.anagrafica?.cognome].filter(Boolean).join(' ') || (norm.anagrafica?.nome || '').trim();
  const integratori = norm.integratori || [];
  const metodo = norm.metodo;

  if (integratori.length === 0) {
    return null;
  }

  const getMomentoLabel = (id) => {
    if (lang === 'fr') {
      const frMap = {
        colazione: '🌅 Matin / Petit-déjeuner',
        pranzo: '🕛 Déjeuner',
        merenda: '🍎 Collation',
        cena: '🌙 Soir / Dîner',
        notte: '🛌 Avant de dormir (Coucher)',
        dopo_allenamento: '🥤 Après l’entraînement',
        post_wo: '🥤 Post-Workout (Récupération immédiate)',
        post_workout: '🥤 Post-Workout (Récupération immédiate)',
        pre_wo: '⚡ Pré-Workout (30 min avant)',
        pre_workout: '⚡ Pré-Workout (30 min avant)',
        intra_wo: '🚴 Intra-Workout (dans la gourde)',
        intra_workout: '🚴 Intra-Workout (dans la gourde)',
        tutti: '🌍 À tout moment de la journée',
      };
      if (frMap[id]) return frMap[id];
    } else if (lang === 'de') {
      const deMap = {
        colazione: '🌅 Morgens / Frühstück',
        pranzo: '🕛 Mittagessen',
        merenda: '🍎 Snack',
        cena: '🌙 Abends / Abendessen',
        notte: '🛌 Vor dem Schlafen',
        dopo_allenamento: '🥤 Nach dem Training',
        post_wo: '🥤 Post-Workout (Sofortige Regeneration)',
        post_workout: '🥤 Post-Workout (Sofortige Regeneration)',
        pre_wo: '⚡ Pre-Workout (30 Min. vorher)',
        pre_workout: '⚡ Pre-Workout (30 Min. vorher)',
        intra_wo: '🚴 Intra-Workout (in der Trinkflasche)',
        intra_workout: '🚴 Intra-Workout (in der Trinkflasche)',
        tutti: '🌍 Jederzeit über den Tag',
      };
      if (deMap[id]) return deMap[id];
    } else if (lang === 'en') {
      const enMap = {
        colazione: '🌅 Morning / Breakfast',
        pranzo: '🕛 Lunch',
        merenda: '🍎 Snack',
        cena: '🌙 Evening / Dinner',
        notte: '🛌 Before bed',
        dopo_allenamento: '🥤 After workout',
        post_wo: '🥤 Post-Workout (Immediate recovery)',
        post_workout: '🥤 Post-Workout (Immediate recovery)',
        pre_wo: '⚡ Pre-Workout (30 min before)',
        pre_workout: '⚡ Pre-Workout (30 min before)',
        intra_wo: '🚴 Intra-Workout (in bottle)',
        intra_workout: '🚴 Intra-Workout (in bottle)',
        tutti: '🌍 Anytime',
      };
      if (enMap[id]) return enMap[id];
    }
    const found = M.MOMENTI_INTEGRATORI.find((m) => (Array.isArray(m) ? m[0] === id : m.id === id));
    if (found) return Array.isArray(found) ? found[1] : (found.label || id);
    if (id === 'dopo_allenamento' || id === 'post_wo' || id === 'post_workout') return '🥤 Dopo Allenamento';
    if (id === 'pre_wo' || id === 'pre_workout') return '⚡ Pre-Workout';
    if (id === 'intra_wo' || id === 'intra_workout') return '🚴 Intra-Workout';
    return id;
  };

  const renderItem = (it) => (
    <View
      key={it.id}
      style={{
        backgroundColor: '#F8FAFC',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: 8,
        padding: 10,
        marginBottom: 8,
      }}
    >
      <View style={s.rowBet}>
        <Text style={[s.bold, { fontSize: 14, color: '#0F172A' }]}>{it.nome}</Text>
        <Text
          style={{
            fontSize: 12,
            fontWeight: 'bold',
            color: '#3F6212',
            backgroundColor: '#F7FEE7',
            paddingHorizontal: 8,
            paddingVertical: 2,
            borderRadius: 6,
            borderWidth: 1,
            borderColor: '#A3E635',
          }}
        >
          {it.dosaggio}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
        <Text style={{ fontSize: 11, color: '#475569', fontWeight: '600' }}>
          ⏱️ {getMomentoLabel(it.momento)}
        </Text>
      </View>
      {it.note ? (
        <Text style={[s.txt, { fontSize: 12, fontStyle: 'italic', marginTop: 4, color: '#64748B' }]}>
          💡 {it.note}
        </Text>
      ) : null}
    </View>
  );

  // 1. BENESSERE: Lista unica e lineare con momento preferito (richiudibile)
  if (metodo === 'BENESSERE') {
    return (
      <View style={s.card}>
        <TouchableOpacity onPress={() => setOpen(!open)} activeOpacity={0.75} style={s.rowBet}>
          <Text style={s.bold}>{t.supplementsTitle || '💊 Protocollo Integrazione'} ({integratori.length})</Text>
          <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#475569' }}>
            {open ? (lang === 'de' ? '▴ Ausblenden' : lang === 'fr' ? '▴ Masquer' : lang === 'en' ? '▴ Hide' : '▴ Nascondi') : (lang === 'de' ? '▾ Anzeigen' : lang === 'fr' ? '▾ Voir' : lang === 'en' ? '▾ View' : '▾ Vedi')}
          </Text>
        </TouchableOpacity>
        {open ? (
          <View style={{ marginTop: 10 }}>
            <Text style={[s.hint, { marginBottom: 8 }]}>
              {lang === 'de' ? 'Über den Tag einzunehmende Supplemente:' : lang === 'fr' ? 'Compléments à prendre au cours de la journée :' : lang === 'en' ? 'Supplements to take throughout the day:' : 'Integratori da assumere durante la giornata:'}
            </Text>
            {integratori.map(renderItem)}
          </View>
        ) : null}
      </View>
    );
  }

  // 2. FITNESS: 2 sezioni (richiudibile)
  if (metodo === 'FITNESS') {
    const sportKeys = ['solo_sport', 'pre_workout', 'pre_wo', 'intra_workout', 'intra_wo', 'post_workout', 'post_wo', 'dopo_allenamento'];
    const quotidiani = integratori.filter((it) => !sportKeys.includes(it.momento));
    const sportivi = integratori.filter((it) => sportKeys.includes(it.momento));

    return (
      <View style={s.card}>
        <TouchableOpacity onPress={() => setOpen(!open)} activeOpacity={0.75} style={s.rowBet}>
          <Text style={s.bold}>{t.supplementsTitle || '💊 Protocollo Integrazione'} ({integratori.length})</Text>
          <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#475569' }}>
            {open ? (lang === 'de' ? '▴ Ausblenden' : lang === 'fr' ? '▴ Masquer' : lang === 'en' ? '▴ Hide' : '▴ Nascondi') : (lang === 'de' ? '▾ Anzeigen' : lang === 'fr' ? '▾ Voir' : lang === 'en' ? '▾ View' : '▾ Vedi')}
          </Text>
        </TouchableOpacity>
        {open ? (
          <View style={{ marginTop: 10 }}>
            <Text style={[s.bold, { color: '#0F172A', marginBottom: 6 }]}>
              {lang === 'de' ? '1. Täglich (Basis-Routine):' : lang === 'fr' ? '1. Tous les jours (Base quotidienne) :' : lang === 'en' ? '1. Daily routine:' : '1. Tutti i giorni (Base quotidiana):'}
            </Text>
            {quotidiani.length > 0 ? (
              quotidiani.map(renderItem)
            ) : (
              <Text style={[s.txt, { marginBottom: 8, fontStyle: 'italic' }]}>{lang === 'de' ? 'Keine täglichen Basis-Supplemente.' : lang === 'fr' ? 'Aucun complément quotidien fixe.' : lang === 'en' ? 'No daily routine supplements.' : 'Nessun integratore quotidiano fisso.'}</Text>
            )}

            <Text style={[s.bold, { color: '#4D7C0F', marginTop: 10, marginBottom: 6 }]}>
              {lang === 'de' ? '2. Nur an Trainingstagen (Pre / Intra / Post):' : lang === 'fr' ? '2. Uniquement les jours de sport (Pré / Intra / Post) :' : lang === 'en' ? '2. Workout days only (Pre / Intra / Post):' : '2. Solo nei giorni di sport (Pre / Intra / Post):'}
            </Text>
            {sportivi.length > 0 ? (
              sportivi.map(renderItem)
            ) : (
              <Text style={[s.txt, { fontStyle: 'italic' }]}>{lang === 'de' ? 'Keine speziellen Trainings-Supplemente.' : lang === 'fr' ? 'Aucun complément spécifique pour le sport.' : lang === 'en' ? 'No workout-specific supplements.' : 'Nessun integratore specifico per lo sport.'}</Text>
            )}
          </View>
        ) : null}
      </View>
    );
  }

  // 3. ATLETA: 4 sezioni per timing (richiudibile)
  const isPre = (m) => m === 'pre_workout' || m === 'pre_wo';
  const isIntra = (m) => m === 'intra_workout' || m === 'intra_wo';
  const isPost = (m) => m === 'post_workout' || m === 'post_wo' || m === 'dopo_allenamento';

  const preList = integratori.filter((it) => isPre(it.momento));
  const intraList = integratori.filter((it) => isIntra(it.momento));
  const postList = integratori.filter((it) => isPost(it.momento));
  const altriList = integratori.filter(
    (it) => !isPre(it.momento) && !isIntra(it.momento) && !isPost(it.momento)
  );

  return (
    <View style={s.card}>
      <TouchableOpacity onPress={() => setOpen(!open)} activeOpacity={0.75} style={s.rowBet}>
        <Text style={s.bold}>{t.supplementsTitle || '💊 Protocollo Integrazione'} ({integratori.length})</Text>
        <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#475569' }}>
          {open ? (lang === 'de' ? '▴ Ausblenden' : lang === 'fr' ? '▴ Masquer' : lang === 'en' ? '▴ Hide' : '▴ Nascondi') : (lang === 'de' ? '▾ Anzeigen' : lang === 'fr' ? '▾ Voir' : lang === 'en' ? '▾ View' : '▾ Vedi')}
        </Text>
      </TouchableOpacity>

      {open ? (
        <View style={{ marginTop: 10 }}>
          {preList.length > 0 ? (
            <View style={{ marginBottom: 8 }}>
              <Text style={[s.bold, { color: '#B45309', marginBottom: 4 }]}>{lang === 'de' ? 'Pre-Workout (30–45 Min. vorher):' : lang === 'fr' ? 'Pré-Workout (30-45 min avant) :' : lang === 'en' ? 'Pre-Workout (30-45 min before):' : 'Pre-Workout (30-45 min prima):'}</Text>
              {preList.map(renderItem)}
            </View>
          ) : null}

          {intraList.length > 0 ? (
            <View style={{ marginBottom: 8 }}>
              <Text style={[s.bold, { color: '#0F172A', marginBottom: 4 }]}>{lang === 'de' ? 'Intra-Workout (während des Trainings):' : lang === 'fr' ? 'Intra-Workout (pendant l’entraînement) :' : lang === 'en' ? 'Intra-Workout (during workout):' : 'Intra-Workout (durante l’allenamento):'}</Text>
              {intraList.map(renderItem)}
            </View>
          ) : null}

          {postList.length > 0 ? (
            <View style={{ marginBottom: 8 }}>
              <Text style={[s.bold, { color: '#166534', marginBottom: 4 }]}>{lang === 'de' ? 'Post-Workout / Sofortige Regeneration:' : lang === 'fr' ? 'Post-Workout / Récupération immédiate :' : lang === 'en' ? 'Post-Workout / Immediate Recovery:' : 'Post-Workout / Recupero Immediato:'}</Text>
              {postList.map(renderItem)}
            </View>
          ) : null}

          {altriList.length > 0 ? (
            <View style={{ marginBottom: 4 }}>
              <Text style={[s.bold, { color: '#475569', marginBottom: 4 }]}>{lang === 'de' ? 'Weitere Tageszeiten:' : lang === 'fr' ? 'Autres moments de la journée :' : lang === 'en' ? 'Other times of day:' : 'Altri momenti della giornata:'}</Text>
              {altriList.map(renderItem)}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

// ─── PERI-WORKOUT CARD PER ATLETA E FITNESS ─────────────────────────────────
export function PeriWorkoutCard({
  daily,
  lang = 'it',
  allowSelfRecovery = false,
  customRecovery = null,
  onChangeCustomRecovery = null,
  allowCustomIntra = false,
  customIntraC = null,
  onChangeCustomIntra = null,
}) {
  const t = UI[lang] || UI.it;
  const ml = macroLetters(lang);
  const [editingRec, setEditingRec] = useState(false);
  if (!daily || (daily.metodo !== 'ATLETA' && daily.metodo !== 'FITNESS') || !daily.hasWorkout) return null;

  const hasIntra = Boolean(daily.intraC > 0 || daily.intraNome || allowCustomIntra);
  const hasRecovery = Boolean(daily.postC > 0 || daily.postP > 0 || daily.postNome || allowSelfRecovery);
  const effIntraC = (allowCustomIntra && customIntraC !== null && customIntraC !== undefined && customIntraC !== '')
    ? Math.max(0, Math.min(600, parseInt(customIntraC, 10) || 0))
    : (daily.intraC || 0);

  if (!hasIntra && !hasRecovery) return null;

  const hasWo2 = Boolean(daily.hasWorkout2);
  const post1P = daily.post1?.p ?? daily.postP ?? 0;
  const post1C = daily.post1?.c ?? daily.postC ?? 0;
  const post1F = daily.post1?.f ?? daily.postF ?? 0;
  const post2P = daily.post2?.p || 0;
  const post2C = daily.post2?.c || 0;
  const post2F = daily.post2?.f || 0;
  const hasPost2 = hasWo2 && (post2P + post2C + post2F > 0);
  const hasIntra2 = hasWo2 && (daily.intra2?.c || 0) > 0;

  const slotLabels = daily.metodo === 'FITNESS' && Array.isArray(daily.slots)
    ? daily.slots.map((sl) => t.slots?.[sl] || sl).filter(Boolean)
    : [];
  const slot1Lbl = slotLabels[0] || '';
  const slot2Lbl = slotLabels[1] || '';

  const carbsLabel = lang === 'de' ? 'Kohlenhydrate' : lang === 'fr' ? 'Glucides' : lang === 'en' ? 'Carbs' : 'Carbo';
  const wo1Title = lang === 'de' ? '1. Training' : lang === 'fr' ? '1re séance' : lang === 'en' ? '1st Workout' : '1° Allenamento';
  const wo2Title = lang === 'de' ? '2. Training' : lang === 'fr' ? '2e séance' : lang === 'en' ? '2nd Workout' : '2° Allenamento';

  return (
    <View
      style={[
        s.wBox,
        {
          backgroundColor: '#F0FDF4',
          borderColor: '#16A34A',
          borderLeftWidth: 4,
          marginBottom: 12,
        },
      ]}
    >
      <Text style={[s.wTit, { color: '#166534', fontSize: 15 }]}>
        {lang === 'de' ? '⚡ Peri-Workout-Strategie' : lang === 'fr' ? '⚡ Stratégie Péri-Workout' : lang === 'en' ? '⚡ Peri-Workout Strategy' : '⚡ Strategia Peri-Workout'}
      </Text>
      <Text style={[s.wSub, { color: '#15803D', marginBottom: 8 }]}>
        {slotLabels.length > 1
          ? (lang === 'de'
              ? `2 Trainingszeiten aktiv (${slotLabels.join(' + ')}): Die Mahlzeiten rund um beide Einheiten werden mit Kohlenhydraten unterstützt.`
              : lang === 'fr'
              ? `2 créneaux actifs (${slotLabels.join(' + ')}) : les repas autour des deux séances sont enrichis en glucides.`
              : lang === 'en'
              ? `2 workout times active (${slotLabels.join(' + ')}): meals around both sessions are boosted with carbs.`
              : `2 allenamenti oggi (${slotLabels.join(' + ')}): i pasti vicino a entrambe le sedute sono potenziati con più carboidrati.`)
          : (lang === 'de'
              ? 'Abgestimmt auf maximale Leistungsfähigkeit und schnelle Muskelregeneration.'
              : lang === 'fr'
              ? 'Calibré pour soutenir la performance et optimiser la récupération musculaire.'
              : lang === 'en'
              ? 'Calibrated to support performance and optimize muscle recovery.'
              : 'Calibrato per sostenere la performance e ottimizzare il recupero muscolare.')}
      </Text>

      {hasIntra ? (
        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderWidth: 1,
            borderColor: '#BBF7D0',
            borderRadius: 8,
            padding: 10,
            marginBottom: 8,
          }}
        >
          <View style={s.rowBet}>
            <Text style={[s.bold, { color: '#15803D', flex: 1, marginRight: 8 }]}>
              {t.intraTitle || '🍶 Intra-Workout (in borraccia)'}
            </Text>
            <Text style={{ fontWeight: 'bold', color: '#166534', fontSize: 13 }}>
              {hasIntra2 ? `Tot ${effIntraC}g ${carbsLabel}` : `${effIntraC}g ${carbsLabel}`}
            </Text>
          </View>
          {hasIntra2 ? (
            <View style={{ marginTop: 6, gap: 5 }}>
              <View style={{ backgroundColor: '#F8FAFC', borderRadius: 6, padding: 7, borderWidth: 1, borderColor: '#E2E8F0' }}>
                <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#0F172A' }}>
                  🚴 {wo1Title}{slot1Lbl ? ` (${slot1Lbl})` : ''}: {daily.intra1?.c || 0}g {carbsLabel}
                </Text>
                <Text style={{ fontSize: 11.5, color: '#334155', marginTop: 1 }}>
                  {daily.intra1?.nome || 'Maltodestrine / Gel'} ({daily.intra1?.ore ?? daily.curAthleteDay?.intra?.ore ?? daily.intraOre ?? 0}h @ {daily.intra1?.gh ?? daily.curAthleteDay?.intra?.gh_carbo ?? daily.intraGh ?? 0}g/h)
                </Text>
              </View>
              <View style={{ backgroundColor: '#F8FAFC', borderRadius: 6, padding: 7, borderWidth: 1, borderColor: '#E2E8F0' }}>
                <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#0F172A' }}>
                  🏃‍♂️ {wo2Title}{slot2Lbl ? ` (${slot2Lbl})` : ''}: {daily.intra2?.c || 0}g {carbsLabel}
                </Text>
                <Text style={{ fontSize: 11.5, color: '#334155', marginTop: 1 }}>
                  {daily.intra2?.nome || 'Gel / Maltodestrine'} ({daily.intra2?.ore ?? daily.curAthleteDay?.intra2?.ore ?? 0}h @ {daily.intra2?.gh ?? daily.curAthleteDay?.intra2?.gh_carbo ?? 0}g/h)
                </Text>
              </View>
            </View>
          ) : (
            <View>
              <Text style={[s.txt, { fontSize: 12, marginTop: 2 }]}>
                {daily.intra1?.nome || daily.intraNome || 'Maltodestrine / Gel'} {lang === 'de' ? 'in Wasser in der Trinkflasche aufgelöst' : lang === 'fr' ? 'dissous dans la gourde avec de l’eau' : lang === 'en' ? 'dissolved in water bottle' : 'sciolti in borraccia con acqua'} ({daily.intra1?.ore ?? daily.curAthleteDay?.intra?.ore ?? daily.intraOre ?? 2}h @ {daily.intra1?.gh ?? daily.curAthleteDay?.intra?.gh_carbo ?? daily.intraGh ?? 60}g/h).
              </Text>
              {slotLabels.length > 1 ? (
                <Text style={{ fontSize: 11, color: '#B45309', fontWeight: '600', marginTop: 4 }}>
                  {lang === 'de'
                    ? '📌 Bei 2 Einheiten während der längeren/intensiveren Einheit einnehmen.'
                    : lang === 'fr'
                    ? '📌 Avec 2 séances, à utiliser pendant la séance principale ou la plus longue.'
                    : lang === 'en'
                    ? '📌 With 2 sessions, use during your main or longer workout.'
                    : '📌 Con 2 sedute nella giornata, usalo durante l’allenamento principale o più lungo.'}
                </Text>
              ) : null}
            </View>
          )}
          {allowCustomIntra && onChangeCustomIntra ? (
            <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderColor: '#DCFCE7', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#15803D', flex: 1 }}>
                {lang === 'de' ? '✏️ Tatsächliche Kohlenhydrate (g):' : lang === 'fr' ? '✏️ Glucides réels (g) :' : lang === 'en' ? '✏️ Actual carbs (g):' : '✏️ Grammi carbo effettivi:'}
              </Text>
              <TextInput
                nativeID="peri-card-intra-carbs"
                keyboardType="numeric"
                value={customIntraC !== null && customIntraC !== undefined ? String(customIntraC) : String(daily.intraC || 0)}
                onChangeText={(v) => {
                  const digits = String(v).replace(/[^0-9]/g, '');
                  onChangeCustomIntra(digits === '' ? '' : String(Math.max(0, Math.min(600, parseInt(digits, 10) || 0))));
                }}
                style={{
                  width: 66,
                  backgroundColor: '#F8FAFC',
                  borderWidth: 1,
                  borderColor: '#86EFAC',
                  borderRadius: 6,
                  paddingVertical: 4,
                  paddingHorizontal: 6,
                  fontSize: 13,
                  fontWeight: 'bold',
                  color: '#0F172A',
                  textAlign: 'center',
                }}
              />
              {customIntraC !== null && customIntraC !== undefined ? (
                <TouchableOpacity
                  onPress={() => onChangeCustomIntra(null)}
                  style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: '#E2E8F0' }}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#334155' }}>
                    ↺ {lang === 'de' ? 'Plan' : lang === 'fr' ? 'Plan' : lang === 'en' ? 'Plan' : 'Piano'} ({daily.intraC || 0}g)
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}

      {hasRecovery ? (
        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderWidth: 1,
            borderColor: '#BBF7D0',
            borderRadius: 8,
            padding: 10,
          }}
        >
          <View style={s.rowBet}>
            <Text style={[s.bold, { color: '#15803D', flex: 1, marginRight: 8 }]}>
              {t.recoveryTitle || '🥤 Post-Workout Immediato (Recovery Shake)'}
            </Text>
            <Text style={{ fontWeight: 'bold', color: '#166534', fontSize: 13 }}>
              {hasPost2 ? 'Tot ' : ''}{ml.p}: {daily.postP}g | {ml.c}: {daily.postC}g{daily.postF > 0 ? ` | ${ml.f}: ${daily.postF}g` : ''}
            </Text>
          </View>
          {hasPost2 ? (
            <View style={{ marginTop: 6, gap: 5 }}>
              <View style={{ backgroundColor: '#F8FAFC', borderRadius: 6, padding: 7, borderWidth: 1, borderColor: '#E2E8F0' }}>
                <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#166534' }}>
                  🥤 {wo1Title}{slot1Lbl ? ` (${slot1Lbl})` : ''}: {ml.p} {post1P}g | {ml.c} {post1C}g{post1F > 0 ? ` | ${ml.f} ${post1F}g` : ''}
                </Text>
                <Text style={{ fontSize: 11.5, color: '#334155', marginTop: 1 }}>
                  {daily.post1?.nome || 'Recovery Shake'}: {lang === 'de' ? 'innerhalb von 30 Min. nach dem 1. Training.' : lang === 'fr' ? 'dans les 30 min après la 1re séance.' : lang === 'en' ? 'within 30 min after 1st workout.' : 'entro 30 min dal termine del 1° allenamento.'}
                </Text>
              </View>
              <View style={{ backgroundColor: '#F8FAFC', borderRadius: 6, padding: 7, borderWidth: 1, borderColor: '#E2E8F0' }}>
                <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#166534' }}>
                  🥤 {wo2Title}{slot2Lbl ? ` (${slot2Lbl})` : ''}: {ml.p} {post2P}g | {ml.c} {post2C}g{post2F > 0 ? ` | ${ml.f} ${post2F}g` : ''}
                </Text>
                <Text style={{ fontSize: 11.5, color: '#334155', marginTop: 1 }}>
                  {daily.post2?.nome || 'Recovery Shake 2'}: {lang === 'de' ? 'innerhalb von 30 Min. nach dem 2. Training.' : lang === 'fr' ? 'dans les 30 min après la 2e séance.' : lang === 'en' ? 'within 30 min after 2nd workout.' : 'entro 30 min dal termine del 2° allenamento.'}
                </Text>
              </View>
            </View>
          ) : (
            <View>
              <Text style={[s.txt, { fontSize: 12, marginTop: 2 }]}>
                {daily.post1?.nome || daily.postNome || 'Recovery Shake'}: {lang === 'de' ? 'innerhalb von 30 Minuten nach Trainingsende einnehmen.' : lang === 'fr' ? 'à consommer dans les 30 minutes suivant l’entraînement.' : lang === 'en' ? 'consume within 30 minutes of finishing workout.' : 'assumere entro 30 minuti dal termine dell’allenamento.'}
              </Text>
              {slotLabels.length > 1 ? (
                <Text style={{ fontSize: 11, color: '#15803D', fontWeight: '600', marginTop: 4 }}>
                  {lang === 'de'
                    ? '📌 Bei 2 Einheiten nach der intensiveren Einheit (oder vor dem nächsten Training) einnehmen.'
                    : lang === 'fr'
                    ? '📌 Avec 2 séances, à prendre après la séance la plus intense (ou entre les deux séances).'
                    : lang === 'en'
                    ? '📌 With 2 sessions, take after the harder workout (or between sessions).'
                    : '📌 Con 2 sedute oggi, assumilo dopo l’allenamento più intenso (o tra le due sedute per velocizzare il recupero).'}
                </Text>
              ) : null}
            </View>
          )}

          {allowSelfRecovery && onChangeCustomRecovery ? (
            <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderColor: '#DCFCE7' }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <TouchableOpacity onPress={() => setEditingRec(!editingRec)} activeOpacity={0.7}>
                  <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#15803D' }}>
                    {editingRec
                      ? (lang === 'de' ? '▴ Bearbeitung schließen' : lang === 'fr' ? '▴ Fermer modification' : lang === 'en' ? '▴ Close dose edit' : '▴ Chiudi modifica dosi')
                      : (customRecovery
                          ? (lang === 'de' ? '✏️ Gewohnte Mengen bearbeiten (individuell)' : lang === 'fr' ? '✏️ Modifier doses habituelles (personnalisées)' : lang === 'en' ? '✏️ Edit usual doses (custom)' : '✏️ Modifica dosi abituali (personalizzate)')
                          : (lang === 'de' ? '✏️ Recovery-Shake-Mengen bearbeiten' : lang === 'fr' ? '✏️ Modifier doses Recovery Shake' : lang === 'en' ? '✏️ Edit Recovery Shake doses' : '✏️ Modifica dosi Recovery Shake'))}
                  </Text>
                </TouchableOpacity>
                {customRecovery ? (
                  <TouchableOpacity
                    onPress={() => onChangeCustomRecovery(null)}
                    style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: '#E2E8F0' }}
                  >
                    <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#334155' }}>
                      ↺ {lang === 'de' ? 'Plan' : lang === 'fr' ? 'Plan' : lang === 'en' ? 'Plan' : 'Piano'} ({daily.basePostP || 0}{macroLetters(lang).p}/{daily.basePostC || 0}{macroLetters(lang).c})
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {editingRec ? (
                <View style={{ marginTop: 8 }}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {[
                      ['p', lang === 'de' ? 'Eiweiß (g)' : lang === 'fr' ? 'Protéines (g)' : lang === 'en' ? 'Protein (g)' : 'Proteine (g)', String(customRecovery?.p ?? daily.postP ?? 0)],
                      ['c', lang === 'de' ? 'Kohlenhydrate (g)' : lang === 'fr' ? 'Glucides (g)' : lang === 'en' ? 'Carbs (g)' : 'Carbo (g)', String(customRecovery?.c ?? daily.postC ?? 0)],
                      ['f', lang === 'de' ? 'Fette (g)' : lang === 'fr' ? 'Lipides (g)' : lang === 'en' ? 'Fat (g)' : 'Grassi (g)', String(customRecovery?.f ?? daily.postF ?? 0)],
                    ].map(([field, lbl, val]) => (
                      <View key={field} style={{ flex: 1 }}>
                        <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#166534', marginBottom: 3 }}>{lbl}</Text>
                        <TextInput
                          nativeID={`self-recovery-${field}`}
                          keyboardType="numeric"
                          value={val}
                          onChangeText={(txtVal) => {
                            const digits = String(txtVal).replace(/[^0-9]/g, '');
                            const maxV = field === 'p' ? 100 : field === 'c' ? 150 : 50;
                            const nextNum = digits === '' ? '' : String(Math.max(0, Math.min(maxV, parseInt(digits, 10) || 0)));
                            onChangeCustomRecovery({
                              p: customRecovery?.p ?? String(daily.postP ?? 0),
                              c: customRecovery?.c ?? String(daily.postC ?? 0),
                              f: customRecovery?.f ?? String(daily.postF ?? 0),
                              [field]: nextNum,
                            });
                          }}
                          style={{
                            backgroundColor: '#F8FAFC',
                            borderWidth: 1,
                            borderColor: '#86EFAC',
                            borderRadius: 6,
                            paddingVertical: 5,
                            paddingHorizontal: 6,
                            fontSize: 13,
                            fontWeight: 'bold',
                            color: '#0F172A',
                            textAlign: 'center',
                          }}
                        />
                      </View>
                    ))}
                  </View>
                  <Text style={{ fontSize: 10.5, color: '#475569', marginTop: 5 }}>
                    {lang === 'de'
                      ? 'Diese Einstellung bleibt für zukünftige Trainingseinheiten gespeichert und passt die Tagesmahlzeiten an.'
                      : lang === 'fr'
                      ? 'Ce choix reste enregistré pour vos prochains entraînements et recalcule les repas du jour.'
                      : lang === 'en'
                      ? 'This choice stays saved for your next workouts and recalculates today’s meals.'
                      : 'La scelta resta memorizzata per i tuoi prossimi allenamenti e ricalcola i pasti della giornata.'}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}

      <Text style={[s.hint, { color: '#15803D', marginTop: 6 }]}>
        {lang === 'de' ? 'ℹ️ Die Pre- und Post-Workout-Mahlzeiten sind mit optimalen Kohlenhydraten für Leistung und Regeneration abgestimmt.' : lang === 'fr' ? 'ℹ️ Les repas pré et post-entraînement sont calibrés avec l’apport optimal en glucides pour soutenir la performance et la récupération.' : lang === 'en' ? 'ℹ️ Pre and post-workout meals are calibrated with optimal carbohydrate intake to support performance and recovery.' : 'ℹ️ I pasti pre e post allenamento sono calibrati con l’apporto ottimale di carboidrati per sostenere la performance e il recupero.'}
      </Text>
    </View>
  );
}

const trCookedShort = (label, lang = 'it') => {
  const base = label ? String(label).split('/')[0].split('(')[0].trim() : '';
  if (lang === 'it') return base || 'cotto';
  if (lang === 'de') return 'gegart';
  return lang === 'fr' ? 'cuit' : 'cooked';
};

// ─── TESTO COMPLETO DEL PROSPETTO PER CONDIVISIONE / COPIA ────────────────────
export const buildProspectusText = (paziente, daily, lang = 'it') => {
  const t = UI[lang] || UI.it;
  const ml = macroLetters(lang);
  const norm = M.normalizePaziente(paziente);
  const pData = norm.piano_dati || {};
  const peso = parseFloat(norm.peso_visita) || 70;
  const isEn = lang === 'en';
  const isFr = lang === 'fr';
  const isDe = lang === 'de';
  const lines = [
    '========================================',
    'B-SPORTLAB • FEDERICO BALDASSARRE',
    isDe ? 'Fitness & Performance' : isFr ? 'Fitness & Performance' : isEn ? 'Fitness & Performance' : 'Fitness & Performance',
    '========================================',
    `${isDe ? 'Athlet' : isFr ? 'Athlète' : isEn ? 'Athlete' : 'Atleta'}: ${norm.codice}`,
    `${isDe ? 'Profil' : isFr ? 'Profil' : isEn ? 'Profile' : 'Profilo'}: ${norm.metodo}`,
    `${isDe ? 'Startgewicht' : isFr ? 'Poids de visite' : isEn ? 'Visit Weight' : 'Peso Visita'}: ${peso} kg`,
    '',
  ];

  const lblP = isDe ? 'Eiweiß' : isFr ? 'Protéines' : isEn ? 'Protein' : 'Proteine';
  const lblC = isDe ? 'Kohlenhydrate' : isFr ? 'Glucides' : isEn ? 'Carbs' : 'Carboidrati';
  const lblF = isDe ? 'Fette' : isFr ? 'Lipides' : isEn ? 'Fat' : 'Grassi';

  if (norm.metodo === 'BENESSERE') {
    lines.push(isDe ? '--- ÜBERSICHT GESUNDHEIT & WOHLBEFINDEN ---' : isFr ? '--- APERÇU BIEN-ÊTRE & SANTÉ ---' : isEn ? '--- WELLNESS & HEALTH OVERVIEW ---' : '--- PROSPETTO BENESSERE & SALUTE ---');
    lines.push(`• ${isDe ? 'Geschätzter Bedarf' : isFr ? 'Besoins estimés' : isEn ? 'Estimated Needs' : 'Fabbisogno Stimato'}: ${daily?.kcalGiorno || 0} kcal`);
    lines.push(`• ${lblP}: ${daily?.totP || 0}g (${daily?.gPerKg?.p || '-'} g/kg)`);
    lines.push(`• ${lblC}: ${daily?.totC || 0}g (${daily?.gPerKg?.c || '-'} g/kg)`);
    lines.push(`• ${lblF}: ${daily?.totF || 0}g (${daily?.gPerKg?.f || '-'} g/kg)`);
    lines.push(`• ${isDe ? 'Schrittziel' : isFr ? 'Objectif pas' : isEn ? 'Step Goal' : 'Obiettivo Passi'}: ${norm.passi_target} ${isDe ? 'Schritte/Tag' : isFr ? 'pas/jour' : isEn ? 'steps/day' : 'passi/giorno'}`);
    lines.push(`• ${isDe ? 'Basis-Flüssigkeit' : isFr ? 'Hydratation de base' : isEn ? 'Base Hydration' : 'Idratazione Base'}: ${daily?.waterLiters || '2.2'} ${isDe ? 'Liter/Tag' : isFr ? 'Litres/jour' : isEn ? 'Liters/day' : 'Litri/giorno'}`);
  } else if (norm.metodo === 'FITNESS') {
    const r = pData.riposo_fitness || {};
    const kcalRiposo = (Number(r.p || 0) * 4) + (Number(r.f || 0) * 9) + (Number(r.c || 0) * 4);
    lines.push(isDe ? '--- ÜBERSICHT FITNESS / FREIZEITSPORT ---' : isFr ? '--- APERÇU FITNESS / AMATEUR ---' : isEn ? '--- FITNESS / AMATEUR OVERVIEW ---' : '--- PROSPETTO FITNESS / AMATORIALE ---');
    lines.push(`• ${isDe ? 'Ruhetag' : isFr ? 'Journée de repos' : isEn ? 'Rest Day' : 'Giornata di Riposo'}: ~${kcalRiposo} kcal`);
    lines.push(`  ${ml.p}: ${r.p}g | ${ml.f}: ${r.f}g | ${ml.c}: ${r.c}g`);
    (pData.workouts_fitness || []).forEach((w, idx) => {
      let pW = Number(w.p);
      let fW = Number(w.f);
      let cW = Number(w.c);
      if (isNaN(pW) || isNaN(cW) || isNaN(fW) || (!w.p && !w.c)) {
        const deltaKcal = Number(w.delta_kcal) || 350;
        pW = Number(r.p || 0) + Math.round((deltaKcal * 0.20) / 4);
        fW = Number(r.f || 0) + Math.round((deltaKcal * 0.20) / 9);
        cW = Number(r.c || 0) + Math.round((deltaKcal * 0.60) / 4);
      }
      const totKcal = (pW * 4) + (fW * 9) + (cW * 4);
      const diffKcal = totKcal - kcalRiposo;
      lines.push(`• ${trDayLabel(w.nome || `${isDe ? 'Training' : isFr ? 'Entraînement' : isEn ? 'Workout' : 'Allenamento'} ${idx + 1}`, lang)}: ~${totKcal} kcal (${diffKcal >= 0 ? `+${diffKcal}` : diffKcal} kcal vs ${isDe ? 'Ruhe' : isFr ? 'repos' : isEn ? 'rest' : 'riposo'})`);
      lines.push(`  ${ml.p}: ${pW}g | ${ml.f}: ${fW}g | ${ml.c}: ${cW}g`);
    });
    lines.push(`• ${isDe ? 'Flüssigkeit' : isFr ? 'Hydratation' : isEn ? 'Hydration' : 'Idratazione'}: ${(peso * 33 / 1000).toFixed(1)} L (${isDe ? 'Ruhe' : isFr ? 'repos' : isEn ? 'rest' : 'riposo'}) / ${((peso * 33 + 500) / 1000).toFixed(1)} L (${isDe ? 'Training' : isFr ? 'entraînement' : isEn ? 'training' : 'allenamento'})`);
  } else if (norm.metodo === 'ATLETA') {
    lines.push(isDe ? '--- ÜBERSICHT ATHLET / PERFORMANCE ---' : isFr ? '--- APERÇU ATHLÈTE / PERFORMANCE ---' : isEn ? '--- ATHLETE / PERFORMANCE OVERVIEW ---' : '--- PROSPETTO ATLETA / PERFORMANCE ---');
    lines.push(`• BMR: ${pData.bmr_base || 1500} kcal | LAF: ${pData.coeff_laf || 1.2}`);
    lines.push(`• ${isDe ? 'Mikrozyklus-Start' : isFr ? 'Début microcycle' : isEn ? 'Microcycle start' : 'Inizio Microciclo'}: ${pData.data_inizio || '-'}`);
    lines.push(isDe ? 'MIKROZYKLUS-KALENDER:' : isFr ? 'CALENDRIER MICROCYCLE :' : isEn ? 'MICROCYCLE CALENDAR:' : 'CALENDARIO MICROCICLO:');
    (pData.giorni_atleta || []).forEach((g) => {
      const gKcal = Math.round((Number(pData.bmr_base || 1500) * Number(pData.coeff_laf || 1.2)) + (Number(g.kj) || 0));
      lines.push(`- ${g.data} (${trDayLabel(g.nome, lang)}): ${g.kj || 0} kJ (~${gKcal} kcal)`);
      if (g.target_macro) {
        lines.push(`  ${ml.p} ${g.target_macro.p}g | ${ml.c} ${g.target_macro.c}g | ${ml.f} ${g.target_macro.f}g`);
      }
      if (Number(g.kj) > 0) {
        lines.push(`  Intra: ${g.intra?.ore || 0}h @ ${g.intra?.gh_carbo || 0}g/h (${g.intra?.nome || 'Maltodestrine/gel'})`);
        lines.push(`  ${isDe ? 'Regeneration' : isFr ? 'Récupération' : isEn ? 'Recovery' : 'Recupero'}: ${g.recovery?.nome || 'Recovery Shake'}`);
      }
      if (g.nota_giorno && g.mostra_nota_giorno !== false) {
        lines.push(`  ${isDe ? 'Tageshinweis' : isFr ? 'Note spécifique' : isEn ? 'Specific note' : 'Nota specifica'}: ${g.nota_giorno}`);
      }
    });
  }

  lines.push('');
  lines.push(isDe ? '--- SUPPLEMENT-PROTOKOLL ---' : isFr ? '--- PROTOCOLE DE COMPLÉMENTS ---' : isEn ? '--- SUPPLEMENT PROTOCOL ---' : '--- PROTOCOLLO INTEGRATORI ---');
  if (norm.integratori && norm.integratori.length > 0) {
    norm.integratori.forEach((it) => {
      const mLabel = M.trMomentoIntegratore ? M.trMomentoIntegratore(it.momento, lang) : it.momento;
      lines.push(`• [${mLabel}] ${it.nome} - ${it.dosaggio || it.dose || ''}${it.note ? ` (${it.note})` : ''}`);
    });
  } else {
    lines.push(isDe ? 'Keine Supplemente empfohlen.' : isFr ? 'Aucun complément conseillé.' : isEn ? 'No supplements suggested.' : 'Nessun integratore consigliato.');
  }

  if (norm.note_dottore) {
    lines.push('');
    lines.push(isDe ? '--- HINWEISE VON FEDERICO BALDASSARRE ---' : isFr ? '--- INDICATIONS DE FEDERICO BALDASSARRE ---' : isEn ? '--- NOTES FROM FEDERICO BALDASSARRE ---' : '--- INDICAZIONI DI FEDERICO BALDASSARRE ---');
    lines.push(norm.note_dottore);
  }

  lines.push('');
  lines.push('B-sportlab • Federico Baldassarre');
  return lines.join('\n');
};

// Tabella di lookup Base64 a 64 caratteri (indipendente dall'ambiente: Web, iOS, Android, JSC)
const B64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64_LOOKUP = new Uint8Array(256);
for (let i = 0; i < 64; i++) B64_LOOKUP[B64_CHARS.charCodeAt(i)] = i;

function decodeBase64ToBytes(b64) {
  if (!b64 || typeof b64 !== "string") return new Uint8Array(0);
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, "");
  const len = clean.length;
  if (len === 0) return new Uint8Array(0);
  const bytesLen = Math.floor((len * 3) / 4);
  const bytes = new Uint8Array(bytesLen);

  let p = 0;
  for (let i = 0; i < len; i += 4) {
    const enc1 = B64_LOOKUP[clean.charCodeAt(i)] || 0;
    const enc2 = B64_LOOKUP[clean.charCodeAt(i + 1)] || 0;
    const enc3 = B64_LOOKUP[clean.charCodeAt(i + 2)] || 0;
    const enc4 = B64_LOOKUP[clean.charCodeAt(i + 3)] || 0;

    const chr1 = (enc1 << 2) | (enc2 >> 4);
    const chr2 = ((enc2 & 15) << 4) | (enc3 >> 2);
    const chr3 = ((enc3 & 3) << 6) | enc4;

    if (p < bytesLen) bytes[p++] = chr1;
    if (i + 2 < len && p < bytesLen) bytes[p++] = chr2;
    if (i + 3 < len && p < bytesLen) bytes[p++] = chr3;
  }
  return bytes.subarray(0, p);
}

function bytesToBase64(bytes) {
  if (!bytes || bytes.length === 0) return "";
  let b64 = "";
  const len = bytes.length;
  const remainder = len % 3;
  const mainLen = len - remainder;

  for (let i = 0; i < mainLen; i += 3) {
    const chunk = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    b64 += B64_CHARS[(chunk >> 18) & 63] +
           B64_CHARS[(chunk >> 12) & 63] +
           B64_CHARS[(chunk >> 6) & 63] +
           B64_CHARS[chunk & 63];
  }

  if (remainder === 1) {
    const chunk = bytes[mainLen];
    b64 += B64_CHARS[(chunk >> 2) & 63] +
           B64_CHARS[(chunk << 4) & 63] +
           "==";
  } else if (remainder === 2) {
    const chunk = (bytes[mainLen] << 8) | bytes[mainLen + 1];
    b64 += B64_CHARS[(chunk >> 10) & 63] +
           B64_CHARS[(chunk >> 4) & 63] +
           B64_CHARS[(chunk << 2) & 63] +
           "=";
  }
  return b64;
}

// ─── TESTO COMPLETO DEL MENU (PER CONDIVISIONE DA APP NATIVA) ────────────────
export const buildFullMenuText = ({ norm, allTargetDays, pdfDay, weekPlan, results, shopDay, daily, flt, lang = 'it' }) => {
  const t = UI[lang] || UI.it;
  const ml = macroLetters(lang);
  const hidePdfMacros = norm?.piano_dati?.mostra_macro === false;
  const isEn = lang === 'en';
  const isFr = lang === 'fr';
  const isDe = lang === 'de';
  const rawWord = isDe ? 'roh' : isFr ? 'cru' : isEn ? 'raw' : 'a crudo';
  const lines = [buildProspectusText(norm, daily, lang), ''];
  lines.push('========================================');
  lines.push(isDe ? 'MAHLZEITENPLAN:' : isFr ? 'MENU DES REPAS :' : isEn ? 'MEAL MENU:' : 'MENÙ DEI PASTI:');
  lines.push('========================================');

  let daysToRender = allTargetDays;
  if (pdfDay !== 'ALL') {
    const found = allTargetDays.find((d) => d.id === pdfDay || d.dayKey === pdfDay);
    daysToRender = found ? [found] : allTargetDays;
  }

  daysToRender.forEach((target) => {
    lines.push(`\n📅 ${trDayLabel(target.label, lang).toUpperCase()}`);
const targetDaily = (target.isAthlete && target.athleteDay)
  ? (M.calcAthleteDay ? M.calcAthleteDay(norm, target.dayKey, target.athleteDay.tipo_wo || 'REST', target.athleteDay) : daily)
  : daily;
const plateMeals = M.buildComponiPiattoMeals(targetDaily || daily, flt, []);

const mealsList = M.getComponiMealsOrder ? M.getComponiMealsOrder(targetDaily || daily) : M.MEALS;

mealsList.forEach((m) => {
  const mData = plateMeals[m];
  if (!mData) return;
  const mealTitle = (t.meals?.[m] || m).toUpperCase();

  if (m === 'Pre-nanna') {
    lines.push(`\n🍽️ ${mealTitle} [${isDe ? 'Antioxidativer Abendsnack' : isFr ? 'Collation du soir antioxydante' : isEn ? 'Antioxidant Evening Snack' : 'Spuntino Serale Antiossidante'}]:`);
    lines.push(isDe
      ? `  • Antioxidative Früchte: 60g ${trFood('Mirtilli freschi o surgelati', lang)}`
      : isFr
      ? `  • Fruit antioxydant : 60g de ${trFood('Mirtilli freschi o surgelati', lang)}`
      : isEn
      ? `  • Antioxidant fruit: 60g ${trFood('Mirtilli freschi o surgelati', lang)}`
      : `  • Frutta antiossidante precompilata: 60g di Mirtilli freschi o surgelati`);
    lines.push(isDe
      ? `    Alternativen (60g): Frische Himbeeren, Beerenmix, Kiwi, Granatapfel.`
      : isFr
      ? `    Alternatives (60g) : Framboises fraîches, Fruits rouges, Kiwi, Grenade.`
      : isEn
      ? `    Alternatives (60g): Fresh raspberries, Mixed berries, Kiwi, Pomegranate.`
      : `    Alternative a scelta (porzione 60g): Lamponi freschi, Altri frutti di bosco, Kiwi a fette, Melograno in chicchi.`);
    return;
  }

  const periTagTxt = mData.isPeriWorkout
    ? (isDe ? '  [Pre/Post-Kohlenhydratziel ~2.0 g/kg]' : isFr ? '  [Objectif Glucides Pré/Post ~2.0 g/kg]' : isEn ? '  [Pre/Post Carb Target ~2.0 g/kg]' : '  [Target Carboidrati Pre/Post ~2.0 g/kg]')
    : '';
  lines.push(`\n🍽️ ${mealTitle}${periTagTxt}:`);

  if (mData.carbo?.primary?.length > 0) {
    lines.push(`  • ${isDe ? 'Kohlenhydrate (1 Option wählen)' : isFr ? 'Glucides (1 choix parmi)' : isEn ? 'Carbs (pick 1)' : 'Carboidrati (1 scelta tra)'}:`);
    mData.carbo.primary.forEach((it) => {
      const cottoTxt = it.cookedRatio && it.cookedRatio !== 1.0 ? ` (~${it.gCotto}g ${trCookedShort(it.cookedLabel, lang)})` : '';
      lines.push(`    - ${trFood(it.nome, lang)}: ${it.gCrudo}g ${rawWord}${cottoTxt} (${it.c}${ml.c} • ${it.p}${ml.p} • ${it.f}${ml.f})`);
    });
  }
  if (mData.protein?.primary?.length > 0) {
    lines.push(`  • ${isDe ? 'Eiweiß (1 Option wählen)' : isFr ? 'Protéines (1 choix parmi)' : isEn ? 'Protein (pick 1)' : 'Proteine (1 scelta tra)'}:`);
    mData.protein.primary.forEach((it) => {
      const cottoTxt = it.cookedRatio && it.cookedRatio !== 1.0 ? ` (~${it.gCotto}g ${trCookedShort(it.cookedLabel, lang)})` : '';
      lines.push(`    - ${trFood(it.nome, lang)}: ${it.gCrudo}g ${rawWord}${cottoTxt} (${it.c}${ml.c} • ${it.p}${ml.p} • ${it.f}${ml.f})`);
    });
  }
  if (mData.fat?.primary?.length > 0) {
    const fats = mData.fat.primary.map((it) => `${trFood(it.nome, lang)} ${it.gCrudo}g (${it.c}${ml.c} • ${it.p}${ml.p} • ${it.f}${ml.f})`).join(' / ');
    lines.push(`  • ${isDe ? 'Gesunde Fette / Dressing' : isFr ? 'Lipides / Assaisonnement' : isEn ? 'Fats / Dressing' : 'Grassi / Condimento'}: ${fats}`);
  }
  if (M.solveComponiPiattoMeal && mData.carbo?.primary?.[0] && mData.protein?.primary?.[0]) {
    const sampleIds = [mData.carbo.primary[0].id, mData.protein.primary[0].id, mData.fat?.primary?.[0]?.id].filter(Boolean);
    const ex = M.solveComponiPiattoMeal(mData, sampleIds);
    const parts = sampleIds
      .map((sid) => {
        const found = [mData.carbo.primary[0], mData.protein.primary[0], mData.fat?.primary?.[0]].find((x) => x && x.id === sid);
        const g = ex.gramsById[sid] || 0;
        return g > 0 && found ? `${trFood(found.nome, lang)} ${g}g` : null;
      })
      .filter(Boolean);
    if (parts.length > 0) {
      lines.push(`  => ${isDe ? 'Beispiel-Teller (Gesamt-Makros)' : isFr ? 'Exemple d’assiette équilibrée (totaux)' : isEn ? 'Balanced plate example (totals)' : 'Esempio piatto bilanciato (macro totali)'}: ${parts.join(' + ')} [= ${ex.mealTotals.c}${ml.c} • ${ex.mealTotals.p}${ml.p} • ${ex.mealTotals.f}${ml.f}]`);
    }
  }
  if (mData.veggies?.primary?.length > 0) {
    lines.push(isDe
      ? `  • Gemüse: ~200g nach Belieben roh oder gedämpft (Zucchini, Salat, Fenchel...)`
      : isFr
      ? `  • Légumes : ~200g à volonté crus ou cuits (courgettes, salade, fenouil...)`
      : isEn
      ? `  • Vegetables: ~200g as desired raw or cooked (zucchini, salad, fennel...)`
      : `  • Verdure: ~200g a piacere crude o cotte (zucchine, insalata, finocchi...)`);
  }
  if (mData.fruits?.primary?.length > 0) {
    lines.push(isDe
      ? `  • Frisches Saisonobst: ~150g (1 mittelgroßer Apfel, Banane oder Orange)`
      : isFr
      ? `  • Fruit frais de saison : ~150g (1 pomme, banane ou orange moyenne)`
      : isEn
      ? `  • Fresh seasonal fruit: ~150g (1 medium apple, banana or orange)`
      : `  • Frutta fresca di stagione: ~150g (1 mela, banana o arancia media)`);
  }
});
  });

  return lines.join('\n');
};

// ─── GENERATORE VETTORIALE PDF MENÙ (CON LOGO & INTESTAZIONE STUDIO) ──────────
function buildMenuPdfData({ norm, allTargetDays, pdfDay, weekPlan, results, shopDay, daily, flt, lang }) {
  const pageW = 595.28;
  const pageH = 841.89;
  const marginX = 40.0;
  const marginY = 45.0;

  const logoBytes = decodeBase64ToBytes(BSPORTLAB_LOGO_JPG_B64);
  const hasLogo = logoBytes && logoBytes.length > 0;

  const lines = [];

  const addWrappedText = (text, size = 9, bold = false, color = [0.1, 0.1, 0.1], maxLen = 80) => {
    if (!text) return;
    const cleanStr = String(text).replace(/[\r\n\t]+/g, ' ').trim();
    if (cleanStr.length <= maxLen) {
      lines.push({ text: cleanStr, size, bold, color });
      return;
    }
    const words = cleanStr.split(' ');
    let cur = '';
    words.forEach((w) => {
      if ((cur + ' ' + w).trim().length > maxLen) {
        if (cur.trim()) lines.push({ text: cur.trim(), size, bold, color });
        cur = w;
      } else {
        cur += (cur ? ' ' : '') + w;
      }
    });
    if (cur.trim()) {
      lines.push({ text: cur.trim(), size, bold, color });
    }
  };

  const t = UI[lang] || UI.it;
  const ml = macroLetters(lang);
  const hidePdfMacros = norm?.piano_dati?.mostra_macro === false;
  const isEn = lang === 'en';
  const isFr = lang === 'fr';
  const isDe = lang === 'de';
  const metodoLabel = norm.metodo === 'BENESSERE'
    ? (isDe ? 'Wohlbefinden' : isFr ? 'Bien-être' : isEn ? 'Wellness' : 'Benessere')
    : norm.metodo === 'FITNESS'
    ? 'Fitness'
    : (isDe ? 'Athlet' : isFr ? 'Athlète' : isEn ? 'Athlete' : 'Atleta');
  addWrappedText(
    `${isDe ? 'Nutzer' : isFr ? 'Utilisateur' : isEn ? 'User' : 'Utente'}: ${norm.codice}  |  ${isDe ? 'Gewicht' : isFr ? 'Poids' : isEn ? 'Weight' : 'Peso'}: ${norm.peso_visita || 70} kg  |  ${isDe ? 'Profil' : isFr ? 'Profil' : isEn ? 'Profile' : 'Profilo'}: ${metodoLabel}  |  ${isDe ? 'Datum' : isFr ? 'Date' : isEn ? 'Date' : 'Data'}: ${M.formatDateDMY(new Date())}`,
    10,
    true,
    [0.1, 0.1, 0.1],
    85
  );

  const waterStr = `${isDe ? 'Empfohlene Flüssigkeit' : isFr ? 'Hydratation conseillée' : isEn ? 'Recommended hydration' : 'Idratazione consigliata'}: ${daily?.waterLiters || '2.2'} ${isDe ? 'L/Tag' : isFr ? 'L/jour' : isEn ? 'L/day' : 'Litri al giorno'}${norm.metodo === 'BENESSERE' ? `  |  ${isDe ? 'Schrittziel (NEAT)' : isFr ? 'Objectif pas (NEAT)' : isEn ? 'Step goal (NEAT)' : 'Passi target (NEAT)'}: ${norm.passi_target || 8000}/${isDe ? 'Tag' : isFr ? 'jour' : isEn ? 'day' : 'die'}` : ''}`;
  addWrappedText(waterStr, 9, false, [0.1, 0.3, 0.6], 85);
  lines.push({ text: '--------------------------------------------------------------------------------', size: 8, color: [0.7, 0.7, 0.7] });

  // Giorni da includere nel PDF
  let daysToRender = allTargetDays;
  if (pdfDay !== 'ALL') {
    const found = allTargetDays.find((d) => d.id === pdfDay || d.dayKey === pdfDay);
    daysToRender = found ? [found] : allTargetDays;
  }

  daysToRender.forEach((target) => {
    lines.push({ text: `${isDe ? 'TAG' : isFr ? 'JOUR' : isEn ? 'DAY' : 'GIORNO'}: ${trDayLabel(target.label, lang).toUpperCase()}`, size: 12, bold: true, color: [0.1, 0.25, 0.45] });

    // Peri-workout se applicabile
    if (target.isAthlete && target.athleteDay && Number(target.athleteDay.kj) > 0) {
      const intraC = Math.round((Number(target.athleteDay.intra?.ore) || 0) * (Number(target.athleteDay.intra?.gh_carbo) || 0));
      addWrappedText(
        `* ${isDe ? 'Peri-Workout: Trinkflasche' : isFr ? 'Péri-Workout : Gourde' : isEn ? 'Peri-Workout: Bottle' : 'Peri-Workout: Borraccia'} ${intraC}g ${isDe ? 'Kohlenhydrate' : isFr ? 'glucides' : isEn ? 'carbs' : 'carbo'} (${target.athleteDay.intra?.nome || 'Maltodestrine/gel'}) | ${target.athleteDay.recovery?.nome || 'Recovery Shake post-workout'}`,
        9,
        true,
        [0.8, 0.4, 0.0],
        80
      );
    } else if (daily?.hasWorkout && (daily.intraC > 0 || daily.postNome)) {
      addWrappedText(
        `* ${isDe ? 'Peri-Workout' : isFr ? 'Péri-Workout' : isEn ? 'Peri-Workout' : 'Peri-Workout'}: ${daily.intraC > 0 ? `${isDe ? 'Trinkflasche' : isFr ? 'Gourde' : isEn ? 'Bottle' : 'Borraccia'} ${daily.intraC}g ${isDe ? 'Kohlenhydrate' : isFr ? 'glucides' : isEn ? 'carbs' : 'carbo'} | ` : ''}${daily.postNome ? `${daily.postNome} post-workout` : ''}`,
        9,
        true,
        [0.8, 0.4, 0.0],
        80
      );
    }

// Pasti Componi Piatto Semplice
const targetDaily = (target.isAthlete && target.athleteDay)
  ? (M.calcAthleteDay ? M.calcAthleteDay(norm, target.dayKey, target.athleteDay.tipo_wo || 'REST', target.athleteDay) : daily)
  : daily;
const plateMeals = M.buildComponiPiattoMeals(targetDaily || daily, flt, []);

const mealsListPdf = M.getComponiMealsOrder ? M.getComponiMealsOrder(targetDaily || daily) : M.MEALS;

mealsListPdf.forEach((m) => {
  const mData = plateMeals[m];
  if (!mData) return;
  const mealTitle = (t.meals?.[m] || m).toUpperCase();

  if (m === 'Pre-nanna') {
    lines.push({ text: `${mealTitle} (${isDe ? 'Abendsnack' : isFr ? 'Collation du soir' : isEn ? 'Evening Snack' : 'Spuntino Serale'})`, size: 10, bold: true, color: [0.1, 0.25, 0.45] });
    addWrappedText(
      isDe
        ? `* Antioxidative Früchte: 60g ${trFood('Mirtilli freschi o surgelati', lang)} (Alternativen: Himbeeren 60g, Beerenmix 60g, Kiwi 60g, Granatapfel 60g)`
        : isFr
        ? `* Fruit antioxydant : 60g ${trFood('Mirtilli freschi o surgelati', lang)} (Alternatives : Framboises 60g, Fruits rouges 60g, Kiwi 60g, Grenade 60g)`
        : isEn
        ? `* Antioxidant fruit: 60g ${trFood('Mirtilli freschi o surgelati', lang)} (Alternatives: Raspberries 60g, Mixed berries 60g, Kiwi 60g, Pomegranate 60g)`
        : '* Frutta antiossidante precompilata: 60g di Mirtilli freschi (Alternative a scelta: Lamponi 60g, Frutti di bosco misti 60g, Kiwi 60g, Melograno 60g)',
      8.5,
      false,
      [0.15, 0.15, 0.15],
      84
    );
    return;
  }

  const periTag = mData.isPeriWorkout
    ? (isDe ? ' [Pre/Post KH-Ziel ~2.0 g/kg]' : isFr ? ' [Objectif Glucides Pré/Post ~2.0 g/kg]' : isEn ? ' [Pre/Post Carb Target ~2.0 g/kg]' : ' [Target Carbo Pre/Post ~2.0 g/kg]')
    : '';
  lines.push({ text: `${mealTitle}${periTag}`, size: 10, bold: true, color: [0.1, 0.25, 0.45] });

  if (mData.carbo?.primary?.length > 0) {
    const cStr = mData.carbo.primary
      .map((it) => {
        const cotto = it.cookedRatio && it.cookedRatio !== 1.0 ? ` (~${it.gCotto}g ${trCookedShort(it.cookedLabel, lang)})` : '';
        return `${trFood(it.nome, lang)}: ${it.gCrudo}g${cotto}${hidePdfMacros ? '' : ` [${it.c}${ml.c}/${it.p}${ml.p}/${it.f}${ml.f}]`}`;
      })
      .join('  |  ');
    addWrappedText(`* ${isDe ? 'Kohlenhydrate (1 Wahl)' : isFr ? 'Glucides (1 au choix)' : isEn ? 'Carbs (pick 1)' : 'Carboidrati (1 a scelta)'}: ${cStr}`, 8.5, false, [0.15, 0.15, 0.15], 84);
  }

  if (mData.protein?.primary?.length > 0) {
    const pStr = mData.protein.primary
      .map((it) => {
        const cotto = it.cookedRatio && it.cookedRatio !== 1.0 ? ` (~${it.gCotto}g ${trCookedShort(it.cookedLabel, lang)})` : '';
        return `${trFood(it.nome, lang)}: ${it.gCrudo}g${cotto}${hidePdfMacros ? '' : ` [${it.c}${ml.c}/${it.p}${ml.p}/${it.f}${ml.f}]`}`;
      })
      .join('  |  ');
    addWrappedText(`* ${isDe ? 'Eiweiß (1 Wahl)' : isFr ? 'Protéines (1 au choix)' : isEn ? 'Protein (pick 1)' : 'Proteine (1 a scelta)'}: ${pStr}`, 8.5, false, [0.15, 0.15, 0.15], 84);
  }

  if (mData.fat?.primary?.length > 0) {
    const fStr = mData.fat.primary
      .map((it) => `${trFood(it.nome, lang)}: ${it.gCrudo}g${hidePdfMacros ? '' : ` [${it.c}${ml.c}/${it.p}${ml.p}/${it.f}${ml.f}]`}`)
      .join('  |  ');
    addWrappedText(`* ${isDe ? 'Fette / Dressing' : isFr ? 'Lipides / Assaisonnement' : isEn ? 'Fats / Dressing' : 'Grassi / Condimento'}: ${fStr}`, 8.5, false, [0.2, 0.2, 0.2], 84);
  }

  if (M.solveComponiPiattoMeal && mData.carbo?.primary?.[0] && mData.protein?.primary?.[0]) {
    const sampleIds = [mData.carbo.primary[0].id, mData.protein.primary[0].id, mData.fat?.primary?.[0]?.id].filter(Boolean);
    const ex = M.solveComponiPiattoMeal(mData, sampleIds);
    const parts = sampleIds
      .map((sid) => {
        const found = [mData.carbo.primary[0], mData.protein.primary[0], mData.fat?.primary?.[0]].find((x) => x && x.id === sid);
        const g = ex.gramsById[sid] || 0;
        return g > 0 && found ? `${trFood(found.nome, lang)} ${g}g` : null;
      })
      .filter(Boolean);
    if (parts.length > 0) {
      addWrappedText(`  => ${isDe ? 'Ausgewogene Teller-Kombination' : isFr ? 'Assiette combinée équilibrée' : isEn ? 'Balanced combo plate' : 'Piatto combinato bilanciato'}: ${parts.join(' + ')}${hidePdfMacros ? '' : ` (Tot: ${ex.mealTotals.c}${ml.c}, ${ex.mealTotals.p}${ml.p}, ${ex.mealTotals.f}${ml.f})`}`, 7.5, true, [0.1, 0.45, 0.2], 84);
    }
  }

  if (mData.veggies?.primary?.length > 0) {
    addWrappedText(
      isDe
        ? '* Gemüse: ~200g nach Belieben roh oder gedämpft (Salat, Zucchini, Tomaten, Spinat)'
        : isFr
        ? '* Légumes : ~200g à volonté crus ou cuits (salade, courgettes, tomates, épinards)'
        : isEn
        ? '* Vegetables: ~200g as desired raw or cooked (salad, zucchini, tomatoes, spinach)'
        : '* Verdure: ~200g a piacere crude o cotte (insalata, zucchine, pomodori, spinaci)',
      8,
      false,
      [0.35, 0.35, 0.35],
      84
    );
  }
  if (mData.fruits?.primary?.length > 0) {
    addWrappedText(
      isDe
        ? '* Frisches Obst: ~150g (1 mittelgroßes Saisonobst)'
        : isFr
        ? '* Fruit frais : ~150g (1 fruit moyen de saison)'
        : isEn
        ? '* Fresh fruit: ~150g (1 medium seasonal fruit)'
        : '* Frutta fresca: ~150g (1 frutto medio di stagione)',
      8,
      false,
      [0.35, 0.35, 0.35],
      84
    );
  }
});
    lines.push({ text: '--------------------------------------------------------------------------------', size: 8, color: [0.8, 0.8, 0.8] });
  });

  // Integratori
  lines.push({ text: isDe ? 'SUPPLEMENT-PROTOKOLL:' : isFr ? 'PROTOCOLE DE COMPLÉMENTS :' : isEn ? 'SUPPLEMENT PROTOCOL:' : 'PROTOCOLLO INTEGRATORI:', size: 11, bold: true, color: [0.1, 0.4, 0.1] });
  if (norm.integratori && norm.integratori.length > 0) {
    norm.integratori.forEach((it) => {
      const mLabel = M.trMomentoIntegratore ? M.trMomentoIntegratore(it.momento, lang) : it.momento;
      addWrappedText(`* [${mLabel}] ${it.nome} (${it.dose || it.dosaggio || 'standard'})${it.note ? ` - ${it.note}` : ''}`, 9, false, [0.2, 0.2, 0.2], 82);
    });
  } else {
    lines.push({ text: isDe ? 'Keine Supplemente empfohlen.' : isFr ? 'Aucun complément conseillé.' : isEn ? 'No supplements suggested.' : 'Nessun integratore consigliato.', size: 9, color: [0.5, 0.5, 0.5] });
  }

  // Note Coach
  if (norm.note_dottore) {
    lines.push({ text: isDe ? 'HINWEISE VON FEDERICO BALDASSARRE:' : isFr ? 'INDICATIONS DE FEDERICO BALDASSARRE :' : isEn ? 'NOTES FROM FEDERICO BALDASSARRE:' : 'INDICAZIONI DI FEDERICO BALDASSARRE:', size: 11, bold: true, color: [0.1, 0.4, 0.1] });
    addWrappedText(norm.note_dottore, 9, false, [0.25, 0.25, 0.25], 82);
  }

  // Costruzione Pagine e Layout Vettoriale
  const pages = [];
  let curPage = [];
  let curY = pageH - 115;

  lines.forEach((item) => {
    const size = item.size || 10;
    const lineH = size * 1.35;
    if (curY - lineH < 56.0) {
      pages.push(curPage);
      curPage = [];
      curY = pageH - marginY - 30;
    }
    curPage.push({
      text: item.text,
      size,
      bold: item.bold || false,
      x: marginX,
      y: curY,
      color: item.color || [0, 0, 0],
    });
    curY -= lineH;
  });
  if (curPage.length > 0) pages.push(curPage);
  if (pages.length === 0) pages.push([]);

  const totPages = pages.length;
  const f1Id = 3 + totPages * 2;
  const f2Id = f1Id + 1;
  const imgId = hasLogo ? f2Id + 1 : null;
  const maxObjId = hasLogo ? imgId : f2Id;

  function sanitizePdfText(str) {
    if (!str) return '';
    let clean = '';
    const s = String(str).replace(/[\r\n\t]+/g, ' ');
    for (let i = 0; i < s.length; i++) {
      const code = s.charCodeAt(i);
      if (code === 8216 || code === 8217) clean += "'";
      else if (code === 8220 || code === 8221) clean += '"';
      else if (code === 8211 || code === 8212) clean += '-';
      else if (code === 8226) clean += '*';
      else if (code === 92) clean += '\\\\';
      else if (code === 40) clean += '\\(';
      else if (code === 41) clean += '\\)';
      else if (code === 223) clean += 'ss'; // ß
      else if (code === 224) clean += "a'"; // à
      else if (code === 226) clean += 'a';  // â
      else if (code === 228) clean += 'ae'; // ä
      else if (code === 231) clean += 'c';  // ç
      else if (code === 232 || code === 233) clean += "e'"; // è, é
      else if (code === 234 || code === 235) clean += 'e';  // ê, ë
      else if (code === 236) clean += "i'"; // ì
      else if (code === 238 || code === 239) clean += 'i';  // î, ï
      else if (code === 242) clean += "o'"; // ò
      else if (code === 244) clean += 'o';  // ô
      else if (code === 246) clean += 'oe'; // ö
      else if (code === 249) clean += "u'"; // ù
      else if (code === 251) clean += 'u';  // û
      else if (code === 252) clean += 'ue'; // ü
      else if (code === 339) clean += 'oe'; // œ
      else if (code === 338) clean += 'OE'; // Œ
      else if (code === 192) clean += "A'"; // À
      else if (code === 196) clean += 'Ae'; // Ä
      else if (code === 199) clean += 'C';  // Ç
      else if (code === 200 || code === 201) clean += "E'"; // È, É
      else if (code === 202 || code === 203) clean += 'E';  // Ê, Ë
      else if (code === 204) clean += "I'"; // Ì
      else if (code === 210) clean += "O'"; // Ò
      else if (code === 214) clean += 'Oe'; // Ö
      else if (code === 217) clean += "U'"; // Ù
      else if (code === 220) clean += 'Ue'; // Ü
      else if (code > 255) clean += ' ';
      else if (code < 32) clean += ' ';
      else clean += s[i];
    }
    return clean;
  }

  const contentStreams = [];
  pages.forEach((pg, idx) => {
    let s = '';
    if (idx === 0) {
      if (hasLogo) {
        // Logo vettoriale B-SportLab
        s += 'q\n48 0 0 48 40.00 746.00 cm\n/Im1 Do\nQ\n';
        s += 'BT\n';
        // Titolo Studio (Sinistra)
        s += '0.1 0.15 0.2 rg\n/F2 14 Tf\n1 0 0 1 98.00 778.00 Tm\n(Federico Baldassarre) Tj\n';
        s += '0.35 0.4 0.45 rg\n/F1 9 Tf\n1 0 0 1 98.00 762.00 Tm\n(' + sanitizePdfText('B-sportlab | Fitness & Performance') + ') Tj\n';
        // Contatti Testata (Destra)
        s += '0.32 0.65 0.05 rg\n/F2 8.5 Tf\n1 0 0 1 450.00 778.00 Tm\n(Website:) Tj\n';
        s += '0.15 0.2 0.25 rg\n/F1 8.5 Tf\n1 0 0 1 450.00 764.00 Tm\n(www.b-sportlab.com) Tj\n';
        s += 'ET\n';
      } else {
        s += 'BT\n';
        s += '0.1 0.15 0.2 rg\n/F2 14 Tf\n1 0 0 1 40.00 780.00 Tm\n(Federico Baldassarre) Tj\n';
        s += '0.35 0.4 0.45 rg\n/F1 9.5 Tf\n1 0 0 1 40.00 765.00 Tm\n(' + sanitizePdfText(isDe ? 'Fitness & Performance | Programm' : isFr ? 'Fitness & Performance | Programme' : isEn ? 'Fitness & Performance | Program' : 'Fitness & Performance | Programma') + ') Tj\n';
        s += '0.32 0.65 0.05 rg\n/F2 8.5 Tf\n1 0 0 1 450.00 780.00 Tm\n(Website:) Tj\n';
        s += '0.15 0.2 0.25 rg\n/F1 8.5 Tf\n1 0 0 1 450.00 766.00 Tm\n(www.b-sportlab.com) Tj\n';
        s += 'ET\n';
      }
    } else {
      s += 'BT\n';
      s += '0.25 0.55 0.05 rg\n/F2 9 Tf\n1 0 0 1 40.00 805.00 Tm\n(' + sanitizePdfText('B-SPORTLAB - Federico Baldassarre | Fitness & Performance') + ') Tj\n';
      s += '0.3 0.35 0.4 rg\n/F1 8 Tf\n1 0 0 1 465.00 805.00 Tm\n(www.b-sportlab.com) Tj\n';
      s += '0.75 0.75 0.75 rg\n/F1 8 Tf\n1 0 0 1 40.00 795.00 Tm\n(--------------------------------------------------------------------------------) Tj\n';
      s += 'ET\n';
    }

    s += 'BT\n';
    pg.forEach((l) => {
      const font = l.bold ? '/F2' : '/F1';
      const [r, g, b] = l.color;
      s += `${r} ${g} ${b} rg\n${font} ${l.size} Tf\n1 0 0 1 ${l.x.toFixed(2)} ${l.y.toFixed(2)} Tm\n`;
      const clean = sanitizePdfText(l.text || '');
      s += `(${clean}) Tj\n`;
    });
    s += 'ET\n';

    // Piè di pagina (Footer) su TUTTE le pagine con i contatti ufficiali dello studio
    // Linea divisoria footer
    s += 'q\n0.82 0.85 0.82 RG\n0.5 w\n40.00 46.00 m\n555.00 46.00 l\nS\nQ\n';
    s += 'BT\n';
    // Colonna 1: Cellulare
    s += '0.32 0.65 0.05 rg\n/F2 7.5 Tf\n1 0 0 1 40.00 34.00 Tm\n(' + sanitizePdfText(isDe ? 'Telefon:' : isFr ? 'Telephone:' : isEn ? 'Phone:' : 'Cellulare:') + ') Tj\n';
    s += '0.2 0.25 0.3 rg\n/F1 7.5 Tf\n1 0 0 1 40.00 23.00 Tm\n(+39 3519246513) Tj\n';
    // Colonna 2: P. IVA & Pagina
    s += '0.32 0.65 0.05 rg\n/F2 7.5 Tf\n1 0 0 1 220.00 34.00 Tm\n(' + sanitizePdfText(isDe ? 'USt-IdNr.: 13364110018' : isFr ? 'TVA : 13364110018' : isEn ? 'VAT: 13364110018' : 'P. IVA: 13364110018') + ') Tj\n';
    s += '0.45 0.5 0.55 rg\n/F1 7.5 Tf\n1 0 0 1 220.00 23.00 Tm\n(' + sanitizePdfText(isDe ? `B-sportlab  |  Seite ${idx + 1} von ${totPages}` : isFr ? `B-sportlab  |  Page ${idx + 1} sur ${totPages}` : isEn ? `B-sportlab  |  Page ${idx + 1} of ${totPages}` : `B-sportlab  |  Pagina ${idx + 1} di ${totPages}`) + ') Tj\n';
    // Colonna 3: Indirizzi sedi
    s += '0.32 0.65 0.05 rg\n/F2 7.5 Tf\n1 0 0 1 410.00 34.00 Tm\n(' + sanitizePdfText(isDe ? 'Praxen:' : isFr ? 'Adresses:' : isEn ? 'Locations:' : 'Indirizzo:') + ') Tj\n';
    s += '0.2 0.25 0.3 rg\n/F1 7 Tf\n1 0 0 1 410.00 24.00 Tm\n(Torino - Corso Moncalieri 47) Tj\n';
    s += '0.2 0.25 0.3 rg\n/F1 7 Tf\n1 0 0 1 410.00 15.00 Tm\n(Sanremo - Piazza C. Colombo 4) Tj\n';
    // Copyright B-sportlab
    s += '0.45 0.5 0.55 rg\n/F1 6.5 Tf\n1 0 0 1 40.00 8.00 Tm\n(' + sanitizePdfText(isDe ? 'Copyright (c) 2026 B-sportlab - Federico Baldassarre. Alle Rechte vorbehalten.' : isFr ? 'Copyright (c) 2026 B-sportlab - Federico Baldassarre. Tous droits reserves.' : isEn ? 'Copyright (c) 2026 B-sportlab - Federico Baldassarre. All rights reserved.' : 'Copyright (c) 2026 B-sportlab di Federico Baldassarre. Tutti i diritti riservati - Fitness & Performance') + ') Tj\n';
    s += 'ET\n';

    contentStreams.push(s);
  });

  let pdf = '%PDF-1.4\n';
  const offsets = [];

  offsets.push(pdf.length);
  pdf += '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';

  offsets.push(pdf.length);
  const kids = Array.from({ length: totPages }, (_, i) => `${3 + i} 0 R`).join(' ');
  pdf += `2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${totPages} >>\nendobj\n`;

  const resXObject = hasLogo ? ` /XObject << /Im1 ${imgId} 0 R >>` : '';
  for (let i = 0; i < totPages; i++) {
    const cid = 3 + totPages + i;
    offsets.push(pdf.length);
    pdf += `${3 + i} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Contents ${cid} 0 R /Resources << /Font << /F1 ${f1Id} 0 R /F2 ${f2Id} 0 R >>${resXObject} >> >>\nendobj\n`;
  }

  for (let i = 0; i < totPages; i++) {
    const st = contentStreams[i];
    offsets.push(pdf.length);
    pdf += `${3 + totPages + i} 0 obj\n<< /Length ${st.length} >>\nstream\n${st}endstream\nendobj\n`;
  }

  offsets.push(pdf.length);
  pdf += `${f1Id} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`;

  offsets.push(pdf.length);
  pdf += `${f2Id} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`;

  if (hasLogo) {
    let imgBinaryStr = '';
    for (let i = 0; i < logoBytes.length; i++) {
      imgBinaryStr += String.fromCharCode(logoBytes[i]);
    }
    offsets.push(pdf.length);
    pdf += `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width 120 /Height 120 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logoBytes.length} >>\nstream\n${imgBinaryStr}\nendstream\nendobj\n`;
  }

  const xOff = pdf.length;
  pdf += `xref\n0 ${maxObjId + 1}\n0000000000 65535 f \r\n`;
  offsets.forEach((o) => {
    pdf += String(o).padStart(10, '0') + ' 00000 n \r\n';
  });
  pdf += `trailer\n<< /Size ${maxObjId + 1} /Root 1 0 R >>\nstartxref\n${xOff}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }

  return bytes;
}

export function buildMenuPdfBlob(params) {
  const bytes = buildMenuPdfData(params);
  return new Blob([bytes], { type: 'application/pdf' });
}

export function buildMenuPdfBase64(params) {
  const bytes = buildMenuPdfData(params);
  return bytesToBase64(bytes);
}

// ─── GENERATORE VETTORIALE PDF REFERTO ANTROPOMETRICO (4 COMPARTIMENTI) ────
export function buildAntropoPdfData({ norm, visit, lang = 'it' }) {
  const pageW = 595.28;
  const pageH = 841.89;
  const isEn = lang === 'en';
  const isFr = lang === 'fr';
  const isDe = lang === 'de';

  const logoBytes = decodeBase64ToBytes(BSPORTLAB_LOGO_JPG_B64);
  const hasLogo = logoBytes && logoBytes.length > 0;

  const res = visit?.risultati || {};
  const mis = visit?.misure || {};
  const inp = visit?.input || {};
  const pliche = {
    tricipite: mis.pliche?.tricipite ?? inp.tricipite ?? res.pliche?.tricipite,
    sottoscapola: mis.pliche?.sottoscapola ?? mis.pliche?.scapola ?? inp.scapola ?? inp.sottoscapola ?? res.pliche?.scapola,
    torace: mis.pliche?.torace ?? inp.torace ?? res.pliche?.torace,
    addominale: mis.pliche?.addominale ?? inp.addominale ?? res.pliche?.addominale,
    iliaca: mis.pliche?.iliaca ?? inp.iliaca ?? res.pliche?.iliaca,
    coscia: mis.pliche?.coscia ?? inp.coscia ?? res.pliche?.coscia,
  };
  const circSrc = res.circ || res.circonferenze || {};
  const circ = {
    braccio: mis.circonferenze?.braccio ?? inp.braccio ?? circSrc.braccio,
    vita: mis.circonferenze?.vita ?? inp.vita ?? circSrc.vita,
    fianchi: mis.circonferenze?.fianchi ?? inp.fianchi ?? circSrc.fianchi,
    coscia_radice: mis.circonferenze?.coscia_radice ?? mis.circonferenze?.cosciaRadice ?? inp.cosciaRadice ?? inp.coscia_radice ?? circSrc.cosciaRadice ?? circSrc.coscia_radice,
    coscia_mediana: mis.circonferenze?.coscia_mediana ?? mis.circonferenze?.cosciaMediana ?? inp.cosciaMediana ?? inp.coscia_mediana ?? circSrc.cosciaMediana ?? circSrc.coscia_mediana,
  };
  const diamSrc = res.diam || res.diametri || {};
  const diam = {
    polso: mis.diametri?.polso ?? inp.polso ?? diamSrc.polso,
    gomito: mis.diametri?.gomito ?? inp.gomito ?? diamSrc.gomito,
    ginocchio: mis.diametri?.ginocchio ?? inp.ginocchio ?? diamSrc.ginocchio,
    caviglia: mis.diametri?.caviglia ?? inp.caviglia ?? diamSrc.caviglia,
  };
  const meta = res.metabolismo || {};
  const fq = res.frequenze || {};
  const cc = res.cardiocircolatorio || {};
  const whrVal = typeof res.whr === 'object' && res.whr !== null ? res.whr.valore : res.whr;
  const whrNoteRaw = typeof res.whr === 'object' && res.whr !== null ? (res.whr.rischio || res.whr.biotipo) : res.whr_valutazione;
  const scoreSupVal = res.muscolo?.superioreScore ?? res.muscolo?.scoreSup;
  const scoreInfVal = res.muscolo?.inferioreScore ?? res.muscolo?.scoreInf;
  const anag = norm?.anagrafica || {};

  const nomeCompleto = [anag.nome, anag.cognome].filter(Boolean).join(' ') || norm.codice || (isDe ? 'Nutzer' : isFr ? 'Utilisateur' : isEn ? 'User' : 'Utente');

  function sanitize(str) {
    if (!str) return '';
    let clean = '';
    const s = String(str).replace(/[\r\n\t]+/g, ' ');
    for (let i = 0; i < s.length; i++) {
      const code = s.charCodeAt(i);
      if (code === 8216 || code === 8217) clean += "'";
      else if (code === 8220 || code === 8221) clean += '"';
      else if (code === 8211 || code === 8212) clean += '-';
      else if (code === 8226) clean += '*';
      else if (code === 92) clean += '\\\\';
      else if (code === 40) clean += '\\(';
      else if (code === 41) clean += '\\)';
      else if (code === 223) clean += 'ss';
      else if (code === 224) clean += "a'";
      else if (code === 226) clean += 'a';
      else if (code === 228) clean += 'ae';
      else if (code === 231) clean += 'c';
      else if (code === 232 || code === 233) clean += "e'";
      else if (code === 234 || code === 235) clean += 'e';
      else if (code === 236) clean += "i'";
      else if (code === 238 || code === 239) clean += 'i';
      else if (code === 242) clean += "o'";
      else if (code === 244) clean += 'o';
      else if (code === 246) clean += 'oe';
      else if (code === 249) clean += "u'";
      else if (code === 251) clean += 'u';
      else if (code === 252) clean += 'ue';
      else if (code === 339) clean += 'oe';
      else if (code === 338) clean += 'OE';
      else if (code === 192) clean += "A'";
      else if (code === 196) clean += 'Ae';
      else if (code === 199) clean += 'C';
      else if (code === 200 || code === 201) clean += "E'";
      else if (code === 202 || code === 203) clean += 'E';
      else if (code === 204) clean += "I'";
      else if (code === 210) clean += "O'";
      else if (code === 214) clean += 'Oe';
      else if (code === 217) clean += "U'";
      else if (code === 220) clean += 'Ue';
      else if (code > 255 || code < 32) clean += ' ';
      else clean += s[i];
    }
    return clean;
  }

  let s = '';

  // 1. Header con Logo e Dati Studio
  if (hasLogo) {
    s += 'q\n48 0 0 48 40.00 746.00 cm\n/Im1 Do\nQ\n';
    s += 'BT\n';
    s += '0.1 0.15 0.2 rg\n/F2 13 Tf\n1 0 0 1 98.00 778.00 Tm\n(Federico Baldassarre) Tj\n';
    s += '0.35 0.4 0.45 rg\n/F1 9 Tf\n1 0 0 1 98.00 764.00 Tm\n(' + sanitize('Fitness & Performance | B-sportlab') + ') Tj\n';
    s += '0.32 0.65 0.05 rg\n/F2 7.5 Tf\n1 0 0 1 360.00 780.00 Tm\n(' + sanitize(isDe ? 'Standorte: Turin - C.so Moncalieri 47' : isFr ? 'Lieux: Turin - C.so Moncalieri 47' : isEn ? 'Locations: Turin - C.so Moncalieri 47' : 'Sedi: Torino - C.so Moncalieri 47') + ') Tj\n';
    s += '0.32 0.65 0.05 rg\n/F2 7.5 Tf\n1 0 0 1 360.00 769.00 Tm\n(Sanremo - P.za Colombo 4) Tj\n';
    s += '0.2 0.25 0.3 rg\n/F1 7.5 Tf\n1 0 0 1 360.00 758.00 Tm\n(Tel: +39 3519246513 | www.b-sportlab.com) Tj\n';
    s += 'ET\n';
  } else {
    s += 'BT\n';
    s += '0.1 0.15 0.2 rg\n/F2 14 Tf\n1 0 0 1 40.00 780.00 Tm\n(Federico Baldassarre - B-sportlab) Tj\n';
    s += '0.35 0.4 0.45 rg\n/F1 9.5 Tf\n1 0 0 1 40.00 765.00 Tm\n(' + sanitize(isDe ? 'Fitness & Performance | Anthropometrie-Bericht' : isFr ? 'Fitness & Performance | Analyse Anthropometrique' : isEn ? 'Fitness & Performance | Anthropometric Report' : 'Fitness & Performance | Valutazione Antropometrica') + ') Tj\n';
    s += '0.2 0.25 0.3 rg\n/F1 8 Tf\n1 0 0 1 360.00 770.00 Tm\n(Tel: +39 3519246513 | www.b-sportlab.com) Tj\n';
    s += 'ET\n';
  }

  // Linea sotto header
  s += 'q\n0.82 0.85 0.82 RG\n0.8 w\n40.00 738.00 m\n555.00 738.00 l\nS\nQ\n';

  // Titolo Documento
  s += 'q\n0.94 0.98 0.90 rg\n40.00 710.00 515.00 22.00 re\nf\nQ\n';
  s += 'q\n0.40 0.70 0.10 RG\n1 w\n40.00 710.00 515.00 22.00 re\ns\nQ\n';
  s += 'BT\n';
  s += '0.15 0.35 0.05 rg\n/F2 10.5 Tf\n1 0 0 1 48.00 717.00 Tm\n(' + sanitize(isDe ? 'ANTHROPOMETRISCHE ANALYSE & KOERPERZUSAMMENSETZUNG (4 KOMPARTIMENTE)' : isFr ? 'ANALYSE ANTHROPOMETRIQUE ET COMPOSITION CORPORELLE (4 COMPARTIMENTS)' : isEn ? 'ANTHROPOMETRIC & BODY COMPOSITION ASSESSMENT (4 COMPARTMENTS)' : 'VALUTAZIONE ANTROPOMETRICA E COMPOSIZIONE CORPOREA (4 COMPARTIMENTI)') + ') Tj\n';
  s += 'ET\n';

  // Box Dati Paziente
  const ageUnit = isDe ? 'Jahre' : isFr ? 'ans' : isEn ? 'yrs' : 'anni';
  const rawActLvl = String(res.livelloAttivita || inp.livelloAttivita || '').toLowerCase();
  const actBadge = rawActLvl === 'atleta'
    ? (isDe ? 'Athlet' : isFr ? 'Athlete' : isEn ? 'Athlete' : 'Atleta')
    : rawActLvl === 'attivo_intenso'
    ? (isDe ? 'Intensiv Aktiv' : isFr ? 'Actif Intense' : isEn ? 'Active Intense' : 'Attivo Intenso')
    : (rawActLvl === 'attivo_moderato' || rawActLvl === 'attivo')
    ? (isDe ? 'Moderat Aktiv' : isFr ? 'Actif Modere' : isEn ? 'Moderately Active' : 'Attivo Moderato')
    : rawActLvl === 'sedentario'
    ? (isDe ? 'Sitzend' : isFr ? 'Sedentaire' : isEn ? 'Sedentary' : 'Sedentario')
    : '';
  s += 'BT\n';
  s += '0.1 0.15 0.2 rg\n/F2 9.5 Tf\n1 0 0 1 40.00 694.00 Tm\n(' + sanitize(`${isDe ? 'Nutzer' : isFr ? 'Utilisateur' : isEn ? 'User' : 'Utente'}: ${nomeCompleto}  (${isFr || isEn || isDe ? 'Code' : 'Codice'}: ${norm.codice}${actBadge ? `  |  ${isDe ? 'Profil' : isFr ? 'Profil' : isEn ? 'Profile' : 'Profilo'}: ${actBadge}` : ''})`) + ') Tj\n';
  s += '0.3 0.35 0.4 rg\n/F1 8 Tf\n1 0 0 1 40.00 680.00 Tm\n(' + sanitize(`${isDe ? 'Datum' : isFr ? 'Date' : isEn ? 'Visit Date' : 'Data Visita'}: ${visit?.data || '-'}  |  ${isDe ? 'Geschlecht' : isFr ? 'Sexe' : isEn ? 'Sex' : 'Sesso'}: ${res.sesso || inp.sesso || '-'}  |  ${isDe ? 'Alter' : isFr ? 'Age' : isEn ? 'Age' : 'Eta'}: ${res.eta ? res.eta + ' ' + ageUnit : '-'}  |  ${isDe ? 'Gewicht' : isFr ? 'Poids' : isEn ? 'Weight' : 'Peso'}: ${res.peso || inp.peso || '-'} kg  |  ${isDe ? 'Groesse' : isFr ? 'Taille' : isEn ? 'Height' : 'Altezza'}: ${res.altezza || inp.altezza || '-'} cm  |  ${isDe ? 'Ruhepuls' : isFr ? 'FCR' : isEn ? 'RHR' : 'FCR'}: ${res.fcr || inp.fcr ? (res.fcr || inp.fcr) + ' bpm' : '-'}`) + ') Tj\n';
  s += 'ET\n';
  s += 'q\n0.88 0.90 0.92 RG\n0.5 w\n40.00 671.00 m\n555.00 671.00 l\nS\nQ\n';

  // ─── RIGA 1: 4 COMPARTIMENTI (SINISTRA) + BARRA GRAFICA 0-100% (DESTRA) ─────
  const pesoNum = Number(res.peso || inp.peso) || 70;
  const etaNum = Number(res.eta || inp.eta) || 30;
  const isFem = String(res.sesso || inp.sesso || 'M').toUpperCase() === 'F';
  const fatPctVal = Number(res.grasso?.pct) || 0;
  const fatKgVal = Number(res.grasso?.kg) || Number(((pesoNum * fatPctVal) / 100).toFixed(2));
  const subFatRatioFb = Math.max(0.25, Math.min(0.60, 0.58 - (0.004 * etaNum)));
  const subPct = Number(res.grasso?.sottocutaneo) || Number((fatPctVal * subFatRatioFb).toFixed(2));
  const visPct = Number(res.grasso?.viscerale) || Number(Math.max(0, fatPctVal - subPct).toFixed(2));
  const essPct = Number(res.grasso?.essenziale) || (isFem ? 8.0 : 5.0);
  const subKg = Number(res.grasso?.sottocutaneoKg) || Number((fatKgVal * subFatRatioFb).toFixed(2));
  const visKg = Number(res.grasso?.visceraleKg) || Number(Math.max(0, fatKgVal - subKg).toFixed(2));
  const essKg = Number(res.grasso?.essenzialeKg) || Number(((pesoNum * essPct) / 100).toFixed(2));
  const muscKgVal = Number(res.muscolo?.kg) || 0;
  const supKgVal = res.muscolo?.superioreKg ?? res.distretti?.braccio?.muscolo_kg;
  const infKgVal = res.muscolo?.inferioreKg ?? res.distretti?.coscia?.muscolo_kg;
  const boneIdx = Number(res.ossa?.indice ?? 0);
  const boneBio = String(res.ossa?.biotipo || 'NORMOLINEA').toUpperCase();
  const boneBioLabel = isDe
    ? (boneBio === 'ROBUSTA' ? 'Kraeftig' : boneBio === 'LONGILINEA' ? 'Schlank' : 'Normolinear')
    : isFr
    ? (boneBio === 'ROBUSTA' ? 'Robuste' : boneBio === 'LONGILINEA' ? 'Longiligne' : 'Normoligne')
    : isEn
    ? (boneBio === 'ROBUSTA' ? 'Robust' : boneBio === 'LONGILINEA' ? 'Slender' : 'Balanced')
    : (boneBio === 'ROBUSTA' ? 'Robusta' : boneBio === 'LONGILINEA' ? 'Longilinea' : 'Normolinea');

  s += 'BT\n';
  s += '0.05 0.35 0.65 rg\n/F2 9 Tf\n1 0 0 1 40.00 655.00 Tm\n(' + sanitize(isDe ? '1. 4-KOMPARTIMENT-AUFTEILUNG & DISTRIKTE' : isFr ? '1. REPARTITION EN 4 COMPARTIMENTS & SECTEURS' : isEn ? '1. 4-COMPARTMENT & DISTRICT BREAKDOWN' : '1. RIPARTIZIONE A 4 COMPARTIMENTI & DISTRETTI') + ') Tj\n';
  s += 'ET\n';
  s += 'q\n0.96 0.98 1.00 rg\n40.00 546.00 265.00 102.00 re\nf\nQ\n';
  s += 'q\n0.75 0.85 0.95 RG\n0.8 w\n40.00 546.00 265.00 102.00 re\ns\nQ\n';

  const totLbl = isDe ? 'Ges.' : isFr ? 'tot.' : isEn ? 'tot.' : 'tot.';
  s += 'BT\n';
  s += '0.01 0.45 0.75 rg\n/F2 8.5 Tf\n1 0 0 1 48.00 634.00 Tm\n(' + sanitize(isDe ? 'Muskel (SMM):' : isFr ? 'Muscle (SMM):' : isEn ? 'Muscle (SMM):' : 'Muscolo (SMM):') + ') Tj\n';
  s += '0.1 0.15 0.2 rg\n/F2 8.5 Tf\n1 0 0 1 132.00 634.00 Tm\n(' + sanitize(`${res.muscolo?.kg || '-'} kg (${res.muscolo?.pct || '-'}% | ${res.muscolo?.pct_ffm || res.muscolo?.suMassaMagraPct || '-'}% FFM)`) + ') Tj\n';
  s += '0.05 0.35 0.60 rg\n/F1 7.2 Tf\n1 0 0 1 54.00 622.00 Tm\n(' + sanitize(
    `${isDe ? 'Oberkoerper' : isFr ? 'Haut' : isEn ? 'Upper' : 'Superiore'}: ${supKgVal ?? '-'} kg (${scoreSupVal ?? '-'}/10)  |  ${isDe ? 'Unterkoerper' : isFr ? 'Bas' : isEn ? 'Lower' : 'Inferiore'}: ${infKgVal ?? '-'} kg (${scoreInfVal ?? '-'}/10)`
  ) + ') Tj\n';

  s += '0.10 0.25 0.65 rg\n/F2 8.5 Tf\n1 0 0 1 48.00 604.00 Tm\n(' + sanitize(isDe ? 'Fettmasse (FM):' : isFr ? 'Masse Grasse:' : isEn ? 'Fat Mass (FM):' : 'Grasso (FM):') + ') Tj\n';
  s += '0.1 0.15 0.2 rg\n/F2 8.5 Tf\n1 0 0 1 132.00 604.00 Tm\n(' + sanitize(`${fatKgVal || '-'} kg (${fatPctVal || '-'}% ${totLbl})`) + ') Tj\n';
  s += '0.25 0.32 0.48 rg\n/F1 7.0 Tf\n1 0 0 1 54.00 592.00 Tm\n(' + sanitize(
    `${isDe ? 'Subk.' : isFr ? 'S-cut.' : isEn ? 'Subc.' : 'Sottoc.'}: ${subKg}kg | ${isDe ? 'Visz.' : isFr ? 'Visc.' : isEn ? 'Visc.' : 'Visc.'}: ${visKg}kg | ${isDe ? 'Ess.' : 'Ess.'}: ${essKg}kg`
  ) + ') Tj\n';

  s += '0.70 0.40 0.05 rg\n/F2 8.5 Tf\n1 0 0 1 48.00 573.00 Tm\n(' + sanitize(isDe ? 'Knochen (BM):' : isFr ? 'Masse Osseuse:' : isEn ? 'Bone Mass (BM):' : 'Ossa (BM):') + ') Tj\n';
  s += '0.1 0.15 0.2 rg\n/F1 8.5 Tf\n1 0 0 1 132.00 573.00 Tm\n(' + sanitize(`${res.ossa?.kg || '-'} kg (${res.ossa?.pct || '-'}% ${totLbl} • ${boneBioLabel})`) + ') Tj\n';

  s += '0.20 0.40 0.25 rg\n/F2 8.5 Tf\n1 0 0 1 48.00 556.00 Tm\n(' + sanitize(isDe ? 'Restmasse:' : isFr ? 'Residuelle:' : isEn ? 'Residual:' : 'Residua (Altro):') + ') Tj\n';
  s += '0.1 0.15 0.2 rg\n/F1 8.5 Tf\n1 0 0 1 132.00 556.00 Tm\n(' + sanitize(`${res.altro?.kg || '-'} kg (${res.altro?.pct || '-'}% ${totLbl})`) + ') Tj\n';
  s += 'ET\n';

  // Destra: Grafico Barra Impilata 0% -> 100% + KPI stile FITcompX (x=315..555, y=546..662)
  s += 'BT\n';
  s += '0.05 0.35 0.65 rg\n/F2 9 Tf\n1 0 0 1 315.00 655.00 Tm\n(' + sanitize(isDe ? 'KOERPERZUSAMMENSETZUNG 0% - 100%' : isFr ? 'COMPOSITION CORPORELLE 0% - 100%' : isEn ? 'BODY COMPOSITION 0% - 100%' : 'COMPOSIZIONE CORPOREA 0% - 100%') + ') Tj\n';
  s += 'ET\n';
  s += 'q\n0.98 0.99 1.00 rg\n315.00 546.00 240.00 102.00 re\nf\nQ\n';
  s += 'q\n0.75 0.85 0.95 RG\n0.8 w\n315.00 546.00 240.00 102.00 re\ns\nQ\n';

  const pctM = Math.max(0, Number(res.muscolo?.pct) || 0);
  const pctF = Math.max(0, Number(res.grasso?.pct) || 0);
  const pctO = Math.max(0, Number(res.ossa?.pct) || 0);
  const pctA = Math.max(0, Number(res.altro?.pct) || 0);
  const pctTot = (pctM + pctF + pctO + pctA) || 100;
  const barX0 = 325.0;
  const barW = 220.0;
  const wM = (pctM / pctTot) * barW;
  const wF = (pctF / pctTot) * barW;
  const wO = (pctO / pctTot) * barW;
  const wA = Math.max(0, barW - wM - wF - wO);

  if (wM > 0) s += `q\n0.01 0.52 0.78 rg\n${barX0.toFixed(2)} 614.00 ${wM.toFixed(2)} 20.00 re\nf\nQ\n`;
  if (wF > 0) s += `q\n0.12 0.25 0.69 rg\n${(barX0 + wM).toFixed(2)} 614.00 ${wF.toFixed(2)} 20.00 re\nf\nQ\n`;
  if (wO > 0) s += `q\n0.85 0.47 0.02 rg\n${(barX0 + wM + wF).toFixed(2)} 614.00 ${wO.toFixed(2)} 20.00 re\nf\nQ\n`;
  if (wA > 0) s += `q\n0.20 0.25 0.33 rg\n${(barX0 + wM + wF + wO).toFixed(2)} 614.00 ${wA.toFixed(2)} 20.00 re\nf\nQ\n`;
  s += `q\n0.3 0.35 0.4 RG\n0.6 w\n${barX0.toFixed(2)} 614.00 ${barW.toFixed(2)} 20.00 re\ns\nQ\n`;

  s += 'q\n0.01 0.52 0.78 rg\n325.00 598.00 7.00 7.00 re\nf\nQ\n';
  s += 'q\n0.12 0.25 0.69 rg\n435.00 598.00 7.00 7.00 re\nf\nQ\n';
  s += 'q\n0.85 0.47 0.02 rg\n325.00 584.00 7.00 7.00 re\nf\nQ\n';
  s += 'q\n0.20 0.25 0.33 rg\n435.00 584.00 7.00 7.00 re\nf\nQ\n';
  s += 'BT\n';
  s += '0.1 0.15 0.2 rg\n/F1 7.5 Tf\n1 0 0 1 335.00 598.50 Tm\n(' + sanitize(`${isDe ? 'Muskel' : isFr || isEn ? 'Muscle' : 'Muscolo'} ${pctM.toFixed(1)}%`) + ') Tj\n';
  s += '0.1 0.15 0.2 rg\n/F1 7.5 Tf\n1 0 0 1 445.00 598.50 Tm\n(' + sanitize(`${isDe ? 'Fett' : isFr ? 'Graisse' : isEn ? 'Fat' : 'Grasso'} ${pctF.toFixed(1)}%`) + ') Tj\n';
  s += '0.1 0.15 0.2 rg\n/F1 7.5 Tf\n1 0 0 1 335.00 584.50 Tm\n(' + sanitize(`${isDe ? 'Knochen' : isFr ? 'Os' : isEn ? 'Bone' : 'Ossa'} ${pctO.toFixed(1)}%`) + ') Tj\n';
  s += '0.1 0.15 0.2 rg\n/F1 7.5 Tf\n1 0 0 1 445.00 584.50 Tm\n(' + sanitize(`${isDe ? 'Rest' : isFr ? 'Autre' : isEn ? 'Other' : 'Altro'} ${pctA.toFixed(1)}%`) + ') Tj\n';
  s += '0.15 0.35 0.05 rg\n/F2 8 Tf\n1 0 0 1 325.00 560.00 Tm\n(' + sanitize(`BMI: ${res.bmi || '-'}   |   WHR: ${whrVal || '-'}${whrNoteRaw ? ` (${whrNoteRaw})` : ''}`) + ') Tj\n';
  s += 'ET\n';

  // ─── RIGA 2: TABELLA MISURE (SINISTRA) + GRAFICI PLICHE & SCALE OSSEO/BMI/GRASSO (DESTRA) ───
  s += 'BT\n';
  s += '0.25 0.50 0.10 rg\n/F2 9 Tf\n1 0 0 1 40.00 532.00 Tm\n(' + sanitize(isDe ? '2. ANTHROPOMETRISCHE MESSUNGEN' : isFr ? '2. MESURES ANTHROPOMETRIQUES' : isEn ? '2. ANTHROPOMETRIC MEASUREMENTS' : '2. MISURE ANTROPOMETRICHE') + ') Tj\n';
  s += 'ET\n';
  s += 'q\n0.98 0.99 0.98 rg\n40.00 352.00 195.00 174.00 re\nf\nQ\n';
  s += 'q\n0.82 0.88 0.82 RG\n0.8 w\n40.00 352.00 195.00 174.00 re\ns\nQ\n';

  const fmtVal = (v) => (v !== undefined && v !== null && v !== '' ? String(v) : '-');
  const sum6RawPdf = [pliche.tricipite, pliche.sottoscapola, pliche.torace, pliche.addominale, pliche.iliaca, pliche.coscia]
    .reduce((acc, x) => acc + (parseFloat(String(x ?? '').replace(',', '.')) || 0), 0);
  const sommaPlichePdf = sum6RawPdf > 0
    ? Number(sum6RawPdf.toFixed(1))
    : (res.sommaPliche ?? res.pliche?.sommaPliche);
  const measRows = [
    [isDe ? 'HAUTFALTEN (mm)' : isFr ? 'PLIS CUTANES (mm)' : isEn ? 'SKINFOLDS (mm)' : 'PLICHE (mm)', '', true],
    ['  ' + (isDe ? 'Trizeps' : isFr ? 'Triceps' : isEn ? 'Triceps' : 'Tricipite'), fmtVal(pliche.tricipite), false],
    ['  ' + (isDe ? 'Subskapular' : isFr ? 'Sous-scapulaire' : isEn ? 'Subscapular' : 'Scapola'), fmtVal(pliche.sottoscapola), false],
    ['  ' + (isDe ? 'Brust' : isFr ? 'Thorax' : isEn ? 'Chest' : 'Torace'), fmtVal(pliche.torace), false],
    ['  ' + (isDe ? 'Bauch' : isFr ? 'Abdominal' : isEn ? 'Abdominal' : 'Addominale'), fmtVal(pliche.addominale), false],
    ['  ' + (isDe ? 'Suprailiakal' : isFr ? 'Supra-iliaque' : isEn ? 'Suprailiac' : 'Iliaca'), fmtVal(pliche.iliaca), false],
    ['  ' + (isDe ? 'Oberschenkel' : isFr ? 'Cuisse' : isEn ? 'Thigh' : 'Coscia'), fmtVal(pliche.coscia), false],
    ['  ' + (isDe ? 'Summe 6 Falten' : isFr ? 'Somme Plis' : isEn ? 'Sum Skinfolds' : 'Somma Pliche'), `${fmtVal(sommaPlichePdf)} mm`, true],
    [isDe ? 'UMFAENGE (cm)' : isFr ? 'CIRCONFERENCES (cm)' : isEn ? 'CIRCUMFERENCES (cm)' : 'CIRCONFERENZE (cm)', '', true],
    ['  ' + (isDe ? 'Arm / Taille' : isFr ? 'Bras / Taille' : isEn ? 'Arm / Waist' : 'Braccio / Vita'), `${fmtVal(circ.braccio)} / ${fmtVal(circ.vita)}`, false],
    ['  ' + (isDe ? 'Huefte' : isFr ? 'Hanches' : isEn ? 'Hips' : 'Fianchi'), fmtVal(circ.fianchi), false],
    ['  ' + (isDe ? 'Obersch. Prox./Mid' : isFr ? 'Cuisse Rac. / Med.' : isEn ? 'Thigh Prox. / Mid' : 'Coscia Rad. / Med.'), `${fmtVal(circ.coscia_radice)} / ${fmtVal(circ.coscia_mediana)}`, false],
    [isDe ? 'KNOCHENBREITEN (cm)' : isFr ? 'DIAMETRES OSSEUX (cm)' : isEn ? 'BONE BREADTHS (cm)' : 'DIAMETRI OSSEI (cm)', '', true],
    ['  ' + (isDe ? 'Handgel. / Ellbogen' : isFr ? 'Poignet / Coude' : isEn ? 'Wrist / Elbow' : 'Polso / Gomito'), `${fmtVal(diam.polso)} / ${fmtVal(diam.gomito)}`, false],
    ['  ' + (isDe ? 'Knie / Knoechel' : isFr ? 'Genou / Cheville' : isEn ? 'Knee / Ankle' : 'Ginocchio / Caviglia'), `${fmtVal(diam.ginocchio)} / ${fmtVal(diam.caviglia)}`, false],
  ];
  s += 'BT\n';
  let measY = 514.0;
  measRows.forEach(([lbl, val, isHdr]) => {
    if (isHdr) {
      s += `0.15 0.35 0.05 rg\n/F2 7.5 Tf\n1 0 0 1 47.00 ${measY.toFixed(2)} Tm\n(${sanitize(lbl)}) Tj\n`;
      if (val) {
        s += `0.1 0.15 0.2 rg\n/F2 7.5 Tf\n1 0 0 1 165.00 ${measY.toFixed(2)} Tm\n(${sanitize(val)}) Tj\n`;
      }
    } else {
      s += `0.25 0.30 0.35 rg\n/F1 7.5 Tf\n1 0 0 1 47.00 ${measY.toFixed(2)} Tm\n(${sanitize(lbl)}) Tj\n`;
      s += `0.1 0.15 0.2 rg\n/F2 7.5 Tf\n1 0 0 1 165.00 ${measY.toFixed(2)} Tm\n(${sanitize(val)}) Tj\n`;
    }
    measY -= 10.8;
  });
  s += 'ET\n';

  // Destra Alto: Grafico Distribuzione Grasso Sottocutaneo (6 Pliche) (x=245..555, y=440..526)
  s += 'BT\n';
  s += '0.05 0.35 0.65 rg\n/F2 9 Tf\n1 0 0 1 245.00 532.00 Tm\n(' + sanitize(isDe ? 'UNTERHAUTFETTVERTEILUNG (HAUTFALTEN)' : isFr ? 'REPARTITION GRAISSE SOUS-CUTANEE (PLIS)' : isEn ? 'SUBCUTANEOUS FAT DISTRIBUTION (SKINFOLDS)' : 'DISTRIBUZIONE GRASSO SOTTOCUTANEO (PLICHE)') + ') Tj\n';
  s += 'ET\n';
  s += 'q\n0.98 0.99 1.00 rg\n245.00 440.00 310.00 86.00 re\nf\nQ\n';
  s += 'q\n0.75 0.85 0.95 RG\n0.8 w\n245.00 440.00 310.00 86.00 re\ns\nQ\n';

  const skinfoldBars = [
    [isDe ? 'TRIZEPS' : isFr ? 'TRICEPS' : isEn ? 'TRICEPS' : 'TRICIPITE', parseFloat(String(pliche.tricipite || 0).replace(',', '.')) || 0],
    [isDe ? 'SCHULTERBLATT' : isFr ? 'SCAPULA' : isEn ? 'SUBSCAPULAR' : 'SCAPOLA', parseFloat(String(pliche.sottoscapola || 0).replace(',', '.')) || 0],
    [isDe ? 'BRUST' : isFr ? 'THORAX' : isEn ? 'CHEST' : 'TORACE', parseFloat(String(pliche.torace || 0).replace(',', '.')) || 0],
    [isDe ? 'BAUCH' : isFr ? 'ABDOMINAL' : isEn ? 'ABDOMINAL' : 'ADDOMINALE', parseFloat(String(pliche.addominale || 0).replace(',', '.')) || 0],
    [isDe ? 'HUEFTE' : isFr ? 'ILIAQUE' : isEn ? 'SUPRAILIAC' : 'ILIACA', parseFloat(String(pliche.iliaca || 0).replace(',', '.')) || 0],
    [isDe ? 'OBERSCHENKEL' : isFr ? 'CUISSE' : isEn ? 'THIGH' : 'COSCIA', parseFloat(String(pliche.coscia || 0).replace(',', '.')) || 0],
  ];
  const sfRef = isFem ? 14 : 10;
  const sfChartX = 325.0;
  const sfChartW = 180.0;
  const sfMaxMm = Math.max(25, ...skinfoldBars.map((b) => Math.ceil(b[1] / 5) * 5));
  const sfRefX = sfChartX + (sfRef / sfMaxMm) * sfChartW;
  s += `q\n0.70 0.80 0.70 RG\n0.6 w\n${sfRefX.toFixed(2)} 444.00 m\n${sfRefX.toFixed(2)} 522.00 l\nS\nQ\n`;

  let sfY = 513.0;
  skinfoldBars.forEach(([lbl, mm]) => {
    const bw = Math.min(sfChartW, Math.max(2, (mm / sfMaxMm) * sfChartW));
    const isHigh = mm > sfRef * 1.4;
    const barRgb = isHigh ? '0.90 0.45 0.15' : '0.35 0.72 0.25';
    s += 'BT\n';
    s += `0.25 0.30 0.35 rg\n/F1 7 Tf\n1 0 0 1 253.00 ${sfY.toFixed(2)} Tm\n(${sanitize(lbl)}) Tj\n`;
    s += 'ET\n';
    s += `q\n0.92 0.94 0.96 rg\n${sfChartX.toFixed(2)} ${(sfY - 1.5).toFixed(2)} ${sfChartW.toFixed(2)} 7.50 re\nf\nQ\n`;
    if (mm > 0) {
      s += `q\n${barRgb} rg\n${sfChartX.toFixed(2)} ${(sfY - 1.5).toFixed(2)} ${bw.toFixed(2)} 7.50 re\nf\nQ\n`;
    }
    s += 'BT\n';
    s += `0.1 0.15 0.2 rg\n/F2 7 Tf\n1 0 0 1 512.00 ${sfY.toFixed(2)} Tm\n(${mm > 0 ? mm.toFixed(1) + ' mm' : '-'}) Tj\n`;
    s += 'ET\n';
    sfY -= 13.0;
  });

  // Destra Basso: Scale Graduate BMI, % Grasso e Grafico Struttura Ossea Robusto/Normo/Longilineo (x=245..555, y=352..434)
  s += 'q\n0.98 0.99 0.98 rg\n245.00 352.00 310.00 82.00 re\nf\nQ\n';
  s += 'q\n0.82 0.88 0.82 RG\n0.8 w\n245.00 352.00 310.00 82.00 re\ns\nQ\n';

  const drawScaleBar = (label, val, minV, maxV, okMin, okMax, yPos, unit, customRangeLabels = null) => {
    const sx = 325.0;
    const sw = 175.0;
    const okX = sx + ((Math.max(minV, okMin) - minV) / (maxV - minV)) * sw;
    const okW = ((Math.min(maxV, okMax) - Math.max(minV, okMin)) / (maxV - minV)) * sw;
    s += `q\n0.90 0.92 0.94 rg\n${sx.toFixed(2)} ${yPos.toFixed(2)} ${sw.toFixed(2)} 6.00 re\nf\nQ\n`;
    s += `q\n0.72 0.90 0.72 rg\n${okX.toFixed(2)} ${yPos.toFixed(2)} ${okW.toFixed(2)} 6.00 re\nf\nQ\n`;
    const clamped = Math.min(maxV, Math.max(minV, Number(val) ?? minV));
    const markerX = sx + ((clamped - minV) / (maxV - minV)) * sw;
    s += `q\n0.10 0.20 0.45 rg\n${(markerX - 1.8).toFixed(2)} ${(yPos - 2).toFixed(2)} 3.60 10.00 re\nf\nQ\n`;
    s += 'BT\n';
    s += `0.15 0.30 0.05 rg\n/F2 7.2 Tf\n1 0 0 1 253.00 ${(yPos + 0.5).toFixed(2)} Tm\n(${sanitize(label)}) Tj\n`;
    s += `0.1 0.15 0.2 rg\n/F2 7.0 Tf\n1 0 0 1 505.00 ${(yPos + 0.5).toFixed(2)} Tm\n(${sanitize(val !== undefined && val !== null && val !== '' ? String(val) + unit : '-')}) Tj\n`;
    if (customRangeLabels) {
      s += `0.45 0.50 0.55 rg\n/F1 6.2 Tf\n1 0 0 1 ${sx.toFixed(2)} ${(yPos - 7.5).toFixed(2)} Tm\n(${sanitize(customRangeLabels[0])}) Tj\n`;
      s += `0.25 0.50 0.25 rg\n/F2 6.2 Tf\n1 0 0 1 ${(sx + sw * 0.42).toFixed(2)} ${(yPos - 7.5).toFixed(2)} Tm\n(${sanitize(customRangeLabels[1])}) Tj\n`;
      s += `0.45 0.50 0.55 rg\n/F1 6.2 Tf\n1 0 0 1 ${(sx + sw - 28).toFixed(2)} ${(yPos - 7.5).toFixed(2)} Tm\n(${sanitize(customRangeLabels[2])}) Tj\n`;
    } else {
      s += `0.45 0.50 0.55 rg\n/F1 6.2 Tf\n1 0 0 1 ${sx.toFixed(2)} ${(yPos - 7.5).toFixed(2)} Tm\n(${minV}) Tj\n`;
      s += `0.45 0.50 0.55 rg\n/F1 6.2 Tf\n1 0 0 1 ${(sx + sw - 10).toFixed(2)} ${(yPos - 7.5).toFixed(2)} Tm\n(${maxV}) Tj\n`;
    }
    s += 'ET\n';
  };
  drawScaleBar('BMI (kg/m2)', res.bmi, 10, 45, 18.5, 24.9, 417.0, '');
  drawScaleBar(isDe ? 'Koerperfett %' : isFr ? 'Graisse %' : isEn ? 'Body Fat %' : 'Grasso %', res.grasso?.pct, 5, 45, isFem ? 16 : 8, isFem ? 25 : 18, 392.0, '%');
  drawScaleBar(
    isDe ? 'Knochenbau' : isFr ? 'Ossature' : isEn ? 'Bone Frame' : 'Struttura Ossea',
    `${boneIdx.toFixed(2)}`,
    -5,
    5,
    -1.2,
    1.2,
    367.0,
    '',
    isDe ? ['Kraeftig (-5)', 'Normo', 'Schlank (+5)'] : isFr ? ['Robuste (-5)', 'Normo', 'Longil. (+5)'] : isEn ? ['Robust (-5)', 'Balanced', 'Slender (+5)'] : ['Robusta (-5)', 'Normolinea', 'Longil. (+5)']
  );

  // ─── RIGA 3: METABOLISMO & GRASSO (SX) + PARAMETRI FISIOLOGICI STIMATI IN RIQUADRO SEPARATO (DX) (y=198..330) ───
  s += 'BT\n';
  s += '0.70 0.35 0.05 rg\n/F2 8.5 Tf\n1 0 0 1 40.00 335.00 Tm\n(' + sanitize(isDe ? '3. GRUNDUMSATZ & FETTFRAKTIONEN' : isFr ? '3. METABOLISME & FRACTIONS ADIPEUSES' : isEn ? '3. METABOLISM & FAT BREAKDOWN' : '3. METABOLISMO & SUDDIVISIONE GRASSO') + ') Tj\n';
  s += '0.05 0.35 0.65 rg\n/F2 8.5 Tf\n1 0 0 1 310.00 335.00 Tm\n(' + sanitize(isDe ? '4. PHYSIOLOGISCHE PARAMETER (SCHAETZUNGEN)' : isFr ? '4. PARAMETRES PHYSIOLOGIQUES (ESTIMATIONS)' : isEn ? '4. PHYSIOLOGICAL PARAMETERS (ESTIMATES)' : '4. PARAMETRI FISIOLOGICI (STIME)') + ') Tj\n';
  s += 'ET\n';

  // Box 3 Sinistra: Metabolismo, Sottocutaneo/Viscerale/Essenziale con spiegazione e Distretti Muscolari
  s += 'q\n0.99 0.98 0.95 rg\n40.00 198.00 260.00 132.00 re\nf\nQ\n';
  s += 'q\n0.90 0.80 0.70 RG\n0.8 w\n40.00 198.00 260.00 132.00 re\ns\nQ\n';

  // Box 4 Destra: Parametri Fisiologici (esplicitando che sono stime indirette, senza zone cardiache)
  s += 'q\n0.96 0.98 1.00 rg\n310.00 198.00 245.00 132.00 re\nf\nQ\n';
  s += 'q\n0.72 0.82 0.94 RG\n0.8 w\n310.00 198.00 245.00 132.00 re\ns\nQ\n';

  const kcalUnit = isDe ? 'kcal/Tag' : isFr ? 'kcal/j' : isEn ? 'kcal/d' : 'kcal/die';
  s += 'BT\n';
  s += '0.55 0.25 0.05 rg\n/F2 8.2 Tf\n1 0 0 1 48.00 317.00 Tm\n(' + sanitize(`${isDe ? 'BMR FITcompX' : isFr ? 'MB FITcompX' : isEn ? 'BMR FITcompX' : 'BMR FITcompX'}: ${meta.bmrFITcompX || '-'} ${kcalUnit}   |   H-B: ${meta.bmrHarrisBenedict ? Math.round(meta.bmrHarrisBenedict) : '-'} ${kcalUnit}`) + ') Tj\n';

  s += '0.10 0.25 0.65 rg\n/F2 7.8 Tf\n1 0 0 1 48.00 299.00 Tm\n(' + sanitize(isDe ? 'Koerperfett-Aufteilung (mit Erklaerung):' : isFr ? 'Repartition graisseuse (explications):' : isEn ? 'Fat Mass Breakdown (explained):' : 'Suddivisione Grasso Corporeo:') + ') Tj\n';
  s += '0.18 0.22 0.28 rg\n/F1 7.0 Tf\n1 0 0 1 48.00 286.00 Tm\n(' + sanitize(
    isDe
      ? `- Subkutan: ${subKg} kg (${subPct}%) - Energiereserve unter der Haut`
      : isFr
      ? `- Sous-cutane: ${subKg} kg (${subPct}%) - reserve sous la peau`
      : isEn
      ? `- Subcutaneous: ${subKg} kg (${subPct}%) - energy layer under skin`
      : `- Sottocutaneo: ${subKg} kg (${subPct}%) - riserva sotto pelle`
  ) + ') Tj\n';
  s += '0.18 0.22 0.28 rg\n/F1 7.0 Tf\n1 0 0 1 48.00 274.00 Tm\n(' + sanitize(
    isDe
      ? `- Viszeral: ${visKg} kg (${visPct}%) - Fett rund um innere Organe`
      : isFr
      ? `- Visceral: ${visKg} kg (${visPct}%) - graisse autour des organes`
      : isEn
      ? `- Visceral: ${visKg} kg (${visPct}%) - fat around internal organs`
      : `- Viscerale: ${visKg} kg (${visPct}%) - grasso attorno agli organi`
  ) + ') Tj\n';
  s += '0.18 0.22 0.28 rg\n/F1 7.0 Tf\n1 0 0 1 48.00 262.00 Tm\n(' + sanitize(
    isDe
      ? `- Essenziell: ${essKg} kg (${essPct}%) - lebenswichtiges Strukturfett`
      : isFr
      ? `- Essentiel: ${essKg} kg (${essPct}%) - minimum vital cellulaire`
      : isEn
      ? `- Essential: ${essKg} kg (${essPct}%) - vital structural minimum`
      : `- Essenziale: ${essKg} kg (${essPct}%) - quota minima vitale`
  ) + ') Tj\n';

  s += '0.01 0.45 0.75 rg\n/F2 7.8 Tf\n1 0 0 1 48.00 242.00 Tm\n(' + sanitize(isDe ? 'Muskeldistrikte (Ober- / Unterkoerper):' : isFr ? 'Secteurs Musculaires (Haut / Bas):' : isEn ? 'Muscle Districts (Upper / Lower):' : 'Distretti Muscolari (Superiore / Inferiore):') + ') Tj\n';
  s += '0.15 0.20 0.25 rg\n/F1 7.5 Tf\n1 0 0 1 48.00 228.00 Tm\n(' + sanitize(
    `${isDe ? 'Oberkoerper' : isFr ? 'Haut' : isEn ? 'Upper' : 'Superiore'}: ${supKgVal ?? '-'} kg (${scoreSupVal ?? '-'}/10)   |   ${isDe ? 'Unterkoerper' : isFr ? 'Bas' : isEn ? 'Lower' : 'Inferiore'}: ${infKgVal ?? '-'} kg (${scoreInfVal ?? '-'}/10)`
  ) + ') Tj\n';
  s += '0.35 0.40 0.45 rg\n/F1 7.0 Tf\n1 0 0 1 48.00 212.00 Tm\n(' + sanitize(
    `${isDe ? 'Knochen-Typ' : isFr ? 'Ossature' : isEn ? 'Bone frame' : 'Struttura ossea'}: ${boneBioLabel} (${isDe ? 'Index' : isFr ? 'Indice' : isEn ? 'Index' : 'Indice'} ${boneIdx.toFixed(2)}, ${Number(res.ossa?.diffNormoKg || 0) >= 0 ? '+' : ''}${res.ossa?.diffNormoKg ?? 0} kg)`
  ) + ') Tj\n';

  // Contenuto Box 4: Parametri fisiologici stimati indirettamente (senza zone cardiache)
  const fis = res.fisiologia || {};
  const tbwVal = res.tbw ?? fis.tbwLitri;
  const glicVal = res.glicogeno ?? fis.glicogenoGr;
  const densVal = fis.densita ?? '-';
  const bsaVal = fis.superficieCorporeaM2 ?? (res.altezza && pesoNum ? Math.sqrt((Number(res.altezza) * pesoNum) / 3600).toFixed(1) : '-');
  const volEmVal = fis.volumeEmaticoLitri ?? (pesoNum ? (pesoNum * (isFem ? 0.078 : 0.089)).toFixed(1) : '-');
  const volPlVal = fis.volumePlasmaticoLitri ?? (volEmVal !== '-' ? (Number(volEmVal) * 0.47).toFixed(1) : '-');
  const musAcqua = fis.acquaMuscoloLitri ?? (muscKgVal ? (muscKgVal * 0.79).toFixed(1) : '-');
  const musProt = fis.proteineMuscoloGr ?? (muscKgVal ? Math.round(muscKgVal * 155) : '-');
  const musLip = fis.lipidiMuscoloGr ?? (muscKgVal ? Math.round(muscKgVal * 31) : '-');

  s += '0.35 0.42 0.50 rg\n/F1 6.8 Tf\n1 0 0 1 318.00 317.00 Tm\n(' + sanitize(isDe ? '* Indirekte Schaetzwerte aus der Koerperanalyse' : isFr ? '* Valeurs estimees indirectement selon les tissus' : isEn ? '* Indirect estimates derived from tissue model' : '* Valori stimati indirettamente dai compartimenti') + ') Tj\n';
  s += '0.15 0.22 0.30 rg\n/F1 7.6 Tf\n1 0 0 1 318.00 299.00 Tm\n(' + sanitize(`${isDe ? 'Koerperwasser (TBW, gesch.)' : isFr ? 'Eau Totale (TBW, est.)' : isEn ? 'Body Water (TBW, est.)' : 'Acqua Totale (TBW stima)'}: ${tbwVal ? tbwVal + ' L' : '-'}`) + ') Tj\n';
  s += '0.15 0.22 0.30 rg\n/F1 7.6 Tf\n1 0 0 1 318.00 284.00 Tm\n(' + sanitize(`${isDe ? 'Glykogen (geschaetzt)' : isFr ? 'Glycogene (estime)' : isEn ? 'Glycogen (estimated)' : 'Glicogeno Corporeo (stima)'}: ${glicVal ? glicVal + ' g' : '-'}`) + ') Tj\n';
  s += '0.15 0.22 0.30 rg\n/F1 7.6 Tf\n1 0 0 1 318.00 269.00 Tm\n(' + sanitize(`${isDe ? 'Koerperdichte' : isFr ? 'Densite Corp.' : isEn ? 'Body Density' : "Densita' Corporea"}: ${densVal} g/ml   |   BSA: ${bsaVal} m2`) + ') Tj\n';
  s += '0.15 0.22 0.30 rg\n/F1 7.6 Tf\n1 0 0 1 318.00 254.00 Tm\n(' + sanitize(`${isDe ? 'Blutvol.' : isFr ? 'Vol. Sang.' : isEn ? 'Blood Vol.' : 'Vol. Ematico'}: ~${volEmVal} L   |   ${isDe ? 'Plasma' : isFr ? 'Plasma' : isEn ? 'Plasma' : 'Plasm.'}: ~${volPlVal} L`) + ') Tj\n';
  s += '0.05 0.35 0.65 rg\n/F2 7.3 Tf\n1 0 0 1 318.00 232.00 Tm\n(' + sanitize(isDe ? 'Geschaetzte Muskelzusammensetzung:' : isFr ? 'Composition musculaire estimee :' : isEn ? 'Estimated Striated Muscle Content:' : 'Composizione muscolo striato (stima):') + ') Tj\n';
  s += '0.20 0.25 0.32 rg\n/F1 7.2 Tf\n1 0 0 1 318.00 218.00 Tm\n(' + sanitize(`${isDe ? 'Wasser' : isFr ? 'Eau' : isEn ? 'Water' : 'Acqua'} ~${musAcqua} L  |  ${isDe ? 'Prot.' : 'Prot.'} ~${musProt} g  |  ${isDe ? 'Lipide' : isFr ? 'Lipides' : isEn ? 'Lipids' : 'Lipidi'} ~${musLip} g`) + ') Tj\n';
  s += 'ET\n';

  // ─── RIGA 4: VALUTAZIONE CLINICA DEL NUTRIZIONISTA (y=54..186) ──────────────
  s += 'BT\n';
  s += '0.10 0.45 0.20 rg\n/F2 9 Tf\n1 0 0 1 40.00 184.00 Tm\n(' + sanitize(isDe ? '5. KOERPERZUSAMMENSETZUNG & BEWERTUNG' : isFr ? '5. EVALUATION ANTHROPOMETRIQUE' : isEn ? '5. BODY COMPOSITION ASSESSMENT' : '5. VALUTAZIONE COMPOSIZIONE CORPOREA') + ') Tj\n';
  s += 'ET\n';

  s += 'q\n0.95 0.98 0.94 rg\n40.00 54.00 515.00 124.00 re\nf\nQ\n';
  s += 'q\n0.65 0.85 0.65 RG\n0.8 w\n40.00 54.00 515.00 124.00 re\ns\nQ\n';

  const ctxPdfParts = [];
  const ctxObj = res.contesto || {};
  const idrVal = res.statoIdratazione || ctxObj.statoIdratazione || inp.statoIdratazione;
  if (idrVal && idrVal !== 'normale') {
    ctxPdfParts.push(`${isDe ? 'Hydr.' : isFr ? 'Hydrat.' : isEn ? 'Hydration' : 'Idratazione'}: ${idrVal === 'disidratato' ? (isEn ? 'Dehydrated' : 'Scarico/Disidr.') : (isEn ? 'Retention' : 'Ritenzione/Carico')}`);
  }
  const woVal = ctxObj.ultimoAllenamento || inp.ultimoAllenamento;
  if (woVal) {
    const woLbl = woVal === 'oggi' ? (isEn ? 'Today' : 'Oggi') : woVal === 'ieri' ? (isEn ? 'Yesterday' : 'Ieri') : (isEn ? 'Rest 24h+' : 'Riposo 24h+');
    ctxPdfParts.push(`${isEn ? 'Last WO' : 'Ultimo WO'}: ${woLbl}`);
  }
  const alimVal = ctxObj.statoAlimentare || inp.statoAlimentare;
  if (alimVal) {
    const alLbl = alimVal === 'digiuno' ? (isEn ? 'Fasted' : 'Digiuno') : alimVal === 'post_pasto' ? (isEn ? 'Post-meal' : 'Post-pasto') : (isEn ? 'Normal' : 'Normale');
    ctxPdfParts.push(`${isEn ? 'Fed state' : 'Stato alim.'}: ${alLbl}`);
  }
  const strVal = ctxObj.stressSonno || inp.stressSonno;
  if (strVal) {
    ctxPdfParts.push(`${isEn ? 'Sleep/Stress' : 'Sonno/Stress'}: ${strVal}/5`);
  }
  const cicVal = ctxObj.faseCiclo || inp.faseCiclo;
  if (isFem && cicVal) {
    ctxPdfParts.push(`${isEn ? 'Cycle' : 'Ciclo'}: ${cicVal}`);
  }
  const hasCtxLine = ctxPdfParts.length > 0;

  const tgtInfo = res.targetConsigliati || {};
  const hasTgtLine = Boolean(tgtInfo.fatPct && tgtInfo.pesoTargetKg);
  const tgtLineStr = hasTgtLine
    ? `${tgtInfo.isCustom ? (isEn ? 'Custom Targets' : 'Obiettivi Personalizzati') : (isEn ? 'Recommended Targets' : 'Obiettivi Consigliati')}: ${isEn ? 'Fat' : 'Grasso'} ${tgtInfo.fatPct}% | ${isEn ? 'Target Weight' : 'Peso'} ${tgtInfo.pesoTargetKg} kg (${isEn ? 'Fat' : 'Grasso'} ${Number(tgtInfo.deltaFatKg) >= 0 ? '+' : ''}${tgtInfo.deltaFatKg ?? 0} kg, ${isEn ? 'FFM/Muscle' : 'Magra/Musc.'} ${Number(tgtInfo.deltaMuscKg) >= 0 ? '+' : ''}${tgtInfo.deltaMuscKg ?? 0} kg)`
    : '';

  s += 'BT\n';
  s += '0.10 0.35 0.15 rg\n/F2 8.2 Tf\n1 0 0 1 50.00 165.00 Tm\n(' + sanitize(isDe ? 'Zusammenfassung & Ziele (kg Fett / Muskel):' : isFr ? 'Compte-rendu & Objectifs (kg graisse / muscle) :' : isEn ? 'Summary & Fat/Muscle Targets (kg):' : 'Riepilogo, Obiettivi (kg grasso / muscolo) e Valutazione:') + ') Tj\n';
  if (hasTgtLine) {
    s += '0.03 0.38 0.55 rg\n/F2 7.5 Tf\n1 0 0 1 50.00 153.50 Tm\n(' + sanitize(tgtLineStr) + ') Tj\n';
  }
  s += '0.15 0.25 0.15 rg\n/F1 7.8 Tf\n';

  const fallbackDiag = isDe
    ? 'Bewertung der Koerperzusammensetzung mittels 4-Kompartiment-Anthropometrie und Hautfaltenmessung.'
    : isFr
    ? 'Evaluation de la composition corporelle realisee par anthropometrie et plicometrie a 4 compartiments.'
    : isEn
    ? 'Body composition assessment performed via 4-compartment anthropometry and skinfold caliper analysis.'
    : 'Valutazione della composizione corporea effettuata mediante metodica antropometrica e plicometrica a 4 compartimenti.';
  const diagnosiText = formatDiagnosiClinica(res, lang) || fallbackDiag;
  const diagWords = diagnosiText.split(/\s+/);
  let curLine = '';
  let curY = hasTgtLine ? 140.50 : 151.00;
  const minDiagY = hasCtxLine ? 74.0 : 60.0;
  diagWords.forEach((w) => {
    if ((curLine + ' ' + w).trim().length > 96) {
      if (curY >= minDiagY) {
        s += `1 0 0 1 50.00 ${curY.toFixed(2)} Tm\n(${sanitize(curLine.trim())}) Tj\n`;
      }
      curY -= 10.60;
      curLine = w;
    } else {
      curLine += (curLine ? ' ' : '') + w;
    }
  });
  if (curLine.trim() && curY >= minDiagY) {
    s += `1 0 0 1 50.00 ${curY.toFixed(2)} Tm\n(${sanitize(curLine.trim())}) Tj\n`;
  }
  if (hasCtxLine) {
    s += '0.12 0.35 0.20 rg\n/F2 7.2 Tf\n1 0 0 1 50.00 61.50 Tm\n(' + sanitize(`${isEn ? 'Visit Context' : 'Contesto Visita'}: ${ctxPdfParts.join('  |  ')}`) + ') Tj\n';
  }
  s += 'ET\n';

  // FOOTER SU FONDO PAGINA
  s += 'q\n0.82 0.85 0.82 RG\n0.5 w\n40.00 46.00 m\n555.00 46.00 l\nS\nQ\n';
  s += 'BT\n';
  s += '0.32 0.65 0.05 rg\n/F2 7.5 Tf\n1 0 0 1 40.00 34.00 Tm\n(' + sanitize(isDe ? 'Telefon:' : isFr ? 'Telephone:' : isEn ? 'Phone:' : 'Cellulare:') + ') Tj\n';
  s += '0.2 0.25 0.3 rg\n/F1 7.5 Tf\n1 0 0 1 40.00 23.00 Tm\n(+39 3519246513) Tj\n';

  s += '0.32 0.65 0.05 rg\n/F2 7.5 Tf\n1 0 0 1 220.00 34.00 Tm\n(' + sanitize(isDe ? 'USt-IdNr.: 13364110018' : isFr ? 'TVA : 13364110018' : isEn ? 'VAT: 13364110018' : 'P. IVA: 13364110018') + ') Tj\n';
  s += '0.45 0.5 0.55 rg\n/F1 7.5 Tf\n1 0 0 1 220.00 23.00 Tm\n(' + sanitize(isDe ? 'B-sportlab  |  Anthropometrie-Bericht' : isFr ? 'B-sportlab  |  Rapport Anthropometrique' : isEn ? 'B-sportlab  |  Anthropometric Report' : 'B-sportlab  |  Report Antropometrico') + ') Tj\n';

  s += '0.32 0.65 0.05 rg\n/F2 7.5 Tf\n1 0 0 1 410.00 34.00 Tm\n(' + sanitize(isDe ? 'Praxen:' : isFr ? 'Adresses:' : isEn ? 'Locations:' : 'Indirizzo:') + ') Tj\n';
  s += '0.2 0.25 0.3 rg\n/F1 7 Tf\n1 0 0 1 410.00 24.00 Tm\n(Torino - Corso Moncalieri 47) Tj\n';
  s += '0.2 0.25 0.3 rg\n/F1 7 Tf\n1 0 0 1 410.00 15.00 Tm\n(Sanremo - Piazza C. Colombo 4) Tj\n';

  // LINEA COPYRIGHT B-SPORTLAB
  s += '0.45 0.5 0.55 rg\n/F1 6.5 Tf\n1 0 0 1 40.00 8.00 Tm\n(' + sanitize(isDe ? 'Copyright (c) 2026 B-sportlab - Federico Baldassarre. Alle Rechte vorbehalten.' : isFr ? 'Copyright (c) 2026 B-sportlab - Federico Baldassarre. Tous droits reserves.' : isEn ? 'Copyright (c) 2026 B-sportlab - Federico Baldassarre. All rights reserved.' : 'Copyright (c) 2026 B-sportlab di Federico Baldassarre. Tutti i diritti riservati - Fitness & Performance') + ') Tj\n';
  s += 'ET\n';

  let imgBinaryStr = '';
  if (hasLogo) {
    for (let i = 0; i < logoBytes.length; i++) {
      imgBinaryStr += String.fromCharCode(logoBytes[i]);
    }
  }

  const f1Id = 5;
  const f2Id = 6;
  const imgId = hasLogo ? 7 : null;
  const maxObjId = hasLogo ? 7 : 6;
  const resXObject = hasLogo ? ` /XObject << /Im1 ${imgId} 0 R >>` : '';

  const offsets = [];
  let pdf = '%PDF-1.4\n';

  offsets.push(pdf.length);
  pdf += '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';

  offsets.push(pdf.length);
  pdf += '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n';

  offsets.push(pdf.length);
  pdf += `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Contents 4 0 R /Resources << /Font << /F1 ${f1Id} 0 R /F2 ${f2Id} 0 R >>${resXObject} >> >>\nendobj\n`;

  offsets.push(pdf.length);
  pdf += `4 0 obj\n<< /Length ${s.length} >>\nstream\n${s}endstream\nendobj\n`;

  offsets.push(pdf.length);
  pdf += `${f1Id} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`;

  offsets.push(pdf.length);
  pdf += `${f2Id} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`;

  if (hasLogo) {
    offsets.push(pdf.length);
    pdf += `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width 120 /Height 120 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logoBytes.length} >>\nstream\n${imgBinaryStr}\nendstream\nendobj\n`;
  }

  const xOff = pdf.length;
  pdf += `xref\n0 ${maxObjId + 1}\n0000000000 65535 f \r\n`;
  offsets.forEach((o) => {
    pdf += String(o).padStart(10, '0') + ' 00000 n \r\n';
  });
  pdf += `trailer\n<< /Size ${maxObjId + 1} /Root 1 0 R >>\nstartxref\n${xOff}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }
  return bytes;
}

function sanitizePdfWinAnsi(str) {
  if (!str) return '';
  let clean = '';
  const s = String(str).replace(/[\r\n\t]+/g, ' ');
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (code === 8216 || code === 8217) clean += "'";
    else if (code === 8220 || code === 8221) clean += '"';
    else if (code === 8211 || code === 8212) clean += '-';
    else if (code === 8226) clean += '*';
    else if (code === 92) clean += '\\\\';
    else if (code === 40) clean += '\\(';
    else if (code === 41) clean += '\\)';
    else if (code === 223) clean += 'ss';
    else if (code === 224) clean += "a'";
    else if (code === 226) clean += 'a';
    else if (code === 228) clean += 'ae';
    else if (code === 231) clean += 'c';
    else if (code === 232 || code === 233) clean += "e'";
    else if (code === 234 || code === 235) clean += 'e';
    else if (code === 236) clean += "i'";
    else if (code === 238 || code === 239) clean += 'i';
    else if (code === 242) clean += "o'";
    else if (code === 244) clean += 'o';
    else if (code === 246) clean += 'oe';
    else if (code === 249) clean += "u'";
    else if (code === 251) clean += 'u';
    else if (code === 252) clean += 'ue';
    else if (code === 339) clean += 'oe';
    else if (code === 338) clean += 'OE';
    else if (code === 192) clean += "A'";
    else if (code === 196) clean += 'Ae';
    else if (code === 199) clean += 'C';
    else if (code === 200 || code === 201) clean += "E'";
    else if (code === 202 || code === 203) clean += 'E';
    else if (code === 204) clean += "I'";
    else if (code === 210) clean += "O'";
    else if (code === 214) clean += 'Oe';
    else if (code === 217) clean += "U'";
    else if (code === 220) clean += 'Ue';
    else if (code > 255 || code < 32) clean += ' ';
    else clean += s[i];
  }
  return clean;
}

function buildSinglePagePdfBytes({ contentStream, logoBytes = null, pageW = 595.28, pageH = 841.89 }) {
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);
  let imgBinaryStr = '';
  if (hasLogo) {
    for (let i = 0; i < logoBytes.length; i++) {
      imgBinaryStr += String.fromCharCode(logoBytes[i]);
    }
  }
  const f1Id = 5;
  const f2Id = 6;
  const imgId = hasLogo ? 7 : null;
  const maxObjId = hasLogo ? 7 : 6;
  const resXObject = hasLogo ? ` /XObject << /Im1 ${imgId} 0 R >>` : '';

  const offsets = [];
  let pdf = '%PDF-1.4\n';

  offsets.push(pdf.length);
  pdf += '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';

  offsets.push(pdf.length);
  pdf += '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n';

  offsets.push(pdf.length);
  pdf += `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Contents 4 0 R /Resources << /Font << /F1 ${f1Id} 0 R /F2 ${f2Id} 0 R >>${resXObject} >> >>\nendobj\n`;

  offsets.push(pdf.length);
  pdf += `4 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`;

  offsets.push(pdf.length);
  pdf += `${f1Id} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`;

  offsets.push(pdf.length);
  pdf += `${f2Id} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`;

  if (hasLogo) {
    offsets.push(pdf.length);
    pdf += `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width 120 /Height 120 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logoBytes.length} >>\nstream\n${imgBinaryStr}\nendstream\nendobj\n`;
  }

  const xOff = pdf.length;
  pdf += `xref\n0 ${maxObjId + 1}\n0000000000 65535 f \r\n`;
  offsets.forEach((o) => {
    pdf += String(o).padStart(10, '0') + ' 00000 n \r\n';
  });
  pdf += `trailer\n<< /Size ${maxObjId + 1} /Root 1 0 R >>\nstartxref\n${xOff}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }
  return bytes;
}

async function deliverPdfBytes({ pdfBytes, filename, mode = 'open' }) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof document === 'undefined') {
    const b64 = bytesToBase64(pdfBytes);
    const dataUri = `data:application/pdf;base64,${b64}`;
    try {
      await Share.share(Platform.OS === 'ios' ? { url: dataUri, title: filename } : { title: filename, message: filename, url: dataUri });
    } catch (_) {
      await Linking.openURL(dataUri);
    }
    return { url: dataUri, filename };
  }

  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  try {
    if (mode === 'open') {
      const opened = window.open(url, '_blank', 'noopener,noreferrer');
      if (!opened) {
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { if (document.body.contains(a)) document.body.removeChild(a); }, 2000);
      }
    } else {
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { if (document.body.contains(a)) document.body.removeChild(a); }, 2000);
    }
  } catch (err) {
    console.warn('Apertura/download PDF:', err);
  }
  return { url, filename };
}

export function buildDoctorClinicalPdfData({ norm, curVisit, prevVisit = null, yearAgoVisit = null }) {
  const logoBytes = decodeBase64ToBytes(BSPORTLAB_LOGO_JPG_B64);
  const hasLogo = Boolean(logoBytes && logoBytes.length > 0);
  const pageW = 595.28;
  const pageH = 841.89;
  const sanitize = sanitizePdfWinAnsi;

  const cmp = buildDoctorClinicalComparison({ curVisit, prevVisit, yearAgoVisit });
  const { cur, prev, yr, alerts = [], notes = [] } = cmp;
  if (!cur) {
    throw new Error('Dati visita attuale non disponibili per il PDF clinico.');
  }

  const anag = norm?.anagrafica || {};
  const nomeCompleto = [anag.nome, anag.cognome].filter(Boolean).join(' ') || norm?.codice || 'Paziente';
  const codiceStr = norm?.codice || '-';

  const lvMap = {
    sedentario: 'Sedentario',
    attivo_moderato: 'Attivo Moderato',
    attivo_intenso: 'Attivo Intenso',
    atleta: 'Atleta',
    attivo: 'Attivo',
  };
  const livelloStr = lvMap[cur.livelloAttivita] || cur.livelloAttivita || '-';

  const fmtVal = (val, dec = 1, unit = '') => {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return '-';
    return `${Number(val).toFixed(dec)}${unit}`;
  };
  const fmtDelta = (nowVal, oldVal, dec = 1, unit = '') => {
    if (oldVal === null || oldVal === undefined || nowVal === null || nowVal === undefined) return '-';
    const diff = Number(nowVal) - Number(oldVal);
    if (Number.isNaN(diff)) return '-';
    const sign = diff > 0 ? '+' : '';
    return `${sign}${diff.toFixed(dec)}${unit}`;
  };
  const deltaColorRgb = (nowVal, oldVal, goodDir = 'neutral', tol = 0.05) => {
    if (oldVal === null || oldVal === undefined || nowVal === null || nowVal === undefined) return '0.45 0.50 0.56';
    const diff = Number(nowVal) - Number(oldVal);
    if (Number.isNaN(diff) || Math.abs(diff) <= tol || goodDir === 'neutral') return '0.12 0.16 0.23';
    const isGood = goodDir === 'down' ? diff < 0 : diff > 0;
    return isGood ? '0.06 0.50 0.24' : '0.76 0.14 0.14';
  };

  let s = '';

  // 1. HEADER CLINICO RISERVATO (y = 776 .. 826)
  s += 'q\n0.07 0.10 0.17 rg\n34.00 776.00 527.00 50.00 re f\n';
  s += '0.96 0.62 0.04 rg\n34.00 776.00 5.00 50.00 re f\n';
  s += '0.48 0.21 0.06 rg\n463.00 785.00 88.00 32.00 re f\nQ\n';
  if (hasLogo) {
    s += 'q\n36 0 0 36 45.00 783.00 cm\n/Im1 Do\nQ\n';
  }
  const hx = hasLogo ? 89.0 : 48.0;
  s += 'BT\n';
  s += `0.99 0.99 1.00 rg\n/F2 11.2 Tf\n1 0 0 1 ${hx.toFixed(2)} 810.00 Tm\n(` + sanitize('ANALISI CLINICA COMPARATIVA - SOLO DOTTORE') + ') Tj\n';
  s += `0.80 0.85 0.92 rg\n/F1 8.0 Tf\n1 0 0 1 ${hx.toFixed(2)} 797.00 Tm\n(` + sanitize(`Paziente: ${nomeCompleto} (${codiceStr})  |  ${cur.sesso} / ${cur.eta} anni  |  Profilo: ${livelloStr}`) + ') Tj\n';
  s += `0.70 0.78 0.86 rg\n/F1 7.6 Tf\n1 0 0 1 ${hx.toFixed(2)} 785.00 Tm\n(` + sanitize(`Confronto -> Attuale: ${cur.data}   |   Prec: ${prev ? prev.data : 'N/D'}   |   -1 Anno: ${yr ? yr.data : 'N/D'}`) + ') Tj\n';
  s += '0.99 0.85 0.45 rg\n/F2 7.5 Tf\n1 0 0 1 471.00 804.00 Tm\n(RISERVATO STUDIO) Tj\n';
  s += '0.99 0.99 1.00 rg\n/F1 6.7 Tf\n1 0 0 1 473.00 792.50 Tm\n(NON PER PAZIENTE) Tj\n';
  s += 'ET\n';

  // 2. TABELLA 1: COMPARTIMENTI & METABOLISMO (y = 602 .. 768)
  s += 'BT\n0.07 0.10 0.17 rg\n/F2 9.0 Tf\n1 0 0 1 34.00 759.50 Tm\n(' + sanitize('1. EVOLUZIONE COMPARTIMENTI CORPOREI E METABOLISMO') + ') Tj\nET\n';
  s += 'q\n0.92 0.94 0.97 rg\n34.00 740.00 527.00 14.50 re f\nQ\n';
  s += 'BT\n0.18 0.23 0.31 rg\n/F2 7.4 Tf\n';
  s += '1 0 0 1 39.00 744.50 Tm\n(Parametro) Tj\n';
  s += `1 0 0 1 196.00 744.50 Tm\n(` + sanitize(`-1 Anno (${yr ? yr.data : '-'})`) + ') Tj\n';
  s += `1 0 0 1 286.00 744.50 Tm\n(` + sanitize(`Prec. (${prev ? prev.data : '-'})`) + ') Tj\n';
  s += `1 0 0 1 373.00 744.50 Tm\n(` + sanitize(`Attuale (${cur.data})`) + ') Tj\n';
  s += '1 0 0 1 449.00 744.50 Tm\n(Delta Prec.) Tj\n';
  s += '1 0 0 1 508.00 744.50 Tm\n(Delta 1A) Tj\n';
  s += 'ET\n';

  const compRows = [
    { label: 'Peso Totale (kg)', yv: yr ? fmtVal(yr.peso, 1) : '-', pv: prev ? fmtVal(prev.peso, 1) : '-', cv: fmtVal(cur.peso, 1), dPrev: fmtDelta(cur.peso, prev?.peso, 1), dYr: fmtDelta(cur.peso, yr?.peso, 1), cP: deltaColorRgb(cur.peso, prev?.peso, 'neutral'), cY: deltaColorRgb(cur.peso, yr?.peso, 'neutral') },
    { label: 'Massa Grassa (%)', yv: yr ? fmtVal(yr.fatPct, 2, '%') : '-', pv: prev ? fmtVal(prev.fatPct, 2, '%') : '-', cv: fmtVal(cur.fatPct, 2, '%'), dPrev: fmtDelta(cur.fatPct, prev?.fatPct, 2, '%'), dYr: fmtDelta(cur.fatPct, yr?.fatPct, 2, '%'), cP: deltaColorRgb(cur.fatPct, prev?.fatPct, 'down', 0.1), cY: deltaColorRgb(cur.fatPct, yr?.fatPct, 'down', 0.1) },
    { label: 'Massa Grassa (kg)', yv: yr ? fmtVal(yr.fatKg, 2) : '-', pv: prev ? fmtVal(prev.fatKg, 2) : '-', cv: fmtVal(cur.fatKg, 2), dPrev: fmtDelta(cur.fatKg, prev?.fatKg, 2), dYr: fmtDelta(cur.fatKg, yr?.fatKg, 2), cP: deltaColorRgb(cur.fatKg, prev?.fatKg, 'down', 0.1), cY: deltaColorRgb(cur.fatKg, yr?.fatKg, 'down', 0.1) },
    { label: 'Massa Muscolare Totale (kg)', yv: yr ? fmtVal(yr.muscKg, 2) : '-', pv: prev ? fmtVal(prev.muscKg, 2) : '-', cv: fmtVal(cur.muscKg, 2), dPrev: fmtDelta(cur.muscKg, prev?.muscKg, 2), dYr: fmtDelta(cur.muscKg, yr?.muscKg, 2), cP: deltaColorRgb(cur.muscKg, prev?.muscKg, 'up', 0.1), cY: deltaColorRgb(cur.muscKg, yr?.muscKg, 'up', 0.1) },
    { label: 'Muscolo / Massa Magra FFM (%)', yv: yr ? fmtVal(yr.muscFfmPct, 1, '%') : '-', pv: prev ? fmtVal(prev.muscFfmPct, 1, '%') : '-', cv: fmtVal(cur.muscFfmPct, 1, '%'), dPrev: fmtDelta(cur.muscFfmPct, prev?.muscFfmPct, 1, '%'), dYr: fmtDelta(cur.muscFfmPct, yr?.muscFfmPct, 1, '%'), cP: deltaColorRgb(cur.muscFfmPct, prev?.muscFfmPct, 'up', 0.2), cY: deltaColorRgb(cur.muscFfmPct, yr?.muscFfmPct, 'up', 0.2) },
    { label: 'Muscolo Distretto Superiore (kg)', yv: yr ? fmtVal(yr.supKg, 2) : '-', pv: prev ? fmtVal(prev.supKg, 2) : '-', cv: fmtVal(cur.supKg, 2), dPrev: fmtDelta(cur.supKg, prev?.supKg, 2), dYr: fmtDelta(cur.supKg, yr?.supKg, 2), cP: deltaColorRgb(cur.supKg, prev?.supKg, 'up', 0.1), cY: deltaColorRgb(cur.supKg, yr?.supKg, 'up', 0.1) },
    { label: 'Muscolo Distretto Inferiore (kg)', yv: yr ? fmtVal(yr.infKg, 2) : '-', pv: prev ? fmtVal(prev.infKg, 2) : '-', cv: fmtVal(cur.infKg, 2), dPrev: fmtDelta(cur.infKg, prev?.infKg, 2), dYr: fmtDelta(cur.infKg, yr?.infKg, 2), cP: deltaColorRgb(cur.infKg, prev?.infKg, 'up', 0.1), cY: deltaColorRgb(cur.infKg, yr?.infKg, 'up', 0.1) },
    { label: 'Massa Ossea (kg)', yv: yr ? fmtVal(yr.ossaKg, 2) : '-', pv: prev ? fmtVal(prev.ossaKg, 2) : '-', cv: fmtVal(cur.ossaKg, 2), dPrev: fmtDelta(cur.ossaKg, prev?.ossaKg, 2), dYr: fmtDelta(cur.ossaKg, yr?.ossaKg, 2), cP: '0.25 0.30 0.38', cY: '0.25 0.30 0.38' },
    { label: 'Altro / Fluidi (kg / % peso)', yv: yr ? `${fmtVal(yr.altroKg, 2)} (${fmtVal(yr.altroPct, 1)}%)` : '-', pv: prev ? `${fmtVal(prev.altroKg, 2)} (${fmtVal(prev.altroPct, 1)}%)` : '-', cv: `${fmtVal(cur.altroKg, 2)} (${fmtVal(cur.altroPct, 1)}%)`, dPrev: fmtDelta(cur.altroKg, prev?.altroKg, 2), dYr: fmtDelta(cur.altroKg, yr?.altroKg, 2), cP: '0.18 0.24 0.32', cY: '0.18 0.24 0.32' },
    { label: 'BMR FITcompX / HB (kcal)', yv: yr ? `${yr.bmrFit} / ${yr.bmrHb}` : '-', pv: prev ? `${prev.bmrFit} / ${prev.bmrHb}` : '-', cv: `${cur.bmrFit} / ${cur.bmrHb}`, dPrev: fmtDelta(cur.bmrFit, prev?.bmrFit, 0), dYr: fmtDelta(cur.bmrFit, yr?.bmrFit, 0), cP: '0.18 0.24 0.32', cY: '0.18 0.24 0.32' },
  ];

  compRows.forEach((row, idx) => {
    const ry = 728.0 - idx * 12.8;
    if (idx % 2 === 1) {
      s += `q\n0.97 0.98 0.99 rg\n34.00 ${(ry - 3.2).toFixed(2)} 527.00 12.40 re f\nQ\n`;
    }
    s += 'BT\n';
    s += `0.12 0.16 0.23 rg\n/F1 7.5 Tf\n1 0 0 1 39.00 ${ry.toFixed(2)} Tm\n(` + sanitize(row.label) + ') Tj\n';
    s += `0.35 0.40 0.47 rg\n/F1 7.5 Tf\n1 0 0 1 196.00 ${ry.toFixed(2)} Tm\n(` + sanitize(row.yv) + ') Tj\n';
    s += `0.35 0.40 0.47 rg\n/F1 7.5 Tf\n1 0 0 1 286.00 ${ry.toFixed(2)} Tm\n(` + sanitize(row.pv) + ') Tj\n';
    s += `0.07 0.10 0.17 rg\n/F2 7.5 Tf\n1 0 0 1 373.00 ${ry.toFixed(2)} Tm\n(` + sanitize(row.cv) + ') Tj\n';
    s += `${row.cP} rg\n/F2 7.5 Tf\n1 0 0 1 449.00 ${ry.toFixed(2)} Tm\n(` + sanitize(row.dPrev) + ') Tj\n';
    s += `${row.cY} rg\n/F2 7.5 Tf\n1 0 0 1 508.00 ${ry.toFixed(2)} Tm\n(` + sanitize(row.dYr) + ') Tj\n';
    s += 'ET\n';
  });
  s += 'q\n0.82 0.86 0.90 RG\n0.5 w\n34.00 607.00 m\n561.00 607.00 l\nS\nQ\n';

  // 3. TABELLE AFFIANCATE: PLICHE (SX) & CIRCONFERENZE + REPERE + DIAMETRI (DX) (y = 436 .. 598)
  s += 'BT\n0.07 0.10 0.17 rg\n/F2 8.7 Tf\n1 0 0 1 34.00 591.00 Tm\n(2A. PLICOMETRIA 6 PUNTI (mm)) Tj\n';
  s += '1 0 0 1 304.00 591.00 Tm\n(2B. CIRCONFERENZE (cm) & REPERE) Tj\nET\n';

  // Header barre SX e DX
  s += 'q\n0.92 0.94 0.97 rg\n34.00 573.00 260.00 13.50 re f\n304.00 573.00 257.00 13.50 re f\nQ\n';
  s += 'BT\n0.18 0.23 0.31 rg\n/F2 7.0 Tf\n';
  s += '1 0 0 1 38.00 577.20 Tm\n(Sede) Tj\n1 0 0 1 114.00 577.20 Tm\n(-1A) Tj\n1 0 0 1 149.00 577.20 Tm\n(Prec) Tj\n1 0 0 1 184.00 577.20 Tm\n(Att.) Tj\n1 0 0 1 219.00 577.20 Tm\n(dPrec) Tj\n1 0 0 1 256.00 577.20 Tm\n(d1A) Tj\n';
  s += '1 0 0 1 308.00 577.20 Tm\n(Sede) Tj\n1 0 0 1 386.00 577.20 Tm\n(-1A) Tj\n1 0 0 1 421.00 577.20 Tm\n(Prec) Tj\n1 0 0 1 456.00 577.20 Tm\n(Att.) Tj\n1 0 0 1 490.00 577.20 Tm\n(dPrec) Tj\n1 0 0 1 526.00 577.20 Tm\n(d1A) Tj\n';
  s += 'ET\n';

  const plRows = [
    { label: 'Tricipite', key: 'tricipite' },
    { label: 'Sottoscapolare', key: 'scapola' },
    { label: 'Torace', key: 'torace' },
    { label: 'Addominale', key: 'addominale' },
    { label: 'Sovrailiaca', key: 'iliaca' },
    { label: 'Coscia', key: 'coscia' },
    { label: 'Somma 6 Pliche', rootKey: 'sum6', bold: true },
    { label: 'Tronco (4 pl.)', rootKey: 'tronco', bold: true },
    { label: 'Arti (2 pl.)', rootKey: 'arti', bold: true },
  ];
  plRows.forEach((row, idx) => {
    const ry = 561.5 - idx * 12.6;
    const getVal = (obj) => (!obj ? null : row.rootKey ? obj[row.rootKey] : obj.pliche?.[row.key]);
    const yVal = getVal(yr);
    const pVal = getVal(prev);
    const cVal = getVal(cur);
    if (row.bold) {
      s += `q\n0.95 0.97 0.99 rg\n34.00 ${(ry - 3.0).toFixed(2)} 260.00 12.20 re f\nQ\n`;
    } else if (idx % 2 === 1) {
      s += `q\n0.98 0.99 1.00 rg\n34.00 ${(ry - 3.0).toFixed(2)} 260.00 12.20 re f\nQ\n`;
    }
    s += 'BT\n';
    s += `0.12 0.16 0.23 rg\n/${row.bold ? 'F2' : 'F1'} 7.3 Tf\n1 0 0 1 38.00 ${ry.toFixed(2)} Tm\n(` + sanitize(row.label) + ') Tj\n';
    s += `0.38 0.43 0.50 rg\n/F1 7.3 Tf\n1 0 0 1 114.00 ${ry.toFixed(2)} Tm\n(` + sanitize(yVal !== null ? fmtVal(yVal, 1) : '-') + ') Tj\n';
    s += `1 0 0 1 149.00 ${ry.toFixed(2)} Tm\n(` + sanitize(pVal !== null ? fmtVal(pVal, 1) : '-') + ') Tj\n';
    s += `0.07 0.10 0.17 rg\n/F2 7.3 Tf\n1 0 0 1 184.00 ${ry.toFixed(2)} Tm\n(` + sanitize(fmtVal(cVal, 1)) + ') Tj\n';
    s += `${deltaColorRgb(cVal, pVal, 'down', 0.2)} rg\n/F2 7.3 Tf\n1 0 0 1 219.00 ${ry.toFixed(2)} Tm\n(` + sanitize(fmtDelta(cVal, pVal, 1)) + ') Tj\n';
    s += `${deltaColorRgb(cVal, yVal, 'down', 0.2)} rg\n/F2 7.3 Tf\n1 0 0 1 256.00 ${ry.toFixed(2)} Tm\n(` + sanitize(fmtDelta(cVal, yVal, 1)) + ') Tj\n';
    s += 'ET\n';
  });

  const ciRows = [
    { label: 'Braccio', key: 'braccio', dec: 1, good: 'up' },
    { label: 'Vita', key: 'vita', dec: 1, good: 'down' },
    { label: 'Fianchi', key: 'fianchi', dec: 1, good: 'neutral' },
    { label: 'Coscia Radice', key: 'cosciaRadice', dec: 1, good: 'neutral' },
    { label: 'Coscia Mediana', key: 'cosciaMediana', dec: 1, good: 'up' },
    { label: 'WHR (Vita/Fianchi)', rootKey: 'whr', dec: 2, good: 'down', bold: true },
  ];
  ciRows.forEach((row, idx) => {
    const ry = 561.5 - idx * 12.6;
    const getVal = (obj) => (!obj ? null : row.rootKey ? obj[row.rootKey] : obj.circ?.[row.key]);
    const yVal = getVal(yr);
    const pVal = getVal(prev);
    const cVal = getVal(cur);
    if (row.bold) {
      s += `q\n0.95 0.97 0.99 rg\n304.00 ${(ry - 3.0).toFixed(2)} 257.00 12.20 re f\nQ\n`;
    } else if (idx % 2 === 1) {
      s += `q\n0.98 0.99 1.00 rg\n304.00 ${(ry - 3.0).toFixed(2)} 257.00 12.20 re f\nQ\n`;
    }
    s += 'BT\n';
    s += `0.12 0.16 0.23 rg\n/${row.bold ? 'F2' : 'F1'} 7.3 Tf\n1 0 0 1 308.00 ${ry.toFixed(2)} Tm\n(` + sanitize(row.label) + ') Tj\n';
    s += `0.38 0.43 0.50 rg\n/F1 7.3 Tf\n1 0 0 1 386.00 ${ry.toFixed(2)} Tm\n(` + sanitize(yVal !== null ? fmtVal(yVal, row.dec) : '-') + ') Tj\n';
    s += `1 0 0 1 421.00 ${ry.toFixed(2)} Tm\n(` + sanitize(pVal !== null ? fmtVal(pVal, row.dec) : '-') + ') Tj\n';
    s += `0.07 0.10 0.17 rg\n/F2 7.3 Tf\n1 0 0 1 456.00 ${ry.toFixed(2)} Tm\n(` + sanitize(fmtVal(cVal, row.dec)) + ') Tj\n';
    s += `${deltaColorRgb(cVal, pVal, row.good, 0.1)} rg\n/F2 7.3 Tf\n1 0 0 1 490.00 ${ry.toFixed(2)} Tm\n(` + sanitize(fmtDelta(cVal, pVal, row.dec)) + ') Tj\n';
    s += `${deltaColorRgb(cVal, yVal, row.good, 0.1)} rg\n/F2 7.3 Tf\n1 0 0 1 526.00 ${ry.toFixed(2)} Tm\n(` + sanitize(fmtDelta(cVal, yVal, row.dec)) + ') Tj\n';
    s += 'ET\n';
  });

  // Repere & Diametri ossei nel riquadro destro sotto le circonferenze
  s += 'q\n0.96 0.97 0.98 rg\n0.82 0.86 0.90 RG\n0.5 w\n304.00 456.00 257.00 32.00 re B\nQ\n';
  s += 'BT\n';
  s += '0.07 0.10 0.17 rg\n/F2 7.0 Tf\n1 0 0 1 309.00 477.50 Tm\n(' + sanitize(`Repere CM -> Att: ${cur.repere || '-'} | Prec: ${prev?.repere || '-'} | -1A: ${yr?.repere || '-'}`) + ') Tj\n';
  s += '0.25 0.30 0.38 rg\n/F1 7.0 Tf\n1 0 0 1 309.00 464.50 Tm\n(' + sanitize(`Diametri (cm): Polso ${fmtVal(cur.diam?.polso, 1)} | Gomito ${fmtVal(cur.diam?.gomito, 1)} | Gin. ${fmtVal(cur.diam?.ginocchio, 1)} | Cav. ${fmtVal(cur.diam?.caviglia, 1)}`) + ') Tj\n';
  s += 'ET\n';

  // 4. CONTESTO CLINICO, IDRATAZIONE & OBIETTIVI (y = 362 .. 446)
  s += 'BT\n0.07 0.10 0.17 rg\n/F2 8.7 Tf\n1 0 0 1 34.00 434.00 Tm\n(3. CONTESTO CLINICO, IDRATAZIONE & OBIETTIVI) Tj\nET\n';
  s += 'q\n0.96 0.97 0.99 rg\n0.80 0.84 0.90 RG\n0.6 w\n34.00 364.00 527.00 64.00 re B\nQ\n';
  const tgt = cur.target || {};
  const tgtType = tgt.isCustom ? 'Personalizzato' : 'Default Profilo';
  s += 'BT\n';
  s += '0.12 0.16 0.23 rg\n/F1 7.6 Tf\n1 0 0 1 42.00 415.00 Tm\n(' + sanitize(`Idratazione: ${cur.statoIdratazione || 'normale'} (Prec: ${prev?.statoIdratazione || '-'})   |   Altro/Peso: ${fmtVal(cur.altroPct, 1, '%')} (range atteso ~20-26%)`) + ') Tj\n';
  s += '1 0 0 1 42.00 402.00 Tm\n(' + sanitize(`Stress/Sonno: ${cur.stressSonno !== null && cur.stressSonno !== undefined ? `${cur.stressSonno}/5` : '-'}   |   Ultimo Allen.: ${cur.ultimoAllenamento || '-'}   |   Stato Alim.: ${cur.statoAlimentare || '-'}   |   Ciclo: ${cur.faseCiclo || '-'}`) + ') Tj\n';
  s += '0.09 0.28 0.50 rg\n/F2 7.6 Tf\n1 0 0 1 42.00 389.00 Tm\n(' + sanitize(`Obiettivo (${tgtType}): Grasso ${tgt.fatPct ?? '-'}% | Peso Target ${tgt.pesoTargetKg ?? '-'} kg | Delta Grasso ${tgt.deltaFatKg ?? '-'} kg | Delta Muscolo ${tgt.deltaMuscKg ?? '-'} kg`) + ') Tj\n';
  if (prev) {
    s += '0.38 0.43 0.50 rg\n/F1 7.2 Tf\n1 0 0 1 42.00 375.50 Tm\n(' + sanitize(`Contesto Prec. (${prev.data}): Idrat.=${prev.statoIdratazione || '-'} | Stress=${prev.stressSonno ?? '-'}/5 | Allen.=${prev.ultimoAllenamento || '-'} | Alim.=${prev.statoAlimentare || '-'}`) + ') Tj\n';
  }
  s += 'ET\n';

  // 5. SINTESI CLINICA AUTOMATICA & ALERTS TECNICI (y = 54 .. 354)
  s += 'BT\n0.07 0.10 0.17 rg\n/F2 8.7 Tf\n1 0 0 1 34.00 344.00 Tm\n(' + sanitize("4. SINTESI CLINICA AUTOMATICA & CONTROLLO QUALITA' MISURE (SOLO DOTTORE)") + ') Tj\nET\n';
  s += 'q\n0.99 0.99 0.98 rg\n0.76 0.80 0.86 RG\n0.7 w\n34.00 54.00 527.00 284.00 re B\nQ\n';

  const renderWrappedLines = (items, prefix, colorRgb, fontRef, startY, minY) => {
    let yCursor = startY;
    for (let i = 0; i < items.length; i++) {
      if (yCursor < minY) break;
      const fullTxt = `${prefix}${items[i]}`;
      const words = fullTxt.split(/\s+/);
      let line = '';
      for (let wIdx = 0; wIdx < words.length; wIdx++) {
        const word = words[wIdx];
        if ((line + ' ' + word).trim().length > 106) {
          if (yCursor >= minY) {
            s += `BT\n${colorRgb} rg\n${fontRef} 7.6 Tf\n1 0 0 1 42.00 ${yCursor.toFixed(2)} Tm\n(` + sanitize(line.trim()) + ') Tj\nET\n';
          }
          yCursor -= 10.6;
          line = '  ' + word;
        } else {
          line += (line ? ' ' : '') + word;
        }
      }
      if (line.trim() && yCursor >= minY) {
        s += `BT\n${colorRgb} rg\n${fontRef} 7.6 Tf\n1 0 0 1 42.00 ${yCursor.toFixed(2)} Tm\n(` + sanitize(line.trim()) + ') Tj\nET\n';
        yCursor -= 12.6;
      }
    }
    return yCursor;
  };

  let curClinY = 324.0;
  if (alerts.length > 0) {
    s += 'BT\n0.72 0.14 0.14 rg\n/F2 7.8 Tf\n1 0 0 1 42.00 326.00 Tm\n(ALERT TECNICI / QUALITA RILEVAZIONI:) Tj\nET\n';
    curClinY = renderWrappedLines(alerts, '[!] ', '0.68 0.14 0.14', '/F2', 313.5, 64.0);
    curClinY -= 2.0;
  }

  if (notes.length > 0 && curClinY >= 78.0) {
    if (alerts.length > 0) {
      s += `q\n0.84 0.87 0.91 RG\n0.5 w\n42.00 ${(curClinY + 5.0).toFixed(2)} m\n553.00 ${(curClinY + 5.0).toFixed(2)} l\nS\nQ\n`;
      curClinY -= 6.0;
    }
    s += `BT\n0.07 0.18 0.36 rg\n/F2 7.8 Tf\n1 0 0 1 42.00 ${curClinY.toFixed(2)} Tm\n(ANALISI EVOLUZIONE CLINICA:) Tj\nET\n`;
    curClinY = renderWrappedLines(notes, '> ', '0.12 0.16 0.23', '/F1', curClinY - 12.0, 62.0);
  } else if (alerts.length === 0 && notes.length === 0) {
    s += 'BT\n0.30 0.36 0.44 rg\n/F1 8.0 Tf\n1 0 0 1 42.00 318.00 Tm\n(' + sanitize('Prima visita disponibile: nessun confronto precedente o annuale ancora registrato in archivio.') + ') Tj\nET\n';
  }

  // 6. FOOTER RISERVATO STUDIO
  s += 'q\n0.82 0.85 0.89 RG\n0.5 w\n34.00 40.00 m\n561.00 40.00 l\nS\nQ\n';
  s += 'BT\n';
  s += '0.45 0.50 0.56 rg\n/F2 7.2 Tf\n1 0 0 1 34.00 28.00 Tm\n(' + sanitize('B-sportlab Studio  |  Referto Clinico Riservato al Professionista (Solo Uso Interno)') + ') Tj\n';
  s += '0.50 0.55 0.62 rg\n/F1 6.8 Tf\n1 0 0 1 34.00 17.50 Tm\n(' + sanitize('Non consegnare o mostrare direttamente al paziente senza contestualizzazione clinica.') + ') Tj\n';
  s += 'ET\n';

  return buildSinglePagePdfBytes({ contentStream: s, logoBytes, pageW, pageH });
}

export async function openDoctorClinicalPdf({ norm, curVisit, prevVisit = null, yearAgoVisit = null, mode = 'open' } = {}) {
  if (!curVisit || !curVisit.risultati?.grasso) {
    throw new Error('Dati della visita attuale non disponibili.');
  }
  const pdfBytes = buildDoctorClinicalPdfData({ norm, curVisit, prevVisit, yearAgoVisit });
  const filename = `Clinico_Riservato_${(norm?.codice || 'Bsportlab').replace(/[^a-zA-Z0-9_-]/g, '_')}_${String(curVisit.data || 'visita').split('/').join('-')}.pdf`;
  return deliverPdfBytes({ pdfBytes, filename, mode });
}

// ─── TAB COMPOSIZIONE CORPOREA (MODELLO FITCOMPX) ───────────────────────────
export async function openAntropoReportPdf({ norm, visit, lang = 'it', mode = 'open' } = {}) {
  const res = visit?.risultati || {};
  if (!visit || !res.grasso) {
    throw new Error(lang === 'de' ? 'Keine Messdaten verfügbar.' : lang === 'fr' ? 'Aucune mesure disponible.' : lang === 'en' ? 'No visit data available.' : 'Dati della visita non disponibili.');
  }
  const pdfBytes = buildAntropoPdfData({ norm, visit, lang });
  const filename = `Report_Antropometria_${(norm?.codice || 'Bsportlab').replace(/[^a-zA-Z0-9_-]/g, '_')}_${String(visit.data || 'checkin').split('/').join('-')}.pdf`;
  return deliverPdfBytes({ pdfBytes, filename, mode });
}

export function AntropoReportDetails({ visit, res, lang = 'it', showMeasurements = true }) {
  if (!res || !res.grasso) return null;
  const isEn = lang === 'en';
  const isFr = lang === 'fr';
  const isDe = lang === 'de';
  const inp = visit?.input || {};
  const mis = visit?.misure || {};
  const pesoNum = Number(res.peso || inp.peso) || 70;
  const etaNum = Number(res.eta || inp.eta) || 30;
  const isFem = String(res.sesso || inp.sesso || 'M').toUpperCase() === 'F';
  const fatPctVal = Number(res.grasso?.pct) || 0;
  const fatKgVal = Number(res.grasso?.kg) || Number(((pesoNum * fatPctVal) / 100).toFixed(2));
  const subFatRatioFb = Math.max(0.25, Math.min(0.60, 0.58 - (0.004 * etaNum)));
  const subPct = Number(res.grasso?.sottocutaneo) || Number((fatPctVal * subFatRatioFb).toFixed(2));
  const visPct = Number(res.grasso?.viscerale) || Number(Math.max(0, fatPctVal - subPct).toFixed(2));
  const essPct = Number(res.grasso?.essenziale) || (isFem ? 8.0 : 5.0);
  const subKg = Number(res.grasso?.sottocutaneoKg) || Number((fatKgVal * subFatRatioFb).toFixed(2));
  const visKg = Number(res.grasso?.visceraleKg) || Number(Math.max(0, fatKgVal - subKg).toFixed(2));
  const essKg = Number(res.grasso?.essenzialeKg) || Number(((pesoNum * essPct) / 100).toFixed(2));
  const muscKgVal = Number(res.muscolo?.kg) || 0;
  const supKgVal = res.muscolo?.superioreKg ?? res.distretti?.braccio?.muscolo_kg;
  const infKgVal = res.muscolo?.inferioreKg ?? res.distretti?.coscia?.muscolo_kg;
  const scoreSupVal = res.muscolo?.superioreScore ?? res.muscolo?.scoreSup;
  const scoreInfVal = res.muscolo?.inferioreScore ?? res.muscolo?.scoreInf;
  const boneIdx = Number(res.ossa?.indice ?? 0);
  const boneBio = String(res.ossa?.biotipo || 'NORMOLINEA').toUpperCase();
  const boneBioLabel = isDe
    ? (boneBio === 'ROBUSTA' ? 'Kräftig' : boneBio === 'LONGILINEA' ? 'Schlank' : 'Normolinear')
    : isFr
    ? (boneBio === 'ROBUSTA' ? 'Robuste' : boneBio === 'LONGILINEA' ? 'Longiligne' : 'Normoligne')
    : isEn
    ? (boneBio === 'ROBUSTA' ? 'Robust' : boneBio === 'LONGILINEA' ? 'Slender' : 'Balanced')
    : (boneBio === 'ROBUSTA' ? 'Robusta' : boneBio === 'LONGILINEA' ? 'Longilinea' : 'Normolinea');

  const whrVal = typeof res.whr === 'object' && res.whr !== null ? res.whr.valore : res.whr;
  const whrNote = typeof res.whr === 'object' && res.whr !== null ? (res.whr.rischio || res.whr.biotipo) : res.whr_valutazione;

  const pliche = {
    tricipite: mis.pliche?.tricipite ?? inp.tricipite ?? res.pliche?.tricipite,
    scapola: mis.pliche?.sottoscapola ?? mis.pliche?.scapola ?? inp.scapola ?? inp.sottoscapola ?? res.pliche?.scapola,
    torace: mis.pliche?.torace ?? inp.torace ?? res.pliche?.torace,
    addominale: mis.pliche?.addominale ?? inp.addominale ?? res.pliche?.addominale,
    iliaca: mis.pliche?.iliaca ?? inp.iliaca ?? res.pliche?.iliaca,
    coscia: mis.pliche?.coscia ?? inp.coscia ?? res.pliche?.coscia,
  };
  const circSrc = res.circ || res.circonferenze || {};
  const circ = {
    braccio: mis.circonferenze?.braccio ?? inp.braccio ?? circSrc.braccio,
    vita: mis.circonferenze?.vita ?? inp.vita ?? circSrc.vita,
    fianchi: mis.circonferenze?.fianchi ?? inp.fianchi ?? circSrc.fianchi,
    coscia_radice: mis.circonferenze?.coscia_radice ?? mis.circonferenze?.cosciaRadice ?? inp.cosciaRadice ?? inp.coscia_radice ?? circSrc.cosciaRadice ?? circSrc.coscia_radice,
    coscia_mediana: mis.circonferenze?.coscia_mediana ?? mis.circonferenze?.cosciaMediana ?? inp.cosciaMediana ?? inp.coscia_mediana ?? circSrc.cosciaMediana ?? circSrc.coscia_mediana,
  };
  const diamSrc = res.diam || res.diametri || {};
  const diam = {
    polso: mis.diametri?.polso ?? inp.polso ?? diamSrc.polso,
    gomito: mis.diametri?.gomito ?? inp.gomito ?? diamSrc.gomito,
    ginocchio: mis.diametri?.ginocchio ?? inp.ginocchio ?? diamSrc.ginocchio,
    caviglia: mis.diametri?.caviglia ?? inp.caviglia ?? diamSrc.caviglia,
  };
  const skinfoldBars = [
    [isDe ? 'Trizeps' : isFr ? 'Triceps' : isEn ? 'Triceps' : 'Tricipite', parseFloat(String(pliche.tricipite || 0).replace(',', '.')) || 0],
    [isDe ? 'Schulterblatt' : isFr ? 'Scapula' : isEn ? 'Subscapular' : 'Scapola', parseFloat(String(pliche.scapola || 0).replace(',', '.')) || 0],
    [isDe ? 'Brust' : isFr ? 'Thorax' : isEn ? 'Chest' : 'Torace', parseFloat(String(pliche.torace || 0).replace(',', '.')) || 0],
    [isDe ? 'Bauch' : isFr ? 'Abdominal' : isEn ? 'Abdominal' : 'Addominale', parseFloat(String(pliche.addominale || 0).replace(',', '.')) || 0],
    [isDe ? 'Hüfte' : isFr ? 'Iliaque' : isEn ? 'Suprailiac' : 'Iliaca', parseFloat(String(pliche.iliaca || 0).replace(',', '.')) || 0],
    [isDe ? 'Oberschenkel' : isFr ? 'Cuisse' : isEn ? 'Thigh' : 'Coscia', parseFloat(String(pliche.coscia || 0).replace(',', '.')) || 0],
  ];
  const sfRef = isFem ? 14 : 10;
  const sum6Ui = skinfoldBars.reduce((acc, [, mm]) => acc + (Number(mm) || 0), 0);
  const sommaPlicheUi = sum6Ui > 0 ? Number(sum6Ui.toFixed(1)) : (res.sommaPliche ?? res.pliche?.sommaPliche);
  const sfMaxMm = Math.max(25, ...skinfoldBars.map((b) => Math.ceil(b[1] / 5) * 5));

  const fis = res.fisiologia || {};
  const tbwVal = res.tbw ?? fis.tbwLitri;
  const glicVal = res.glicogeno ?? fis.glicogenoGr;
  const densVal = fis.densita ?? '-';
  const bsaVal = fis.superficieCorporeaM2 ?? (res.altezza && pesoNum ? Math.sqrt((Number(res.altezza) * pesoNum) / 3600).toFixed(1) : '-');
  const volEmVal = fis.volumeEmaticoLitri ?? (pesoNum ? (pesoNum * (isFem ? 0.078 : 0.089)).toFixed(1) : '-');
  const volPlVal = fis.volumePlasmaticoLitri ?? (volEmVal !== '-' ? (Number(volEmVal) * 0.47).toFixed(1) : '-');
  const musAcqua = fis.acquaMuscoloLitri ?? (muscKgVal ? (muscKgVal * 0.79).toFixed(1) : '-');
  const musProt = fis.proteineMuscoloGr ?? (muscKgVal ? Math.round(muscKgVal * 155) : '-');
  const musLip = fis.lipidiMuscoloGr ?? (muscKgVal ? Math.round(muscKgVal * 31) : '-');

  const renderScaleRow = (label, val, minV, maxV, okMin, okMax, valLabel, labelsRow) => {
    const pctPos = Math.max(0, Math.min(100, (((Number(val) ?? minV) - minV) / (maxV - minV)) * 100));
    const okLeft = Math.max(0, ((Math.max(minV, okMin) - minV) / (maxV - minV)) * 100);
    const okWidth = Math.max(2, ((Math.min(maxV, okMax) - Math.max(minV, okMin)) / (maxV - minV)) * 100);
    return (
      <View style={{ marginBottom: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 }}>
          <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#334155' }}>{label}</Text>
          <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#0F172A' }}>{valLabel}</Text>
        </View>
        <View style={{ height: 10, backgroundColor: '#E2E8F0', borderRadius: 5, position: 'relative', overflow: 'visible' }}>
          <View style={{ position: 'absolute', left: `${okLeft}%`, width: `${okWidth}%`, top: 0, bottom: 0, backgroundColor: '#86EFAC', borderRadius: 4 }} />
          <View style={{ position: 'absolute', left: `${pctPos}%`, marginLeft: -3, top: -2, width: 6, height: 14, borderRadius: 3, backgroundColor: '#1E3A8A' }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 }}>
          <Text style={{ fontSize: 10, color: '#64748B' }}>{labelsRow[0]}</Text>
          {labelsRow[1] ? <Text style={{ fontSize: 10, fontWeight: '700', color: '#15803D' }}>{labelsRow[1]}</Text> : null}
          <Text style={{ fontSize: 10, color: '#64748B' }}>{labelsRow[2]}</Text>
        </View>
      </View>
    );
  };

  return (
    <View style={{ gap: 10, marginTop: 12 }}>
      {/* Distretti Muscolari + Suddivisione Grasso */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <View style={{ flex: 1, minWidth: 220, backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#BAE6FD', borderRadius: 10, padding: 10 }}>
          <Text style={{ fontSize: 12, fontWeight: '800', color: '#0369A1', marginBottom: 4 }}>
            💪 {isDe ? 'Muskeldistrikte (Ober- / Unterkörper)' : isFr ? 'Secteurs Musculaires (Haut / Bas)' : isEn ? 'Muscle Districts (Upper / Lower)' : 'Distretti Muscolari (Superiore / Inferiore)'}
          </Text>
          <Text style={{ fontSize: 12, color: '#0F172A', fontWeight: '700' }}>
            • {isDe ? 'Oberkörper' : isFr ? 'Haut du corps' : isEn ? 'Upper body' : 'Distretto Superiore'}: {supKgVal ?? '-'} kg ({scoreSupVal ?? '-'}/10)
          </Text>
          <Text style={{ fontSize: 12, color: '#0F172A', fontWeight: '700', marginTop: 2 }}>
            • {isDe ? 'Unterkörper' : isFr ? 'Bas du corps' : isEn ? 'Lower body' : 'Distretto Inferiore'}: {infKgVal ?? '-'} kg ({scoreInfVal ?? '-'}/10)
          </Text>
          <Text style={{ fontSize: 11, color: '#0284C7', marginTop: 4 }}>
            {isDe ? 'Muskelanteil FFM' : isFr ? 'Muscle sur FFM' : isEn ? 'Muscle of FFM' : 'Muscolo su massa magra (FFM)'}: {res.muscolo?.suMassaMagraPct ?? res.muscolo?.pct_ffm ?? '-'}% • WHR: {whrVal || '-'}{whrNote ? ` (${whrNote})` : ''}
          </Text>
        </View>

        <View style={{ flex: 1, minWidth: 220, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 10, padding: 10 }}>
          <Text style={{ fontSize: 12, fontWeight: '800', color: '#1E40AF', marginBottom: 4 }}>
            ⚪ {isDe ? 'Körperfett-Aufteilung (mit Erklärung)' : isFr ? 'Répartition Masse Grasse (explications)' : isEn ? 'Fat Mass Breakdown (explained)' : 'Suddivisione Grasso Corporeo'}
          </Text>
          <Text style={{ fontSize: 11.5, color: '#1E293B', lineHeight: 16 }}>
            • <Text style={{ fontWeight: '700' }}>{isDe ? 'Subkutan' : isFr ? 'Sous-cutané' : isEn ? 'Subcutaneous' : 'Sottocutaneo'}:</Text> {subKg} kg ({subPct}%) — {isDe ? 'Energiereserve unter der Haut' : isFr ? 'réserve sous la peau' : isEn ? 'energy reserve under skin' : 'riserva energetica sotto pelle'}
          </Text>
          <Text style={{ fontSize: 11.5, color: '#1E293B', lineHeight: 16, marginTop: 2 }}>
            • <Text style={{ fontWeight: '700' }}>{isDe ? 'Viszeral' : isFr ? 'Viscéral' : isEn ? 'Visceral' : 'Viscerale'}:</Text> {visKg} kg ({visPct}%) — {isDe ? 'Fett um innere Organe' : isFr ? 'autour des organes internes' : isEn ? 'around internal organs' : 'grasso attorno agli organi interni'}
          </Text>
          <Text style={{ fontSize: 11.5, color: '#1E293B', lineHeight: 16, marginTop: 2 }}>
            • <Text style={{ fontWeight: '700' }}>{isDe ? 'Essenziell' : isFr ? 'Essentiel' : isEn ? 'Essential' : 'Essenziale'}:</Text> {essKg} kg ({essPct}%) — {isDe ? 'lebenswichtiges Strukturfett' : isFr ? 'minimum vital cellulaire' : isEn ? 'vital structural minimum' : 'quota minima vitale cellulare'}
          </Text>
        </View>
      </View>

      {/* Grafico Struttura Ossea + Scale BMI & Grasso % */}
      <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, padding: 10 }}>
        <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A', marginBottom: 8 }}>
          🦴 {isDe ? 'Knochenbau, BMI & Körperfett-Skalen' : isFr ? 'Ossature, IMC & Échelles de Graisse' : isEn ? 'Bone Frame, BMI & Body Fat Scales' : 'Struttura Ossea, BMI & Grasso %'}
        </Text>
        {renderScaleRow(
          isDe ? 'Struktur / Knochenbau' : isFr ? 'Ossature' : isEn ? 'Bone Frame' : 'Struttura Ossea',
          boneIdx,
          -5,
          5,
          -1.2,
          1.2,
          `${boneBioLabel} (${boneIdx.toFixed(2)}, ${Number(res.ossa?.diffNormoKg || 0) >= 0 ? '+' : ''}${res.ossa?.diffNormoKg ?? 0} kg)`,
          isDe ? ['Kräftig (-5)', 'Normo', 'Schlank (+5)'] : isFr ? ['Robuste (-5)', 'Normo', 'Longil. (+5)'] : isEn ? ['Robust (-5)', 'Balanced', 'Slender (+5)'] : ['Robusta (-5)', 'Normolinea', 'Longilinea (+5)']
        )}
        {renderScaleRow('BMI (kg/m²)', res.bmi, 10, 45, 18.5, 24.9, `${res.bmi || '-'}`, ['10', '18.5–24.9', '45'])}
        {renderScaleRow(isDe ? 'Körperfett %' : isFr ? 'Graisse %' : isEn ? 'Body Fat %' : 'Grasso %', res.grasso?.pct, 5, 45, isFem ? 16 : 8, isFem ? 25 : 18, `${res.grasso?.pct ?? '-'}%`, ['5%', isFem ? '16–25%' : '8–18%', '45%'])}
      </View>

      {/* Distribuzione Grasso Sottocutaneo (6 Pliche) + Misure */}
      {showMeasurements ? (
        <View style={{ backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, padding: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#0369A1' }}>
              📏 {isDe ? 'Unterhautfettverteilung (6 Hautfalten)' : isFr ? 'Répartition Graisse Sous-cutanée (6 Plis)' : isEn ? 'Subcutaneous Fat Distribution (6 Skinfolds)' : 'Distribuzione Grasso Sottocutaneo (6 Pliche)'}
            </Text>
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#0F172A' }}>
              {isDe ? 'Summe' : isFr ? 'Somme' : isEn ? 'Sum' : 'Somma'}: {sommaPlicheUi ?? '-'} mm
            </Text>
          </View>
          {skinfoldBars.map(([lbl, mm]) => {
            const wPct = Math.min(100, Math.max(4, (mm / sfMaxMm) * 100));
            const isHigh = mm > sfRef * 1.4;
            return (
              <View key={lbl} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <Text style={{ width: 82, fontSize: 11, color: '#334155', fontWeight: '600' }}>{lbl}</Text>
                <View style={{ flex: 1, height: 8, backgroundColor: '#F1F5F9', borderRadius: 4, overflow: 'hidden' }}>
                  {mm > 0 ? <View style={{ width: `${wPct}%`, height: '100%', backgroundColor: isHigh ? '#EA580C' : '#16A34A', borderRadius: 4 }} /> : null}
                </View>
                <Text style={{ width: 48, textAlign: 'right', fontSize: 11, fontWeight: '700', color: '#0F172A' }}>{mm > 0 ? `${mm.toFixed(1)} mm` : '-'}</Text>
              </View>
            );
          })}
          <Text style={{ fontSize: 10.5, color: '#64748B', marginTop: 6 }}>
            {isDe ? 'Umfänge (cm):' : isFr ? 'Circonférences (cm) :' : isEn ? 'Circumferences (cm):' : 'Circonferenze (cm):'} {isDe ? 'Arm' : isFr ? 'Bras' : isEn ? 'Arm' : 'Braccio'} {circ.braccio ?? '-'} • {isDe ? 'Taille' : isFr ? 'Taille' : isEn ? 'Waist' : 'Vita'} {circ.vita ?? '-'} • {isDe ? 'Hüfte' : isFr ? 'Hanches' : isEn ? 'Hips' : 'Fianchi'} {circ.fianchi ?? '-'} • {isDe ? 'Obersch.' : isFr ? 'Cuisse' : isEn ? 'Thigh' : 'Coscia'} {circ.coscia_radice ?? '-'}/{circ.coscia_mediana ?? '-'}
          </Text>
          <Text style={{ fontSize: 10.5, color: '#64748B', marginTop: 2 }}>
            {isDe ? 'Knochenbreiten (cm):' : isFr ? 'Diamètres osseux (cm) :' : isEn ? 'Bone breadths (cm):' : 'Diametri ossei (cm):'} {isDe ? 'Handgel.' : isFr ? 'Poignet' : isEn ? 'Wrist' : 'Polso'} {diam.polso ?? '-'} • {isDe ? 'Ellbogen' : isFr ? 'Coude' : isEn ? 'Elbow' : 'Gomito'} {diam.gomito ?? '-'} • {isDe ? 'Knie' : isFr ? 'Genou' : isEn ? 'Knee' : 'Ginocchio'} {diam.ginocchio ?? '-'} • {isDe ? 'Knöchel' : isFr ? 'Cheville' : isEn ? 'Ankle' : 'Caviglia'} {diam.caviglia ?? '-'}
          </Text>
        </View>
      ) : null}

      {/* Riquadro Separato Parametri Fisiologici (Stime Indirette) - Senza Zone Cardiache */}
      <View style={{ backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#7DD3FC', borderRadius: 10, padding: 10 }}>
        <Text style={{ fontSize: 12, fontWeight: '800', color: '#0369A1' }}>
          🧪 {isDe ? 'Physiologische Parameter (Indirekte Schätzungen)' : isFr ? 'Paramètres Physiologiques (Estimations Indirectes)' : isEn ? 'Physiological Parameters (Indirect Estimates)' : 'Parametri Fisiologici (Stime Indirette)'}
        </Text>
        <Text style={{ fontSize: 10.5, fontStyle: 'italic', color: '#0284C7', marginTop: 1, marginBottom: 6 }}>
          {isDe ? '* Mathematische Schätzwerte aus den 4 Kompartimenten' : isFr ? '* Valeurs estimées indirectement à partir des compartiments' : isEn ? '* Values estimated indirectly from body compartments' : '* Valori stimati indirettamente dai compartimenti corporei'}
        </Text>
        <Text style={{ fontSize: 11.5, color: '#0F172A', lineHeight: 17 }}>
          • {isDe ? 'Körperwasser (TBW, gesch.)' : isFr ? 'Eau Totale (TBW, est.)' : isEn ? 'Body Water (TBW, est.)' : 'Acqua Totale (TBW stima)'}: <Text style={{ fontWeight: '700' }}>{tbwVal ? `${tbwVal} L` : '-'}</Text>  •  {isDe ? 'Glykogen (gesch.)' : isFr ? 'Glycogène (est.)' : isEn ? 'Glycogen (est.)' : 'Glicogeno (stima)'}: <Text style={{ fontWeight: '700' }}>{glicVal ? `${glicVal} g` : '-'}</Text>
        </Text>
        <Text style={{ fontSize: 11.5, color: '#0F172A', lineHeight: 17 }}>
          • {isDe ? 'Körperdichte' : isFr ? 'Densité' : isEn ? 'Body Density' : 'Densità Corporea'}: <Text style={{ fontWeight: '700' }}>{densVal} g/ml</Text>  •  BSA: <Text style={{ fontWeight: '700' }}>{bsaVal} m²</Text>  •  {isDe ? 'Blut / Plasma' : isFr ? 'Sang / Plasma' : isEn ? 'Blood / Plasma' : 'Vol. Ematico / Plasmatico'}: <Text style={{ fontWeight: '700' }}>~{volEmVal} L / ~{volPlVal} L</Text>
        </Text>
        <Text style={{ fontSize: 11, color: '#334155', marginTop: 3 }}>
          {isDe ? 'Geschätzte Muskelzusammensetzung:' : isFr ? 'Composition musculaire estimée :' : isEn ? 'Estimated muscle content:' : 'Composizione muscolo striato (stima):'} {isDe ? 'Wasser' : isFr ? 'Eau' : isEn ? 'Water' : 'Acqua'} ~{musAcqua} L • {isDe ? 'Prot.' : 'Prot.'} ~{musProt} g • {isDe ? 'Lipide' : isFr ? 'Lipides' : isEn ? 'Lipids' : 'Lipidi'} ~{musLip} g
        </Text>
      </View>

      {/* Obiettivi & Contesto della Visita (se presenti) */}
      {(res.targetConsigliati?.pesoTargetKg || res.contesto?.stressSonno || res.contesto?.ultimoAllenamento || res.contesto?.statoAlimentare || res.contesto?.faseCiclo) ? (
        <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 10, padding: 10 }}>
          {res.targetConsigliati?.pesoTargetKg ? (
            <Text style={{ fontSize: 11.5, color: '#166534', fontWeight: '700', marginBottom: 3 }}>
              🎯 {res.targetConsigliati?.isCustom ? (isEn ? 'Custom Target' : 'Obiettivo Personalizzato') : (isEn ? 'Target' : 'Obiettivo')}: {res.targetConsigliati.pesoTargetKg} kg • {res.targetConsigliati.fatPct}% {isEn ? 'Fat' : 'Grasso'} ({Number(res.targetConsigliati.deltaFatKg) >= 0 ? '+' : ''}{res.targetConsigliati.deltaFatKg ?? 0} kg {isEn ? 'Fat' : 'Grasso'}, {Number(res.targetConsigliati.deltaMuscKg) >= 0 ? '+' : ''}{res.targetConsigliati.deltaMuscKg ?? 0} kg {isEn ? 'FFM/Muscle' : 'Magra/Musc.'})
            </Text>
          ) : null}
          {(res.contesto?.stressSonno || res.contesto?.ultimoAllenamento || res.contesto?.statoAlimentare || (isFem && res.contesto?.faseCiclo)) ? (
            <Text style={{ fontSize: 11, color: '#14532D' }}>
              📝 {isEn ? 'Visit Context:' : 'Contesto Visita:'}{' '}
              {[
                res.contesto?.ultimoAllenamento ? `WO: ${res.contesto.ultimoAllenamento}` : null,
                res.contesto?.statoAlimentare ? `Alim.: ${res.contesto.statoAlimentare.replace('_', '-')}` : null,
                res.contesto?.stressSonno ? `Sonno/Stress: ${res.contesto.stressSonno}/5` : null,
                isFem && res.contesto?.faseCiclo ? `Ciclo: ${res.contesto.faseCiclo}` : null,
              ].filter(Boolean).join(' • ')}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export function ComposizioneCorporeaTab({ paziente, lang = 'it' }) {
  const norm = M.normalizePaziente(paziente);
  const visite = norm.visite_antropometriche || [];
  const ultima = visite.length > 0 ? visite[visite.length - 1] : null;
  const prima = visite.length > 1 ? visite[0] : null;
  const res = ultima?.risultati || {};

  const [downloading, setDownloading] = useState(false);
  const [downloadMsg, setDownloadMsg] = useState('');
  const [pdfDownloadUrl, setPdfDownloadUrl] = useState('');
  const [pdfFilename, setPdfFilename] = useState('');

  const handleDownloadAntropoPdf = async () => {
    if (!ultima || !res.grasso) return;
    try {
      setDownloading(true);
      setDownloadMsg(lang === 'de' ? "Anthropometrie-PDF wird erstellt..." : lang === 'fr' ? "Génération du rapport anthropométrique PDF en cours..." : lang === 'en' ? "Generating anthropometric PDF report..." : "Generazione report antropometrico PDF in corso...");
      const { url, filename } = await openAntropoReportPdf({ norm, visit: ultima, lang, mode: 'download' });
      setPdfFilename(filename);
      setPdfDownloadUrl(url);
      setDownloadMsg(lang === 'de' ? "✅ PDF-Bericht erfolgreich erstellt!" : lang === 'fr' ? "✅ Rapport PDF généré avec succès !" : lang === 'en' ? "✅ PDF report generated successfully!" : "✅ Report PDF generato con successo!");
      setTimeout(() => setDownloadMsg(""), 12000);
    } catch (err) {
      console.error("Errore creazione PDF antropometria:", err);
      setDownloadMsg(`❌ ${lang === 'de' ? 'PDF-Fehler' : lang === 'fr' ? 'Erreur PDF' : lang === 'en' ? 'PDF error' : 'Errore creazione PDF'}: ${err?.message || "Riprova"}`);
    } finally {
      setDownloading(false);
    }
  };

  if (!ultima || !res.grasso) {
    const patientTag = [norm.anagrafica?.nome, norm.anagrafica?.cognome].filter(Boolean).join(' ') || norm.codice || '';
    const waText = lang === 'it'
      ? `Ciao Federico Baldassarre, sono ${patientTag ? patientTag + ' ' : ''}(${norm.codice || ''}) e vorrei fissare un appuntamento per una rilevazione plicometrica (composizione corporea).`
      : `Hi Federico Baldassarre, I am ${patientTag ? patientTag + ' ' : ''}(${norm.codice || ''}) and I would like to book an appointment for a skinfold & body composition assessment.`;
    const waUrl = `https://wa.me/393519246513?text=${encodeURIComponent(waText)}`;

    return (
      <View style={[s.card, { borderWidth: 1.5, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF' }]}>
        <Text style={[s.bold, { fontSize: 16, color: '#0F172A', marginBottom: 6 }]}>
          📊 {lang === 'de' ? 'Körperzusammensetzung' : lang === 'fr' ? 'Composition Corporelle' : lang === 'en' ? 'Body Composition' : 'Composizione Corporea'}
        </Text>
        <Text style={[s.txt, { color: '#475569', lineHeight: 19, marginBottom: 10 }]}>
          {lang === 'de'
            ? 'Für dein Profil liegt noch keine Hautfaltenmessung (Anthropometrie) vor. Bei einer Messung vor Ort bestimmen wir exakt Muskelmasse, Körperfettanteil und deinen tatsächlichen Grundumsatz.'
            : lang === 'fr'
            ? 'Aucun bilan anthropométrique (plis cutanés) n’est encore enregistré sur votre profil. La visite permet de mesurer précisément votre masse musculaire, votre masse grasse et votre métabolisme de base réel.'
            : lang === 'en'
            ? 'No skinfold / anthropometric assessment is recorded on your profile yet. An in-person visit measures muscle mass, body fat percentage, and your true resting metabolism.'
            : 'Non è ancora stata registrata alcuna visita plicometrica sul tuo profilo. Con la valutazione antropometrica misuriamo con precisione massa muscolare, grasso corporeo e metabolismo basale reale.'}
        </Text>
        <TouchableOpacity
          onPress={() => Linking.openURL(waUrl).catch(() => {})}
          style={{
            backgroundColor: '#16A34A',
            borderRadius: 10,
            paddingVertical: 12,
            paddingHorizontal: 14,
            alignItems: 'center',
          }}
        >
          <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#FFFFFF', textAlign: 'center' }}>
            💬 {lang === 'de'
              ? 'Termin für Hautfaltenmessung per WhatsApp anfragen'
              : lang === 'fr'
              ? 'Prendre RDV pour un bilan sur WhatsApp'
              : lang === 'en'
              ? 'Book body composition visit on WhatsApp'
              : 'Contatta Federico Baldassarre su WhatsApp per prenotare'}
          </Text>
        </TouchableOpacity>
        <Text style={{ fontSize: 10.5, color: '#64748B', textAlign: 'center', marginTop: 8 }}>
          📞 +39 351 924 6513 • Torino / Sanremo
        </Text>
      </View>
    );
  }

  const p = COLORBLIND_PALETTE;

  return (
    <View style={{ marginBottom: 20 }}>
      <View style={[s.card, { borderWidth: 1.5, borderColor: '#0284C7', backgroundColor: '#FFFFFF' }]}>
        <View style={s.rowBet}>
          <View>
            <Text style={{ fontSize: 17, fontWeight: '800', color: '#0F172A' }}>
              📊 {lang === 'de' ? 'Körperzusammensetzung' : lang === 'fr' ? 'Composition Corporelle' : lang === 'en' ? 'Body Composition' : 'Composizione Corporea'}
            </Text>
            <Text style={{ fontSize: 12, color: '#64748B' }}>
              {lang === 'de' ? 'Messung vom' : lang === 'fr' ? 'Analyse effectuée le' : lang === 'en' ? 'Assessment recorded on' : 'Analisi rilevata il'} {ultima.data} • {res.peso} kg • {res.altezza} cm
            </Text>
          </View>
          <View style={{ backgroundColor: '#E0F2FE', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}>
            <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#0369A1' }}>
              BMI {res.bmi}
            </Text>
          </View>
        </View>

        {/* Barra Grafica a 4 Compartimenti Accessibile per Daltonismo */}
        <View style={{ marginTop: 14 }}>
          <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155', marginBottom: 6 }}>
            {lang === 'de' ? '4-Kompartiment-Aufteilung (Gesamt 100 %):' : lang === 'fr' ? 'Répartition en 4 Compartiments (Total 100%) :' : lang === 'en' ? '4-Compartment Breakdown (Total 100%):' : 'Ripartizione a 4 Compartimenti (Totale 100%):'}
          </Text>
          <View style={{ height: 32, flexDirection: 'row', borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: '#CBD5E1' }}>
            <View style={{ flex: res.muscolo.pct, backgroundColor: p.muscolo.bg, justifyContent: 'center', alignItems: 'center' }}>
              <Text style={{ color: p.muscolo.text, fontSize: 11, fontWeight: 'bold' }}>{res.muscolo.pct}%</Text>
            </View>
            <View style={{ flex: res.grasso.pct, backgroundColor: p.grasso.bg, justifyContent: 'center', alignItems: 'center' }}>
              <Text style={{ color: p.grasso.text, fontSize: 11, fontWeight: 'bold' }}>{res.grasso.pct}%</Text>
            </View>
            <View style={{ flex: res.ossa.pct, backgroundColor: p.ossa.bg, justifyContent: 'center', alignItems: 'center' }}>
              <Text style={{ color: p.ossa.text, fontSize: 11, fontWeight: 'bold' }}>{res.ossa.pct}%</Text>
            </View>
            <View style={{ flex: res.altro.pct, backgroundColor: p.altro.bg, justifyContent: 'center', alignItems: 'center' }}>
              <Text style={{ color: p.altro.text, fontSize: 11, fontWeight: 'bold' }}>{res.altro.pct}%</Text>
            </View>
          </View>

          {/* Legenda con icone e kg */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: p.muscolo.light, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}>
              <Text>{p.muscolo.icon}</Text>
              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: p.muscolo.darkText }}>
                {(lang === 'de' ? 'Muskelmasse' : lang === 'fr' ? 'Muscle' : lang === 'en' ? 'Muscle' : p.muscolo.label)}: {res.muscolo.kg} kg ({res.muscolo.pct}%)
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: p.grasso.light, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}>
              <Text>{p.grasso.icon}</Text>
              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: p.grasso.darkText }}>
                {(lang === 'de' ? 'Fettmasse' : lang === 'fr' ? 'Masse Grasse' : lang === 'en' ? 'Fat Mass' : p.grasso.label)}: {res.grasso.kg} kg ({res.grasso.pct}%)
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: p.ossa.light, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}>
              <Text>{p.ossa.icon}</Text>
              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: p.ossa.darkText }}>
                {(lang === 'de' ? 'Knochenmasse' : lang === 'fr' ? 'Masse Osseuse' : lang === 'en' ? 'Bone Mass' : p.ossa.label)}: {res.ossa.kg} kg ({res.ossa.pct}%)
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: p.altro.light, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}>
              <Text>{p.altro.icon}</Text>
              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: p.altro.darkText }}>
                {(lang === 'de' ? 'Restmasse' : lang === 'fr' ? 'Masse Résiduelle' : lang === 'en' ? 'Residual Mass' : p.altro.label)}: {res.altro.kg} kg ({res.altro.pct}%)
              </Text>
            </View>
          </View>
        </View>

        {/* Metabolismo Basale & Densità Muscolare */}
        <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, padding: 12, marginTop: 14 }}>
          <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A', marginBottom: 4 }}>
            🔥 {lang === 'de' ? 'Grundumsatz FITcompX:' : lang === 'fr' ? 'Métabolisme de Base FITcompX :' : lang === 'en' ? 'Basal Metabolic Rate FITcompX:' : 'Metabolismo Basale FITcompX:'} {res.metabolismo?.bmrFITcompX} {lang === 'de' ? 'kcal/Tag' : lang === 'fr' ? 'kcal/jour' : lang === 'en' ? 'kcal/day' : 'kcal/giorno'}
          </Text>
          <Text style={{ fontSize: 12, color: '#475569', lineHeight: 17 }}>
            {lang === 'de' ? `Geschätzter Ruheumsatz von ` : lang === 'fr' ? `Besoin métabolique au repos estimé à ` : lang === 'en' ? `Resting metabolic rate estimated at ` : `Fabbisogno metabolico a riposo stimato a `}<Text style={{ fontWeight: 'bold', color: '#166534' }}>{res.metabolismo?.bmrFITcompX} kcal</Text>{lang === 'de' ? ` (im Vergleich zu ${Math.round(res.metabolismo?.bmrHarrisBenedict || 0)} kcal Standard), erhöht durch aktive Muskelmasse (${res.muscolo?.suMassaMagraPct} % der fettfreien Masse).` : lang === 'fr' ? ` (par rapport à ${Math.round(res.metabolismo?.bmrHarrisBenedict || 0)} kcal standard), valorisé par la masse musculaire active (${res.muscolo?.suMassaMagraPct}% de la masse maigre).` : lang === 'en' ? ` (compared to ${Math.round(res.metabolismo?.bmrHarrisBenedict || 0)} kcal standard), enhanced by active muscle mass (${res.muscolo?.suMassaMagraPct}% of lean mass).` : ` (rispetto a ${Math.round(res.metabolismo?.bmrHarrisBenedict || 0)} kcal standard), valorizzato dalla massa muscolare attiva (${res.muscolo?.suMassaMagraPct}% della massa magra).`}
          </Text>
        </View>

        {/* Dettagli Completi Allineati al PDF (Distretti, Grasso Sottoc./Visc./Ess., Struttura Ossea, Pliche & Stime Fisiologiche) */}
        <AntropoReportDetails visit={ultima} res={res} lang={lang} showMeasurements />

        {/* Storico Visite & Confronto nel Tempo */}
        {visite.length > 1 && prima ? (() => {
          const fRes = prima.risultati || {};
          const dVal = (a, b) => {
            const d = (Number(a) || 0) - (Number(b) || 0);
            return d === 0 ? '0.0' : (d > 0 ? `+${d.toFixed(1)}` : d.toFixed(1));
          };
          return (
            <View style={{ marginTop: 14 }}>
              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0F172A', marginBottom: 6 }}>
                📈 {lang === 'de' ? `Verlauf über die Termine (${visite.length} Messungen):` : lang === 'fr' ? `Évolution Historique des Contrôles (${visite.length} consultations) :` : lang === 'en' ? `Progress Across Visits (${visite.length} visits):` : `Confronto & Evoluzione Controlli (${prima.data} ➔ ${ultima.data}):`}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                <View style={{ flex: 1, minWidth: 110, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
                  <Text style={{ fontSize: 10.5, color: '#64748B', fontWeight: '700' }}>{lang === 'de' ? 'Gewicht' : lang === 'fr' ? 'Poids' : lang === 'en' ? 'Weight' : 'Peso'}</Text>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#0F172A' }}>{dVal(res.peso, fRes.peso)} kg</Text>
                </View>
                <View style={{ flex: 1, minWidth: 110, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 8, padding: 8 }}>
                  <Text style={{ fontSize: 10.5, color: '#1E40AF', fontWeight: '700' }}>{lang === 'de' ? 'Fett' : lang === 'fr' ? 'Graisse' : lang === 'en' ? 'Fat' : 'Grasso'}</Text>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#1E3A8A' }}>{dVal(res.grasso?.kg, fRes.grasso?.kg)} kg ({dVal(res.grasso?.pct, fRes.grasso?.pct)}%)</Text>
                </View>
                <View style={{ flex: 1, minWidth: 110, backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#BAE6FD', borderRadius: 8, padding: 8 }}>
                  <Text style={{ fontSize: 10.5, color: '#0369A1', fontWeight: '700' }}>{lang === 'de' ? 'Muskel' : lang === 'fr' ? 'Muscle' : lang === 'en' ? 'Muscle' : 'Muscolo'}</Text>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#0C4A6E' }}>{dVal(res.muscolo?.kg, fRes.muscolo?.kg)} kg ({dVal(res.muscolo?.pct, fRes.muscolo?.pct)}%)</Text>
                </View>
              </View>
              {visite.slice().reverse().map((v, vIdx) => {
                const vr = v.risultati || {};
                return (
                  <View key={v.id || vIdx} style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8, marginBottom: 6 }}>
                    <View style={s.rowBet}>
                      <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>📅 {v.data}</Text>
                      <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#475569' }}>{vr.peso} kg</Text>
                    </View>
                    <Text style={{ fontSize: 11.5, color: '#334155', marginTop: 2 }}>
                      {lang === 'de' ? 'Fett:' : lang === 'fr' ? 'Masse grasse :' : lang === 'en' ? 'Fat:' : 'Grasso:'} <Text style={{ fontWeight: 'bold', color: p.grasso.darkText }}>{vr.grasso?.pct}%</Text> ({vr.grasso?.kg}kg) • {lang === 'de' ? 'Muskel:' : lang === 'fr' ? 'Muscle :' : lang === 'en' ? 'Muscle:' : 'Muscolo:'} <Text style={{ fontWeight: 'bold', color: p.muscolo.darkText }}>{vr.muscolo?.pct}%</Text> ({vr.muscolo?.kg}kg • Sup {vr.muscolo?.superioreKg ?? '-'} / Inf {vr.muscolo?.inferioreKg ?? '-'}) • {lang === 'de' ? 'GU:' : lang === 'fr' ? 'MB :' : 'BMR:'} {vr.metabolismo?.bmrFITcompX} kcal
                    </Text>
                  </View>
                );
              })}
            </View>
          );
        })() : null}

        {/* Diagnosi Clinica */}
        {formatDiagnosiClinica(res, lang) ? (
          <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 10, padding: 12, marginTop: 14 }}>
            <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#166534', marginBottom: 4 }}>
              📊 {lang === 'de' ? 'Körperzusammensetzung — Auswertung:' : lang === 'fr' ? 'Évaluation de la Composition Corporelle :' : lang === 'en' ? 'Body Composition Assessment:' : 'Valutazione Composizione Corporea:'}
            </Text>
            <Text style={{ fontSize: 12, color: '#14532D', lineHeight: 17 }}>
              {formatDiagnosiClinica(res, lang)}
            </Text>
          </View>
        ) : null}

        {/* ─── TASTO DOWNLOAD REFERTO PDF COMPOSIZIONE CORPOREA ─── */}
        <View style={{ marginTop: 16 }}>
          <TouchableOpacity
            style={[
              s.btn,
              {
                backgroundColor: downloading ? '#94A3B8' : '#0284C7',
                paddingVertical: 12,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              },
            ]}
            onPress={handleDownloadAntropoPdf}
            disabled={downloading}
          >
            <Text style={[s.btnTxt, { color: '#FFFFFF', fontWeight: 'bold' }]}>
              {downloading
                ? (lang === 'de' ? '⏳ PDF-Bericht wird erstellt...' : lang === 'fr' ? '⏳ Génération du rapport PDF...' : lang === 'en' ? '⏳ Generating PDF Report...' : '⏳ Generazione Report PDF...')
                : (lang === 'de' ? '📥 Anthropometrie-Bericht herunterladen (PDF)' : lang === 'fr' ? '📥 Télécharger le Rapport Anthropométrique (PDF)' : lang === 'en' ? '📥 Download Anthropometric Report (PDF)' : '📥 Scarica Report Antropometrico (PDF)')}
            </Text>
          </TouchableOpacity>
        </View>

        {downloadMsg ? (
          <View style={{ marginTop: 8, padding: 8, backgroundColor: '#F0FDF4', borderRadius: 8 }}>
            <Text style={{ fontSize: 12, color: '#166534', textAlign: 'center' }}>{downloadMsg}</Text>
          </View>
        ) : null}

        {pdfDownloadUrl ? (
          <View style={{ marginTop: 8 }}>
            <TouchableOpacity
              style={[s.btn, { backgroundColor: '#16A34A', paddingVertical: 10 }]}
              onPress={() => {
                if (typeof window !== 'undefined') {
                  const opened = window.open(pdfDownloadUrl, '_blank');
                  if (!opened) window.location.href = pdfDownloadUrl;
                } else {
                  Linking.openURL(pdfDownloadUrl).catch(console.warn);
                }
              }}
            >
              <Text style={[s.btnTxt, { color: '#FFFFFF', fontWeight: 'bold', fontSize: 13 }]}>
                📄 {lang === 'de' ? 'Hier tippen, um PDF zu öffnen / speichern' : lang === 'fr' ? 'Appuyez ici pour Ouvrir / Enregistrer le PDF' : lang === 'en' ? 'Tap here to Open / Save PDF Report' : 'Tocca qui per Aprire / Salvare il Report PDF'} ({pdfFilename})
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    </View>
  );
}

// ─── PROFILO TAB & DOWNLOAD DIRETTO PDF (3 PROFILI) ─────────────────────────
export function ProfileTab({
  paziente,
  daily,
  results = {},
  weekPlan = {},
  setWeekPlan,
  shopDay = "Lun",
  flt = [],
  setFlt,
  season,
  setSeason,
  bad,
  setBad,
  favs = [],
  setFavs,
  recipes = [],
  meal = "Colazione",
  setMeal,
  showMacro = true,
  onLogout,
  lang = "it",
  setLang,
  pesoOggi,
  setPesoOggi,
  handleSaveWeight,
  onDeleteWeight,
  pesoMsg,
  onOpenTour,
  onManualSync,
  stravaStatus = null,
  stravaLoading = false,
  stravaErr = '',
  onConnectStrava = null,
  onSyncStrava = null,
  onDisconnectStrava = null,
}) {
  const t = UI[lang] || UI.it;
  const norm = M.normalizePaziente(paziente);
  const peso = parseFloat(norm.peso_visita) || 70;
  const nomePaziente = [norm.anagrafica?.nome, norm.anagrafica?.cognome].filter(Boolean).join(' ') || (norm.anagrafica?.nome || norm.nome || '').trim();
  const hasAntropo = Boolean(
    (norm.visite_antropometriche && norm.visite_antropometriche.length > 0) ||
    norm.ha_antropometria === true
  );
  const [profileSubTab, setProfileSubTab] = useState("menu"); // 'menu' | 'filtri' | 'preferiti'
  const [pdfDay, setPdfDay] = useState("ALL");
  const [downloading, setDownloading] = useState(false);
  const [downloadMsg, setDownloadMsg] = useState("");
  const [pdfDownloadUrl, setPdfDownloadUrl] = useState("");
  const [pdfFilename, setPdfFilename] = useState("");

  // Elenco giorni per export completo:
  // Se Atleta: tutti i giorni del microciclo
  // Se Fitness/Benessere o standard: tutti i 7 giorni della settimana
  const allTargetDays = useMemo(() => {
    if (norm.metodo === "ATLETA" && (norm.piano_dati?.giorni_atleta || []).length > 0) {
      return norm.piano_dati.giorni_atleta.map((g) => ({
        id: g.id,
        label: `${trDayLabel(g.nome, lang)} (${g.data})`,
        shortLabel: trDayLabel(g.nome || g.data, lang),
        dayKey: g.data,
        isAthlete: true,
        athleteDay: g,
      }));
    }
    return M.DAYS.map((d) => ({
      id: d,
      label: t.days[d]?.toUpperCase() || d,
      shortLabel: t.days[d] || d,
      dayKey: d,
      isAthlete: false,
    }));
  }, [norm, t, lang]);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    setDownloadMsg("");
    try {
      const filename = `Menu-Bsportlab-${norm.codice}${pdfDay === "ALL" ? "-Tutti-i-Giorni" : `-${pdfDay}`}.pdf`;
      setPdfFilename(filename);

      // Calcolo dati vettoriali PDF
      const pdfBytes = buildMenuPdfData({
        norm,
        allTargetDays,
        pdfDay,
        weekPlan,
        results,
        shopDay,
        daily,
        flt,
        lang,
      });

      // 1. App Nativa (iOS / Android in React Native o Expo Go)
      if (Platform.OS !== "web" || typeof window === "undefined" || typeof document === "undefined") {
        const b64 = bytesToBase64(pdfBytes);
        const dataUri = `data:application/pdf;base64,${b64}`;
        setPdfDownloadUrl(dataUri);

        try {
          if (Platform.OS === "ios") {
            await Share.share({
              url: dataUri,
              title: filename,
            });
            setDownloadMsg(lang === 'de' ? "✅ Menü-PDF bereit!" : lang === 'fr' ? "✅ Menu PDF prêt !" : lang === 'en' ? "✅ Menu PDF ready!" : "✅ Menù PDF pronto nella schermata di visualizzazione/salvataggio!");
          } else {
            try {
              await Share.share({
                title: filename,
                message: filename,
                url: dataUri,
              });
              setDownloadMsg(lang === 'de' ? "✅ Menü-PDF bereit!" : lang === 'fr' ? "✅ Menu PDF prêt !" : lang === 'en' ? "✅ Menu PDF ready!" : "✅ Menù PDF pronto!");
            } catch (shareErr) {
              await Linking.openURL(dataUri);
              setDownloadMsg(lang === 'de' ? "✅ Menü-PDF geöffnet!" : lang === 'fr' ? "✅ Menu PDF ouvert !" : lang === 'en' ? "✅ Menu PDF opened!" : "✅ Menù PDF aperto!");
            }
          }
        } catch (sharePdfErr) {
          console.warn("Share PDF nativo:", sharePdfErr);
          setDownloadMsg(lang === 'de' ? "✅ PDF erstellt! Tippe unten auf den grünen Button." : lang === 'fr' ? "✅ PDF généré ! Touchez le bouton vert ci-dessous." : lang === 'en' ? "✅ PDF generated! Tap the green button below." : "✅ PDF generato! Tocca il pulsante verde qui sotto per aprirlo.");
        }
        setTimeout(() => setDownloadMsg(""), 8000);
        return;
      }

      // Web
      const blob = new Blob([pdfBytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      setPdfDownloadUrl(url);

      try {
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          if (document.body.contains(a)) document.body.removeChild(a);
        }, 2000);
      } catch (clickErr) {
        console.warn("Download automatico web bloccato:", clickErr);
      }

      setDownloadMsg(lang === 'de' ? "✅ PDF erstellt! Falls es sich nicht öffnet, tippe unten auf den grünen Button." : lang === 'fr' ? "✅ PDF généré ! S'il ne s'ouvre pas, touchez le bouton vert ci-dessous." : lang === 'en' ? "✅ PDF generated! If it doesn't open, tap the green button below." : "✅ PDF generato con successo! Se non si apre automaticamente, tocca il pulsante verde qui sotto.");
      setTimeout(() => setDownloadMsg(""), 12000);
    } catch (err) {
      console.error("Errore creazione PDF:", err);
      setDownloadMsg(`❌ ${lang === 'de' ? 'PDF-Fehler' : lang === 'fr' ? 'Erreur PDF' : lang === 'en' ? 'PDF error' : 'Errore creazione PDF'}: ${err?.message || "Riprova"}`);
    } finally {
      setDownloading(false);
    }
  };

  const profileBadge = {
    BENESSERE: { lbl: lang === 'de' ? "🌱 Wohlbefinden" : lang === 'fr' ? "🌱 Bien-être" : lang === 'en' ? "🌱 Wellness" : "🌱 Benessere", bg: "#DCFCE7", col: "#166534" },
    FITNESS: { lbl: "⚡ Fitness", bg: "#E0F2FE", col: "#0369A1" },
    ATLETA: { lbl: lang === 'de' ? "🔥 Athlet" : lang === 'fr' ? "🔥 Athlète" : lang === 'en' ? "🔥 Athlete" : "🔥 Atleta", bg: "#FEE2E2", col: "#991B1B" },
  }[norm.metodo] || { lbl: norm.metodo, bg: "#F1F5F9", col: "#334155" };

  return (
    <View style={{ marginBottom: 40 }}>
      {/* ─── SCHEDA HEADER PROFILO CON DATI E CAMBIO LINGUA ─── */}
      <View
        style={[
          s.card,
          {
            padding: 14,
            marginBottom: 14,
            borderLeftWidth: 4,
            borderLeftColor: "#0F172A",
          },
        ]}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 8 }}>
          <View style={{ flex: 1, minWidth: 160 }}>
            <Text style={[s.bold, { fontSize: 16, color: "#0F172A" }]}>
              {nomePaziente ? `${nomePaziente} (${norm.codice})` : `${t.patientLbl || "Utente"}: ${norm.codice}`}
            </Text>
            <Text style={[s.txt, { color: "#64748B", marginTop: 2 }]}>
              {lang === "de" ? "Startgewicht" : lang === "fr" ? "Poids Visite" : lang === "en" ? "Visit Weight" : "Peso Visita"}: {peso} kg • {lang === "de" ? "Datum" : lang === "fr" || lang === "en" ? "Date" : "Data"}: {M.formatDateDMY(new Date())}
            </Text>
          </View>
          <View
            style={{
              backgroundColor: profileBadge.bg,
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 8,
              alignSelf: "flex-start",
              flexShrink: 0,
            }}
          >
            <Text style={{ fontWeight: "bold", fontSize: 12, color: profileBadge.col }}>
              {profileBadge.lbl}
            </Text>
          </View>
        </View>

        {/* Collegamento Strava (solo se abilitato dal Dottore su profilo Amatori/Fitness) */}
        {norm.allow_strava_amatore && onConnectStrava ? (
          <View style={{ marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderColor: '#F1F5F9' }}>
            <View style={{ backgroundColor: '#FFF7ED', borderWidth: 1, borderColor: '#FDBA74', borderRadius: 10, padding: 10 }}>
              <View style={s.rowBet}>
                <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#9A3412', flex: 1 }}>
                  🟠 Strava {stravaStatus?.connected ? `• ${stravaStatus.athleteName || 'Connected'}` : ''}
                </Text>
                {stravaStatus?.connected ? (
                  <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10 }}>
                    <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#166534' }}>✓ {lang === 'de' ? 'Aktiv' : lang === 'fr' ? 'Connecté' : lang === 'en' ? 'Connected' : 'Collegato'}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={{ fontSize: 11, color: '#7C2D12', marginTop: 3 }}>
                {stravaStatus?.connected
                  ? (stravaStatus.todayWorkout
                      ? `${lang === 'de' ? 'Heute' : lang === 'fr' ? 'Aujourd’hui' : lang === 'en' ? 'Today' : 'Oggi'}: ${stravaStatus.todayWorkout.activityName} (${stravaStatus.todayWorkout.durationMin}' • ${stravaStatus.todayWorkout.intensity})`
                      : (lang === 'de' ? 'Heute noch kein Training auf Strava gefunden.' : lang === 'fr' ? 'Aucune séance trouvée aujourd’hui sur Strava.' : lang === 'en' ? 'No workout synced today yet on Strava.' : 'Nessun allenamento trovato oggi su Strava.'))
                  : (lang === 'de'
                      ? 'Verbinde Strava (Garmin, Apple Watch, Polar), um Dauer und Intensität automatisch in deine Tagesziele zu übernehmen.'
                      : lang === 'fr'
                      ? 'Connectez Strava (Garmin, Apple Watch, Polar) pour adapter automatiquement vos calories du jour.'
                      : lang === 'en'
                      ? 'Connect Strava (Garmin, Apple Watch, Polar) to auto-sync your workouts into today’s targets.'
                      : 'Collega Strava (Garmin, Apple Watch, Polar) per adattare in automatico calorie e carboidrati quando ti alleni.')}
              </Text>
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
                {stravaStatus?.connected ? (
                  <>
                    <TouchableOpacity
                      disabled={stravaLoading}
                      onPress={onSyncStrava}
                      style={{ flex: 2, backgroundColor: '#EA580C', paddingVertical: 8, borderRadius: 8, alignItems: 'center' }}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#FFFFFF' }}>
                        {stravaLoading
                          ? (lang === 'de' ? '⏳ Sync...' : lang === 'fr' ? '⏳ Synchro...' : lang === 'en' ? '⏳ Syncing...' : '⏳ Sincronizzazione...')
                          : (lang === 'de' ? '🔄 Heute von Strava laden' : lang === 'fr' ? '🔄 Synchroniser aujourd’hui' : lang === 'en' ? '🔄 Sync today from Strava' : '🔄 Sincronizza allenamento di oggi')}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      disabled={stravaLoading}
                      onPress={onDisconnectStrava}
                      style={{ flex: 1, backgroundColor: '#FEE2E2', paddingVertical: 8, borderRadius: 8, alignItems: 'center' }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#B91C1C' }}>
                        {lang === 'de' ? 'Trennen' : lang === 'fr' ? 'Déconnecter' : lang === 'en' ? 'Disconnect' : 'Scollega'}
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <TouchableOpacity
                    disabled={stravaLoading}
                    onPress={onConnectStrava}
                    style={{ flex: 1, backgroundColor: '#EA580C', paddingVertical: 9, borderRadius: 8, alignItems: 'center' }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#FFFFFF' }}>
                      {stravaLoading
                        ? '⏳...'
                        : (lang === 'de' ? '🟠 Mit Strava verbinden' : lang === 'fr' ? '🟠 Connecter avec Strava' : lang === 'en' ? '🟠 Connect with Strava' : '🟠 Collega con Strava')}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
              {stravaErr ? (
                <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#DC2626', marginTop: 5 }}>⚠️ {stravaErr}</Text>
              ) : null}
            </View>
          </View>
        ) : null}
      </View>

      {/* ─── SUB-NAV: Scheda & PDF | Composizione | Peso | Filtri | Preferiti ─── */}
      <View
        style={{
          backgroundColor: "#F1F5F9",
          borderRadius: 12,
          padding: 10,
          marginBottom: 16,
          borderWidth: 1,
          borderColor: "#E2E8F0",
        }}
      >
        <Text style={{ fontSize: 11, fontWeight: "bold", color: "#475569", marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.4 }}>
          📂 {lang === "de" ? "Profilbereiche (zum Öffnen antippen):" : lang === "fr" ? "Sections du profil (appuyez pour ouvrir) :" : lang === "en" ? "Profile sections (tap to open):" : "Sezioni del tuo profilo (tocca per aprire):"}
        </Text>
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 8,
          }}
        >
          {[
            ["menu", lang === "de" ? "📋 Plan & PDF" : lang === "fr" ? "📋 Fiche & PDF" : lang === "en" ? "📋 Sheet & PDF" : "📋 Scheda & PDF"],
            ["antropo", lang === "de" ? "📊 Körperanalyse" : lang === "fr" ? "📊 Composition Corporelle" : lang === "en" ? "📊 Body Composition" : "📊 Composizione Corporea"],
            ["peso", t.tabWeightSub || (lang === "de" ? "⚖️ Gewichtsverlauf" : lang === "fr" ? "⚖️ Suivi du Poids" : "⚖️ Diario Peso")],
            ["filtri", lang === "de" ? "⚙️ Filter & Kost" : lang === "fr" ? "⚙️ Filtres & Régime" : lang === "en" ? "⚙️ Filters & Diet" : "⚙️ Filtri & Dieta"],
            ["preferiti", lang === "de" ? `❤️ Favoriten (${(favs || []).length})` : lang === "fr" ? `❤️ Favoris (${(favs || []).length})` : lang === "en" ? `❤️ Favorites (${(favs || []).length})` : `❤️ Preferiti (${(favs || []).length})`],
          ].map(([subKey, subLbl]) => {
            const isAct = profileSubTab === subKey;
            return (
              <TouchableOpacity
                key={subKey}
                onPress={() => setProfileSubTab(subKey)}
                style={{
                  minWidth: "46%",
                  flexGrow: 1,
                  paddingVertical: 10,
                  paddingHorizontal: 10,
                  borderRadius: 10,
                  backgroundColor: isAct ? "#0F172A" : "#FFFFFF",
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 1.5,
                  borderColor: isAct ? "#0F172A" : "#CBD5E1",
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "bold",
                    color: isAct ? "#FFFFFF" : "#1E293B",
                    textAlign: "center",
                  }}
                >
                  {subLbl}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* ─── CONTENUTO SUB-TAB: DIARIO PESO ─── */}
      {profileSubTab === "peso" ? (
        <WeightTab
          paziente={norm}
          pesoOggi={pesoOggi}
          setPesoOggi={setPesoOggi}
          handleSaveWeight={handleSaveWeight}
          onDeleteWeight={onDeleteWeight}
          pesoMsg={pesoMsg}
          lang={lang}
        />
      ) : null}

      {/* ─── CONTENUTO SUB-TAB: COMPOSIZIONE CORPOREA ─── */}
      {profileSubTab === "antropo" ? (
        <ComposizioneCorporeaTab paziente={norm} lang={lang} />
      ) : null}

      {/* ─── CONTENUTO SUB-TAB: FILTRI & DIETA ─── */}
      {profileSubTab === "filtri" ? (
        <PrefsTab
          season={season}
          setSeason={setSeason}
          flt={flt}
          setFlt={setFlt}
          bad={bad}
          setBad={setBad}
          lang={lang}
        />
      ) : null}

      {profileSubTab === "preferiti" ? (
        <FavsTab
          recipes={recipes}
          favs={favs}
          setFavs={setFavs}
          meal={meal}
          setMeal={setMeal}
          daily={daily}
          shopDay={shopDay}
          weekPlan={weekPlan}
          setWeekPlan={setWeekPlan}
          flt={flt}
          bad={bad}
          showMacro={showMacro}
          lang={lang}
        />
      ) : null}

      {/* ─── CONTENUTO SUB-TAB: SCHEDA & PDF ─── */}
      {profileSubTab === "menu" ? (
        <View>
          <View style={s.rowBet}>
            <Text style={s.sec}>
              {lang === "de" ? "Menü & PDF-Export" : lang === "fr" ? "Menu & Sauvegarde PDF" : lang === "en" ? "Menu & PDF Export" : "Menù & Salvataggio PDF"}
            </Text>
          </View>

      {/* Selettore Reattivo Giornate per il PDF */}
      <View style={{ marginBottom: 12 }}>
        <Text style={[s.lbl, { marginBottom: 4 }]}>
          {lang === "de" ? "PDF-Inhalt auswählen:" : lang === "fr" ? "Sélectionnez le contenu du PDF :" : lang === "en" ? "Select PDF content:" : "Seleziona contenuto del PDF:"}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          <TouchableOpacity
            style={[s.chip, pdfDay === "ALL" && s.chipAct, { paddingVertical: 6, paddingHorizontal: 12 }]}
            onPress={() => setPdfDay("ALL")}
          >
            <Text style={[s.cTxt, pdfDay === "ALL" && s.cTxtAct, { fontWeight: "bold" }]}>
              📅 {lang === "de" ? "Alle Tage" : lang === "fr" ? "Tous les Jours" : lang === "en" ? "All Days" : "Tutti i Giorni"} ({allTargetDays.length})
            </Text>
          </TouchableOpacity>
          {allTargetDays.map((d) => {
            const dKey = d.dayKey || d.id;
            const hasMeals = Boolean(weekPlan?.[dKey] && Object.keys(weekPlan[dKey]).length > 0);
            const isToday = dKey === shopDay || d.id === shopDay;
            return (
              <TouchableOpacity
                key={d.id || dKey}
                style={[s.chip, pdfDay === dKey && s.chipAct, { paddingVertical: 6, paddingHorizontal: 10 }]}
                onPress={() => setPdfDay(dKey)}
              >
                <Text style={[s.cTxt, pdfDay === dKey && s.cTxtAct]}>
                  {isToday ? `⭐ ${d.shortLabel || d.label || dKey}` : (d.shortLabel || d.label || dKey)} {hasMeals ? "✓" : ""}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Pulsante Download Diretto PDF */}
      <View style={{ marginBottom: 14 }}>
        <TouchableOpacity
          style={[
            s.sBtn,
            {
              backgroundColor: "#0F172A",
              borderColor: "#0F172A",
              paddingVertical: 14,
              marginTop: 0,
              marginBottom: 4,
            },
          ]}
          onPress={handleDownloadPdf}
          disabled={downloading}
        >
          <Text style={[s.sBtnTxt, { color: "#FFFFFF", fontSize: 13, fontWeight: "bold" }]}>
            {downloading
              ? (lang === "de" ? "⏳ PDF wird erstellt..." : lang === "fr" ? "⏳ Génération PDF en cours..." : lang === "en" ? "⏳ Generating PDF..." : "⏳ Generazione PDF in corso...")
              : (lang === "de" ? "📥 Menü als PDF speichern" : lang === "fr" ? "📥 Sauvegarder le Menu en PDF" : lang === "en" ? "📥 Save Menu as PDF" : "📥 Salva Menù in PDF")}
          </Text>
        </TouchableOpacity>

        {pdfDownloadUrl ? (
          <TouchableOpacity
            style={{
              backgroundColor: "#166534",
              borderColor: "#15803D",
              borderWidth: 1,
              borderRadius: 8,
              paddingVertical: 12,
              paddingHorizontal: 12,
              marginTop: 6,
              alignItems: "center",
            }}
            onPress={async () => {
              if (Platform.OS === "web" && typeof window !== "undefined") {
                const opened = window.open(pdfDownloadUrl, "_blank");
                if (!opened) {
                  window.location.href = pdfDownloadUrl;
                }
              } else {
                try {
                  await Share.share({
                    url: pdfDownloadUrl,
                    title: pdfFilename || "Menu-Bsportlab.pdf",
                    message: pdfFilename || "Menu-Bsportlab.pdf",
                  });
                } catch (e) {
                  Linking.openURL(pdfDownloadUrl).catch(console.warn);
                }
              }
            }}
          >
            <Text style={{ color: "#FFFFFF", fontWeight: "bold", fontSize: 12, textAlign: "center" }}>
              📄 {lang === "de" ? "Hier tippen, um PDF zu öffnen / speichern" : lang === "fr" ? "Touchez ici pour Ouvrir / Sauvegarder le PDF" : lang === "en" ? "Tap here to Open / Save PDF" : "Tocca qui per Aprire / Salvare il PDF"} ({pdfFilename})
            </Text>
          </TouchableOpacity>
        ) : null}

        
{downloadMsg ? (
          <View
            style={{
              backgroundColor: downloadMsg.startsWith("❌") ? "#FEE2E2" : "#DCFCE7",
              borderWidth: 1,
              borderColor: downloadMsg.startsWith("❌") ? "#EF4444" : "#86EFAC",
              borderRadius: 8,
              padding: 8,
              marginTop: 6,
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: "600",
                color: downloadMsg.startsWith("❌") ? "#991B1B" : "#166534",
                textAlign: "center",
              }}
            >
              {downloadMsg}
            </Text>
          </View>
        ) : null}
      </View>

      {/* SCHEDA CLINICA E MENÙ STAMPABILE CON ID PER CONVERSIONE DIRETTA IN PDF */}
      <View
        nativeID="b-sportlab-printable-sheet"
        id="b-sportlab-printable-sheet"
        style={[
          s.card,
          {
            borderWidth: 2,
            borderColor: "#0F172A",
            padding: 16,
            backgroundColor: "#FFFFFF",
          },
        ]}
      >
        {/* Header Clinico */}
        <View
          style={{
            borderBottomWidth: 2,
            borderColor: "#0F172A",
            paddingBottom: 10,
            marginBottom: 12,
          }}
        >
          <Text style={{ fontSize: 20, fontWeight: "900", color: "#0F172A" }}>
            B-SPORTLAB
          </Text>
          <Text style={{ fontSize: 13, fontWeight: "700", color: "#475569" }}>
            Federico Baldassarre • Fitness & Performance
          </Text>
        </View>

        {/* Dati Paziente & Profilo (anti-overflow con flexWrap) */}
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          <View style={{ flex: 1, minWidth: 160 }}>
            <Text style={[s.bold, { fontSize: 16 }]}>
              {nomePaziente ? `${nomePaziente} (${norm.codice})` : `${t.patientLbl || "Utente"}: ${norm.codice}`}
            </Text>
            <Text style={s.txt}>
              {lang === "de" ? "Startgewicht" : lang === "fr" ? "Poids Visite" : lang === "en" ? "Visit Weight" : "Peso Visita"}: {peso} kg • {lang === "de" ? "Datum" : lang === "fr" || lang === "en" ? "Date" : "Data"}: {M.formatDateDMY(new Date())}
            </Text>
          </View>
          <View
            style={{
              backgroundColor: profileBadge.bg,
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 8,
              alignSelf: "flex-start",
              flexShrink: 0,
            }}
          >
            <Text style={{ fontWeight: "bold", fontSize: 12, color: profileBadge.col }}>
              {profileBadge.lbl}
            </Text>
          </View>
        </View>

        {/* Idratazione & Stile di Vita */}
        <View
          style={{
            backgroundColor: "#F8FAFC",
            borderWidth: 1,
            borderColor: "#E2E8F0",
            borderRadius: 8,
            padding: 10,
            marginBottom: 14,
          }}
        >
          <Text style={[s.bold, { color: "#0F172A" }]}>
            💧 {lang === "de" ? "Empfohlene Flüssigkeit:" : lang === "fr" ? "Hydratation Conseillée :" : lang === "en" ? "Recommended Hydration:" : "Idratazione Consigliata:"} {daily?.waterLiters || "2.2"} {lang === "de" ? "Liter pro Tag" : lang === "fr" ? "Litres par jour" : lang === "en" ? "Liters per day" : "Litri al giorno"}
          </Text>
          {norm.metodo === "BENESSERE" ? (
            <Text style={[s.txt, { color: "#166534", fontWeight: "bold", marginTop: 2 }]}>
              🎯 {lang === "de" ? "Schrittziel:" : lang === "fr" ? "Objectif Pas :" : lang === "en" ? "Step Goal:" : "Obiettivo Passi:"} {norm.passi_target} {lang === "de" ? "Schritte pro Tag" : lang === "fr" ? "pas par jour" : lang === "en" ? "steps per day" : "passi al giorno"}
            </Text>
          ) : null}
        </View>

        {/* ─── NOTA DEL GIORNO DEL DOTTORE (SE PRESENTE) ─── */}
        {daily?.curAthleteDay?.nota_giorno && daily.curAthleteDay.mostra_nota_giorno !== false ? (
          <View style={{ marginBottom: 10, padding: 8, backgroundColor: "#EFF6FF", borderRadius: 6, borderWidth: 1, borderColor: "#BFDBFE" }}>
            <Text style={[s.bold, { color: "#1D4ED8", fontSize: 12 }]}>📌 {lang === 'de' ? 'Hinweis von Federico Baldassarre für heute:' : lang === 'fr' ? 'Note de Federico Baldassarre pour aujourd’hui :' : lang === 'en' ? 'Note from Federico Baldassarre for today:' : 'Nota di Federico Baldassarre per oggi:'}</Text>
            <Text style={[s.txt, { fontSize: 12, color: "#1E40AF", marginTop: 2 }]}>
              {daily.curAthleteDay.nota_giorno}
            </Text>
          </View>
        ) : null}

        {/* ─── STRATEGIA PERI-WORKOUT (SE ALLENAMENTO) ───────────────────── */}
        {daily?.hasWorkout && (daily.intraC > 0 || daily.postNome) ? (
          <View style={{ marginTop: 8, marginBottom: 12, padding: 10, backgroundColor: "#F0FDF4", borderRadius: 8, borderWidth: 1, borderColor: "#86EFAC" }}>
            <Text style={[s.bold, { color: "#166534", fontSize: 14, marginBottom: 4 }]}>
              {lang === 'de' ? '⚡ PERI-WORKOUT-STRATEGIE' : lang === 'fr' ? '⚡ STRATÉGIE PÉRI-WORKOUT' : lang === 'en' ? '⚡ PERI-WORKOUT STRATEGY' : '⚡ STRATEGIA PERI-WORKOUT'}
            </Text>
            {daily.hasWorkout2 ? (
              <View style={{ gap: 4 }}>
                {(daily.intra1?.c || 0) > 0 ? (
                  <Text style={[s.txt, { color: "#15803D", fontSize: 13 }]}>
                    🚴 <Text style={s.bTxt}>Intra 1° Allenamento: </Text>
                    {daily.intra1.c}g carboidrati ({daily.intra1.nome || "Maltodestrine / Gel"}, {daily.intra1.ore || 0}h @ {daily.intra1.gh || 0}g/h).
                  </Text>
                ) : null}
                {(daily.intra2?.c || 0) > 0 ? (
                  <Text style={[s.txt, { color: "#15803D", fontSize: 13 }]}>
                    🏃‍♂️ <Text style={s.bTxt}>Intra 2° Allenamento: </Text>
                    {daily.intra2.c}g carboidrati ({daily.intra2.nome || "Gel / Maltodestrine"}, {daily.intra2.ore || 0}h @ {daily.intra2.gh || 0}g/h).
                  </Text>
                ) : null}
                {((daily.post1?.p || 0) + (daily.post1?.c || 0) + (daily.post1?.f || 0)) > 0 ? (
                  <Text style={[s.txt, { color: "#15803D", fontSize: 13 }]}>
                    🥤 <Text style={s.bTxt}>Recovery 1° Allenamento: </Text>
                    {daily.post1.nome || "Recovery Shake"} ({daily.post1.p}g P / {daily.post1.c}g C{daily.post1.f > 0 ? ` / ${daily.post1.f}g L` : ""}) entro 30 minuti dalla 1ª seduta.
                  </Text>
                ) : null}
                {((daily.post2?.p || 0) + (daily.post2?.c || 0) + (daily.post2?.f || 0)) > 0 ? (
                  <Text style={[s.txt, { color: "#15803D", fontSize: 13 }]}>
                    🥤 <Text style={s.bTxt}>Recovery 2° Allenamento: </Text>
                    {daily.post2.nome || "Recovery Shake 2"} ({daily.post2.p}g P / {daily.post2.c}g C{daily.post2.f > 0 ? ` / ${daily.post2.f}g L` : ""}) entro 30 minuti dalla 2ª seduta.
                  </Text>
                ) : null}
              </View>
            ) : (
              <>
                {daily.intraC > 0 ? (
                  <Text style={[s.txt, { color: "#15803D", fontSize: 13, marginBottom: 3 }]}>
                    🍶 <Text style={s.bTxt}>{lang === 'de' ? 'Während des Trainings: ' : lang === 'fr' ? 'Pendant l’entraînement : ' : lang === 'en' ? 'During workout: ' : 'Durante l’allenamento: '}</Text>
                    {daily.intraC}g {lang === 'de' ? 'Kohlenhydrate' : lang === 'fr' ? 'glucides' : lang === 'en' ? 'carbs' : 'carboidrati'} ({daily.intraNome || "Maltodestrine / Gel"}) {lang === 'de' ? 'in Wasser in der Trinkflasche gelöst.' : lang === 'fr' ? 'dissous dans la gourde avec de l’eau.' : lang === 'en' ? 'dissolved in water bottle.' : 'sciolti in borraccia con acqua.'}
                  </Text>
                ) : null}
                {daily.postNome ? (
                  <Text style={[s.txt, { color: "#15803D", fontSize: 13 }]}>
                    🥤 <Text style={s.bTxt}>{lang === 'de' ? 'Direkt nach dem Training: ' : lang === 'fr' ? 'Post-Workout Immédiat : ' : lang === 'en' ? 'Immediate Post-Workout: ' : 'Post-Workout Immediato: '}</Text>
                    {daily.postNome}: {lang === 'de' ? 'innerhalb von 30 Minuten nach Ende des Trainings einnehmen.' : lang === 'fr' ? 'à prendre dans les 30 minutes suivant l’activité.' : lang === 'en' ? 'take within 30 minutes of finishing activity.' : 'assumere entro 30 minuti dal termine dell’attività.'}
                  </Text>
                ) : null}
              </>
            )}
          </View>
        ) : null}

        {/* ─── PROTOCOLLO INTEGRATORI ───────────────────────────────────── */}
        <View style={{ marginTop: 6, borderTopWidth: 1, borderColor: "#CBD5E1", paddingTop: 10 }}>
          <Text style={[s.bold, { fontSize: 14, marginBottom: 6 }]}>
            {lang === 'de' ? '💊 Supplement-Protokoll:' : lang === 'fr' ? '💊 Protocole de Compléments :' : lang === 'en' ? '💊 Supplement Protocol:' : '💊 Protocollo Integrazione:'}
          </Text>
          {norm.integratori && norm.integratori.length > 0 ? (
            norm.integratori.map((it) => {
              const mLabel = M.trMomentoIntegratore ? M.trMomentoIntegratore(it.momento, lang) : it.momento;
              return (
                <Text key={it.id} style={[s.txt, { fontSize: 12, marginBottom: 3 }]}>
                  • <Text style={s.bTxt}>[{mLabel}]</Text> {it.nome} ({it.dose || it.dosaggio || "standard"})
                  {it.note ? ` - ${it.note}` : ""}
                </Text>
              );
            })
          ) : (
            <Text style={[s.txt, { fontStyle: "italic", fontSize: 12 }]}>
              {lang === "de" ? "Keine Supplemente empfohlen." : lang === "fr" ? "Aucun complément conseillé." : lang === "en" ? "No supplements suggested." : "Nessun integratore consigliato."}
            </Text>
          )}
        </View>

        {/* ─── NOTE DEL NUTRIZIONISTA ───────────────────────────────────── */}
        {norm.note_dottore && norm.mostra_note_dottore !== false ? (
          <View style={{ marginTop: 10, borderTopWidth: 1, borderColor: "#CBD5E1", paddingTop: 10 }}>
            <Text style={[s.bold, { fontSize: 14, marginBottom: 4 }]}>
              {lang === 'de' ? 'Hinweise & Empfehlungen von Federico Baldassarre:' : lang === 'fr' ? 'Notes & Indications de Federico Baldassarre :' : lang === 'en' ? 'Notes & Indications from Federico Baldassarre:' : 'Note & Indicazioni di Federico Baldassarre:'}
            </Text>
            <Text style={[s.txt, { fontSize: 12, color: "#334155" }]}>
              {norm.note_dottore}
            </Text>
          </View>
        ) : null}
      </View>
        </View>
      ) : null}

      {/* ─── TASTO SINCRONIZZA PIANO MANUALE ─── */}
      {onManualSync ? (
        <View style={{ marginTop: 14 }}>
          <TouchableOpacity
            onPress={onManualSync}
            style={{
              backgroundColor: "#F0FDF4",
              borderWidth: 1,
              borderColor: "#86EFAC",
              borderRadius: 10,
              paddingVertical: 12,
              alignItems: "center",
              flexDirection: "row",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <Text style={{ fontSize: 13, fontWeight: "bold", color: "#166534" }}>
              🔄 {lang === "de" ? "Plan jetzt synchronisieren" : lang === "fr" ? "Synchroniser le Plan Maintenant" : lang === "en" ? "Sync Plan Now" : "Sincronizza Piano Ora"}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* ─── TASTO RIVEDI IL TOUR GUIDATO ─── */}
      {onOpenTour ? (
        <View style={{ marginTop: 14 }}>
          <TouchableOpacity
            onPress={onOpenTour}
            style={{
              backgroundColor: "#F8FAFC",
              borderWidth: 1,
              borderColor: "#CBD5E1",
              borderRadius: 10,
              paddingVertical: 12,
              alignItems: "center",
              flexDirection: "row",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <Text style={{ fontSize: 13, fontWeight: "bold", color: "#334155" }}>
              🎓 {lang === "de" ? "Geführte App-Tour erneut ansehen" : lang === "fr" ? "Revoir la Visite Guidée de l’App" : lang === "en" ? "Replay Guided App Tour" : "Rivedi il Tour Guidato dell’App"}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* ─── CONTATTO DIRETTO WHATSAPP CON IL DOTTORE ─── */}
      <View style={{ marginTop: 14 }}>
        <TouchableOpacity
          onPress={() => {
            const pIdLabel = nomePaziente ? `${nomePaziente} (${norm.codice})` : norm.codice;
            const waText = lang === 'it'
              ? `Ciao Federico Baldassarre, ti scrivo dal mio profilo B-sportlab (${pIdLabel}) perché ho bisogno di un confronto sul mio programma.`
              : `Hello Federico Baldassarre, I am reaching out from my B-sportlab profile (${pIdLabel}) regarding my program.`;
            Linking.openURL(`https://wa.me/${DOCTOR_WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}`);
          }}
          style={{
            backgroundColor: "#16A34A",
            borderWidth: 1,
            borderColor: "#15803D",
            borderRadius: 10,
            paddingVertical: 13,
            paddingHorizontal: 14,
            alignItems: "center",
            flexDirection: "row",
            justifyContent: "center",
            gap: 8,
          }}
        >
          <Text style={{ fontSize: 13.5, fontWeight: "bold", color: "#FFFFFF", textAlign: "center" }}>
            💬 {lang === "de" ? "Federico Baldassarre per WhatsApp kontaktieren" : lang === "fr" ? "Contacter Federico Baldassarre sur WhatsApp" : lang === "en" ? "Message Federico Baldassarre on WhatsApp" : "Contatta Federico Baldassarre su WhatsApp"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* ─── COPYRIGHT & RISERVATEZZA ─── */}
      <View style={{ marginTop: 20, marginBottom: 8, alignItems: "center" }}>
        <Text style={{ fontSize: 11, color: "#94A3B8", textAlign: "center" }}>
          {lang === 'de' ? '© 2026 B-sportlab von Federico Baldassarre. Alle Rechte vorbehalten.\nSoftware und Inhalte urheberrechtlich geschützt.' : lang === 'fr' ? '© 2026 B-sportlab par Federico Baldassarre. Tous droits réservés.\nLogiciel et contenus protégés par le droit d’auteur.' : lang === 'en' ? '© 2026 B-sportlab by Federico Baldassarre. All rights reserved.\nSoftware and contents protected by copyright.' : '© 2026 B-sportlab di Federico Baldassarre. Tutti i diritti riservati.\nSoftware e contenuti protetti da copyright.'}
        </Text>
        <Text style={{ fontSize: 10, color: "#64748B", textAlign: "center", marginTop: 6, paddingHorizontal: 10, lineHeight: 14 }}>
          {lang === 'de'
            ? 'Die App (einschließlich KI-Schätzungen, anthropometrischer Berechnungen und Makro-/Kalorienziele) dient ausschließlich Informations-, Bildungs- und Fitness-Tracking-Zwecken. Sie stellt keine Diagnose, Diätverschreibung oder medizinische Beratung dar.'
            : lang === 'fr'
            ? 'L’application (y compris les estimations IA, les calculs anthropométriques et les objectifs de macros/calories) a un but exclusivement informatif, éducatif et de suivi fitness. Elle ne fournit ni diagnostic, ni prescription diététique, ni avis médical.'
            : lang === 'en'
            ? 'This app (including AI estimates, anthropometric calculations, and macro/calorie targets) is for informational, educational, and fitness-tracking purposes only. It does not provide diagnoses, dietary prescriptions, or medical advice.'
            : 'L’app (incluse stime AI, calcoli antropometrici e obiettivi di macro/calorie) ha scopo esclusivamente informativo, educativo e di monitoraggio fitness. Non fornisce diagnosi, prescrizioni dietetiche o pareri medici.'}
        </Text>
      </View>

      {/* ─── SELETTORE LINGUA COMPATTO IN FONDO AL PROFILO ─── */}
      {setLang ? (
        <View style={{ marginTop: 16, padding: 10, backgroundColor: "#F8FAFC", borderRadius: 10, borderWidth: 1, borderColor: "#E2E8F0", alignItems: "center" }}>
          <Text style={{ fontSize: 11, fontWeight: "bold", color: "#64748B", marginBottom: 6 }}>
            🌐 {lang === "de" ? "Sprache" : lang === "en" ? "Language" : lang === "fr" ? "Langue" : "Lingua"}:
          </Text>
          <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", justifyContent: "center" }}>
            {LANGS.map(([k, lbl]) => {
              const active = lang === k;
              return (
                <TouchableOpacity
                  key={k}
                  onPress={() => setLang(k)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: active ? "#0F172A" : "#CBD5E1",
                    backgroundColor: active ? "#0F172A" : "#FFFFFF",
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: "bold", color: active ? "#FFFFFF" : "#475569" }}>
                    {lbl}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* ─── PULSANTE LOGOUT ─── */}
      {onLogout ? (
        <View style={{ marginTop: 24, paddingTop: 16, borderTopWidth: 1, borderColor: "#E2E8F0" }}>
          <TouchableOpacity
            onPress={onLogout}
            style={{
              backgroundColor: "#FFF1F2",
              borderWidth: 1,
              borderColor: "#FECDD3",
              borderRadius: 10,
              paddingVertical: 12,
              alignItems: "center",
            }}
          >
            <Text style={{ color: "#BE123C", fontWeight: "bold", fontSize: 13 }}>
              🚪 {t.exitBtn || "Esci dall'Account"}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

// ─── 1. VISTA COMPONI PIATTO SEMPLICE ───────────────────────────────────────
export function ComponiPiattoView({
  daily,
  flt = [],
  bad = [],
  isFixedMode = false,
  consumedItems = {},
  onToggleConsumed,
  diaryEntries = {},
  onRemoveDiaryEntry = null,
  consumedRecipes = {},
  onRemoveConsumedRecipe = null,
  skippedMeals = [],
  onToggleSkipMeal = null,
  onSaveDayToMenu = null,
  todayDayKey = 'Lun',
  lang = 'it',
}) {
  const t = UI[lang] || UI.it;
  const plateMeals = useMemo(() => {
    return M.buildComponiPiattoMeals(daily, flt, bad, skippedMeals);
  }, [daily, flt, bad, skippedMeals]);

  const mealOrder = useMemo(() => {
    const baseOrder = M.getComponiMealsOrder ? M.getComponiMealsOrder(daily) : M.MEALS;
    const keys = Object.keys(plateMeals || {});
    if (keys.length > 0) {
      return baseOrder.filter((m) => Boolean(plateMeals[m]));
    }
    return baseOrder;
  }, [plateMeals, daily]);

  const [activeMeal, setActiveMeal] = useState(mealOrder[0] || 'Colazione');
  const [altModalCat, setAltModalCat] = useState(null);
  const [altModalSearchOpen, setAltModalSearchOpen] = useState(false);
  const [altModalQuery, setAltModalQuery] = useState('');
  const [showSaladTip, setShowSaladTip] = useState(false);
  const [savedPlateMenuMsg, setSavedPlateMenuMsg] = useState('');

  const effectiveMeal = mealOrder.includes(activeMeal) ? activeMeal : (mealOrder[0] || 'Colazione');

  const openAltModal = (catKey) => {
    setAltModalCat(catKey);
    setAltModalSearchOpen(false);
    setAltModalQuery('');
  };

  const closeAltModal = () => {
    setAltModalCat(null);
    setAltModalSearchOpen(false);
    setAltModalQuery('');
  };

  const mealIcons = {
    Colazione: '🌅',
    'Spuntino mattina': '🍎',
    Pranzo: '☀️',
    Merenda: '🍏',
    Cena: '🌙',
    'Pre-nanna': '🫐',
  };

  const renderPlateItem = (m, item, isPrimary = true, solved = null) => {
    const isChecked = Boolean(consumedItems[`${m}_${item.id}`]);
    const shortCooked = trCookedShort(item.cookedLabel, lang);
    const displayG = solved?.gramsById?.[item.id] !== undefined ? solved.gramsById[item.id] : item.gCrudo;
    const effCotto = solved?.gCottoById?.[item.id] !== undefined ? solved.gCottoById[item.id] : item.gCotto;
    const effMacros = solved?.macrosById?.[item.id] || { c: item.c || 0, p: item.p || 0, f: item.f || 0, kcal: item.kcal || 0 };
    const isZeroCovered = displayG === 0;
    const itemWithSolved = { ...item, gCrudo: displayG, gCotto: effCotto, c: effMacros.c, p: effMacros.p, f: effMacros.f, kcal: effMacros.kcal };

    return (
      <TouchableOpacity
        key={item.id}
        disabled={isFixedMode || (isZeroCovered && !isChecked)}
        onPress={() => onToggleConsumed && onToggleConsumed(m, item.id, itemWithSolved)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingVertical: 9,
          paddingHorizontal: 10,
          borderRadius: 8,
          backgroundColor: isChecked ? '#DCFCE7' : (isZeroCovered ? '#F8FAFC' : (isPrimary ? '#FFFFFF' : '#FFFDF5')),
          marginBottom: 5,
          borderWidth: 1,
          borderColor: isChecked ? '#16A34A' : (isZeroCovered ? '#E2E8F0' : (isPrimary ? '#E2E8F0' : '#FDE68A')),
          opacity: isZeroCovered && !isChecked ? 0.72 : 1,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0, marginRight: 8 }}>
          {!isFixedMode ? (
            <Text style={{ fontSize: 16 }}>{isChecked ? '☑️' : (isZeroCovered ? '✅' : '⚪')}</Text>
          ) : (
            <Text style={{ color: '#64748B', fontSize: 14 }}>•</Text>
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 13.5, fontWeight: '700', color: isZeroCovered ? '#64748B' : '#0F172A' }}>
              {trFood(item.nome, lang)}
            </Text>
            {isZeroCovered ? (
              <Text style={{ fontSize: 10.5, color: '#16A34A', fontWeight: '600', marginTop: 1 }}>
                ✅ {lang === 'de' ? 'Bereits durch gewählte Lebensmittel abgedeckt' : lang === 'fr' ? 'Déjà couvert par les aliments choisis' : lang === 'en' ? 'Already covered by selected foods' : 'Già coperto dagli alimenti scelti'}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={{ alignItems: 'flex-end', flexShrink: 0, minWidth: 64 }}>
          <View style={{ backgroundColor: isChecked ? '#BBF7D0' : (isZeroCovered ? '#E2E8F0' : '#F1F5F9'), paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6 }}>
            <Text style={{ fontSize: 12.5, fontWeight: '800', color: isZeroCovered ? '#64748B' : '#0F172A' }}>
              {isZeroCovered ? '0g' : `${displayG}g`}{!isZeroCovered && item.isCookable ? <Text style={{ fontSize: 11, fontWeight: '500', color: '#475569' }}> {lang === 'de' ? 'roh' : lang === 'fr' ? 'cru' : lang === 'en' ? 'raw' : 'crudo'}</Text> : null}
            </Text>
          </View>
          {!isZeroCovered && item.isCookable && effCotto !== displayG ? (
            <Text style={{ fontSize: 11, color: '#0284C7', fontWeight: '600', marginTop: 2 }}>
              ~{effCotto}g {shortCooked}
            </Text>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  };

  const m = effectiveMeal;
  const mealData = plateMeals[m];
  if (!mealData) return null;

  const isPeri = mealData.isPeriWorkout;
  const prefix = `${m}_`;
  const mealCheckedIds = Object.keys(consumedItems || {})
    .filter((k) => k.startsWith(prefix) && consumedItems[k])
    .map((k) => k.slice(prefix.length));
  const mealDiaryEntries = diaryEntries[m] || [];
  const mealConsumedRecipe = consumedRecipes?.[m] || null;
  const diaryExtra = mealDiaryEntries.reduce(
    (acc, e) => ({
      c: acc.c + (Number(e.c) || 0),
      p: acc.p + (Number(e.p) || 0),
      f: acc.f + (Number(e.f) || 0),
    }),
    {
      c: Number(mealConsumedRecipe?.totC ?? mealConsumedRecipe?.c ?? 0) || 0,
      p: Number(mealConsumedRecipe?.totP ?? mealConsumedRecipe?.p ?? 0) || 0,
      f: Number(mealConsumedRecipe?.totF ?? mealConsumedRecipe?.f ?? 0) || 0,
    }
  );
  const solved = M.solveComponiPiattoMeal
    ? M.solveComponiPiattoMeal(mealData, mealCheckedIds, diaryExtra)
    : null;

  const checkedSet = new Set(mealCheckedIds);
  const allMealFoodItems = [
    ...(mealData.carbo?.primary || []),
    ...(mealData.carbo?.alternatives || []),
    ...(mealData.protein?.primary || []),
    ...(mealData.protein?.alternatives || []),
    ...(mealData.fat?.primary || []),
    ...(mealData.fat?.alternatives || []),
    ...(mealData.fruits?.primary || []),
    ...(mealData.fruits?.alternatives || []),
  ].filter((x) => x && x.id);

  const selectedReadyItems = [];
  const seenReadyIds = new Set();
  allMealFoodItems.forEach((it) => {
    if (!checkedSet.has(it.id) || seenReadyIds.has(it.id)) return;
    seenReadyIds.add(it.id);
    const displayG = solved?.gramsById?.[it.id] !== undefined ? solved.gramsById[it.id] : it.gCrudo;
    const effCotto = solved?.gCottoById?.[it.id] !== undefined ? solved.gCottoById[it.id] : it.gCotto;
    const shortCooked = trCookedShort(it.cookedLabel, lang);
    if (displayG > 0) {
      selectedReadyItems.push({ ...it, displayG, effCotto, shortCooked });
    }
  });

  // Stato sintetico guidato del pasto (senza macro tecnici)
  const hasCarboSection = (mealData.carbo?.primary?.length || 0) > 0;
  const hasProtSection = (mealData.protein?.primary?.length || 0) > 0;
  const hasFatSection = (mealData.fat?.primary?.length || 0) > 0;

  const hasCheckedC = [...(mealData.carbo?.primary || []), ...(mealData.carbo?.alternatives || [])].some((x) => checkedSet.has(x.id));
  const hasCheckedP = [...(mealData.protein?.primary || []), ...(mealData.protein?.alternatives || [])].some((x) => checkedSet.has(x.id));
  const hasCheckedF = [...(mealData.fat?.primary || []), ...(mealData.fat?.alternatives || [])].some((x) => checkedSet.has(x.id));

  const carboDone = !hasCarboSection || Boolean(solved?.covered?.carbo) || (hasCheckedC && !solved?.needsMoreCarboWithChecked);
  const protDone = !hasProtSection || Boolean(solved?.covered?.protein) || (hasCheckedP && !solved?.needsMoreProteinWithChecked);
  const fatDone = !hasFatSection || Boolean(solved?.covered?.fat) || hasCheckedF;

  const needsSecondCarbo = Boolean(hasCheckedC && solved?.needsMoreCarboWithChecked);
  const needsSecondProt = Boolean(hasCheckedP && solved?.needsMoreProteinWithChecked);

  const missingSteps = [];
  if (!carboDone) {
    missingSteps.push(
      needsSecondCarbo
        ? (lang === 'de' ? '2. Kohlenhydratquelle' : lang === 'fr' ? '2ᵉ source de glucides' : lang === 'en' ? '2nd carb source' : '2ª fonte di carboidrati')
        : (lang === 'de' ? 'Kohlenhydrate' : lang === 'fr' ? 'Glucides' : lang === 'en' ? 'Carbs' : 'Carboidrati')
    );
  }
  if (!protDone) {
    missingSteps.push(
      needsSecondProt
        ? (lang === 'de' ? '2. Eiweißquelle' : lang === 'fr' ? '2ᵉ source de protéines' : lang === 'en' ? '2nd protein source' : '2ª fonte proteica')
        : (lang === 'de' ? 'Eiweiß' : lang === 'fr' ? 'Protéines' : lang === 'en' ? 'Protein' : 'Proteine')
    );
  }
  if (!fatDone) missingSteps.push(lang === 'de' ? 'Gesunde Fette' : lang === 'fr' ? 'Bons lipides' : lang === 'en' ? 'Healthy fats' : 'Grassi buoni');

  const isSkipped = Boolean(mealData?.isSkipped || (Array.isArray(skippedMeals) && skippedMeals.includes(m)));
  const canSkipMeal = Boolean(!isFixedMode && onToggleSkipMeal && m !== 'Pre-nanna' && mealCheckedIds.length === 0 && mealDiaryEntries.length === 0 && !mealConsumedRecipe);
  const isMealComplete = !isSkipped && missingSteps.length === 0 && (mealCheckedIds.length > 0 || mealDiaryEntries.length > 0 || Boolean(mealConsumedRecipe) || (solved && solved.checkedCount > 0));

  return (
    <View style={{ marginBottom: 20 }}>
      {/* Selettore Pasto Singolo (Tab orizzontali) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 6, marginBottom: 12, paddingVertical: 2 }}
      >
        {mealOrder.map((mealKey) => {
          const isAct = mealKey === m;
          const isKeySkipped = Array.isArray(skippedMeals) && skippedMeals.includes(mealKey);
          const mealHasItems = !isKeySkipped && (Object.keys(consumedItems || {}).some((k) => k.startsWith(`${mealKey}_`) && consumedItems[k]) || (diaryEntries[mealKey] || []).length > 0);
          return (
            <TouchableOpacity
              key={mealKey}
              onPress={() => setActiveMeal(mealKey)}
              style={{
                paddingVertical: 8,
                paddingHorizontal: 12,
                borderRadius: 10,
                borderWidth: 1.5,
                borderColor: isAct ? '#0F172A' : (isKeySkipped ? '#F59E0B' : (mealHasItems ? '#16A34A' : '#CBD5E1')),
                backgroundColor: isAct ? '#0F172A' : (isKeySkipped ? '#FEF3C7' : (mealHasItems ? '#F0FDF4' : '#FFFFFF')),
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
              }}
            >
              <Text style={{ fontSize: 13 }}>{isKeySkipped ? '⏭️' : (mealIcons[mealKey] || '🍽️')}</Text>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: isAct ? '#FFFFFF' : (isKeySkipped ? '#92400E' : (mealHasItems ? '#166534' : '#334155')) }}>
                {t.meals[mealKey] || mealKey}{mealHasItems ? ' ✓' : ''}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View
        style={[
          s.card,
          {
            borderWidth: isPeri ? 2 : 1,
            borderColor: isPeri ? '#F59E0B' : (isSkipped ? '#FCD34D' : '#E2E8F0'),
            marginBottom: 16,
          },
        ]}
      >
        {/* Intestazione Pasto */}
        <View style={[s.rowBet, { flexWrap: 'wrap', gap: 6 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={{ fontSize: 18 }}>{isSkipped ? '⏭️' : (mealIcons[m] || '🍽️')}</Text>
            <Text style={[s.sec, { fontSize: 16, marginBottom: 0 }]}>{(t.meals[m] || m).toUpperCase()}</Text>
          </View>
          {!isFixedMode && isMealComplete ? (
            <View style={{ backgroundColor: '#DCFCE7', paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6 }}>
              <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#166534' }}>
                ✅ {lang === 'de' ? 'Vollständig' : lang === 'fr' ? 'Complet' : lang === 'en' ? 'Complete' : 'Completo'}
              </Text>
            </View>
          ) : canSkipMeal && !isSkipped ? (
            <TouchableOpacity
              onPress={() => onToggleSkipMeal(m)}
              style={{ backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#F59E0B', paddingVertical: 4, paddingHorizontal: 9, borderRadius: 8 }}
            >
              <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#B45309' }}>
                ⏭️ {lang === 'de' ? 'Mahlzeit auslassen' : lang === 'fr' ? 'Sauter ce repas' : lang === 'en' ? 'Skip this meal' : 'Salto questo pasto'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Ricetta mangiata dal Ricettario per questo pasto */}
        {mealConsumedRecipe ? (
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingVertical: 6,
              paddingHorizontal: 8,
              backgroundColor: '#F0FDF4',
              borderRadius: 6,
              marginTop: 6,
              borderWidth: 1,
              borderColor: '#86EFAC',
            }}
          >
            <View style={{ flex: 1, minWidth: 0, marginRight: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>
                🥗 {mealConsumedRecipe.title || (trRecipeText(mealConsumedRecipe, lang)?.title) || 'Ricetta'}
              </Text>
              {mealConsumedRecipe.ingredientsLabel ? (
                <Text style={{ fontSize: 10.5, color: '#15803D', marginTop: 1 }}>
                  {mealConsumedRecipe.ingredientsLabel}
                </Text>
              ) : null}
              <Text style={{ fontSize: 10.5, color: '#166534', marginTop: 1 }}>
                {Math.round(mealConsumedRecipe.kcal || 0)} kcal | {macroLetters(lang).p} {Math.round(mealConsumedRecipe.totP ?? mealConsumedRecipe.p ?? 0)}g | {macroLetters(lang).c} {Math.round(mealConsumedRecipe.totC ?? mealConsumedRecipe.c ?? 0)}g | {macroLetters(lang).f} {Math.round(mealConsumedRecipe.totF ?? mealConsumedRecipe.f ?? 0)}g
              </Text>
            </View>
            {!isFixedMode && onRemoveConsumedRecipe ? (
              <TouchableOpacity onPress={() => onRemoveConsumedRecipe(m)}>
                <Text style={{ color: '#EF4444', fontSize: 14, fontWeight: 'bold', padding: 4 }}>✕</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        {/* Voci già registrate nel Diario Libero per questo pasto */}
        {mealDiaryEntries.map((entry) => (
          <View
            key={entry.id}
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingVertical: 5,
              paddingHorizontal: 8,
              backgroundColor: '#EFF6FF',
              borderRadius: 6,
              marginTop: 6,
              borderWidth: 1,
              borderColor: '#BFDBFE',
            }}
          >
            <View style={{ flex: 1, minWidth: 0, marginRight: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: '#1E3A8A' }}>
                📖 {trFood(entry.nome, lang)} ({entry.grams}g {entry.isCooked ? (lang === 'de' ? 'gegart' : lang === 'fr' ? 'cuit' : lang === 'en' ? 'cooked' : 'cotto') : (lang === 'de' ? 'roh' : lang === 'fr' ? 'cru' : lang === 'en' ? 'raw' : 'crudo')})
              </Text>
              <Text style={{ fontSize: 10.5, color: '#3B82F6' }}>
                {entry.kcal} kcal | {macroLetters(lang).p} {entry.p}g | {macroLetters(lang).c} {entry.c}g | {macroLetters(lang).f} {entry.f}g
              </Text>
            </View>
            {!isFixedMode && onRemoveDiaryEntry ? (
              <TouchableOpacity onPress={() => onRemoveDiaryEntry(m, entry.id)}>
                <Text style={{ color: '#EF4444', fontSize: 14, fontWeight: 'bold', padding: 4 }}>✕</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ))}

        {isSkipped ? (
          <View style={{ backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#F59E0B', borderRadius: 10, padding: 12, marginTop: 10 }}>
            <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#92400E', marginBottom: 4 }}>
              ⏭️ {lang === 'de' ? 'Mahlzeit ausgelassen – Energie umverteilt' : lang === 'fr' ? 'Repas sauté – apports redistribués' : lang === 'en' ? 'Meal skipped – calories redistributed' : 'Pasto saltato — calorie ridistribuite negli altri pasti'}
            </Text>
            <Text style={{ fontSize: 12, color: '#78350F', lineHeight: 17, marginBottom: 10 }}>
              {lang === 'de'
                ? 'Die Makros dieser Mahlzeit wurden automatisch auf deine übrigen aktiven Mahlzeiten des Tages verteilt, damit du nichts verlierst.'
                : lang === 'fr'
                ? 'Les apports de ce repas ont été automatiquement répartis sur vos autres repas actifs de la journée.'
                : lang === 'en'
                ? 'This meal’s calories and macros were automatically spread across your remaining active meals today so you don’t fall short.'
                : 'Le calorie e i macro di questo pasto sono stati ridistribuiti automaticamente sugli altri pasti attivi di oggi, così non perdi energia.'}
            </Text>
            {onToggleSkipMeal ? (
              <TouchableOpacity
                onPress={() => onToggleSkipMeal(m)}
                style={{ backgroundColor: '#0F172A', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, alignSelf: 'flex-start' }}
              >
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#FFFFFF' }}>
                  ↺ {lang === 'de' ? 'Mahlzeit wiederherstellen' : lang === 'fr' ? 'Rétablir ce repas' : lang === 'en' ? 'Restore this meal' : 'Ripristina questo pasto'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <>
        {/* Stato Sintetico Guidato (compatto) */}
        {!isFixedMode && m !== 'Pre-nanna' ? (
          <View
            style={{
              backgroundColor: isMealComplete ? '#DCFCE7' : (mealCheckedIds.length > 0 ? '#EFF6FF' : '#F8FAFC'),
              borderWidth: 1,
              borderColor: isMealComplete ? '#86EFAC' : (mealCheckedIds.length > 0 ? '#BFDBFE' : '#E2E8F0'),
              borderRadius: 8,
              paddingVertical: 6,
              paddingHorizontal: 10,
              marginTop: 8,
            }}
          >
            <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: isMealComplete ? '#166534' : (mealCheckedIds.length > 0 ? '#1E40AF' : '#475569') }}>
              {mealCheckedIds.length === 0
                ? (lang === 'de'
                    ? '👆 Tippe auf deine Auswahl oder öffne „Alternativen“'
                    : lang === 'fr'
                    ? '👆 Touchez vos aliments ou ouvrez « Alternatives »'
                    : lang === 'en'
                    ? '👆 Tap your foods or open “Alternatives”'
                    : '👆 Tocca gli alimenti o apri «Alternative»')
                : isMealComplete
                ? (lang === 'de'
                    ? '✅ Mahlzeit komplett!'
                    : lang === 'fr'
                    ? '✅ Repas complet !'
                    : lang === 'en'
                    ? '✅ Meal complete!'
                    : '✅ Pasto completo!')
                : (lang === 'de'
                    ? `➕ Fehlt noch: ${missingSteps.join(' • ')}`
                    : lang === 'fr'
                    ? `➕ À choisir : ${missingSteps.join(' • ')}`
                    : lang === 'en'
                    ? `➕ Remaining: ${missingSteps.join(' • ')}`
                    : `➕ Manca: ${missingSteps.join(' • ')}`)}
            </Text>
          </View>
        ) : null}

        {/* Banner Peri-Workout per Atleta se applicabile */}
        {isPeri ? (
          <View
            style={{
              backgroundColor: '#FEF3C7',
              borderWidth: 1,
              borderColor: '#F59E0B',
              borderRadius: 6,
              padding: 6,
              marginTop: 8,
              marginBottom: 4,
            }}
          >
            <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#B45309', textAlign: 'center' }}>
              {lang === 'de' ? '⚡ Peri-Workout-Mahlzeit' : lang === 'fr' ? '⚡ Repas Péri-Workout' : lang === 'en' ? '⚡ Peri-Workout Meal' : '⚡ Pasto Peri-Workout'}
            </Text>
          </View>
        ) : null}

        {/* Idea Insalatona Completa (compatta 1 riga espandibile, solo giorni di riposo, Pranzo/Cena) */}
        {!daily?.hasWorkout && (m === 'Pranzo' || m === 'Cena') ? (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setShowSaladTip((v) => !v)}
            style={{
              backgroundColor: '#ECFDF5',
              borderWidth: 1,
              borderColor: '#6EE7B7',
              borderRadius: 8,
              paddingVertical: 6,
              paddingHorizontal: 10,
              marginTop: 8,
              marginBottom: 2,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#065F46' }}>
                🥗 {lang === 'de'
                  ? 'Tipp: Alles als großer Salatteller'
                  : lang === 'fr'
                  ? 'Astuce : En grande salade complète'
                  : lang === 'en'
                  ? 'Tip: Make it a complete bowl salad'
                  : 'Idea giorno di riposo: Insalatona Completa'}
              </Text>
              <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#047857' }}>{showSaladTip ? '▲' : '▾'}</Text>
            </View>
            {showSaladTip ? (
              <Text style={{ fontSize: 11, color: '#047857', marginTop: 4, lineHeight: 15 }}>
                {lang === 'de'
                  ? 'Kombiniere deine Protein-, Kohlenhydrat- und Fettquelle in einer großen Schüssel mit viel Blattsalat/Gemüse.'
                  : lang === 'fr'
                  ? 'Rassemblez protéines, glucides et lipides dans un grand bol avec crudités et salade verte.'
                  : lang === 'en'
                  ? 'Combine your protein, carb and fat choices in one cold bowl over generous greens & veggies.'
                  : 'Puoi unire Proteina + Carboidrato + Grassi in un’unica ciotola fredda su base di verdure/lattuga con limone o aceto.'}
              </Text>
            ) : null}
          </TouchableOpacity>
        ) : null}

        {/* 1, 2, 3: SEZIONI MACRO PULITE (1 PRINCIPALE + EVENTUALI SCELTE + MODAL ALTERNATIVE) */}
        {(() => {
          const macroSections = [
            {
              catKey: 'C',
              title: lang === 'de' ? '🌾 KOHLENHYDRATE' : lang === 'fr' ? '🌾 GLUCIDES' : lang === 'en' ? '🌾 CARBS' : '🌾 CARBOIDRATI',
              titleColor: '#B45309',
              altBg: '#FFFBEB',
              altBorder: '#FDE68A',
              altLinkColor: '#D97706',
              isCovered: Boolean(solved?.covered?.carbo),
              coveredLabel: lang === 'de' ? '✅ OK' : lang === 'fr' ? '✅ OK' : lang === 'en' ? '✅ Done' : '✅ Coperti',
              catData: mealData.carbo,
              placeholder: lang === 'de' ? '🔍 Kohlenhydrate suchen...' : lang === 'fr' ? '🔍 Chercher glucide...' : lang === 'en' ? '🔍 Search carbs...' : '🔍 Cerca carboidrato...',
            },
            {
              catKey: 'P',
              title: lang === 'de' ? '🥩 EIWEISS' : lang === 'fr' ? '🥩 PROTÉINES' : lang === 'en' ? '🥩 PROTEIN' : '🥩 PROTEINE',
              titleColor: '#1E40AF',
              altBg: '#EFF6FF',
              altBorder: '#BFDBFE',
              altLinkColor: '#2563EB',
              isCovered: Boolean(solved?.covered?.protein),
              coveredLabel: lang === 'de' ? '✅ OK' : lang === 'fr' ? '✅ OK' : lang === 'en' ? '✅ Done' : '✅ Coperte',
              catData: mealData.protein,
              placeholder: lang === 'de' ? '🔍 Eiweiß suchen...' : lang === 'fr' ? '🔍 Chercher protéine...' : lang === 'en' ? '🔍 Search protein...' : '🔍 Cerca proteina...',
            },
            {
              catKey: 'F',
              title: lang === 'de' ? '🫒 FETTE' : lang === 'fr' ? '🫒 LIPIDES' : lang === 'en' ? '🫒 FATS' : '🫒 GRASSI BUONI',
              titleColor: '#15803D',
              altBg: '#F0FDF4',
              altBorder: '#BBF7D0',
              altLinkColor: '#16A34A',
              isCovered: Boolean(solved?.covered?.fat),
              coveredLabel: lang === 'de' ? '✅ OK' : lang === 'fr' ? '✅ OK' : lang === 'en' ? '✅ Done' : '✅ Coperti',
              catData: mealData.fat,
              placeholder: lang === 'de' ? '🔍 Fette suchen...' : lang === 'fr' ? '🔍 Chercher lipide...' : lang === 'en' ? '🔍 Search fat...' : '🔍 Cerca grasso...',
            },
          ];

          const activeModalSec = altModalCat === 'FR'
            ? {
                catKey: 'FR',
                title: lang === 'de' ? '🫐 ABENDOBST' : lang === 'fr' ? '🫐 FRUITS DU SOIR' : lang === 'en' ? '🫐 EVENING FRUIT' : '🫐 FRUTTA SERALE',
                titleColor: '#7E22CE',
                altBg: '#FAF5FF',
                altBorder: '#E9D5FF',
                altLinkColor: '#7E22CE',
                isCovered: false,
                coveredLabel: '',
                catData: mealData.fruits,
                placeholder: lang === 'de' ? '🔍 Obst suchen...' : lang === 'fr' ? '🔍 Chercher fruit...' : lang === 'en' ? '🔍 Search fruit...' : '🔍 Cerca frutto...',
              }
            : macroSections.find((x) => x.catKey === altModalCat) || null;

          const modalAllItems = activeModalSec
            ? [...(activeModalSec.catData?.primary || []), ...(activeModalSec.catData?.alternatives || [])]
            : [];
          const normModalQ = altModalQuery.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          const modalFilteredItems = normModalQ
            ? modalAllItems.filter((it) => {
                const rawName = String(it.nome || '');
                const locName = trFood(rawName, lang);
                const hay = `${rawName} ${locName}`
                  .toLowerCase()
                  .normalize('NFD')
                  .replace(/[\u0300-\u036f]/g, '');
                return hay.includes(normModalQ);
              })
            : [
                ...modalAllItems.filter((it) => checkedSet.has(it.id)),
                ...modalAllItems.filter((it) => !checkedSet.has(it.id)),
              ];
          const modalCheckedCount = modalAllItems.filter((it) => checkedSet.has(it.id)).length;

          return (
            <>
              {macroSections.map((sec) => {
                if (!sec.catData?.primary?.length) return null;
                const allSecItems = [...(sec.catData.primary || []), ...(sec.catData.alternatives || [])];
                const checkedSecItems = allSecItems.filter((it) => checkedSet.has(it.id));
                const visibleSecItems = checkedSecItems.length > 0 ? checkedSecItems : (sec.catData.primary || []);
                const altCount = (sec.catData.alternatives || []).length;

                return (
                  <View key={sec.catKey} style={{ marginTop: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, gap: 6 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
                        <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: sec.titleColor }}>
                          {sec.title}
                        </Text>
                        {sec.isCovered ? (
                          <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4 }}>
                            <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#166534' }}>{sec.coveredLabel}</Text>
                          </View>
                        ) : null}
                      </View>
                      {altCount > 0 ? (
                        <TouchableOpacity
                          onPress={() => openAltModal(sec.catKey)}
                          style={{
                            backgroundColor: sec.altBg,
                            borderWidth: 1,
                            borderColor: sec.altBorder,
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                            borderRadius: 7,
                          }}
                        >
                          <Text style={{ fontSize: 11, fontWeight: 'bold', color: sec.altLinkColor }}>
                            🔄 {lang === 'de' ? 'Ändern / Mehr' : lang === 'fr' ? 'Changer / Plus' : lang === 'en' ? 'Alternatives' : 'Alternative'} ({altCount})
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>

                    {!isFixedMode && ((sec.catKey === 'C' && needsSecondCarbo) || (sec.catKey === 'P' && needsSecondProt)) ? (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => openAltModal(sec.catKey)}
                        style={{
                          backgroundColor: '#FEF3C7',
                          borderWidth: 1,
                          borderColor: '#F59E0B',
                          borderRadius: 6,
                          paddingVertical: 5,
                          paddingHorizontal: 8,
                          marginBottom: 6,
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#B45309' }}>
                          {sec.catKey === 'C'
                            ? (lang === 'de'
                                ? '⚠️ Höchstportion erreicht: tippe hier für eine 2. Kohlenhydratquelle.'
                                : lang === 'fr'
                                ? '⚠️ Portion max : touchez ici pour une 2ᵉ source de glucides.'
                                : lang === 'en'
                                ? '⚠️ Max portion reached: tap here to add a 2nd carb source.'
                                : '⚠️ Porzione massima raggiunta: tocca qui per aggiungere una 2ª fonte di carboidrati.')
                            : (lang === 'de'
                                ? '⚠️ Höchstportion erreicht: tippe hier für eine 2. Eiweißquelle.'
                                : lang === 'fr'
                                ? '⚠️ Portion max : touchez ici pour une 2ᵉ source de protéines.'
                                : lang === 'en'
                                ? '⚠️ Max portion reached: tap here to add a 2nd protein source.'
                                : '⚠️ Porzione massima raggiunta: tocca qui per aggiungere una 2ª fonte proteica.')}
                        </Text>
                      </TouchableOpacity>
                    ) : null}

                    {visibleSecItems.map((item) => renderPlateItem(m, item, sec.catData.primary.some((p) => p.id === item.id), solved))}
                  </View>
                );
              })}

              {/* Finestra Modale Alternative + Ricerca compatta con icona 🔍 */}
              <Modal visible={Boolean(activeModalSec)} transparent animationType="slide" onRequestClose={closeAltModal}>
                <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.55)', justifyContent: 'flex-end' }}>
                  <View style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: 18, borderTopRightRadius: 18, maxHeight: '86%', padding: 14 }}>
                    {activeModalSec ? (
                      <>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, gap: 8 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                            <Text style={{ fontSize: 15, fontWeight: '800', color: activeModalSec.titleColor }}>
                              {activeModalSec.title}
                            </Text>
                            {activeModalSec.isCovered ? (
                              <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 }}>
                                <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#166534' }}>{activeModalSec.coveredLabel}</Text>
                              </View>
                            ) : null}
                          </View>
                          <TouchableOpacity
                            onPress={() => {
                              const nextOpen = !altModalSearchOpen;
                              setAltModalSearchOpen(nextOpen);
                              if (!nextOpen) setAltModalQuery('');
                            }}
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: 9,
                              backgroundColor: altModalSearchOpen ? '#0F172A' : '#F1F5F9',
                              borderWidth: 1,
                              borderColor: altModalSearchOpen ? '#0F172A' : '#CBD5E1',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Text style={{ fontSize: 15, color: altModalSearchOpen ? '#A3E635' : '#0F172A' }}>🔍</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={closeAltModal}
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: 9,
                              backgroundColor: '#F1F5F9',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Text style={{ fontSize: 15, fontWeight: 'bold', color: '#475569' }}>✕</Text>
                          </TouchableOpacity>
                        </View>

                        {altModalSearchOpen ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 6 }}>
                            <TextInput
                              autoFocus
                              value={altModalQuery}
                              onChangeText={setAltModalQuery}
                              placeholder={activeModalSec.placeholder}
                              placeholderTextColor="#94A3B8"
                              style={{
                                flex: 1,
                                backgroundColor: '#F8FAFC',
                                borderWidth: 1,
                                borderColor: '#CBD5E1',
                                borderRadius: 9,
                                paddingVertical: 8,
                                paddingHorizontal: 12,
                                fontSize: 13,
                                color: '#0F172A',
                                outlineStyle: 'none',
                              }}
                            />
                            {altModalQuery ? (
                              <TouchableOpacity
                                onPress={() => setAltModalQuery('')}
                                style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 9, backgroundColor: '#E2E8F0' }}
                              >
                                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#475569' }}>✕</Text>
                              </TouchableOpacity>
                            ) : null}
                          </View>
                        ) : null}

                        {!isFixedMode && ((activeModalSec.catKey === 'C' && needsSecondCarbo) || (activeModalSec.catKey === 'P' && needsSecondProt)) ? (
                          <View style={{ backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#F59E0B', borderRadius: 8, padding: 8, marginBottom: 8 }}>
                            <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#B45309' }}>
                              {activeModalSec.catKey === 'C'
                                ? (lang === 'de' ? '⚠️ Wähle eine 2. Kohlenhydratquelle.' : lang === 'fr' ? '⚠️ Ajoutez une 2ᵉ source de glucides.' : lang === 'en' ? '⚠️ Select a 2nd carb source.' : '⚠️ Seleziona anche una 2ª fonte di carboidrati.')
                                : (lang === 'de' ? '⚠️ Wähle eine 2. Eiweißquelle.' : lang === 'fr' ? '⚠️ Ajoutez une 2ᵉ source de protéines.' : lang === 'en' ? '⚠️ Select a 2nd protein source.' : '⚠️ Seleziona anche una 2ª fonte proteica.')}
                            </Text>
                          </View>
                        ) : null}

                        <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator>
                          {modalFilteredItems.length > 0 ? (
                            modalFilteredItems.map((item) =>
                              renderPlateItem(m, item, (activeModalSec.catData?.primary || []).some((p) => p.id === item.id), solved)
                            )
                          ) : (
                            <Text style={{ fontSize: 12, color: '#64748B', fontStyle: 'italic', textAlign: 'center', paddingVertical: 16 }}>
                              {lang === 'de' ? 'Kein Lebensmittel gefunden.' : lang === 'fr' ? 'Aucun aliment trouvé.' : lang === 'en' ? 'No food found.' : 'Nessun alimento trovato.'}
                            </Text>
                          )}
                        </ScrollView>

                        <TouchableOpacity
                          onPress={closeAltModal}
                          style={{
                            marginTop: 10,
                            backgroundColor: '#0F172A',
                            paddingVertical: 11,
                            borderRadius: 10,
                            alignItems: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#A3E635' }}>
                            ✓ {lang === 'de' ? 'Bestätigen' : lang === 'fr' ? 'Valider' : lang === 'en' ? 'Done' : 'Conferma'}
                            {modalCheckedCount > 0 ? ` (${modalCheckedCount})` : ''}
                          </Text>
                        </TouchableOpacity>
                      </>
                    ) : null}
                  </View>
                </View>
              </Modal>
            </>
          );
        })()}

        {/* 4. VERDURE (Pranzo e Cena) */}
        {mealData.veggies?.primary?.length > 0 ? (
          <View style={{ marginTop: 12, backgroundColor: '#F8FAFC', padding: 8, borderRadius: 8, borderWidth: 1, borderColor: '#E2E8F0' }}>
            <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A', marginBottom: 2 }}>
              {lang === 'de' ? '🥗 GEMÜSE NACH BELIEBEN:' : lang === 'fr' ? '🥗 LÉGUMES À VOLONTÉ :' : lang === 'en' ? '🥗 VEGETABLES AS DESIRED:' : '🥗 VERDURE A PIACERE:'}
            </Text>
            <Text style={{ fontSize: 11.5, color: '#334155' }}>
              {lang === 'de' ? '~200g oder freie Menge roh bzw. gedämpft (Zucchini, gemischter Salat, Fenchel, Tomaten, Spinat).' : lang === 'fr' ? '~200g ou consommation libre crus ou à la vapeur (courgettes, salade mixte, fenouil, tomates, épinards).' : lang === 'en' ? '~200g or free intake raw or steamed (zucchini, mixed salad, fennel, tomatoes, spinach).' : '~200g o libera assunzione a crudo o al vapore (zucchine, insalata mista, finocchi, pomodori, spinaci).'}
            </Text>
          </View>
        ) : null}

        {/* 5. FRUTTA PRE-NANNA / FRUTTA FRESCA */}
        {mealData.fruits?.primary?.length > 0 ? (
          m === 'Pre-nanna' && mealData.fruits.primary[0].id ? (
            <View style={{ marginTop: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
                <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#9333EA' }}>
                  {lang === 'de' ? '🫐 ABENDOBST (60g)' : lang === 'fr' ? '🫐 FRUITS DU SOIR (60g)' : lang === 'en' ? '🫐 EVENING FRUIT (60g)' : '🫐 FRUTTA SERALE (60g)'}
                </Text>
                {mealData.fruits.alternatives?.length > 0 ? (
                  <TouchableOpacity
                    onPress={() => openAltModal('FR')}
                    style={{ backgroundColor: '#FAF5FF', borderWidth: 1, borderColor: '#E9D5FF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 7 }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#7E22CE' }}>
                      🔄 {lang === 'de' ? 'Ändern / Mehr' : lang === 'fr' ? 'Changer / Plus' : lang === 'en' ? 'Alternatives' : 'Alternative'} ({mealData.fruits.alternatives.length})
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              {(() => {
                const allFr = [...(mealData.fruits.primary || []), ...(mealData.fruits.alternatives || [])];
                const checkedFr = allFr.filter((it) => checkedSet.has(it.id));
                const visFr = checkedFr.length > 0 ? checkedFr : mealData.fruits.primary;
                return visFr.map((item) => renderPlateItem(m, item, mealData.fruits.primary.some((p) => p.id === item.id)));
              })()}
            </View>
          ) : (
            <View style={{ marginTop: 12, backgroundColor: '#FFFDF5', padding: 8, borderRadius: 8, borderWidth: 1, borderColor: '#FDE68A' }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#B45309', marginBottom: 2 }}>
                {lang === 'de' ? '🍎 FRISCHES SAISONOBST:' : lang === 'fr' ? '🍎 FRUITS FRAIS DE SAISON :' : lang === 'en' ? '🍎 FRESH SEASONAL FRUIT:' : '🍎 FRUTTA FRESCA DI STAGIONE:'}
              </Text>
              <Text style={{ fontSize: 11.5, color: '#78350F' }}>
                {lang === 'de' ? '~150g (1 mittelgroßer Apfel, Banane oder Orange bzw. Beeren).' : lang === 'fr' ? '~150g (1 pomme, banane ou orange moyenne, ou baies/fruits rouges).' : lang === 'en' ? '~150g (1 medium apple, banana or orange, or berries).' : '~150g (1 mela, banana o arancia media, oppure frutti di bosco).'}
              </Text>
            </View>
          )
        ) : null}

        {/* Box finale "Il tuo piatto pronto" */}
        {!isFixedMode && selectedReadyItems.length > 0 ? (
          <View
            style={{
              marginTop: 14,
              backgroundColor: '#F0FDF4',
              borderWidth: 1.5,
              borderColor: '#16A34A',
              borderRadius: 10,
              padding: 12,
            }}
          >
            <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#166534', marginBottom: 6 }}>
              🍽️ {lang === 'de' ? 'Dein fertiger Teller:' : lang === 'fr' ? 'Votre assiette prête :' : lang === 'en' ? 'Your ready plate:' : 'Il tuo piatto pronto:'}
            </Text>
            {selectedReadyItems.map((it) => (
              <View
                key={`ready_${it.id}`}
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingVertical: 3,
                }}
              >
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#14532D', flex: 1, marginRight: 8 }}>
                  • {trFood(it.nome, lang)}
                </Text>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#166534' }}>
                  {it.displayG}g{it.isCookable ? (lang === 'de' ? ' roh' : lang === 'fr' ? ' cru' : lang === 'en' ? ' raw' : ' crudo') : ''}
                  {it.isCookable && it.effCotto !== it.displayG ? ` (~${it.effCotto}g ${it.shortCooked})` : ''}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
          </>
        )}
      </View>

      {onSaveDayToMenu ? (
        <View style={{ marginBottom: 8 }}>
          <TouchableOpacity
            onPress={() => {
              const payload = {};
              const hasAnyChecked = Object.values(consumedItems || {}).some(Boolean) ||
                M.MEALS.some((mk) => (diaryEntries[mk] || []).length > 0 || Boolean(consumedRecipes?.[mk]));
              M.MEALS.forEach((mk) => {
                const mPlate = Object.values(consumedItems || {}).filter((x) => x && x.meal === mk);
                const mEntries = diaryEntries[mk] || [];
                const mRec = consumedRecipes?.[mk];
                if (mRec && mPlate.length === 0 && mEntries.length === 0) {
                  payload[mk] = mRec;
                  return;
                }
                const items = [];
                if (mRec) {
                  items.push({
                    id: `rec_${Date.now()}_${mk}`,
                    foodId: mRec.id,
                    nome: mRec.title || trRecipeText(mRec, lang).title || 'Ricetta',
                    isCustom: true,
                    grams: 1,
                    gramsRaw: 1,
                    isCooked: false,
                    cookedRatio: 1.0,
                    kcal: Math.round(mRec.kcal || 0),
                    p: Math.round(mRec.totP ?? mRec.p ?? mRec.gP ?? 0),
                    c: Math.round(mRec.totC ?? mRec.c ?? mRec.gC ?? 0),
                    f: Math.round(mRec.totF ?? mRec.f ?? mRec.gF ?? 0),
                  });
                }
                mPlate.forEach((pl, i) => {
                  items.push({
                    id: `pl_${Date.now()}_${i}`,
                    foodId: pl.id,
                    nome: pl.nome,
                    isCustom: false,
                    grams: Math.round(pl.gCrudo || 0),
                    gramsRaw: Math.round(pl.gCrudo || 0),
                    isCooked: false,
                    cookedRatio: 1.0,
                    kcal: Math.round(pl.kcal || 0),
                    p: Math.round(pl.p || 0),
                    c: Math.round(pl.c || 0),
                    f: Math.round(pl.f || 0),
                  });
                });
                mEntries.forEach((en, i) => {
                  items.push({
                    id: `en_${Date.now()}_${i}`,
                    foodId: en.foodId,
                    nome: en.nome,
                    isCustom: Boolean(String(en.foodId || '').startsWith('custom') || String(en.foodId || '').startsWith('ai_')),
                    grams: Math.round(en.grams || 0),
                    gramsRaw: Math.round(en.grams || 0),
                    isCooked: Boolean(en.isCooked),
                    cookedRatio: 1.0,
                    kcal: Math.round(en.kcal || 0),
                    p: Math.round(en.p || 0),
                    c: Math.round(en.c || 0),
                    f: Math.round(en.f || 0),
                  });
                });
                if (!hasAnyChecked && plateMeals?.[mk] && !plateMeals[mk].isSkipped) {
                  const md = plateMeals[mk];
                  const prims = [md.carbo?.primary?.[0], md.protein?.primary?.[0], md.fat?.primary?.[0]].filter(Boolean);
                  const solvedP = M.solveComponiPiattoMeal ? M.solveComponiPiattoMeal(md, prims.map((x) => x.id)) : null;
                  prims.forEach((it, idx) => {
                    const g = solvedP?.gramsById?.[it.id] !== undefined ? solvedP.gramsById[it.id] : (it.gCrudo || 0);
                    const mac = solvedP?.macrosById?.[it.id] || it;
                    if (g > 0) {
                      items.push({
                        id: `fp_${Date.now()}_${idx}`,
                        foodId: it.id,
                        nome: it.nome,
                        isCustom: false,
                        grams: Math.round(g),
                        gramsRaw: Math.round(g),
                        isCooked: false,
                        cookedRatio: 1.0,
                        kcal: Math.round(mac.kcal || 0),
                        p: Math.round(mac.p || 0),
                        c: Math.round(mac.c || 0),
                        f: Math.round(mac.f || 0),
                      });
                    }
                  });
                }
                payload[mk] = items.length > 0 ? {
                  id: `custom_${todayDayKey}_${mk}`,
                  m: mk,
                  isCustomFree: true,
                  n: items.map((x) => `${x.nome} ${x.grams}g`).join(' + '),
                  items,
                  kcal: items.reduce((a, b) => a + (b.kcal || 0), 0),
                  totC: items.reduce((a, b) => a + (b.c || 0), 0),
                  totP: items.reduce((a, b) => a + (b.p || 0), 0),
                  totF: items.reduce((a, b) => a + (b.f || 0), 0),
                } : null;
              });
              onSaveDayToMenu(payload);
              const dayLbl = trDayLabel(t.days?.[todayDayKey] || todayDayKey, lang);
              setSavedPlateMenuMsg(
                lang === 'de'
                  ? `✅ Tag im heutigen Wochenplan (${dayLbl}) gespeichert!`
                  : lang === 'fr'
                  ? `✅ Journée enregistrée dans le menu d'aujourd'hui (${dayLbl}) !`
                  : lang === 'en'
                  ? `✅ Day saved to today's Weekly Menu (${dayLbl})!`
                  : `✅ Giornata salvata nel Menù di oggi (${dayLbl})!`
              );
              setTimeout(() => setSavedPlateMenuMsg(''), 3500);
            }}
            style={[s.btn, { backgroundColor: '#0F172A', marginTop: 0 }]}
          >
            <Text style={[s.btnTxt, { color: '#A3E635', fontSize: 13 }]}>
              💾 {lang === 'de' ? 'Heutigen Tag im Wochenplan speichern' : lang === 'fr' ? 'Enregistrer la journée dans le menu du jour' : lang === 'en' ? 'Save full day to today’s Weekly Menu' : 'Salva la giornata nel Menù di oggi'}
            </Text>
          </TouchableOpacity>
          {savedPlateMenuMsg ? (
            <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534', textAlign: 'center', marginTop: 6 }}>
              {savedPlateMenuMsg}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export function DiarioLiberoView({
  daily,
  diaryEntries = {},
  prevDiaryEntries = {},
  onAddEntry,
  onRemoveEntry,
  consumedPlateItems = {},
  periConsumed: controlledPeriConsumed,
  onTogglePeri,
  allowCustomIntra = false,
  customIntraC = null,
  onChangeCustomIntra,
  intraAdjustMode = null,
  onChangeIntraAdjustMode,
  allowSelfRecovery = false,
  customRecovery = null,
  onChangeCustomRecovery = null,
  customFoods = [],
  onAddCustomFood,
  onRemoveCustomFood,
  weekPlan = {},
  shopDay = 'Lun',
  consumedRecipes = {},
  onRemoveConsumedRecipe = null,
  onRemovePlateItem = null,
  onLoadPlannedRecipe = null,
  onSaveDayToMenu = null,
  todayDayKey = 'Lun',
  hideMacros = false,
  flt = [],
  bad = [],
  allowAiDiario = false,
  patientCode = '',
  lang = 'it',
}) {
  const t = UI[lang] || UI.it;
  const [activeMealSearch, setActiveMealSearch] = useState(null);
  const [query, setQuery] = useState('');
  const [selectedFood, setSelectedFood] = useState(null);
  const [gramsInput, setGramsInput] = useState('100');
  const [isCookedChoice, setIsCookedChoice] = useState(false);
  const [editingDiaryRec, setEditingDiaryRec] = useState(false);
  const [localIntraConsumed, setLocalIntraConsumed] = useState(false);
  const [localPostConsumed, setLocalPostConsumed] = useState(false);
  const [showCreateCustomFood, setShowCreateCustomFood] = useState(false);
  const [customName, setCustomName] = useState('');
  const [savedDayMenuMsg, setSavedDayMenuMsg] = useState('');
  const [customC, setCustomC] = useState('');
  const [customP, setCustomP] = useState('');
  const [customF, setCustomF] = useState('');
  const [customError, setCustomError] = useState('');
  const [labelScanLoading, setLabelScanLoading] = useState(false);
  const [labelScanMsg, setLabelScanMsg] = useState('');

  // Stato AI Foto Piatto, Detta Pasto & Menu Ristorante (solo se abilitato dal medico)
  const [aiMeal, setAiMeal] = useState(null);
  const [aiMode, setAiMode] = useState('photo');
  const [aiPhotoData, setAiPhotoData] = useState(null);
  const [aiAudioData, setAiAudioData] = useState(null);
  const [aiNote, setAiNote] = useState('');
  const [aiRecording, setAiRecording] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiResult, setAiResult] = useState(null);
  const [restaurantAdvice, setRestaurantAdvice] = useState(null);
  const [aiExtraEvoo, setAiExtraEvoo] = useState(0);
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioChunksRef = useRef([]);

  const stopMediaTracks = () => {
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } catch (_) {}
    try {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
      }
    } catch (_) {}
    mediaRecorderRef.current = null;
    mediaStreamRef.current = null;
    audioChunksRef.current = [];
    setAiRecording(false);
  };

  const closeAiModal = () => {
    stopMediaTracks();
    setAiMeal(null);
    setAiPhotoData(null);
    setAiAudioData(null);
    setAiNote('');
    setAiLoading(false);
    setAiError('');
    setAiResult(null);
    setRestaurantAdvice(null);
    setAiExtraEvoo(0);
  };

  const openAiModal = (mealKey, mode) => {
    stopMediaTracks();
    setAiMeal(mealKey);
    setAiMode(mode);
    setAiPhotoData(null);
    setAiAudioData(null);
    setAiNote('');
    setAiLoading(false);
    setAiError('');
    setAiResult(null);
    setRestaurantAdvice(null);
    setAiExtraEvoo(0);
  };

  const handleScanLabelPhoto = async () => {
    if (!allowAiDiario || labelScanLoading) return;
    setCustomError('');
    setLabelScanMsg('');
    let pic = null;
    try {
      pic = await pickAndCompressPhotoWeb(lang, 1200, 0.82, true);
    } catch (err) {
      setCustomError(err?.message || 'Errore foto');
      return;
    }
    if (!pic) return;
    if (!patientCode) {
      setCustomError(lang === 'de' ? 'Persönlicher Code fehlt.' : lang === 'fr' ? 'Code personnel manquant.' : lang === 'en' ? 'Missing personal code.' : 'Codice personale mancante.');
      return;
    }
    setLabelScanLoading(true);
    try {
      const res = await analizzaPastoAI({
        codice: patientCode,
        mode: 'label_photo',
        imageBase64: pic.base64,
        mimeType: pic.mimeType,
        lang,
      });
      const lbl = res?.label;
      if (!lbl) {
        throw new Error(
          lang === 'de' ? 'Nährwerttabelle nicht lesbar.'
          : lang === 'fr' ? 'Tableau nutritionnel illisible.'
          : lang === 'en' ? 'Nutrition label not readable.'
          : 'Tabella nutrizionale non leggibile, prova una foto più ravvicinata.'
        );
      }
      if (lbl.nome) setCustomName(String(lbl.nome).trim());
      setCustomC(String(Math.round((Number(lbl.c) || 0) * 10) / 10));
      setCustomP(String(Math.round((Number(lbl.p) || 0) * 10) / 10));
      setCustomF(String(Math.round((Number(lbl.f) || 0) * 10) / 10));
      const remTxt = typeof res?.remainingToday === 'number' ? ` (${res.remainingToday} AI)` : '';
      setLabelScanMsg(
        `${lang === 'de' ? '✓ Werte /100g übernommen! Name prüfen & unten „Speichern & nutzen“ tippen.' : lang === 'fr' ? '✓ Valeurs /100g lues ! Vérifiez le nom et touchez « Enregistrer et Utiliser ».' : lang === 'en' ? '✓ Values /100g loaded! Check the name below and tap "Save & Use".' : '✓ Valori /100g letti! Controlla o scrivi il nome qui sotto e tocca «Salva e Usa».'} ${lbl.note ? `(${lbl.note})` : ''}${remTxt}`
      );
    } catch (err) {
      setCustomError(err?.message || 'Errore lettura etichetta');
    } finally {
      setLabelScanLoading(false);
    }
  };

  const handlePickPhotoWeb = async (preferCamera = true) => {
    setAiError('');
    setAiResult(null);
    setRestaurantAdvice(null);
    try {
      const compressed = await pickAndCompressPhotoWeb(lang, 1200, 0.82, preferCamera);
      if (compressed) setAiPhotoData(compressed);
    } catch (err) {
      setAiError(err?.message || 'Errore compressione immagine');
    }
  };

  const mapAiItemsToEditable = (rawItems) => (rawItems || []).map((it, idx) => {
    const g = Math.max(1, Math.round(Number(it.grams) || 100));
    const kcal = Math.max(0, Math.round(Number(it.kcal) || 0));
    const c = Math.max(0, Math.round((Number(it.c) || 0) * 10) / 10);
    const p = Math.max(0, Math.round((Number(it.p) || 0) * 10) / 10);
    const f = Math.max(0, Math.round((Number(it.f) || 0) * 10) / 10);
    return {
      id: `ai_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      nome: String(it.nome || '').trim(),
      gramsText: String(g),
      grams: g,
      baseGrams: g,
      kcal,
      baseKcal: kcal,
      c,
      baseC: c,
      p,
      baseP: p,
      f,
      baseF: f,
      isCooked: Boolean(it.isCooked),
    };
  });

  const handlePickSuggestedDish = (sug) => {
    const mapped = mapAiItemsToEditable(sug?.items || []);
    setRestaurantAdvice(null);
    setAiExtraEvoo(0);
    setAiResult({
      dishTitle: String(sug?.title || '').trim(),
      transcript: '',
      warning: lang === 'de'
        ? 'Restaurant-Schätzung: Portionen ggf. anpassen & verstecktes Öl ergänzen.'
        : lang === 'fr'
        ? 'Estimation restaurant : ajustez les grammes et ajoutez l’huile si besoin.'
        : lang === 'en'
        ? 'Restaurant estimate: adjust grams and add cooking oil if needed.'
        : 'Stima ristorante: verifica i grammi e aggiungi eventuale olio/condimento.',
      remainingToday: restaurantAdvice?.remainingToday ?? null,
      items: mapped,
    });
  };

  const runAiAnalysis = async ({ mode, photoData, audioData, noteText }) => {
    if (!patientCode) {
      setAiError(lang === 'de' ? 'Persönlicher Code fehlt.' : lang === 'fr' ? 'Code personnel manquant.' : lang === 'en' ? 'Missing personal code.' : 'Codice personale mancante.');
      return;
    }
    setAiLoading(true);
    setAiError('');
    try {
      const payload = {
        codice: patientCode,
        mode,
        lang,
        note: mode !== 'text' && mode !== 'restaurant_menu' ? String(noteText || '').trim() : '',
      };
      if (mode === 'photo') {
        payload.imageBase64 = photoData?.base64 || '';
        payload.mimeType = photoData?.mimeType || 'image/jpeg';
      } else if (mode === 'audio') {
        payload.audioBase64 = audioData?.base64 || '';
        payload.mimeType = audioData?.mimeType || 'audio/webm';
      } else if (mode === 'restaurant_menu') {
        if (photoData?.base64) {
          payload.imageBase64 = photoData.base64;
          payload.mimeType = photoData.mimeType || 'image/jpeg';
        }
        if (audioData?.base64) {
          payload.audioBase64 = audioData.base64;
          payload.mimeType = audioData.mimeType || 'audio/webm';
        }
        if (String(noteText || '').trim()) {
          payload.text = String(noteText || '').trim();
        }
        payload.meal = aiMeal || 'Pranzo';
        payload.remaining = { kcal: remKcal, c: remC, p: remP, f: remF };
        payload.intolerances = { flt, bad };
      } else {
        payload.text = String(noteText || '').trim();
      }

      const data = await analizzaPastoAI(payload);

      if (mode === 'restaurant_menu') {
        const ma = data?.menuAdvice;
        if (!ma || !Array.isArray(ma.suggestions) || ma.suggestions.length === 0) {
          setAiError(lang === 'de'
            ? 'Keine Empfehlungen aus diesem Menü ableitbar. Versuche ein schärferes Foto oder beschreibe 3-4 Gerichte.'
            : lang === 'fr'
            ? 'Impossible de suggérer un plat. Essayez une photo plus nette ou listez quelques plats.'
            : lang === 'en'
            ? 'Could not suggest dishes from this input. Try a clearer menu photo or list a few options.'
            : 'Nessun consiglio generato dal menù. Prova una foto più chiara o scrivi 3-4 piatti del menù.');
          setAiLoading(false);
          return;
        }
        setRestaurantAdvice({
          summary: String(ma.summary || '').trim(),
          suggestions: ma.suggestions,
          remainingToday: typeof data?.remainingToday === 'number' ? data.remainingToday : null,
        });
        setAiLoading(false);
        return;
      }

      const rawItems = Array.isArray(data?.items) ? data.items : [];
      if (rawItems.length === 0) {
        setAiError(lang === 'de'
          ? 'Keine Lebensmittel erkannt. Versuche ein klareres Foto oder beschreibe die Zutaten genauer.'
          : lang === 'fr'
          ? 'Aucun aliment reconnu. Essayez une photo plus nette ou décrivez les ingrédients.'
          : lang === 'en'
          ? 'No foods recognized. Try a clearer photo or describe the ingredients.'
          : 'Nessun alimento riconosciuto. Prova una foto più chiara o descrivi gli ingredienti.');
        setAiLoading(false);
        return;
      }

      const mapped = mapAiItemsToEditable(rawItems);

      setAiResult({
        dishTitle: String(data?.dishTitle || '').trim(),
        transcript: String(data?.transcript || '').trim(),
        warning: String(data?.warning || '').trim(),
        remainingToday: typeof data?.remainingToday === 'number' ? data.remainingToday : null,
        items: mapped,
      });
    } catch (err) {
      setAiError(err?.message || (lang === 'de' ? 'Fehler bei der KI-Analyse.' : lang === 'fr' ? 'Erreur lors de l’analyse IA.' : lang === 'en' ? 'AI analysis failed.' : 'Errore durante analisi AI.'));
    } finally {
      setAiLoading(false);
    }
  };

  const handleToggleVoiceRecording = async () => {
    if (aiRecording) {
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch (_) {}
      setAiRecording(false);
      return;
    }

    if (Platform.OS !== 'web' || typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder === 'undefined') {
      setAiError(lang === 'de'
        ? 'Mikrofon wird in diesem Browser nicht unterstützt. Nutze das Textfeld oder die Tastatur-Diktierfunktion.'
        : lang === 'fr'
        ? 'Micro non supporté ici. Utilisez le champ texte ou la dictée clavier.'
        : lang === 'en'
        ? 'Microphone not supported here. Use the text box or keyboard dictation below.'
        : 'Microfono non supportato qui. Scrivi o usa il microfono della tastiera qui sotto.');
      return;
    }

    setAiError('');
    setAiResult(null);
    setRestaurantAdvice(null);
    setAiAudioData(null);
    const activeAiModeOnStart = aiMode;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const candidateTypes = ['audio/webm', 'audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg', 'audio/ogg;codecs=opus'];
      const chosenType = candidateTypes.find((mt) => window.MediaRecorder.isTypeSupported && window.MediaRecorder.isTypeSupported(mt)) || '';
      const recorder = chosenType ? new window.MediaRecorder(stream, { mimeType: chosenType }) : new window.MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const rawMime = recorder.mimeType || chosenType || 'audio/webm';
        const mimeType = String(rawMime).split(';')[0].trim().toLowerCase() || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: rawMime });
        try { stream.getTracks().forEach((tr) => tr.stop()); } catch (_) {}
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        setAiRecording(false);
        if (!blob || blob.size < 400) {
          setAiError(lang === 'de' ? 'Aufnahme zu kurz. Bitte erneut versuchen.' : lang === 'fr' ? 'Enregistrement trop court. Réessayez.' : lang === 'en' ? 'Recording too short. Please try again.' : 'Registrazione troppo breve. Riprova.');
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          const dataStr = String(reader.result || '');
          const commaIdx = dataStr.indexOf(',');
          const base64 = commaIdx !== -1 ? dataStr.slice(commaIdx + 1) : dataStr.replace(/^data:.*?;base64,/, '');
          const audioObj = { base64, mimeType };
          setAiAudioData(audioObj);
          runAiAnalysis({
            mode: activeAiModeOnStart === 'restaurant' ? 'restaurant_menu' : 'audio',
            photoData: activeAiModeOnStart === 'restaurant' ? aiPhotoData : undefined,
            audioData: audioObj,
            noteText: aiNote,
          });
        };
        reader.onerror = () => setAiError('Errore lettura audio.');
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setAiRecording(true);
    } catch (err) {
      setAiError(lang === 'de'
        ? 'Mikrofonzugriff verweigert. Nutze einfach das Textfeld oder die Tastatur-Diktierfunktion.'
        : lang === 'fr'
        ? 'Accès au micro refusé. Utilisez le champ texte ou la dictée du clavier.'
        : lang === 'en'
        ? 'Microphone access denied. You can type or use your keyboard voice dictation below.'
        : 'Accesso al microfono negato. Puoi scrivere o usare il microfono della tastiera qui sotto.');
    }
  };

  const handleUpdateAiItemGrams = (idx, txtVal) => {
    setAiResult((prev) => {
      if (!prev) return prev;
      const nextItems = prev.items.map((it, i) => {
        if (i !== idx) return it;
        const parsed = parseFloat(String(txtVal || '').replace(',', '.'));
        const gNum = Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : 0;
        const ratio = it.baseGrams > 0 ? (gNum / it.baseGrams) : 0;
        return {
          ...it,
          gramsText: txtVal,
          grams: gNum,
          kcal: Math.round(it.baseKcal * ratio),
          c: Math.round(it.baseC * ratio),
          p: Math.round(it.baseP * ratio),
          f: Math.round(it.baseF * ratio),
        };
      });
      return { ...prev, items: nextItems };
    });
  };

  const handleRemoveAiItem = (idx) => {
    setAiResult((prev) => {
      if (!prev) return prev;
      return { ...prev, items: prev.items.filter((_, i) => i !== idx) };
    });
  };

  const handleUpdateAiItemName = (idx, nextName) => {
    setAiResult((prev) => {
      if (!prev || !Array.isArray(prev.items)) return prev;
      const nextItems = prev.items.map((it, i) => (i === idx ? { ...it, nome: nextName, savedToCustom: false } : it));
      return { ...prev, items: nextItems };
    });
  };

  const handleSaveAiItemToCustom = (idx) => {
    const it = aiResult?.items?.[idx];
    if (!it || !onAddCustomFood) return;
    const trimmed = String(it.nome || '').trim();
    if (trimmed.length < 2) return;
    const g = Math.max(1, Number(it.grams) || 100);
    const factor = 100 / g;
    const c100 = Math.round((Number(it.c) || 0) * factor * 10) / 10;
    const p100 = Math.round((Number(it.p) || 0) * factor * 10) / 10;
    const f100 = Math.round((Number(it.f) || 0) * factor * 10) / 10;
    const kcal100 = Math.round((c100 * 4) + (p100 * 4) + (f100 * 9));
    const cat = c100 >= p100 && c100 >= f100 ? 'C' : (p100 >= c100 && p100 >= f100 ? 'P' : 'F');
    onAddCustomFood({
      id: `custom_scan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      nome: trimmed,
      cat,
      c: c100,
      p: p100,
      f: f100,
      kcal: kcal100,
      isCustom: true,
    });
    setAiResult((prev) => {
      if (!prev || !Array.isArray(prev.items)) return prev;
      const nextItems = prev.items.map((x, i) => (i === idx ? { ...x, savedToCustom: true } : x));
      return { ...prev, items: nextItems };
    });
  };

  const handleConfirmAiItems = () => {
    if (!aiMeal || !aiResult) return;
    const validItems = (aiResult.items || []).filter((it) => (Number(it.grams) || 0) > 0 && it.nome);
    validItems.forEach((it, idx) => {
      onAddEntry && onAddEntry(aiMeal, {
        id: `${Date.now()}_ai_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        foodId: `ai_${idx}`,
        nome: it.nome,
        grams: Math.round(it.grams),
        isCooked: Boolean(it.isCooked),
        kcal: Math.round(it.kcal || 0),
        p: Math.round(it.p || 0),
        c: Math.round(it.c || 0),
        f: Math.round(it.f || 0),
      });
    });
    if (aiExtraEvoo > 0) {
      onAddEntry && onAddEntry(aiMeal, {
        id: `${Date.now()}_ai_evoo_${Math.random().toString(36).slice(2, 6)}`,
        foodId: 'olio_evo',
        nome: 'Olio extravergine d’oliva (EVO)',
        grams: aiExtraEvoo,
        isCooked: false,
        kcal: Math.round(aiExtraEvoo * 9),
        p: 0,
        c: 0,
        f: aiExtraEvoo,
      });
    }
    closeAiModal();
  };

  const intraConsumed = controlledPeriConsumed ? Boolean(controlledPeriConsumed.intra) : localIntraConsumed;
  const postConsumed = controlledPeriConsumed ? Boolean(controlledPeriConsumed.post) : localPostConsumed;
  const setIntraConsumed = (val) => {
    if (onTogglePeri) onTogglePeri('intra', val);
    else setLocalIntraConsumed(val);
  };
  const setPostConsumed = (val) => {
    if (onTogglePeri) onTogglePeri('post', val);
    else setLocalPostConsumed(val);
  };

  const baseIntraC = daily?.hasWorkout ? (daily?.intraC || 0) : 0;
  const isCustomIntraActive = allowCustomIntra && customIntraC !== null;
  const parsedCustomIntra = isCustomIntraActive
    ? (customIntraC === '' ? 0 : Math.max(0, Math.round(parseFloat(String(customIntraC).replace(',', '.')) || 0)))
    : baseIntraC;
  const intraC = isCustomIntraActive ? parsedCustomIntra : baseIntraC;
  const intraP = daily?.hasWorkout ? (daily?.intraP || 0) : 0;
  const intraF = daily?.hasWorkout ? (daily?.intraF || 0) : 0;
  const intraKcal = (intraC * 4) + (intraP * 4) + (intraF * 9);
  const intraDelta = intraC - baseIntraC;

  const postC = daily?.hasWorkout ? (daily?.postC || 0) : 0;
  const postP = daily?.hasWorkout ? (daily?.postP || 0) : 0;
  const postF = daily?.hasWorkout ? (daily?.postF || 0) : 0;
  const postKcal = (postC * 4) + (postP * 4) + (postF * 9);

  // Ricette espressamente segnate come mangiate ("Ho mangiato questa ricetta") -> sincronia 3 vie
  const todayRecipes = useMemo(() => {
    return consumedRecipes || {};
  }, [consumedRecipes]);

  // Calcolo totale macro consumati (Pasti + Intra Bici + Post-Workout se spuntati)
  const consumedTotals = useMemo(() => {
    let kcal = 0;
    let p = 0;
    let c = 0;
    let f = 0;

    // 1. Voci inserite manualmente nel diario
    Object.values(diaryEntries || {}).forEach((entries) => {
      (entries || []).forEach((entry) => {
        kcal += entry.kcal || 0;
        p += entry.p || 0;
        c += entry.c || 0;
        f += entry.f || 0;
      });
    });

    // 2. Voci spuntate da Componi Piatto
    Object.values(consumedPlateItems || {}).forEach((item) => {
      if (item && item.kcal) {
        kcal += item.kcal || 0;
        p += item.p || 0;
        c += item.c || 0;
        f += item.f || 0;
      }
    });

    // 3. Ricette segnate come mangiate dal Ricettario (sommate ai pasti del giorno)
    Object.values(todayRecipes).forEach((recipe) => {
      if (!recipe) return;
      kcal += recipe.kcal || 0;
      p += (recipe.totP !== undefined ? recipe.totP : (recipe.p !== undefined ? recipe.p : recipe.gP)) || 0;
      c += (recipe.totC !== undefined ? recipe.totC : (recipe.c !== undefined ? recipe.c : recipe.gC)) || 0;
      f += (recipe.totF !== undefined ? recipe.totF : (recipe.f !== undefined ? recipe.f : recipe.gF)) || 0;
    });

    // 4. Intra-Workout (Bici) & Post-Workout Recovery se spuntati
    if (intraConsumed && intraC > 0) {
      kcal += intraKcal;
      p += intraP;
      c += intraC;
      f += intraF;
    }
    if (postConsumed && (postC > 0 || postP > 0 || postF > 0)) {
      kcal += postKcal;
      p += postP;
      c += postC;
      f += postF;
    }

    return {
      kcal: Math.round(kcal),
      p: Math.round(p),
      c: Math.round(c),
      f: Math.round(f),
    };
  }, [diaryEntries, consumedPlateItems, todayRecipes, intraConsumed, postConsumed, intraC, intraP, intraF, intraKcal, postC, postP, postF, postKcal]);

  const baseTargetP = daily?.totP || 140;
  const baseTargetC = daily?.totC || 200;
  const baseTargetF = daily?.totF || 60;
  const baseTargetKcal = Math.round((baseTargetP * 4) + (baseTargetC * 4) + (baseTargetF * 9)) || daily?.kcalGiorno || 2000;
  const effectiveTargetAdjust = (allowCustomIntra && intraConsumed && intraDelta !== 0 && intraAdjustMode === 'duration_changed')
    ? intraDelta
    : 0;
  const targetP = baseTargetP;
  const targetC = Math.max(0, baseTargetC + effectiveTargetAdjust);
  const targetF = baseTargetF;
  const targetKcal = Math.max(0, baseTargetKcal + (effectiveTargetAdjust * 4));

  const remKcal = Math.max(0, targetKcal - consumedTotals.kcal);
  const remP = Math.max(0, targetP - consumedTotals.p);
  const remC = Math.max(0, targetC - consumedTotals.c);
  const remF = Math.max(0, targetF - consumedTotals.f);

  const searchResults = useMemo(() => {
    return filterPatientFoods(query, flt, customFoods);
  }, [query, flt, customFoods]);

  const selectFoodForMeal = (item) => {
    setSelectedFood(item);
    setIsCookedChoice(false);
    setShowCreateCustomFood(false);
    setCustomError('');
    const mTarget = daily?.mealTargets?.[activeMealSearch] || { c: 50, p: 30, f: 15 };
    const mEntries = diaryEntries[activeMealSearch] || [];
    const plateEntries = Object.values(consumedPlateItems || {}).filter((x) => x.meal === activeMealSearch);
    const curMacros = { c: 0, p: 0, f: 0 };
    mEntries.forEach((e) => { curMacros.c += e.c || 0; curMacros.p += e.p || 0; curMacros.f += e.f || 0; });
    plateEntries.forEach((e) => { curMacros.c += e.c || 0; curMacros.p += e.p || 0; curMacros.f += e.f || 0; });
    setGramsInput(String(suggestFoodGramsForTarget(item, mTarget, curMacros)));
  };

  const parsedCustomNum = (val) => {
    const n = parseFloat(String(val || '0').replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 10) / 10 : NaN;
  };

  const liveCustomC = Number.isFinite(parsedCustomNum(customC)) ? parsedCustomNum(customC) : 0;
  const liveCustomP = Number.isFinite(parsedCustomNum(customP)) ? parsedCustomNum(customP) : 0;
  const liveCustomF = Number.isFinite(parsedCustomNum(customF)) ? parsedCustomNum(customF) : 0;
  const liveCustomKcal = Math.round((liveCustomC * 4) + (liveCustomP * 4) + (liveCustomF * 9));

  const handleSaveCustomFood = () => {
    const trimmed = String(customName || '').trim();
    if (trimmed.length < 2) {
      setCustomError(lang === 'de' ? 'Bitte Lebensmittelname eingeben (min. 2 Zeichen).' : lang === 'fr' ? 'Entrez le nom de l’aliment (min. 2 lettres).' : lang === 'en' ? 'Enter food name (min 2 chars).' : 'Inserisci il nome dell’alimento (min. 2 caratteri).');
      return;
    }
    const cVal = customC === '' ? 0 : parsedCustomNum(customC);
    const pVal = customP === '' ? 0 : parsedCustomNum(customP);
    const fVal = customF === '' ? 0 : parsedCustomNum(customF);
    if (!Number.isFinite(cVal) || !Number.isFinite(pVal) || !Number.isFinite(fVal)) {
      setCustomError(lang === 'de' ? 'Ungültige Nährwerte eingegeben.' : lang === 'fr' ? 'Valeurs nutritionnelles non valides.' : lang === 'en' ? 'Invalid macro values.' : 'Inserisci valori numerici validi per i macro.');
      return;
    }
    if (cVal === 0 && pVal === 0 && fVal === 0) {
      setCustomError(lang === 'de' ? 'Mindestens einen Makronährstoff (> 0g) angeben.' : lang === 'fr' ? 'Saisissez au moins un macronutriment (> 0g).' : lang === 'en' ? 'Enter at least one macro (> 0g).' : 'Inserisci almeno un macronutriente (> 0g per 100g).');
      return;
    }
    if ((cVal + pVal + fVal) > 105) {
      setCustomError(lang === 'de' ? 'Die Summe K+E+F überschreitet 100g pro 100g Produkt.' : lang === 'fr' ? 'La somme C+P+L dépasse 100g pour 100g de produit.' : lang === 'en' ? 'Sum of C+P+F exceeds 100g per 100g.' : 'La somma C+P+G supera i 100g su 100g di prodotto.');
      return;
    }
    const cat = cVal >= pVal && cVal >= fVal ? 'C' : (pVal >= cVal && pVal >= fVal ? 'P' : 'F');
    const newFood = {
      id: `custom_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      nome: trimmed,
      cat,
      c: cVal,
      p: pVal,
      f: fVal,
      kcal: Math.round((cVal * 4) + (pVal * 4) + (fVal * 9)),
      isCustom: true,
    };
    onAddCustomFood && onAddCustomFood(newFood);
    setCustomName('');
    setCustomC('');
    setCustomP('');
    setCustomF('');
    setCustomError('');
    setShowCreateCustomFood(false);
    selectFoodForMeal(newFood);
  };

  const handleConfirmAdd = () => {
    if (!selectedFood || !activeMealSearch) return;
    const gNum = parseFloat(String(gramsInput).replace(',', '.')) || 100;
    const effectiveRawGrams = isCookedChoice && selectedFood.cookedRatio > 0
      ? Math.round(gNum / selectedFood.cookedRatio)
      : gNum;

    const entry = {
      id: `${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      foodId: selectedFood.id,
      nome: selectedFood.nome,
      grams: gNum,
      isCooked: isCookedChoice,
      kcal: Math.round(((selectedFood.kcal || 0) * effectiveRawGrams) / 100),
      p: Math.round(((selectedFood.p || 0) * effectiveRawGrams) / 100),
      c: Math.round(((selectedFood.c || 0) * effectiveRawGrams) / 100),
      f: Math.round(((selectedFood.f || 0) * effectiveRawGrams) / 100),
    };

    onAddEntry && onAddEntry(activeMealSearch, entry);
    setSelectedFood(null);
    setQuery('');
    setGramsInput('100');
    setIsCookedChoice(false);
    setActiveMealSearch(null);
  };

  return (
    <View style={{ marginBottom: 20 }}>
      {/* ─── INDICATORE VISUALE TARGET & REMAINING MACRO ─────────────────────── */}
      <View style={[s.card, { backgroundColor: '#0F172A', borderColor: '#1E293B', padding: 14, marginBottom: 16 }]}>
        {!hideMacros ? (
          <>
            <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 }}>
              🎯 {t.targetMacroLbl || 'Target Macro del Giorno'}
            </Text>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 12 }}>
              <View>
                <Text style={{ fontSize: 26, fontWeight: '900', color: '#A3E635' }}>
                  {remKcal} <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#CBD5E1' }}>kcal {t.remainingLbl || 'rimanenti'}</Text>
                </Text>
                <Text style={{ fontSize: 11, color: '#64748B' }}>
                  {lang === 'de' ? 'Aufgenommen:' : lang === 'fr' ? 'Consommées :' : lang === 'en' ? 'Consumed:' : 'Consumate:'} {consumedTotals.kcal} / {targetKcal} kcal
                </Text>
                {effectiveTargetAdjust !== 0 ? (
                  <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: effectiveTargetAdjust > 0 ? '#38BDF8' : '#FBBF24', marginTop: 3 }}>
                    ⏱️ {lang === 'de'
                      ? `Tagesziel angepasst (Trainingsdauer): ${effectiveTargetAdjust > 0 ? '+' : ''}${effectiveTargetAdjust}g K`
                      : lang === 'fr'
                      ? `Objectif ajusté (durée séance) : ${effectiveTargetAdjust > 0 ? '+' : ''}${effectiveTargetAdjust}g G`
                      : lang === 'en'
                      ? `Target adjusted (workout duration): ${effectiveTargetAdjust > 0 ? '+' : ''}${effectiveTargetAdjust}g C`
                      : `Target adattato (durata allenamento): ${effectiveTargetAdjust > 0 ? '+' : ''}${effectiveTargetAdjust}g C (${effectiveTargetAdjust > 0 ? '+' : ''}${effectiveTargetAdjust * 4} kcal)`}
                  </Text>
                ) : null}
              </View>
            </View>

            {/* 3 Colonne Macro */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {/* Proteine */}
              <View style={{ flex: 1, backgroundColor: '#1E293B', padding: 8, borderRadius: 8, borderWidth: 1, borderColor: '#334155' }}>
                <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#60A5FA', textTransform: 'uppercase' }}>{lang === 'de' ? 'Eiweiß' : lang === 'fr' ? 'Protéines' : lang === 'en' ? 'Protein' : 'Proteine'}</Text>
                <Text style={{ fontSize: 15, fontWeight: 'bold', color: '#FFFFFF', marginTop: 2 }}>{remP}g</Text>
                <Text style={{ fontSize: 9.5, color: '#94A3B8' }}>{lang === 'de' ? 'von' : lang === 'fr' ? 'sur' : lang === 'en' ? 'of' : 'su'} {targetP}g</Text>
              </View>

              {/* Carboidrati */}
              <View style={{ flex: 1, backgroundColor: '#1E293B', padding: 8, borderRadius: 8, borderWidth: 1, borderColor: '#334155' }}>
                <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#FBBF24', textTransform: 'uppercase' }}>{lang === 'de' ? 'Kohlenh.' : lang === 'fr' ? 'Glucides' : lang === 'en' ? 'Carbs' : 'Carbo'}</Text>
                <Text style={{ fontSize: 15, fontWeight: 'bold', color: '#FFFFFF', marginTop: 2 }}>{remC}g</Text>
                <Text style={{ fontSize: 9.5, color: '#94A3B8' }}>{lang === 'de' ? 'von' : lang === 'fr' ? 'sur' : lang === 'en' ? 'of' : 'su'} {targetC}g</Text>
              </View>

              {/* Grassi */}
              <View style={{ flex: 1, backgroundColor: '#1E293B', padding: 8, borderRadius: 8, borderWidth: 1, borderColor: '#334155' }}>
                <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#4ADE80', textTransform: 'uppercase' }}>{lang === 'de' ? 'Fette' : lang === 'fr' ? 'Lipides' : lang === 'en' ? 'Fat' : 'Grassi'}</Text>
                <Text style={{ fontSize: 15, fontWeight: 'bold', color: '#FFFFFF', marginTop: 2 }}>{remF}g</Text>
                <Text style={{ fontSize: 9.5, color: '#94A3B8' }}>{lang === 'de' ? 'von' : lang === 'fr' ? 'sur' : lang === 'en' ? 'of' : 'su'} {targetF}g</Text>
              </View>
            </View>
          </>
        ) : (
          <View>
            <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#A3E635', marginBottom: 4 }}>
              🎯 {lang === 'de' ? 'Tagesziel im Blick (ohne Zahlenstress)' : lang === 'fr' ? 'Objectif du jour (sans chiffres)' : lang === 'en' ? 'Daily Target Guide (number-free)' : 'Stato del tuo Target oggi (senza numeri)'}
            </Text>
            <Text style={{ fontSize: 11, color: '#CBD5E1', marginBottom: 10 }}>
              {lang === 'de'
                ? 'Sieh auf einen Blick, was heute noch fehlt oder schon zu viel ist:'
                : lang === 'fr'
                ? 'Voyez d’un coup d’œil ce qui manque encore ou est en excès :'
                : lang === 'en'
                ? 'See at a glance what you still need or what is already too high today:'
                : 'Ecco a colpo d’occhio quali nutrienti mancano ancora o hai superato oggi:'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {[
                { key: 'P', label: lang === 'de' ? 'Eiweiß' : lang === 'fr' ? 'Protéines' : lang === 'en' ? 'Protein' : 'Proteine', ratio: targetP > 0 ? (consumedTotals.p / targetP) : 1 },
                { key: 'C', label: lang === 'de' ? 'Kohlenh.' : lang === 'fr' ? 'Glucides' : lang === 'en' ? 'Carbs' : 'Carbo', ratio: targetC > 0 ? (consumedTotals.c / targetC) : 1 },
                { key: 'F', label: lang === 'de' ? 'Fette' : lang === 'fr' ? 'Lipides' : lang === 'en' ? 'Fats' : 'Grassi', ratio: targetF > 0 ? (consumedTotals.f / targetF) : 1 },
              ].map((st) => {
                const isHigh = st.ratio > 1.12;
                const isOk = !isHigh && st.ratio >= 0.85;
                const badgeBg = isHigh ? '#7F1D1D' : isOk ? '#14532D' : '#1E293B';
                const badgeBorder = isHigh ? '#EF4444' : isOk ? '#22C55E' : '#F59E0B';
                const badgeCol = isHigh ? '#FCA5A5' : isOk ? '#86EFAC' : '#FCD34D';
                const statusTxt = isHigh
                  ? (lang === 'de' ? '🔴 Zu viel' : lang === 'fr' ? '🔴 En excès' : lang === 'en' ? '🔴 Too high' : '🔴 Troppi')
                  : isOk
                  ? (lang === 'de' ? '🟢 Im Ziel' : lang === 'fr' ? '🟢 Atteint' : lang === 'en' ? '🟢 On target' : '🟢 In target')
                  : (lang === 'de' ? '🟡 Fehlt' : lang === 'fr' ? '🟡 Manque' : lang === 'en' ? '🟡 Need more' : '🟡 Mancano');
                return (
                  <View key={st.key} style={{ flex: 1, backgroundColor: badgeBg, padding: 8, borderRadius: 8, borderWidth: 1, borderColor: badgeBorder, alignItems: 'center' }}>
                    <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#E2E8F0', textTransform: 'uppercase' }}>{st.label}</Text>
                    <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: badgeCol, marginTop: 3, textAlign: 'center' }}>{statusTxt}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {allowAiDiario ? (
          <TouchableOpacity
            onPress={() => {
              const defMeal = (diaryEntries?.Pranzo?.length || 0) > 0 && (diaryEntries?.Cena?.length || 0) === 0 ? 'Cena' : 'Pranzo';
              openAiModal(defMeal, 'restaurant');
            }}
            style={{
              marginTop: 10,
              backgroundColor: '#1E293B',
              borderWidth: 1,
              borderColor: '#38BDF8',
              borderRadius: 8,
              paddingVertical: 8,
              paddingHorizontal: 10,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#38BDF8' }}>
              🍽️ {lang === 'de'
                ? 'Im Restaurant: Was soll ich heute bestellen? (KI)'
                : lang === 'fr'
                ? 'Au restaurant : que commander selon mes macros ? (IA)'
                : lang === 'en'
                ? 'Eating out: What should I order today? (AI)'
                : 'Sono al ristorante: cosa ordino per i macro di oggi? (AI)'}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* ─── SPUNTA INTRA (BICI) & POST-WORKOUT IN DIARIO LIBERO ────────────── */}
      {(intraC > 0 || baseIntraC > 0 || postC > 0 || postP > 0 || allowCustomIntra) ? (
        <View style={[s.card, { backgroundColor: '#FFFBEB', borderColor: '#FCD34D', marginBottom: 14, padding: 10 }]}>
          <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#92400E', marginBottom: 6 }}>
            🚴 {lang === 'de' ? 'Trainingsernährung (im Tagesziel enthalten)' : lang === 'fr' ? 'Nutrition Entraînement (Incluse dans votre objectif)' : lang === 'en' ? 'Training Nutrition (Included in your daily target)' : 'Nutrizione Allenamento (Inclusa nel target giornata)'}:
          </Text>
          <View style={{ gap: 6 }}>
            {(intraC > 0 || baseIntraC > 0 || allowCustomIntra) ? (
              <View
                style={{
                  backgroundColor: intraConsumed ? '#DCFCE7' : '#FFFFFF',
                  borderWidth: 1,
                  borderColor: intraConsumed ? '#16A34A' : '#FDE68A',
                  borderRadius: 6,
                  padding: 8,
                }}
              >
                <TouchableOpacity
                  onPress={() => setIntraConsumed(!intraConsumed)}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>
                      {intraConsumed ? '☑️' : '⚪'} 🚴 {daily?.hasWorkout2 ? (daily?.intra1?.nome || (lang === 'de' ? 'Intra 1. Training' : lang === 'fr' ? 'Intra 1er Entraînement' : lang === 'en' ? 'Intra 1st Workout' : 'Intra 1° Allenamento')) : (daily?.intraNome || (lang === 'de' ? 'Auf dem Rad (Flasche / Gel)' : lang === 'fr' ? 'À vélo (Gourde / Gel)' : lang === 'en' ? 'On Bike (Bottle / Gel)' : 'In Bici (Borraccia / Gel)'))}
                    </Text>
                    {daily?.hasWorkout2 && (daily?.intra2?.c > 0) ? (
                      <Text style={{ fontSize: 11, fontWeight: '600', color: '#92400E', marginTop: 2 }}>
                        + 🏃‍♂️ {daily?.intra2?.nome || (lang === 'de' ? 'Intra 2. Training' : lang === 'fr' ? 'Intra 2e Entraînement' : lang === 'en' ? 'Intra 2nd Workout' : 'Intra 2° Allenamento')}: {daily.intra2.c}g {macroLetters(lang).c} ({daily.intra2.c * 4} kcal)
                      </Text>
                    ) : null}
                  </View>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#B45309' }}>
                    {daily?.hasWorkout2 && (daily?.intra2?.c > 0) ? `Tot ${intraC}g ${macroLetters(lang).c} • ${intraKcal} kcal` : `${intraC}g ${macroLetters(lang).c} • ${intraKcal} kcal`}
                  </Text>
                </TouchableOpacity>
                {allowCustomIntra ? (
                  <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#FDE68A' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#78350F' }}>
                        {lang === 'de' ? 'Tatsächliche Rad-Kohlenhydrate (g):' : lang === 'fr' ? 'Glucides réels (g):' : lang === 'en' ? 'Actual bike carbs (g):' : 'Carbo reali in bici (g):'}
                      </Text>
                      <TextInput
                        value={isCustomIntraActive ? String(customIntraC) : String(baseIntraC)}
                        onChangeText={(txt) => onChangeCustomIntra && onChangeCustomIntra(txt)}
                        keyboardType="numeric"
                        placeholder={String(baseIntraC)}
                        style={{
                          width: 64,
                          paddingHorizontal: 8,
                          paddingVertical: 4,
                          borderRadius: 6,
                          borderWidth: 1,
                          borderColor: '#D97706',
                          backgroundColor: '#FFFFFF',
                          fontSize: 12,
                          fontWeight: 'bold',
                          color: '#0F172A',
                          textAlign: 'center',
                        }}
                      />
                      {isCustomIntraActive ? (
                        <TouchableOpacity
                          onPress={() => onChangeCustomIntra && onChangeCustomIntra(null)}
                          style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: '#E2E8F0' }}
                        >
                          <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#334155' }}>
                            ↺ {lang === 'de' ? `Plan (${baseIntraC}g)` : lang === 'fr' ? `Plan (${baseIntraC}g)` : lang === 'en' ? `Plan (${baseIntraC}g)` : `Piano (${baseIntraC}g)`}
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                    {intraDelta !== 0 ? (
                      <View style={{ marginTop: 6 }}>
                        <Text style={{ fontSize: 10, color: intraDelta > 0 ? '#B45309' : '#0F766E', fontWeight: '600', marginBottom: 6 }}>
                          {lang === 'de'
                            ? `Abweichung vs. Plan (${baseIntraC}g): ${intraDelta > 0 ? '+' : ''}${intraDelta}g K (${intraDelta > 0 ? '+' : ''}${intraDelta * 4} kcal)`
                            : lang === 'fr'
                            ? `Écart vs plan (${baseIntraC}g): ${intraDelta > 0 ? '+' : ''}${intraDelta}g G (${intraDelta > 0 ? '+' : ''}${intraDelta * 4} kcal)`
                            : lang === 'en'
                            ? `Delta vs plan (${baseIntraC}g): ${intraDelta > 0 ? '+' : ''}${intraDelta}g C (${intraDelta > 0 ? '+' : ''}${intraDelta * 4} kcal)`
                            : `Differenza vs piano (${baseIntraC}g): ${intraDelta > 0 ? '+' : ''}${intraDelta}g C (${intraDelta > 0 ? '+' : ''}${intraDelta * 4} kcal)`}
                        </Text>
                        <View style={{ backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#F59E0B', borderRadius: 8, padding: 8 }}>
                          <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#92400E', marginBottom: 6 }}>
                            {intraDelta < 0
                              ? (lang === 'de'
                                  ? `⚠️ ${Math.abs(intraDelta)}g weniger auf dem Rad: Wie lief das Training?`
                                  : lang === 'fr'
                                  ? `⚠️ ${Math.abs(intraDelta)}g de moins sur le vélo : comment s’est passée la séance ?`
                                  : lang === 'en'
                                  ? `⚠️ ${Math.abs(intraDelta)}g less on the bike: how did the workout go?`
                                  : `⚠️ Hai assunto ${Math.abs(intraDelta)}g in meno in bici: com’è andato l’allenamento?`)
                              : (lang === 'de'
                                  ? `⚠️ +${intraDelta}g mehr auf dem Rad: Wie lief das Training?`
                                  : lang === 'fr'
                                  ? `⚠️ +${intraDelta}g de plus sur le vélo : comment s’est passée la séance ?`
                                  : lang === 'en'
                                  ? `⚠️ +${intraDelta}g more on the bike: how did the workout go?`
                                  : `⚠️ Hai assunto +${intraDelta}g in più in bici: com’è andato l’allenamento?`)}
                          </Text>
                          <View style={{ gap: 6 }}>
                            <TouchableOpacity
                              onPress={() => onChangeIntraAdjustMode && onChangeIntraAdjustMode('duration_changed')}
                              style={{
                                paddingVertical: 7,
                                paddingHorizontal: 10,
                                borderRadius: 6,
                                borderWidth: 1.5,
                                borderColor: intraAdjustMode === 'duration_changed' ? '#0F766E' : '#CBD5E1',
                                backgroundColor: intraAdjustMode === 'duration_changed' ? '#CCFBF1' : '#FFFFFF',
                              }}
                            >
                              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#0F172A' }}>
                                {intraAdjustMode === 'duration_changed' ? '☑️ ' : '⚪ '}
                                ⏱️ {intraDelta < 0
                                  ? (lang === 'de' ? 'Training verkürzt' : lang === 'fr' ? 'Séance raccourcie' : lang === 'en' ? 'Workout shortened' : 'Allenamento accorciato')
                                  : (lang === 'de' ? 'Training länger als geplant' : lang === 'fr' ? 'Séance plus longue que prévu' : lang === 'en' ? 'Workout longer than planned' : 'Allenamento più lungo del previsto')}
                              </Text>
                              <Text style={{ fontSize: 10, color: '#475569', marginTop: 1 }}>
                                {intraDelta < 0
                                  ? (lang === 'de'
                                      ? `Senkt das Tagesziel (-${Math.abs(intraDelta)}g): kein Ausgleich bei den Mahlzeiten nötig.`
                                      : lang === 'fr'
                                      ? `Réduit l’objectif du jour (-${Math.abs(intraDelta)}g) : pas à rattraper aux repas.`
                                      : lang === 'en'
                                      ? `Lowers daily target (-${Math.abs(intraDelta)}g): no extra needed at meals.`
                                      : `Riduce il target di oggi (-${Math.abs(intraDelta)}g): non li recuperi a cena/pasti.`)
                                  : (lang === 'de'
                                      ? `Erhöht das Tagesziel (+${intraDelta}g): spätere Mahlzeiten bleiben ungekürzt.`
                                      : lang === 'fr'
                                      ? `Ajoute +${intraDelta}g à l’objectif : ne réduit pas les repas suivants.`
                                      : lang === 'en'
                                      ? `Adds +${intraDelta}g to target: does not cut subsequent meals.`
                                      : `Aumenta il target (+${intraDelta}g): non togli carbo dai pasti successivi.`)}
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => onChangeIntraAdjustMode && onChangeIntraAdjustMode('same_duration')}
                              style={{
                                paddingVertical: 7,
                                paddingHorizontal: 10,
                                borderRadius: 6,
                                borderWidth: 1.5,
                                borderColor: intraAdjustMode === 'same_duration' ? '#B45309' : '#CBD5E1',
                                backgroundColor: intraAdjustMode === 'same_duration' ? '#FEF3C7' : '#FFFFFF',
                              }}
                            >
                              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#0F172A' }}>
                                {intraAdjustMode === 'same_duration' ? '☑️ ' : '⚪ '}
                                🚴 {intraDelta < 0
                                  ? (lang === 'de' ? 'Gleiche Dauer (weniger auf dem Rad gegessen)' : lang === 'fr' ? 'Durée identique (mangé moins sur le vélo)' : lang === 'en' ? 'Same duration (ate less on the bike)' : 'Durata uguale (mangiato meno in bici)')
                                  : (lang === 'de' ? 'Gleiche Dauer (mehr auf dem Rad gegessen)' : lang === 'fr' ? 'Durée identique (mangé plus sur le vélo)' : lang === 'en' ? 'Same duration (ate more on the bike)' : 'Durata uguale (mangiato di più in bici)')}
                              </Text>
                              <Text style={{ fontSize: 10, color: '#475569', marginTop: 1 }}>
                                {intraDelta < 0
                                  ? (lang === 'de'
                                      ? `Ziel unverändert: +${Math.abs(intraDelta)}g noch bei den Mahlzeiten verfügbar.`
                                      : lang === 'fr'
                                      ? `Objectif fixe : +${Math.abs(intraDelta)}g disponibles aux prochains repas.`
                                      : lang === 'en'
                                      ? `Target unchanged: +${Math.abs(intraDelta)}g available in meals.`
                                      : `Target fisso: ti restano +${Math.abs(intraDelta)}g da recuperare nei pasti.`)
                                  : (lang === 'de'
                                      ? `Ziel unverändert: ${intraDelta}g weniger für spätere Mahlzeiten.`
                                      : lang === 'fr'
                                      ? `Objectif fixe : -${intraDelta}g à déduire des prochains repas.`
                                      : lang === 'en'
                                      ? `Target unchanged: ${intraDelta}g less left for later meals.`
                                      : `Target fisso: scalati ${intraDelta}g dai pasti successivi.`)}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
            ) : null}
            {(postC > 0 || postP > 0 || postF > 0 || allowSelfRecovery) ? (
              <View>
                <TouchableOpacity
                  onPress={() => setPostConsumed(!postConsumed)}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    backgroundColor: postConsumed ? '#DCFCE7' : '#FFFFFF',
                    borderWidth: 1,
                    borderColor: postConsumed ? '#16A34A' : '#86EFAC',
                    borderRadius: 6,
                    padding: 8,
                  }}
                >
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>
                      {postConsumed ? '☑️' : '⚪'} 🥤 {daily?.hasWorkout2 ? (daily?.post1?.nome || (lang === 'de' ? 'Recovery 1. Training' : lang === 'fr' ? 'Récupération 1re séance' : lang === 'en' ? 'Recovery 1st Workout' : 'Recovery 1° Allenamento')) : (daily?.postNome || (lang === 'de' ? 'Post-Workout-Recovery' : 'Recovery Post-Workout'))}
                    </Text>
                    {daily?.hasWorkout2 && ((daily?.post2?.c || 0) + (daily?.post2?.p || 0) + (daily?.post2?.f || 0) > 0) ? (
                      <Text style={{ fontSize: 11, fontWeight: '600', color: '#166534', marginTop: 2 }}>
                        + 🥤 {daily?.post2?.nome || (lang === 'de' ? 'Recovery 2. Training' : lang === 'fr' ? 'Récupération 2e séance' : lang === 'en' ? 'Recovery 2nd Workout' : 'Recovery 2° Allenamento')}: {daily.post2.c}{macroLetters(lang).c} • {daily.post2.p}{macroLetters(lang).p} • {daily.post2.f}{macroLetters(lang).f}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#15803D' }}>
                    {postC}{macroLetters(lang).c} • {postP}{macroLetters(lang).p} • {postF}{macroLetters(lang).f} • {postKcal} kcal
                  </Text>
                </TouchableOpacity>
                {allowSelfRecovery && onChangeCustomRecovery ? (
                  <View style={{ marginTop: 6, paddingHorizontal: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <TouchableOpacity onPress={() => setEditingDiaryRec(!editingDiaryRec)} activeOpacity={0.7}>
                        <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#15803D' }}>
                          {editingDiaryRec
                            ? (lang === 'de' ? '▴ Bearbeitung schließen' : lang === 'fr' ? '▴ Fermer modification' : lang === 'en' ? '▴ Close edit' : '▴ Chiudi modifica dosi')
                            : (customRecovery
                                ? (lang === 'de' ? '✏️ Mengen bearbeiten (angepasst)' : lang === 'fr' ? '✏️ Modifier doses (personnalisées)' : lang === 'en' ? '✏️ Edit doses (custom)' : '✏️ Modifica dosi (personalizzate)')
                                : (lang === 'de' ? '✏️ Recovery-Mengen bearbeiten' : lang === 'fr' ? '✏️ Modifier doses Recovery' : lang === 'en' ? '✏️ Edit Recovery doses' : '✏️ Modifica dosi Recovery'))}
                        </Text>
                      </TouchableOpacity>
                      {customRecovery ? (
                        <TouchableOpacity
                          onPress={() => onChangeCustomRecovery(null)}
                          style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: '#E2E8F0' }}
                        >
                          <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#334155' }}>
                            ↺ {lang === 'de' ? 'Plan' : lang === 'fr' ? 'Plan' : lang === 'en' ? 'Plan' : 'Piano'} ({daily?.basePostP || 0}{macroLetters(lang).p}/{daily?.basePostC || 0}{macroLetters(lang).c})
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                    {editingDiaryRec ? (
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                        {[
                          ['p', lang === 'de' ? 'Eiweiß (g)' : lang === 'fr' ? 'Protéines (g)' : lang === 'en' ? 'Protein (g)' : 'Proteine (g)', String(customRecovery?.p ?? daily?.postP ?? 0)],
                          ['c', lang === 'de' ? 'Kohlenh. (g)' : lang === 'fr' ? 'Glucides (g)' : lang === 'en' ? 'Carbs (g)' : 'Carbo (g)', String(customRecovery?.c ?? daily?.postC ?? 0)],
                          ['f', lang === 'de' ? 'Fette (g)' : lang === 'fr' ? 'Lipides (g)' : lang === 'en' ? 'Fat (g)' : 'Grassi (g)', String(customRecovery?.f ?? daily?.postF ?? 0)],
                        ].map(([field, lbl, val]) => (
                          <View key={field} style={{ flex: 1 }}>
                            <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#166534', marginBottom: 2 }}>{lbl}</Text>
                            <TextInput
                              nativeID={`diary-self-recovery-${field}`}
                              keyboardType="numeric"
                              value={val}
                              onChangeText={(txtVal) => {
                                const digits = String(txtVal).replace(/[^0-9]/g, '');
                                const maxV = field === 'p' ? 100 : field === 'c' ? 150 : 50;
                                const nextNum = digits === '' ? '' : String(Math.max(0, Math.min(maxV, parseInt(digits, 10) || 0)));
                                onChangeCustomRecovery({
                                  p: customRecovery?.p ?? String(daily?.postP ?? 0),
                                  c: customRecovery?.c ?? String(daily?.postC ?? 0),
                                  f: customRecovery?.f ?? String(daily?.postF ?? 0),
                                  [field]: nextNum,
                                });
                              }}
                              style={{
                                backgroundColor: '#FFFFFF',
                                borderWidth: 1,
                                borderColor: '#86EFAC',
                                borderRadius: 6,
                                paddingVertical: 4,
                                paddingHorizontal: 6,
                                fontSize: 12.5,
                                fontWeight: 'bold',
                                color: '#0F172A',
                                textAlign: 'center',
                              }}
                            />
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* ─── REGISTRAZIONE PASTI DEL GIORNO ─────────────────────────────────── */}
      {(M.getComponiMealsOrder ? M.getComponiMealsOrder(daily) : M.MEALS).map((m) => {
        const mealTarget = daily?.mealTargets?.[m] || { p: 30, c: 50, f: 15, isPeriWorkout: false };
        const mealTargetKcal = Math.round((mealTarget.c * 4) + (mealTarget.p * 4) + (mealTarget.f * 9));
        const isPeri = Boolean(mealTarget.isPeriWorkout);

        const entries = diaryEntries[m] || [];
        const plateConsumedForMeal = Object.values(consumedPlateItems || {}).filter((x) => x.meal === m);
        const recipeForMeal = todayRecipes[m];
        const isRecipeActive = Boolean(recipeForMeal);

        let mKcal = 0, mP = 0, mC = 0, mF = 0;
        entries.forEach((e) => { mKcal += e.kcal || 0; mP += e.p || 0; mC += e.c || 0; mF += e.f || 0; });
        plateConsumedForMeal.forEach((p) => { mKcal += p.kcal || 0; mP += p.p || 0; mC += p.c || 0; mF += p.f || 0; });
        if (isRecipeActive && recipeForMeal) {
          mKcal += recipeForMeal.kcal || 0;
          mP += (recipeForMeal.totP !== undefined ? recipeForMeal.totP : (recipeForMeal.p !== undefined ? recipeForMeal.p : recipeForMeal.gP)) || 0;
          mC += (recipeForMeal.totC !== undefined ? recipeForMeal.totC : (recipeForMeal.c !== undefined ? recipeForMeal.c : recipeForMeal.gC)) || 0;
          mF += (recipeForMeal.totF !== undefined ? recipeForMeal.totF : (recipeForMeal.f !== undefined ? recipeForMeal.f : recipeForMeal.gF)) || 0;
        }

        const checkOverMeal = hideMacros || m !== 'Cena';
        const isOverC = checkOverMeal && mealTarget.c > 0 && mC > Math.round(mealTarget.c * 1.12);
        const isOverP = checkOverMeal && mealTarget.p > 0 && mP > Math.round(mealTarget.p * 1.12);
        const isOverF = checkOverMeal && mealTarget.f > 0 && mF > Math.round(mealTarget.f * 1.12);
        const isOverKcal = checkOverMeal && mealTargetKcal > 0 && mKcal > Math.round(mealTargetKcal * 1.15);
        const isOverAny = isOverC || isOverP || isOverF || isOverKcal;
        const hasAnyFoodInMeal = entries.length > 0 || plateConsumedForMeal.length > 0 || isRecipeActive;
        const isLowProt = m !== 'Pre-nanna' && mealTarget.p >= 10 && hasAnyFoodInMeal && mP < Math.round(mealTarget.p * 0.75);
        const isLowCarbo = m !== 'Pre-nanna' && mealTarget.c >= 15 && hasAnyFoodInMeal && mC < Math.round(mealTarget.c * 0.75);
        const isLowFat = m !== 'Pre-nanna' && mealTarget.f >= 6 && hasAnyFoodInMeal && mF < Math.round(mealTarget.f * 0.75);
        const overParts = [];
        if (isOverC) overParts.push(hideMacros ? (lang === 'de' ? 'Kohlenhydrate' : lang === 'fr' ? 'Glucides' : lang === 'en' ? 'Carbs' : 'Carboidrati') : `+${Math.round(mC - mealTarget.c)}g ${lang === 'de' ? 'Kohlenh.' : lang === 'fr' ? 'glucides' : lang === 'en' ? 'carbs' : 'carbo'}`);
        if (isOverP) overParts.push(hideMacros ? (lang === 'de' ? 'Eiweiß' : lang === 'fr' ? 'Protéines' : lang === 'en' ? 'Protein' : 'Proteine') : `+${Math.round(mP - mealTarget.p)}g ${lang === 'de' ? 'Eiweiß' : lang === 'fr' ? 'prot.' : lang === 'en' ? 'protein' : 'prot'}`);
        if (isOverF) overParts.push(hideMacros ? (lang === 'de' ? 'Fette' : lang === 'fr' ? 'Lipides' : lang === 'en' ? 'Fats' : 'Grassi') : `+${Math.round(mF - mealTarget.f)}g ${lang === 'de' ? 'Fett' : lang === 'fr' ? 'lipides' : lang === 'en' ? 'fat' : 'grassi'}`);
        if (overParts.length === 0 && isOverKcal) overParts.push(hideMacros ? (lang === 'de' ? 'Gesamtmenge' : lang === 'fr' ? 'Quantité totale' : lang === 'en' ? 'Total portion' : 'Porzione totale') : `+${Math.round(mKcal - mealTargetKcal)} kcal`);

        const missingMealMacros = [];
        if (isLowProt) missingMealMacros.push(lang === 'de' ? 'Eiweiß' : lang === 'fr' ? 'Protéines' : lang === 'en' ? 'Protein' : 'Proteine');
        if (isLowCarbo) missingMealMacros.push(lang === 'de' ? 'Kohlenhydrate' : lang === 'fr' ? 'Glucides' : lang === 'en' ? 'Carbs' : 'Carboidrati');
        if (isLowFat) missingMealMacros.push(lang === 'de' ? 'Gesunde Fette' : lang === 'fr' ? 'Bons lipides' : lang === 'en' ? 'Healthy fats' : 'Grassi buoni');

        const lowProtMsg = hideMacros
          ? (missingMealMacros.length > 0
              ? (lang === 'de'
                  ? `🟡 Fehlt noch in dieser Mahlzeit: ${missingMealMacros.join(', ')}`
                  : lang === 'fr'
                  ? `🟡 Manque encore dans ce repas : ${missingMealMacros.join(', ')}`
                  : lang === 'en'
                  ? `🟡 Still missing in this meal: ${missingMealMacros.join(', ')}`
                  : `🟡 Manca ancora in questo pasto: ${missingMealMacros.join(', ')}`)
              : '')
          : isLowProt
          ? (lang === 'de'
              ? `🥩 Zu wenig Eiweiß in dieser Mahlzeit: ${Math.round(mP)}g von empfohlenen ${mealTarget.p}g (ergänze eine Proteinquelle für Muskelaufbau & Sättigung).`
              : lang === 'fr'
              ? `🥩 Protéines faibles sur ce repas : ${Math.round(mP)}g sur ${mealTarget.p}g conseillés (ajoutez une source protéique pour la satiété et l'équilibre).`
              : lang === 'en'
              ? `🥩 Low protein in this meal: ${Math.round(mP)}g out of ${mealTarget.p}g recommended (add a protein source for satiety & balance).`
              : `🥩 Proteine basse in questo pasto: hai assunto solo ${Math.round(mP)}g su ${mealTarget.p}g consigliati (aggiungi una fonte proteica per sazietà ed equilibrio).`)
          : '';
        const isCappedByDailyRem = (mKcal + remKcal) < mealTargetKcal;
        const effectiveMealCapKcal = isCappedByDailyRem ? Math.max(mKcal, mKcal + remKcal) : mealTargetKcal;
        const plannedToday = weekPlan?.[todayDayKey]?.[m] || null;

        return (
          <View key={m} style={[s.card, { marginBottom: 14, borderWidth: isPeri ? 2 : 1, borderColor: isPeri ? '#F59E0B' : '#E2E8F0' }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              <View style={{ flex: 1, minWidth: 140 }}>
                <Text style={[s.bold, { fontSize: 14.5 }]}>{(t.meals[m] || m).toUpperCase()}</Text>
                {!hideMacros ? (
                  <Text style={{ fontSize: 11, color: '#64748B', marginTop: 1 }}>
                    {lang === 'de' ? 'Mahlzeit-Budget:' : lang === 'fr' ? 'Budget repas :' : lang === 'en' ? 'Meal budget:' : 'Budget pasto:'} {mealTargetKcal} kcal • {macroLetters(lang).c} {mealTarget.c}g | {macroLetters(lang).p} {mealTarget.p}g | {macroLetters(lang).f} {mealTarget.f}g
                  </Text>
                ) : null}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                {allowAiDiario ? (
                  <>
                    <TouchableOpacity
                      onPress={() => openAiModal(m, 'photo')}
                      style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#93C5FD', paddingVertical: 6, paddingHorizontal: 8, borderRadius: 6 }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#1D4ED8' }}>
                        📷 {lang === 'de' ? 'Foto' : lang === 'fr' ? 'Photo' : lang === 'en' ? 'Photo' : 'Foto'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => openAiModal(m, 'voice')}
                      style={{ backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#6EE7B7', paddingVertical: 6, paddingHorizontal: 8, borderRadius: 6 }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#047857' }}>
                        🎙️ {lang === 'de' ? 'Sprache' : lang === 'fr' ? 'Dictée' : lang === 'en' ? 'Voice' : 'Detta'}
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : null}
                <TouchableOpacity
                  onPress={() => {
                    setActiveMealSearch(m);
                    setQuery('');
                    setSelectedFood(null);
                    setShowCreateCustomFood(false);
                    setCustomError('');
                  }}
                  style={{ backgroundColor: '#0F172A', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 6 }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#FFFFFF' }}>+ {lang === 'de' ? 'Hinzufügen' : lang === 'fr' ? 'Ajouter aliment' : lang === 'en' ? 'Add food' : 'Aggiungi cibo'}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Banner Peri-Workout per Atleta (2g/kg) */}
            {isPeri ? (
              <View style={{ backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#F59E0B', borderRadius: 6, padding: 6, marginTop: 8 }}>
                <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#B45309', textAlign: 'center' }}>
                  {lang === 'de' ? `⚡ Peri-Workout-Mahlzeit (Strategisches Kohlenhydrat-Ziel ~2.0 g/kg: ${mealTarget.c}g)` : lang === 'fr' ? `⚡ Repas Péri-Workout (Objectif glucides stratégique ~2.0 g/kg: ${mealTarget.c}g)` : lang === 'en' ? `⚡ Peri-Workout Meal (Strategic carb target ~2.0 g/kg: ${mealTarget.c}g)` : `⚡ Pasto Peri-Workout (Target carboidrati strategico ~2.0 g/kg: ${mealTarget.c}g)`}
                </Text>
              </View>
            ) : null}

            {/* Riepilogo consumato nel pasto */}
            {!hideMacros ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#F8FAFC', paddingVertical: 5, paddingHorizontal: 8, borderRadius: 6, marginTop: 6 }}>
                <Text style={{ fontSize: 11, fontWeight: 'bold', color: isOverAny ? '#DC2626' : '#334155' }}>
                  {lang === 'de' ? 'Aufgenommen:' : lang === 'fr' ? 'Consommés :' : lang === 'en' ? 'Consumed:' : 'Consumati:'} {mKcal} / {effectiveMealCapKcal} kcal
                </Text>
                <Text style={{ fontSize: 11, fontWeight: '600', color: isOverAny ? '#DC2626' : '#475569' }}>
                  {macroLetters(lang).c}: {mC}/{mealTarget.c}g | {macroLetters(lang).p}: {mP}/{mealTarget.p}g | {macroLetters(lang).f}: {mF}/{mealTarget.f}g
                </Text>
              </View>
            ) : null}
            {!hideMacros && isCappedByDailyRem ? (
              <Text style={{ fontSize: 10.5, color: '#0369A1', fontWeight: '600', marginTop: 4 }}>
                {lang === 'de'
                  ? `ℹ️ An das heutige Restbudget angepasst (${remKcal} kcal übrig) — ursprüngliches Budget: ${mealTargetKcal} kcal.`
                  : lang === 'fr'
                  ? `ℹ️ Plafonné au reste du jour (${remKcal} kcal) — budget initial du repas : ${mealTargetKcal} kcal.`
                  : lang === 'en'
                  ? `ℹ️ Capped to today's remaining (${remKcal} kcal) — original meal budget: ${mealTargetKcal} kcal.`
                  : `ℹ️ Adattato al residuo di oggi (${remKcal} kcal rimanenti) — budget teorico pasto: ${mealTargetKcal} kcal.`}
              </Text>
            ) : null}

            {/* Avviso superamento budget pasto per proteggere la cena */}
            {isOverAny ? (
              <View style={{ backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FCA5A5', borderRadius: 6, padding: 6, marginTop: 6 }}>
                <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#B91C1C' }}>
                  {m === 'Cena'
                    ? (lang === 'de'
                        ? `🔴 Zu viel in dieser Mahlzeit: ${overParts.join(', ')}.`
                        : lang === 'fr'
                        ? `🔴 En excès dans ce repas : ${overParts.join(', ')}.`
                        : lang === 'en'
                        ? `🔴 Too high in this meal: ${overParts.join(', ')}.`
                        : `🔴 Troppi in questo pasto: ${overParts.join(', ')}.`)
                    : lang === 'de'
                    ? `⚠️ Diese Mahlzeit überschreitet das empfohlene Budget (${overParts.join(', ')}). Achte darauf, beim Abendessen nicht zu stark einsparen zu müssen!`
                    : lang === 'fr'
                    ? `⚠️ Ce repas dépasse le budget conseillé (${overParts.join(', ')}). Attention à ne pas trop réduire le dîner !`
                    : lang === 'en'
                    ? `⚠️ This meal exceeds recommended budget (${overParts.join(', ')}). Be careful not to take too many macros from dinner!`
                    : `⚠️ Questo pasto supera il budget consigliato (${overParts.join(', ')}). Attenzione a non togliere troppi macro alla cena!`}
                </Text>
                {lowProtMsg ? (
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#991B1B', marginTop: 4 }}>
                    {lowProtMsg}
                  </Text>
                ) : null}
              </View>
            ) : lowProtMsg ? (
              <View style={{ backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FCD34D', borderRadius: 6, padding: 6, marginTop: 6 }}>
                <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#92400E' }}>
                  {lowProtMsg}
                </Text>
              </View>
            ) : null}

            {/* Ricetta dal Ricettario / AI Frigo se segnata come mangiata */}
            {isRecipeActive ? (
              <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 8, marginTop: 8, marginBottom: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>
                      🥗 {recipeForMeal.title || trRecipeText(recipeForMeal, lang).title} <Text style={{ fontSize: 10.5, fontWeight: 'normal', color: '#15803D' }}>{lang === 'de' ? '(Rezept)' : lang === 'fr' ? '(Recette)' : lang === 'en' ? '(Recipe)' : '(dal Ricettario)'}</Text>
                    </Text>
                    {recipeForMeal.ingredientsLabel ? (
                      <Text style={{ fontSize: 10.5, color: '#15803D', marginTop: 1 }}>
                        {recipeForMeal.ingredientsLabel}
                      </Text>
                    ) : null}
                    {!hideMacros ? (
                      <Text style={{ fontSize: 10.5, color: '#166534', marginTop: 2 }}>
                        {Math.round(recipeForMeal.kcal || 0)} kcal • {macroLetters(lang).p} {Math.round(recipeForMeal.totP !== undefined ? recipeForMeal.totP : (recipeForMeal.p !== undefined ? recipeForMeal.p : recipeForMeal.gP) || 0)}g | {macroLetters(lang).c} {Math.round(recipeForMeal.totC !== undefined ? recipeForMeal.totC : (recipeForMeal.c !== undefined ? recipeForMeal.c : recipeForMeal.gC) || 0)}g | {macroLetters(lang).f} {Math.round(recipeForMeal.totF !== undefined ? recipeForMeal.totF : (recipeForMeal.f !== undefined ? recipeForMeal.f : recipeForMeal.gF) || 0)}g
                      </Text>
                    ) : null}
                  </View>
                  {onRemoveConsumedRecipe ? (
                    <TouchableOpacity onPress={() => onRemoveConsumedRecipe(m)}>
                      <Text style={{ color: '#EF4444', fontSize: 14, fontWeight: 'bold', padding: 4 }}>✕</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            ) : null}

            {/* Voci da Componi Piatto */}
            {plateConsumedForMeal.map((item) => (
              <View
                key={item.id}
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingVertical: 5,
                  paddingHorizontal: 8,
                  backgroundColor: '#DCFCE7',
                  borderRadius: 6,
                  marginTop: 6,
                }}
              >
                <View style={{ flex: 1, minWidth: 0, marginRight: 8 }}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: '#166534' }}>
                    🍽️ {trFood(item.nome, lang)} ({item.gCrudo}g {lang === 'de' ? 'roh' : lang === 'fr' ? 'cru' : lang === 'en' ? 'raw' : 'crudo'})
                  </Text>
                  {!hideMacros ? (
                    <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#15803D', marginTop: 1 }}>
                      {item.kcal} kcal | {macroLetters(lang).p} {item.p}g | {macroLetters(lang).c} {item.c}g | {macroLetters(lang).f} {item.f}g
                    </Text>
                  ) : null}
                </View>
                {onRemovePlateItem ? (
                  <TouchableOpacity onPress={() => onRemovePlateItem(m, item.id)}>
                    <Text style={{ color: '#EF4444', fontSize: 14, fontWeight: 'bold', padding: 4 }}>✕</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ))}

            {/* Voci registrate manualmente */}
            {entries.length === 0 && plateConsumedForMeal.length === 0 && !isRecipeActive ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                <Text style={{ fontSize: 11.5, color: '#94A3B8', fontStyle: 'italic' }}>
                  {lang === 'de'
                    ? `Noch nichts für ${(t.meals[m] || m)} eingetragen.`
                    : lang === 'fr'
                    ? `Aucun aliment enregistré pour ${(t.meals[m] || m).toLowerCase()}.`
                    : lang === 'en'
                    ? `No food logged for ${(t.meals[m] || m).toLowerCase()}.`
                    : `Nessun alimento registrato per ${m.toLowerCase()}.`}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  {plannedToday ? (
                    <TouchableOpacity
                      onPress={() => {
                        if (plannedToday.isCustomFree && Array.isArray(plannedToday.items)) {
                          plannedToday.items.forEach((pIt, idx) => {
                            onAddEntry && onAddEntry(m, {
                              id: `${Date.now()}_wp_${idx}_${Math.random().toString(36).substring(2, 6)}`,
                              foodId: pIt.foodId,
                              nome: pIt.nome,
                              grams: pIt.grams,
                              isCooked: Boolean(pIt.isCooked),
                              kcal: pIt.kcal || 0,
                              p: pIt.p || 0,
                              c: pIt.c || 0,
                              f: pIt.f || 0,
                            });
                          });
                        } else if (onLoadPlannedRecipe) {
                          onLoadPlannedRecipe(m, plannedToday);
                        }
                      }}
                      style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#166534' }}>
                        📅 {lang === 'de' ? 'Aus Wochenplan laden' : lang === 'fr' ? 'Charger du menu' : lang === 'en' ? 'Load from Menu' : 'Carica da Menù di oggi'}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  {(prevDiaryEntries?.[m] || []).length > 0 ? (
                    <TouchableOpacity
                      onPress={() => {
                        (prevDiaryEntries[m] || []).forEach((prevItem, pIdx) => {
                          onAddEntry && onAddEntry(m, {
                            ...prevItem,
                            id: `${Date.now()}_${pIdx}_${Math.random().toString(36).substring(2, 6)}`,
                          });
                        });
                      }}
                      style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#93C5FD', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#1D4ED8' }}>
                        📋 {lang === 'de' ? 'Vortag wiederholen' : lang === 'fr' ? 'Répéter jour préc.' : lang === 'en' ? 'Repeat prev. day' : 'Ripeti giorno prec.'} ({prevDiaryEntries[m].length})
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            ) : null}

            {entries.map((entry) => (
              <View
                key={entry.id}
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingVertical: 5,
                  paddingHorizontal: 8,
                  backgroundColor: '#F8FAFC',
                  borderRadius: 6,
                  marginTop: 6,
                  borderWidth: 1,
                  borderColor: '#E2E8F0',
                }}
              >
                <View style={{ flex: 1, minWidth: 0, marginRight: 8 }}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: '#0F172A' }}>
                    {trFood(entry.nome, lang)} ({entry.grams}g {entry.isCooked ? (lang === 'de' ? 'gegart' : lang === 'fr' ? 'cuit' : lang === 'en' ? 'cooked' : 'cotto') : (lang === 'de' ? 'roh' : lang === 'fr' ? 'cru' : lang === 'en' ? 'raw' : 'crudo')})
                  </Text>
                  {!hideMacros ? (
                    <Text style={{ fontSize: 10.5, color: '#64748B' }}>
                      {entry.kcal} kcal | {macroLetters(lang).p} {entry.p}g | {macroLetters(lang).c} {entry.c}g | {macroLetters(lang).f} {entry.f}g
                    </Text>
                  ) : null}
                </View>
                <TouchableOpacity onPress={() => onRemoveEntry && onRemoveEntry(m, entry.id)}>
                  <Text style={{ color: '#EF4444', fontSize: 14, fontWeight: 'bold', padding: 4 }}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        );
      })}

      {/* ─── SALVA L'INTERA GIORNATA NEL MENÙ DI OGGI (SOVRASCRIVE) ─────────────── */}
      {onSaveDayToMenu ? (() => {
        const hasAnyToday = M.MEALS.some((mk) =>
          (diaryEntries[mk] || []).length > 0 ||
          Object.values(consumedPlateItems || {}).some((x) => x.meal === mk) ||
          Boolean(todayRecipes[mk])
        );
        if (!hasAnyToday) return null;
        return (
          <View style={{ marginBottom: 14 }}>
            <TouchableOpacity
              onPress={() => {
                const payload = {};
                M.MEALS.forEach((mk) => {
                  const mEntries = diaryEntries[mk] || [];
                  const mPlate = Object.values(consumedPlateItems || {}).filter((x) => x.meal === mk);
                  const mRec = todayRecipes[mk];
                  if (mRec && mEntries.length === 0 && mPlate.length === 0) {
                    payload[mk] = mRec;
                    return;
                  }
                  const combinedItems = [];
                  if (mRec) {
                    combinedItems.push({
                      id: `rec_${Date.now()}_${mk}`,
                      foodId: mRec.id,
                      nome: mRec.title || trRecipeText(mRec, lang).title || 'Ricetta',
                      isCustom: true,
                      grams: 1,
                      gramsRaw: 1,
                      isCooked: false,
                      cookedRatio: 1.0,
                      kcal: Math.round(mRec.kcal || 0),
                      p: Math.round(mRec.totP ?? mRec.p ?? mRec.gP ?? 0),
                      c: Math.round(mRec.totC ?? mRec.c ?? mRec.gC ?? 0),
                      f: Math.round(mRec.totF ?? mRec.f ?? mRec.gF ?? 0),
                    });
                  }
                  mPlate.forEach((pl, i) => {
                    combinedItems.push({
                      id: `pl_${Date.now()}_${i}`,
                      foodId: pl.id,
                      nome: pl.nome,
                      isCustom: false,
                      grams: Math.round(pl.gCrudo || 0),
                      gramsRaw: Math.round(pl.gCrudo || 0),
                      isCooked: false,
                      cookedRatio: 1.0,
                      kcal: Math.round(pl.kcal || 0),
                      p: Math.round(pl.p || 0),
                      c: Math.round(pl.c || 0),
                      f: Math.round(pl.f || 0),
                    });
                  });
                  mEntries.forEach((en, i) => {
                    combinedItems.push({
                      id: `en_${Date.now()}_${i}`,
                      foodId: en.foodId,
                      nome: en.nome,
                      isCustom: Boolean(String(en.foodId || '').startsWith('custom') || String(en.foodId || '').startsWith('ai_')),
                      grams: Math.round(en.grams || 0),
                      gramsRaw: Math.round(en.grams || 0),
                      isCooked: Boolean(en.isCooked),
                      cookedRatio: 1.0,
                      kcal: Math.round(en.kcal || 0),
                      p: Math.round(en.p || 0),
                      c: Math.round(en.c || 0),
                      f: Math.round(en.f || 0),
                    });
                  });
                  if (combinedItems.length > 0) {
                    payload[mk] = {
                      id: `custom_${todayDayKey}_${mk}`,
                      m: mk,
                      isCustomFree: true,
                      n: combinedItems.map((x) => `${x.nome} ${x.grams}g`).join(' + '),
                      items: combinedItems,
                      kcal: combinedItems.reduce((a, b) => a + (b.kcal || 0), 0),
                      totC: combinedItems.reduce((a, b) => a + (b.c || 0), 0),
                      totP: combinedItems.reduce((a, b) => a + (b.p || 0), 0),
                      totF: combinedItems.reduce((a, b) => a + (b.f || 0), 0),
                    };
                  } else {
                    payload[mk] = null;
                  }
                });
                onSaveDayToMenu(payload);
                const dayLbl = trDayLabel(t.days?.[todayDayKey] || todayDayKey, lang);
                setSavedDayMenuMsg(
                  lang === 'de'
                    ? `✅ Tag im heutigen Wochenplan (${dayLbl}) gespeichert!`
                    : lang === 'fr'
                    ? `✅ Journée enregistrée dans le menu d'aujourd'hui (${dayLbl}) !`
                    : lang === 'en'
                    ? `✅ Day saved to today's Weekly Menu (${dayLbl})!`
                    : `✅ Giornata salvata nel Menù di oggi (${dayLbl})!`
                );
                setTimeout(() => setSavedDayMenuMsg(''), 3500);
              }}
              style={[s.btn, { backgroundColor: '#0F172A', marginTop: 2 }]}
            >
              <Text style={[s.btnTxt, { color: '#A3E635', fontSize: 13 }]}>
                💾 {lang === 'de' ? 'Heutigen Tag im Wochenplan speichern' : lang === 'fr' ? 'Enregistrer la journée dans le menu du jour' : lang === 'en' ? 'Save full day to today’s Weekly Menu' : 'Salva la giornata nel Menù di oggi'}
              </Text>
            </TouchableOpacity>
            {savedDayMenuMsg ? (
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534', textAlign: 'center', marginTop: 6 }}>
                {savedDayMenuMsg}
              </Text>
            ) : null}
          </View>
        );
      })() : null}

      {/* ─── MODALE DI RICERCA ALIMENTI CREA ─────────────────────────────────── */}
      {activeMealSearch ? (
        <Modal
          visible={true}
          transparent
          animationType="fade"
          onRequestClose={() => { setActiveMealSearch(null); setShowCreateCustomFood(false); setCustomError(''); }}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: 'rgba(0,0,0,0.6)',
              justifyContent: 'center',
              alignItems: 'center',
              padding: 16,
            }}
          >
            <View style={{ backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, width: '100%', maxWidth: 440, maxHeight: '90%' }}>
            <View style={s.rowBet}>
              <Text style={[s.bold, { fontSize: 15 }]}>{lang === 'de' ? 'Hinzufügen zu' : lang === 'fr' ? 'Ajouter à' : lang === 'en' ? 'Add to' : 'Aggiungi a'} {t.meals[activeMealSearch] || activeMealSearch}</Text>
              <TouchableOpacity onPress={() => { setActiveMealSearch(null); setShowCreateCustomFood(false); setCustomError(''); }}>
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#64748B' }}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Barra di ricerca */}
            {!showCreateCustomFood ? (
              <TextInput
                style={[s.tInp, { marginTop: 10, outlineStyle: 'none' }]}
                placeholder={t.searchFoodPh || "Cerca alimento (es. latte, muesli, avena, pollo)..."}
                value={query}
                onChangeText={setQuery}
                autoFocus
              />
            ) : null}

            {/* Pulsante Crea Alimento Personale */}
            {!selectedFood && !showCreateCustomFood ? (
              <TouchableOpacity
                onPress={() => {
                  setCustomName(query.trim());
                  setCustomC('');
                  setCustomP('');
                  setCustomF('');
                  setCustomError('');
                  setShowCreateCustomFood(true);
                }}
                style={{
                  marginTop: 6,
                  marginBottom: 8,
                  paddingVertical: 7,
                  paddingHorizontal: 10,
                  borderRadius: 8,
                  backgroundColor: '#EFF6FF',
                  borderWidth: 1,
                  borderColor: '#93C5FD',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1D4ED8' }}>
                  ➕ {lang === 'de' ? 'Eigenes Lebensmittel anlegen (pro 100g)' : lang === 'fr' ? 'Créer un aliment personnel (valeurs /100g)' : lang === 'en' ? 'Create personal food (per 100g)' : 'Crea alimento personale (valori su 100g)'}
                </Text>
              </TouchableOpacity>
            ) : null}

            {/* Form Creazione Alimento Personale */}
            {showCreateCustomFood && !selectedFood ? (
              <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 12, marginTop: 10 }}>
                <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A', marginBottom: 8 }}>
                  ⭐ {lang === 'de' ? 'Neues eigenes Lebensmittel (pro 100g)' : lang === 'fr' ? 'Nouvel aliment personnel (pour 100g)' : lang === 'en' ? 'New personal food (per 100g)' : 'Nuovo alimento personale (per 100g)'}
                </Text>
                {allowAiDiario ? (
                  <View style={{ marginBottom: 8 }}>
                    <TouchableOpacity
                      disabled={labelScanLoading}
                      onPress={handleScanLabelPhoto}
                      style={{
                        backgroundColor: labelScanLoading ? '#CBD5E1' : '#EFF6FF',
                        borderWidth: 1,
                        borderColor: '#60A5FA',
                        borderRadius: 8,
                        paddingVertical: 8,
                        paddingHorizontal: 10,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1D4ED8' }}>
                        {labelScanLoading
                          ? (lang === 'de' ? '⏳ Etikett wird gelesen...' : lang === 'fr' ? '⏳ Lecture de l’étiquette...' : lang === 'en' ? '⏳ Scanning label...' : '⏳ Lettura etichetta AI...')
                          : (lang === 'de' ? '📷 Nährwertetikett fotografieren (/100g)' : lang === 'fr' ? '📷 Scanner l’étiquette (/100g)' : lang === 'en' ? '📷 Scan nutrition label (/100g)' : '📷 Scansiona etichetta nutrizionale (AI /100g)')}
                      </Text>
                    </TouchableOpacity>
                    {labelScanMsg ? (
                      <Text style={{ fontSize: 11, fontWeight: '600', color: '#15803D', marginTop: 4 }}>{labelScanMsg}</Text>
                    ) : null}
                  </View>
                ) : null}
                <Text style={{ fontSize: 11, fontWeight: '600', color: '#475569', marginBottom: 3 }}>
                  {lang === 'de' ? 'Produktname' : lang === 'fr' ? 'Nom du produit' : lang === 'en' ? 'Product name' : 'Nome alimento / prodotto'}
                </Text>
                <TextInput
                  style={[s.inp, { marginBottom: 8, outlineStyle: 'none' }]}
                  placeholder={lang === 'de' ? 'z.B. Energieriegel, Gel...' : lang === 'fr' ? 'Ex. Barre énergétique...' : lang === 'en' ? 'E.g. Energy bar...' : 'Es. Barretta Enervit, Gel, Biscotto...'}
                  value={customName}
                  onChangeText={setCustomName}
                />
                <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#B45309', marginBottom: 2 }}>
                      {lang === 'de' ? 'Kohlenh. /100g' : lang === 'fr' ? 'Glucides /100g' : lang === 'en' ? 'Carbs /100g' : 'Carbo /100g'}
                    </Text>
                    <TextInput
                      style={[s.inp, { textAlign: 'center', outlineStyle: 'none' }]}
                      inputMode="decimal"
                      placeholder="0"
                      value={customC}
                      onChangeText={setCustomC}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#1D4ED8', marginBottom: 2 }}>
                      {lang === 'de' ? 'Eiweiß /100g' : lang === 'fr' ? 'Prot. /100g' : lang === 'en' ? 'Prot. /100g' : 'Prot. /100g'}
                    </Text>
                    <TextInput
                      style={[s.inp, { textAlign: 'center', outlineStyle: 'none' }]}
                      inputMode="decimal"
                      placeholder="0"
                      value={customP}
                      onChangeText={setCustomP}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#047857', marginBottom: 2 }}>
                      {lang === 'de' ? 'Fett /100g' : lang === 'fr' ? 'Lip. /100g' : lang === 'en' ? 'Fat /100g' : 'Grassi /100g'}
                    </Text>
                    <TextInput
                      style={[s.inp, { textAlign: 'center', outlineStyle: 'none' }]}
                      inputMode="decimal"
                      placeholder="0"
                      value={customF}
                      onChangeText={setCustomF}
                    />
                  </View>
                </View>
                <View style={{ backgroundColor: '#FEF3C7', padding: 6, borderRadius: 6, marginBottom: 8, alignItems: 'center' }}>
                  <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#92400E' }}>
                    {lang === 'de' ? 'Berechnete Energie:' : lang === 'fr' ? 'Énergie calculée :' : lang === 'en' ? 'Calculated energy:' : 'Energia calcolata:'} {liveCustomKcal} kcal / 100g
                  </Text>
                </View>
                {customError ? (
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#DC2626', marginBottom: 8 }}>
                    ⚠️ {customError}
                  </Text>
                ) : null}
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    onPress={() => { setShowCreateCustomFood(false); setCustomError(''); }}
                    style={{ flex: 1, paddingVertical: 10, borderRadius: 8, backgroundColor: '#E2E8F0', alignItems: 'center' }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155' }}>
                      {lang === 'de' ? 'Abbrechen' : lang === 'fr' ? 'Annuler' : lang === 'en' ? 'Cancel' : 'Annulla'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSaveCustomFood}
                    style={{ flex: 2, paddingVertical: 10, borderRadius: 8, backgroundColor: '#16A34A', alignItems: 'center' }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#FFFFFF' }}>
                      ✓ {lang === 'de' ? 'Speichern & nutzen' : lang === 'fr' ? 'Enregistrer et Utiliser' : lang === 'en' ? 'Save & Use' : 'Salva e Usa'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}

            {/* Lista rapida Alimenti Personali salvati (quando query < 2) */}
            {!showCreateCustomFood && !selectedFood && query.trim().length < 2 && (customFoods || []).length > 0 ? (
              <ScrollView style={{ maxHeight: 200, marginBottom: 10 }}>
                <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#1D4ED8', marginBottom: 4 }}>
                  ⭐ {lang === 'de' ? 'Deine gespeicherten Lebensmittel:' : lang === 'fr' ? 'Vos aliments personnels :' : lang === 'en' ? 'Your personal foods:' : 'I tuoi alimenti personali salvati:'}
                </Text>
                {customFoods.map((item) => (
                  <View
                    key={item.id}
                    style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 7, borderBottomWidth: 1, borderColor: '#F1F5F9' }}
                  >
                    <TouchableOpacity onPress={() => selectFoodForMeal(item)} style={{ flex: 1, marginRight: 8 }}>
                      <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#0F172A' }}>⭐ {item.nome}</Text>
                      <Text style={{ fontSize: 10.5, color: '#64748B' }}>
                        100g: {item.kcal} kcal | {macroLetters(lang).c} {item.c}g | {macroLetters(lang).p} {item.p}g | {macroLetters(lang).f} {item.f}g
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => onRemoveCustomFood && onRemoveCustomFood(item.id)}
                      style={{ paddingHorizontal: 6, paddingVertical: 4 }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#EF4444' }}>✕</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            ) : null}

            {/* Messaggio nessun risultato */}
            {!showCreateCustomFood && !selectedFood && query.trim().length >= 2 && searchResults.length === 0 ? (
              <Text style={{ fontSize: 12, color: '#64748B', fontStyle: 'italic', textAlign: 'center', paddingVertical: 12 }}>
                {lang === 'de'
                  ? 'Kein Lebensmittel gefunden. Tippe oben auf „Eigenes Lebensmittel anlegen“!'
                  : lang === 'fr'
                  ? 'Aucun aliment trouvé. Touchez "Créer un aliment personnel" ci-dessus !'
                  : lang === 'en'
                  ? 'No foods found. Tap "Create personal food" above!'
                  : 'Nessun alimento trovato nel database. Tocca "Crea alimento personale" qui sopra!'}
              </Text>
            ) : null}

            {/* Risultati ricerca */}
            {!showCreateCustomFood && searchResults.length > 0 && !selectedFood ? (
              <ScrollView style={{ maxHeight: 200, marginBottom: 10 }}>
                {searchResults.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => selectFoodForMeal(item)}
                    style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: '#F1F5F9' }}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#0F172A' }}>
                      {item.isCustom ? '⭐ ' : ''}{item.isCustom ? item.nome : trFood(item.nome, lang)}
                    </Text>
                    <Text style={{ fontSize: 10.5, color: '#64748B' }}>
                      100g: {item.kcal} kcal | {macroLetters(lang).c} {item.c}g | {macroLetters(lang).p} {item.p}g | {macroLetters(lang).f} {item.f}g
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : null}

            {/* Form Grammi se alimento selezionato */}
            {selectedFood ? (
              <View style={{ backgroundColor: '#F8FAFC', padding: 12, borderRadius: 8, marginTop: 6, marginBottom: 10 }}>
                <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A', marginBottom: 6 }}>
                  {selectedFood.isCustom ? selectedFood.nome : trFood(selectedFood.nome, lang)}
                </Text>

                {/* Scelta Crudo o Cotto */}
                {selectedFood.cookedRatio && selectedFood.cookedRatio !== 1.0 ? (
                  <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8 }}>
                    <TouchableOpacity
                      onPress={() => {
                        if (isCookedChoice) {
                          const curG = parseFloat(String(gramsInput).replace(',', '.'));
                          if (Number.isFinite(curG) && curG > 0 && selectedFood.cookedRatio > 0) {
                            setGramsInput(String(Math.round(curG / selectedFood.cookedRatio)));
                          }
                          setIsCookedChoice(false);
                        }
                      }}
                      style={[s.chip, !isCookedChoice && s.chipAct, { flex: 1, alignItems: 'center' }]}
                    >
                      <Text style={[s.cTxt, !isCookedChoice && s.cTxtAct]}>{lang === 'de' ? 'Rohgewicht' : lang === 'fr' ? 'Poids Cru' : lang === 'en' ? 'Raw Weight' : 'Peso a Crudo'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        if (!isCookedChoice) {
                          const curG = parseFloat(String(gramsInput).replace(',', '.'));
                          if (Number.isFinite(curG) && curG > 0 && selectedFood.cookedRatio > 0) {
                            setGramsInput(String(Math.round(curG * selectedFood.cookedRatio)));
                          }
                          setIsCookedChoice(true);
                        }
                      }}
                      style={[s.chip, isCookedChoice && s.chipAct, { flex: 1, alignItems: 'center' }]}
                    >
                      <Text style={[s.cTxt, isCookedChoice && s.cTxtAct]}>{lang === 'de' ? 'Gegart' : lang === 'fr' ? 'Poids Cuit' : lang === 'en' ? 'Cooked Weight' : 'Peso da Cotto'}</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#475569' }}>
                    {lang === 'de' ? 'Gramm zu verzehren:' : lang === 'fr' ? 'Grammes à consommer :' : lang === 'en' ? 'Grams to consume:' : 'Grammi da consumare:'}
                  </Text>
                  <Text style={{ fontSize: 10.5, color: '#0284C7', fontWeight: 'bold' }}>
                    {lang === 'de' ? `💡 Empfohlen: ${gramsInput}g` : lang === 'fr' ? `💡 Suggérés : ${gramsInput}g` : lang === 'en' ? `💡 Suggested: ${gramsInput}g` : `💡 Suggeriti: ${gramsInput}g`}
                  </Text>
                </View>
                <TextInput
                  style={[s.inp, { textAlign: 'center', marginBottom: 6, outlineStyle: 'none' }]}
                  inputMode="decimal"
                  value={gramsInput}
                  onChangeText={setGramsInput}
                />
                {(() => {
                  const gNum = parseFloat(String(gramsInput).replace(',', '.')) || 0;
                  const effRaw = isCookedChoice && selectedFood.cookedRatio > 0 ? (gNum / selectedFood.cookedRatio) : gNum;
                  const ml = macroLetters(lang);
                  const pvK = Math.round(((selectedFood.kcal || 0) * effRaw) / 100);
                  const pvC = Math.round(((selectedFood.c || 0) * effRaw) / 100);
                  const pvP = Math.round(((selectedFood.p || 0) * effRaw) / 100);
                  const pvF = Math.round(((selectedFood.f || 0) * effRaw) / 100);
                  return (
                    <Text style={{ fontSize: 11, color: '#475569', textAlign: 'center', marginBottom: 8, fontWeight: '600' }}>
                      {pvK} kcal • {ml.c}: {pvC}g • {ml.p}: {pvP}g • {ml.f}: {pvF}g
                      {isCookedChoice && selectedFood.cookedRatio > 0 ? ` (~${Math.round(effRaw)}g ${lang === 'de' ? 'roh' : lang === 'fr' ? 'cru' : lang === 'en' ? 'raw' : 'crudo'})` : ''}
                    </Text>
                  );
                })()}

                <TouchableOpacity
                  style={[s.btn, { backgroundColor: '#16A34A', marginTop: 0 }]}
                  onPress={handleConfirmAdd}
                >
                  <Text style={[s.btnTxt, { color: '#FFFFFF' }]}>✓ {lang === 'de' ? 'Bestätigen & hinzufügen' : lang === 'fr' ? 'Confirmer et Ajouter' : lang === 'en' ? 'Confirm and Add' : 'Conferma e Aggiungi'}</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>
      ) : null}

      {/* ─── MODALE AI: FOTO PIATTO & DETTA PASTO (SOLO DIARIO LIBERO) ─────── */}
      {allowAiDiario && aiMeal ? (
        <Modal
          visible={true}
          transparent
          animationType="fade"
          onRequestClose={closeAiModal}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: 'rgba(15,23,42,0.72)',
              justifyContent: 'center',
              alignItems: 'center',
              padding: 14,
            }}
          >
            <View style={{ backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, width: '100%', maxWidth: 460, maxHeight: '92%' }}>
              <View style={s.rowBet}>
                <Text style={[s.bold, { fontSize: 15, color: '#0F172A', flex: 1 }]}>
                  {aiMode === 'photo'
                    ? (lang === 'de' ? '📷 Gericht fotografieren (KI)' : lang === 'fr' ? '📷 Photo du plat (IA)' : lang === 'en' ? '📷 Dish Photo (AI)' : '📷 Foto piatto (AI)')
                    : aiMode === 'restaurant'
                    ? (lang === 'de' ? '🍽️ Restaurant-Berater (KI)' : lang === 'fr' ? '🍽️ Conseil Restaurant (IA)' : lang === 'en' ? '🍽️ Restaurant Advisor (AI)' : '🍽️ Cosa ordino al ristorante? (AI)')
                    : (lang === 'de' ? '🎙️ Mahlzeit diktieren (KI)' : lang === 'fr' ? '🎙️ Dicter le repas (IA)' : lang === 'en' ? '🎙️ Voice / Dictate meal (AI)' : '🎙️ Detta pasto (AI)')}
                  {' • '}{t.meals[aiMeal] || aiMeal}
                </Text>
                <TouchableOpacity onPress={closeAiModal}>
                  <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#64748B', padding: 4 }}>✕</Text>
                </TouchableOpacity>
              </View>

              {/* Switch rapido Foto <-> Voce <-> Ristorante */}
              <View style={{ flexDirection: 'row', gap: 5, marginTop: 10, marginBottom: 10 }}>
                <TouchableOpacity
                  onPress={() => { stopMediaTracks(); setAiMode('photo'); setAiError(''); setAiResult(null); setRestaurantAdvice(null); }}
                  style={[s.chip, aiMode === 'photo' && s.chipAct, { flex: 1, alignItems: 'center', paddingHorizontal: 4 }]}
                >
                  <Text style={[s.cTxt, aiMode === 'photo' && s.cTxtAct, { fontSize: 11 }]}>
                    📷 {lang === 'de' ? 'Foto' : lang === 'fr' ? 'Photo' : lang === 'en' ? 'Photo' : 'Foto'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => { setAiMode('voice'); setAiError(''); setAiResult(null); setRestaurantAdvice(null); }}
                  style={[s.chip, aiMode === 'voice' && s.chipAct, { flex: 1, alignItems: 'center', paddingHorizontal: 4 }]}
                >
                  <Text style={[s.cTxt, aiMode === 'voice' && s.cTxtAct, { fontSize: 11 }]}>
                    🎙️ {lang === 'de' ? 'Sprache' : lang === 'fr' ? 'Voix' : lang === 'en' ? 'Voice' : 'Detta'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => { stopMediaTracks(); setAiMode('restaurant'); setAiError(''); setAiResult(null); setRestaurantAdvice(null); }}
                  style={[s.chip, aiMode === 'restaurant' && s.chipAct, { flex: 1, alignItems: 'center', paddingHorizontal: 4 }]}
                >
                  <Text style={[s.cTxt, aiMode === 'restaurant' && s.cTxtAct, { fontSize: 11 }]}>
                    🍽️ {lang === 'de' ? 'Menü' : lang === 'fr' ? 'Resto' : lang === 'en' ? 'Menu' : 'Ristorante'}
                  </Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={{ maxHeight: 480 }} showsVerticalScrollIndicator={false}>
                {/* ─── SEZIONE CATTURA (SE NON C'È ANCORA RISULTATO) ─── */}
                {!aiResult && !restaurantAdvice ? (
                  <View>
                    {aiMode === 'restaurant' ? (
                      <View>
                        {/* Budget residuo odierno + Pasto destinazione */}
                        <View style={{ backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#7DD3FC', borderRadius: 10, padding: 10, marginBottom: 10 }}>
                          <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#0369A1', marginBottom: 4 }}>
                            🎯 {lang === 'de' ? 'Verbleibende Makros heute:' : lang === 'fr' ? 'Vos macros restantes aujourd’hui :' : lang === 'en' ? 'Your remaining budget today:' : 'Residuo disponibile oggi:'} {remKcal} kcal • {macroLetters(lang).c} {remC}g | {macroLetters(lang).p} {remP}g | {macroLetters(lang).f} {remF}g
                          </Text>
                          <View style={{ flexDirection: 'row', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                            {M.MEALS.filter((x) => x !== 'Pre-nanna').map((mk) => (
                              <TouchableOpacity
                                key={mk}
                                onPress={() => setAiMeal(mk)}
                                style={[s.chip, aiMeal === mk && s.chipAct, { paddingVertical: 4, paddingHorizontal: 8 }]}
                              >
                                <Text style={[s.cTxt, aiMeal === mk && s.cTxtAct, { fontSize: 10.5 }]}>{t.meals[mk] || mk}</Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        </View>

                        {aiPhotoData?.previewUrl ? (
                          <TouchableOpacity
                            onPress={() => handlePickPhotoWeb(true)}
                            style={{
                              backgroundColor: '#EFF6FF',
                              borderWidth: 1.5,
                              borderStyle: 'dashed',
                              borderColor: '#0284C7',
                              borderRadius: 10,
                              padding: 12,
                              alignItems: 'center',
                              marginBottom: 10,
                            }}
                          >
                            <View style={{ alignItems: 'center', width: '100%' }}>
                              <Image source={{ uri: aiPhotoData.previewUrl }} style={{ width: '100%', height: 120, borderRadius: 8, marginBottom: 6 }} resizeMode="contain" />
                              <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#0369A1' }}>
                                🔄 {lang === 'de' ? 'Anderes Menü-Foto aufnehmen' : lang === 'fr' ? 'Reprendre photo du menu' : lang === 'en' ? 'Retake menu photo' : 'Scatta altra foto menù'}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        ) : (
                          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                            <TouchableOpacity
                              onPress={() => handlePickPhotoWeb(true)}
                              style={{
                                flex: 1.4,
                                backgroundColor: '#EFF6FF',
                                borderWidth: 1.5,
                                borderColor: '#0284C7',
                                borderRadius: 10,
                                padding: 12,
                                alignItems: 'center',
                              }}
                            >
                              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0369A1' }}>
                                📷 {lang === 'de' ? 'Speisekarte abfotografieren' : lang === 'fr' ? 'Photo du menu (caméra)' : lang === 'en' ? 'Take menu photo' : 'Scatta foto menù (opz.)'}
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => handlePickPhotoWeb(false)}
                              style={{
                                flex: 1,
                                backgroundColor: '#F8FAFC',
                                borderWidth: 1.5,
                                borderColor: '#94A3B8',
                                borderRadius: 10,
                                padding: 12,
                                alignItems: 'center',
                              }}
                            >
                              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155' }}>
                                🖼️ {lang === 'de' ? 'Galerie' : lang === 'fr' ? 'Galerie' : lang === 'en' ? 'Gallery' : 'Galleria'}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        )}

                        <TouchableOpacity
                          disabled={aiLoading}
                          onPress={handleToggleVoiceRecording}
                          style={{
                            backgroundColor: aiRecording ? '#DC2626' : '#047857',
                            borderRadius: 10,
                            paddingVertical: 10,
                            paddingHorizontal: 12,
                            alignItems: 'center',
                            marginBottom: 10,
                          }}
                        >
                          <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#FFFFFF' }}>
                            {aiRecording
                              ? (lang === 'de' ? '⏹️ Stoppen & empfehlen' : lang === 'fr' ? '⏹️ Arrêter & conseiller' : lang === 'en' ? '⏹️ Stop & get advice' : '⏹️ Ferma e chiedi consiglio')
                              : (lang === 'de' ? '🎙️ Gerichte vorlesen / diktieren' : lang === 'fr' ? '🎙️ Dicter des plats du menu' : lang === 'en' ? '🎙️ Dictate menu options' : '🎙️ Oppure detta a voce i piatti del menù')}
                          </Text>
                        </TouchableOpacity>

                        <TextInput
                          style={[s.inp, { minHeight: 58, textAlignVertical: 'top', marginBottom: 10, outlineStyle: 'none' }]}
                          multiline
                          placeholder={lang === 'de' ? 'Oder Gerichte eintippen (z.B. „Pizza, Tagliata, Lachs mit Gemüse...“)' : lang === 'fr' ? 'Ou écrivez les options (ex. "Pâtes, Pavé de saumon, Burger...")' : lang === 'en' ? 'Or type options (e.g. "Grilled salmon, chicken Caesar salad, pasta...")' : 'Oppure scrivi cosa c’è (es. "Ristorante pesce: spigola alla griglia, fritto misto, risotto...")'}
                          value={aiNote}
                          onChangeText={setAiNote}
                        />

                        <TouchableOpacity
                          disabled={(!aiPhotoData && !aiNote.trim()) || aiLoading || aiRecording}
                          onPress={() => runAiAnalysis({ mode: 'restaurant_menu', photoData: aiPhotoData, noteText: aiNote })}
                          style={[s.btn, { backgroundColor: (!aiPhotoData && !aiNote.trim()) || aiLoading || aiRecording ? '#94A3B8' : '#0284C7', marginTop: 0 }]}
                        >
                          <Text style={[s.btnTxt, { color: '#FFFFFF' }]}>
                            {aiLoading
                              ? (lang === 'de' ? '⏳ KI wählt aus...' : lang === 'fr' ? '⏳ Analyse IA...' : lang === 'en' ? '⏳ Finding best options...' : '⏳ AI sta scegliendo...')
                              : (lang === 'de' ? '✨ Beste Gerichte empfehlen' : lang === 'fr' ? '✨ Recommander quoi choisir' : lang === 'en' ? '✨ Recommend best dishes' : '✨ Consigliami cosa ordinare')}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : aiMode === 'photo' ? (
                      <View>
                        {/* Avviso chiaro sui limiti reali della foto */}
                        <View style={{ backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#F59E0B', borderRadius: 10, padding: 10, marginBottom: 10 }}>
                          <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#92400E', marginBottom: 3 }}>
                            ⚠️ {lang === 'de' ? 'Wichtige Hinweise zur Fotoanalyse' : lang === 'fr' ? 'Limites réelles de l’analyse photo' : lang === 'en' ? 'Real limits of photo analysis' : 'Limiti reali della foto al piatto'}
                          </Text>
                          <Text style={{ fontSize: 11, color: '#78350F', lineHeight: 16 }}>
                            {lang === 'de'
                              ? '• Portionsgrößen aus einem Foto können um ±20–35 % abweichen.\n• Versteckte Fette & Soßen (Olivenöl, Butter, Dressing, Zucker) sind nicht sichtbar.\n• Prüfe und korrigiere vor dem Speichern immer die Grammzahl.'
                              : lang === 'fr'
                              ? '• L’estimation visuelle des portions peut varier de ±20 à 35 %.\n• Les ajouts cachés (huile d’olive, beurre, sauces, sucre) ne se voient pas.\n• Vérifiez toujours les grammes avant d’ajouter au journal.'
                              : lang === 'en'
                              ? '• Visual portion estimates can vary by ±20–35%.\n• Hidden dressings (olive oil, butter, sauces, sugar) cannot be seen.\n• Always verify and adjust grams below before saving.'
                              : '• La stima visiva delle porzioni può avere uno scarto di ±20–35%.\n• Condimenti nascosti (olio EVO, burro, salse, zucchero) non si vedono in foto.\n• Controlla sempre i grammi prima di confermare nel diario.'}
                          </Text>
                        </View>

                        {aiPhotoData?.previewUrl ? (
                          <TouchableOpacity
                            onPress={() => handlePickPhotoWeb(true)}
                            style={{
                              backgroundColor: '#EFF6FF',
                              borderWidth: 1.5,
                              borderStyle: 'dashed',
                              borderColor: '#2563EB',
                              borderRadius: 10,
                              padding: 14,
                              alignItems: 'center',
                              marginBottom: 10,
                            }}
                          >
                            <View style={{ alignItems: 'center', width: '100%' }}>
                              <Image
                                source={{ uri: aiPhotoData.previewUrl }}
                                style={{ width: '100%', height: 160, borderRadius: 8, marginBottom: 8 }}
                                resizeMode="contain"
                              />
                              <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#1D4ED8' }}>
                                🔄 {lang === 'de' ? 'Anderes Foto aufnehmen' : lang === 'fr' ? 'Prendre une autre photo' : lang === 'en' ? 'Retake photo' : 'Scatta un’altra foto'}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        ) : (
                          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                            <TouchableOpacity
                              onPress={() => handlePickPhotoWeb(true)}
                              style={{
                                flex: 1.4,
                                backgroundColor: '#EFF6FF',
                                borderWidth: 1.5,
                                borderColor: '#2563EB',
                                borderRadius: 10,
                                paddingVertical: 14,
                                paddingHorizontal: 10,
                                alignItems: 'center',
                              }}
                            >
                              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#1D4ED8' }}>
                                📷 {lang === 'de' ? 'Kamera öffnen' : lang === 'fr' ? 'Ouvrir caméra' : lang === 'en' ? 'Take photo' : 'Scatta Foto'}
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => handlePickPhotoWeb(false)}
                              style={{
                                flex: 1,
                                backgroundColor: '#F8FAFC',
                                borderWidth: 1.5,
                                borderColor: '#94A3B8',
                                borderRadius: 10,
                                paddingVertical: 14,
                                paddingHorizontal: 10,
                                alignItems: 'center',
                              }}
                            >
                              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#334155' }}>
                                🖼️ {lang === 'de' ? 'Galerie' : lang === 'fr' ? 'Galerie' : lang === 'en' ? 'Gallery' : 'Galleria'}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        )}

                        <Text style={{ fontSize: 11, fontWeight: '600', color: '#475569', marginBottom: 4 }}>
                          {lang === 'de' ? 'Optionale Angabe (z.B. „2 EL Öl, 100g roher Reis“):' : lang === 'fr' ? 'Précision optionnelle (ex. "1 c. à s. d’huile, 90g riz cru") :' : lang === 'en' ? 'Optional note (e.g. "1 tbsp olive oil, 100g pasta dry"):' : 'Nota opzionale (es. "1 cucchiaio olio, 100g pasta cruda"):'}
                        </Text>
                        <TextInput
                          style={[s.inp, { marginBottom: 10, outlineStyle: 'none' }]}
                          placeholder={lang === 'de' ? 'Öl, Soßen oder Gewicht angeben...' : lang === 'fr' ? 'Huile, sauce ou grammage connu...' : lang === 'en' ? 'Hidden oil, sauce or known weights...' : 'Condimenti o pesi noti (opzionale)...'}
                          value={aiNote}
                          onChangeText={setAiNote}
                        />

                        <TouchableOpacity
                          disabled={!aiPhotoData || aiLoading}
                          onPress={() => runAiAnalysis({ mode: 'photo', photoData: aiPhotoData, noteText: aiNote })}
                          style={[s.btn, { backgroundColor: !aiPhotoData || aiLoading ? '#94A3B8' : '#2563EB', marginTop: 0 }]}
                        >
                          <Text style={[s.btnTxt, { color: '#FFFFFF' }]}>
                            {aiLoading
                              ? (lang === 'de' ? '⏳ KI analysiert...' : lang === 'fr' ? '⏳ Analyse IA en cours...' : lang === 'en' ? '⏳ Analyzing...' : '⏳ Analisi AI in corso...')
                              : (lang === 'de' ? '✨ Foto analysieren' : lang === 'fr' ? '✨ Analyser la photo' : lang === 'en' ? '✨ Analyze photo' : '✨ Analizza foto con AI')}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View>
                        <View style={{ backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#6EE7B7', borderRadius: 10, padding: 10, marginBottom: 10 }}>
                          <Text style={{ fontSize: 11, color: '#065F46', lineHeight: 16 }}>
                            {lang === 'de'
                              ? '🎙️ Nenne einfach, was du gegessen hast (z.B. „120g Haferflocken, 200ml fettarme Milch, 1 Banane und 15g Mandeln“). Funktioniert auf DE, IT, EN und FR.'
                              : lang === 'fr'
                              ? '🎙️ Dictez ou écrivez simplement votre repas (ex. « 100g de riz basmati, 150g de poulet grillé et 1 cuillère d’huile »). Multilingue IT/EN/FR/DE.'
                              : lang === 'en'
                              ? '🎙️ Speak or type your meal naturally (e.g. "100g dry pasta, 150g chicken breast, 1 tbsp olive oil"). Works in IT / EN / FR / DE.'
                              : '🎙️ Descrivi il pasto a voce o scrivendo (es. "100g pasta al pomodoro, 150g pollo alla piastra, 1 cucchiaio di olio"). Funziona in IT, EN, FR e DE.'}
                          </Text>
                        </View>

                        <TouchableOpacity
                          disabled={aiLoading}
                          onPress={handleToggleVoiceRecording}
                          style={{
                            backgroundColor: aiRecording ? '#DC2626' : '#047857',
                            borderRadius: 10,
                            paddingVertical: 14,
                            paddingHorizontal: 12,
                            alignItems: 'center',
                            marginBottom: 12,
                          }}
                        >
                          <Text style={{ fontSize: 13.5, fontWeight: 'bold', color: '#FFFFFF' }}>
                            {aiRecording
                              ? (lang === 'de' ? '⏹️ Aufnahme stoppen & analysieren' : lang === 'fr' ? '⏹️ Arrêter & analyser' : lang === 'en' ? '⏹️ Stop & analyze' : '⏹️ Ferma e analizza')
                              : aiLoading
                              ? (lang === 'de' ? '⏳ Verarbeitung...' : lang === 'fr' ? '⏳ Analyse en cours...' : lang === 'en' ? '⏳ Analyzing...' : '⏳ Elaborazione AI...')
                              : (lang === 'de' ? '🎙️ Sprachaufnahme starten' : lang === 'fr' ? '🎙️ Démarrer l’enregistrement' : lang === 'en' ? '🎙️ Start voice recording' : '🎙️ Tocca per dettare pasto')}
                          </Text>
                        </TouchableOpacity>

                        <Text style={{ fontSize: 11, fontWeight: '600', color: '#475569', marginBottom: 4 }}>
                          {lang === 'de' ? 'Oder eintippen / Tastatur-Diktat nutzen:' : lang === 'fr' ? 'Ou écrivez / utilisez la dictée du clavier :' : lang === 'en' ? 'Or type / use keyboard dictation:' : 'Oppure scrivi / usa la dettatura della tastiera:'}
                        </Text>
                        <TextInput
                          style={[s.inp, { minHeight: 68, textAlignVertical: 'top', marginBottom: 10, outlineStyle: 'none' }]}
                          multiline
                          placeholder={lang === 'de' ? 'z.B. 2 Eier, 60g Vollkornbrot, 10g Butter...' : lang === 'fr' ? 'Ex. 2 œufs, 60g pain complet, 10g beurre...' : lang === 'en' ? 'E.g. 2 eggs, 60g toast, 1 banana...' : 'Es. 2 uova, 60g pane integrale, 1 cucchiaino olio...'}
                          value={aiNote}
                          onChangeText={setAiNote}
                        />

                        <TouchableOpacity
                          disabled={!aiNote.trim() || aiLoading || aiRecording}
                          onPress={() => runAiAnalysis({ mode: 'text', noteText: aiNote })}
                          style={[s.btn, { backgroundColor: !aiNote.trim() || aiLoading || aiRecording ? '#94A3B8' : '#0F172A', marginTop: 0 }]}
                        >
                          <Text style={[s.btnTxt, { color: '#FFFFFF' }]}>
                            {lang === 'de' ? '✨ Beschreibung analysieren' : lang === 'fr' ? '✨ Analyser le texte' : lang === 'en' ? '✨ Analyze description' : '✨ Analizza descrizione'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {aiError ? (
                      <View style={{ backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FCA5A5', borderRadius: 8, padding: 8, marginTop: 10 }}>
                        <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#B91C1C' }}>⚠️ {aiError}</Text>
                      </View>
                    ) : null}
                  </View>
                ) : restaurantAdvice ? (
                  <View>
                    {restaurantAdvice.summary ? (
                      <View style={{ backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#7DD3FC', borderRadius: 8, padding: 10, marginBottom: 10 }}>
                        <Text style={{ fontSize: 12, color: '#0369A1', fontWeight: '600', lineHeight: 17 }}>
                          💡 {restaurantAdvice.summary}
                        </Text>
                      </View>
                    ) : null}

                    {(restaurantAdvice.suggestions || []).map((sug, sIdx) => {
                      const sKcal = (sug.items || []).reduce((acc, x) => acc + (Number(x.kcal) || 0), 0);
                      const sC = Math.round((sug.items || []).reduce((acc, x) => acc + (Number(x.c) || 0), 0));
                      const sP = Math.round((sug.items || []).reduce((acc, x) => acc + (Number(x.p) || 0), 0));
                      const sF = Math.round((sug.items || []).reduce((acc, x) => acc + (Number(x.f) || 0), 0));
                      return (
                        <View key={`rsug_${sIdx}`} style={{ backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: sIdx === 0 ? '#16A34A' : '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10 }}>
                          <Text style={{ fontSize: 13.5, fontWeight: 'bold', color: '#0F172A' }}>
                            {sIdx === 0 ? '🏆 ' : `${sIdx + 1}. `}{sug.title}
                          </Text>
                          {sug.why ? (
                            <Text style={{ fontSize: 11.5, color: '#334155', marginTop: 4, lineHeight: 16 }}>
                              ✓ {sug.why}
                            </Text>
                          ) : null}
                          {sug.tip ? (
                            <Text style={{ fontSize: 11, color: '#0369A1', marginTop: 4, fontWeight: '600' }}>
                              💡 {sug.tip}
                            </Text>
                          ) : null}
                          <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#166534', marginTop: 6 }}>
                            ~{Math.round(sKcal)} kcal • {macroLetters(lang).c} {sC}g | {macroLetters(lang).p} {sP}g | {macroLetters(lang).f} {sF}g
                          </Text>
                          {(sug.items || []).length > 0 ? (
                            <TouchableOpacity
                              onPress={() => handlePickSuggestedDish(sug)}
                              style={{ marginTop: 8, backgroundColor: '#16A34A', borderRadius: 8, paddingVertical: 8, alignItems: 'center' }}
                            >
                              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#FFFFFF' }}>
                                + {lang === 'de' ? `In ${t.meals[aiMeal] || aiMeal} eintragen` : lang === 'fr' ? `Enregistrer (${t.meals[aiMeal] || aiMeal})` : lang === 'en' ? `Log into ${t.meals[aiMeal] || aiMeal}` : `Registra in ${t.meals[aiMeal] || aiMeal}`}
                              </Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                      );
                    })}

                    <TouchableOpacity
                      onPress={() => { setRestaurantAdvice(null); setAiError(''); }}
                      style={{ paddingVertical: 10, borderRadius: 8, backgroundColor: '#E2E8F0', alignItems: 'center', marginTop: 2 }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155' }}>
                        ↺ {lang === 'de' ? 'Andere Optionen fragen' : lang === 'fr' ? 'Demander d’autres plats' : lang === 'en' ? 'Ask different options' : 'Chiedi altre opzioni'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  /* ─── REVISIONE MODIFICABILE PRIMA DI SALVARE ─── */
                  <View>
                    {aiResult.dishTitle ? (
                      <Text style={{ fontSize: 13.5, fontWeight: 'bold', color: '#0F172A', marginBottom: 4 }}>
                        🍽️ {aiResult.dishTitle}
                      </Text>
                    ) : null}
                    {aiResult.transcript ? (
                      <Text style={{ fontSize: 11.5, color: '#334155', fontStyle: 'italic', marginBottom: 6 }}>
                        🗣️ "{aiResult.transcript}"
                      </Text>
                    ) : null}

                    {/* Avviso visibile anche in fase di revisione */}
                    <View style={{ backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#F59E0B', borderRadius: 8, padding: 8, marginBottom: 10 }}>
                      <Text style={{ fontSize: 11, color: '#92400E', fontWeight: '600' }}>
                        ⚠️ {aiResult.warning || (lang === 'de'
                          ? 'KI-Schätzung: Bitte Grammzahl prüfen und ggf. Olivenöl/Soßen ergänzen.'
                          : lang === 'fr'
                          ? 'Estimation IA : vérifiez les grammes et ajoutez l’huile/sauce si besoin.'
                          : lang === 'en'
                          ? 'AI estimate: verify grams and add hidden oil/dressings if needed.'
                          : 'Stima AI: controlla i grammi e aggiungi eventuale olio/condimento prima di salvare.')}
                      </Text>
                    </View>

                    {/* Elenco alimenti riconosciuti con grammi modificabili */}
                    {(aiResult.items || []).map((item, idx) => (
                      <View
                        key={item.id}
                        style={{
                          backgroundColor: '#F8FAFC',
                          borderWidth: 1,
                          borderColor: '#CBD5E1',
                          borderRadius: 8,
                          padding: 8,
                          marginBottom: 8,
                        }}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 6 }}>
                          <TextInput
                            value={item.nome}
                            onChangeText={(txt) => handleUpdateAiItemName(idx, txt)}
                            placeholder={lang === 'de' ? 'Name...' : lang === 'fr' ? 'Nom...' : lang === 'en' ? 'Food name...' : 'Nome alimento...'}
                            style={{
                              flex: 1,
                              backgroundColor: '#FFFFFF',
                              borderWidth: 1,
                              borderColor: '#CBD5E1',
                              borderRadius: 6,
                              paddingVertical: 4,
                              paddingHorizontal: 8,
                              fontSize: 12.5,
                              fontWeight: 'bold',
                              color: '#0F172A',
                            }}
                          />
                          <TouchableOpacity onPress={() => handleRemoveAiItem(idx)}>
                            <Text style={{ fontSize: 13.5, fontWeight: 'bold', color: '#EF4444', paddingHorizontal: 4 }}>✕</Text>
                          </TouchableOpacity>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <TextInput
                              value={item.gramsText}
                              onChangeText={(txt) => handleUpdateAiItemGrams(idx, txt)}
                              inputMode="decimal"
                              style={{
                                width: 64,
                                backgroundColor: '#FFFFFF',
                                borderWidth: 1,
                                borderColor: '#94A3B8',
                                borderRadius: 6,
                                paddingVertical: 4,
                                paddingHorizontal: 6,
                                textAlign: 'center',
                                fontSize: 12.5,
                                fontWeight: 'bold',
                                color: '#0F172A',
                              }}
                            />
                            <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#475569' }}>g</Text>
                          </View>
                          {!hideMacros ? (
                            <Text style={{ fontSize: 11, color: '#334155', fontWeight: '600', flex: 1, textAlign: 'right' }}>
                              {item.kcal} kcal | {macroLetters(lang).c} {item.c}g | {macroLetters(lang).p} {item.p}g | {macroLetters(lang).f} {item.f}g
                            </Text>
                          ) : null}
                        </View>
                        {onAddCustomFood ? (
                          <TouchableOpacity
                            disabled={Boolean(item.savedToCustom) || String(item.nome || '').trim().length < 2}
                            onPress={() => handleSaveAiItemToCustom(idx)}
                            style={{
                              marginTop: 6,
                              paddingVertical: 5,
                              paddingHorizontal: 8,
                              borderRadius: 6,
                              backgroundColor: item.savedToCustom ? '#DCFCE7' : '#EFF6FF',
                              borderWidth: 1,
                              borderColor: item.savedToCustom ? '#86EFAC' : '#BFDBFE',
                              alignSelf: 'flex-start',
                            }}
                          >
                            <Text style={{ fontSize: 11, fontWeight: 'bold', color: item.savedToCustom ? '#166534' : '#1D4ED8' }}>
                              {item.savedToCustom
                                ? (lang === 'de' ? '✅ In deinen Lebensmitteln gespeichert' : lang === 'fr' ? '✅ Enregistré dans vos aliments' : lang === 'en' ? '✅ Saved to personal foods' : '✅ Salvato nel database personale')
                                : (lang === 'de' ? '⭐ Unter diesem Namen speichern' : lang === 'fr' ? '⭐ Enregistrer avec ce nom' : lang === 'en' ? '⭐ Save to personal foods' : '⭐ Salva nel database personale con questo nome')}
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    ))}

                    {/* Aggiunta rapida Olio EVO nascosto */}
                    <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 8, marginBottom: 10 }}>
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#166534', marginBottom: 6 }}>
                        🫒 {lang === 'de' ? 'Verstecktes Olivenöl hinzufügen?' : lang === 'fr' ? 'Ajouter de l’huile d’olive cachée ?' : lang === 'en' ? 'Add hidden olive oil?' : 'Aggiungi olio EVO nascosto?'}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        {[0, 5, 10, 15].map((gEvo) => (
                          <TouchableOpacity
                            key={gEvo}
                            onPress={() => setAiExtraEvoo(gEvo)}
                            style={[s.chip, aiExtraEvoo === gEvo && s.chipAct, { flex: 1, alignItems: 'center', paddingVertical: 5 }]}
                          >
                            <Text style={[s.cTxt, aiExtraEvoo === gEvo && s.cTxtAct, { fontSize: 11 }]}>
                              {gEvo === 0 ? '0g' : `+${gEvo}g`}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>

                    {/* Totale anteprima */}
                    {(() => {
                      const totK = (aiResult.items || []).reduce((acc, x) => acc + (x.kcal || 0), 0) + Math.round(aiExtraEvoo * 9);
                      const totC = (aiResult.items || []).reduce((acc, x) => acc + (x.c || 0), 0);
                      const totP = (aiResult.items || []).reduce((acc, x) => acc + (x.p || 0), 0);
                      const totF = (aiResult.items || []).reduce((acc, x) => acc + (x.f || 0), 0) + aiExtraEvoo;
                      const ml = macroLetters(lang);
                      return (
                        <View style={{ backgroundColor: '#0F172A', borderRadius: 8, padding: 8, marginBottom: 10 }}>
                          <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#FFFFFF', textAlign: 'center' }}>
                            {lang === 'de' ? 'Gesamt:' : lang === 'fr' ? 'Total :' : lang === 'en' ? 'Total:' : 'Totale:'} {totK} kcal • {ml.c} {Math.round(totC)}g | {ml.p} {Math.round(totP)}g | {ml.f} {Math.round(totF)}g
                          </Text>
                          {typeof aiResult.remainingToday === 'number' ? (
                            <Text style={{ fontSize: 10, color: '#94A3B8', textAlign: 'center', marginTop: 2 }}>
                              {lang === 'de' ? `Verbleibende KI-Analysen heute: ${aiResult.remainingToday}` : lang === 'fr' ? `Analyses IA restantes aujourd’hui : ${aiResult.remainingToday}` : lang === 'en' ? `AI checks left today: ${aiResult.remainingToday}` : `Analisi AI rimaste oggi: ${aiResult.remainingToday}`}
                            </Text>
                          ) : null}
                        </View>
                      );
                    })()}

                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        onPress={() => { setAiResult(null); setAiError(''); setAiExtraEvoo(0); }}
                        style={{ flex: 1, paddingVertical: 11, borderRadius: 8, backgroundColor: '#E2E8F0', alignItems: 'center' }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155' }}>
                          ↺ {lang === 'de' ? 'Neu versuchen' : lang === 'fr' ? 'Réessayer' : lang === 'en' ? 'Retry' : 'Riprova'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        disabled={(aiResult.items || []).length === 0 && aiExtraEvoo === 0}
                        onPress={handleConfirmAiItems}
                        style={{ flex: 2, paddingVertical: 11, borderRadius: 8, backgroundColor: '#16A34A', alignItems: 'center' }}
                      >
                        <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#FFFFFF' }}>
                          ✓ {lang === 'de' ? 'Zum Essen hinzufügen' : lang === 'fr' ? 'Ajouter au repas' : lang === 'en' ? 'Add to meal' : 'Aggiungi al pasto'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}
