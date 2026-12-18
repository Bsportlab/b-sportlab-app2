import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Image,
  Linking,
  Alert,
  ScrollView,
} from 'react-native';

const WHATSAPP_PHONE = '393519246513';

const COPY = {
  it: {
    defaultWaMessage:
      'Ciao Federico Baldassarre, vorrei richiedere o recuperare il mio codice personale per B-sportlab.',
    subtitle:
      'Inserisci il codice assegnato da Federico Baldassarre per accedere al programma.',
    codeLabel: 'CODICE PERSONALE',
    emptyCodeError: 'Inserisci il tuo codice personale per continuare.',
    enterBtn: 'ENTRA NEL PROGRAMMA',
    contactTitle: 'Contatta Federico Baldassarre',
    contactHint:
      'Modifica pure il messaggio qui sotto prima di inviarlo su WhatsApp:',
    waPlaceholder: 'Scrivi qui il tuo messaggio per WhatsApp...',
    waBtn: 'INVIA SU WHATSAPP',
    waUnavailableTitle: 'WhatsApp non disponibile',
    waUnavailableMsg: 'Puoi scrivere direttamente al numero +39 351 924 6513.',
    waErrorTitle: 'Errore apertura WhatsApp',
    waErrorMsg:
      'Controlla la connessione o scrivi al numero +39 351 924 6513.',
    doctorToggle: '🔐 Accesso Coach',
    doctorEmailPh: 'Email',
    doctorPassPh: 'Password',
    doctorLoginBtn: 'ACCEDI COME COACH',
    doctorLoading: 'ACCESSO IN CORSO...',
    doctorFieldsError: 'Inserisci email e password.',
  },
  en: {
    defaultWaMessage:
      'Hi Federico Baldassarre, I would like to request or recover my personal code for B-sportlab.',
    subtitle:
      'Enter the code assigned by Federico Baldassarre to access your program.',
    codeLabel: 'PERSONAL CODE',
    emptyCodeError: 'Enter your personal code to continue.',
    enterBtn: 'ENTER PROGRAM',
    contactTitle: 'Contact Federico Baldassarre',
    contactHint:
      'Feel free to edit the message below before sending it on WhatsApp:',
    waPlaceholder: 'Write your WhatsApp message here...',
    waBtn: 'SEND ON WHATSAPP',
    waUnavailableTitle: 'WhatsApp unavailable',
    waUnavailableMsg: 'You can message +39 351 924 6513 directly.',
    waErrorTitle: 'Error opening WhatsApp',
    waErrorMsg:
      'Check your connection or message +39 351 924 6513.',
    doctorToggle: '🔐 Coach Access',
    doctorEmailPh: 'Email',
    doctorPassPh: 'Password',
    doctorLoginBtn: 'LOG IN AS COACH',
    doctorLoading: 'LOGGING IN...',
    doctorFieldsError: 'Enter email and password.',
  },
  fr: {
    defaultWaMessage:
      'Bonjour Federico Baldassarre, je souhaite demander ou récupérer mon code personnel pour B-sportlab.',
    subtitle:
      'Saisissez le code attribué par Federico Baldassarre pour accéder au programme.',
    codeLabel: 'CODE PERSONNEL',
    emptyCodeError: 'Saisissez votre code personnel pour continuer.',
    enterBtn: 'ACCÉDER AU PROGRAMME',
    contactTitle: 'Contacter Federico Baldassarre',
    contactHint:
      'Vous pouvez modifier le message ci-dessous avant de l\u2019envoyer sur WhatsApp :',
    waPlaceholder: 'Écrivez ici votre message WhatsApp...',
    waBtn: 'ENVOYER SUR WHATSAPP',
    waUnavailableTitle: 'WhatsApp indisponible',
    waUnavailableMsg: 'Vous pouvez écrire directement au +39 351 924 6513.',
    waErrorTitle: 'Erreur lors de l\u2019ouverture de WhatsApp',
    waErrorMsg:
      'Vérifiez votre connexion ou écrivez au +39 351 924 6513.',
    doctorToggle: '🔐 Accès Coach',
    doctorEmailPh: 'E-mail',
    doctorPassPh: 'Mot de passe',
    doctorLoginBtn: 'SE CONNECTER',
    doctorLoading: 'CONNEXION...',
    doctorFieldsError: 'Saisissez l\u2019e-mail et le mot de passe.',
  },
  de: {
    defaultWaMessage:
      'Hallo Federico Baldassarre, ich möchte meinen persönlichen Code für B-sportlab anfordern oder wiederherstellen.',
    subtitle:
      'Gib den Code ein, den du von Federico Baldassarre erhalten hast.',
    codeLabel: 'PERSÖNLICHER CODE',
    emptyCodeError: 'Bitte gib deinen persönlichen Code ein.',
    enterBtn: 'ZUM PROGRAMM',
    contactTitle: 'Federico Baldassarre kontaktieren',
    contactHint:
      'Du kannst die Nachricht unten vor dem Senden auf WhatsApp gerne anpassen:',
    waPlaceholder: 'Schreibe hier deine WhatsApp-Nachricht...',
    waBtn: 'ÜBER WHATSAPP SENDEN',
    waUnavailableTitle: 'WhatsApp nicht verfügbar',
    waUnavailableMsg: 'Du kannst direkt an +39 351 924 6513 schreiben.',
    waErrorTitle: 'Fehler beim Öffnen von WhatsApp',
    waErrorMsg:
      'Prüfe deine Internetverbindung oder schreibe an +39 351 924 6513.',
    doctorToggle: '🔐 Coach-Login',
    doctorEmailPh: 'E-Mail',
    doctorPassPh: 'Passwort',
    doctorLoginBtn: 'ALS COACH ANMELDEN',
    doctorLoading: 'ANMELDUNG LÄUFT...',
    doctorFieldsError: 'Bitte E-Mail und Passwort eingeben.',
  },
};

