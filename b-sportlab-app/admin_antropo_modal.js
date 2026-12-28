import React from 'react';
import { Text, View, TextInput, TouchableOpacity, ScrollView, Modal } from 'react-native';
import { s } from './stile';
import * as M from './motore';
import { COLORBLIND_PALETTE } from './antropometria';
import { LIME_DARK, safeNum, formatDateMaskInput } from './admin_helpers';

export default function AdminAntropoModal({
  cur,
  showAntropoModal,
  setShowAntropoModal,
  editingVisitId,
  setEditingVisitId,
  lastVisit,
  antropoForm,
  setAntropoForm,
  antropoPreview,
  antropoSuccessMsg,
  setAntropoSuccessMsg,
  antropoAiLoading,
  antropoAiRecording,
  antropoAiText,
  setAntropoAiText,
  antropoAiErr,
  antropoAiFeedback,
  handleToggleAntropoVoice,
  runAntropoAiExtract,
  handlePrefillAllFromLast,
  handleResetPlicheOnly,
  handleCalcAntropo,
  handleSaveAntropo,
  getPrevVisitFor,
  getLastVisitData,
  getDefaultActivityLevel,
  extractVisitFormData,
  computeDecimalAge,
  updPianoRoot,
}) {
  return (
    <>
      {/* ─── MODAL COMPILAZIONE VISITA ANTROPOMETRICA (FITCOMPX) ─────────── */}
      <Modal visible={showAntropoModal} transparent animationType="slide" onRequestClose={() => setShowAntropoModal(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.75)', justifyContent: 'center', alignItems: 'center', padding: 12 }}>
          <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, padding: 18, width: '100%', maxWidth: 560, maxHeight: '92%', borderWidth: 1, borderColor: '#CBD5E1' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <View>
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#0F172A' }}>
                  {editingVisitId
                    ? `✏️ Modifica Visita del ${antropoForm.dataVisita || '-'}`
                    : (lastVisit ? `🩺 Visita di Controllo (Visita #${(cur.visite_antropometriche || []).length + 1})` : '🩺 Nuova Visita Antropometrica (Prima Visita)')}
                </Text>
                <Text style={{ fontSize: 12, color: '#64748B' }}>
                  {cur.anagrafica?.nome ? `${cur.anagrafica.nome} ${cur.anagrafica.cognome || ''}` : cur.codice}
                </Text>
              </View>
              <TouchableOpacity onPress={() => { setShowAntropoModal(false); setEditingVisitId(null); }} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Text style={{ fontSize: 14, color: '#94A3B8', fontWeight: 'bold' }}>✕ Chiudi</Text>
              </TouchableOpacity>
            </View>

            {/* Banner Visita Successiva con Azioni Rapide */}
            {lastVisit ? (
              <View style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#93C5FD', borderRadius: 8, padding: 10, marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                  <View style={{ flex: 1, minWidth: 200 }}>
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1E40AF' }}>
                      🔄 Dati Visita Precedente ({lastVisit.data || 'Registrata'})
                    </Text>
                    <Text style={{ fontSize: 11, color: '#3B82F6', marginTop: 1 }}>
                      Altezza e diametri ossei fissi ereditati. I valori precedenti sono indicati accanto ad ogni voce.
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <TouchableOpacity
                      onPress={handlePrefillAllFromLast}
                      style={{ backgroundColor: '#DBEAFE', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6, borderWidth: 1, borderColor: '#93C5FD' }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#1E40AF' }}>📋 Clona Pliche</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleResetPlicheOnly}
                      style={{ backgroundColor: '#F8FAFC', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6, borderWidth: 1, borderColor: '#CBD5E1' }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#475569' }}>🧹 Azzera Pliche</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ) : null}

            {/* Dettatura AI Misure Antropometriche */}
            <View style={{ backgroundColor: '#ECFDF5', borderWidth: 1.5, borderColor: '#34D399', borderRadius: 10, padding: 10, marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#065F46' }}>
                  🎙️ Detta o Scrivi Pliche &amp; Misure (AI)
                </Text>
                <TouchableOpacity
                  disabled={antropoAiLoading}
                  onPress={handleToggleAntropoVoice}
                  style={{
                    backgroundColor: antropoAiRecording ? '#DC2626' : '#0F172A',
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 7,
                  }}
                >
                  <Text style={{ color: antropoAiRecording ? '#FFFFFF' : '#A3E635', fontWeight: 'bold', fontSize: 11.5 }}>
                    {antropoAiRecording ? '⏹️ Ferma e Compila' : antropoAiLoading ? '⏳ Analisi...' : '🎙️ Detta a Voce'}
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                <TextInput
                  style={[s.tInp, { flex: 1, marginBottom: 0, backgroundColor: '#FFFFFF', height: 36, paddingVertical: 4 }]}
                  placeholder="Es. Peso 74.2, tricipite 8, scapola 11, vita 78..."
                  value={antropoAiText}
                  onChangeText={setAntropoAiText}
                  onSubmitEditing={() => !antropoAiLoading && antropoAiText.trim() && runAntropoAiExtract({ text: antropoAiText })}
                />
                <TouchableOpacity
                  disabled={antropoAiLoading || antropoAiRecording || !antropoAiText.trim()}
                  onPress={() => runAntropoAiExtract({ text: antropoAiText })}
                  style={{
                    backgroundColor: antropoAiLoading || !antropoAiText.trim() ? '#94A3B8' : '#047857',
                    paddingHorizontal: 10,
                    paddingVertical: 8,
                    borderRadius: 7,
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: 11.5 }}>✨ OK</Text>
                </TouchableOpacity>
              </View>
              {antropoAiFeedback ? (
                <View style={{ marginTop: 6 }}>
                  <Text style={{ fontSize: 11, color: '#065F46', fontWeight: '700' }}>
                    ✅ Inseriti {antropoAiFeedback.count} valori{antropoAiFeedback.transcript ? ` («${antropoAiFeedback.transcript}»)` : ''}.
                  </Text>
                  {antropoAiFeedback.missingFields.length > 0 ? (
                    <Text style={{ fontSize: 10.5, color: '#B45309', marginTop: 2, fontWeight: '600' }}>
                      ⏳ Mancano ancora: {antropoAiFeedback.missingFields.join(', ')}
                    </Text>
                  ) : null}
                </View>
              ) : null}
              {antropoAiErr ? (
                <Text style={{ fontSize: 11, color: '#DC2626', fontWeight: 'bold', marginTop: 5 }}>{antropoAiErr}</Text>
              ) : null}
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 520 }}>
              {/* 1. Dati Generali */}
              <View style={[s.card, { padding: 10, marginBottom: 10 }]}>
                <Text style={[s.lbl, { color: '#0369A1', marginBottom: 6 }]}>1. Parametri Generali:</Text>
                <View style={s.row}>
                  <View style={{ flex: 1, marginRight: 4 }}>
                    <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#475569' }}>Data Visita:</Text>
                    <TextInput
                      style={s.tInp}
                      keyboardType="numeric"
                      maxLength={10}
                      placeholder="GG/MM/AAAA"
                      value={antropoForm.dataVisita}
                      onChangeText={(v) => setAntropoForm({ ...antropoForm, dataVisita: formatDateMaskInput(v, antropoForm.dataVisita) })}
                    />
                  </View>
                  <View style={{ flex: 1, marginHorizontal: 4 }}>
                    <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#475569' }}>Peso (kg):</Text>
                    <TextInput
                      style={s.tInp}
                      keyboardType="numeric"
                      value={antropoForm.peso}
                      onChangeText={(v) => setAntropoForm({ ...antropoForm, peso: v })}
                    />
                  </View>
                  <View style={{ flex: 1, marginLeft: 4 }}>
                    <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#475569' }}>Altezza (cm):</Text>
                    <TextInput
                      style={s.tInp}
                      keyboardType="numeric"
                      value={antropoForm.altezza}
                      onChangeText={(v) => setAntropoForm({ ...antropoForm, altezza: v })}
                    />
                  </View>
                </View>
                <View style={{ marginTop: 4 }}>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#475569' }}>Frequenza Cardiaca a Riposo (bpm):</Text>
                  <TextInput
                    style={[s.tInp, { width: 120 }]}
                    keyboardType="numeric"
                    placeholder="es. 55"
                    value={antropoForm.fcr}
                    onChangeText={(v) => setAntropoForm({ ...antropoForm, fcr: v })}
                  />
                </View>
                {(() => {
                  const dobNow = cur.anagrafica?.data_nascita || cur.piano_dati?.anagrafica?.data_nascita;
                  const decAge = computeDecimalAge(dobNow, antropoForm.dataVisita);
                  return decAge > 5 ? (
                    <Text style={{ fontSize: 11, color: '#0369A1', fontWeight: '600', marginTop: 4 }}>
                      🎂 Età alla visita: <Text style={{ fontWeight: 'bold' }}>{decAge} anni</Text> (da Data di Nascita {dobNow})
                    </Text>
                  ) : (
                    <View style={{ backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FCA5A5', borderRadius: 6, padding: 6, marginTop: 6 }}>
                      <Text style={{ fontSize: 11, color: '#B91C1C', fontWeight: 'bold' }}>
                        ⚠️ Data di nascita mancante in Anagrafica: il calcolo userà 25 anni di default (può alterare % grasso e ossa).
                      </Text>
                    </View>
                  );
                })()}
                <View style={{ marginTop: 8 }}>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#475569', marginBottom: 4 }}>🏃 Profilo Paziente (target & valutazione):</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {[
                      ['sedentario', '🛋️ Sedentario'],
                      ['attivo_moderato', '🚶 Attivo Moderato'],
                      ['attivo_intenso', '🏃 Attivo Intenso'],
                      ['atleta', '🏅 Atleta'],
                    ].map(([val, lbl]) => {
                      const rawCurLvl = antropoForm.livelloAttivita || getDefaultActivityLevel();
                      const normCurLvl = rawCurLvl === 'attivo' ? 'attivo_moderato' : rawCurLvl;
                      const act = normCurLvl === val;
                      return (
                        <TouchableOpacity
                          key={val}
                          onPress={() => setAntropoForm({ ...antropoForm, livelloAttivita: val })}
                          style={{
                            paddingVertical: 5,
                            paddingHorizontal: 9,
                            borderRadius: 7,
                            borderWidth: 1,
                            borderColor: act ? '#15803D' : '#CBD5E1',
                            backgroundColor: act ? '#DCFCE7' : '#FFFFFF',
                          }}
                        >
                          <Text style={{ fontSize: 11, fontWeight: act ? 'bold' : '600', color: act ? '#166534' : '#475569' }}>{lbl}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
                <View style={{ marginTop: 8 }}>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#475569', marginBottom: 4 }}>💧 Stato Idratazione / Glicogeno alla visita:</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {[
                      ['normale', '💧 Normale'],
                      ['disidratato', '🏜️ Disidratato / Scarico'],
                      ['ritenzione', '🌊 Ritenzione / Carico'],
                    ].map(([val, lbl]) => {
                      const act = (antropoForm.statoIdratazione || 'normale') === val;
                      return (
                        <TouchableOpacity
                          key={val}
                          onPress={() => setAntropoForm({ ...antropoForm, statoIdratazione: val })}
                          style={{
                            paddingVertical: 5,
                            paddingHorizontal: 9,
                            borderRadius: 7,
                            borderWidth: 1,
                            borderColor: act ? '#0284C7' : '#CBD5E1',
                            backgroundColor: act ? '#E0F2FE' : '#FFFFFF',
                          }}
                        >
                          <Text style={{ fontSize: 11, fontWeight: act ? 'bold' : '600', color: act ? '#0369A1' : '#475569' }}>{lbl}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {/* Contesto Visita Rapido */}
                <View style={{ marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderColor: '#E2E8F0' }}>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#0369A1', marginBottom: 6 }}>📝 Contesto Visita (compare nel PDF):</Text>
                  <View style={{ marginBottom: 6 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: '600', color: '#475569', marginBottom: 3 }}>😴 Voto Sonno / Stress (1 = pessimo, 5 = ottimo):</Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {[1, 2, 3, 4, 5].map((num) => {
                        const act = Number(antropoForm.stressSonno) === num;
                        return (
                          <TouchableOpacity
                            key={num}
                            onPress={() => setAntropoForm({ ...antropoForm, stressSonno: act ? null : num })}
                            style={{
                              width: 32,
                              height: 28,
                              borderRadius: 6,
                              borderWidth: 1,
                              borderColor: act ? '#7C3AED' : '#CBD5E1',
                              backgroundColor: act ? '#EDE9FE' : '#FFFFFF',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: act ? '#5B21B6' : '#475569' }}>{num}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                  <View style={{ marginBottom: 6 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: '600', color: '#475569', marginBottom: 3 }}>🏋️ Ultimo Allenamento:</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {[
                        ['riposo', '🛋️ Riposo 24h+'],
                        ['ieri', '🏋️ Allenato ieri'],
                        ['oggi', '⚡ Allenato oggi'],
                      ].map(([val, lbl]) => {
                        const act = antropoForm.ultimoAllenamento === val;
                        return (
                          <TouchableOpacity
                            key={val}
                            onPress={() => setAntropoForm({ ...antropoForm, ultimoAllenamento: act ? '' : val })}
                            style={{
                              paddingVertical: 4,
                              paddingHorizontal: 8,
                              borderRadius: 6,
                              borderWidth: 1,
                              borderColor: act ? '#0284C7' : '#CBD5E1',
                              backgroundColor: act ? '#E0F2FE' : '#FFFFFF',
                            }}
                          >
                            <Text style={{ fontSize: 10.5, fontWeight: act ? 'bold' : '600', color: act ? '#0369A1' : '#475569' }}>{lbl}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                  <View style={{ marginBottom: String(cur.anagrafica?.sesso || cur.piano_dati?.anagrafica?.sesso || 'M').toUpperCase() === 'F' ? 6 : 0 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: '600', color: '#475569', marginBottom: 3 }}>🍽️ Stato Alimentare alla visita:</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {[
                        ['digiuno', '🌅 Digiuno'],
                        ['normale', '🍽️ Normale'],
                        ['post_pasto', '🍲 Post-pasto'],
                      ].map(([val, lbl]) => {
                        const act = antropoForm.statoAlimentare === val;
                        return (
                          <TouchableOpacity
                            key={val}
                            onPress={() => setAntropoForm({ ...antropoForm, statoAlimentare: act ? '' : val })}
                            style={{
                              paddingVertical: 4,
                              paddingHorizontal: 8,
                              borderRadius: 6,
                              borderWidth: 1,
                              borderColor: act ? '#0284C7' : '#CBD5E1',
                              backgroundColor: act ? '#E0F2FE' : '#FFFFFF',
                            }}
                          >
                            <Text style={{ fontSize: 10.5, fontWeight: act ? 'bold' : '600', color: act ? '#0369A1' : '#475569' }}>{lbl}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                  {String(cur.anagrafica?.sesso || cur.piano_dati?.anagrafica?.sesso || 'M').toUpperCase() === 'F' ? (
                    <View>
                      <Text style={{ fontSize: 10.5, fontWeight: '600', color: '#475569', marginBottom: 3 }}>🌸 Fase del Ciclo:</Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {[
                          ['normale', 'Normale'],
                          ['ovulazione', 'Ovulazione'],
                          ['premestruale', 'Premestruale'],
                          ['ciclo', 'Ciclo'],
                        ].map(([val, lbl]) => {
                          const act = antropoForm.faseCiclo === val;
                          return (
                            <TouchableOpacity
                              key={val}
                              onPress={() => setAntropoForm({ ...antropoForm, faseCiclo: act ? '' : val })}
                              style={{
                                paddingVertical: 4,
                                paddingHorizontal: 8,
                                borderRadius: 6,
                                borderWidth: 1,
                                borderColor: act ? '#DB2777' : '#CBD5E1',
                                backgroundColor: act ? '#FCE7F3' : '#FFFFFF',
                              }}
                            >
                              <Text style={{ fontSize: 10.5, fontWeight: act ? 'bold' : '600', color: act ? '#9D174D' : '#475569' }}>{lbl}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  ) : null}
                </View>

                {/* Obiettivi Personalizzati */}
                <View style={{ marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderColor: '#E2E8F0' }}>
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#15803D', marginBottom: 4 }}>🎯 Obiettivi Personalizzati (opzionale — compare nel PDF):</Text>
                  <View style={s.row}>
                    <View style={{ flex: 1, marginRight: 6 }}>
                      <Text style={{ fontSize: 10.5, fontWeight: '600', color: '#475569' }}>% Grasso Target:</Text>
                      <TextInput
                        style={s.tInp}
                        keyboardType="numeric"
                        placeholder={
                          (antropoForm.livelloAttivita || getDefaultActivityLevel()) === 'atleta'
                            ? (String(cur.anagrafica?.sesso || cur.piano_dati?.anagrafica?.sesso || 'M').toUpperCase() === 'F' ? 'default 13%' : 'default 7%')
                            : 'automatico'
                        }
                        value={String(antropoForm.obiettivoFatPct || '')}
                        onChangeText={(v) => setAntropoForm({ ...antropoForm, obiettivoFatPct: v })}
                      />
                    </View>
                    <View style={{ flex: 1, marginLeft: 6 }}>
                      <Text style={{ fontSize: 10.5, fontWeight: '600', color: '#475569' }}>Peso Target (kg):</Text>
                      <TextInput
                        style={s.tInp}
                        keyboardType="numeric"
                        placeholder="automatico"
                        value={String(antropoForm.obiettivoPesoKg || '')}
                        onChangeText={(v) => setAntropoForm({ ...antropoForm, obiettivoPesoKg: v })}
                      />
                    </View>
                  </View>
                </View>
              </View>

              {/* 2. Plicometria */}
              <View style={[s.card, { padding: 10, marginBottom: 10 }]}>
                <Text style={[s.lbl, { color: '#0369A1', marginBottom: 6 }]}>2. Plicometria (6 Pliche in mm):</Text>
                {[
                  ['tricipite', 'Tricipite', getLastVisitData()?.tricipite],
                  ['scapola', 'Sottoscapolare', getLastVisitData()?.scapola],
                  ['torace', 'Torace / Petto', getLastVisitData()?.torace],
                  ['addominale', 'Addominale', getLastVisitData()?.addominale],
                  ['iliaca', 'Soprailiaca', getLastVisitData()?.iliaca],
                  ['coscia', 'Coscia', getLastVisitData()?.coscia],
                ].map(([fKey, fLbl, pVal]) => (
                  <View key={fKey} style={[s.rowBet, { alignItems: 'center', marginBottom: 6 }]}>
                    <Text style={{ fontSize: 12, color: '#334155', flex: 1 }}>
                      • {fLbl} {Boolean(pVal) ? <Text style={{ color: '#94A3B8', fontSize: 11 }}>(prec: {pVal}mm)</Text> : null}
                    </Text>
                    <TextInput
                      style={[s.inp, { width: 90, height: 38, paddingVertical: 0 }]}
                      keyboardType="numeric"
                      value={String(antropoForm[fKey] || '')}
                      onChangeText={(v) => setAntropoForm({ ...antropoForm, [fKey]: v })}
                    />
                  </View>
                ))}
              </View>

              {/* 3. Circonferenze */}
              <View style={[s.card, { padding: 10, marginBottom: 10 }]}>
                <Text style={[s.lbl, { color: '#0369A1', marginBottom: 6 }]}>3. Circonferenze Corporee (cm):</Text>
                {[
                  ['braccio', 'Braccio', getLastVisitData()?.braccio],
                  ['vita', 'Vita (addome stretto)', getLastVisitData()?.vita],
                  ['fianchi', 'Fianchi (massimo trocantere)', getLastVisitData()?.fianchi],
                  ['cosciaRadice', 'Coscia Radice (piega glutea)', getLastVisitData()?.cosciaRadice],
                  ['cosciaMediana', 'Coscia Mediana (metà)', getLastVisitData()?.cosciaMediana],
                ].map(([fKey, fLbl, pVal]) => (
                  <View key={fKey} style={[s.rowBet, { alignItems: 'center', marginBottom: 6 }]}>
                    <Text style={{ fontSize: 12, color: '#334155', flex: 1 }}>
                      • {fLbl} {Boolean(pVal) ? <Text style={{ color: '#94A3B8', fontSize: 11 }}>(prec: {pVal}cm)</Text> : null}
                    </Text>
                    <TextInput
                      style={[s.inp, { width: 90, height: 38, paddingVertical: 0 }]}
                      keyboardType="numeric"
                      value={String(antropoForm[fKey] || '')}
                      onChangeText={(v) => setAntropoForm({ ...antropoForm, [fKey]: v })}
                    />
                  </View>
                ))}
                <View style={[s.rowBet, { alignItems: 'center', marginTop: 2 }]}>
                  <Text style={{ fontSize: 11.5, color: '#475569', flex: 1 }}>
                    📍 Repere coscia mediana {Boolean(getLastVisitData()?.cosciaMedianaRepere) ? <Text style={{ color: '#0284C7', fontSize: 11 }}>(prec: {getLastVisitData()?.cosciaMedianaRepere})</Text> : null}
                  </Text>
                  <TextInput
                    style={[s.inp, { width: 140, height: 34, paddingVertical: 0, fontSize: 11.5 }]}
                    placeholder="es. 18 cm da rotula"
                    value={String(antropoForm.cosciaMedianaRepere || '')}
                    onChangeText={(v) => setAntropoForm({ ...antropoForm, cosciaMedianaRepere: v })}
                  />
                </View>
              </View>

              {/* 4. Diametri Ossei */}
              <View style={[s.card, { padding: 10, marginBottom: 10 }]}>
                <Text style={[s.lbl, { color: '#0369A1', marginBottom: 6 }]}>4. Diametri Ossei (cm con calibro):</Text>
                {[
                  ['polso', 'Polso (bistiloideo)', getLastVisitData()?.polso],
                  ['gomito', 'Gomito (omero)', getLastVisitData()?.gomito],
                  ['ginocchio', 'Ginocchio (femore)', getLastVisitData()?.ginocchio],
                  ['caviglia', 'Caviglia (bimalleolare)', getLastVisitData()?.caviglia],
                ].map(([fKey, fLbl, pVal]) => (
                  <View key={fKey} style={[s.rowBet, { alignItems: 'center', marginBottom: 6 }]}>
                    <Text style={{ fontSize: 12, color: '#334155', flex: 1 }}>
                      • {fLbl} {Boolean(pVal) ? <Text style={{ color: '#94A3B8', fontSize: 11 }}>(prec: {pVal}cm)</Text> : null}
                    </Text>
                    <TextInput
                      style={[s.inp, { width: 90, height: 38, paddingVertical: 0 }]}
                      keyboardType="numeric"
                      value={String(antropoForm[fKey] || '')}
                      onChangeText={(v) => setAntropoForm({ ...antropoForm, [fKey]: v })}
                    />
                  </View>
                ))}
              </View>

              {/* Tasto Calcola Referto */}
              <TouchableOpacity
                style={[s.btn, { backgroundColor: '#0284C7', borderColor: '#0369A1', marginVertical: 8 }]}
                onPress={handleCalcAntropo}
              >
                <Text style={[s.btnTxt, { color: '#FFFFFF', fontSize: 14 }]}>⚡ Calcola Report (Anteprima)</Text>
              </TouchableOpacity>

              {/* Anteprima Risultati Calcolati */}
              {antropoPreview ? (
                <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#38BDF8', borderRadius: 10, padding: 12, marginVertical: 8 }}>
                  <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#0284C7', marginBottom: 8 }}>
                    📊 Risultati a 4 Compartimenti:
                  </Text>

                  {/* Barra Multicolore Accessibile Daltonici */}
                  <View style={{ height: 26, flexDirection: 'row', borderRadius: 6, overflow: 'hidden', marginBottom: 10 }}>
                    <View style={{ flex: antropoPreview.muscolo.pct, backgroundColor: COLORBLIND_PALETTE.muscolo.bg, justifyContent: 'center', alignItems: 'center' }}>
                      <Text style={{ color: '#FFF', fontSize: 10, fontWeight: 'bold' }}>{antropoPreview.muscolo.pct}%</Text>
                    </View>
                    <View style={{ flex: antropoPreview.grasso.pct, backgroundColor: COLORBLIND_PALETTE.grasso.bg, justifyContent: 'center', alignItems: 'center' }}>
                      <Text style={{ color: '#FFF', fontSize: 10, fontWeight: 'bold' }}>{antropoPreview.grasso.pct}%</Text>
                    </View>
                    <View style={{ flex: antropoPreview.ossa.pct, backgroundColor: COLORBLIND_PALETTE.ossa.bg, justifyContent: 'center', alignItems: 'center' }}>
                      <Text style={{ color: '#FFF', fontSize: 10, fontWeight: 'bold' }}>{antropoPreview.ossa.pct}%</Text>
                    </View>
                    <View style={{ flex: antropoPreview.altro.pct, backgroundColor: COLORBLIND_PALETTE.altro.bg, justifyContent: 'center', alignItems: 'center' }}>
                      <Text style={{ color: '#FFF', fontSize: 10, fontWeight: 'bold' }}>{antropoPreview.altro.pct}%</Text>
                    </View>
                  </View>

                  <Text style={{ fontSize: 12, color: '#0F172A', marginBottom: 2 }}>
                    🥩 <Text style={{ fontWeight: 'bold' }}>Muscolo:</Text> {antropoPreview.muscolo.kg} kg ({antropoPreview.muscolo.pct}% peso, {antropoPreview.muscolo.suMassaMagraPct}% FFM)
                  </Text>
                  <Text style={{ fontSize: 12, color: '#0F172A', marginBottom: 2 }}>
                    ⚪ <Text style={{ fontWeight: 'bold' }}>Grasso:</Text> {antropoPreview.grasso.kg} kg ({antropoPreview.grasso.pct}%)
                  </Text>
                  <Text style={{ fontSize: 12, color: '#0F172A', marginBottom: 2 }}>
                    🟡 <Text style={{ fontWeight: 'bold' }}>Ossa:</Text> {antropoPreview.ossa.kg} kg ({antropoPreview.ossa.pct}%, biotipo {antropoPreview.ossa.biotipo})
                  </Text>
                  <Text style={{ fontSize: 12, color: '#0F172A', marginBottom: 6 }}>
                    💧 <Text style={{ fontWeight: 'bold' }}>Liquidi / Altro:</Text> {antropoPreview.altro.kg} kg ({antropoPreview.altro.pct}%)
                  </Text>
                  {antropoPreview.targetConsigliati?.pesoTargetKg ? (
                    <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 6, padding: 6, marginBottom: 6 }}>
                      <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#166534' }}>
                        🎯 {antropoPreview.targetConsigliati.isCustom ? 'Obiettivo Personalizzato' : 'Obiettivo Profilo'}: {antropoPreview.targetConsigliati.pesoTargetKg} kg • {antropoPreview.targetConsigliati.fatPct}% grasso (Grasso {antropoPreview.targetConsigliati.deltaFatKg >= 0 ? '+' : ''}{antropoPreview.targetConsigliati.deltaFatKg} kg, Magra {antropoPreview.targetConsigliati.deltaMuscKg >= 0 ? '+' : ''}{antropoPreview.targetConsigliati.deltaMuscKg} kg)
                      </Text>
                    </View>
                  ) : null}

                  {(() => {
                    const compVisit = editingVisitId ? getPrevVisitFor(editingVisitId, antropoForm.dataVisita) : lastVisit;
                    const prevR = compVisit?.risultati;
                    if (!prevR) return null;
                    const fmtD = (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}`;
                    const dPeso = safeNum(antropoPreview.peso) - safeNum(prevR.peso);
                    const dMusc = safeNum(antropoPreview.muscolo?.kg) - safeNum(prevR.muscolo?.kg);
                    const dFat = safeNum(antropoPreview.grasso?.kg) - safeNum(prevR.grasso?.kg);
                    const dAltro = safeNum(antropoPreview.altro?.kg) - safeNum(prevR.altro?.kg);

                    const lastInp = extractVisitFormData(compVisit) || {};
                    const dMed = safeNum(antropoForm.cosciaMediana) > 0 && safeNum(lastInp.cosciaMediana) > 0
                      ? safeNum(antropoForm.cosciaMediana) - safeNum(lastInp.cosciaMediana)
                      : 0;
                    const dRad = safeNum(antropoForm.cosciaRadice) > 0 && safeNum(lastInp.cosciaRadice) > 0
                      ? safeNum(antropoForm.cosciaRadice) - safeNum(lastInp.cosciaRadice)
                      : 0;
                    const dBra = safeNum(antropoForm.braccio) > 0 && safeNum(lastInp.braccio) > 0
                      ? safeNum(antropoForm.braccio) - safeNum(lastInp.braccio)
                      : 0;
                    const dGom = safeNum(antropoForm.gomito) > 0 && safeNum(lastInp.gomito) > 0
                      ? safeNum(antropoForm.gomito) - safeNum(lastInp.gomito)
                      : 0;
                    const dGin = safeNum(antropoForm.ginocchio) > 0 && safeNum(lastInp.ginocchio) > 0
                      ? safeNum(antropoForm.ginocchio) - safeNum(lastInp.ginocchio)
                      : 0;

                    const warnings = [];
                    const curMed = safeNum(antropoForm.cosciaMediana);
                    const curRad = safeNum(antropoForm.cosciaRadice);
                    if (curMed > 0 && curRad > 0 && curMed > curRad) {
                      warnings.push(`Coscia Mediana (${curMed} cm) maggiore di Coscia Radice (${curRad} cm): verifica di non aver invertito le misure o preso la mediana troppo in alto.`);
                    }
                    if (Math.abs(dMed) >= 1.5) {
                      const repNote = lastInp.cosciaMedianaRepere ? ` (repere prec: ${lastInp.cosciaMedianaRepere})` : '';
                      warnings.push(`Coscia Mediana ${fmtD(dMed)} cm rispetto al controllo precedente${repNote}: verifica di averla presa allo stesso punto.`);
                    }
                    if (Math.abs(dRad) >= 2.0) {
                      warnings.push(`Coscia Radice ${fmtD(dRad)} cm rispetto al controllo precedente: verifica la misura.`);
                    }
                    if (Math.abs(dBra) >= 1.5) {
                      warnings.push(`Braccio ${fmtD(dBra)} cm rispetto al controllo precedente: verifica la misura.`);
                    }
                    if (Math.abs(dGom) >= 0.3 || Math.abs(dGin) >= 0.3) {
                      warnings.push(`Diametro osseo (gomito/ginocchio) variato rispetto al controllo precedente: i diametri influenzano il calcolo del muscolo.`);
                    }
                    if (Math.abs(dAltro) >= 1.5) {
                      warnings.push(`Oscillazione elevata su Liquidi/Altro (${fmtD(dAltro)} kg): ricontrolla circonferenze, pliche o stato di idratazione.`);
                    }
                    const isLikelyHydrationShift = Math.abs(dAltro) >= 0.8 && Math.abs(dFat) < 0.5;

                    return (
                      <View style={{ marginBottom: 6 }}>
                        <View style={{ backgroundColor: '#EFF6FF', borderRadius: 6, padding: 7, marginBottom: warnings.length > 0 ? 6 : 0 }}>
                          <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#1E40AF', marginBottom: 2 }}>
                            📈 Delta vs visita precedente ({compVisit.data || '-'}):
                          </Text>
                          <Text style={{ fontSize: 11, color: '#1E3A8A' }}>
                            Peso {fmtD(dPeso)} kg • Muscolo {fmtD(dMusc)} kg • Grasso {fmtD(dFat)} kg • Liquidi/Altro {fmtD(dAltro)} kg
                          </Text>
                          {isLikelyHydrationShift ? (
                            <Text style={{ fontSize: 10.5, fontWeight: 'bold', color: '#0369A1', marginTop: 3 }}>
                              💧 Probabile variazione idrica / glicogeno ({fmtD(dAltro)} kg su Liquidi/Altro a grasso stabile).
                            </Text>
                          ) : null}
                        </View>
                        {warnings.length > 0 ? (
                          <View style={{ backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#F59E0B', borderRadius: 6, padding: 8 }}>
                            <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#B45309', marginBottom: 3 }}>
                              ⚠️ Controllo Qualità Misure (prima di salvare):
                            </Text>
                            {warnings.map((w, wi) => (
                              <Text key={wi} style={{ fontSize: 11, color: '#92400E', marginBottom: wi < warnings.length - 1 ? 2 : 0 }}>
                                • {w}
                              </Text>
                            ))}
                          </View>
                        ) : null}
                      </View>
                    );
                  })()}

                  <View style={{ borderTopWidth: 1, borderColor: '#E2E8F0', paddingTop: 6, marginTop: 4 }}>
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534', marginBottom: 6 }}>
                      🔥 BMR FITcompX: {antropoPreview.metabolismo.bmrFITcompX} kcal • Harris-Benedict: {antropoPreview.metabolismo.bmrHarrisBenedict} kcal
                    </Text>
                    <View style={{ gap: 6 }}>
                      <TouchableOpacity
                        onPress={() => {
                          const bmrVal = String(antropoPreview.metabolismo.bmrFITcompX);
                          updPianoRoot('bmr_base', bmrVal);
                          setAntropoSuccessMsg(`✅ BMR del piano aggiornato a ${bmrVal} kcal (FITcompX)!`);
                          setTimeout(() => setAntropoSuccessMsg(''), 2500);
                        }}
                        style={{ backgroundColor: '#DCFCE7', borderWidth: 1, borderColor: '#86EFAC', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 6, alignItems: 'center' }}
                      >
                        <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#15803D' }}>
                          ⚡ Applica FITcompX ({antropoPreview.metabolismo.bmrFITcompX} kcal) come BMR del piano
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => {
                          const bmrVal = String(antropoPreview.metabolismo.bmrHarrisBenedict);
                          updPianoRoot('bmr_base', bmrVal);
                          setAntropoSuccessMsg(`✅ BMR del piano aggiornato a ${bmrVal} kcal (Harris-Benedict)!`);
                          setTimeout(() => setAntropoSuccessMsg(''), 2500);
                        }}
                        style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#93C5FD', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 6, alignItems: 'center' }}
                      >
                        <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#1D4ED8' }}>
                          📊 Applica Harris-Benedict ({antropoPreview.metabolismo.bmrHarrisBenedict} kcal) come BMR del piano
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ) : null}

              {antropoSuccessMsg ? (
                <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#15803D', textAlign: 'center', marginVertical: 8 }}>
                  {antropoSuccessMsg}
                </Text>
              ) : null}

              {/* Pulsante Salva Visita */}
              <TouchableOpacity
                style={[s.btn, { backgroundColor: LIME_DARK, borderColor: '#3F6212', marginVertical: 10 }]}
                onPress={handleSaveAntropo}
              >
                <Text style={[s.btnTxt, { color: '#FFFFFF', fontSize: 15 }]}>
                  {editingVisitId ? '💾 Salva Modifiche Visita' : '💾 Salva Visita nello Storico'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}
