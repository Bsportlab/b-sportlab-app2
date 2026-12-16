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
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>1. 🍲 Persönliche Rezepte</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Ausgewogene Gerichte, exakt aufs Gramm genau an deinen Bedarf angepasst.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>2. 🍽️ Teller-Baukasten</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Maximale Schnelligkeit: Wähle deine bevorzugten Kohlenhydrate, Proteine und Fette inklusive Roh-/Gar-Gewicht.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>3. 📖 Freies Tagebuch (Makro-Tracker)</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Volle Freiheit beim Zusammenstellen deiner Mahlzeiten – mit Live-Anzeige deiner verbleibenden Makros.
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
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>1. 🍲 Recettes Personnalisées</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Plats équilibrés prêts à l'emploi avec ingrédients pesés au gramme exact pour vos besoins.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>2. 🍽️ Composer une Assiette Simple</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Rapidité maximale : choisissez vos glucides, protéines et lipides préférés avec grammages calculés cru/cuit.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>3. 📖 Journal Libre (Macro-Tracker)</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Liberté totale de composer vos repas en pesant vos aliments, avec suivi en temps réel des macros restantes.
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
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>1. 🍲 Personalized Recipes</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Balanced ready dishes with ingredients portioned to the exact gram for your needs.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>2. 🍽️ Build a Simple Plate</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Maximum speed: pick your preferred carbs, proteins, and fats with weights pre-calculated raw/cooked.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>3. 📖 Free Diary (Macro-Tracker)</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Freedom to assemble meals weighing foods freely, with real-time indicators of remaining macros.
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
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>1. 🍲 Ricettario Personalizzato</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Piatti pronti bilanciati con ingredienti dosati al grammo esatto per il tuo fabbisogno.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>2. 🍽️ Componi Piatto Semplice</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Massima rapidità: scegli la tua fonte di carboidrati, proteine e grassi preferita con i pesi già calcolati a crudo/cotto.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0F172A' }}>3. 📖 Diario Libero (Macro-Tracker)</Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Libertà di comporre il pasto pesando a piacere gli alimenti, con indicatore real-time dei macronutrienti rimanenti.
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
        subtitle: 'Maximale Flexibilität fürs Restaurant oder spontane Mahlzeiten.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#475569', lineHeight: 18 }}>
              Wenn du auswärts isst, selbst kochst oder vom festen Menü abweichst, nutze das <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>Freie Tagebuch</Text> in 3 Schritten:
            </Text>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0F172A' }}>1️⃣ Mahlzeit wählen & Lebensmittel suchen</Text>
              <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>
                Tippe auf „+ Hinzufügen“ (z. B. Mittag- oder Abendessen) und wähle das Lebensmittel aus der Datenbank.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0F172A' }}>2️⃣ Gramm eingeben (roh oder gegart)</Text>
              <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>
                Wiege deine Zutaten ab. Hast du Reis oder Nudeln bereits gekocht gewogen? Aktiviere „Gekocht“ – die App rechnet automatisch um!
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0F172A' }}>3️⃣ Tagesziel-Leiste oben verfolgen</Text>
              <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>
                Die dunkle Leiste zeigt dir live, wie viel Eiweiß, Kohlenhydrate und Fette dir bis zum Tagesziel noch bleiben.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 12, color: '#166534', fontWeight: 'bold' }}>
                💡 Goldene Regel von Dr. Baldassarre:
              </Text>
              <Text style={{ fontSize: 11.5, color: '#14532D', marginTop: 2, lineHeight: 16 }}>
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
        subtitle: 'Flexibilité maximale pour repas au restaurant ou imprévus.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#475569', lineHeight: 18 }}>
              Si vous mangez au restaurant, cuisinez votre propre recette ou ne pouvez pas suivre le menu fixe, utilisez le <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>Journal Libre</Text> en 3 étapes :
            </Text>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0F172A' }}>1️⃣ Choisissez le repas et cherchez l’aliment</Text>
              <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>
                Touchez "+ Ajouter" (ex. Déjeuner ou Dîner) et trouvez l'aliment dans la table nutritionnelle certifiée.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0F172A' }}>2️⃣ Entrez les grammes (cru ou cuit)</Text>
              <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>
                Pesez vos aliments. Si vous avez pesé du riz ou des pâtes déjà cuits, activez le bouton "Poids Cuit" : l'application convertit automatiquement les macros !
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0F172A' }}>3️⃣ Suivez la barre d'objectifs en haut</Text>
              <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>
                La barre sombre s'actualise en temps réel pour afficher les Protéines, Glucides et Lipides restants pour compléter votre journée.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 12, color: '#166534', fontWeight: 'bold' }}>
                💡 Règle d'or du Dr Baldassarre :
              </Text>
              <Text style={{ fontSize: 11.5, color: '#14532D', marginTop: 2, lineHeight: 16 }}>
                La perfection obsessionnelle au gramme près n'est pas nécessaire ! Visez à vous rapprocher de vos cibles en fin de journée, en priorisant toujours l'apport protéique et les légumes.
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
        subtitle: 'Maximum flexibility for dining out or unexpected meals.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#475569', lineHeight: 18 }}>
              If dining out, cooking your own recipe, or unable to follow the fixed menu, use the <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>Free Diary</Text> in 3 simple steps:
            </Text>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0F172A' }}>1️⃣ Select meal and search food</Text>
              <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>
                Tap "+ Add" (e.g. Lunch or Dinner) and search food in the certified nutrition database.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0F172A' }}>2️⃣ Enter grams (raw or cooked)</Text>
              <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>
                Weigh food. If you weighed cooked rice or pasta, toggle "Cooked Weight": the app automatically converts the macros!
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0F172A' }}>3️⃣ Follow target bar at the top</Text>
              <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>
                The dark bar updates in real time showing remaining Proteins, Carbs, and Fats to complete your day.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 12, color: '#166534', fontWeight: 'bold' }}>
                💡 Dr. Baldassarre's Rule:
              </Text>
              <Text style={{ fontSize: 11.5, color: '#14532D', marginTop: 2, lineHeight: 16 }}>
                Maniacal gram-perfection is not needed! Aim to get close to targets by end of day, always prioritizing protein intake and vegetables.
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
        subtitle: 'Massima flessibilità per pasti fuori casa o imprevisti.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#475569', lineHeight: 18 }}>
              Se mangi al ristorante, prepari una ricetta tua o non puoi seguire il menù fisso, usa il <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>Diario Libero</Text> in 3 semplici passaggi:
            </Text>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0F172A' }}>1️⃣ Scegli il pasto e cerca l’alimento</Text>
              <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>
                Tocca "+ Aggiungi" (es. a Pranzo o Cena) e cerca il cibo nel catalogo certificato CREA.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0F172A' }}>2️⃣ Inserisci i grammi (crudo o cotto)</Text>
              <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>
                Pesa gli alimenti. Se hai pesato riso o pasta già cotti, attiva lo switch "Peso Cotto": l'app converte automaticamente i valori!
              </Text>
            </View>

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
              <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0F172A' }}>3️⃣ Segui la barra dei target in alto</Text>
              <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>
                La barra scura si aggiorna in tempo reale mostrandoti quante Proteine, Carboidrati e Grassi ti mancano per completare la giornata.
              </Text>
            </View>

            <View style={{ backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 8, padding: 9 }}>
              <Text style={{ fontSize: 12, color: '#166534', fontWeight: 'bold' }}>
                💡 Regola del Dott. Baldassarre:
              </Text>
              <Text style={{ fontSize: 11.5, color: '#14532D', marginTop: 2, lineHeight: 16 }}>
                Non serve la perfezione maniacale al grammo! Punta ad avvicinarti ai target a fine giornata, dando sempre priorità alla quota proteica e alle verdure.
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
              Dans l'onglet <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>💡 Conseils</Text>, découvrez 12 chapitres pratiques fondés sur la science :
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
              In the <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>💡 Tips</Text> tab, find 12 practical science-backed chapters:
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
              Nel tab <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>💡 Consigli</Text> trovi 12 capitoli pratici basati su evidenze scientifiche:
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
        title: 'Profil, Gewichtsverlauf & PDF',
        subtitle: 'Deine persönliche Schaltzentrale.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#334155', lineHeight: 19 }}>
              Im Tab <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>👤 Profil</Text> kannst du:
            </Text>
            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10 }}>
              <Text style={{ fontSize: 12, color: '#334155', lineHeight: 18 }}>
                • Regelmäßig dein Gewicht im <Text style={{ fontWeight: 'bold' }}>Gewichtstagebuch</Text> erfassen{'\n'}
                • Unverträglichkeiten oder ausgeschlossene Lebensmittel in den <Text style={{ fontWeight: 'bold' }}>Filtern</Text> festlegen{'\n'}
                • Mit Herz markierte Rezepte unter <Text style={{ fontWeight: 'bold' }}>Favoriten</Text> abrufen{'\n'}
                • Deinen kompletten Plan als druckbares <Text style={{ fontWeight: 'bold' }}>PDF</Text> speichern
              </Text>
            </View>
          </View>
        ),
      });
    } else if (isFr) {
      list.push({
        id: 'profile',
        icon: '👤',
        title: 'Profil, Suivi du Poids & PDF',
        subtitle: 'Votre centre de contrôle personnel.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#334155', lineHeight: 19 }}>
              Dans l'onglet <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>👤 Profil</Text>, vous pouvez :
            </Text>
            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10 }}>
              <Text style={{ fontSize: 12, color: '#334155', lineHeight: 18 }}>
                • Enregistrer régulièrement votre poids dans le <Text style={{ fontWeight: 'bold' }}>Suivi du Poids</Text>{'\n'}
                • Indiquer vos intolérances ou aliments exclus dans les <Text style={{ fontWeight: 'bold' }}>Filtres</Text>{'\n'}
                • Retrouver les recettes enregistrées avec le cœur dans vos <Text style={{ fontWeight: 'bold' }}>Favoris</Text>{'\n'}
                • Télécharger votre plan complet au format <Text style={{ fontWeight: 'bold' }}>PDF imprimable</Text>
              </Text>
            </View>
          </View>
        ),
      });
    } else if (isEn) {
      list.push({
        id: 'profile',
        icon: '👤',
        title: 'Profile, Weight Log & PDF',
        subtitle: 'Your personal control dashboard.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#334155', lineHeight: 19 }}>
              In the <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>👤 Profile</Text> tab, you can:
            </Text>
            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10 }}>
              <Text style={{ fontSize: 12, color: '#334155', lineHeight: 18 }}>
                • Regularly log your weight in the <Text style={{ fontWeight: 'bold' }}>Weight Log</Text>{'\n'}
                • Set intolerances or excluded foods in <Text style={{ fontWeight: 'bold' }}>Filters</Text>{'\n'}
                • Find heart-saved recipes in <Text style={{ fontWeight: 'bold' }}>Favorites</Text>{'\n'}
                • Download your complete sheet in <Text style={{ fontWeight: 'bold' }}>printable PDF</Text>
              </Text>
            </View>
          </View>
        ),
      });
    } else {
      list.push({
        id: 'profile',
        icon: '👤',
        title: 'Profilo, Diario Peso & PDF',
        subtitle: 'Il tuo centro di controllo personale.',
        body: (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, color: '#334155', lineHeight: 19 }}>
              Nel tab <Text style={{ fontWeight: 'bold', color: '#0F172A' }}>👤 Profilo</Text> puoi:
            </Text>
            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10 }}>
              <Text style={{ fontSize: 12, color: '#334155', lineHeight: 18 }}>
                • Registrare periodicamente il tuo peso nel <Text style={{ fontWeight: 'bold' }}>Diario Peso</Text>{'\n'}
                • Impostare intolleranze o alimenti esclusi nei <Text style={{ fontWeight: 'bold' }}>Filtri</Text>{'\n'}
                • Ritrovare le ricette salvate con il cuoricino nei <Text style={{ fontWeight: 'bold' }}>Preferiti</Text>{'\n'}
                • Scaricare la scheda completa in <Text style={{ fontWeight: 'bold' }}>PDF stampabile</Text>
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
