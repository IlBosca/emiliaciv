export interface WikiEntry {
  desc: string;
  wikiUrl: string;
  wikiLabel?: string;
}

export interface WonderDetail extends WikiEntry {
  shortTitle: string;
  category: "Patrimonio Culturale" | "Patrimonio Naturale";
  unescoId: number;
  unescoCriteria: string;
  era: string;
  keyMetricLabel: string;
  keyMetricValue: string;
  keyMetricSub: string;
  history: string[];
  highlights: { title: string; detail: string }[];
  quote: string;
  officialUrl: string;
  officialLabel: string;
  unescoUrl: string;
  relatedComuni: string[];
  relatedParkIds?: string[];
}

/**
 * Siti Patrimonio UNESCO dell'Emilia-Romagna (5 siti ufficiali).
 */
export const WONDERS_CATALOG: Record<string, WonderDetail> = {
  unesco_bo: {
    shortTitle: "Portici di Bologna",
    category: "Patrimonio Culturale",
    unescoId: 1650,
    unescoCriteria: "Criterio (iv)",
    era: "XI – XX secolo",
    keyMetricLabel: "ESTENSIONE",
    keyMetricValue: "62 km",
    keyMetricSub: "di cui ~40 km nel centro storico",
    desc: "Rete storica di circa 62 km di portici urbani (quasi 40 km nel centro storico, oltre al portico di San Luca lungo 3,8 km), simbolo architettonico e spazio pubblico di Bologna dal Basso Medioevo (Patrimonio UNESCO dal 2021).",
    history: [
      "I portici bolognesi nacquero nell'Alto Medioevo come ampliamento spontaneo delle abitazioni private — gli sporti in legno costruiti sopra le botteghe per accogliere studenti e artigiani attirati dallo Studium fondato nel 1088.",
      "Con lo statuto comunale del 1288 la città rese obbligatoria l'altezza minima di 7 piedi bolognesi (~2,66 m) affinché vi potesse passare un uomo a cavallo: un accordo unico tra diritto pubblico e proprietà privata che fece dei portici spazi coperti aperti a tutti.",
      "Tra XVII e XVIII secolo fu eretto il tratto più scenografico: il Portico di San Luca (3.796 metri e 666 arcate), che unisce la città al Santuario sul Colle della Guardia come grande percorso processionale barocco."
    ],
    highlights: [
      { title: "Portico di San Luca", detail: "Il portico più lungo del mondo: 666 archi per 3,8 km fino alla basilica sul colle." },
      { title: "Portici lignei di Corte Isolani", detail: "Rare travature medievali in quercia alte oltre nove metri in Strada Maggiore." },
      { title: "Pavaglione e Archiginnasio", detail: "Elegante galleria cinquecentesca attorno all'antica sede dell'Università di Bologna." },
      { title: "Portico della Certosa", detail: "Braccio monumentale neoclassico verso il cimitero e i quartieri occidentali." }
    ],
    quote: "«A Bologna la strada entra dentro le case e le case si offrono riparate alla vita della città.»",
    wikiUrl: "https://it.wikipedia.org/wiki/Portici_di_Bologna",
    wikiLabel: "Portici di Bologna",
    officialUrl: "https://portici.comune.bologna.it/",
    officialLabel: "Portale Portici di Bologna",
    unescoUrl: "https://whc.unesco.org/en/list/1650/",
    relatedComuni: ["Bologna"],
  },
  unesco_ra: {
    shortTitle: "Monumenti di Ravenna",
    category: "Patrimonio Culturale",
    unescoId: 788,
    unescoCriteria: "Criteri (i)(ii)(iii)(iv)",
    era: "V – VI secolo d.C.",
    keyMetricLabel: "EDIFICI UNESCO",
    keyMetricValue: "8 monumenti",
    keyMetricSub: "arte paleocristiana e bizantina",
    desc: "Otto edifici monumentali del V e VI secolo (tra cui San Vitale, il Mausoleo di Galla Placidia, i Battisteri e Sant'Apollinare), celebri nel mondo per i mosaici tardo-antichi e bizantini (Patrimonio UNESCO dal 1996).",
    history: [
      "Nel 402 d.C. l'imperatore Onorio trasferì la capitale dell'Impero Romano d'Occidente da Milano a Ravenna, protetta dalle lagune e collegata al Mediterraneo dal porto militare di Classe.",
      "Prima sotto la reggenza di Galla Placidia, poi con il re ostrogoto Teodorico e infine con la riconquista bizantina di Giustiniano (540 d.C.), la città divenne il crocevia tra tradizione romana e iconografia greco-orientale.",
      "L'esterno sobrio in sottili laterizi locali racchiude pareti interamente rivestite di tessere vitree e foglia d'oro, conservando il più straordinario ciclo musivo dell'Europa tardo-antica."
    ],
    highlights: [
      { title: "Basilica di San Vitale", detail: "Capolavoro ottagonale giustinianeo con i celebri pannelli imperiali di Giustiniano e Teodora." },
      { title: "Mausoleo di Galla Placidia", detail: "Scrigno cruciforme del V secolo celebre per la volta stellata in lapislazzuli e oro." },
      { title: "Sant'Apollinare Nuovo e in Classe", detail: "Processioni dei martiri, cortei di vergini e abside pastorale tra pinete e mare." },
      { title: "Battistero Neoniano e degli Ariani", detail: "Due cupole gemelle che raccontano il dialogo cristiano tra età imperiale e Teodorico." }
    ],
    quote: "«Sotto la scorza umile del mattone, Ravenna custodisce cieli d'oro e luce mediterranea.»",
    wikiUrl: "https://it.wikipedia.org/wiki/Monumenti_paleocristiani_di_Ravenna",
    wikiLabel: "Monumenti paleocristiani di Ravenna",
    officialUrl: "https://www.ravennamosaici.it/",
    officialLabel: "Ravenna Mosaici",
    unescoUrl: "https://whc.unesco.org/en/list/788/",
    relatedComuni: ["Ravenna"],
  },
  unesco_mo: {
    shortTitle: "Duomo e Ghirlandina",
    category: "Patrimonio Culturale",
    unescoId: 827,
    unescoCriteria: "Criteri (i)(ii)(iii)(iv)",
    era: "XI – XIV secolo",
    keyMetricLabel: "TORRE CIVICA",
    keyMetricValue: "89,3 m",
    keyMetricSub: "Ghirlandina con guglia ottagonale",
    desc: "Capolavoro dell'architettura romanica fondato nel 1099 dall'architetto Lanfranco e scolpito da Wiligelmo, insieme alla torre civica Ghirlandina (89 m) e a Piazza Grande (Patrimonio UNESCO dal 1997).",
    history: [
      "Nel 1099 la cittadinanza di Modena decise di riedificare la cattedrale sopra la tomba del patrono San Geminiano, affidando il cantiere all'architetto Lanfranco e le sculture al maestro Wiligelmo — caso rarissimo in cui due artisti medievali sono celebrati per nome sulle lapidi.",
      "La facciata in marmo bianco e pietra d'Istria di recupero romano fonde architettura e racconto popolare: le lastre della Genesi lungo i portali mostrano una forza espressiva che inaugurò il Romanico padano.",
      "Accanto al fianco orientale s'innalza la Ghirlandina, torre campanaria e simbolo civico completata nel 1319 da Arrigo da Campione con la slanciata guglia ottagonale circondata dalle due balaustre a ghirlanda."
    ],
    highlights: [
      { title: "Rilievi di Wiligelmo", detail: "Le quattro grandi lastre della Genesi e i leoni stilofori dei portali." },
      { title: "Torre Ghirlandina", detail: "89,3 metri di marmo chiaro a guardia della Pianura Padana e del Secchia." },
      { title: "Piazza Grande e Pietra Ringadora", detail: "Cuore civico dove il libero Comune proclamava decreti, mercati e sentenze." },
      { title: "Pontile e Porta della Pescheria", detail: "Sculture dei Maestri Campionesi e l'antico ciclo arturiano inciso sul portale nord." }
    ],
    quote: "«Tra i marmi risplende il tuo onore, o Lanfranco; e per le tue sculture oggi splende la fama di Wiligelmo.»",
    wikiUrl: "https://it.wikipedia.org/wiki/Duomo_di_Modena",
    wikiLabel: "Duomo, Ghirlandina e Piazza Grande",
    officialUrl: "https://duomodimodena.it/",
    officialLabel: "Sito Ufficiale Duomo di Modena",
    unescoUrl: "https://whc.unesco.org/en/list/827/",
    relatedComuni: ["Modena"],
  },
  unesco_fe: {
    shortTitle: "Ferrara e Delta del Po",
    category: "Patrimonio Culturale",
    unescoId: 733,
    unescoCriteria: "Criteri (ii)(iii)(iv)(v)(vi)",
    era: "XIV – XVI secolo",
    keyMetricLabel: "ADDIZIONE ERCULEA",
    keyMetricValue: "1492",
    keyMetricSub: "primo piano urbanistico moderno",
    desc: "Capitale estense e prima città moderna d'Europa grazie all'Addizione Erculea di Biagio Rossetti (fine XV sec.), inscritta all'UNESCO nel 1995 insieme al paesaggio culturale del Delta del Po.",
    history: [
      "Intorno al Castello Estense — fortezza a quattro torri circondata dal fossato d'acqua eretta nel 1385 dopo una rivolta popolare — la signoria degli Este trasformò Ferrara in una delle corti più raffinate del Rinascimento italiano.",
      "Nel 1492 il duca Ercole I affidò a Biagio Rossetti l'ampliamento settentrionale della città: l'Addizione Erculea introdusse vie rettilinee, assi prospettici e il Quadrivio degli Angeli con il celebre Palazzo dei Diamanti.",
      "Nel 1999 l'UNESCO estese il riconoscimento alle Delizie Estensi (come Mesola, Belriguardo e Pomposa) e al paesaggio anfibio del Delta del Po, plasmato nei secoli da argini, valli salmastre e bonifiche."
    ],
    highlights: [
      { title: "Castello Estense", detail: "Simbolo cittadino circondato dal fossato, con ponti levatoi e sale affrescate." },
      { title: "Palazzo dei Diamanti e Via degli Angeli", detail: "Cuore prospettico dell'Addizione Erculea con 8.500 bugne in marmo rosa." },
      { title: "Mura e Palazzo Schifanoia", detail: "Ciclo astrologico dei Mesi dipinto da Cosmè Tura e Francesco del Cossa." },
      { title: "Delta del Po e Delizie Estensi", detail: "Residenze di corte tra Comacchio, Mesola e gli antichi rami del Grande Fiume." }
    ],
    quote: "«Prima città moderna d'Europa, nata dal dialogo tra prospettiva rinascimentale, mattoni e acque del Po.»",
    wikiUrl: "https://it.wikipedia.org/wiki/Ferrara,_citt%C3%A0_del_Rinascimento,_e_il_suo_Delta_del_Po",
    wikiLabel: "Ferrara e il Delta del Po",
    officialUrl: "https://www.castelloestense.it/it",
    officialLabel: "Castello Estense (Sito Ufficiale)",
    unescoUrl: "https://whc.unesco.org/en/list/733/",
    relatedComuni: ["Ferrara", "Comacchio"],
    relatedParkIds: ["pr_delta_po"],
  },
  unesco_gessi: {
    shortTitle: "Grotte e Gessi Appennino",
    category: "Patrimonio Naturale",
    unescoId: 1692,
    unescoCriteria: "Criterio (viii)",
    era: "Messiniano (~6 mln anni fa) e Triassico",
    keyMetricLabel: "GROTTE CATALOGATE",
    keyMetricValue: "> 900",
    keyMetricSub: "oltre 100 km di gallerie nei gessi",
    desc: "Sito naturale seriale UNESCO dal 2023 che tutela gli straordinari fenomeni carsici nelle evaporiti gessose dell'Appennino settentrionale, tra i Gessi Triassici reggiani, i Gessi Bolognesi e la Vena del Gesso Romagnola.",
    history: [
      "Circa sei milioni di anni fa, durante la crisi di salinità del Messiniano, il prosciugamento ciclico del bacino mediterraneo depositò spessi banchi di cristalli di selenite che l'orogenesi appenninica sollevò poi in spettacolari dorsali argentee.",
      "Sciogliendosi dieci volte più velocemente del calcare, il gesso ha generato in tempi geologicamente brevi doline, inghiottitoi, risorgive e oltre novecento grotte esplorate dagli speleologi sin dai primi studi naturalistici di Luigi Fantini e Ulisse Aldrovandi.",
      "Nell'Appennino reggiano affiorano inoltre i rarissimi Gessi Triassici (~200 milioni di anni fa) con l'alta valle del Secchia e le sorgenti salse di Poiano, rendendo il sito seriale il riferimento mondiale per il carsismo evaporitico."
    ],
    highlights: [
      { title: "Vena del Gesso Romagnola", detail: "Dorsale argentea continua di 25 km tra Imola, Brisighella e la Grotta Tanaccia." },
      { title: "Gessi Bolognesi e Grotta della Spipola", detail: "Il più esteso sistema ipogeo nei gessi d'Europa, alle porte di Bologna." },
      { title: "Gessi Triassici e Fonti di Poiano", detail: "Affioramenti antichi nell'alta Val Secchia con la maggiore risorgiva salina regionale." },
      { title: "Monte Mauro e Ripa della Moia", detail: "Falesie di cristalli di selenite geminati a coda di rondine e fauna cavernicola endemica." }
    ],
    quote: "«Mari fossili trasformati in cristalli di selenite che l'acqua scolpisce più in fretta di ogni altra roccia.»",
    wikiUrl: "https://it.wikipedia.org/wiki/Carsismo_e_grotte_evaporitiche_dell%27Appennino_settentrionale",
    wikiLabel: "Carsismo e grotte evaporitiche",
    officialUrl: "https://www.parchiromagna.it/",
    officialLabel: "Parchi e Riserve della Romagna",
    unescoUrl: "https://whc.unesco.org/en/list/1692/",
    relatedComuni: ["Castelnovo ne' Monti", "Brisighella", "San Lazzaro di Savena"],
    relatedParkIds: ["pr_vena_gesso", "pr_gessi_bo", "pn_appennino"],
  },
};