export default function SchermataCodicePaziente({
  onSubmitCode,
  onDoctorLogin,
  initialCode = '',
  errorMessage = '',
  initialWaMessage = null,
  logoUri = null,
  logoSource = null,
  headerSlot = null,
  lang = 'it',
}) {
  const safeLang = COPY[lang] ? lang : 'it';
  const txt = COPY[safeLang];
  const isDefaultItWa =
    !initialWaMessage ||
    /vorrei richiedere o recuperare il mio codice (paziente|personale)/i.test(initialWaMessage);
  const resolvedDefaultWa = isDefaultItWa ? txt.defaultWaMessage : initialWaMessage;

  // ─── Stato paziente ────────────────────────────────
  const [codice, setCodice] = useState(initialCode);
  const [localError, setLocalError] = useState('');
  const [messaggioWa, setMessaggioWa] = useState(resolvedDefaultWa);
  const [waEdited, setWaEdited] = useState(false);

  // ─── Stato dottore ─────────────────────────────────
  const [showDoctor, setShowDoctor] = useState(false);
  const [docEmail, setDocEmail] = useState('');
  const [docPass, setDocPass] = useState('');
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState('');

  useEffect(() => {
    setCodice((prev) => (prev === initialCode ? prev : initialCode));
  }, [initialCode]);

  const displayedWaMessage = waEdited ? messaggioWa : resolvedDefaultWa;

  // ─── Handler paziente ──────────────────────────────
  const handleCodeChange = (text) => {
    setCodice(text.toUpperCase().replace(/\s+/g, ''));
    if (localError) setLocalError('');
  };

  const handleEnter = () => {
    const cleanCode = codice.trim().toUpperCase();
    if (!cleanCode) {
      setLocalError(txt.emptyCodeError);
      return;
    }
    setLocalError('');
    if (typeof onSubmitCode === 'function') {
      onSubmitCode(cleanCode);
    }
  };

  // ─── Handler WhatsApp ──────────────────────────────
  const handleWaChange = (text) => {
    setWaEdited(true);
    setMessaggioWa(text);
  };

  const handleOpenWhatsApp = async () => {
    const textToSend = (displayedWaMessage || '').trim() || resolvedDefaultWa;
    const encodedText = encodeURIComponent(textToSend);
    const url = `https://wa.me/${WHATSAPP_PHONE}?text=${encodedText}`;

    try {
      const supported = await Linking.canOpenURL(url);
      if (supported || Platform.OS === 'web') {
        await Linking.openURL(url);
      } else {
        Alert.alert(txt.waUnavailableTitle, txt.waUnavailableMsg);
      }
    } catch {
      Alert.alert(txt.waErrorTitle, txt.waErrorMsg);
    }
  };

  // ─── Handler dottore ───────────────────────────────
  const handleDoctorSubmit = async () => {
    if (!docEmail.trim() || !docPass) {
      setDocError(txt.doctorFieldsError);
      return;
    }
    setDocLoading(true);
    setDocError('');
    try {
      await onDoctorLogin(docEmail.trim(), docPass);
    } catch (e) {
      setDocError(e.message || 'Errore di accesso.');
    }
    setDocLoading(false);
  };

  const shownError = localError || errorMessage;

  const contentInner = (
    <View style={styles.container}>
      {headerSlot}

      <View style={styles.brandHeader}>
        {logoSource ? (
          <View style={styles.logoWrap}>
            <Image
              source={logoSource}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>
        ) : logoUri ? (
          <View style={styles.logoWrap}>
            <Image
              source={{ uri: logoUri }}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>
        ) : (
          <View style={styles.logoFrame}>
            <Text style={styles.logoBig}>B-</Text>
            <Text style={styles.logoSub}>SportLab</Text>
          </View>
        )}
        <Text style={styles.subtitle}>{txt.subtitle}</Text>
      </View>

      {/* ─── Sezione Paziente ─── */}
      <View style={styles.formSection}>
        <Text style={styles.label}>{txt.codeLabel}</Text>
        <TextInput
          nativeID="codice-paziente"
          value={codice}
          onChangeText={handleCodeChange}
          onSubmitEditing={handleEnter}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="go"
          style={[
            styles.input,
            shownError ? styles.inputError : codice ? styles.inputActive : null,
          ]}
        />

        {shownError ? <Text style={styles.errorText}>{shownError}</Text> : null}

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleEnter}
          style={styles.primaryBtn}
        >
          <Text style={styles.primaryBtnText}>{txt.enterBtn}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.divider} />

      {/* ─── Sezione WhatsApp ─── */}
      <View style={styles.contactSection}>
        <Text style={styles.contactTitle}>{txt.contactTitle}</Text>
        <Text style={styles.contactHint}>{txt.contactHint}</Text>

        <TextInput
          nativeID="wa-message"
          value={displayedWaMessage}
          onChangeText={handleWaChange}
          placeholder={txt.waPlaceholder}
          placeholderTextColor="#64748B"
          multiline
          numberOfLines={3}
          textAlignVertical="top"
          style={styles.waTextarea}
        />

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleOpenWhatsApp}
          style={styles.waBtn}
        >
          <Text style={styles.waBtnText}>{txt.waBtn}</Text>
        </TouchableOpacity>
      </View>

      {/* ─── Sezione Login Dottore ─── */}
      {onDoctorLogin ? (
        <>
          <View style={styles.divider} />

          <TouchableOpacity
            onPress={() => { setShowDoctor(!showDoctor); setDocError(''); }}
            style={styles.doctorToggleBtn}
            activeOpacity={0.7}
          >
            <Text style={styles.doctorToggleText}>
              {showDoctor ? '▾' : '▸'} {txt.doctorToggle}
            </Text>
          </TouchableOpacity>

          {showDoctor ? (
            <View style={styles.doctorSection}>
              <TextInput
                nativeID="doctor-email"
                value={docEmail}
                onChangeText={(v) => { setDocEmail(v); setDocError(''); }}
                placeholder={txt.doctorEmailPh}
                placeholderTextColor="#64748B"
                autoCapitalize="none"
                keyboardType="email-address"
                autoCorrect={false}
                style={styles.doctorInput}
              />
              <TextInput
                nativeID="doctor-password"
                value={docPass}
                onChangeText={(v) => { setDocPass(v); setDocError(''); }}
                placeholder={txt.doctorPassPh}
                placeholderTextColor="#64748B"
                secureTextEntry
                onSubmitEditing={handleDoctorSubmit}
                returnKeyType="go"
                style={styles.doctorInput}
              />

              {docError ? <Text style={styles.errorText}>{docError}</Text> : null}

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleDoctorSubmit}
                style={styles.doctorBtn}
                disabled={docLoading}
              >
                <Text style={styles.doctorBtnText}>
                  {docLoading ? txt.doctorLoading : txt.doctorLoginBtn}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </>
      ) : null}

      {/* Copyright notice */}
      <View style={{ marginTop: 32, alignItems: 'center' }}>
        <Text style={{ fontSize: 11, color: '#52525B', textAlign: 'center' }}>
          © 2026 B-sportlab di Federico Baldassarre
        </Text>
        <Text style={{ fontSize: 10, color: '#3F3F46', textAlign: 'center', marginTop: 2 }}>
          {safeLang === 'de'
            ? 'Alle Rechte vorbehalten • Fitness & Performance'
            : safeLang === 'fr'
            ? 'Tous droits réservés • Fitness & Performance'
            : safeLang === 'en'
            ? 'All rights reserved • Fitness & Performance'
            : 'Tutti i diritti riservati • Fitness & Performance'}
        </Text>
        <Text style={{ fontSize: 9.5, color: '#52525B', textAlign: 'center', marginTop: 6, paddingHorizontal: 12, lineHeight: 13 }}>
          {safeLang === 'de'
            ? 'Die App (einschließlich KI-Schätzungen, anthropometrischer Berechnungen und Makro-/Kalorienziele) dient ausschließlich Informations-, Bildungs- und Fitness-Tracking-Zwecken. Sie stellt keine Diagnose, Diätverschreibung oder medizinische Beratung dar.'
            : safeLang === 'fr'
            ? 'L\u2019application (y compris les estimations IA, les calculs anthropométriques et les objectifs de macros/calories) a un but exclusivement informatif, éducatif et de suivi fitness. Elle ne fournit ni diagnostic, ni prescription diététique, ni avis médical.'
            : safeLang === 'en'
            ? 'This app (including AI estimates, anthropometric calculations, and macro/calorie targets) is for informational, educational, and fitness-tracking purposes only. It does not provide diagnoses, dietary prescriptions, or medical advice.'
            : 'L\u2019app (incluse stime AI, calcoli antropometrici e obiettivi di macro/calorie) ha scopo esclusivamente informativo, educativo e di monitoraggio fitness. Non fornisce diagnosi, prescrizioni dietetiche o pareri medici.'}
        </Text>
      </View>
    </View>
  );

  if (Platform.OS === 'web') {
    return (
      <div
        style={{
          flex: 1,
          minHeight: 0,
          width: '100%',
          backgroundColor: BG_BLACK,
          overflowY: 'scroll',
          overflowX: 'hidden',
          scrollbarGutter: 'stable',
          overscrollBehavior: 'none',
          boxSizing: 'border-box',
        }}
      >
        <View style={styles.scrollContent}>{contentInner}</View>
      </div>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        style={{ flex: 1, minHeight: 0, width: '100%' }}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {contentInner}
      </ScrollView>
    </View>
  );
}

