import React, { useState, useMemo } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView } from 'react-native';
import { s, LIME, LIME_DARK, LIME_TEXT } from './stile';

export const CONSIGLI_DATA = [
  {
    id: "chimica",
    category: "cucina",
    catLabel: "🍳 Cucina & Cibo",
    icon: "🧪",
    title: "Chimica, Microplastiche e Interferenti Endocrini",
    subtitle: "Proteggi il tuo sistema ormonale dalle sostanze invisibili.",
    summary: "La qualità del cibo dipende anche dai materiali con cui entra a contatto in cottura e conservazione.",
    color: "#EFF6FF",
    border: "#BFDBFE",
    badgeColor: "#1E40AF",
    badgeBg: "#DBEAFE",
    points: [
      {
        titolo: "Padelle antiaderenti rovinate (PFAS e PTFE)",
        testo: "Le padelle antiaderenti con rivestimento graffiato o sfaldato vanno sostituite subito. A temperature elevate rilasciano microparticelle e composti perfluorurati (PFAS), noti interferenti endocrini che tendono ad accumularsi nei tessuti e possono alterare la funzione tiroidea e ormonale.",
        consiglio: "Usa padelle integre a fuoco moderato, oppure passa gradualmente a materiali eterni e chimicamente inerti come acciaio inox 18/10, ghisa o ceramica certificata. Mai usare posate di metallo su superfici antiaderenti."
      },
      {
        titolo: "Bottiglie d’acqua in PET e calore estivo",
        testo: "Le comuni bottiglie monouso per acqua minerale sono in PET (polietilene tereftalato) e sono prive di Bisfenolo A (BPA). Tuttavia, se esposte a fonti di calore (come l’abitacolo di un’auto al sole estivo che supera i 60-70°C), il calore accelera esponenzialmente la migrazione nell’acqua di triossido di antimonio (usato nella sintesi del PET), ftalati e nanoplastiche.",
        consiglio: "Non lasciare mai scorte d’acqua al sole o in auto. Per la quotidianità e lo sport, prediligi borracce in acciaio inox termico o bottiglie in vetro."
      },
      {
        titolo: "Residui chimici e pesticidi: quando il Biologico conta",
        testo: "Non occorre comprare tutto biologico: conta farlo per i vegetali a buccia sottile e porosa che assorbono maggiormente i trattamenti (fragole, mele, frutti di bosco, uva, spinaci). Per alimenti a buccia spessa (banane, avocado, arance) il prodotto convenzionale è altrettanto sicuro.",
        consiglio: "Lava sempre frutta e verdura sotto acqua corrente strofinando con cura. L’ammollo con un cucchiaino di bicarbonato aiuta a rimuovere impurità e sporco superficiale."
      },
      {
        titolo: "La regola dell’etichetta corta",
        testo: "Meno ingredienti compaiono sull’etichetta di un alimento confezionato, più è vicino al suo stato naturale. Diffida da elenchi infiniti di emulsionanti, addensanti, esaltatori di sapidità e coloranti.",
        consiglio: "Se un prodotto contiene più di 5 ingredienti o nomi chimici impronunciabili, è un alimento ultra-processato: riducine il consumo abituale a favore di cibi freschi e integri."
      }
    ]
  },
  {
    id: "cottura",
    category: "cucina",
    catLabel: "🍳 Cucina & Cibo",
    icon: "🔥",
    title: "Metodi di Cottura: Nutrienti e Tossine",
    subtitle: "Cucinare bene significa nutrire il corpo senza creare composti infiammatori.",
    summary: "Il calore trasforma i cibi: una cottura dolce aumenta la digeribilità, una cottura violenta crea composti tossici.",
    color: "#FFF7ED",
    border: "#FED7AA",
    badgeColor: "#C2410C",
    badgeBg: "#FFEDD5",
    points: [
      {
        titolo: "I metodi di cottura virtuosi da favorire",
        testo: "La cottura a vapore è il metodo principe: mantiene intatte le vitamine termolabili (vitamina C e gruppo B), preserva polifenoli e minerali che altrimenti si perderebbero nell’acqua di bollitura. Ottime anche la stufatura dolce con coperchio e la cottura in forno a temperature controllate (150-175°C).",
        consiglio: "Cuoci le verdure al dente: mantenerle croccanti ne preserva il patrimonio vitaminico e riduce l’impatto glicemico del pasto."
      },
      {
        titolo: "Parti annerite e bruciate (Acrilamide e IPA)",
        testo: "Le zone nere o eccessivamente bruciacchiate su pizza, pane, patate al forno e carne alla griglia contengono acrilamide, idrocarburi policiclici aromatici (IPA) e ammine eterocicliche, composti pro-infiammatori e potenzialmente cancerogeni.",
        consiglio: "Non consumare mai le parti bruciate: scartale accuratamente con il coltello. Nelle cotture al forno mantieni temperature inferiori a 180°C."
      },
      {
        titolo: "Gestione corretta dell’Olio Extravergine d’Oliva",
        testo: "L’olio EVO è ricco di polifenoli e antiossidanti che resistono bene al calore, ma non deve mai raggiungere il 'punto di fumo' (quando comincia a fumare in padella si decompone liberando acroleina, irritante per il fegato).",
        consiglio: "Usa un velo d’olio EVO per le cotture veloci, ma aggiungi la quota principale del tuo condimento a crudo direttamente nel piatto per preservarne intatti i preziosi grassi e la vitamina E."
      }
    ]
  },
  {
    id: "conservazione",
    category: "cucina",
    catLabel: "🍳 Cucina & Cibo",
    icon: "❄️",
    title: "Conservazione Cibi e Sicurezza nel Meal Prep",
    subtitle: "Pasti pronti, sani e sicuri: come organizzare frigo e freezer.",
    summary: "Un meal prep efficiente ti fa risparmiare tempo, ma richiede regole igieniche rigorose contro i batteri.",
    color: "#F0FDFA",
    border: "#99F6E4",
    badgeColor: "#0F766E",
    badgeBg: "#CCFBF1",
    points: [
      {
        titolo: "La regola delle 2 ore nel raffreddamento",
        testo: "Lasciare riso, pasta o carne cotta a temperatura ambiente per molte ore ad intiepidire è un grave errore: la fascia tra 15°C e 55°C è la zona di massima moltiplicazione batterica.",
        consiglio: "Dividi il cibo cotto in contenitori di vetro bassi per accelerarne il raffreddamento e riponilo in frigorifero entro 60-90 minuti dalla cottura."
      },
      {
        titolo: "L’insidia del riso cotto (Bacillus cereus)",
        testo: "I cereali e il riso cotti lasciati a lungo a temperatura ambiente possono sviluppare le spore del Bacillus cereus, che producono tossine resistenti al calore (riscaldare il riso in padella non le distrugge).",
        consiglio: "Riso e pasta cotti per il meal prep vanno conservati in contenitori ermetici in frigorifero e consumati entro 48-72 ore al massimo."
      },
      {
        titolo: "Scongelamento sicuro",
        testo: "Non scongelare mai carne, pesce o cibi pronti lasciandoli sul lavello a temperatura ambiente. La superficie esterna si scalda rapidamente proliferando di batteri mentre il cuore è ancora ghiacciato.",
        consiglio: "Scongela sempre trasferendo il cibo dal freezer al frigorifero la sera prima, oppure utilizza la funzione Defrost del microonde se devi cucinare subito."
      }
    ]
  },
  {
    id: "stagionalita",
    category: "cucina",
    catLabel: "🍳 Cucina & Cibo",
    icon: "🌈",
    title: "Stagionalità, Rotazione e Varietà Alimentare",
    subtitle: "Nutri il tuo microbiota e massimizza l'introito di micronutrienti.",
    summary: "Mangiare sempre gli stessi 4 cibi impoverisce la flora intestinale. La salute nasce dalla varietà.",
    color: "#FEFCE8",
    border: "#FEF08A",
    badgeColor: "#A16207",
    badgeBg: "#FEF9C3",
    points: [
      {
        titolo: "Perché mangiare di stagione è una scelta nutrizionale",
        testo: "Un vegetale colto a maturazione naturale sotto il sole sintetizza fino al doppio di polifenoli, flavonoidi e vitamine rispetto a un ortaggio fatto maturare forzatamente in serra riscaldata o cella frigorifera. Inoltre richiede meno trattamenti e offre un sapore nettamente superiore.",
        consiglio: "Segui il calendario della natura: consuma agrumi, crucifere e radicchi in inverno; pomodori, pesche e zucchine in estate."
      },
      {
        titolo: "Rotazione delle fonti per il microbiota intestinale",
        testo: "Mangiare riso e pollo tutti i giorni riduce la biodiversità batterica del colon. Ciascun cereale (orzo, farro, quinoa, avena, grano saraceno) apporta fibre prebiotiche diverse che nutrono ceppi batterici differenti, potenziando le difese immunitarie.",
        consiglio: "Varia settimanalmente le fonti proteiche tra pesce azzurro (Omega-3), carni magre, uova, legumi e latticini magri."
      },
      {
        titolo: "La regola dei 5 colori a tavola",
        testo: "Ciascun colore naturale nei vegetali corrisponde a specifici antiossidanti: Rosso (licopene protettivo cardiovascolare), Arancione (beta-carotene e vitamina A), Verde (folati, luteina e clorofilla), Blu/Viola (antociani antinfiammatori per il microcircolo), Bianco (quercetina e allicina antibatterica).",
        consiglio: "Punta ad assumere almeno 3-4 colori vegetali diversi ogni giorno per coprire l’intero spettro dei micronutrienti protettivi."
      }
    ]
  },
  {
    id: "idratazione",
    category: "corpo",
    catLabel: "🧬 Salute & Corpo",
    icon: "💧",
    title: "Idratazione Strategica nello Sport e nella Vita",
    subtitle: "L'acqua è il primo e più potente integratore per la performance.",
    summary: "Il muscolo è per oltre il 70% acqua: se manca l'acqua cala la forza, rallenta il recupero e sale la fatica.",
    color: "#F0F9FF",
    border: "#BAE6FD",
    badgeColor: "#0369A1",
    badgeBg: "#E0F2FE",
    points: [
      {
        titolo: "Il costo biologico della disidratazione",
        testo: "Una disidratazione di appena il 2% del peso corporeo (circa 1.4 kg di liquidi persi su una persona di 70 kg) provoca un calo del 10-15% della forza esplosiva e della resistenza, aumenta la frequenza cardiaca a parità di sforzo e moltiplica il rischio di crampi e infortuni muscolari.",
        consiglio: "Non aspettare lo stimolo della sete: quando hai sete, sei già parzialmente disidratato a livello intracellulare."
      },
      {
        titolo: "Quanta acqua bere davvero?",
        testo: "La regola generica dei '2 litri per tutti' è superata. Il fabbisogno reale varia in base al peso e all'attività: a riposo servono circa 30-35 ml per kg di peso corporeo (es. 70 kg = 2.1 - 2.4 litri), a cui aggiungere da 500 a 1000 ml per ogni ora di allenamento intenso.",
        consiglio: "Bevi a piccoli sorsi regolari nell’arco della giornata. Tracannare mezzo litro tutto insieme stimola solo la diuresi immediata senza idratare le cellule."
      },
      {
        titolo: "Il risveglio e il test visivo delle urine",
        testo: "Durante la notte il corpo perde liquidi con la respirazione e la traspirazione. Bere 1-2 bicchieri d’acqua appena svegli ripristina il volume ematico e riattiva il tratto gastrointestinale.",
        consiglio: "Controlla il colore delle urine durante la giornata: deve essere giallo paglierino chiaro e limpido. Se è giallo scuro o ambrato, bevi subito due bicchieri d’acqua."
      }
    ]
  },
  {
    id: "alcool",
    category: "corpo",
    catLabel: "🧬 Salute & Corpo",
    icon: "🍷",
    title: "Alcool, Recupero Muscolare e Metabolismo",
    subtitle: "Capire l'impatto dell'etanolo per gestire la vita sociale con intelligenza.",
    summary: "L'organismo riconosce l'alcool come tossina prioritaria: finché lo smaltisce, il consumo dei grassi si arresta.",
    color: "#FFF1F2",
    border: "#FECDD3",
    badgeColor: "#BE123C",
    badgeBg: "#FFE4E6",
    points: [
      {
        titolo: "Calorie vuote e blocco dell’ossidazione dei grassi",
        testo: "L’alcool apporta 7 kcal per grammo prive di nutrienti. Poiché l’etanolo non può essere stoccato, il fegato deve metabolizzarlo subito, bloccando temporaneamente l’ossidazione dei lipidi. Finché l’alcool è in circolo, bruciare i grassi di riserva diventa biologicamente impossibile.",
        consiglio: "Evita l’alcool nelle 24 ore a ridosso di allenamenti pesanti o gare. Il momento peggiore è il post-workout immediato, quando il muscolo richiede nutrienti e reidratazione."
      },
      {
        titolo: "Sintesi proteica e sonno profondo sabotati",
        testo: "L’assunzione di alcool riduce l’attivazione della via mTOR (la sintesi proteica muscolare) fino al 25-30% e frammenta il sonno profondo a onde lente, sopprimendo la naturale secrezione notturna dell’ormone GH.",
        consiglio: "Se bevi alcol la sera, mantieni un intervallo di almeno 2 ore prima di andare a dormire per limitare i danni sulla qualità del sonno."
      },
      {
        titolo: "La regola dell’1:1 e lo stomaco pieno",
        testo: "L’alcool è un forte diuretico che inibisce l’ormone antidiuretico vasopressina, sottraendo liquidi alle cellule muscolari. Bere a stomaco vuoto provoca un picco ematico rapidissimo ed epatotossico.",
        consiglio: "Applica la regola dell’1:1: per ogni calice di vino o bicchiere di birra, bevi un bicchiere pieno d’acqua. E bevi solo durante un pasto completo ricco di fibre e proteine che ne rallentino l’assorbimento."
      }
    ]
  },
  {
    id: "sale_iodato",
    category: "corpo",
    catLabel: "🧬 Salute & Corpo",
    icon: "🧂",
    title: "Sale, Sodio, Sport e l'Importanza del Sale Iodato",
    subtitle: "Il sale non è il nemico: perché usarlo bene protegge tiroide e performance.",
    summary: "Togliere il sale peggiora la ritenzione e affatica i muscoli. L'OMS raccomanda: poco sale, ma sempre iodato.",
    color: "#F8FAFC",
    border: "#CBD5E1",
    badgeColor: "#334155",
    badgeBg: "#E2E8F0",
    points: [
      {
        titolo: "L’importanza fondamentale del SALE IODATO per la tiroide",
        testo: "Lo iodio è il minerale indispensabile per la sintesi degli ormoni tiroidei T3 e T4, i regolatori primari del metabolismo basale, della termogenesi e dell’energia cellulare. Il fabbisogno giornaliero dell'adulto è di circa 150 µg: i cibi comuni (specie non marini) ne contengono quantitativi modesti e variabili. Il sale grezzo o il sale rosa dell’Himalaya NON contengono iodio a sufficienza e non sono fortificati.",
        consiglio: "Segui la direttiva dell’OMS e del Ministero della Salute: 'Poco sale, ma rigorosamente IODATO'. Usare regolarmente sale marino iodato previene il gozzo, protegge la tiroide e mantiene attivo il dispendio energetico."
      },
      {
        titolo: "Il sodio non è il nemico dell’atleta",
        testo: "Chi cerca la definizione muscolare spesso azzera il sale, commettendo un errore madornale. Il sodio è il principale elettrolito del liquido extracellulare: governa la contrazione muscolare, il volume plasmatico ematico e il turgore muscolare (pump). Togliere il sale attiva l’aldosterone, peggiorando paradossalmente la ritenzione idrica e provocando cali di pressione, debolezza e crampi.",
        consiglio: "Sala normalmente i tuoi pasti con sale iodato. Il sodio da evitare è quello 'invisibile' e mascherato dei prodotti industriali pronti e delle patatine, non il pizzico d’oro sulla pasta o sulla verdura."
      }
    ]
  },
  {
    id: "caffeina",
    category: "abitudini",
    catLabel: "🧘 Stile di Vita",
    icon: "☕",
    title: "Caffè e Caffeina: Perché Massimo 3 al Giorno",
    subtitle: "Usa il potere stimolante della caffeina senza bruciare i recettori né il sonno.",
    summary: "Fino a 3 caffè al giorno è una quota ottimale e benefica. Oltre i 3 caffè iniziano i danni su cortisolo e sonno.",
    color: "#FEF2F2",
    border: "#FECACA",
    badgeColor: "#991B1B",
    badgeBg: "#FEE2E2",
    points: [
      {
        titolo: "Perché 3 caffè al giorno è il limite ideale raccomandato (EFSA)",
        testo: "L’Autorità Europea per la Sicurezza Alimentare (EFSA) fissa la soglia di sicurezza a 300-400 mg di caffeina al giorno (circa 3 tazzine di espresso). Oltre questa quota: 1) I recettori dell’adenosina subiscono assuefazione (down-regulation), costringendoti a bere caffè solo per non sentirti stanco; 2) Si iper-stimola l’asse surrenalico con rilascio cronico di cortisolo ed epinefrina a riposo, favorendo tachicardia e ansia; 3) La caffeina in eccesso inibisce l’assorbimento del ferro non-eme fino al 30-40% e aumenta l’escrezione urinaria di calcio e magnesio.",
        consiglio: "Mantieni la quota d’oro: 2-3 caffè al giorno ben distribuiti ti regalano il massimo dei polifenoli protettivi e della lucidità mentale senza alcun effetto collaterale."
      },
      {
        titolo: "Il timing: la regola dei 90 minuti e il coprifuoco pomeridiano",
        testo: "Appena svegli il cortisolo è al suo picco fisiologico: bere subito il caffè ne appiattisce la curva naturale. Inoltre, l’emivita della caffeina è di 5-7 ore (dopo 6 ore metà della caffeina è ancora attiva nel cervello).",
        consiglio: "Aspetta 60-90 minuti dal risveglio prima della prima tazzina. E fissa il coprifuoco alle 14:00-14:30: bere caffè nel tardo pomeriggio impedisce al cervello di raggiungere le onde lente del sonno profondo rigenerante."
      }
    ]
  },
  {
    id: "fame_emotiva",
    category: "abitudini",
    catLabel: "🧘 Stile di Vita",
    icon: "🧠",
    title: "Fame Fisiologica vs Fame Emotiva",
    subtitle: "Imparare a riconoscere i veri segnali del corpo senza sensi di colpa.",
    summary: "La fame biologica nasce dallo stomaco; la fame nervosa nasce da noia, stress o dopamina.",
    color: "#FAF5FF",
    border: "#E9D5FF",
    badgeColor: "#7E22CE",
    badgeBg: "#F3E8FF",
    points: [
      {
        titolo: "Come riconoscerle in 5 secondi",
        testo: "La fame biologica insorge gradualmente, si percepisce fisicamente nello stomaco, accetta qualunque cibo sano (mangeresti volentieri anche petto di pollo e insalata) e si placa quando sei sazio. La fame emotiva insorge all'improvviso, pretende un cibo specifico e iper-palatabile (dolci, snack salati), non parte dallo stomaco ma da uno stato d'animo e spesso lascia rimorso.",
        consiglio: "Chiediti prima di aprire la credenza: 'Mangerei una mela o un piatto di verdure adesso?'. Se la risposta è no, non è fame biologica ma ricerca di dopamina o fuga dallo stress."
      },
      {
        titolo: "La tecnica del bicchiere d’acqua e dei 10 minuti",
        testo: "Il picco dell'impulso dopaminergico è transitorio e dura in media 8-12 minuti. Se rispondi con un'azione di rottura, l'impulso si affievolisce senza sforzo titanico di volontà.",
        consiglio: "Bevi un grande bicchiere d’acqua fresca, allontanati fisicamente dalla cucina e fai una doccia, una camminata o telefona a un amico per 10 minuti. Nel 70% dei casi la finta fame svanisce da sola."
      }
    ]
  },
  {
    id: "digestione",
    category: "corpo",
    catLabel: "🧬 Salute & Corpo",
    icon: "🦷",
    title: "Digestione, Masticazione e Gonfiore Addominale",
    subtitle: "La digestione inizia in bocca: piccoli gesti per sgonfiare la pancia.",
    summary: "Ingoiare il cibo di corsa affatica lo stomaco e provoca fermentazioni intestinali dolorose.",
    color: "#F0FDF4",
    border: "#BBF7D0",
    badgeColor: "#15803D",
    badgeBg: "#DCFCE7",
    points: [
      {
        titolo: "Il ruolo cruciale della masticazione e della ptialina",
        testo: "Lo stomaco non ha i denti. Ingoiare bocconi interi costringe lo stomaco a una secrezione acida massiccia e lascia frammenti indigeriti che arrivano al colon, dove fermentano generando gas e tensione. La saliva contiene ptialina, enzima che scinde gli amidi dei carboidrati già in bocca.",
        consiglio: "Mastica ogni boccone 15-20 volte fino a renderlo una crema prima di deglutire. La pasta e il riso diventeranno incredibilmente più leggeri e sazianti."
      },
      {
        titolo: "Mangiare con calma attiva il sistema parasimpatico",
        testo: "Mangiare in piedi, davanti alle email o guardando il telefono con livelli d’ansia attivi scatena il sistema ortosimpatico (combatti o fuggi), che devia il flusso sanguigno lontano dall'apparato digerente e blocca la secrezione di enzimi.",
        consiglio: "Siediti a tavola, fai tre respiri profondi prima di iniziare e mangia senza schermi accesi. La modalità 'riposa e digerisci' è indispensabile per non gonfiarsi."
      },
      {
        titolo: "Consigli pratici per i legumi",
        testo: "I legumi contengono oligosaccaridi fermentabili che possono provocare meteorismo se il microbiota non è abituato.",
        consiglio: "Inizia con legumi decorticati (lenticchie rosse), sciacqua sempre benissimo quelli in scatola per eliminare le saponine schiumogene e cuocili con una foglia di alloro o semi di finocchio per degradare i composti gassosi."
      }
    ]
  },
  {
    id: "sonno",
    category: "abitudini",
    catLabel: "🧘 Stile di Vita",
    icon: "🌙",
    title: "Sonno e Ormoni del Recupero Muscolare",
    subtitle: "Dormire bene è parte integrante del tuo allenamento e della tua dieta.",
    summary: "Chi dorme poco ha più fame e brucia meno grasso: il sonno è un pilastro biologico.",
    color: "#EEF2FF",
    border: "#C7D2FE",
    badgeColor: "#3730A3",
    badgeBg: "#E0E7FF",
    points: [
      {
        titolo: "L’impatto del sonno su Grelina e Leptina",
        testo: "Dormire meno di 7 ore a notte aumenta del 25% la grelina (l’ormone che scatena la fame famelica) e abbatte la leptina (l’ormone della sazietà). Il giorno dopo una notte insonne il cervello richiede istintivamente carboidrati semplici e zuccheri per compensare il deficit energetico.",
        consiglio: "Non considerare il sonno come un tempo perso: dormire 7-8 ore di qualità è il modo più efficace per controllare l’appetito e preservare la massa magra."
      },
      {
        titolo: "Il picco notturno dell’ormone GH",
        testo: "Oltre il 70% della produzione giornaliera dell’ormone somatotropo (GH) avviene durante le fasi di sonno profondo NREM a onde lente, nella prima metà della notte. Il GH ripara le microlesioni muscolari dell’allenamento e stimola la lipolisi.",
        consiglio: "Mantieni orari di coricamento regolari e spegni computer e smartphone almeno 45 minuti prima di dormire: la luce blu blocca la sintesi di melatonina."
      }
    ]
  },
  {
    id: "spezie",
    category: "cucina",
    catLabel: "🍳 Cucina & Cibo",
    icon: "🌿",
    title: "Spezie, Erbe Aromatiche e Antiossidanti Quotidiani",
    subtitle: "Piccole aggiunte che trasformano un piatto comune in una cura per il metabolismo.",
    summary: "Erbe e spezie hanno la più alta densità di polifenoli al mondo: usale generosamente ogni giorno.",
    color: "#FDF4FF",
    border: "#F5D0FE",
    badgeColor: "#86198F",
    badgeBg: "#FAE8FF",
    points: [
      {
        titolo: "Cannella e sensibilità all'insulina",
        testo: "La cannella contiene polimeri polifenolici che mimano l’azione dell’insulina, migliorando la captazione del glucosio da parte delle cellule muscolari e rallentando lo svuotamento gastrico.",
        consiglio: "Aggiungi mezzo cucchiaino di cannella nel porridge d'avena, nello yogurt greco o sulla mela cotta a colazione o merenda."
      },
      {
        titolo: "Curcuma e pepe nero: sinergia antinfiammatoria",
        testo: "La curcumina è uno dei più potenti antinfiammatori naturali per articolazioni e tendini. Da sola è poco biodisponibile, ma la piperina contenuta nel pepe nero ne moltiplica l’assorbimento fino a 20 volte.",
        consiglio: "Abbina sempre una spolverata di pepe nero e una punta di grasso buono (olio EVO) quando usi la curcuma in cucina."
      },
      {
        titolo: "Rosmarino e salvia sulle carni calde",
        testo: "L'acido carnosico e i flavonoidi del rosmarino e della salvia neutralizzano i radicali liberi generati dalla cottura delle proteine ad alta temperatura.",
        consiglio: "Marina la carne o il pesce con rosmarino, salvia ed erbe mediterranee prima di cuocerli: ridurrai drasticamente i composti ossidati preservando il gusto."
      }
    ]
  },
  {
    id: "diario_libero",
    category: "abitudini",
    catLabel: "🧠 Abitudini & Mente",
    icon: "📖",
    title: "Come Gestire il Diario Libero e la Flessibilità",
    subtitle: "Consapevolezza e libertà nutrizionale senza ansia da bilancia.",
    summary: "Il Diario Libero è una bussola per pasti fuori casa, trasferte o ricette personali: l'obiettivo è la coerenza sui target a fine giornata, non la perfezione maniacale al grammo.",
    color: "#F0FDF4",
    border: "#86EFAC",
    badgeColor: "#166534",
    badgeBg: "#DCFCE7",
    points: [
      {
        titolo: "Regola d'Oro: Coerenza Globale, Non Perfezione Maniacale",
        testo: "Il Diario Libero non deve diventare una gabbia di conteggio ossessivo. Non occorre spaccare il singolo grammo a ogni boccone: l'obiettivo clinico è avvicinarsi ai target giornalieri di Proteine, Carboidrati e Grassi a fine giornata, garantendo energia, recupero muscolare e benessere.",
        consiglio: "Segui la barra scura dei target in cima al diario: si aggiorna in tempo reale mostrandoti calorie e grammi rimanenti man mano che registri i pasti."
      },
      {
        titolo: "Priorità Assoluta alla Quota Proteica",
        testo: "Nei giorni in cui gestisci liberamente i pasti, la priorità numero uno è raggiungere la quota proteica consigliata da Federico Baldassarre. Le proteine sono i mattoni della massa magra, sostengono la sazietà e mantengono alto il tasso metabolico.",
        consiglio: "Inizia a pianificare il pasto partendo dalla fonte proteica (carne magra, pesce, uova, tofu, yogurt greco, bresaola) e modula carboidrati e grassi in base a quanto consumato o all'attività fisica prevista."
      },
      {
        titolo: "Pasti Fuori Casa e Ristoranti: Come Regolarsi",
        testo: "Quando mangi al ristorante, in trasferta o con amici, non rinunciare alla convivialità e non smettere di tracciare per paura di sbagliare: usa le stime visive del database con serenità.",
        consiglio: "Punti di riferimento visivi rapidi: 1 piatto di pasta standard al ristorante ~90-100g a crudo; 1 filetto di carne o trancio di pesce grande come il palmo della mano ~150g; 1 cucchiaio da minestra di olio EVO ~9-10g."
      },
      {
        titolo: "Gestione Peso Cotto vs Crudo",
        testo: "Quando cucini per la famiglia o prepari la pasta e il riso per più giorni (meal prep), è normale pesare la porzione già cotta. Nel Diario Libero puoi attivare lo switch 'Peso Cotto': il software applica i coefficienti esatti di resa in cottura e calcola i valori nutrizionali corretti.",
        consiglio: "Ricorda che la pasta e il riso più che raddoppiano il loro peso con l'acqua assorbita (~2.2-2.4x), mentre carne e pesce riducono il proprio peso del 15-20% per perdita di liquidi."
      },
      {
        titolo: "Verdure Abbondanti e Niente 'Digiuni Punitivi'",
        testo: "Se a pranzo hai mangiato di più per una ricorrenza o una pizza, non cadere nella trappola del digiuno serale punitivo: saltare la cena sbilancia la glicemia, aumenta il cortisolo e porta a fame incontrollata il giorno dopo.",
        consiglio: "Consuma verdure a foglia e ortaggi a crudo o al vapore con generosità (ricordando solo di tracciare l'olio impiegato) e alla sera mantieni un pasto leggero e digeribile a base proteica e vegetale."
      }
    ]
  },
  {
    id: "insalatone",
    category: "cucina",
    catLabel: "🍳 Cucina & Cibo",
    icon: "🥗",
    title: "Insalatone Complete (Ideali nei Giorni di Riposo)",
    subtitle: "Sazietà elevata, tanti micronutrienti e zero errori sulle dosi.",
    summary: "Nei giorni di riposo (o a basso carico), un'insalatona ben costruita sazia moltissimo con meno calorie dense. Attenzione però a non trasformarla in un piatto solo-verdure o troppo ricco di condimenti nascosti.",
    color: "#ECFDF5",
    border: "#6EE7B7",
    badgeColor: "#065F46",
    badgeBg: "#D1FAE5",
    points: [
      {
        titolo: "La Formula in 4 Passi dell'Insalatona Bilanciata",
        testo: "Un'insalata di sola lattuga e pomodori porta fame dopo un'ora; un'insalata 'del bar' piena di salse e formaggi può superare le 800 kcal. La ciotola perfetta segue sempre 4 strati: 1) Base verde voluminosa (lattuga, rucola, spinacini, cetrioli, finocchi); 2) Proteina magra pesata (pollo, tacchino, tonno al naturale, gamberi, uova, tofu o fiocchi di latte); 3) Quota Carbo dosata sul giorno di riposo (quinoa, farro, riso freddo, patate lesse o crostini di segale); 4) Grassi buoni misurati (1 cucchiaio d'olio EVO, oppure avocado, noci, mandorle o semi di zucca).",
        consiglio: "Usa il Ricettario nei giorni di riposo (trovi 14 insalatone pronte già dosate sui tuoi macro) oppure assemblala in Componi Piatto / Diario Libero."
      },
      {
        titolo: "Perché nei Giorni di Riposo (e Non Prima di Allenamenti Intensi)",
        testo: "Le verdure crude apportano grande volume gastrico, fibre e acqua: nei giorni di riposo o recupero (o quando hai kJ = 0) aumentano la sazietà e aiutano il controllo dell'appetito. Al contrario, nelle ore che precedono un allenamento lungo o intenso, un carico eccessivo di fibre crude rallenta lo svuotamento gastrico e può creare pesantezza.",
        consiglio: "Sfrutta le insalatone complete nei giorni OFF/riposo; nei giorni di carico o allenamento intenso preferisci piatti più compatti e facilmente digeribili."
      },
      {
        titolo: "Condimenti Furbi vs Calorie Nascoste",
        testo: "Olio versato a filo 'a occhio', salse pronte (maionese, Caesar dressing), semi in eccesso, olive e scaglie di formaggio aggiunte senza peso possono raddoppiare le calorie del piatto senza aumentare la sazietà.",
        consiglio: "Pesa sempre la fonte grassa (es. cucchiaio raso d'olio EVO o grammi di avocado/noci) e spingi sul sapore a zero calorie con limone, aceto di mele, aceto balsamico tradizionale, erbe fresche, senape delicata e spezie."
      }
    ]
  }
];

