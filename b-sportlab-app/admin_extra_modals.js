import React from 'react';
import { Text, View, TextInput, TouchableOpacity, ScrollView, Modal } from 'react-native';
import { s } from './stile';
import * as M from './motore';
import { COLORBLIND_PALETTE, formatDiagnosiClinica } from './antropometria';
import { AntropoReportDetails } from './paziente_tabs';
import { safeNum } from './admin_helpers';

export function AdminComparisonModal({
  cur,
  showComparisonModal,
  setShowComparisonModal,
  comparisonData,
  compLang,
  compEn,
  handleViewAntropoPdf,
}) {
  return (
      {/* ─── MODAL PRESENTAZIONE STUDIO: CONFRONTO PROGRESSI AL PAZIENTE ─── */}
      <Modal
        visible={showComparisonModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowComparisonModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: "rgba(15, 23, 42, 0.85)", justifyContent: "center", alignItems: "center", padding: 12 }}>
          <View
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: 16,
              padding: 20,
              width: "100%",
              maxWidth: 960,
              maxHeight: "94%",
              borderWidth: 1,
              borderColor: "#CBD5E1",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* Header Presentazione Studio */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                paddingBottom: 14,
                borderBottomWidth: 1,
                borderColor: "#E2E8F0",
                marginBottom: 14,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1, minWidth: 0 }}>
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 10,
                    backgroundColor: "#0284C7",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <Text style={{ fontSize: 24 }}>📈</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <Text style={{ fontSize: 18, fontWeight: "800", color: "#0F172A" }}>
                      {compEn ? "Body Recomposition & Progress" : "Evoluzione & Ricomposizione Corporea"}
                    </Text>
                    <View style={{ backgroundColor: "#E0F2FE", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 }}>
                      <Text style={{ fontSize: 11, fontWeight: "bold", color: "#0369A1" }}>FITcompX</Text>
                    </View>
                    <View style={{ backgroundColor: "#DCFCE7", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 }}>
                      <Text style={{ fontSize: 11, fontWeight: "bold", color: "#166534" }}>{compEn ? "🖥️ Clinic Mode" : "🖥️ Modalità Studio"}</Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 13, color: "#64748B", marginTop: 2 }}>
                    {compEn ? "Patient: " : "Paziente: "}
                    <Text style={{ fontWeight: "bold", color: "#0F172A" }}>
                      {cur.anagrafica?.nome ? `${cur.anagrafica.nome} ${cur.anagrafica.cognome || ""}` : cur.codice}
                    </Text>{" "}
                    • {compEn ? "Code" : "Codice"}: <Text style={{ fontWeight: "bold" }}>{cur.codice}</Text> •{" "}
                    <Text style={{ fontWeight: "600", color: "#0284C7" }}>
                      {comparisonData?.count || 0}{" "}
                      {compEn
                        ? ((comparisonData?.count || 0) === 1 ? "Assessment recorded" : "Check-ups recorded")
                        : ((comparisonData?.count || 0) === 1 ? "Rilevazione registrata" : "Controlli registrati")}
                    </Text>
                  </Text>
                </View>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 0 }}>
                {comparisonData?.last ? (
                  <TouchableOpacity
                    onPress={() => handleViewAntropoPdf(comparisonData.last)}
                    style={{
                      backgroundColor: "#0284C7",
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderRadius: 8,
                    }}
                  >
                    <Text style={{ fontSize: 12.5, color: "#FFFFFF", fontWeight: "bold" }}>{compEn ? "📄 View PDF" : "📄 Vedi PDF"}</Text>
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity
                  onPress={() => setShowComparisonModal(false)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  style={{ flexShrink: 0 }}
                >
                  <View
                    style={{
                      backgroundColor: "#F1F5F9",
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: "#CBD5E1",
                    }}
                  >
                    <Text style={{ fontSize: 13, color: "#475569", fontWeight: "bold" }}>{compEn ? "✕ Close" : "✕ Chiudi"}</Text>
                  </View>
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 20 }}>
              {!comparisonData || comparisonData.count === 0 ? (
                <View style={{ padding: 20, alignItems: "center" }}>
                  <Text style={{ fontSize: 14, color: "#64748B" }}>{compEn ? "No visits recorded." : "Nessuna visita registrata."}</Text>
                </View>
              ) : comparisonData.count === 1 ? (
                <View>
                  <View style={{ backgroundColor: "#EFF6FF", borderWidth: 1, borderColor: "#93C5FD", borderRadius: 10, padding: 14, marginBottom: 14 }}>
                    <Text style={{ fontSize: 14, fontWeight: "bold", color: "#1E40AF", marginBottom: 4 }}>
                      {compEn ? `ℹ️ First Visit (Initial Baseline on ${comparisonData.first.data})` : `ℹ️ Prima Visita (Baseline Iniziale del ${comparisonData.first.data})`}
                    </Text>
                    <Text style={{ fontSize: 12, color: "#2563EB", lineHeight: 18 }}>
                      {compEn
                        ? "This is the patient's initial anthropometric assessment. On the next follow-up visit, historical progress charts and deltas will appear automatically."
                        : "Questa è la prima rilevazione antropometrica del paziente. Alla prossima visita di controllo compariranno anche i delta storici rispetto a oggi."}
                    </Text>
                  </View>
                  <View style={[s.card, { padding: 14, marginBottom: 12 }]}>
                    <Text style={{ fontSize: 14, fontWeight: "bold", color: "#0F172A", marginBottom: 6 }}>
                      {compEn ? "4-Compartment Breakdown (Total 100%):" : "Ripartizione a 4 Compartimenti (Totale 100%):"}
                    </Text>
                    <View style={{ height: 32, flexDirection: "row", borderRadius: 8, overflow: "hidden", borderWidth: 1, borderColor: "#CBD5E1", marginBottom: 8 }}>
                      <View style={{ flex: comparisonData.fRes.muscolo?.pct || 40, backgroundColor: COLORBLIND_PALETTE.muscolo.bg, justifyContent: "center", alignItems: "center" }}>
                        <Text style={{ color: "#FFF", fontSize: 11, fontWeight: "bold" }}>{comparisonData.fRes.muscolo?.pct}%</Text>
                      </View>
                      <View style={{ flex: comparisonData.fRes.grasso?.pct || 20, backgroundColor: COLORBLIND_PALETTE.grasso.bg, justifyContent: "center", alignItems: "center" }}>
                        <Text style={{ color: "#FFF", fontSize: 11, fontWeight: "bold" }}>{comparisonData.fRes.grasso?.pct}%</Text>
                      </View>
                      <View style={{ flex: comparisonData.fRes.ossa?.pct || 15, backgroundColor: COLORBLIND_PALETTE.ossa.bg, justifyContent: "center", alignItems: "center" }}>
                        <Text style={{ color: "#FFF", fontSize: 11, fontWeight: "bold" }}>{comparisonData.fRes.ossa?.pct}%</Text>
                      </View>
                      <View style={{ flex: comparisonData.fRes.altro?.pct || 25, backgroundColor: COLORBLIND_PALETTE.altro.bg, justifyContent: "center", alignItems: "center" }}>
                        <Text style={{ color: "#FFF", fontSize: 11, fontWeight: "bold" }}>{comparisonData.fRes.altro?.pct}%</Text>
                      </View>
                    </View>
                    <Text style={{ fontSize: 12.5, color: "#0F172A", fontWeight: "600" }}>
                      🔥 BMR FITcompX: <Text style={{ fontWeight: "800", color: "#166534" }}>{comparisonData.fRes.metabolismo?.bmrFITcompX ?? "-"} {compEn ? "kcal/day" : "kcal/die"}</Text> • Harris-Benedict: {comparisonData.fRes.metabolismo?.bmrHarrisBenedict ? Math.round(comparisonData.fRes.metabolismo.bmrHarrisBenedict) : "-"} {compEn ? "kcal/day" : "kcal/die"}
                    </Text>
                    <AntropoReportDetails
                      visit={comparisonData.last}
                      res={comparisonData.lRes}
                      lang={compLang}
                      showMeasurements
                    />
                  </View>
                  {formatDiagnosiClinica(comparisonData.lRes, compLang) ? (
                    <View style={{ backgroundColor: "#F0FDF4", borderWidth: 1, borderColor: "#86EFAC", borderRadius: 10, padding: 12 }}>
                      <Text style={{ fontSize: 12.5, fontWeight: "bold", color: "#166534", marginBottom: 4 }}>
                        {compEn ? `🩺 Clinical Assessment (${comparisonData.last.data}):` : `🩺 Valutazione Clinica (${comparisonData.last.data}):`}
                      </Text>
                      <Text style={{ fontSize: 12, color: "#14532D", lineHeight: 18 }}>
                        {formatDiagnosiClinica(comparisonData.lRes, compLang)}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : (
                <View>
                  {/* SEZIONE 1: 4 KPI CARD DI IMPATTO (DALL INIZIO DEL PERCORSO) */}
                  <View style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 13, fontWeight: "bold", color: "#0369A1", marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.5 }}>
                      {compEn
                        ? `🏆 Overall Progress Since Start (${comparisonData.first.data} ➔ ${comparisonData.last.data}):`
                        : `🏆 Variazioni Complessive dall’Inizio Percorso (${comparisonData.first.data} ➔ ${comparisonData.last.data}):`}
                    </Text>

                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                      {/* KPI 1: PESO */}
                      <View style={{ flex: 1, minWidth: 200, backgroundColor: "#F8FAFC", borderRadius: 10, padding: 12, borderWidth: 1, borderColor: "#E2E8F0" }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                          <Text style={{ fontSize: 12, fontWeight: "bold", color: "#64748B" }}>{compEn ? "⚖️ Body Weight" : "⚖️ Peso Corporeo"}</Text>
                          <Text style={{ fontSize: 11, color: "#94A3B8" }}>{comparisonData.first.risultati?.peso} ➔ {comparisonData.last.risultati?.peso} kg</Text>
                        </View>
                        <Text style={{ fontSize: 22, fontWeight: "800", color: "#0F172A", marginTop: 4 }}>
                          {comparisonData.last.risultati?.peso} <Text style={{ fontSize: 13, fontWeight: "normal", color: "#64748B" }}>kg</Text>
                        </Text>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 }}>
                          <Text style={{ fontSize: 12, fontWeight: "bold", color: comparisonData.deltaTot.peso.val <= 0 ? "#166534" : "#1E40AF" }}>
                            {comparisonData.deltaTot.peso.str} kg
                          </Text>
                          <Text style={{ fontSize: 11, color: "#64748B" }}>{compEn ? "total" : "totale"}</Text>
                        </View>
                      </View>

                      {/* KPI 2: MASSA GRASSA */}
                      <View style={{ flex: 1, minWidth: 200, backgroundColor: comparisonData.deltaTot.fatKg.val <= 0 ? "#F0FDF4" : "#FEF2F2", borderRadius: 10, padding: 12, borderWidth: 1, borderColor: comparisonData.deltaTot.fatKg.val <= 0 ? "#86EFAC" : "#FECACA" }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                          <Text style={{ fontSize: 12, fontWeight: "bold", color: comparisonData.deltaTot.fatKg.val <= 0 ? "#15803D" : "#B91C1C" }}>
                            {compEn ? "⚪ Fat Mass (FM)" : "⚪ Massa Grassa (Adipe)"}
                          </Text>
                          <Text style={{ fontSize: 11, color: comparisonData.deltaTot.fatKg.val <= 0 ? "#166534" : "#991B1B" }}>
                            {comparisonData.first.risultati?.grasso?.pct}% ➔ {comparisonData.last.risultati?.grasso?.pct}%
                          </Text>
                        </View>
                        <Text style={{ fontSize: 22, fontWeight: "800", color: comparisonData.deltaTot.fatKg.val <= 0 ? "#14532D" : "#7F1D1D", marginTop: 4 }}>
                          {comparisonData.last.risultati?.grasso?.kg} <Text style={{ fontSize: 13, fontWeight: "normal" }}>kg ({comparisonData.last.risultati?.grasso?.pct}%)</Text>
                        </Text>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 }}>
                          <Text style={{ fontSize: 12, fontWeight: "bold", color: comparisonData.deltaTot.fatKg.val <= 0 ? "#15803D" : "#DC2626" }}>
                            {comparisonData.deltaTot.fatKg.val <= 0 ? "📉 " : "📈 "}{comparisonData.deltaTot.fatKg.str} kg ({comparisonData.deltaTot.fatPct.str}%)
                          </Text>
                        </View>
                      </View>

                      {/* KPI 3: MASSA MUSCOLARE */}
                      <View style={{ flex: 1, minWidth: 200, backgroundColor: comparisonData.deltaTot.muscKg.val >= 0 ? "#F0FDF4" : "#F8FAFC", borderRadius: 10, padding: 12, borderWidth: 1, borderColor: comparisonData.deltaTot.muscKg.val >= 0 ? "#86EFAC" : "#E2E8F0" }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                          <Text style={{ fontSize: 12, fontWeight: "bold", color: comparisonData.deltaTot.muscKg.val >= 0 ? "#15803D" : "#475569" }}>
                            {compEn ? "🥩 Active Muscle Mass" : "🥩 Massa Muscolare Attiva"}
                          </Text>
                          <Text style={{ fontSize: 11, color: "#64748B" }}>
                            {comparisonData.first.risultati?.muscolo?.pct}% ➔ {comparisonData.last.risultati?.muscolo?.pct}%
                          </Text>
                        </View>
                        <Text style={{ fontSize: 22, fontWeight: "800", color: comparisonData.deltaTot.muscKg.val >= 0 ? "#14532D" : "#0F172A", marginTop: 4 }}>
                          {comparisonData.last.risultati?.muscolo?.kg} <Text style={{ fontSize: 13, fontWeight: "normal" }}>kg ({comparisonData.last.risultati?.muscolo?.pct}%)</Text>
                        </Text>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 }}>
                          <Text style={{ fontSize: 12, fontWeight: "bold", color: comparisonData.deltaTot.muscKg.val >= 0 ? "#15803D" : "#64748B" }}>
                            {comparisonData.deltaTot.muscKg.val >= 0 ? "📈 " : ""}{comparisonData.deltaTot.muscKg.str} kg ({comparisonData.deltaTot.muscPct.str}%)
                          </Text>
                          <Text style={{ fontSize: 11, color: "#64748B" }}>{compEn ? "muscle" : "tonificazione"}</Text>
                        </View>
                      </View>

                      {/* KPI 4: PLICOMETRIA & CIRCONFERENZE */}
                      <View style={{ flex: 1, minWidth: 200, backgroundColor: "#F8FAFC", borderRadius: 10, padding: 12, borderWidth: 1, borderColor: "#E2E8F0" }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                          <Text style={{ fontSize: 12, fontWeight: "bold", color: "#64748B" }}>{compEn ? "📏 Sum 6 Skinfolds" : "📏 Somma 6 Pliche"}</Text>
                          <Text style={{ fontSize: 11, color: "#64748B" }}>{compEn ? "Waist" : "Vita"}: {comparisonData.last.risultati?.circ?.vita || "-"} cm</Text>
                        </View>
                        <Text style={{ fontSize: 22, fontWeight: "800", color: "#0F172A", marginTop: 4 }}>
                          {(() => {
                            const r = comparisonData.last.risultati || {};
                            const pl = r.pliche || {};
                            const s6 = (Number(pl.tricipite) || 0) + (Number(pl.scapola) || 0) + (Number(pl.torace) || 0) + (Number(pl.addominale) || 0) + (Number(pl.iliaca) || 0) + (Number(pl.coscia) || 0);
                            return s6 > 0 ? Number(s6.toFixed(1)) : (r.sommaPliche ?? pl.sommaPliche ?? "-");
                          })()} <Text style={{ fontSize: 13, fontWeight: "normal", color: "#64748B" }}>mm</Text>
                        </Text>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
                          <Text style={{ fontSize: 12, fontWeight: "bold", color: comparisonData.deltaTot.sommaPliche.val <= 0 ? "#166534" : "#DC2626" }}>
                            {comparisonData.deltaTot.sommaPliche.str} mm
                          </Text>
                          <Text style={{ fontSize: 11, color: "#64748B" }}>• {compEn ? "Waist" : "Vita"}: {comparisonData.deltaTot.vita.str} cm</Text>
                        </View>
                      </View>
                    </View>
                  </View>

                  {/* SEZIONE 2: CONFRONTO GRAFICO VISIVO PRIMA VS ULTIMA VISITA */}
                  <View style={[s.card, { padding: 14, marginBottom: 16 }]}>
                    <Text style={{ fontSize: 13, fontWeight: "bold", color: "#0369A1", marginBottom: 10, textTransform: "uppercase", letterSpacing: 0.5 }}>
                      {compEn ? "📊 Body Recomposition Visual Comparison (First Visit vs Today):" : "📊 Confronto Visivo Ricomposizione Corporea (Prima Visita vs Oggi):"}
                    </Text>

                    {/* Barra Prima Visita */}
                    <View style={{ marginBottom: 10 }}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 3 }}>
                        <Text style={{ fontSize: 12, fontWeight: "bold", color: "#475569" }}>
                          📅 {compEn ? "Start" : "Inizio"}: {comparisonData.first.data} ({comparisonData.first.risultati?.peso} kg)
                        </Text>
                        <Text style={{ fontSize: 11, color: "#64748B" }}>
                          {compEn ? "Muscle" : "Muscolo"} {comparisonData.first.risultati?.muscolo?.pct}% • {compEn ? "Fat" : "Grasso"} {comparisonData.first.risultati?.grasso?.pct}%
                        </Text>
                      </View>
                      <View style={{ height: 26, flexDirection: "row", borderRadius: 6, overflow: "hidden", borderWidth: 1, borderColor: "#CBD5E1" }}>
                        <View style={{ flex: comparisonData.first.risultati?.muscolo?.pct || 40, backgroundColor: COLORBLIND_PALETTE.muscolo.bg, justifyContent: "center", alignItems: "center" }}>
                          <Text style={{ color: "#FFF", fontSize: 10, fontWeight: "bold" }}>{comparisonData.first.risultati?.muscolo?.pct}%</Text>
                        </View>
                        <View style={{ flex: comparisonData.first.risultati?.grasso?.pct || 20, backgroundColor: COLORBLIND_PALETTE.grasso.bg, justifyContent: "center", alignItems: "center" }}>
                          <Text style={{ color: "#FFF", fontSize: 10, fontWeight: "bold" }}>{comparisonData.first.risultati?.grasso?.pct}%</Text>
                        </View>
                        <View style={{ flex: comparisonData.first.risultati?.ossa?.pct || 15, backgroundColor: COLORBLIND_PALETTE.ossa.bg, justifyContent: "center", alignItems: "center" }}>
                          <Text style={{ color: "#FFF", fontSize: 10, fontWeight: "bold" }}>{comparisonData.first.risultati?.ossa?.pct}%</Text>
                        </View>
                        <View style={{ flex: comparisonData.first.risultati?.altro?.pct || 25, backgroundColor: COLORBLIND_PALETTE.altro.bg, justifyContent: "center", alignItems: "center" }}>
                          <Text style={{ color: "#FFF", fontSize: 10, fontWeight: "bold" }}>{comparisonData.first.risultati?.altro?.pct}%</Text>
                        </View>
                      </View>
                    </View>

                    {/* Barra Ultima Visita */}
                    <View style={{ marginBottom: 10 }}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 3 }}>
                        <Text style={{ fontSize: 12, fontWeight: "bold", color: "#0F172A" }}>
                          📅 {compEn ? "Latest" : "Oggi"}: {comparisonData.last.data} ({comparisonData.last.risultati?.peso} kg)
                        </Text>
                        <Text style={{ fontSize: 11, fontWeight: "bold", color: "#166534" }}>
                          {compEn ? "Muscle" : "Muscolo"} {comparisonData.last.risultati?.muscolo?.pct}% • {compEn ? "Fat" : "Grasso"} {comparisonData.last.risultati?.grasso?.pct}%
                        </Text>
                      </View>
                      <View style={{ height: 26, flexDirection: "row", borderRadius: 6, overflow: "hidden", borderWidth: 1, borderColor: "#86EFAC" }}>
                        <View style={{ flex: comparisonData.last.risultati?.muscolo?.pct || 40, backgroundColor: COLORBLIND_PALETTE.muscolo.bg, justifyContent: "center", alignItems: "center" }}>
                          <Text style={{ color: "#FFF", fontSize: 10, fontWeight: "bold" }}>{comparisonData.last.risultati?.muscolo?.pct}%</Text>
                        </View>
                        <View style={{ flex: comparisonData.last.risultati?.grasso?.pct || 20, backgroundColor: COLORBLIND_PALETTE.grasso.bg, justifyContent: "center", alignItems: "center" }}>
                          <Text style={{ color: "#FFF", fontSize: 10, fontWeight: "bold" }}>{comparisonData.last.risultati?.grasso?.pct}%</Text>
                        </View>
                        <View style={{ flex: comparisonData.last.risultati?.ossa?.pct || 15, backgroundColor: COLORBLIND_PALETTE.ossa.bg, justifyContent: "center", alignItems: "center" }}>
                          <Text style={{ color: "#FFF", fontSize: 10, fontWeight: "bold" }}>{comparisonData.last.risultati?.ossa?.pct}%</Text>
                        </View>
                        <View style={{ flex: comparisonData.last.risultati?.altro?.pct || 25, backgroundColor: COLORBLIND_PALETTE.altro.bg, justifyContent: "center", alignItems: "center" }}>
                          <Text style={{ color: "#FFF", fontSize: 10, fontWeight: "bold" }}>{comparisonData.last.risultati?.altro?.pct}%</Text>
                        </View>
                      </View>
                    </View>

                    {/* Legenda Colori */}
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                        <View style={{ width: 12, height: 12, backgroundColor: COLORBLIND_PALETTE.muscolo.bg, borderRadius: 3 }} />
                        <Text style={{ fontSize: 11, color: "#475569" }}>{compEn ? "Muscle (Active SMM)" : "Muscolo (Massa Magra attiva)"}</Text>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                        <View style={{ width: 12, height: 12, backgroundColor: COLORBLIND_PALETTE.grasso.bg, borderRadius: 3 }} />
                        <Text style={{ fontSize: 11, color: "#475569" }}>{compEn ? "Fat Mass (Total FM)" : "Grasso (Adipe totale)"}</Text>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                        <View style={{ width: 12, height: 12, backgroundColor: COLORBLIND_PALETTE.ossa.bg, borderRadius: 3 }} />
                        <Text style={{ fontSize: 11, color: "#475569" }}>{compEn ? "Bone Mass (BM)" : "Ossa (Scheletro)"}</Text>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                        <View style={{ width: 12, height: 12, backgroundColor: COLORBLIND_PALETTE.altro.bg, borderRadius: 3 }} />
                        <Text style={{ fontSize: 11, color: "#475569" }}>{compEn ? "Other / Residual" : "Altro / Liquidi"}</Text>
                      </View>
                    </View>
                  </View>

                  {/* SEZIONE 3: TABELLA COMPARATIVA DETTAGLIATA MULTI-VISITA */}
                  <View style={[s.card, { padding: 14, marginBottom: 16 }]}>
                    <Text style={{ fontSize: 13, fontWeight: "bold", color: "#0369A1", marginBottom: 10, textTransform: "uppercase", letterSpacing: 0.5 }}>
                      {compEn ? "📋 Full Multi-Visit Comparison Table:" : "📋 Tabella Comparativa Completa di Tutte le Visite:"}
                    </Text>

                    <ScrollView horizontal showsHorizontalScrollIndicator>
                      <View style={{ minWidth: 620 }}>
                        {/* Riga Intestazione */}
                        <View style={{ flexDirection: "row", backgroundColor: "#0F172A", borderTopLeftRadius: 8, borderTopRightRadius: 8, paddingVertical: 8, paddingHorizontal: 6 }}>
                          <Text style={{ width: 190, fontSize: 11, fontWeight: "bold", color: "#FFFFFF" }}>{compEn ? "CLINICAL PARAMETER" : "PARAMETRO CLINICO"}</Text>
                          {comparisonData.sorted.map((v, i) => (
                            <Text key={v.id || i} style={{ width: 100, fontSize: 11, fontWeight: "bold", color: "#38BDF8", textAlign: "center" }}>
                              {i === 0 ? `V1 (${v.data})` : (i === comparisonData.sorted.length - 1 ? `${compEn ? "Latest" : "Oggi"} (${v.data})` : `V${i+1} (${v.data})`)}
                            </Text>
                          ))}
                          <Text style={{ width: 90, fontSize: 11, fontWeight: "bold", color: "#4ADE80", textAlign: "center" }}>
                            {compEn ? "Δ TOTAL" : "Δ TOTALE"}
                          </Text>
                        </View>

                        {/* Righe Tabella */}
                        {[
                          [compEn ? "Body Weight" : "Peso Corporeo", (r) => `${r.peso || "-"} kg`, comparisonData.deltaTot.peso.str + " kg", true],
                          [compEn ? "Muscle Mass (kg)" : "Massa Muscolare (kg)", (r) => `${r.muscolo?.kg || "-"} kg`, comparisonData.deltaTot.muscKg.str + " kg", true, "#F0FDF4"],
                          [compEn ? "Muscle Mass (%)" : "Massa Muscolare (%)", (r) => `${r.muscolo?.pct || "-"}%`, comparisonData.deltaTot.muscPct.str + "%", true, "#F0FDF4"],
                          [compEn ? "• Upper Body" : "• Distretto Superiore", (r) => `${r.muscolo?.superioreKg ?? "-"} kg (${r.muscolo?.superioreScore ?? "-"}/10)`, comparisonData.deltaTot.supKg.str + " kg", false, "#F0F9FF"],
                          [compEn ? "• Lower Body" : "• Distretto Inferiore", (r) => `${r.muscolo?.inferioreKg ?? "-"} kg (${r.muscolo?.inferioreScore ?? "-"}/10)`, comparisonData.deltaTot.infKg.str + " kg", false, "#F0F9FF"],
                          [compEn ? "Fat Mass (kg)" : "Massa Grassa (kg)", (r) => `${r.grasso?.kg || "-"} kg`, comparisonData.deltaTot.fatKg.str + " kg", true, "#FEF2F2"],
                          [compEn ? "Fat Mass (%)" : "Massa Grassa (%)", (r) => `${r.grasso?.pct || "-"}%`, comparisonData.deltaTot.fatPct.str + "%", true, "#FEF2F2"],
                          [compEn ? "• Subcutaneous Fat" : "• Grasso Sottocutaneo", (r) => `${r.grasso?.sottocutaneoKg ?? "-"} kg (${r.grasso?.sottocutaneo ?? "-"}%)`, "-", false],
                          [compEn ? "• Visceral Fat" : "• Grasso Viscerale", (r) => `${r.grasso?.visceraleKg ?? "-"} kg (${r.grasso?.viscerale ?? "-"}%)`, "-", false],
                          [compEn ? "• Essential Fat" : "• Grasso Essenziale", (r) => `${r.grasso?.essenzialeKg ?? "-"} kg (${r.grasso?.essenziale ?? "-"}%)`, "-", false],
                          [compEn ? "Bone Mass & Frame" : "Massa Ossea & Biotipo", (r) => `${r.ossa?.kg || "-"} kg (${r.ossa?.biotipo || "-"})`, "-", false],
                          [compEn ? "Residual / Other (kg)" : "Residua / Altro (kg)", (r) => `${r.altro?.kg || "-"} kg`, "-", false],
                          ["BMR FITcompX (kcal)", (r) => `${r.metabolismo?.bmrFITcompX || "-"}`, comparisonData.deltaTot.bmr.str, false],
                          [compEn ? "SUM 6 SKINFOLDS (mm)" : "SOMMA 6 PLICHE (mm)", (r) => {
                            const pl = r.pliche || {};
                            const s6 = (Number(pl.tricipite) || 0) + (Number(pl.scapola) || 0) + (Number(pl.torace) || 0) + (Number(pl.addominale) || 0) + (Number(pl.iliaca) || 0) + (Number(pl.coscia) || 0);
                            const v = s6 > 0 ? Number(s6.toFixed(1)) : (r.sommaPliche ?? pl.sommaPliche);
                            return `${v ?? "-"} mm`;
                          }, comparisonData.deltaTot.sommaPliche.str + " mm", true, "#EFF6FF"],
                          [compEn ? "• Triceps (mm)" : "• Tricipite (mm)", (r) => `${r.pliche?.tricipite || "-"}`, "-", false],
                          [compEn ? "• Subscapular (mm)" : "• Sottoscapolare (mm)", (r) => `${r.pliche?.scapola || "-"}`, "-", false],
                          [compEn ? "• Chest (mm)" : "• Torace / Petto (mm)", (r) => `${r.pliche?.torace || "-"}`, "-", false],
                          [compEn ? "• Abdominal (mm)" : "• Addominale (mm)", (r) => `${r.pliche?.addominale || "-"}`, "-", false],
                          [compEn ? "• Suprailiac (mm)" : "• Soprailiaca (mm)", (r) => `${r.pliche?.iliaca || "-"}`, "-", false],
                          [compEn ? "• Thigh (mm)" : "• Coscia (mm)", (r) => `${r.pliche?.coscia || "-"}`, "-", false],
                          [compEn ? "Waist Circumf. (cm)" : "Circonferenza Vita (cm)", (r) => `${r.circ?.vita || "-"} cm`, comparisonData.deltaTot.vita.str + " cm", true],
                          [compEn ? "Hip Circumf. (cm)" : "Circonferenza Fianchi (cm)", (r) => `${r.circ?.fianchi || "-"} cm`, comparisonData.deltaTot.fianchi.str + " cm", false],
                          [compEn ? "Arm Circumf. (cm)" : "Circonferenza Braccio (cm)", (r) => `${r.circ?.braccio || "-"} cm`, comparisonData.deltaTot.braccio.str + " cm", false],
                        ].map(([label, getVal, dVal, isBold, bgCol], rowIdx) => (
                          <View
                            key={rowIdx}
                            style={{
                              flexDirection: "row",
                              paddingVertical: 6,
                              paddingHorizontal: 6,
                              backgroundColor: bgCol || (rowIdx % 2 === 0 ? "#FFFFFF" : "#F8FAFC"),
                              borderBottomWidth: 1,
                              borderColor: "#E2E8F0",
                              alignItems: "center",
                            }}
                          >
                            <Text style={{ width: 190, fontSize: 11, fontWeight: isBold ? "bold" : "normal", color: "#1E293B" }}>
                              {label}
                            </Text>
                            {comparisonData.sorted.map((v, i) => (
                              <Text key={v.id || i} style={{ width: 100, fontSize: 11, color: "#334155", textAlign: "center", fontWeight: isBold ? "600" : "normal" }}>
                                {getVal(v.risultati || {})}
                              </Text>
                            ))}
                            <Text style={{ width: 90, fontSize: 11, fontWeight: "bold", color: "#166534", textAlign: "center" }}>
                              {dVal}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </ScrollView>
                  </View>

                  {/* SEZIONE 3B: DETTAGLIO COMPLETO ULTIMA VISITA ALLINEATO AL PDF */}
                  <View style={[s.card, { padding: 14, marginBottom: 16 }]}>
                    <Text style={{ fontSize: 13, fontWeight: "bold", color: "#0369A1", marginBottom: 4, textTransform: "uppercase", letterSpacing: 0.5 }}>
                      {compEn
                        ? `📄 Latest Visit Details (Aligned with PDF Report — ${comparisonData.last.data}):`
                        : `📄 Dettaglio Ultimo Check-in (Allineato al Report PDF — ${comparisonData.last.data}):`}
                    </Text>
                    <AntropoReportDetails
                      visit={comparisonData.last}
                      res={comparisonData.lRes}
                      lang={compLang}
                      showMeasurements
                    />
                  </View>

                  {/* SEZIONE 4: DIAGNOSI CLINICA DELL ULTIMA VISITA */}
                  {formatDiagnosiClinica(comparisonData.last.risultati, compLang) ? (
                    <View style={{ backgroundColor: "#F0FDF4", borderWidth: 1, borderColor: "#86EFAC", borderRadius: 10, padding: 12 }}>
                      <Text style={{ fontSize: 12, fontWeight: "bold", color: "#166534", marginBottom: 4 }}>
                        {compEn
                          ? `🩺 Latest Clinical Assessment (${comparisonData.last.data}):`
                          : `🩺 Valutazione Clinica Ultima Visita (${comparisonData.last.data}):`}
                      </Text>
                      <Text style={{ fontSize: 12, color: "#14532D", lineHeight: 18 }}>
                        {formatDiagnosiClinica(comparisonData.last.risultati, compLang)}
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
  );
}

export function AdminFitCopyModal({
  cur,
  showFitCopyModal,
  setShowFitCopyModal,
  fitnessCopySources,
  fitCopySearch,
  setFitCopySearch,
  fitCopySourceCode,
  setFitCopySourceCode,
  fitCopySelectedIdxs,
  setFitCopySelectedIdxs,
  fitCopyMode,
  setFitCopyMode,
  handleConfirmFitCopy,
}) {
  return (
      {/* ─── MODAL COPIA SELETTIVA ALLENAMENTI FITNESS DA ALTRO PAZIENTE ──── */}
      <Modal
        visible={showFitCopyModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowFitCopyModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.72)', justifyContent: 'center', alignItems: 'center', padding: 14 }}>
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 14,
              padding: 16,
              width: '100%',
              maxWidth: 620,
              maxHeight: '90%',
              borderWidth: 1,
              borderColor: '#CBD5E1',
            }}
          >
            <View style={[s.rowBet, { borderBottomWidth: 1, borderColor: '#E2E8F0', paddingBottom: 10, marginBottom: 10 }]}>
              <Text style={{ fontSize: 15, fontWeight: 'bold', color: '#0F172A', flex: 1 }}>
                📥 Copia Allenamenti Fitness da altro Paziente
              </Text>
              <TouchableOpacity onPress={() => setShowFitCopyModal(false)} style={{ paddingHorizontal: 6, paddingVertical: 2 }}>
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#64748B' }}>✕</Text>
              </TouchableOpacity>
            </View>

            {(() => {
              const destPeso = safeNum(cur?.peso_visita) || 70;
              const destBmr = safeNum(cur?.piano_dati?.bmr_base) || 1500;
              const destLaf = safeNum(cur?.piano_dati?.coeff_laf) || 1.2;
              const existingCount = (cur?.piano_dati?.workouts_fitness || []).length;
              const q = fitCopySearch.trim().toLowerCase();
              const filteredSources = fitnessCopySources.filter((p) => {
                if (!q) return true;
                const full = `${p.anagrafica?.nome || ''} ${p.anagrafica?.cognome || ''} ${p.codice || ''}`.toLowerCase();
                return full.includes(q);
              });
              const srcPatient = fitnessCopySources.find(
                (p) => String(p.codice || '').trim().toUpperCase() === String(fitCopySourceCode || '').trim().toUpperCase()
              );
              const srcWorkouts = Array.isArray(srcPatient?.piano_dati?.workouts_fitness) ? srcPatient.piano_dati.workouts_fitness : [];
              const wouldExceedAppend = fitCopyMode === 'append' && existingCount + fitCopySelectedIdxs.length > 10;

              return (
                <ScrollView style={{ maxHeight: 520 }} nestedScrollEnabled>
                  <View style={{ backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#BAE6FD', borderRadius: 8, padding: 9, marginBottom: 10 }}>
                    <Text style={{ fontSize: 11.5, color: '#0369A1', fontWeight: 'bold' }}>
                      Ricalcolo automatico su questo paziente: {destPeso} kg • BMR {destBmr} kcal • LAF {destLaf}
                    </Text>
                    <Text style={{ fontSize: 10.5, color: '#475569', marginTop: 2 }}>
                      Mantiene kJ, 1°/2° allenamento, intra, recovery e note; rimette i pasti su Auto e non tocca il giorno di riposo.
                    </Text>
                  </View>

                  {!srcPatient ? (
                    <View>
                      <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155', marginBottom: 6 }}>
                        1. Scegli il paziente Fitness sorgente ({filteredSources.length}):
                      </Text>
                      <TextInput
                        style={[s.inp, { textAlign: 'left', fontSize: 12.5, paddingHorizontal: 10, marginBottom: 8 }]}
                        placeholder="🔍 Cerca per nome, cognome o codice..."
                        value={fitCopySearch}
                        onChangeText={setFitCopySearch}
                      />
                      {filteredSources.length === 0 ? (
                        <Text style={{ fontSize: 12, color: '#64748B', fontStyle: 'italic', paddingVertical: 14, textAlign: 'center' }}>
                          Nessun altro paziente Fitness con allenamenti trovati.
                        </Text>
                      ) : (
                        <View style={{ gap: 6 }}>
                          {filteredSources.map((p) => {
                            const fullName = [p.anagrafica?.nome, p.anagrafica?.cognome].filter(Boolean).join(' ').trim().toUpperCase();
                            const wCount = (p.piano_dati?.workouts_fitness || []).length;
                            return (
                              <TouchableOpacity
                                key={p.codice}
                                onPress={() => {
                                  setFitCopySourceCode(p.codice);
                                  setFitCopySelectedIdxs([]);
                                }}
                                style={{
                                  borderWidth: 1,
                                  borderColor: '#CBD5E1',
                                  borderRadius: 8,
                                  padding: 10,
                                  backgroundColor: '#F8FAFC',
                                  flexDirection: 'row',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                }}
                              >
                                <View style={{ flex: 1, marginRight: 8 }}>
                                  <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>
                                    {fullName || p.codice}
                                  </Text>
                                  <Text style={{ fontSize: 11, color: '#64748B' }}>
                                    🔑 {p.codice} • {p.peso_visita || '?'} kg • {wCount} {wCount === 1 ? 'allenamento' : 'allenamenti'}
                                  </Text>
                                </View>
                                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1D4ED8' }}>Scegli →</Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      )}
                    </View>
                  ) : (
                    <View>
                      <View style={[s.rowBet, { marginBottom: 8 }]}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>
                            Sorgente: {[srcPatient.anagrafica?.nome, srcPatient.anagrafica?.cognome].filter(Boolean).join(' ').trim().toUpperCase() || srcPatient.codice} ({srcPatient.codice})
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => {
                            setFitCopySourceCode(null);
                            setFitCopySelectedIdxs([]);
                          }}
                          style={{ backgroundColor: '#F1F5F9', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}
                        >
                          <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#334155' }}>← Cambia paziente</Text>
                        </TouchableOpacity>
                      </View>

                      <View style={[s.rowBet, { marginBottom: 6 }]}>
                        <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155' }}>
                          2. Spunta gli allenamenti da copiare ({fitCopySelectedIdxs.length}/{srcWorkouts.length}):
                        </Text>
                        <TouchableOpacity
                          onPress={() => {
                            if (fitCopySelectedIdxs.length === srcWorkouts.length) {
                              setFitCopySelectedIdxs([]);
                            } else {
                              setFitCopySelectedIdxs(srcWorkouts.map((_, i) => i));
                            }
                          }}
                        >
                          <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#1D4ED8' }}>
                            {fitCopySelectedIdxs.length === srcWorkouts.length ? 'Deseleziona tutti' : 'Seleziona tutti'}
                          </Text>
                        </TouchableOpacity>
                      </View>

                      <View style={{ gap: 6, marginBottom: 12 }}>
                        {srcWorkouts.map((w, idx) => {
                          const isChecked = fitCopySelectedIdxs.includes(idx);
                          const kj1 = Math.max(0, safeNum(w.kj) || 0);
                          const hasWo2 = Boolean(w.has_wo2);
                          const kj2 = hasWo2 ? Math.max(0, safeNum(w.kj2) || 0) : 0;
                          const totKj = kj1 + kj2;
                          const previewMacros = M.calcAthleteMacrosFromKj({
                            peso: destPeso,
                            bmr: destBmr,
                            coeffLaf: destLaf,
                            kj: totKj,
                          });
                          return (
                            <TouchableOpacity
                              key={w.id || `src_w_${idx}`}
                              onPress={() => {
                                setFitCopySelectedIdxs((prev) =>
                                  prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]
                                );
                              }}
                              style={{
                                borderWidth: 1.5,
                                borderColor: isChecked ? '#2563EB' : '#CBD5E1',
                                backgroundColor: isChecked ? '#EFF6FF' : '#FFFFFF',
                                borderRadius: 8,
                                padding: 9,
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 10,
                              }}
                            >
                              <View
                                style={{
                                  width: 20,
                                  height: 20,
                                  borderRadius: 5,
                                  borderWidth: 1.5,
                                  borderColor: isChecked ? '#2563EB' : '#94A3B8',
                                  backgroundColor: isChecked ? '#2563EB' : '#FFFFFF',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                {isChecked ? <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: 'bold' }}>✓</Text> : null}
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>
                                  {w.nome || `Allenamento ${idx + 1}`}
                                  {hasWo2 ? ' (Doppio WO)' : ''}
                                </Text>
                                <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                                  ⚡ {hasWo2 ? `${kj1} + ${kj2} = ${totKj} kJ` : `${kj1} kJ`} → Nuovi target: {previewMacros.p}g P • {previewMacros.c}g C • {previewMacros.f}g G ({previewMacros.kcalGiorno} kcal)
                                </Text>
                              </View>
                            </TouchableOpacity>
                          );
                        })}
                      </View>

                      <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#334155', marginBottom: 6 }}>
                        3. Modalità di inserimento (attuali in scheda: {existingCount}/10):
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                        <TouchableOpacity
                          onPress={() => setFitCopyMode('append')}
                          style={{
                            flex: 1,
                            paddingVertical: 8,
                            paddingHorizontal: 10,
                            borderRadius: 8,
                            borderWidth: 1.5,
                            borderColor: fitCopyMode === 'append' ? '#16A34A' : '#CBD5E1',
                            backgroundColor: fitCopyMode === 'append' ? '#DCFCE7' : '#F8FAFC',
                            alignItems: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: fitCopyMode === 'append' ? '#166534' : '#475569' }}>
                            ➕ Aggiungi ai presenti
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => setFitCopyMode('replace')}
                          style={{
                            flex: 1,
                            paddingVertical: 8,
                            paddingHorizontal: 10,
                            borderRadius: 8,
                            borderWidth: 1.5,
                            borderColor: fitCopyMode === 'replace' ? '#DC2626' : '#CBD5E1',
                            backgroundColor: fitCopyMode === 'replace' ? '#FEE2E2' : '#F8FAFC',
                            alignItems: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: fitCopyMode === 'replace' ? '#991B1B' : '#475569' }}>
                            🔄 Sostituisci gli attuali
                          </Text>
                        </TouchableOpacity>
                      </View>

                      {wouldExceedAppend ? (
                        <View style={{ backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FCA5A5', borderRadius: 8, padding: 8, marginBottom: 10 }}>
                          <Text style={{ fontSize: 11.5, fontWeight: 'bold', color: '#B91C1C' }}>
                            ⚠️ Hai già {existingCount} allenamenti e ne hai selezionati {fitCopySelectedIdxs.length} (massimo 10). Deseleziona qualcosa o scegli «Sostituisci gli attuali».
                          </Text>
                        </View>
                      ) : null}

                      <TouchableOpacity
                        disabled={fitCopySelectedIdxs.length === 0 || wouldExceedAppend}
                        onPress={handleConfirmFitCopy}
                        style={{
                          backgroundColor: fitCopySelectedIdxs.length === 0 || wouldExceedAppend ? '#CBD5E1' : '#1D4ED8',
                          paddingVertical: 11,
                          borderRadius: 9,
                          alignItems: 'center',
                        }}
                      >
                        <Text style={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: 13 }}>
                          {fitCopyMode === 'replace'
                            ? `📥 Sostituisci con ${fitCopySelectedIdxs.length} allenamenti`
                            : `📥 Aggiungi ${fitCopySelectedIdxs.length} allenamenti`}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </ScrollView>
              );
            })()}
          </View>
        </View>
      </Modal>
  );
}