/**
 * Voci Wikipedia dei 17 Parchi Nazionali, Interregionali e Regionali in Emilia-Romagna.
 */
export const PARKS_WIKI: Record<string, string> = {
  pn_casentinesi:
    "https://it.wikipedia.org/wiki/Parco_nazionale_delle_Foreste_Casentinesi,_Monte_Falterona_e_Campigna",
  pn_appennino:
    "https://it.wikipedia.org/wiki/Parco_nazionale_dell%27Appennino_Tosco-Emiliano",
  pi_sasso_simone:
    "https://it.wikipedia.org/wiki/Parco_naturale_regionale_del_Sasso_Simone_e_Simoncello",
  pr_delta_po:
    "https://it.wikipedia.org/wiki/Parco_regionale_del_Delta_del_Po_dell%27Emilia-Romagna",
  pr_cento_laghi:
    "https://it.wikipedia.org/wiki/Parco_regionale_delle_Valli_del_Cedra_e_del_Parma",
  pr_frignano:
    "https://it.wikipedia.org/wiki/Parco_regionale_dell%27Alto_Appennino_Modenese",
  pr_monte_sole:
    "https://it.wikipedia.org/wiki/Parco_regionale_storico_di_Monte_Sole",
  pr_vena_gesso:
    "https://it.wikipedia.org/wiki/Parco_regionale_della_Vena_del_Gesso_Romagnola",
  pr_gessi_bo:
    "https://it.wikipedia.org/wiki/Parco_regionale_dei_Gessi_Bolognesi_e_Calanchi_dell%27Abbadessa",
  pr_corno_scale:
    "https://it.wikipedia.org/wiki/Parco_regionale_del_Corno_alle_Scale",
  pr_trebbia:
    "https://it.wikipedia.org/wiki/Parco_regionale_fluviale_del_Trebbia",
  pr_suviana:
    "https://it.wikipedia.org/wiki/Parco_regionale_dei_laghi_di_Suviana_e_Brasimone",
  pr_taro:
    "https://it.wikipedia.org/wiki/Parco_fluviale_regionale_del_Taro",
  pr_stirone:
    "https://it.wikipedia.org/wiki/Parco_regionale_dello_Stirone_e_del_Piacenziano",
  pr_carrega:
    "https://it.wikipedia.org/wiki/Parco_naturale_regionale_dei_Boschi_di_Carrega",
  pr_roccamalatina:
    "https://it.wikipedia.org/wiki/Parco_regionale_dei_Sassi_di_Roccamalatina",
  pr_monteveglio:
    "https://it.wikipedia.org/wiki/Parco_regionale_dell%27Abbazia_di_Monteveglio",
};

