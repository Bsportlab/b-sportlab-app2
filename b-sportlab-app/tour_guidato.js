import React, { useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, Modal, ScrollView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { s, LIME, LIME_DARK, LIME_TEXT } from './stile';

export const TOUR_STORAGE_KEY = '@bsportlab_tour_completed_v1';

export function getTourStorageKey(codice) {
  const clean = String(codice || '').trim().toUpperCase();
  return clean ? `${TOUR_STORAGE_KEY}_${clean}` : TOUR_STORAGE_KEY;
}

export function TourGuidatoModal({ visible, onClose, paziente, onNeverShowAgain, lang = 'it' }) {
  const [step, setStep] = useState(0);
  const [dontShowAgain, setDontShowAgain] = useState(true);

  // Riconoscimento lingua: prop diretta oppure da configurazione paziente
  const activeLang = lang || paziente?.piano_dati?.lingua || paziente?.lingua || 'it';
  const isFr = activeLang === 'fr';
  const isEn = activeLang === 'en';
  const isDe = activeLang === 'de';

  const hasAntropo = Boolean(
    (paziente?.visite_antropometriche && paziente.visite_antropometriche.length > 0) ||
    paziente?.ha_antropometria === true
  );

  // Costruzione dinamica delle slide in base al piano, profilo e lingua del paziente
  const slides = useMemo(() => {
    const list = [];
    const nome = (paziente?.anagrafica?.nome || paziente?.nome || '').trim();

    // ─── SLIDE 1: BENVENUTO / BIENVENUE / WELCOME / WILLKOMMEN ───
    if (isDe) {
      list.push({
        id: 'welcome',
        icon: '👋',
        title: nome ? `Hallo ${nome}, willkommen bei B-sportlab!` : 'Willkommen bei B-sportlab!',
        subtitle: nome ? 'Dein maßgeschneiderter Ernährungs- und Sportplan.' : 'Dein persönliches Ernährungs- und Sport-Ökosystem.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13.5, color: '#334155', lineHeight: 19 }}>
              Diese App wurde von <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>Dr. Federico Baldassarre</Text> entwickelt, um dir ein präzises, wissenschaftliches und flexibles Tool für Gesundheit, Körperrekomposition und Leistung zu bieten.
            </Text>
            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 10 }}>
              <Text style={{ fontSize: 12.5, color: '#166534', fontWeight: '600' }}>
                💡 Volle Flexibilität: Deine Mahlzeiten sind kein starres Korsett, sondern lassen sich unkompliziert an deinen Alltag anpassen.
              </Text>
            </View>
          </View>
        ),
      });
    } else if (isFr) {
      list.push({
        id: 'welcome',
        icon: '👋',
        title: nome ? `Bonjour ${nome}, bienvenue sur B-sportlab !` : 'Bienvenue sur B-sportlab !',
        subtitle: nome ? 'Voici votre écosystème nutritionnel et sportif sur mesure.' : 'Votre écosystème nutritionnel et sportif personnalisé.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13.5, color: '#334155', lineHeight: 19 }}>
              Cette application a été conçue par le <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>Dr Federico Baldassarre</Text> pour vous offrir un outil complet, scientifique et flexible afin d'atteindre vos objectifs de santé, de recomposition corporelle et de performance.
            </Text>
            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 10 }}>
              <Text style={{ fontSize: 12.5, color: '#166534', fontWeight: '600' }}>
                💡 Flexibilité totale : vos repas ne sont pas une contrainte rigide, mais un parcours sur mesure adaptable à votre emploi du temps et à vos préférences quotidiennes.
              </Text>
            </View>
          </View>
        ),
      });
    } else if (isEn) {
      list.push({
        id: 'welcome',
        icon: '👋',
        title: nome ? `Hi ${nome}, welcome to B-sportlab!` : 'Welcome to B-sportlab!',
        subtitle: nome ? 'Here is your tailored nutritional and athletic ecosystem.' : 'Your personalized nutritional and athletic ecosystem.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13.5, color: '#334155', lineHeight: 19 }}>
              This app was created by <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>Dr. Federico Baldassarre</Text> to give you a complete, scientific, and flexible tool to achieve your health, body recomposition, and performance goals.
            </Text>
            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 10 }}>
              <Text style={{ fontSize: 12.5, color: '#166534', fontWeight: '600' }}>
                💡 Total flexibility: meals are not a rigid cage, but a tailored path adaptable to your daily schedule and preferences.
              </Text>
            </View>
          </View>
        ),
      });
    } else {
      list.push({
        id: 'welcome',
        icon: '👋',
        title: nome ? `Ciao ${nome}, benvenuto in B-sportlab!` : 'Benvenuto in B-sportlab!',
        subtitle: nome ? 'Ecco il tuo ecosistema nutrizionale e atletico su misura.' : 'Il tuo ecosistema nutrizionale e atletico personalizzato.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13.5, color: '#334155', lineHeight: 19 }}>
              Questa applicazione è stata creata dal <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>Dott. Federico Baldassarre</Text> per darti uno strumento completo, scientifico e flessibile per raggiungere i tuoi obiettivi di salute, ricomposizione corporea e performance.
            </Text>
            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 10 }}>
              <Text style={{ fontSize: 12.5, color: '#166534', fontWeight: '600' }}>
                💡 Flessibilità totale: i pasti non sono una gabbia rigida, ma un percorso su misura adattabile ai tuoi impegni e preferenze quotidiane.
              </Text>
            </View>
          </View>
        ),
      });
    }

    // ─── SLIDE 2: MODALITÀ DEL PIANO / MODES DE REPAS / MEAL MODES / MAHLZEIT-MODI ───
    if (isDe) {
      list.push({
        id: 'modes',
        icon: '🍽️',
        title: 'So steuerst du deine Mahlzeiten',
        subtitle: 'Wähle den Modus, der heute am besten zu dir passt.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#475569', lineHeight: 18 }}>
              Im Tab <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>🥗 Dein Plan</Text> stehen dir 3 praktische Modi zur Verfügung:
            </Text>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>1. 🍽️ Teller-Baukasten</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Maximale Schnelligkeit: Wähle deine bevorzugten Kohlenhydrate, Proteine und Fette inklusive Roh-/Gar-Gewicht.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>2. 📖 Freies Tagebuch (Makro-Tracker)</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Volle Freiheit beim Zusammenstellen deiner Mahlzeiten – mit Live-Anzeige deiner verbleibenden Makros.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>3. 🥗 Rezeptbuch</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Ausgewogene Gerichte, exakt aufs Gramm genau an deinen Bedarf angepasst.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>
                🔄 Alle 3 Modi arbeiten automatisch zusammen!
              </Text>
              <Text style={{ fontSize: 11.5, color: '#15803D', marginTop: 2, lineHeight: 16 }}>
                Du kannst sie am selben Tag frei mischen (z.B. Frühstück im Teller-Baukasten, Mittagessen aus dem Rezeptbuch mit „Gegessen“ und Abendessen im Freien Tagebuch). Alles wird automatisch abgezogen und aufeinander abgestimmt.
              </Text>
            </View>
          </View>
        ),
      });
    } else if (isFr) {
      list.push({
        id: 'modes',
        icon: '🍽️',
        title: 'Comment Gérer Vos Repas',
        subtitle: 'Choisissez le mode le plus pratique pour votre journée.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#475569', lineHeight: 18 }}>
              Dans l'onglet <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>🥗 Votre Plan</Text>, vous avez 3 modes pratiques à disposition :
            </Text>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>1. 🍽️ Composer une Assiette Simple</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Rapidité maximale : choisissez vos glucides, protéines et lipides préférés avec grammages calculés cru/cuit.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>2. 📖 Journal Libre (Macro-Tracker)</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Liberté totale de composer vos repas en pesant vos aliments, avec suivi en temps réel des macros restantes.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>3. 🥗 Livre de Recettes</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Plats équilibrés prêts à l'emploi avec ingrédients pesés au gramme exact pour vos besoins.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>
                🔄 Les 3 modes sont synchronisés entre eux !
              </Text>
              <Text style={{ fontSize: 11.5, color: '#15803D', marginTop: 2, lineHeight: 16 }}>
                Vous pouvez les combiner dans la même journée (ex. petit-déjeuner en Assiette, déjeuner avec une Recette marquée « Mangée », dîner dans le Journal Libre) : tout se met à jour et se déduit automatiquement.
              </Text>
            </View>
          </View>
        ),
      });
    } else if (isEn) {
      list.push({
        id: 'modes',
        icon: '🍽️',
        title: 'How to Manage Your Meals',
        subtitle: 'Choose the most convenient mode for your day.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#475569', lineHeight: 18 }}>
              In the <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>🥗 Your Plan</Text> tab you have 3 practical modes:
            </Text>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>1. 🍽️ Build a Simple Plate</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Maximum speed: pick your preferred carbs, proteins, and fats with weights pre-calculated raw/cooked.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>2. 📖 Free Diary (Macro-Tracker)</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Freedom to assemble meals weighing foods freely, with real-time indicators of remaining macros.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>3. 🥗 Recipes Book</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Balanced ready dishes with ingredients portioned to the exact gram for your needs.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>
                🔄 All 3 modes stay automatically in sync!
              </Text>
              <Text style={{ fontSize: 11.5, color: '#15803D', marginTop: 2, lineHeight: 16 }}>
                Mix them freely in the same day (e.g., breakfast in Simple Plate, lunch from Recipes marked "Eaten", dinner in Free Diary): remaining macros and portions automatically update everywhere.
              </Text>
            </View>
          </View>
        ),
      });
    } else {
      list.push({
        id: 'modes',
        icon: '🍽️',
        title: 'Come Gestire i Tuoi Pasti',
        subtitle: 'Scegli la modalità più comoda per la tua giornata.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#475569', lineHeight: 18 }}>
              Nel tab <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>🥗 Il Tuo Piano</Text> hai a disposizione 3 modalità pratiche:
            </Text>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>1. 🍽️ Componi Piatto Semplice</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Massima rapidità: scegli la tua fonte di carboidrati, proteine e grassi preferita con i pesi già calcolati a crudo/cotto.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>2. 📖 Diario Libero (Macro-Tracker)</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Libertà di comporre il pasto pesando a piacere gli alimenti, con indicatore real-time dei macronutrienti rimanenti.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>3. 🥗 Ricettario Personalizzato</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Piatti pronti bilanciati con ingredienti dosati al grammo esatto per il tuo fabbisogno.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>
                🔄 Puoi usarle insieme nella stessa giornata!
              </Text>
              <Text style={{ fontSize: 11.5, color: '#15803D', marginTop: 2, lineHeight: 16 }}>
                Non devi scegliere un solo metodo: puoi fare colazione con Componi Piatto, pranzo dal Ricettario (toccando «Ho mangiato questa ricetta») e cena nel Diario Libero. Tutto si sincronizza in automatico scalando calorie e grammi rimanenti.
              </Text>
            </View>
          </View>
        ),
      });
    }

    // ─── SLIDE 2A: COME FUNZIONA COMPONI PIATTO ───
    if (isDe) {
      list.push({
        id: 'componi_piatto',
        icon: '🍽️',
        title: '1. So funktioniert der Teller-Baukasten',
        subtitle: 'Wähle einfache Zutaten – die perfekte Grammzahl berechnet sich automatisch.',
        body: (
          <View style={{ gap: 8 }}>
            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>1️⃣ Aus jeder Gruppe wählen</Text>
              <Text style={{ fontSize: 11, color: '#475569', marginTop: 2, lineHeight: 15 }}>
                Tippe je 1 Kohlenhydrat-, Eiweiß- und Fettquelle an (mit Roh- und Gargewicht). Bei 2 Quellen (z.B. Reis + Brot) teilt die App automatisch passend auf.
              </Text>
            </View>
            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>2️⃣ Fertiger Teller & Mahlzeit überspringen</Text>
              <Text style={{ fontSize: 11, color: '#15803D', marginTop: 2, lineHeight: 15 }}>
                Unten erscheint „Dein fertiger Teller“ zum Abwiegen. Wenn du eine Mahlzeit auslässt, tippe „Mahlzeit überspringen“ – die Kalorien werden automatisch auf die nächsten Mahlzeiten verteilt!
              </Text>
            </View>
          </View>
        ),
      });
    } else if (isFr) {
      list.push({
        id: 'componi_piatto',
        icon: '🍽️',
        title: '1. Comment Fonctionne Composer une Assiette',
        subtitle: 'Choisissez des ingrédients simples avec grammages automatiques.',
        body: (
          <View style={{ gap: 8 }}>
            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>1️⃣ Cochez 1 aliment par catégorie</Text>
              <Text style={{ fontSize: 11, color: '#475569', marginTop: 2, lineHeight: 15 }}>
                Sélectionnez vos glucides, protéines et bons lipides (poids cru et cuit affichés). Si vous choisissez 2 sources, les quantités se rééquilibrent toutes seules.
              </Text>
            </View>
            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>2️⃣ Assiette prête & repas sauté</Text>
              <Text style={{ fontSize: 11, color: '#15803D', marginTop: 2, lineHeight: 15 }}>
                Le résumé « Votre assiette prête » vous indique exactement quoi peser. Si vous sautez une collation, touchez « Je saute ce repas » pour reporter ses kcal sur les repas suivants.
              </Text>
            </View>
          </View>
        ),
      });
    } else if (isEn) {
      list.push({
        id: 'componi_piatto',
        icon: '🍽️',
        title: '1. How Simple Plate Works',
        subtitle: 'Pick simple foods and let the app balance every gram for you.',
        body: (
          <View style={{ gap: 8 }}>
            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>1️⃣ Check 1 food per category</Text>
              <Text style={{ fontSize: 11, color: '#475569', marginTop: 2, lineHeight: 15 }}>
                Pick carbs, proteins, and healthy fats (raw + cooked weights included). Select 2 sources of carbs or protein and portions split automatically!
              </Text>
            </View>
            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>2️⃣ Ready Plate & Skip Meal Recovery</Text>
              <Text style={{ fontSize: 11, color: '#15803D', marginTop: 2, lineHeight: 15 }}>
                See "Your ready plate" at the bottom with exact grams. Need to skip a snack? Tap "Skip this meal" to move its calories to the next meals without losing macros.
              </Text>
            </View>
          </View>
        ),
      });
    } else {
      list.push({
        id: 'componi_piatto',
        icon: '🍽️',
        title: '1. Come Funziona Componi Piatto',
        subtitle: 'Scegli ingredienti semplici: l’app calcola e bilancia ogni grammo.',
        body: (
          <View style={{ gap: 8 }}>
            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>1️⃣ Spunta 1 alimento per categoria</Text>
              <Text style={{ fontSize: 11, color: '#475569', marginTop: 2, lineHeight: 15 }}>
                Scegli carboidrati, proteine e grassi (con peso a crudo e da cotto). Puoi selezionare anche 2 fonti insieme: le grammature si dividono e ricalcolano in automatico!
              </Text>
            </View>
            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>2️⃣ Piatto pronto e recupero pasti saltati</Text>
              <Text style={{ fontSize: 11, color: '#15803D', marginTop: 2, lineHeight: 15 }}>
                In fondo trovi «Il tuo piatto pronto» con tutto ciò che devi pesare. Se salti uno spuntino, tocca «Salto questo pasto» per spostare in automatico le calorie negli altri pasti!
              </Text>
            </View>
          </View>
        ),
      });
    }

    // ─── SLIDE 2B: COME FUNZIONA IL DIARIO LIBERO / JOURNAL LIBRE / FREIES TAGEBUCH ───
    if (isDe) {
      list.push({
        id: 'diario_libero',
        icon: '📖',
        title: 'So funktioniert das Freie Tagebuch',
        subtitle: 'Maximale Flexibilität – klassisch, per eigenem Lebensmittel oder optional mit KI.',
        body: (
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 12.5, color: '#475569', lineHeight: 17 }}>
              Wenn du auswärts isst, selbst kochst oder flexibel planst, nutze das <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>Freie Tagebuch</Text>:
            </Text>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>1️⃣ Suchen, eigene Produkte & Vortag wiederholen</Text>
              <Text style={{ fontSize: 11, color: '#475569', marginTop: 2, lineHeight: 15 }}>
                Tippe auf „+ Hinzufügen“, suche in deiner Sprache, speichere eigene Produkte (/100g) wie Riegel oder Kuchen oder nutze „Vortag wiederholen“.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>2️⃣ Roh-/Gar-Gewicht & Live-Tagesziel</Text>
              <Text style={{ fontSize: 11, color: '#475569', marginTop: 2, lineHeight: 15 }}>
                Wechsle bei Bedarf zwischen Rohgewicht und Gegart – die dunkle Leiste oben zeigt live deine verbleibenden Kalorien und Makros.
              </Text>
            </View>

            <View style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#93C5FD', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1D4ED8' }}>📷 Foto & 🎙️ Spracheingabe (optional im Freien Tagebuch)</Text>
              <Text style={{ fontSize: 11, color: '#1E3A8A', marginTop: 2, lineHeight: 15 }}>
                Sofern von deinem Berater aktiviert, kannst du deinen Teller fotografieren oder die Mahlzeit auf DE/IT/EN/FR einsprechen.{'\n'}
                ⚠️ Wichtig: Foto-Schätzungen können um ±20–35 % abweichen und sehen kein verstecktes Öl/Soßen – vor dem Speichern immer Grammzahl prüfen!
              </Text>
            </View>

            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 11.5, color: '#166534', fontWeight: 'bold' }}>
                💡 Goldene Regel von Dr. Baldassarre:
              </Text>
              <Text style={{ fontSize: 11, color: '#14532D', marginTop: 2, lineHeight: 15 }}>
                Perfektion auf das letzte Gramm ist nicht nötig! Achte am Tagesende auf gute Gesamtnäherung – mit Priorität auf Eiweiß und Gemüse.
              </Text>
            </View>
          </View>
        ),
      });
    } else if (isFr) {
      list.push({
        id: 'diario_libero',
        icon: '📖',
        title: 'Comment Fonctionne le Journal Libre',
        subtitle: 'Flexibilité maximale : saisie manuelle, produits perso ou IA en option.',
        body: (
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 12.5, color: '#475569', lineHeight: 17 }}>
              Au restaurant, en déplacement ou quand vous cuisinez librement, utilisez le <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>Journal Libre</Text> :
            </Text>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>1️⃣ Rechercher, créer un aliment ou répéter la veille</Text>
              <Text style={{ fontSize: 11, color: '#475569', marginTop: 2, lineHeight: 15 }}>
                Touchez « + Ajouter aliment », cherchez dans votre langue, enregistrez vos produits personnels (/100g) ou touchez « Répéter jour préc. ».
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>2️⃣ Poids Cru/Cuit & barre d'objectifs en direct</Text>
              <Text style={{ fontSize: 11, color: '#475569', marginTop: 2, lineHeight: 15 }}>
                Basculez entre cru et cuit si nécessaire : la barre en haut indique en temps réel vos kcal et macros restantes.
              </Text>
            </View>

            <View style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#93C5FD', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1D4ED8' }}>📷 Photo & 🎙️ Dictée IA (fonction optionnelle)</Text>
              <Text style={{ fontSize: 11, color: '#1E3A8A', marginTop: 2, lineHeight: 15 }}>
                Si votre nutritionniste l’a activée, photographiez votre assiette ou dictez/écrivez votre repas en IT/EN/FR/DE.{'\n'}
                ⚠️ Rappel : l’estimation visuelle varie de ±20 à 35 % et ne voit pas l’huile ni les sauces cachées — vérifiez toujours les grammes avant de valider !
              </Text>
            </View>

            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 11.5, color: '#166534', fontWeight: 'bold' }}>
                💡 Règle d'or du Dr Baldassarre :
              </Text>
              <Text style={{ fontSize: 11, color: '#14532D', marginTop: 2, lineHeight: 15 }}>
                La perfection obsessionnelle au gramme près n'est pas nécessaire ! Visez à vous rapprocher de vos cibles en priorisant protéines et légumes.
              </Text>
            </View>
          </View>
        ),
      });
    } else if (isEn) {
      list.push({
        id: 'diario_libero',
        icon: '📖',
        title: 'How the Free Diary Works',
        subtitle: 'Maximum flexibility: search, custom foods, or optional AI photo/voice.',
        body: (
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 12.5, color: '#475569', lineHeight: 17 }}>
              When dining out, traveling, or cooking freely, use the <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>Free Diary</Text>:
            </Text>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>1️⃣ Search, save personal foods, or repeat yesterday</Text>
              <Text style={{ fontSize: 11, color: '#475569', marginTop: 2, lineHeight: 15 }}>
                Tap "+ Add food", search in your language, save your own packaged items (per 100g), or one-tap "Repeat prev. day".
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>2️⃣ Raw/Cooked weight & live target bar</Text>
              <Text style={{ fontSize: 11, color: '#475569', marginTop: 2, lineHeight: 15 }}>
                Toggle raw vs cooked whenever needed: the top dark bar updates remaining kcal and macros in real time.
              </Text>
            </View>

            <View style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#93C5FD', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1D4ED8' }}>📷 Photo & 🎙️ Voice AI (optional Free Diary feature)</Text>
              <Text style={{ fontSize: 11, color: '#1E3A8A', marginTop: 2, lineHeight: 15 }}>
                When enabled by your nutritionist, snap a dish photo or speak/type your meal in IT/EN/FR/DE.{'\n'}
                ⚠️ Note: photo estimates vary by ±20–35% and cannot see hidden oil, butter, or sauces — always check and adjust grams before saving!
              </Text>
            </View>

            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 11.5, color: '#166534', fontWeight: 'bold' }}>
                💡 Dr. Baldassarre's Rule:
              </Text>
              <Text style={{ fontSize: 11, color: '#14532D', marginTop: 2, lineHeight: 15 }}>
                Maniacal gram-perfection is not needed! Aim to get close to daily targets, prioritizing protein intake and vegetables.
              </Text>
            </View>
          </View>
        ),
      });
    } else {
      list.push({
        id: 'diario_libero',
        icon: '📖',
        title: 'Come Funziona il Diario Libero',
        subtitle: 'Massima flessibilità: ricerca rapida, alimenti tuoi e foto/voce AI opzionale.',
        body: (
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 12.5, color: '#475569', lineHeight: 17 }}>
              Se mangi fuori casa, cucini a piacere o viaggi, usa il <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>Diario Libero</Text>:
            </Text>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>1️⃣ Cerca, crea alimenti personali o ripeti ieri</Text>
              <Text style={{ fontSize: 11, color: '#475569', marginTop: 2, lineHeight: 15 }}>
                Tocca "+ Aggiungi cibo", cerca nel catalogo CREA, salva i tuoi prodotti (/100g) come barrette o gel, oppure usa "Ripeti giorno prec.".
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>2️⃣ Peso crudo/cotto e barra target live</Text>
              <Text style={{ fontSize: 11, color: '#475569', marginTop: 2, lineHeight: 15 }}>
                Scegli peso a crudo o da cotto e controlla la barra in alto: si aggiorna in tempo reale con kcal e macro rimanenti.
              </Text>
            </View>

            <View style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#93C5FD', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1D4ED8' }}>📷 Foto piatto & 🎙️ Detta pasto AI (funzione opzionale)</Text>
              <Text style={{ fontSize: 11, color: '#1E3A8A', marginTop: 2, lineHeight: 15 }}>
                Se abilitata dal nutrizionista sul tuo profilo, puoi fotografare il piatto o dettare a voce/testo cosa hai mangiato in IT/EN/FR/DE.{'\n'}
                ⚠️ Attenzione: la foto offre una stima (±20–35%) e non vede condimenti nascosti (olio, burro, salse) — verifica e regola sempre i grammi prima di aggiungere!
              </Text>
            </View>

            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 11.5, color: '#166534', fontWeight: 'bold' }}>
                💡 Regola del Dott. Baldassarre:
              </Text>
              <Text style={{ fontSize: 11, color: '#14532D', marginTop: 2, lineHeight: 15 }}>
                Non serve la perfezione maniacale al grammo! Punta ad avvicinarti ai target a fine giornata, dando sempre priorità a proteine e verdure.
              </Text>
            </View>
          </View>
        ),
      });
    }

    // ─── SLIDE 2C: COME FUNZIONA IL RICETTARIO ───
    if (isDe) {
      list.push({
        id: 'ricettario',
        icon: '🥗',
        title: '3. So funktioniert das Rezeptbuch',
        subtitle: '5 passende Rezepte auf Knopfdruck – exakt auf dich berechnet.',
        body: (
          <View style={{ gap: 8 }}>
            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>1️⃣ Vorrats-Suche, Süß/Herzhaft & Zeitfilter</Text>
              <Text style={{ fontSize: 11, color: '#475569', marginTop: 2, lineHeight: 15 }}>
                Wähle Zubereitungszeit, Süß/Herzhaft oder tippe ein, was du im Kühlschrank hast – die 5 besten Rezepte aktualisieren sich sofort automatisch. (Optional erstellt KI ein eigenes Rezept aus deinen Zutaten.)
              </Text>
            </View>
            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>2️⃣ Als „Gegessen“ markieren oder Wochenplan füllen</Text>
              <Text style={{ fontSize: 11, color: '#15803D', marginTop: 2, lineHeight: 15 }}>
                Tippe „Dieses Rezept gegessen“, um es direkt ins Tagebuch & den Teller zu übernehmen – oder füge es für deine Einkaufsliste zum Wochenplan hinzu!
              </Text>
            </View>
          </View>
        ),
      });
    } else if (isFr) {
      list.push({
        id: 'ricettario',
        icon: '🥗',
        title: '3. Comment Fonctionne le Livre de Recettes',
        subtitle: '5 idées équilibrées calculées au gramme pour votre repas.',
        body: (
          <View style={{ gap: 8 }}>
            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>1️⃣ Temps, Sucré/Salé & Placard en direct</Text>
              <Text style={{ fontSize: 11, color: '#475569', marginTop: 2, lineHeight: 15 }}>
                Choisissez votre temps disponible, Sucré ou Salé, ou écrivez ce que vous avez dans le frigo : les 5 recettes se mettent à jour automatiquement (avec création de recette IA si activée).
              </Text>
            </View>
            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>2️⃣ « J’ai mangé » ou Menu de la semaine</Text>
              <Text style={{ fontSize: 11, color: '#15803D', marginTop: 2, lineHeight: 15 }}>
                Touchez « J’ai mangé cette recette » pour la synchroniser avec votre Journal et Assiette, ou ajoutez-la au Menu de la Semaine pour générer la liste de courses !
              </Text>
            </View>
          </View>
        ),
      });
    } else if (isEn) {
      list.push({
        id: 'ricettario',
        icon: '🥗',
        title: '3. How the Recipes Book Works',
        subtitle: '5 balanced meal ideas automatically scaled to your targets.',
        body: (
          <View style={{ gap: 8 }}>
            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>1️⃣ Time, Sweet/Savory & Instant Pantry Filter</Text>
              <Text style={{ fontSize: 11, color: '#475569', marginTop: 2, lineHeight: 15 }}>
                Pick prep time, Sweet/Savory, or type ingredients in your fridge — 5 tailored recipes refresh automatically (plus AI Fridge Recipe creator if enabled).
              </Text>
            </View>
            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>2️⃣ Log as Eaten or Plan Your Week</Text>
              <Text style={{ fontSize: 11, color: '#15803D', marginTop: 2, lineHeight: 15 }}>
                Tap "I ate this recipe" to sync it instantly with your Diary & Plate, or add it to your Weekly Menu to build your grocery list!
              </Text>
            </View>
          </View>
        ),
      });
    } else {
      list.push({
        id: 'ricettario',
        icon: '🥗',
        title: '3. Come Funziona il Ricettario',
        subtitle: '5 ricette pronte a scelta, già pesate sui tuoi obiettivi.',
        body: (
          <View style={{ gap: 8 }}>
            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#0F172A' }}>1️⃣ Tempo, Dolce/Salato & Dispensa automatica</Text>
              <Text style={{ fontSize: 11, color: '#475569', marginTop: 2, lineHeight: 15 }}>
                Scegli quanto tempo hai, Dolce o Salato, oppure scrivi cosa hai in frigo: le 5 ricette si aggiornano subito in automatico (più la Ricetta AI su misura con testo o foto frigo, se attiva).
              </Text>
            </View>
            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#166534' }}>2️⃣ Segna «Ho mangiato» o salva nella Spesa</Text>
              <Text style={{ fontSize: 11, color: '#15803D', marginTop: 2, lineHeight: 15 }}>
                Tocca «Ho mangiato questa ricetta» per sincronizzarla in Diario e Componi Piatto, oppure aggiungila a Menù Settimana per avere la lista della spesa!
              </Text>
            </View>
          </View>
        ),
      });
    }

    // ─── SLIDE 3: COMPOSIZIONE CORPOREA / COMPOSITION CORPORELLE / BODY COMPOSITION ───
    if (hasAntropo) {
      if (isDe) {
        list.push({
          id: 'antropo',
          icon: '📊',
          title: 'Deine Körperzusammensetzung',
          subtitle: 'Viel aussagekräftiger als nur die Zahl auf der Waage.',
          body: (
            <View style={{ gap: 10 }}>
              <Text style={{ fontSize: 13, color: '#334155', lineHeight: 19 }}>
                Dank deiner Messung mit Caliper und Knochenzange findest du unter <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>👤 Profil ➔ Körperzusammensetzung</Text>:
              </Text>

              <View style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 8, padding: 10 }}>
                <Text style={{ fontSize: 12.5, color: '#1E40AF', fontWeight: 'bold', marginBottom: 3 }}>
                  🥩 Klinisches 4-Kompartiment-Modell:
                </Text>
                <Text style={{ fontSize: 12, color: '#1E3A8A' }}>
                  • <Text style={{ fontWeight: 'bold' }}>Skelettmuskelmasse</Text> (kg und % der FFM){'\n'}
                  • <Text style={{ fontWeight: 'bold' }}>Fettmasse</Text> (essenziell, subkutan und viszeral){'\n'}
                  • <Text style={{ fontWeight: 'bold' }}>Knochenmasse</Text> und Konstitutionstyp{'\n'}
                  • <Text style={{ fontWeight: 'bold' }}>Körperwasser & Muskel-Grundumsatz</Text>
                </Text>
              </View>

              <Text style={{ fontSize: 12, color: '#64748B' }}>
                📄 Deinen kompletten Befund kannst du jederzeit als hochauflösendes PDF herunterladen oder ausdrucken.
              </Text>
            </View>
          ),
        });
      } else if (isFr) {
        list.push({
          id: 'antropo',
          icon: '📊',
          title: 'Votre Composition Corporelle',
          subtitle: 'Bien au-delà du simple chiffre sur la balance.',
          body: (
            <View style={{ gap: 10 }}>
              <Text style={{ fontSize: 13, color: '#334155', lineHeight: 19 }}>
                Grâce à votre consultation avec plicimètre et compas osseux, dans <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>👤 Profil ➔ Composition Corporelle</Text> vous pouvez consulter :
              </Text>

              <View style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 8, padding: 10 }}>
                <Text style={{ fontSize: 12.5, color: '#1E40AF', fontWeight: 'bold', marginBottom: 3 }}>
                  🥩 Modèle Clinique à 4 Compartiments :
                </Text>
                <Text style={{ fontSize: 12, color: '#1E3A8A' }}>
                  • <Text style={{ fontWeight: 'bold' }}>Masse Musculaire Squelettique</Text> (kg et % sur FFM){'\n'}
                  • <Text style={{ fontWeight: 'bold' }}>Masse Grasse</Text> (essentielle, sous-cutanée et viscérale){'\n'}
                  • <Text style={{ fontWeight: 'bold' }}>Tissu Osseux</Text> et Biotype{'\n'}
                  • <Text style={{ fontWeight: 'bold' }}>Eau Corporelle & Métabolisme Basal Musculaire</Text>
                </Text>
              </View>

              <Text style={{ fontSize: 12, color: '#64748B' }}>
                📄 Vous pouvez télécharger ou imprimer à tout moment votre compte-rendu clinique complet en PDF vectoriel haute définition.
              </Text>
            </View>
          ),
        });
      } else if (isEn) {
        list.push({
          id: 'antropo',
          icon: '📊',
          title: 'Your Body Composition',
          subtitle: 'Far beyond just a number on the scale.',
          body: (
            <View style={{ gap: 10 }}>
              <Text style={{ fontSize: 13, color: '#334155', lineHeight: 19 }}>
                Thanks to your specialist consultation with caliper and bone gauge, in <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>👤 Profile ➔ Body Composition</Text> you can view:
              </Text>

              <View style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 8, padding: 10 }}>
                <Text style={{ fontSize: 12.5, color: '#1E40AF', fontWeight: 'bold', marginBottom: 3 }}>
                  🥩 Clinical 4-Compartment Model:
                </Text>
                <Text style={{ fontSize: 12, color: '#1E3A8A' }}>
                  • <Text style={{ fontWeight: 'bold' }}>Skeletal Muscle Mass</Text> (kg and % of FFM){'\n'}
                  • <Text style={{ fontWeight: 'bold' }}>Fat Mass</Text> (essential, subcutaneous, and visceral){'\n'}
                  • <Text style={{ fontWeight: 'bold' }}>Bone Tissue</Text> and Biotype{'\n'}
                  • <Text style={{ fontWeight: 'bold' }}>Body Fluids & Muscle Basal Metabolism</Text>
                </Text>
              </View>

              <Text style={{ fontSize: 12, color: '#64748B' }}>
                📄 You can download or print your complete clinical report in high-definition vector PDF anytime.
              </Text>
            </View>
          ),
        });
      } else {
        list.push({
          id: 'antropo',
          icon: '📊',
          title: 'La Tua Composizione Corporea',
          subtitle: 'Oltre il semplice numero sulla bilancia.',
          body: (
            <View style={{ gap: 10 }}>
              <Text style={{ fontSize: 13, color: '#334155', lineHeight: 19 }}>
                Grazie alla visita specialistica con plicometro e calibro osseo, nella sezione <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>👤 Profilo ➔ Composizione Corporea</Text> puoi consultare:
              </Text>

              <View style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 8, padding: 10 }}>
                <Text style={{ fontSize: 12.5, color: '#1E40AF', fontWeight: 'bold', marginBottom: 3 }}>
                  🥩 Modello Clinico a 4 Compartimenti:
                </Text>
                <Text style={{ fontSize: 12, color: '#1E3A8A' }}>
                  • <Text style={{ fontWeight: 'bold' }}>Massa Muscolare Scheletrica</Text> (kg e % su FFM){'\n'}
                  • <Text style={{ fontWeight: 'bold' }}>Massa Grassa</Text> (essenziale, sottocutanea e viscerale){'\n'}
                  • <Text style={{ fontWeight: 'bold' }}>Tessuto Osseo</Text> e Biotipo{'\n'}
                  • <Text style={{ fontWeight: 'bold' }}>Liquidi & Metabolismo Basale Muscolare</Text>
                </Text>
              </View>

              <Text style={{ fontSize: 12, color: '#64748B' }}>
                📄 Puoi scaricare o stampare in ogni momento il tuo referto clinico completo in PDF vettoriale ad alta definizione.
              </Text>
            </View>
          ),
        });
      }
    }

    // ─── SLIDE 4: MENU SETTIMANA & SPESA / MENU HEBDO & COURSES ───
    if (isDe) {
      list.push({
        id: 'shop',
        icon: '📅',
        title: 'Wochenmenü & Einkaufsliste',
        subtitle: 'Vorausplanen spart Zeit und sorgt für Entspannung.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#334155', lineHeight: 19 }}>
              Im Tab <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>📅 Wochenmenü</Text> planst du deine Mahlzeiten bequem für Montag bis Sonntag vor.
            </Text>
            <View style={{ backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FCD34D', borderRadius: 8, padding: 10 }}>
              <Text style={{ fontSize: 12.5, color: '#92400E', fontWeight: 'bold', marginBottom: 2 }}>
                🛒 Intelligente Einkaufsliste:
              </Text>
              <Text style={{ fontSize: 12, color: '#78350F' }}>
                Alle benötigten Zutaten werden automatisch nach Supermarkt-Abteilungen sortiert und summiert – direkt abhakbereit beim Einkaufen!
              </Text>
            </View>
          </View>
        ),
      });
    } else if (isFr) {
      list.push({
        id: 'shop',
        icon: '📅',
        title: 'Menu Hebdo & Courses Faciles',
        subtitle: 'Organisez à l’avance pour gagner du temps et de la sérénité.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#334155', lineHeight: 19 }}>
              Dans l'onglet <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>📅 Menu Hebdo</Text>, pré-programmez vos repas pour les différents jours de la semaine (Lundi-Dimanche).
            </Text>
            <View style={{ backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FCD34D', borderRadius: 8, padding: 10 }}>
              <Text style={{ fontSize: 12.5, color: '#92400E', fontWeight: 'bold', marginBottom: 2 }}>
                🛒 Liste de Courses Intelligente :
              </Text>
              <Text style={{ fontSize: 12, color: '#78350F' }}>
                Touchez le bouton Courses pour regrouper automatiquement tous les ingrédients nécessaires par rayon, prêts à être cochés au supermarché !
              </Text>
            </View>
          </View>
        ),
      });
    } else if (isEn) {
      list.push({
        id: 'shop',
        icon: '📅',
        title: 'Weekly Menu & Easy Shopping',
        subtitle: 'Plan ahead to save time and reduce stress.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#334155', lineHeight: 19 }}>
              In the <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>📅 Weekly Menu</Text> tab, pre-set your meals for each day of the week (Monday-Sunday).
            </Text>
            <View style={{ backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FCD34D', borderRadius: 8, padding: 10 }}>
              <Text style={{ fontSize: 12.5, color: '#92400E', fontWeight: 'bold', marginBottom: 2 }}>
                🛒 Smart Shopping List:
              </Text>
              <Text style={{ fontSize: 12, color: '#78350F' }}>
                Tap the Shopping button to automatically aggregate all needed ingredients grouped by aisle, ready for the grocery store!
              </Text>
            </View>
          </View>
        ),
      });
    } else {
      list.push({
        id: 'shop',
        icon: '📅',
        title: 'Menù Settimana & Spesa Facile',
        subtitle: 'Organizza in anticipo per risparmiare tempo e stress.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#334155', lineHeight: 19 }}>
              Nel tab <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>📅 Menù Settimana</Text> puoi pre-impostare i tuoi pasti per i diversi giorni della settimana (Lunedì-Domenica).
            </Text>
            <View style={{ backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FCD34D', borderRadius: 8, padding: 10 }}>
              <Text style={{ fontSize: 12.5, color: '#92400E', fontWeight: 'bold', marginBottom: 2 }}>
                🛒 Lista della Spesa Intelligente:
              </Text>
              <Text style={{ fontSize: 12, color: '#78350F' }}>
                Tocca il pulsante Spesa per raggruppare automaticamente tutti gli ingredienti necessari divisi per reparto, pronti da spuntare al supermercato!
              </Text>
            </View>
          </View>
        ),
      });
    }

    // ─── SLIDE 5: CONSIGLI & LINEE GUIDA / GUIDE & CONSEILS / TIPS ───
    if (isDe) {
      list.push({
        id: 'tips',
        icon: '💡',
        title: 'Leitfaden & Tipps vom Berater',
        subtitle: 'Die wichtigsten Regeln für Gesundheit, Regeneration und Langlebigkeit.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#334155', lineHeight: 19 }}>
              Im Tab <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>💡 Tipps</Text> erwarten dich 13 wissenschaftlich fundierte Praxis-Kapitel:
            </Text>
            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10 }}>
              <Text style={{ fontSize: 12, color: '#334155', lineHeight: 18 }}>
                • Mikroplastik, zerkratzte Pfannen & sichere Aufbewahrung{'\n'}
                • Flüssigkeitszufuhr und warum <Text style={{ fontWeight: 'bold' }}>Jodsalz</Text> wichtig ist{'\n'}
                • Koffein: warum maximal 3 Tassen Kaffee pro Tag sinnvoll sind{'\n'}
                • Schlaf, Regenerationshormone und leichte Verdauung
              </Text>
            </View>
          </View>
        ),
      });
    } else if (isFr) {
      list.push({
        id: 'tips',
        icon: '💡',
        title: 'Guide & Conseils du Nutritionniste',
        subtitle: 'Les règles d’or pour la santé, la récupération et la longévité.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#334155', lineHeight: 19 }}>
              Dans l'onglet <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>💡 Conseils</Text>, découvrez 13 chapitres pratiques fondés sur la science :
            </Text>
            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10 }}>
              <Text style={{ fontSize: 12, color: '#334155', lineHeight: 18 }}>
                • Microplastiques, poêles abîmées et conservation saine{'\n'}
                • Hydratation et importance capitale du <Text style={{ fontWeight: 'bold' }}>Sel Iodé</Text>{'\n'}
                • Caféine : pourquoi se limiter à 3 cafés maximum par jour{'\n'}
                • Sommeil, hormones de récupération et digestion légère
              </Text>
            </View>
          </View>
        ),
      });
    } else if (isEn) {
      list.push({
        id: 'tips',
        icon: '💡',
        title: 'Nutritionist Guide & Tips',
        subtitle: 'Golden rules for health, recovery, and longevity.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#334155', lineHeight: 19 }}>
              In the <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>💡 Tips</Text> tab, find 13 practical science-backed chapters:
            </Text>
            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10 }}>
              <Text style={{ fontSize: 12, color: '#334155', lineHeight: 18 }}>
                • Microplastics, damaged pans, and safe food storage{'\n'}
                • Hydration and the importance of <Text style={{ fontWeight: 'bold' }}>Iodized Salt</Text>{'\n'}
                • Caffeine: why a maximum of 3 coffees per day{'\n'}
                • Sleep, recovery hormones, and bloating-free digestion
              </Text>
            </View>
          </View>
        ),
      });
    } else {
      list.push({
        id: 'tips',
        icon: '💡',
        title: 'Guida & Consigli del Nutrizionista',
        subtitle: 'Le regole d’oro per salute, recupero e longevità.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#334155', lineHeight: 19 }}>
              Nel tab <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>💡 Consigli</Text> trovi 13 capitoli pratici basati su evidenze scientifiche:
            </Text>
            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10 }}>
              <Text style={{ fontSize: 12, color: '#334155', lineHeight: 18 }}>
                • Microplastiche, padelle rovinate e conservazione sicura{'\n'}
                • Idratazione e l'importanza del <Text style={{ fontWeight: 'bold' }}>Sale Iodato</Text>{'\n'}
                • Caffeina: perché massimo 3 caffè al giorno{'\n'}
                • Sonno, ormoni del recupero e digestione senza gonfiore
              </Text>
            </View>
          </View>
        ),
      });
    }

    // ─── SLIDE 6: PROFILO, PESO E SALVATAGGIO / PROFIL / PROFILE / PROFIL ───
    if (isDe) {
      list.push({
        id: 'profile',
        icon: '👤',
        title: 'Profil, Sprache & PDF',
        subtitle: 'Deine persönliche Schaltzentrale.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#334155', lineHeight: 19 }}>
              Im Tab <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>👤 Profil</Text> kannst du:
            </Text>
            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10 }}>
              <Text style={{ fontSize: 12, color: '#334155', lineHeight: 18 }}>
                • Jederzeit zwischen <Text style={{ fontWeight: 'bold' }}>IT / EN / FR / DE</Text> wechseln (deine Mahlzeiten bleiben erhalten){'\n'}
                • Regelmäßig dein Gewicht im <Text style={{ fontWeight: 'bold' }}>Gewichtstagebuch</Text> erfassen{'\n'}
                • Unverträglichkeiten oder Vorlieben in den <Text style={{ fontWeight: 'bold' }}>Filtern</Text> festlegen{'\n'}
                • Deinen kompletten Plan & Befund als druckbares <Text style={{ fontWeight: 'bold' }}>PDF</Text> speichern
              </Text>
            </View>
          </View>
        ),
      });
    } else if (isFr) {
      list.push({
        id: 'profile',
        icon: '👤',
        title: 'Profil, Langue & PDF',
        subtitle: 'Votre centre de contrôle personnel.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#334155', lineHeight: 19 }}>
              Dans l'onglet <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>👤 Profil</Text>, vous pouvez :
            </Text>
            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10 }}>
              <Text style={{ fontSize: 12, color: '#334155', lineHeight: 18 }}>
                • Changer de langue (<Text style={{ fontWeight: 'bold' }}>IT / EN / FR / DE</Text>) sans perdre vos repas enregistrés{'\n'}
                • Suivre votre poids dans le <Text style={{ fontWeight: 'bold' }}>Suivi du Poids</Text>{'\n'}
                • Régler vos intolérances et favoris dans les <Text style={{ fontWeight: 'bold' }}>Filtres</Text>{'\n'}
                • Télécharger votre plan complet en <Text style={{ fontWeight: 'bold' }}>PDF imprimable</Text>
              </Text>
            </View>
          </View>
        ),
      });
    } else if (isEn) {
      list.push({
        id: 'profile',
        icon: '👤',
        title: 'Profile, Language & PDF',
        subtitle: 'Your personal control dashboard.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#334155', lineHeight: 19 }}>
              In the <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>👤 Profile</Text> tab, you can:
            </Text>
            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10 }}>
              <Text style={{ fontSize: 12, color: '#334155', lineHeight: 18 }}>
                • Switch between <Text style={{ fontWeight: 'bold' }}>IT / EN / FR / DE</Text> anytime without losing saved meals{'\n'}
                • Regularly log your weight in the <Text style={{ fontWeight: 'bold' }}>Weight Log</Text>{'\n'}
                • Manage intolerances and heart-saved <Text style={{ fontWeight: 'bold' }}>Favorites</Text>{'\n'}
                • Download your full plan & report in <Text style={{ fontWeight: 'bold' }}>printable PDF</Text>
              </Text>
            </View>
          </View>
        ),
      });
    } else {
      list.push({
        id: 'profile',
        icon: '👤',
        title: 'Profilo, Lingua & PDF',
        subtitle: 'Il tuo centro di controllo personale.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#334155', lineHeight: 19 }}>
              Nel tab <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>👤 Profilo</Text> puoi:
            </Text>
            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10 }}>
              <Text style={{ fontSize: 12, color: '#334155', lineHeight: 18 }}>
                • Cambiare lingua tra <Text style={{ fontWeight: 'bold' }}>IT / EN / FR / DE</Text> senza perdere i pasti salvati{'\n'}
                • Registrare periodicamente il peso nel <Text style={{ fontWeight: 'bold' }}>Diario Peso</Text>{'\n'}
                • Gestire intolleranze nei <Text style={{ fontWeight: 'bold' }}>Filtri</Text> e ricette <Text style={{ fontWeight: 'bold' }}>Preferite</Text>{'\n'}
                • Scaricare scheda e referto completi in <Text style={{ fontWeight: 'bold' }}>PDF stampabile</Text>
              </Text>
            </View>
          </View>
        ),
      });
    }

    return list;
  }, [hasAntropo, isFr, isEn, isDe, paziente]);

  const curSlide = slides[step] || slides[0];
  const isLast = step === slides.length - 1;

  const handleFinish = async () => {
    if (dontShowAgain) {
      try {
        await AsyncStorage.setItem(getTourStorageKey(paziente?.codice), 'true');
        onNeverShowAgain?.();
      } catch (e) {
        console.warn('Errore salvataggio tour:', e);
      }
    }
    onClose();
  };

  const headerLbl = isDe
    ? `INTERAKTIVE TOUR (${step + 1}/${slides.length})`
    : isFr
    ? `VISITE GUIDÉE (${step + 1}/${slides.length})`
    : isEn
    ? `INTERACTIVE TOUR (${step + 1}/${slides.length})`
    : `GUIDA INTERATTIVA (${step + 1}/${slides.length})`;

  const skipLbl = isDe ? '✕ Überspringen' : isFr ? '✕ Passer' : isEn ? '✕ Skip' : '✕ Salta';
  const dontShowLbl = isDe
    ? 'Beim Start nicht mehr anzeigen'
    : isFr
    ? 'Ne plus afficher au démarrage'
    : isEn
    ? "Don't show again on startup"
    : "Non mostrare più all'avvio";
  const backLbl = isDe ? '← Zurück' : isFr ? '← Précédent' : isEn ? '← Back' : '← Indietro';
  const nextLbl = isDe ? 'Weiter →' : isFr ? 'Suivant →' : isEn ? 'Next →' : 'Avanti →';
  const finishLbl = isDe ? 'Jetzt starten 🚀' : isFr ? 'Commencer 🚀' : isEn ? 'Get Started 🚀' : 'Inizia Subito 🚀';

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleFinish}>
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(15, 23, 42, 0.75)',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 16,
        }}
      >
        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 16,
            padding: 20,
            width: '100%',
            maxWidth: 480,
            maxHeight: '90%',
            borderWidth: 1,
            borderColor: '#CBD5E1',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.25,
            shadowRadius: 16,
            elevation: 10,
          }}
        >
          {/* Header con Tasto Salta */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ fontSize: 11, fontWeight: 'bold', color: LIME_DARK, letterSpacing: 1 }}>
                {headerLbl}
              </Text>
            </View>
            <TouchableOpacity onPress={handleFinish} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={{ fontSize: 13, color: '#94A3B8', fontWeight: 'bold' }}>{skipLbl}</Text>
            </TouchableOpacity>
          </View>

          {/* Icona & Titolo */}
          <View style={{ alignItems: 'center', marginBottom: 12 }}>
            <View
              style={{
                width: 60,
                height: 60,
                borderRadius: 30,
                backgroundColor: '#F7FEE7',
                borderWidth: 2,
                borderColor: LIME_DARK,
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 10,
              }}
            >
              <Text style={{ fontSize: 30 }}>{curSlide.icon}</Text>
            </View>
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#0F172A', textAlign: 'center' }}>
              {curSlide.title}
            </Text>
            <Text style={{ fontSize: 12.5, color: '#64748B', textAlign: 'center', marginTop: 2 }}>
              {curSlide.subtitle}
            </Text>
          </View>

          {/* Corpo Scorrevole */}
          <ScrollView style={{ maxHeight: 250, marginVertical: 6 }} showsVerticalScrollIndicator={false}>
            {curSlide.body}
          </ScrollView>

          {/* Indicatori Dots */}
          <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginVertical: 14 }}>
            {slides.map((sItem, idx) => (
              <View
                key={sItem.id}
                style={{
                  width: idx === step ? 20 : 7,
                  height: 7,
                  borderRadius: 4,
                  backgroundColor: idx === step ? LIME_DARK : '#CBD5E1',
                }}
              />
            ))}
          </View>

          {/* Opzione Non mostrare più */}
          <TouchableOpacity
            onPress={() => setDontShowAgain(!dontShowAgain)}
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 14 }}
          >
            <View
              style={{
                width: 18,
                height: 18,
                borderRadius: 4,
                borderWidth: 1.5,
                borderColor: dontShowAgain ? LIME_DARK : '#94A3B8',
                backgroundColor: dontShowAgain ? LIME_DARK : '#FFFFFF',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {dontShowAgain ? <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: 'bold' }}>✓</Text> : null}
            </View>
            <Text style={{ fontSize: 12, color: '#475569', fontWeight: '500' }}>
              {dontShowLbl}
            </Text>
          </TouchableOpacity>

          {/* Pulsanti Navigazione */}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {step > 0 ? (
              <TouchableOpacity
                onPress={() => setStep((prev) => prev - 1)}
                style={{
                  flex: 1,
                  backgroundColor: '#F1F5F9',
                  paddingVertical: 12,
                  borderRadius: 10,
                  alignItems: 'center',
                  borderWidth: 1,
                  borderColor: '#E2E8F0',
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#475569' }}>{backLbl}</Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              onPress={isLast ? handleFinish : () => setStep((prev) => prev + 1)}
              style={{
                flex: 2,
                backgroundColor: LIME,
                paddingVertical: 12,
                borderRadius: 10,
                alignItems: 'center',
                borderWidth: 1,
                borderColor: LIME_DARK,
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#0F172A' }}>
                {isLast ? finishLbl : nextLbl}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