const LIME = '#A3E635';
const LIME_BRIGHT = '#BEF264';
const BG_BLACK = '#050505';
const TEXT_WHITE = '#F8FAFC';
const TEXT_MUTED = '#94A3B8';
const BORDER_SUBTLE = '#27272A';
const ERROR_RED = '#F87171';

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    minHeight: 0,
    width: '100%',
    backgroundColor: BG_BLACK,
  },
  scrollContent: {
    width: '100%',
    paddingTop: 28,
    paddingBottom: 80,
  },
  container: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  brandHeader: {
    marginBottom: 24,
  },
  logoWrap: {
    width: 140,
    height: 140,
    marginBottom: 14,
    flexShrink: 0,
  },
  logoImage: {
    width: 140,
    height: 140,
  },
  logoFrame: {
    alignSelf: 'flex-start',
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderColor: LIME,
    paddingTop: 8,
    paddingLeft: 12,
    paddingRight: 18,
    paddingBottom: 10,
    marginBottom: 14,
  },
  logoBig: {
    color: LIME_BRIGHT,
    fontSize: 44,
    fontWeight: '900',
    lineHeight: 46,
    letterSpacing: -1,
  },
  logoSub: {
    color: LIME,
    fontSize: 22,
    fontWeight: '600',
    lineHeight: 26,
    marginTop: 2,
  },
  subtitle: {
    color: TEXT_MUTED,
    fontSize: 15,
    lineHeight: 22,
  },
  formSection: {
    gap: 12,
  },
  label: {
    color: LIME,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  input: {
    color: TEXT_WHITE,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 2,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: BORDER_SUBTLE,
    borderRadius: 12,
    backgroundColor: 'transparent',
    ...(Platform.OS === 'web' ? { height: 54, outlineStyle: 'none' } : {}),
  },
  inputActive: {
    borderColor: LIME,
  },
  inputError: {
    borderColor: ERROR_RED,
  },
  errorText: {
    color: ERROR_RED,
    fontSize: 13,
    lineHeight: 18,
  },
  primaryBtn: {
    marginTop: 6,
    backgroundColor: LIME,
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: BG_BLACK,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  divider: {
    height: 1,
    backgroundColor: BORDER_SUBTLE,
    marginVertical: 24,
  },
  contactSection: {
    gap: 10,
  },
  contactTitle: {
    color: TEXT_WHITE,
    fontSize: 16,
    fontWeight: '700',
  },
  contactHint: {
    color: TEXT_MUTED,
    fontSize: 14,
    lineHeight: 20,
  },
  waTextarea: {
    color: TEXT_WHITE,
    fontSize: 14,
    lineHeight: 20,
    minHeight: 84,
    ...(Platform.OS === 'web' ? { height: 84, outlineStyle: 'none' } : {}),
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: BORDER_SUBTLE,
    borderRadius: 12,
    backgroundColor: 'transparent',
  },
  waBtn: {
    marginTop: 2,
    borderWidth: 1.5,
    borderColor: LIME,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  waBtnText: {
    color: LIME_BRIGHT,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  // ─── Sezione Dottore ────────────────────────────────
  doctorToggleBtn: {
    paddingVertical: 6,
  },
  doctorToggleText: {
    color: TEXT_MUTED,
    fontSize: 14,
    fontWeight: '600',
  },
  doctorSection: {
    gap: 10,
    marginTop: 10,
  },
  doctorInput: {
    color: TEXT_WHITE,
    fontSize: 16,
    fontWeight: '600',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: BORDER_SUBTLE,
    borderRadius: 12,
    backgroundColor: 'transparent',
    ...(Platform.OS === 'web' ? { height: 48, outlineStyle: 'none' } : {}),
  },
  doctorBtn: {
    marginTop: 4,
    borderWidth: 1.5,
    borderColor: LIME,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  doctorBtnText: {
    color: LIME_BRIGHT,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
});