/**
 * Schede sintetiche e link Wikipedia per le principali città (31 SLL ER, 4 SLL di confine e centri storici notevoli).
 * Chiavi normalizzate in minuscolo.
 */
export const CITIES_CATALOG: Record<string, WikiEntry> = {
  bologna: {
    desc: "Capoluogo regionale e snodo ferroviario e universitario d'Europa: sede dell'Alma Mater Studiorum (1088), celebra le Due Torri, Piazza Maggiore, San Petronio e i Portici UNESCO.",
    wikiUrl: "https://it.wikipedia.org/wiki/Bologna",
  },
  parma: {
    desc: "Capitale storica del Ducato farnesiano e borbonico, celebre per il Battistero di Benedetto Antelami, il Teatro Regio, la tradizione musicale di Verdi e Toscanini e la filiera della Food Valley.",
    wikiUrl: "https://it.wikipedia.org/wiki/Parma",
  },
  modena: {
    desc: "Antica capitale del Ducato d'Este, custodisce il Duomo e la Ghirlandina UNESCO insieme all'Accademia Militare, al cuore della Motor Valley e alla gastronomia tradizionale.",
    wikiUrl: "https://it.wikipedia.org/wiki/Modena",
  },
  "reggio nell'emilia": {
    desc: "Città del Tricolore (nato nel 1797 nella Sala del Tricolore), polo avanzato di meccatronica e robotica e patria di un celebre sistema educativo per l'infanzia riconosciuto nel mondo.",
    wikiUrl: "https://it.wikipedia.org/wiki/Reggio_nell%27Emilia",
  },
  ferrara: {
    desc: "Città rinascimentale degli Este protetta dal Castello Estense e dal Palazzo dei Diamanti, patrimonio UNESCO assieme all'antico paesaggio lagunare del Delta del Po.",
    wikiUrl: "https://it.wikipedia.org/wiki/Ferrara",
  },
  piacenza: {
    desc: "Porta occidentale della regione lungo il Po e la Via Emilia, segnata da Palazzo Gotico, dalla Cattedrale romanica, da Palazzo Farnese e da un grande polo logistico del Nord Italia.",
    wikiUrl: "https://it.wikipedia.org/wiki/Piacenza",
  },
  rimini: {
    desc: "Fondata dai Romani nel 268 a.C. (Ariminum), unisce l'Arco d'Augusto, il Ponte di Tiberio e il Tempio Malatestiano al principale distretto turistico-balneare e fieristico della riviera adriatica.",
    wikiUrl: "https://it.wikipedia.org/wiki/Rimini",
  },
  ravenna: {
    desc: "Tre volte capitale tra Tardo Impero romano d'Occidente, regno ostrogoto ed Esarcato bizantino: custodisce otto monumenti UNESCO dai mosaici celebri e il maggior porto commerciale regionale.",
    wikiUrl: "https://it.wikipedia.org/wiki/Ravenna",
  },
  forlì: {
    desc: "Città di origine romana (Forum Livii) al centro della Romagna, nota per l'architettura razionalista, i Musei San Domenico, l'Abbazia di San Mercuriale e il polo aeronautico e del mobile.",
    wikiUrl: "https://it.wikipedia.org/wiki/Forl%C3%AC",
  },
  sassuolo: {
    desc: "Cuore mondiale del distretto della ceramica industriale e di design tra Secchia e prime colline modenesi, dominato dal seicentesco Palazzo Ducale estense.",
    wikiUrl: "https://it.wikipedia.org/wiki/Sassuolo",
  },
  carpi: {
    desc: "Signoria dei Pio di Savoia attorno a una delle piazze porticate rinascimentali più ampie d'Italia (Piazza dei Martiri), oggi tra i principali distretti italiani della maglieria e della moda.",
    wikiUrl: "https://it.wikipedia.org/wiki/Carpi",
  },
  cesena: {
    desc: "Città malatestiana lungo il fiume Savio, celebre per la Biblioteca Malatestiana (Memoria del Mondo UNESCO, unica biblioteca umanistica conventuale intatta al mondo) e l'agroindustria.",
    wikiUrl: "https://it.wikipedia.org/wiki/Cesena",
  },
  imola: {
    desc: "Sul confine storico tra Emilia e Romagna lungo il Santerno e la Via Emilia: unisce la Rocca Sforzesca e la tradizione motoristica dell'Autodromo Enzo e Dino Ferrari.",
    wikiUrl: "https://it.wikipedia.org/wiki/Imola",
  },
  lugo: {
    desc: "Città della Bassa Romagna costruita attorno alla Rocca Estense e al settecentesco Pavaglione, storico mercato dei bozzoli da seta e cuore agricolo e culturale di Vincenzo Monti e Francesco Baracca.",
    wikiUrl: "https://it.wikipedia.org/wiki/Lugo_(Italia)",
  },
  faenza: {
    desc: "Città d'arte romagnola famosa nel mondo per la maiolica e la ceramica artistica (da cui il termine francese 'faïence'), sede del Museo Internazionale delle Ceramiche e di Palazzo Milzetti.",
    wikiUrl: "https://it.wikipedia.org/wiki/Faenza",
  },
  mirandola: {
    desc: "Città dei Pico e patria dell'umanista Giovanni Pico della Mirandola nella Bassa Modenese, oggi uno dei maggiori distretti europei del settore biomedicale.",
    wikiUrl: "https://it.wikipedia.org/wiki/Mirandola",
  },
  cesenatico: {
    desc: "Borgo marinaro nato nel XIV secolo intorno al Porto Canale disegnato nei rilievi di Leonardo da Vinci (1502), oggi Museo della Marineria galleggiante e centro calzaturiero con San Mauro Pascoli.",
    wikiUrl: "https://it.wikipedia.org/wiki/Cesenatico",
  },
  fidenza: {
    desc: "Antica Borgo San Donnino sulla Via Francigena e Via Emilia: custodisce il Duomo romanico con le celebri sculture di Benedetto Antelami e collega le Terre Verdiane al distretto alimentare.",
    wikiUrl: "https://it.wikipedia.org/wiki/Fidenza",
  },
  guastalla: {
    desc: "Capitale di un raffinato ducato gonzaghesco sulla riva destra del Po, progettata nel Cinquecento attorno a Piazza Mazzini, al Palazzo Ducale e alle bonifiche della Bassa Reggiana.",
    wikiUrl: "https://it.wikipedia.org/wiki/Guastalla",
  },
  riccione: {
    desc: "La 'Perla Verde' dell'Adriatico, sviluppata tra fine Ottocento e Novecento come città giardino balneare, celebre per Viale Ceccarini, le terme e la tradizione dell'ospitalità romagnola.",
    wikiUrl: "https://it.wikipedia.org/wiki/Riccione",
  },
  comacchio: {
    desc: "Città lagunare su tredici isole tra valli salmastre e Adriatico, caratterizzata dai Trepponti seicenteschi, dalla storica lavorazione dell'anguilla e dalla vicina abbazia di Pomposa.",
    wikiUrl: "https://it.wikipedia.org/wiki/Comacchio",
  },
  "fiorenzuola d'arda": {
    desc: "Centro agricolo e manifatturiero della Val d'Arda lungo la Via Emilia e la Via Francigena, sorto vicino all'antica città romana di Veleia e al borgo medievale di Castell'Arquato.",
    wikiUrl: "https://it.wikipedia.org/wiki/Fiorenzuola_d%27Arda",
  },
  "gaggio montano": {
    desc: "Centro dell'Alto Appennino Bolognese tra le valli del Reno e del Silla, teatro storico della Linea Gotica su Monte Belvedere e oggi sede di un rilevante distretto elettromeccanico montano.",
    wikiUrl: "https://it.wikipedia.org/wiki/Gaggio_Montano",
  },
  cattolica: {
    desc: "Città costiera al confine tra Romagna e Marche, storica stazione di sosta sulla Via Flaminia, nota per le spiagge, la marineria e l'acquario ospitato nelle ex colonie navali degli anni '30.",
    wikiUrl: "https://it.wikipedia.org/wiki/Cattolica_(Italia)",
  },
  "pavullo nel frignano": {
    desc: "Capitale storica del Frignano sull'Appennino Modenese lungo la Via Giardini, dominata dal Castello di Montecuccolo e punto di riferimento tra crinale, aeroportino e vallate montane.",
    wikiUrl: "https://it.wikipedia.org/wiki/Pavullo_nel_Frignano",
  },
  "castelnovo ne' monti": {
    desc: "Capoluogo dell'Appennino Reggiano ai piedi dell'inconfondibile massiccio della Pietra di Bismantova (cantata da Dante nel Purgatorio), porta d'accesso al Parco Nazionale.",
    wikiUrl: "https://it.wikipedia.org/wiki/Castelnovo_ne%27_Monti",
  },
  "borgo val di taro": {
    desc: "Principale centro dell'Alta Val Taro sull'Appennino Parmense, famoso per il Fungo IGP di Borgotaro e per gli storici palazzi lungo la Via Nazionale verso il Passo della Cisa.",
    wikiUrl: "https://it.wikipedia.org/wiki/Borgo_Val_di_Taro",
  },
  novafeltria: {
    desc: "Centro principale dell'Alta Valmarecchia (passata dalle Marche all'Emilia-Romagna nel 2009), alle porte delle rocche storiche di San Leo, Pennabilli e Sant'Agata Feltria.",
    wikiUrl: "https://it.wikipedia.org/wiki/Novafeltria",
  },
  "santa sofia": {
    desc: "Borgo romagnolo nell'alta valle del Bidente ai confini delle Foreste Casentinesi UNESCO, noto per il Premio Campigna e il Parco di Sculture all'aperto.",
    wikiUrl: "https://it.wikipedia.org/wiki/Santa_Sofia",
  },
  "bagno di romagna": {
    desc: "Antica stazione termale romana e rinascimentale nell'Alta Valle del Savio, circondata dalle foreste casentinesi e dai passi appenninici verso la Toscana.",
    wikiUrl: "https://it.wikipedia.org/wiki/Bagno_di_Romagna",
  },
  pievepelago: {
    desc: "Borgo dell'Alto Frignano modenese ai piedi del Monte Cimone (2.165 m) e del Passo dell'Abetone, porta settentrionale verso la Garfagnana toscana.",
    wikiUrl: "https://it.wikipedia.org/wiki/Pievepelago",
  },
  cremona: {
    desc: "Città lombarda del violino e del Torrazzo sul Medio Po: il suo Sistema Locale ISTAT abbraccia in Emilia-Romagna i comuni piacentini rivieraschi di Castelvetro Piacentino e Monticelli d'Ongina.",
    wikiUrl: "https://it.wikipedia.org/wiki/Cremona",
  },
  pesaro: {
    desc: "Città marchigiana sull'Adriatico (Capitale italiana della cultura 2024): il suo Sistema Locale ISTAT si estende oltre confine includendo il comune romagnolo di Montegridolfo.",
    wikiUrl: "https://it.wikipedia.org/wiki/Pesaro",
  },
  voghera: {
    desc: "Centro dell'Oltrepò Pavese: il suo bacino di pendolarismo interregionale Lambro-Appennino tocca all'estremo sud-ovest il comune piacentino di Zerba.",
    wikiUrl: "https://it.wikipedia.org/wiki/Voghera",
  },
  viadana: {
    desc: "Centro mantovano sulla sponda sinistra del Po: il suo Sistema Locale include sull'altra riva il comune emiliano di Boretto (noto per i cantieri fluviali e i musei del Po).",
    wikiUrl: "https://it.wikipedia.org/wiki/Viadana",
  },
  // Centri storici notevoli non capoluogo di SLL
  bobbio: {
    desc: "Antico borgo della Val Trebbia noto per l'Abbazia fondata da San Colombano nel 614, il Ponte Gobbo sul Trebbia e i riconoscimenti tra i Borghi più belli d'Italia.",
    wikiUrl: "https://it.wikipedia.org/wiki/Bobbio",
  },
  cento: {
    desc: "Città porticata della pianura tra Bologna e Ferrara, patria del pittore barocco Guercino e di uno dei carnevali storici d'Europa.",
    wikiUrl: "https://it.wikipedia.org/wiki/Cento_(Italia)",
  },
  brisighella: {
    desc: "Borgo medievale della Val Lamone adagiato ai piedi di tre spuntone gessosi con la Rocca Manfrediana, la Torre dell'Orologio e la celebre Via degli Asini sopraelevata.",
    wikiUrl: "https://it.wikipedia.org/wiki/Brisighella",
  },
  dozza: {
    desc: "Borgo collinare sopra Imola famoso per le case dipinte della Biennale del Muro Dipinto, la Rocca Sforzesca e l'Enoteca Regionale dell'Emilia-Romagna.",
    wikiUrl: "https://it.wikipedia.org/wiki/Dozza",
  },
  "san leo": {
    desc: "Antica fortezza dell'Alta Valmarecchia arroccata su un enorme masso calcareo: capitale del Ducato di Montefeltro e prigione del Conte di Cagliostro.",
    wikiUrl: "https://it.wikipedia.org/wiki/San_Leo_(Italia)",
  },
  maranello: {
    desc: "Città dell'industria motoristica ai piedi dell'Appennino Modenese, sede storica della Ferrari dal 1943, della Galleria del Vento e del Museo Ferrari.",
    wikiUrl: "https://it.wikipedia.org/wiki/Maranello",
  },
  vignola: {
    desc: "Città sulla riva del Panaro celebre per la Rocca medievale con la scala chiocciola del Barozzi, il palazzo Contrari-Boncompagni e le ciliegie IGP.",
    wikiUrl: "https://it.wikipedia.org/wiki/Vignola",
  },
  cervia: {
    desc: "Città del sale e località balneare a sud di Ravenna: unisce i magazzini storici, le saline naturali nel Parco del Delta del Po e le pinete di Milano Marittima.",
    wikiUrl: "https://it.wikipedia.org/wiki/Cervia",
  },
  busseto: {
    desc: "Piccola capitale delle Terre Verdiane nella Bassa Parmense, dove crebbe Giuseppe Verdi e sorgono Villa Pallavicino, Casa Barezzi e il Teatro Verdi.",
    wikiUrl: "https://it.wikipedia.org/wiki/Busseto",
  },
  colorno: {
    desc: "Sede della Reggia Ducale farnesiana e borbonica affacciata sul torrente Parma, detta la 'piccola Versailles' dei Duchi di Parma.",
    wikiUrl: "https://it.wikipedia.org/wiki/Colorno",
  },
  correggio: {
    desc: "Principato rinascimentale della pianura reggiana, città natale del pittore Antonio Allegri detto il Correggio e centro dell'elettromeccanica.",
    wikiUrl: "https://it.wikipedia.org/wiki/Correggio_(Italia)",
  },
  "castell'arquato": {
    desc: "Borgo medievale intatto sulla Val d'Arda piacentina con la Rocca Viscontea, la Collegiata romanica e i giacimenti fossiliferi del Piacenziano.",
    wikiUrl: "https://it.wikipedia.org/wiki/Castell%27Arquato",
  },
};