const CONSIGLI_TR = {
  en: {
    chimica: {
      title: "Chemistry, Microplastics & Endocrine Disruptors",
      subtitle: "Protect your hormonal system from invisible substances.",
      summary: "Food quality also depends on the materials it touches during cooking and storage.",
      points: [
        {
          titolo: "Damaged non-stick pans (PFAS & PTFE)",
          testo: "Non-stick pans with scratched or peeling coatings should be replaced immediately. At high heat they release microparticles and PFAS compounds, known endocrine disruptors that can affect thyroid and hormonal function.",
          consiglio: "Use intact pans over moderate heat, or switch to inert materials like 18/10 stainless steel, cast iron, or certified ceramic. Never use metal utensils on non-stick surfaces."
        },
        {
          titolo: "PET water bottles and summer heat",
          testo: "Single-use PET mineral water bottles are BPA-free, but heat (such as a car parked in summer sun above 60–70°C) accelerates migration of antimony, phthalates, and nanoplastics into the water.",
          consiglio: "Never leave water bottles in direct sun or inside a hot car. For daily use and sport, prefer insulated stainless steel flasks or glass bottles."
        },
        {
          titolo: "Pesticide residues: when Organic matters",
          testo: "You don't need to buy everything organic: prioritize thin-skinned, porous produce (strawberries, apples, berries, grapes, spinach). Thick-skinned fruit (bananas, avocados, oranges) is equally safe conventionally.",
          consiglio: "Always wash fruit and vegetables thoroughly under running water. Soaking briefly with a teaspoon of baking soda helps remove surface residues."
        },
        {
          titolo: "The short-label rule",
          testo: "The fewer ingredients on a packaged food label, the closer it is to its natural state. Be wary of long lists of emulsifiers, thickeners, flavor enhancers, and dyes.",
          consiglio: "If a product has more than 5 ingredients or unpronounceable chemical names, it's ultra-processed: limit it in favor of fresh, whole foods."
        }
      ]
    },
    cottura: {
      title: "Cooking Methods: Nutrients & Toxins",
      subtitle: "Cooking well nourishes the body without creating inflammatory compounds.",
      summary: "Heat transforms food: gentle cooking improves digestibility, while harsh charring creates toxic compounds.",
      points: [
        {
          titolo: "Gentle cooking methods to favor",
          testo: "Steaming is ideal: it preserves heat-sensitive vitamins (vitamin C and B-group), polyphenols, and minerals that would otherwise leach into boiling water. Gentle covered stewing and moderate baking (150–175°C) are also great.",
          consiglio: "Cook vegetables al dente: keeping them slightly crisp preserves vitamins and lowers the meal's glycemic impact."
        },
        {
          titolo: "Charred and burnt parts (Acrylamide & PAHs)",
          testo: "Black or heavily charred spots on pizza, bread, roasted potatoes, and grilled meat contain acrylamide, PAHs, and heterocyclic amines—pro-inflammatory and potentially harmful compounds.",
          consiglio: "Never eat burnt parts: trim them off carefully. Keep oven temperatures below 180°C."
        },
        {
          titolo: "Proper use of Extra Virgin Olive Oil",
          testo: "EVOO is rich in heat-stable polyphenols and antioxidants, but it should never reach its smoke point (when it smokes in the pan, it forms irritating acrolein).",
          consiglio: "Use a light film of EVOO for quick cooking, and add most of your olive oil raw on the finished plate to preserve its healthy fats and vitamin E."
        }
      ]
    },
    conservazione: {
      title: "Food Storage & Meal Prep Safety",
      subtitle: "Ready, healthy, and safe meals: how to organize fridge and freezer.",
      summary: "Efficient meal prep saves time, but requires strict hygiene against bacteria.",
      points: [
        {
          titolo: "The 2-hour cooling rule",
          testo: "Leaving cooked rice, pasta, or meat at room temperature for hours allows rapid bacterial growth in the 15°C–55°C danger zone.",
          consiglio: "Divide cooked food into shallow glass containers to cool faster and refrigerate within 60–90 minutes."
        },
        {
          titolo: "Cooked rice safety (Bacillus cereus)",
          testo: "Cooked rice and grains left too long at room temperature can grow Bacillus cereus spores, producing heat-resistant toxins that reheating will not destroy.",
          consiglio: "Store cooked rice and pasta in airtight fridge containers and consume within 48–72 hours."
        },
        {
          titolo: "Safe thawing",
          testo: "Never thaw meat, fish, or cooked meals on the counter at room temperature: the outside warms up and grows bacteria while the core stays frozen.",
          consiglio: "Always thaw overnight in the refrigerator, or use the microwave Defrost setting right before cooking."
        }
      ]
    },
    stagionalita: {
      title: "Seasonality, Rotation & Dietary Variety",
      subtitle: "Feed your gut microbiota and maximize micronutrient intake.",
      summary: "Eating the same 4 foods every day impoverishes gut flora. Health thrives on variety.",
      points: [
        {
          titolo: "Why eating in season is a nutritional upgrade",
          testo: "Sun-ripened seasonal produce synthesizes up to twice as many polyphenols, flavonoids, and vitamins as forced greenhouse produce, with better taste and fewer treatments.",
          consiglio: "Follow nature's calendar: citrus, crucifers, and radicchio in winter; tomatoes, peaches, and zucchini in summer."
        },
        {
          titolo: "Rotating sources for gut microbiota",
          testo: "Eating only rice and chicken daily reduces gut bacterial biodiversity. Different grains (barley, spelt, quinoa, oats, buckwheat) feed different beneficial strains.",
          consiglio: "Rotate protein sources weekly across oily fish (Omega-3), lean meats, eggs, legumes, and low-fat dairy."
        },
        {
          titolo: "The 5-color rule on your plate",
          testo: "Each natural plant color provides distinct antioxidants: Red (lycopene), Orange (beta-carotene), Green (folate, lutein), Blue/Purple (anthocyanins), White (quercetin, allicin).",
          consiglio: "Aim for at least 3–4 different plant colors each day to cover your full protective micronutrient spectrum."
        }
      ]
    },
    idratazione: {
      title: "Strategic Hydration in Sport & Daily Life",
      subtitle: "Water is your first and most powerful performance supplement.",
      summary: "Muscle is over 70% water: dehydration drops strength, slows recovery, and increases fatigue.",
      points: [
        {
          titolo: "The biological cost of dehydration",
          testo: "Losing just 2% of body weight in fluids (~1.4 kg for a 70 kg person) cuts strength and endurance by 10–15%, raises heart rate, and increases cramp and injury risk.",
          consiglio: "Don't wait until you feel thirsty: thirst means you are already mildly dehydrated."
        },
        {
          titolo: "How much water do you really need?",
          testo: "The generic '2 liters for everyone' rule is outdated. Baseline need is ~30–35 ml per kg of body weight (e.g., 70 kg = 2.1–2.4 L), plus 500–1000 ml per hour of intense training.",
          consiglio: "Sip steadily throughout the day rather than chugging half a liter at once."
        },
        {
          titolo: "Morning hydration & urine color check",
          testo: "Overnight breathing and sweating deplete fluids. Drinking 1–2 glasses of water upon waking restores blood volume and wakes up digestion.",
          consiglio: "Check urine color: aim for pale straw yellow. If dark yellow or amber, drink two glasses of water right away."
        }
      ]
    },
    alcool: {
      title: "Alcohol, Muscle Recovery & Metabolism",
      subtitle: "Understand ethanol's impact to balance social life smartly.",
      summary: "Your body treats alcohol as a priority toxin: while clearing it, fat burning pauses.",
      points: [
        {
          titolo: "Empty calories & paused fat oxidation",
          testo: "Alcohol provides 7 kcal/g with zero nutrients. Because it cannot be stored, the liver prioritizes metabolizing it, temporarily halting fat oxidation.",
          consiglio: "Avoid alcohol within 24 hours of heavy workouts or races—especially right post-workout."
        },
        {
          titolo: "Impaired protein synthesis & deep sleep",
          testo: "Alcohol reduces mTOR muscle protein synthesis by up to 25–30% and fragments slow-wave deep sleep, blunting nighttime GH release.",
          consiglio: "If you drink in the evening, stop at least 2 hours before bedtime to protect sleep quality."
        },
        {
          titolo: "The 1:1 rule & full stomach",
          testo: "Alcohol is a diuretic that dehydrates muscle cells. Drinking on an empty stomach causes a rapid blood alcohol spike.",
          consiglio: "Drink 1 full glass of water for every alcoholic drink, and only with a balanced meal containing fiber and protein."
        }
      ]
    },
    sale_iodato: {
      title: "Salt, Sodium, Sport & Iodized Salt",
      subtitle: "Salt is not the enemy: smart use protects thyroid and performance.",
      summary: "Cutting out salt worsens water retention and fatigue. WHO guideline: modest salt, always iodized.",
      points: [
        {
          titolo: "Why IODIZED SALT matters for thyroid health",
          testo: "Iodine is essential for thyroid hormones T3 and T4, which regulate basal metabolism. Adult daily need is ~150 µg, and unfortified sea salt or pink Himalayan salt lacks sufficient iodine.",
          consiglio: "Follow the WHO rule: 'Little salt, strictly IODIZED' to protect thyroid function and energy expenditure."
        },
        {
          titolo: "Sodium is not an athlete's enemy",
          testo: "Eliminating salt triggers aldosterone, worsening water retention and causing low blood pressure, weakness, and cramps.",
          consiglio: "Season meals normally with iodized salt. Avoid hidden sodium in ultra-processed snacks, not a pinch on home-cooked food."
        }
      ]
    },
    caffeina: {
      title: "Coffee & Caffeine: Why Max 3 per Day",
      subtitle: "Use caffeine's focus without burning out receptors or sleep.",
      summary: "Up to 3 coffees a day is optimal and beneficial. Beyond 3, cortisol and sleep suffer.",
      points: [
        {
          titolo: "Why 3 coffees/day is the EFSA sweet spot",
          testo: "EFSA sets the safe limit at 300–400 mg/day (~3 espressos). Beyond that, tolerance builds, resting cortisol rises, and non-heme iron absorption drops.",
          consiglio: "Stick to 2–3 well-spaced coffees daily for polyphenols and mental clarity without side effects."
        },
        {
          titolo: "Timing: the 90-minute rule & afternoon curfew",
          testo: "Cortisol peaks right after waking, and caffeine has a 5–7 hour half-life.",
          consiglio: "Wait 60–90 minutes after waking for your first coffee, and set a curfew around 2:00–2:30 PM to protect deep sleep."
        }
      ]
    },
    fame_emotiva: {
      title: "Physical Hunger vs Emotional Hunger",
      subtitle: "Learn to read your body's true signals without guilt.",
      summary: "Physical hunger comes from the stomach; emotional hunger comes from boredom, stress, or dopamine.",
      points: [
        {
          titolo: "How to tell them apart in 5 seconds",
          testo: "Physical hunger builds gradually and accepts any wholesome food. Emotional hunger hits suddenly, craves specific hyper-palatable snacks, and often leaves guilt.",
          consiglio: "Ask yourself: 'Would I eat an apple or a plate of vegetables right now?' If not, it's stress or dopamine-seeking, not true hunger."
        },
        {
          titolo: "The glass-of-water & 10-minute reset",
          testo: "Dopamine craving peaks typically last only 8–12 minutes before fading if interrupted.",
          consiglio: "Drink a tall glass of cold water, step away from the kitchen, and take a 10-minute walk or call a friend."
        }
      ]
    },
    digestione: {
      title: "Digestion, Chewing & Bloating",
      subtitle: "Digestion starts in the mouth: simple habits to reduce bloating.",
      summary: "Swallowing food in a rush strains the stomach and causes painful gut fermentation.",
      points: [
        {
          titolo: "Chewing & salivary amylase",
          testo: "Your stomach has no teeth. Unchewed food ferments in the colon and causes gas, whereas saliva begins breaking down starches right in the mouth.",
          consiglio: "Chew each bite 15–20 times—pasta and rice become much lighter and more satiating."
        },
        {
          titolo: "Calm eating activates rest-and-digest",
          testo: "Eating while standing, stressed, or scrolling emails activates fight-or-flight mode, diverting blood away from digestion.",
          consiglio: "Sit down, take three slow breaths, and eat away from screens."
        },
        {
          titolo: "Practical tips for legumes",
          testo: "Legumes contain fermentable oligosaccharides that can cause bloating if you aren't used to them.",
          consiglio: "Start with split red lentils, rinse canned legumes thoroughly, and cook with bay leaf or fennel seeds."
        }
      ]
    },
    sonno: {
      title: "Sleep & Muscle Recovery Hormones",
      subtitle: "Quality sleep is an integral part of your training and nutrition.",
      summary: "Poor sleep increases hunger and impairs fat loss: sleep is a biological pillar.",
      points: [
        {
          titolo: "Sleep's impact on Ghrelin & Leptin",
          testo: "Sleeping under 7 hours raises ghrelin (hunger hormone) by ~25% and lowers leptin (satiety), driving sugar cravings the next day.",
          consiglio: "Aim for 7–8 hours of quality sleep to control appetite and preserve lean mass."
        },
        {
          titolo: "Nighttime Growth Hormone (GH) peak",
          testo: "Over 70% of daily GH is secreted during deep NREM sleep, repairing muscle micro-tears and supporting fat metabolism.",
          consiglio: "Keep a consistent bedtime and turn off bright screens 45 minutes before bed."
        }
      ]
    },
    spezie: {
      title: "Spices, Herbs & Daily Antioxidants",
      subtitle: "Small additions that turn everyday meals into metabolic support.",
      summary: "Herbs and spices have the highest polyphenol density on earth: use them generously.",
      points: [
        {
          titolo: "Cinnamon & insulin sensitivity",
          testo: "Cinnamon polyphenols support glucose uptake into muscle cells and help moderate post-meal blood sugar spikes.",
          consiglio: "Add half a teaspoon of cinnamon to oatmeal, Greek yogurt, or baked apples."
        },
        {
          titolo: "Turmeric + black pepper synergy",
          testo: "Curcumin is a potent natural anti-inflammatory, and piperine in black pepper boosts its absorption up to 20x.",
          consiglio: "Always pair turmeric with a pinch of black pepper and healthy fat (EVOO)."
        },
        {
          titolo: "Rosemary & sage on cooked meats",
          testo: "Antioxidants in rosemary and sage neutralize free radicals formed during high-heat protein cooking.",
          consiglio: "Marinate meat or fish with Mediterranean herbs before cooking."
        }
      ]
    },
    diario_libero: {
      title: "How to Use the Free Diary & Flexibility",
      subtitle: "Nutritional awareness and freedom without scale anxiety.",
      summary: "The Free Diary is a compass for eating out, travel, or custom meals: aim for daily target consistency, not gram-by-gram perfection.",
      points: [
        {
          titolo: "Golden Rule: Overall Consistency, Not Obsession",
          testo: "The Free Diary isn't meant to be rigid: aim to land close to your daily Protein, Carbs, and Fat targets by the end of the day.",
          consiglio: "Follow the dark target bar at the top—it updates live as you log meals."
        },
        {
          titolo: "Top Priority: Daily Protein Target",
          testo: "On flexible days, hitting your target protein goal comes first to protect lean mass and satiety.",
          consiglio: "Build each meal around a lean protein source first, then adjust carbs and fats around your activity."
        },
        {
          titolo: "Eating Out & Restaurants",
          testo: "When dining out, don't skip tracking out of fear of inaccuracy—use simple visual estimates calmly.",
          consiglio: "Quick visual guides: 1 restaurant pasta plate ≈ 90–100g dry; 1 palm-sized meat/fish fillet ≈ 150g; 1 tbsp EVOO ≈ 9–10g."
        },
        {
          titolo: "Cooked vs Raw Weight",
          testo: "When batch-cooking for family or meal prep, switch to 'Cooked Weight' in the diary so cooking yield ratios are applied automatically.",
          consiglio: "Pasta and rice roughly more than double in weight (~2.2–2.4x), while meat and fish lose 15–20% water weight."
        },
        {
          titolo: "Generous Veggies & No 'Punishment Fasts'",
          testo: "If lunch was heavier than planned, never skip dinner to compensate: fasting spikes cortisol and rebounds hunger.",
          consiglio: "Have plenty of raw or steamed vegetables (tracking added oil) and a light, digestible protein + veggie dinner."
        }
      ]
    },
    insalatone: {
      title: "Complete Bowl Salads (Ideal on Rest Days)",
      subtitle: "High fullness, rich micronutrients and balanced portions.",
      summary: "On rest or low-load days, a properly built salad keeps hunger low with controlled calories—as long as it includes protein, measured carbs and tracked dressings.",
      points: [
        {
          titolo: "The 4-Step Balanced Bowl Formula",
          testo: "Plain greens leave you hungry fast, while restaurant salads loaded with creamy dressings can easily top 800 kcal. Build 4 layers: 1) High-volume greens & veggies (lettuce, arugula, spinach, cucumbers, fennel); 2) Weighed lean protein (chicken, turkey, tuna, shrimp, eggs, tofu or cottage cheese); 3) Rest-day carb portion (quinoa, spelt, cold rice, boiled potatoes or rye croutons); 4) Measured healthy fats (olive oil, avocado, walnuts, almonds or pumpkin seeds).",
          consiglio: "Check Recipes on rest days for 14 ready-to-eat balanced bowl salads automatically scaled to your targets."
        },
        {
          titolo: "Why Rest Days (Rather Than Before Intense Training)",
          testo: "Raw vegetables add high stomach volume and fiber—ideal for fullness on rest/recovery days (or when kJ = 0). Before hard or long workouts, too much raw fiber slows digestion.",
          consiglio: "Enjoy complete bowl salads on rest days, and choose lower-fiber, easily digestible meals on heavy training days."
        },
        {
          titolo: "Smart Dressings vs Hidden Calories",
          testo: "Free-poured olive oil, creamy dressings, or unmeasured cheese and seeds can double calories without adding much fullness.",
          consiglio: "Always measure your fat source, then boost flavor at near-zero calories with lemon juice, apple cider vinegar, fresh herbs, mild mustard and spices."
        }
      ]
    }
  },
  fr: {
    chimica: {
      title: "Chimie, Microplastiques et Perturbateurs Endocriniens",
      subtitle: "Protégez votre système hormonal des substances invisibles.",
      summary: "La qualité des aliments dépend aussi des matériaux avec lesquels ils sont cuits et conservés.",
      points: [
        {
          titolo: "Poêles antiadhésives abîmées (PFAS et PTFE)",
          testo: "Les poêles rayées ou écaillées doivent être remplacées : à haute température, elles libèrent des microparticules et des PFAS pouvant perturber la thyroïde et les hormones.",
          consiglio: "Utilisez des poêles intactes à feu modéré, ou passez à l'inox 18/10, la fonte ou la céramique certifiée. Jamais d'ustensiles métalliques sur l'antiadhésif."
        },
        {
          titolo: "Bouteilles d’eau en PET et chaleur estivale",
          testo: "Les bouteilles en PET sont sans BPA, mais la chaleur (voiture au soleil > 60–70°C) accélère la migration d'antimoine, phtalates et nanoplastiques dans l'eau.",
          consiglio: "Ne laissez jamais d'eau au soleil ou en voiture. Privilégiez les gourdes isothermes en inox ou les bouteilles en verre."
        },
        {
          titolo: "Résidus de pesticides : quand le Bio compte",
          testo: "Inutile de tout acheter bio : privilégiez les fruits et légumes à peau fine (fraises, pommes, baies, raisin, épinards). Les fruits à peau épaisse (bananes, avocats, oranges) sont sûrs en conventionnel.",
          consiglio: "Lavez toujours les végétaux à l'eau courante ; un trempage rapide avec une cuillère à café de bicarbonate aide à éliminer les résidus."
        },
        {
          titolo: "La règle de l’étiquette courte",
          testo: "Moins il y a d'ingrédients, plus l'aliment est naturel. Méfiez-vous des longues listes d'émulsifiants, épaississants et colorants.",
          consiglio: "Au-delà de 5 ingrédients ou de noms chimiques complexes, c'est un produit ultra-transformé : limitez-le au profit d'aliments frais."
        }
      ]
    },
    cottura: {
      title: "Méthodes de Cuisson : Nutriments & Toxines",
      subtitle: "Bien cuisiner nourrit le corps sans créer de composés inflammatoires.",
      summary: "La chaleur transforme les aliments : une cuisson douce facilite la digestion, une cuisson agressive crée des toxines.",
      points: [
        {
          titolo: "Les cuissons douces à privilégier",
          testo: "La cuisson vapeur préserve les vitamines thermosensibles (C et B), polyphénols et minéraux. L'étouffée à feu doux et le four modéré (150–175°C) sont aussi excellents.",
          consiglio: "Cuisez les légumes al dente pour préserver les vitamines et modérer l'impact glycémique."
        },
        {
          titolo: "Parties noircies et brûlées (Acrylamide & HAP)",
          testo: "Les zones brûlées sur pizza, pain, pommes de terre ou grillades contiennent de l'acrylamide et des HAP pro-inflammatoires.",
          consiglio: "Ne mangez jamais les parties brûlées et gardez le four sous 180°C."
        },
        {
          titolo: "Bien utiliser l’Huile d’Olive Vierge Extra",
          testo: "L'huile d'olive résiste bien à la chaleur modérée, mais ne doit jamais fumer (formation d'acroléine irritante).",
          consiglio: "Utilisez un léger filet pour la cuisson rapide et ajoutez l'essentiel à cru dans l'assiette pour préserver vitamine E et polyphénols."
        }
      ]
    },
    conservazione: {
      title: "Conservation & Sécurité du Meal Prep",
      subtitle: "Repas prêts, sains et sûrs : organiser frigo et congélateur.",
      summary: "Le meal prep fait gagner du temps, mais exige une hygiène stricte contre les bactéries.",
      points: [
        {
          titolo: "La règle des 2 heures au refroidissement",
          testo: "Laisser riz, pâtes ou viande cuite à température ambiante favorise la prolifération bactérienne entre 15°C et 55°C.",
          consiglio: "Répartissez les plats dans des boîtes en verre peu profondes et réfrigérez sous 60–90 minutes."
        },
        {
          titolo: "Le piège du riz cuit (Bacillus cereus)",
          testo: "Les céréales cuites laissées à température ambiante peuvent développer des toxines résistantes au réchauffage.",
          consiglio: "Conservez riz et pâtes cuits au frigo en boîte hermétique et consommez sous 48–72 heures."
        },
        {
          titolo: "Décongélation sûre",
          testo: "Ne décongelez jamais viandes ou poissons sur le plan de travail à température ambiante.",
          consiglio: "Décongelez toujours la veille au réfrigérateur, ou utilisez la fonction Defrost du micro-ondes juste avant cuisson."
        }
      ]
    },
    stagionalita: {
      title: "Saisonnalité, Rotation & Variété Alimentaire",
      subtitle: "Nourrissez votre microbiote et optimisez vos micronutriments.",
      summary: "Manger toujours les 4 mêmes aliments appauvrit la flore intestinale. La santé naît de la variété.",
      points: [
        {
          titolo: "Pourquoi manger de saison est un plus nutritionnel",
          testo: "Un légume mûri naturellement au soleil synthétise jusqu'à deux fois plus de polyphénols et vitamines qu'en serre forcée.",
          consiglio: "Suivez les saisons : agrumes et choux en hiver ; tomates, pêches et courgettes en été."
        },
        {
          titolo: "Rotation des sources pour le microbiote",
          testo: "Varier les céréales (orge, épeautre, quinoa, avoine, sarrasin) nourrit différentes souches bactériennes bénéfiques.",
          consiglio: "Alternez chaque semaine poissons gras (Oméga-3), viandes maigres, œufs, légumineuses et laitages maigres."
        },
        {
          titolo: "La règle des 5 couleurs dans l’assiette",
          testo: "Chaque couleur végétale apporte des antioxydants spécifiques (lycopène, bêta-carotène, folates, anthocyanes, quercétine).",
          consiglio: "Visez au moins 3 à 4 couleurs végétales différentes par jour."
        }
      ]
    },
    idratazione: {
      title: "Hydratation Stratégique : Sport & Quotidien",
      subtitle: "L'eau est le premier et le plus puissant des compléments.",
      summary: "Le muscle contient plus de 70% d'eau : manquer d'eau réduit la force et ralentit la récupération.",
      points: [
        {
          titolo: "Le coût biologique de la déshydratation",
          testo: "Une perte de seulement 2% du poids en eau (~1,4 kg pour 70 kg) réduit force et endurance de 10–15% et augmente le risque de crampes.",
          consiglio: "N'attendez pas d'avoir soif : la soif signale déjà un début de déshydratation."
        },
        {
          titolo: "Combien d’eau boire vraiment ?",
          testo: "Comptez environ 30–35 ml/kg au repos (2,1–2,4 L pour 70 kg), plus 500–1000 ml par heure d'entraînement intense.",
          consiglio: "Buvez par petites gorgées régulières tout au long de la journée."
        },
        {
          titolo: "Réveil & test visuel des urines",
          testo: "1 à 2 verres d'eau au réveil restaurent le volume sanguin après la nuit.",
          consiglio: "Vérifiez la couleur des urines : jaune paille clair = bien hydraté ; jaune foncé = buvez 2 verres d'eau."
        }
      ]
    },
    alcool: {
      title: "Alcool, Récupération Musculaire & Métabolisme",
      subtitle: "Comprendre l'impact de l'éthanol pour gérer la vie sociale.",
      summary: "L'organisme traite l'alcool comme une toxine prioritaire : tant qu'il l'élimine, la combustion des graisses s'arrête.",
      points: [
        {
          titolo: "Calories vides et arrêt de l’oxydation des graisses",
          testo: "L'alcool apporte 7 kcal/g sans nutriments et bloque temporairement l'oxydation des lipides.",
          consiglio: "Évitez l'alcool dans les 24h autour des séances intenses ou compétitions."
        },
        {
          titolo: "Synthèse protéique et sommeil profond perturbés",
          testo: "L'alcool réduit la synthèse protéique (mTOR) jusqu'à 25–30% et fragmente le sommeil profond.",
          consiglio: "Si vous buvez le soir, arrêtez au moins 2 heures avant le coucher."
        },
        {
          titolo: "La règle du 1:1 et l’estomac plein",
          testo: "Diurétique, l'alcool déshydrate les muscles et passe vite dans le sang à jeun.",
          consiglio: "1 grand verre d'eau pour chaque verre d'alcool, uniquement au cours d'un repas complet."
        }
      ]
    },
    sale_iodato: {
      title: "Sel, Sodium, Sport & Importance du Sel Iodé",
      subtitle: "Le sel n'est pas l'ennemi : bien dosé, il protège thyroïde et performance.",
      summary: "Supprimer le sel aggrave la rétention d'eau. Recommandation OMS : peu de sel, mais toujours iodé.",
      points: [
        {
          titolo: "L’importance du SEL IODÉ pour la thyroïde",
          testo: "L'iode est indispensable aux hormones thyroïdiennes T3/T4. Le sel gris ou rose de l'Himalaya n'en contient pas assez.",
          consiglio: "Suivez la règle OMS : 'Peu de sel, mais strictement IODÉ'."
        },
        {
          titolo: "Le sodium n’est pas l’ennemi du sportif",
          testo: "Supprimer le sel active l'aldostérone, aggravant la rétention d'eau et le risque de crampes.",
          consiglio: "Salez normalement vos plats maison avec du sel iodé et évitez plutôt le sodium caché des produits industriels."
        }
      ]
    },
    caffeina: {
      title: "Café & Caféine : Pourquoi Max 3 par Jour",
      subtitle: "Profiter de l'éveil sans épuiser les récepteurs ni le sommeil.",
      summary: "Jusqu'à 3 cafés/jour est optimal. Au-delà, cortisol et sommeil en pâtissent.",
      points: [
        {
          titolo: "Pourquoi 3 cafés/jour est la limite idéale (EFSA)",
          testo: "L'EFSA fixe le seuil sûr à 300–400 mg/jour (~3 expressos). Au-delà : tolérance, hausse du cortisol et moindre absorption du fer.",
          consiglio: "Restez à 2–3 cafés bien répartis dans la journée."
        },
        {
          titolo: "Timing : règle des 90 minutes & couvre-feu",
          testo: "Le cortisol est au pic au réveil et la caféine agit 5–7 heures.",
          consiglio: "Attendez 60–90 min après le réveil pour le 1er café et évitez-en après 14h–14h30."
        }
      ]
    },
    fame_emotiva: {
      title: "Faim Physiologique vs Faim Émotionnelle",
      subtitle: "Apprendre à reconnaître les vrais signaux du corps sans culpabilité.",
      summary: "La faim biologique vient de l'estomac ; la faim nerveuse vient de l'ennui ou du stress.",
      points: [
        {
          titolo: "Comment les distinguer en 5 secondes",
          testo: "La vraie faim monte progressivement et accepte tout aliment sain. La faim émotionnelle est soudaine et réclame du sucré/salé précis.",
          consiglio: "Demandez-vous : 'Mangerais-je une pomme ou des légumes maintenant ?' Si non, ce n'est pas de la vraie faim."
        },
        {
          titolo: "La technique du verre d’eau et des 10 minutes",
          testo: "Une envie dopaminergique dure en moyenne 8 à 12 minutes avant de retomber.",
          consiglio: "Buvez un grand verre d'eau fraîche, sortez de la cuisine et marchez 10 minutes."
        }
      ]
    },
    digestione: {
      title: "Digestion, Mastication & Ballonnements",
      subtitle: "La digestion commence dans la bouche : gestes simples anti-gonflement.",
      summary: "Avaler trop vite fatigue l'estomac et provoque des fermentations intestinales.",
      points: [
        {
          titolo: "Rôle clé de la mastication et de la salive",
          testo: "L'estomac n'a pas de dents : bien mâcher active l'amylase salivaire et allège la digestion des féculents.",
          consiglio: "Mâchez chaque bouchée 15 à 20 fois."
        },
        {
          titolo: "Manger au calme active le parasympathique",
          testo: "Manger debout ou devant les écrans bloque la sécrétion d'enzymes digestives.",
          consiglio: "Asseyez-vous, respirez profondément 3 fois et mangez sans écrans."
        },
        {
          titolo: "Conseils pratiques pour les légumineuses",
          testo: "Les fibres fermentescibles peuvent causer des gaz si le microbiote n'est pas habitué.",
          consiglio: "Commencez par des lentilles corail, rincez bien les conserves et cuisez avec laurier ou graines de fenouil."
        }
      ]
    },
    sonno: {
      title: "Sommeil & Hormones de Récupération",
      subtitle: "Bien dormir fait partie intégrante de votre entraînement.",
      summary: "Manquer de sommeil augmente la faim et freine la perte de masse grasse.",
      points: [
        {
          titolo: "Impact du sommeil sur Ghréline & Leptine",
          testo: "Dormir moins de 7h augmente la ghréline (+25%, faim) et réduit la leptine (satiété), créant des envies de sucre.",
          consiglio: "Visez 7–8h de sommeil régulier pour contrôler l'appétit et préserver le muscle."
        },
        {
          titolo: "Le pic nocturne de l’hormone GH",
          testo: "Plus de 70% de l'hormone de croissance (GH) est sécrétée en sommeil profond NREM.",
          consiglio: "Couchez-vous à heure fixe et coupez les écrans 45 min avant de dormir."
        }
      ]
    },
    spezie: {
      title: "Épices, Herbes Aromatiques & Antioxydants",
      subtitle: "De petits ajouts qui transforment un plat en soutien métabolique.",
      summary: "Herbes et épices ont la plus forte densité en polyphénols au monde.",
      points: [
        {
          titolo: "Cannelle et sensibilité à l’insuline",
          testo: "La cannelle aide à capter le glucose musculaire et modère la glycémie post-repas.",
          consiglio: "Ajoutez ½ cuillère à café de cannelle dans le porridge, yaourt grec ou pomme cuite."
        },
        {
          titolo: "Curcuma + poivre noir : synergie anti-inflammatoire",
          testo: "La pipérine du poivre noir multiplie jusqu'à 20x l'absorption de la curcumine.",
          consiglio: "Associez toujours curcuma, pincée de poivre noir et un peu d'huile d'olive."
        },
        {
          titolo: "Romarin & sauge sur les viandes",
          testo: "Leurs antioxydants neutralisent les radicaux libres générés à haute température.",
          consiglio: "Faites mariner viandes et poissons avec herbes méditerranéennes avant cuisson."
        }
      ]
    },
    diario_libero: {
      title: "Gérer le Journal Libre & la Flexibilité",
      subtitle: "Conscience et liberté nutritionnelle sans anxiété.",
      summary: "Le Journal Libre est une boussole pour les repas à l'extérieur : visez la cohérence sur la journée, pas la perfection au gramme.",
      points: [
        {
          titolo: "Règle d’Or : Cohérence Globale, Pas Perfectionnisme",
          testo: "L'objectif clinique est de vous rapprocher de vos cibles Protéines, Glucides et Lipides en fin de journée.",
          consiglio: "Suivez la barre sombre en haut du journal : elle se met à jour en temps réel."
        },
        {
          titolo: "Priorité Absolue aux Protéines",
          testo: "Les jours libres, atteindre votre quota protéique reste la priorité n°1 pour protéger la masse maigre.",
          consiglio: "Construisez chaque repas autour d'une source protéique, puis ajustez glucides et lipides."
        },
        {
          titolo: "Repas à l’Extérieur & Restaurants",
          testo: "Au restaurant, ne renoncez pas au suivi : utilisez des estimations visuelles simples.",
          consiglio: "Repères : 1 assiette de pâtes ≈ 90–100g cru ; 1 filet viande/poisson (paume) ≈ 150g ; 1 c. à soupe d'huile ≈ 9–10g."
        },
        {
          titolo: "Poids Cuit vs Cru",
          testo: "En meal prep, activez l'option 'Poids Cuit' dans le journal pour appliquer automatiquement les rendements de cuisson.",
          consiglio: "Pâtes et riz doublent de poids (~2,2–2,4x) ; viandes et poissons perdent 15–20% d'eau."
        },
        {
          titolo: "Légumes Généreux & Zéro 'Jeûne Punitif'",
          testo: "Après un repas plus riche, ne sautez jamais le dîner : cela dérègle glycémie et cortisol.",
          consiglio: "Misez sur les légumes (en notant l'huile) et gardez un dîner léger à base de protéines et légumes."
        }
      ]
    },
    insalatone: {
      title: "Grandes Salades Complètes (Idéal Jours de Repos)",
      subtitle: "Satiété maximale, micronutriments et portions maîtrisées.",
      summary: "Les jours de repos ou de récupération, une grande salade bien construite cale durablement sans alourdir le bilan calorique.",
      points: [
        {
          titolo: "La Formule en 4 Étapes du Bol Équilibré",
          testo: "Une salade verte seule donne faim rapidement, tandis qu'une salade industrielle pleine de sauces dépasse vite 800 kcal. Assemblez 4 couches : 1) Base verte généreuse (laitue, roquette, épinards, concombre, fenouil) ; 2) Protéine maigre pesée (poulet, dinde, thon, crevettes, œufs, tofu, fromage cottage) ; 3) Glucides adaptés au repos (quinoa, épeautre, riz froid, pommes de terre, croûtons de seigle) ; 4) Bons lipides dosés (huile d'olive, avocat, noix, amandes, graines).",
          consiglio: "Dans le Livre de Recettes, vous trouverez 14 grandes salades affichées automatiquement les jours de repos."
        },
        {
          titolo: "Pourquoi les Jours de Repos (et Pas Avant un Effort Intense)",
          testo: "Les crudités apportent volume et fibres, parfaits pour la satiété au repos (ou lorsque kJ = 0). Avant une séance longue ou intense, trop de fibres crues ralentissent la digestion.",
          consiglio: "Gardez les grandes salades pour les jours de repos et privilégiez des plats plus compacts les jours de grosse charge."
        },
        {
          titolo: "Assaisonnements Malin vs Calories Cachées",
          testo: "L'huile versée à l'œil et les sauces prêtes peuvent doubler les calories du bol.",
          consiglio: "Pesez toujours la source de lipides, puis relevez avec jus de citron, vinaigre de cidre, moutarde douce, herbes fraîches et épices."
        }
      ]
    }
  },
  de: {
    chimica: {
      title: "Chemie, Mikroplastik & endokrine Disruptoren",
      subtitle: "Schütze dein Hormonsystem vor unsichtbaren Belastungen.",
      summary: "Die Qualität deiner Ernährung hängt auch von den Materialien beim Kochen und Aufbewahren ab.",
      points: [
        {
          titolo: "Beschädigte Antihaft-Pfannen (PFAS & PTFE)",
          testo: "Zerkratzte oder sich ablösende Beschichtungen sollten sofort aussortiert werden. Bei starker Hitze können Mikropartikel und PFAS-Verbindungen freigesetzt werden, die als endokrine Disruptoren den Hormon- und Schilddrüsenstoffwechsel belasten.",
          consiglio: "Nutze nur unbeschädigte Pfannen bei mittlerer Hitze oder wechsle zu inertem Edelstahl 18/10, Gusseisen oder zertifizierter Keramik."
        },
        {
          titolo: "PET-Flaschen und Sommerhitze",
          testo: "Einweg-PET-Flaschen sind zwar BPA-frei, doch bei Hitze (z. B. im geparkten Auto über 60–70 °C) wandern Antimon, Weichmacher und Nanoplastik deutlich schneller ins Wasser.",
          consiglio: "Lass Plastikflaschen nie in der prallen Sonne liegen. Für Alltag und Sport eignen sich Edelstahl- oder Glasflaschen optimal."
        },
        {
          titolo: "Pestizide: Wann Bio wirklich zählt",
          testo: "Du musst nicht alles in Bio-Qualität kaufen: Priorisiere dünnschalige oder poröse Sorten (Erdbeeren, Äpfel, Beeren, Trauben, Spinat). Früchte mit dicker Schale (Bananen, Avocados, Orangen) sind auch konventionell unproblematisch.",
          consiglio: "Obst und Gemüse immer gründlich unter fließendem Wasser abspülen – ein kurzes Bad mit etwas Natron entfernt Oberflächenrückstände zusätzlich."
        },
        {
          titolo: "Die Regel der kurzen Zutatenliste",
          testo: "Je weniger Zutaten auf dem Etikett stehen, desto naturbelassener ist das Produkt. Lange Listen aus Emulgatoren, Verdickungsmitteln und Aromen weisen auf hochverarbeitete Kost hin.",
          consiglio: "Hat ein Produkt mehr als 5 Zutaten oder unverständliche Zusatzstoffe, genieße es nur selten und bevorzuge frische Grundzutaten."
        }
      ]
    },
    cottura: {
      title: "Garmethoden: Nährstoffe bewahren, Schadstoffe vermeiden",
      subtitle: "Schonendes Kochen versorgt den Körper ohne unnötige Entzündungsreize.",
      summary: "Hitze verändert Lebensmittel: Sanftes Garen macht Speisen bekömmlich, Verbrennen erzeugt Schadstoffe.",
      points: [
        {
          titolo: "Bevorzugte schonende Garmethoden",
          testo: "Dämpfen ist ideal, denn hitzeempfindliche Vitamine (Vitamin C, B-Vitamine), Polyphenole und Mineralstoffe bleiben erhalten statt ins Kochwasser auszulaugen. Auch sanftes Schmoren und moderates Backen (150–175 °C) sind optimal.",
          consiglio: "Gemüse bissfest (al dente) garen: So bleiben mehr Vitamine erhalten und der Blutzuckeranstieg fällt sanfter aus."
        },
        {
          titolo: "Angebrannte Stellen (Acrylamid & PAK)",
          testo: "Stark gebräunte oder schwarze Stellen an Pizza, Toast, Bratkartoffeln und Grillfleisch enthalten Acrylamid, PAK und heterozyklische Amine – proentzündliche und potenziell schädliche Verbindungen.",
          consiglio: "Verbrannte Ränder immer großzügig wegschneiden und beim Backen möglichst unter 180 °C bleiben."
        },
        {
          titolo: "Richtiger Umgang mit nativem Olivenöl extra",
          testo: "Hochwertiges Olivenöl ist reich an Polyphenolen, sollte aber nie bis zum Rauchpunkt überhitzt werden (dabei entsteht reizendes Acrolein).",
          consiglio: "Zum Anbraten nur wenig Öl bei moderater Temperatur nutzen und den Hauptteil frisch kalt über das fertige Gericht träufeln."
        }
      ]
    },
    conservazione: {
      title: "Aufbewahrung & sicheres Meal Prep",
      subtitle: "Gesunde Mahlzeiten richtig kühlen, lagern und auftauen.",
      summary: "Vorkochen spart enorm viel Zeit, verlangt aber saubere Kühlketten gegen Keime.",
      points: [
        {
          titolo: "Die 2-Stunden-Abkühlregel",
          testo: "Gekochter Reis, Nudeln oder Fleisch sollten nicht stundenlang bei Raumtemperatur (Gefahrenzone 15–55 °C) stehen bleiben, da sich Bakterien dort rasant vermehren.",
          consiglio: "Gekochte Speisen flach in Glasbehälter portionieren, damit sie zügig abkühlen, und innerhalb von 60–90 Minuten kühl stellen."
        },
        {
          titolo: "Sicherheit bei gekochtem Reis (Bacillus cereus)",
          testo: "Bleibt gekochter Reis zu lange ungekühlt stehen, können sich Sporen von Bacillus cereus vermehren und hitzestabile Toxine bilden.",
          consiglio: "Gekochten Reis oder Getreide luftdicht im Kühlschrank lagern und innerhalb von 48–72 Stunden verbrauchen."
        },
        {
          titolo: "Richtiges Auftauen",
          testo: "Fleisch, Fisch oder fertige Gerichte nie über Stunden auf der Küchenplatte auftauen: Außen keimt es bereits, während der Kern noch gefroren ist.",
          consiglio: "Immer über Nacht im Kühlschrank auftauen oder direkt die Auftaufunktion nutzen."
        }
      ]
    },
    stagionalita: {
      title: "Saisonalität, Rotation & Vielfalt",
      subtitle: "Stärke dein Darmmikrobiom und optimiere die Mikronährstoffzufuhr.",
      summary: "Jeden Tag dieselben 4 Lebensmittel zu essen verarmt die Darmflora – Gesundheit lebt von Abwechslung.",
      points: [
        {
          titolo: "Warum saisonal essen mehr Nährstoffe liefert",
          testo: "Unter natürlichem Sonnenlicht gereiftes Saison-Gemüse enthält oft doppelt so viele Polyphenole, Flavonoide und Vitamine wie Treibhausware – bei besserem Geschmack.",
          consiglio: "Orientiere dich am Jahreskalender: im Winter Zitrusfrüchte, Kohlsorten und Radicchio; im Sommer Tomaten, Pfirsiche und Zucchini."
        },
        {
          titolo: "Abwechslung für das Mikrobiom",
          testo: "Immer nur Reis und Hähnchen reduziert die bakterielle Vielfalt im Darm. Verschiedene Körner (Dinkel, Gerste, Quinoa, Hafer, Buchweizen) nähren unterschiedliche nützliche Bakterienstämme.",
          consiglio: "Rotiere deine Eiweißquellen über die Woche: fetter Seefisch (Omega-3), mageres Fleisch, Eier, Hülsenfrüchte und Milchprodukte."
        },
        {
          titolo: "Die 5-Farben-Regel auf dem Teller",
          testo: "Jede Pflanzenfarbe liefert eigene Schutzstoffe: Rot (Lycopin), Orange (Beta-Carotin), Grün (Folsäure, Lutein), Blau/Violett (Anthocyane), Weiß (Quercetin, Allicin).",
          consiglio: "Kombiniere möglichst 3–4 verschiedene Pflanzenfarben pro Tag."
        }
      ]
    },
    idratazione: {
      title: "Strategische Flüssigkeitszufuhr in Alltag & Sport",
      subtitle: "Wasser ist dein erstes und wirksamstes Leistungs-Supplement.",
      summary: "Muskulatur besteht zu über 70 % aus Wasser: Schon leichtes Defizit senkt Kraft und Regeneration.",
      points: [
        {
          titolo: "Was Dehydrierung wirklich kostet",
          testo: "Bereits ein Flüssigkeitsverlust von 2 % des Körpergewichts (~1,4 kg bei 70 kg) reduziert Kraft und Ausdauer um 10–15 % und erhöht Puls sowie Krampfrisiko.",
          consiglio: "Nicht erst trinken, wenn Durst entsteht – Durst ist bereits ein spätes Warnsignal."
        },
        {
          titolo: "Wie viel Wasser brauchst du täglich?",
          testo: "Pauschale „2 Liter für alle“ greifen zu kurz. Der Grundbedarf liegt bei ca. 30–35 ml pro kg Körpergewicht (bei 70 kg = 2,1–2,4 L) plus 500–1000 ml pro Stunde intensivem Training.",
          consiglio: "Über den Tag verteilt in kleinen Schlucken trinken statt selten einen halben Liter auf einmal."
        },
        {
          titolo: "Morgen-Hydration & Urinfarben-Check",
          testo: "Über Nacht verliert der Körper Flüssigkeit über Atmung und Haut. 1–2 Gläser Wasser direkt nach dem Aufstehen bringen Kreislauf und Verdauung in Schwung.",
          consiglio: "Ideal ist helles Strohgelb – ist der Urin dunkelgelb, direkt zwei Gläser Wasser nachlegen."
        }
      ]
    },
    alcool: {
      title: "Alkohol, Muskelregeneration & Stoffwechsel",
      subtitle: "Die Wirkung von Ethanol verstehen und bewusst einordnen.",
      summary: "Der Körper behandelt Alkohol als vorrangigen Giftstoff – während des Abbaus pausiert die Fettverbrennung.",
      points: [
        {
          titolo: "Leere Kalorien & gestoppte Fettverbrennung",
          testo: "Alkohol liefert 7 kcal/g ohne Nährstoffe. Da er nicht gespeichert werden kann, priorisiert die Leber den Abbau und bremst vorübergehend die Fettverbrennung.",
          consiglio: "Meide Alkohol in den 24 Stunden rund um harte Trainingseinheiten oder Wettkämpfe."
        },
        {
          titolo: "Gebremste Muskelproteinsynthese & Tiefschlaf",
          testo: "Alkohol senkt die muskuläre Proteinsynthese um bis zu 25–30 % und zerstückelt den erholsamen Tiefschlaf sowie die nächtliche Wachstumshormon-Ausschüttung.",
          consiglio: "Wenn du abends etwas trinkst, höre mindestens 2 Stunden vor dem Schlafengehen damit auf."
        },
        {
          titolo: "Die 1:1-Regel & nicht auf leeren Magen",
          testo: "Alkohol entzieht dem Körper Flüssigkeit; auf nüchternen Magen schießt der Blutalkohol steil nach oben.",
          consiglio: "Zu jedem alkoholischen Getränk ein großes Glas Wasser trinken und Alkohol nur zu einer ausgewogenen Mahlzeit kombinieren."
        }
      ]
    },
    sale_iodato: {
      title: "Salz, Natrium, Sport & Jodsalz",
      subtitle: "Salz ist kein Feind: Richtig dosiert schützt es Schilddrüse und Leistung.",
      summary: "Kompletter Salzverzicht fördert Wassereinlagerungen und Schlappheit. WHO-Leitsatz: wenig Salz, aber jodiert.",
      points: [
        {
          titolo: "Warum JODSALZ für die Schilddrüse zählt",
          testo: "Jod ist unentbehrlich für die Schilddrüsenhormone T3 und T4, die deinen Grundumsatz steuern. Erwachsene brauchen ca. 150 µg täglich – unjodiertes Meersalz oder Himalaya-Salz deckt dies oft nicht.",
          consiglio: "Halte dich an die WHO-Empfehlung: „Wenig Salz, dafür konsequent JODSALZ“."
        },
        {
          titolo: "Natrium ist im Sport unverzichtbar",
          testo: "Zu wenig Salz aktiviert Aldosteron, verschlechtert Wassereinlagerungen und führt zu niedrigem Blutdruck, Müdigkeit und Krämpfen.",
          consiglio: "Würze hausgemachte Mahlzeiten normal – meide lieber verstecktes Salz in Fertigprodukten und Snacks."
        }
      ]
    },
    caffeina: {
      title: "Kaffee & Koffein: Warum maximal 3 Tassen pro Tag",
      subtitle: "Wachheit nutzen, ohne Rezeptoren und Schlafqualität zu belasten.",
      summary: "Bis zu 3 Tassen Kaffee pro Tag liefern wertvolle Polyphenole. Darüber hinaus leiden Cortisol und Schlaf.",
      points: [
        {
          titolo: "Warum 3 Tassen/Tag die EFSA-Obergrenze sind",
          testo: "Die EFSA empfiehlt für gesunde Erwachsene maximal 300–400 mg Koffein/Tag (etwa 3 Espressi). Höhere Mengen erhöhen Ruhe-Cortisol, Gewöhnung und hemmen die Eisenaufnahme.",
          consiglio: "Bleibe bei 2–3 über den Tag verteilten Tassen für Fokus ohne Nebenwirkungen."
        },
        {
          titolo: "Timing: Die 90-Minuten-Regel & Nachmittags-Stopp",
          testo: "Direkt nach dem Aufwachen ist der natürliche Cortisolspiegel ohnehin hoch, und Koffein hat eine Halbwertszeit von 5–7 Stunden.",
          consiglio: "Warte morgens 60–90 Minuten bis zum ersten Kaffee und lege nach 14:00–14:30 Uhr eine Koffeinpause ein."
        }
      ]
    },
    fame_emotiva: {
      title: "Körperlicher Hunger vs. emotionaler Appetit",
      subtitle: "Signale des Körpers ohne Schuldgefühle richtig deuten.",
      summary: "Körperlicher Hunger entsteht im Magen; emotionaler Hunger kommt durch Stress, Langeweile oder Dopamin-Suche.",
      points: [
        {
          titolo: "In 5 Sekunden unterscheiden",
          testo: "Echter Hunger baut sich langsam auf und lässt sich mit jeder vollwertigen Mahlzeit stillen. Emotionaler Appetit kommt schlagartig und verlangt gezielt nach Süßem oder Knabbereien.",
          consiglio: "Stell dir die Probe-Frage: „Hätte ich jetzt Lust auf einen Apfel oder Gemüse?“ Wenn nicht, ist es Stress oder Gewohnheit – kein echter Hunger."
        },
        {
          titolo: "Wasser- & 10-Minuten-Reset",
          testo: "Ein akuter Heißhunger-Impuls flaut meist nach 8–12 Minuten deutlich ab, wenn man den Reiz kurz unterbricht.",
          consiglio: "Trink ein großes Glas kaltes Wasser, verlass kurz die Küche und geh 10 Minuten an die frische Luft."
        }
      ]
    },
    digestione: {
      title: "Verdauung, Kauen & Völlegefühl vermeiden",
      subtitle: "Verdauung beginnt im Mund: einfache Gewohnheiten gegen Blähbauch.",
      summary: "Hastiges Herunterschlingen überlastet den Magen und fördert unangenehme Gärprozesse.",
      points: [
        {
          titolo: "Gründliches Kauen & Speichel-Amylase",
          testo: "Der Magen hat keine Zähne. Große Bissen gären leichter im Dickdarm, während der Speichel bereits im Mund beginnt, Stärke vorzuverdauen.",
          consiglio: "Jeden Bissen 15–20-mal kauen – besonders Pasta, Reis und Vollkorn werden so viel bekömmlicher."
        },
        {
          titolo: "In Ruhe essen aktiviert die Verdauung",
          testo: "Im Stehen, unter Zeitdruck oder vor E-Mails zu essen hält den Körper im Stressmodus und drosselt die Magen-Darm-Durchblutung.",
          consiglio: "Im Sitzen essen, vor dem ersten Bissen drei ruhige Atemzüge nehmen und Bildschirme kurz zur Seite legen."
        },
        {
          titolo: "Praxistipps für Hülsenfrüchte",
          testo: "Hülsenfrüchte enthalten fermentierbare Ballaststoffe, an die sich der Darm erst gewöhnen muss.",
          consiglio: "Mit geschälten roten Linsen beginnen, Konserven gründlich abspülen und mit Lorbeer oder Fenchelsamen zubereiten."
        }
      ]
    },
    sonno: {
      title: "Schlaf & Regenerationshormone",
      subtitle: "Erholsamer Schlaf ist fester Teil von Training und Ernährung.",
      summary: "Schlafmangel steigert das Hungergefühl und bremst den Fettabbau – Schlaf ist ein Stoffwechsel-Grundpfeiler.",
      points: [
        {
          titolo: "Einfluss auf Ghrelin & Leptin",
          testo: "Weniger als 7 Stunden Schlaf erhöhen Ghrelin (Hungerhormon) um ca. 25 % und senken Leptin (Sättigung), was tagsüber Heißhunger begünstigt.",
          consiglio: "Peile konstant 7–8 Stunden guten Schlaf an, um Appetit und Muskelmasse stabil zu halten."
        },
        {
          titolo: "Nächtliche Wachstumshormon-Spitze (GH)",
          testo: "Über 70 % des täglichen GH werden im Tiefschlaf ausgeschüttet – entscheidend für Muskelreparatur und Fettstoffwechsel.",
          consiglio: "Feste Schlafenszeiten einhalten und 45 Minuten vor dem Schlafen grelle Bildschirme meiden."
        }
      ]
    },
    spezie: {
      title: "Gewürze, Kräuter & tägliche Antioxidantien",
      subtitle: "Kleine Zusätze, die Alltagsmahlzeiten stoffwechselaktiv aufwerten.",
      summary: "Kräuter und Gewürze besitzen eine extrem hohe Polyphenol-Dichte – großzügig einsetzen!",
      points: [
        {
          titolo: "Zimt & Insulinsensitivität",
          testo: "Polyphenole im Zimt unterstützen die Glukoseaufnahme in die Muskelzelle und glätten Blutzuckerspitzen nach dem Essen.",
          consiglio: "Einen halben Teelöffel Zimt in Haferflocken, griechischen Joghurt oder Bratapfel rühren."
        },
        {
          titolo: "Kurkuma + schwarzer Pfeffer",
          testo: "Curcumin wirkt stark entzündungshemmend; Piperin aus schwarzem Pfeffer erhöht die Aufnahme im Darm deutlich.",
          consiglio: "Kurkuma immer mit einer Prise schwarzem Pfeffer und etwas gutem Fett (z. B. Olivenöl) kombinieren."
        },
        {
          titolo: "Rosmarin & Salbei beim Braten",
          testo: "Die Antioxidantien in mediterranen Kräutern reduzieren freie Radikale beim scharfen Anbraten von Fleisch oder Fisch.",
          consiglio: "Fleisch und Fisch vor dem Garen kurz mit frischen oder getrockneten Kräutern marinieren."
        }
      ]
    },
    diario_libero: {
      title: "Freies Tagebuch & flexible Alltagspraxis",
      subtitle: "Ernährungsbewusstsein und Freiheit ohne Waagen-Stress.",
      summary: "Das Freie Tagebuch ist dein Kompass für Restaurant, Reisen oder eigene Rezepte: Ziel ist Kontinuität am Tagesende.",
      points: [
        {
          titolo: "Goldene Regel: Gesamtbild statt Perfektion",
          testo: "Das Freie Tagebuch soll keinen Druck erzeugen: Ziele darauf ab, am Tagesende nahe an deinen Eiweiß-, Kohlenhydrat- und Fett-Zielen zu landen.",
          consiglio: "Orientiere dich an der dunklen Tagesleiste oben – sie aktualisiert sich nach jedem Eintrag live."
        },
        {
          titolo: "Top-Priorität: Tägliches Eiweißziel",
          testo: "An flexiblen Tagen hat das Eiweißziel Vorrang, um Muskelmasse zu schützen und lange satt zu bleiben.",
          consiglio: "Baue jede Mahlzeit zuerst um eine gute Proteinquelle und ergänze dann Kohlenhydrate und Fette passend zu deiner Aktivität."
        },
        {
          titolo: "Auswärts essen & Restaurant",
          testo: "Lass das Tracking im Restaurant nicht aus Angst vor Ungenauigkeit weg – einfache Schätzwerte reichen völlig.",
          consiglio: "Faustregeln: 1 Teller Pasta ≈ 90–100 g roh; 1 handgroßes Stück Fleisch/Fisch ≈ 150 g; 1 EL Olivenöl ≈ 9–10 g."
        },
        {
          titolo: "Gekochtes vs. rohes Gewicht",
          testo: "Wenn du für mehrere Tage oder die Familie vorkochst, schalte im Tagebuch einfach auf „Gekocht“ um – der Garfaktor wird automatisch berücksichtigt.",
          consiglio: "Pasta und Reis verdoppeln ihr Gewicht etwa (ca. 2,2–2,4x), Fleisch und Fisch verlieren beim Garen ca. 15–20 % Wasser."
        },
        {
          titolo: "Viel Gemüse & kein „Straf-Fasten“",
          testo: "War das Mittagessen einmal üppiger, lass das Abendessen niemals komplett aus – Fasten aus schlechtem Gewissen treibt Cortisol und Heißhunger hoch.",
          consiglio: "Iss reichlich rohes oder gedämpftes Gemüse (Öl mitberechnen) und eine leichte, eiweißbetonte Abendmahlzeit."
        }
      ]
    },
    insalatone: {
      title: "Komplette Salatteller (Ideal für Ruhetage)",
      subtitle: "Hohe Sättigung, viele Mikronährstoffe und exakte Makros.",
      summary: "An Ruhe- oder Regenerationstagen sorgt eine richtig aufgebaute Bowl für langanhaltende Sättigung bei kontrollierten Kalorien.",
      points: [
        {
          titolo: "Die 4-Schichten-Formel für ausgewogene Salate",
          testo: "Reiner Blattsalat macht schnell wieder hungrig, fertige Dressings treiben die Kalorien hoch. Nutze 4 Bausteine: 1) Viel Rohkost & Grünzeug (Salat, Rucola, Spinat, Gurke, Fenchel); 2) Abgewogene Proteinquelle (Hähnchen, Pute, Thunfisch, Garnelen, Eier, Tofu, Hüttenkäse); 3) Dosierte Kohlenhydrate (Quinoa, Dinkel, kalter Reis, Kartoffeln, Roggencroutons); 4) Abgemessene Fette (Olivenöl, Avocado, Walnüsse, Mandeln, Kerne).",
          consiglio: "An Ruhetagen findest du im Rezeptbuch automatisch 14 passende Salatteller exakt auf deine Ziele berechnet."
        },
        {
          titolo: "Warum an Ruhetagen (und nicht vor harten Einheiten)",
          testo: "Rohkost liefert viel Volumen und Ballaststoffe – ideal zur Sättigung an Ruhetagen (oder bei kJ = 0). Vor intensiven Trainings verlangsamen viele Rohfasern jedoch die Magenentleerung.",
          consiglio: "Nutze Salatteller an Ruhetagen und wähle vor intensiven Einheiten leicht verdauliche Mahlzeiten."
        },
        {
          titolo: "Clevere Dressings statt versteckter Kalorien",
          testo: "Frei gegossenes Öl oder fertige Saucen verdoppeln oft unbemerkt die Kalorien.",
          consiglio: "Fettquelle immer abwiegen und mit Zitronensaft, Apfelessig, Kräutern, etwas Senf und Gewürzen kalorienfrei würzen."
        }
      ]
    }
  }
};