const COMUNE_WIKI_DISAMBIGUATION: Record<string, string> = {
  medicina: "Medicina_(Italia)",
  casina: "Casina",
  castrocaro: "Castrocaro_Terme_e_Terra_del_Sole",
  "casalecchio di reno": "Casalecchio_di_Reno",
  "santa maria codifiume": "Argenta",
  argenta: "Argenta",
  copparo: "Copparo",
  bondeno: "Bondeno",
  "san lazzaro di savena": "San_Lazzaro_di_Savena",
  "formigine": "Formigine",
  castelfranco: "Castelfranco_Emilia",
  riccione: "Riccione",
  bellaria: "Bellaria-Igea_Marina",
  "bellaria-igea marina": "Bellaria-Igea_Marina",
};

export function getWonderInfo(id: string): WonderDetail | null {
  return WONDERS_CATALOG[id] ?? null;
}

export function getParkWikiUrl(id: string): string | null {
  return PARKS_WIKI[id] ?? null;
}

export function getCityInfo(name: string): WikiEntry | null {
  const key = name.trim().toLowerCase();
  return CITIES_CATALOG[key] ?? null;
}

export function getComuneWikiUrl(name: string, exactWikiUrl?: string | null): string {
  if (exactWikiUrl) return exactWikiUrl;
  const curated = getCityInfo(name);
  if (curated) return curated.wikiUrl;
  const key = name.trim().toLowerCase();
  const slug =
    COMUNE_WIKI_DISAMBIGUATION[key] ??
    name
      .trim()
      .replace(/ /g, "_");
  return `https://it.wikipedia.org/wiki/${encodeURIComponent(slug).replace(/%2F/g, "/")}`;
}