function localizeTipItem(item, lang) {
  if (!lang || lang === 'it') return item;
  const tr = CONSIGLI_TR[lang]?.[item.id];
  if (!tr) return item;
  return {
    ...item,
    title: tr.title || item.title,
    subtitle: tr.subtitle || item.subtitle,
    summary: tr.summary || item.summary,
    points: tr.points || item.points,
  };
}

export function TipsTab({ lang = "it" }) {
  const [activeCat, setActiveCat] = useState("all");
  const [search, setSearch] = useState("");
  const [expandedIds, setExpandedIds] = useState({});

  const toggleExpand = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredData = useMemo(() => {
    return CONSIGLI_DATA
      .map((item) => localizeTipItem(item, lang))
      .filter((item) => {
        const matchCat = activeCat === "all" || item.category === activeCat;
        const q = search.trim().toLowerCase();
        const matchSearch =
          !q ||
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.points.some((p) => p.titolo.toLowerCase().includes(q) || p.testo.toLowerCase().includes(q));
        return matchCat && matchSearch;
      });
  }, [activeCat, search, lang]);

  return (
    <View style={{ marginBottom: 30 }}>
      {/* Intestazione */}
      <View style={{ marginBottom: 14 }}>
        <Text style={s.sec}>💡 {lang === 'de' ? 'Leitfaden & Tipps von Federico Baldassarre' : lang === 'fr' ? 'Guide & Conseils de Federico Baldassarre' : lang === 'en' ? 'Guide & Tips by Federico Baldassarre' : 'Guida & Consigli di Federico Baldassarre'}</Text>
        <Text style={{ fontSize: 13, color: "#475569", lineHeight: 18 }}>
          {lang === 'de' ? 'Praxisnahe Empfehlungen auf wissenschaftlicher Basis für Wohlbefinden, Lebensmittelsicherheit und sportliche Regeneration.' : lang === 'fr' ? 'Recommandations pratiques basées sur des données scientifiques pour optimiser le bien-être, la sécurité alimentaire et la récupération sportive.' : lang === 'en' ? 'Practical recommendations based on scientific evidence to optimize well-being, food safety, and athletic recovery.' : 'Raccomandazioni pratiche basate su evidenze scientifiche per ottimizzare il benessere, la sicurezza alimentare e il recupero sportivo.'}
        </Text>
      </View>

      {/* Barra Ricerca Rapida */}
      <View style={{ marginBottom: 12 }}>
        <TextInput
          style={[s.inp, { textAlign: "left", fontSize: 13, paddingHorizontal: 12, outlineStyle: "none" }]}
          placeholder={lang === 'de' ? '🔍 Nach Thema suchen (z. B. Mikroplastik, Salz, Schlaf...)' : lang === 'fr' ? '🔍 Rechercher par thème (ex. microplastiques, sel, sommeil...)' : lang === 'en' ? '🔍 Search by topic (e.g. microplastics, salt, sleep...)' : '🔍 Cerca per argomento (es. microplastiche, sale, sonno...)'}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* Filtri Categoria a Scorrimento Orizzontale */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingVertical: 2, paddingHorizontal: 2 }}
        style={{ marginBottom: 16 }}
      >
        {[
          ["all", lang === 'de' ? "Alle (14)" : lang === 'fr' ? "Tous (14)" : lang === 'en' ? "All (14)" : "Tutte (14)"],
          ["cucina", lang === 'de' ? "🍳 Küche & Lebensmittel" : lang === 'fr' ? "🍳 Cuisine & Alimentation" : lang === 'en' ? "🍳 Kitchen & Food" : "🍳 Cucina & Cibo"],
          ["corpo", lang === 'de' ? "🧬 Gesundheit & Körper" : lang === 'fr' ? "🧬 Santé & Corps" : lang === 'en' ? "🧬 Health & Body" : "🧬 Salute & Corpo"],
          ["abitudini", lang === 'de' ? "🧘 Lebensstil" : lang === 'fr' ? "🧘 Mode de Vie" : lang === 'en' ? "🧘 Lifestyle" : "🧘 Stile di Vita"],
        ].map(([catKey, catLbl]) => {
          const isAct = activeCat === catKey;
          return (
            <TouchableOpacity
              key={catKey}
              onPress={() => setActiveCat(catKey)}
              style={[
                s.chip,
                isAct && s.chipAct,
                { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 20, flexShrink: 0 },
              ]}
            >
              <Text style={[s.cTxt, isAct && s.cTxtAct, { fontSize: 12, fontWeight: isAct ? "bold" : "600" }]}>
                {catLbl}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Lista Schede Tematiche Accordion */}
      {filteredData.map((item) => {
        const isExp = Boolean(expandedIds[item.id]);
        return (
          <View
            key={item.id}
            style={[
              s.card,
              {
                padding: 14,
                marginBottom: 14,
                borderColor: item.border,
                backgroundColor: "#FFFFFF",
              },
            ]}
          >
            {/* Header Cliccabile */}
            <TouchableOpacity
              onPress={() => toggleExpand(item.id)}
              style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}
            >
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
                  <Text style={{ fontSize: 18 }}>{item.icon}</Text>
                  <Text style={{ fontSize: 14.5, fontWeight: "800", color: "#0F172A", flex: 1 }}>
                    {item.title}
                  </Text>
                </View>
                <Text style={{ fontSize: 12, color: "#64748B", marginTop: 1 }}>
                  {item.subtitle}
                </Text>
              </View>
              <View
                style={{
                  backgroundColor: item.badgeBg,
                  paddingVertical: 3,
                  paddingHorizontal: 8,
                  borderRadius: 6,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ fontSize: 11.5, fontWeight: "bold", color: item.badgeColor }}>
                  {isExp ? (lang === 'de' ? '▲ Schließen' : lang === 'fr' ? '▲ Fermer' : lang === 'en' ? '▲ Close' : '▲ Chiudi') : (lang === 'de' ? '▼ Lesen' : lang === 'fr' ? '▼ Lire' : lang === 'en' ? '▼ Read' : '▼ Leggi')}
                </Text>
              </View>
            </TouchableOpacity>

            {/* Dettagli Espansi (Regola d'Oro e Punti di Approfondimento) */}
            {isExp ? (
              <View style={{ marginTop: 12 }}>
                {/* Sommario Regola d'Oro */}
                <View
                  style={{
                    backgroundColor: item.color,
                    borderRadius: 8,
                    padding: 10,
                    marginBottom: 12,
                    borderLeftWidth: 3,
                    borderLeftColor: item.badgeColor,
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: "700", color: item.badgeColor, marginBottom: 2 }}>
                    ✨ {lang === 'de' ? 'DIE GOLDENE REGEL:' : lang === 'fr' ? 'LA RÈGLE D’OR :' : lang === 'en' ? 'THE GOLDEN RULE:' : 'LA REGOLA D’ORO:'}
                  </Text>
                  <Text style={{ fontSize: 12, color: "#1E293B", lineHeight: 17 }}>
                    {item.summary}
                  </Text>
                </View>

                {/* Punti Dettagliati */}
                <View style={{ gap: 12 }}>
                  {item.points.map((p, pIdx) => (
                    <View
                      key={pIdx}
                      style={{
                        backgroundColor: "#F8FAFC",
                        borderRadius: 8,
                        padding: 10,
                        borderWidth: 1,
                        borderColor: "#E2E8F0",
                      }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: "bold", color: "#0F172A", marginBottom: 4 }}>
                        • {p.titolo}
                      </Text>
                      <Text style={{ fontSize: 12, color: "#334155", lineHeight: 17, marginBottom: 6 }}>
                        {p.testo}
                      </Text>
                      {p.consiglio ? (
                        <View style={{ backgroundColor: "#FFFFFF", padding: 8, borderRadius: 6, borderLeftWidth: 2, borderLeftColor: LIME_DARK }}>
                          <Text style={{ fontSize: 11.5, color: "#15803D", fontWeight: "600" }}>
                            💡 {lang === 'de' ? 'Praxistipp: ' : lang === 'fr' ? 'Conseil pratique : ' : lang === 'en' ? 'Practical tip: ' : 'Consiglio pratico: '}<Text style={{ fontWeight: "400", color: "#334155" }}>{p.consiglio}</Text>
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
