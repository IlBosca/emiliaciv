// Catalogo infrastrutture strategiche dell'Emilia-Romagna:
// - 10 grandi arterie stradali e autostradali (A1, A14, A13, A15, A21, A22, A14dir, RA8, E45, SS12)
// - 12 corridoi ferroviari regionali e nazionali (AV, Dorsali principali, Linee regionali)
// - 5 Hub strategici (Porto di Ravenna + 4 Aeroporti)

export interface RoadProfile {
  code: string;
  name: string;
  displayTitle: string;
  kind: "autostrada" | "raccordo" | "superstrada" | "statale";
  kindLabel: string;
  route: string;
  erSection: string;
  lengthErKm: number;
  totalLengthKm: number;
  operator: string;
  lanes: string;
  keyJunctions: string[];
  provinces: string[];
  desc: string;
  history: string;
  wikiUrl: string;
}

export interface RailProfile {
  id: string;
  shortName: string;
  name: string;
  kind: "av" | "main" | "reg";
  kindLabel: string;
  route: string;
  lengthErKm: number;
  maxSpeedKmh: number;
  operator: string;
  tracks: string;
  mainStations: string[];
  provinces: string[];
  desc: string;
  history: string;
  wikiUrl: string;
}

export interface HubProfile {
  id: string;
  code: string;
  shortName: string;
  name: string;
  kind: "port" | "airport";
  kindLabel: string;
  city: string;
  prov: string;
  metric: string;
  operator: string;
  connections: string;
  desc: string;
  highlights: string[];
  wikiUrl: string;
  officialUrl: string;
}

export const ROADS_CATALOG: Record<string, RoadProfile> = {
  A1: {
    code: "A1",
    name: "Autostrada del Sole",
    displayTitle: "A1 · Autostrada del Sole",
    kind: "autostrada",
    kindLabel: "Autostrada",
    route: "Milano – Bologna – Firenze – Roma – Napoli",
    erSection: "Piacenza Nord – Parma – Reggio – Modena – Bologna – Sasso Marconi – Rioveggio",
    lengthErKm: 205,
    totalLengthKm: 760,
    operator: "Autostrade per l'Italia (ASPI)",
    lanes: "3–4 corsie + emergenza",
    keyJunctions: ["Piacenza Sud (A21)", "Parma (A15)", "Modena Nord (A22)", "Bologna Casalecchio (A14)", "Variante di Valico"],
    provinces: ["PC", "PR", "RE", "MO", "BO"],
    desc: "Spina dorsale della mobilità italiana, attraversa l'intera Emilia lungo la direttrice della Via Emilia prima di valicare l'Appennino verso la Toscana.",
    history: "Inaugurata tra Milano e Parma nel 1958 e completata fino a Bologna e Firenze nel 1960–1964, è stata potenziata con la quarta corsia dinamica in pianura e la Variante di Valico appenninica (2015).",
    wikiUrl: "https://it.wikipedia.org/wiki/Autostrada_A1_(Italia)",
  },
  A14: {
    code: "A14",
    name: "Autostrada Adriatica",
    displayTitle: "A14 · Autostrada Adriatica",
    kind: "autostrada",
    kindLabel: "Autostrada",
    route: "Bologna – Rimini – Ancona – Bari – Taranto",
    erSection: "Bologna Borgo Panigale – Imola – Faenza – Forlì – Cesena – Rimini – Cattolica",
    lengthErKm: 138,
    totalLengthKm: 743,
    operator: "Autostrade per l'Italia (ASPI)",
    lanes: "3 corsie + emergenza",
    keyJunctions: ["Bologna Borgo Panigale (A1)", "Bologna Arcoveggio (A13)", "Castel Bolognese / Solarolo (A14dir)", "Cesena (E45)", "Rimini Sud"],
    provinces: ["BO", "RA", "FC", "RN"],
    desc: "Asse portante della Romagna e dell'intera fascia adriatica: collega il nodo bolognese ai distretti manifatturieri romagnoli e alla Riviera fino alle Marche.",
    history: "Aperta per tratte tra il 1966 e il 1969 tra Bologna e Rimini/Ancona, ha trasformato l'accessibilità della Riviera romagnola e dell'area industriale di Imola, Faenza, Forlì e Cesena.",
    wikiUrl: "https://it.wikipedia.org/wiki/Autostrada_A14_(Italia)",
  },
  A13: {
    code: "A13",
    name: "Autostrada Bologna–Padova",
    displayTitle: "A13 · Bologna – Padova",
    kind: "autostrada",
    kindLabel: "Autostrada",
    route: "Bologna – Ferrara – Rovigo – Padova",
    erSection: "Bologna Arcoveggio – Altedo – Ferrara Sud – Ferrara Nord – Ponte sul Po",
    lengthErKm: 49,
    totalLengthKm: 117,
    operator: "Autostrade per l'Italia (ASPI)",
    lanes: "2 corsie + emergenza",
    keyJunctions: ["Bologna Interporto", "Ferrara Sud (RA8)", "Ferrara Nord", "Allacciamento A14 Bologna"],
    provinces: ["BO", "FE"],
    desc: "Corridoio nord-est tra l'area metropolitana bolognese, la pianura ferrarese e il Veneto attraverso l'Interporto di Bologna e lo svincolo per i Lidi ferraresi.",
    history: "Completata tra il 1966 e il 1970 sul tracciato rettilineo della bassa pianura emiliano-veneta, è oggi il principale collegamento autostradale verso Padova, Venezia e l'Est europeo.",
    wikiUrl: "https://it.wikipedia.org/wiki/Autostrada_A13_(Italia)",
  },
  A15: {
    code: "A15",
    name: "Autocamionale della Cisa",
    displayTitle: "A15 · Autocamionale della Cisa",
    kind: "autostrada",
    kindLabel: "Autostrada",
    route: "Parma – Passo della Cisa – La Spezia",
    erSection: "Parma Ovest (A1) – Fornovo di Taro – Borgotaro – Berceto – Valico della Cisa",
    lengthErKm: 56,
    totalLengthKm: 109,
    operator: "Salt (Gruppo ASTM)",
    lanes: "2 corsie + emergenza",
    keyJunctions: ["Allacciamento A1 Parma Ovest", "Fornovo", "Borgotaro", "Berceto"],
    provinces: ["PR"],
    desc: "Collegamento transappenninico strategico per le merci tra la Food Valley parmense, la Val Taro e il porto tirrenico della Spezia.",
    history: "Inaugurata interamente nel 1975 con grandi viadotti lungo la valle del Taro e il traforo di valico, rappresenta uno dei collegamenti più spettacolari dell'Appennino settentrionale.",
    wikiUrl: "https://it.wikipedia.org/wiki/Autostrada_A15_(Italia)",
  },
  A21: {
    code: "A21",
    name: "Autostrada dei Vini",
    displayTitle: "A21 · Autostrada dei Vini",
    kind: "autostrada",
    kindLabel: "Autostrada",
    route: "Torino – Piacenza – Cremona – Brescia",
    erSection: "Castel San Giovanni – Piacenza Ovest – Piacenza Sud (A1) – Caorso – Castelvetro Piacentino",
    lengthErKm: 48,
    totalLengthKm: 238,
    operator: "Autovia Padana (Gruppo ASTM)",
    lanes: "2 corsie + emergenza",
    keyJunctions: ["Castel San Giovanni", "Piacenza Ovest", "Piacenza Sud (A1)", "Caorso", "Castelvetro Piacentino"],
    provinces: ["PC"],
    desc: "Trasversale padana est-ovest che innesta il nodo logistico di Piacenza sui mercati del Nord-Ovest (Torino–Genova) e della Lombardia orientale (Brescia).",
    history: "Aperta tra il 1968 e il 1971 lungo la fascia sud del Po, ha consolidato Piacenza come piattaforma logistica primaria del Nord Italia.",
    wikiUrl: "https://it.wikipedia.org/wiki/Autostrada_A21_(Italia)",
  },
  A22: {
    code: "A22",
    name: "Autostrada del Brennero",
    displayTitle: "A22 · Autostrada del Brennero",
    kind: "autostrada",
    kindLabel: "Autostrada",
    route: "Modena – Verona – Trento – Bolzano – Brennero",
    erSection: "Allacciamento A1 Modena Nord – Campogalliano – Carpi – Reggiolo-Rolo",
    lengthErKm: 32,
    totalLengthKm: 315,
    operator: "Autostrada del Brennero S.p.A.",
    lanes: "2 corsie + emergenza (3ª corsia in progetto)",
    keyJunctions: ["Modena Nord (A1)", "Campogalliano", "Carpi", "Reggiolo / Rolo"],
    provinces: ["MO", "RE"],
    desc: "Porta d'ingresso dell'Emilia verso il Corridoio Scandinavo-Mediterraneo: collega i distretti di Modena, Carpi e della Bassa reggiana con Verona, l'Austria e la Germania.",
    history: "Entrata in esercizio nei tratti emiliani tra il 1971 e il 1974, supporta uno dei flussi commerciali su gomma più intensi d'Europa tra la pianura padana e Monaco di Baviera.",
    wikiUrl: "https://it.wikipedia.org/wiki/Autostrada_A22_(Italia)",
  },
  A14dir: {
    code: "A14dir",
    name: "Diramazione per Ravenna",
    displayTitle: "A14dir · Diramazione Ravenna",
    kind: "raccordo",
    kindLabel: "Diramazione autostradale",
    route: "Solarolo / Castel Bolognese (A14) – Lugo – Ravenna",
    erSection: "Innesto A14 (Solarolo) – Cotignola – Lugo – Bagnacavallo – Ravenna",
    lengthErKm: 30,
    totalLengthKm: 30,
    operator: "Autostrade per l'Italia (ASPI)",
    lanes: "2 corsie + emergenza",
    keyJunctions: ["Allacciamento A14", "Cotignola", "Lugo", "Bagnacavallo", "Ravenna (SS16/SS309)"],
    provinces: ["RA"],
    desc: "Asse di penetrazione che connette direttamente la dorsale adriatica A14 con la Bassa Romagna, la città di Ravenna e il suo porto commerciale.",
    history: "Realizzata contestualmente alla A14 tra fine anni Sessanta e primi Settanta per dare un collegamento rapido al polo chimico-portuale di Ravenna.",
    wikiUrl: "https://it.wikipedia.org/wiki/Diramazione_per_Ravenna",
  },
  RA8: {
    code: "RA8",
    name: "Raccordo Ferrara–Porto Garibaldi",
    displayTitle: "RA8 · Ferrara – Porto Garibaldi",
    kind: "raccordo",
    kindLabel: "Raccordo autostradale",
    route: "Ferrara Sud (A13) – Ostellato – Comacchio – Porto Garibaldi",
    erSection: "Ferrara Sud – Gualdo – Masi Torello – Ostellato – Comacchio – Lidi Ferraresi",
    lengthErKm: 49,
    totalLengthKm: 49,
    operator: "ANAS",
    lanes: "2 corsie per senso di marcia",
    keyJunctions: ["Ferrara Sud (A13)", "Masi Torello", "Ostellato", "Comacchio", "Porto Garibaldi (SS309 Romea)"],
    provinces: ["FE"],
    desc: "Superstrada senza pedaggio che attraversa il Basso Ferrarese fino alle Valli di Comacchio e ai sette Lidi sulla costa adriatica.",
    history: "Inaugurata negli anni Settanta per superare l'isolamento viario del Delta ferrarese meridionale e collegare Ferrara alla SS309 Romea.",
    wikiUrl: "https://it.wikipedia.org/wiki/Raccordo_autostradale_8",
  },
  E45: {
    code: "E45",
    name: "SS 3 bis Tiberina (E45)",
    displayTitle: "E45 · Ravenna – Cesena – Orte",
    kind: "superstrada",
    kindLabel: "Superstrada / Itinerario Europeo",
    route: "Ravenna – Cesena – Passo dei Mandrioli/Verghereto – Perugia – Terni – Orte",
    erSection: "Ravenna – Cesena (A14) – Mercato Saraceno – Sarsina – Bagno di Romagna – Verghereto",
    lengthErKm: 92,
    totalLengthKm: 250,
    operator: "ANAS",
    lanes: "2 corsie per senso di marcia (strada extraurbana principale)",
    keyJunctions: ["Ravenna Porto/SS16", "Cesena (A14)", "Mercato Saraceno", "Bagno di Romagna", "Valico Appennino"],
    provinces: ["RA", "FC"],
    desc: "Principale arteria transappenninica della Romagna: risale la valle del Savio collegando il porto di Ravenna all'Umbria e al Centro Italia verso Roma.",
    history: "Completata in sede veloce lungo la valle del Savio negli anni Settanta–Ottanta sul tracciato dell'antica via Romea dell'Appennino tosco-romagnolo.",
    wikiUrl: "https://it.wikipedia.org/wiki/Strada_statale_3_bis_Tiberina",
  },
  SS12: {
    code: "SS12",
    name: "SS 12 dell'Abetone e del Brennero",
    displayTitle: "SS 12 · Via dell'Abetone",
    kind: "statale",
    kindLabel: "Strada statale storica",
    route: "Pisa – Lucca – Abetone – Modena – Verona – Trento – Brennero",
    erSection: "Pievepelago – Lama Mocogno – Pavullo nel Frignano – Maranello – Modena – Mirandola",
    lengthErKm: 130,
    totalLengthKm: 525,
    operator: "ANAS",
    lanes: "1–2 corsie per senso (variante pedecollinare in parte a 2+2)",
    keyJunctions: ["Passo dell'Abetone", "Pievepelago", "Pavullo nel Frignano", "Maranello", "Modena", "Mirandola"],
    provinces: ["MO"],
    desc: "Storica strada transappenninica modenese (Via Giardini / Nuova Estense) che unisce il crinale dell'Abetone al Frignano, a Maranello, a Modena e alla Bassa verso il Po.",
    history: "Aperta tra 1766 e 1778 su progetto dell'abate Leonardo Ximenes e di Pietro Giardini per unire il Ducato di Modena al Granducato di Toscana.",
    wikiUrl: "https://it.wikipedia.org/wiki/Strada_statale_12_dell%27Abetone_e_del_Brennero",
  },
};

export const RAILS_CATALOG: Record<string, RailProfile> = {
  rail_mi_bo: {
    id: "rail_mi_bo",
    shortName: "AV / Dorsale Milano–Bologna",
    name: "Ferrovia Milano–Bologna (AV/AC & Storica)",
    kind: "av",
    kindLabel: "Alta Velocità & Dorsale",
    route: "Milano – Piacenza – Fidenza – Parma – Reggio Emilia – Modena – Bologna",
    lengthErKm: 175,
    maxSpeedKmh: 300,
    operator: "RFI (Gruppo FS)",
    tracks: "4 binari complessivi (2 AV/AC + 2 linea storica)",
    mainStations: ["Piacenza", "Fidenza", "Parma", "Reggio Emilia AV Mediopadana", "Modena", "Bologna Centrale"],
    provinces: ["PC", "PR", "RE", "MO", "BO"],
    desc: "Corridoio ferroviario più trafficato dell'Emilia-Romagna: affianca alla linea storica ottocentesca della Via Emilia la linea ad Alta Velocità fino a 300 km/h con la stazione Mediopadana di Calatrava.",
    history: "La linea storica entrò in servizio nel 1859; nel dicembre 2008 è stata inaugurata la linea AV/AC Milano–Bologna affiancata all'A1, con la stazione AV di Reggio Emilia aperta nel 2013.",
    wikiUrl: "https://it.wikipedia.org/wiki/Ferrovia_Milano-Bologna_(alta_velocit%C3%A0)",
  },
  rail_bo_fi: {
    id: "rail_bo_fi",
    shortName: "AV / Direttissima Bologna–Firenze",
    name: "Ferrovia Bologna–Firenze (AV & Direttissima)",
    kind: "av",
    kindLabel: "Alta Velocità & Valico Appennino",
    route: "Bologna Centrale – Pianoro – Valico Appennino – Firenze S.M.N.",
    lengthErKm: 58,
    maxSpeedKmh: 300,
    operator: "RFI (Gruppo FS)",
    tracks: "2 binari AV (quasi interamente in galleria) + 2 Direttissima",
    mainStations: ["Bologna Centrale AV", "San Ruffillo", "Pianoro", "San Benedetto Val di Sambro"],
    provinces: ["BO"],
    desc: "Attraversamento ferroviario ad alta capacità dell'Appennino tosco-emiliano: unisce in 37 minuti Bologna e Firenze grazie a oltre 73 km di gallerie della nuova linea AV.",
    history: "Dopo la Porrettana (1864) e la Direttissima con la Grande Galleria dell'Appennino (1934), nel 2009 è stata inaugurata la linea AV/AC Bologna–Firenze, snodo chiave del corridoio nord-sud italiano.",
    wikiUrl: "https://it.wikipedia.org/wiki/Ferrovia_Bologna-Firenze_(alta_velocit%C3%A0)",
  },
  rail_adriatica: {
    id: "rail_adriatica",
    shortName: "Ferrovia Adriatica (BO–RN)",
    name: "Ferrovia Bologna–Ancona (Dorsale Adriatica)",
    kind: "main",
    kindLabel: "Dorsale nazionale",
    route: "Bologna – Imola – Faenza – Forlì – Cesena – Rimini – Riccione – Cattolica",
    lengthErKm: 122,
    maxSpeedKmh: 200,
    operator: "RFI (Gruppo FS)",
    tracks: "2 binari elettrificati",
    mainStations: ["Bologna Centrale", "Imola", "Castel Bolognese", "Faenza", "Forlì", "Cesena", "Rimini", "Riccione", "Cattolica"],
    provinces: ["BO", "RA", "FC", "RN"],
    desc: "Grande arteria ferroviaria della Romagna: serve i principali centri urbani lungo la Via Emilia orientale e tutta la Riviera fino al confine marchigiano.",
    history: "Inaugurata tra Bologna e Rimini nel 1861 e prolungata ad Ancona nello stesso anno, è oggetto di continui potenziamenti tecnologici per velocizzare i collegamenti Freccia/Intercity verso il Sud.",
    wikiUrl: "https://it.wikipedia.org/wiki/Ferrovia_Bologna-Ancona",
  },
  rail_bo_pd: {
    id: "rail_bo_pd",
    shortName: "Ferrovia Bologna–Padova",
    name: "Ferrovia Padova–Bologna",
    kind: "main",
    kindLabel: "Dorsale nazionale",
    route: "Bologna – San Pietro in Casale – Ferrara – Rovigo – Padova (– Venezia)",
    lengthErKm: 58,
    maxSpeedKmh: 200,
    operator: "RFI (Gruppo FS)",
    tracks: "2 binari elettrificati",
    mainStations: ["Bologna Centrale", "Castel Maggiore", "San Pietro in Casale", "Ferrara", "Pontelagoscuro"],
    provinces: ["BO", "FE"],
    desc: "Collegamento ferroviario principale tra l'Emilia e il Veneto orientale (Padova e Venezia), con raddoppio completo e velocità fino a 200 km/h sul tratto di pianura.",
    history: "Aperta tra il 1862 e il 1866 con il ponte sul Po a Pontelagoscuro, è oggi asse portante del Corridoio Baltico-Adriatico.",
    wikiUrl: "https://it.wikipedia.org/wiki/Ferrovia_Padova-Bologna",
  },
  rail_bo_vr: {
    id: "rail_bo_vr",
    shortName: "Ferrovia Bologna–Verona",
    name: "Ferrovia Verona–Bologna (Asse del Brennero)",
    kind: "main",
    kindLabel: "Dorsale nazionale",
    route: "Bologna – Crevalcore – San Felice sul Panaro – Mirandola – Poggio Rusco – Verona",
    lengthErKm: 56,
    maxSpeedKmh: 200,
    operator: "RFI (Gruppo FS)",
    tracks: "2 binari elettrificati",
    mainStations: ["Bologna Centrale", "San Giovanni in Persiceto", "Crevalcore", "San Felice sul Panaro", "Mirandola"],
    provinces: ["BO", "MO"],
    desc: "Asse ferroviario diretto verso il Brennero e la Germania: collega Bologna alla Bassa bolognese e modenese fino a Verona Porta Nuova.",
    history: "Completata nel 1924 e raddoppiata integralmente nel 2009 con nuove varianti di tracciato veloci tra Bologna e Nogara.",
    wikiUrl: "https://it.wikipedia.org/wiki/Ferrovia_Bologna-Verona",
  },
  rail_pontremolese: {
    id: "rail_pontremolese",
    shortName: "Ferrovia Pontremolese (PR–SP)",
    name: "Ferrovia Parma–La Spezia (Pontremolese)",
    kind: "main",
    kindLabel: "Dorsale transappenninica",
    route: "Parma / Fidenza – Fornovo – Borgotaro – Pontremoli – La Spezia",
    lengthErKm: 65,
    maxSpeedKmh: 160,
    operator: "RFI (Gruppo FS)",
    tracks: "1–2 binari elettrificati (raddoppio in corso)",
    mainStations: ["Parma", "Fidenza", "Collecchio", "Fornovo", "Solignano", "Borgo Val di Taro"],
    provinces: ["PR"],
    desc: "Linea ferroviaria merci e passeggeri che attraversa la Val Taro collegando la pianura emiliana al porto della Spezia e al Tirreno.",
    history: "Inaugurata nel 1894 con il traforo del Borgallo sotto l'Appennino parmense-lunigianese, resta una direttrice strategica per l'intermodalità porto-pianura.",
    wikiUrl: "https://it.wikipedia.org/wiki/Ferrovia_Pontremolese",
  },
  rail_mo_vr: {
    id: "rail_mo_vr",
    shortName: "Ferrovia Modena–Mantova–Verona",
    name: "Ferrovia Verona–Mantova–Modena",
    kind: "main",
    kindLabel: "Linea interregionale",
    route: "Modena – Carpi – Rolo-Novi – Suzzara – Mantova – Verona",
    lengthErKm: 36,
    maxSpeedKmh: 160,
    operator: "RFI (Gruppo FS)",
    tracks: "1 binario elettrificato",
    mainStations: ["Modena", "Soliera", "Carpi", "Rolo-Novi-Fabbrico"],
    provinces: ["MO", "RE"],
    desc: "Collegamento ferroviario storico del distretto modenese-carpigiano con Mantova e il nodo veronese, parallelo al corridoio della A22.",
    history: "Attivata nel 1874 tra Modena e Mantova come asse nord-sud tra il Ducato estense e il Mantovano.",
    wikiUrl: "https://it.wikipedia.org/wiki/Ferrovia_Verona-Mantova-Modena",
  },
  rail_fe_rn: {
    id: "rail_fe_rn",
    shortName: "Ferrovia Ferrara–Ravenna–Rimini",
    name: "Ferrovia Ferrara–Rimini (Costiera Romagnola)",
    kind: "reg",
    kindLabel: "Linea costiera regionale",
    route: "Ferrara – Argenta – Alfonsine – Ravenna – Cervia – Cesenatico – Rimini",
    lengthErKm: 124,
    maxSpeedKmh: 140,
    operator: "RFI (Gruppo FS)",
    tracks: "1 binario elettrificato",
    mainStations: ["Ferrara", "Portomaggiore", "Argenta", "Alfonsine", "Ravenna", "Cervia", "Cesenatico", "Rimini"],
    provinces: ["FE", "RA", "FC", "RN"],
    desc: "Linea costiera che unisce Ferrara al porto di Ravenna e a tutte le località della Riviera romagnola fino a Rimini.",
    history: "Costruita tra il 1884 e il 1889 in tre tronchi successivi lungo la fascia litoranea adriatica.",
    wikiUrl: "https://it.wikipedia.org/wiki/Ferrovia_Ferrara-Rimini",
  },
  rail_ra_fa: {
    id: "rail_ra_fa",
    shortName: "Diramazioni Ravenna–Faenza / Lugo",
    name: "Ferrovie Faenza–Ravenna e Castel Bolognese–Ravenna",
    kind: "reg",
    kindLabel: "Linea regionale",
    route: "Ravenna – Russi – Lugo / Granarolo – Faenza – Castel Bolognese",
    lengthErKm: 52,
    maxSpeedKmh: 130,
    operator: "RFI (Gruppo FS)",
    tracks: "1 binario elettrificato",
    mainStations: ["Ravenna", "Russi", "Lugo", "Bagnacavallo", "Faenza", "Castel Bolognese"],
    provinces: ["RA"],
    desc: "Rete ferroviaria a Y della Romagna centrale: collega Ravenna e la Bassa Romagna direttamente sia a Faenza sia alla dorsale Bologna–Rimini.",
    history: "La Castel Bolognese–Ravenna aprì nel 1863 come primo collegamento ferroviario verso il mare ravennate, affiancata nel 1893 dalla Faenza–Russi.",
    wikiUrl: "https://it.wikipedia.org/wiki/Ferrovia_Castelbolognese-Ravenna",
  },
  rail_faentina: {
    id: "rail_faentina",
    shortName: "Ferrovia Faentina (FA–FI)",
    name: "Ferrovia Faentina (Faenza–Marradi–Firenze)",
    kind: "reg",
    kindLabel: "Linea appenninica storica",
    route: "Faenza – Brisighella – Marradi – Borgo San Lorenzo – Firenze",
    lengthErKm: 34,
    maxSpeedKmh: 95,
    operator: "RFI (Gruppo FS)",
    tracks: "1 binario non elettrificato",
    mainStations: ["Faenza", "Brisighella", "Fognano", "San Cassiano"],
    provinces: ["RA"],
    desc: "Suggestiva ferrovia appenninica lungo la valle del Lamone tra i colli di Brisighella, i gessi romagnoli e il Mugello verso Firenze.",
    history: "Completata nel 1893 attraverso l'Appennino faentino, è oggi celebre anche per i treni storici e il turismo lento tra Romagna e Toscana.",
    wikiUrl: "https://it.wikipedia.org/wiki/Ferrovia_Faentina",
  },
  rail_bo_pm: {
    id: "rail_bo_pm",
    shortName: "Ferrovia Bologna–Portomaggiore",
    name: "Ferrovia Bologna–Portomaggiore",
    kind: "reg",
    kindLabel: "Ferrovia regionale FER",
    route: "Bologna Centrale – Castenaso – Budrio – Medicina/Molinella – Portomaggiore",
    lengthErKm: 48,
    maxSpeedKmh: 110,
    operator: "FER (Ferrovie Emilia Romagna)",
    tracks: "1 binario elettrificato (SFM Bologna)",
    mainStations: ["Bologna Centrale", "Roveri", "Castenaso", "Budrio", "Molinella", "Portomaggiore"],
    provinces: ["BO", "FE"],
    desc: "Linea suburbana e pendolare della pianura bolognese orientale e ferrarese, integrata nel Servizio Ferroviario Metropolitano di Bologna.",
    history: "Inaugurata nel 1887 dalla Società Veneta e oggi gestita da FER con interramento urbano nel nodo di Bologna.",
    wikiUrl: "https://it.wikipedia.org/wiki/Ferrovia_Bologna-Portomaggiore",
  },
  rail_pc_cr: {
    id: "rail_pc_cr",
    shortName: "Asse Piacenza–Cremona / Alessandria",
    name: "Ferrovie Piacenza–Cremona e Alessandria–Piacenza",
    kind: "reg",
    kindLabel: "Corridoio padano occidentale",
    route: "Castel San Giovanni – Piacenza – Castelvetro – Cremona / Fidenza",
    lengthErKm: 78,
    maxSpeedKmh: 140,
    operator: "RFI (Gruppo FS)",
    tracks: "1–2 binari elettrificati",
    mainStations: ["Castel San Giovanni", "Piacenza", "Castelvetro Piacentino", "Busseto", "Fidenza", "Salsomaggiore"],
    provinces: ["PC", "PR"],
    desc: "Fascio ferroviario dell'Emilia occidentale: unisce Piacenza con l'Oltrepò pavese verso Torino, con Cremona verso la Lombardia e con la bassa parmense verso Fidenza.",
    history: "Costituita dalla storica Alessandria–Piacenza (1859–1860) e dalla trasversale Cremona–Fidenza/Piacenza lungo il corso del Po.",
    wikiUrl: "https://it.wikipedia.org/wiki/Ferrovia_Alessandria-Piacenza",
  },
};

export const HUBS_CATALOG: Record<string, HubProfile> = {
  port_ra: {
    id: "port_ra",
    code: "RAV",
    shortName: "Porto di Ravenna",
    name: "Porto di Ravenna (AdSP Mare Adriatico Centro-Settentrionale)",
    kind: "port",
    kindLabel: "Porto commerciale e crocieristico",
    city: "Ravenna",
    prov: "RA",
    metric: "25,5M tonnellate merci/anno",
    operator: "Autorità di Sistema Portuale Mare Adriatico Centro-Settentrionale",
    connections: "Collegato alla rete ferroviaria merci, ad A14dir, SS309 Romea ed E45",
    desc: "Unico grande porto commerciale dell'Emilia-Romagna e snodo leader in Italia per rinfuse secche, materie prime ceramiche, cereali, chimica e crociere a Porto Corsini.",
    highlights: [
      "Primo scalo italiano per importazione di materie prime per il distretto ceramico di Sassuolo",
      "Canale portuale Candiano lungo oltre 11 km interessato dal progetto Hub Portuale di approfondimento fondali",
      "Terminal crociere internazionale a Porto Corsini con collegamenti verso il Mediterraneo orientale",
    ],
    wikiUrl: "https://it.wikipedia.org/wiki/Porto_di_Ravenna",
    officialUrl: "https://www.port.ravenna.it/",
  },
  air_blq: {
    id: "air_blq",
    code: "BLQ",
    shortName: "Aeroporto di Bologna",
    name: "Aeroporto Guglielmo Marconi di Bologna",
    kind: "airport",
    kindLabel: "Aeroporto internazionale",
    city: "Bologna",
    prov: "BO",
    metric: "10,8M passeggeri/anno (#7 Italia)",
    operator: "Aeroporto Guglielmo Marconi di Bologna S.p.A.",
    connections: "Marconi Express (7 min da Bologna Centrale AV), A14 Borgo Panigale e Tangenziale",
    desc: "Principale scalo aereo dell'Emilia-Romagna e tra i primi sette aeroporti italiani per traffico passeggeri e cargo, a servizio di tutto il Nord-Centro.",
    highlights: [
      "Collegato direttamente alla stazione AV di Bologna Centrale tramite la monorotaia Marconi Express",
      "Oltre 110 destinazioni servite in Europa, Nord Africa e Medio Oriente",
      "Forte vocazione cargo industriale a supporto della Motor Valley e del distretto biomedicale e meccanico",
    ],
    wikiUrl: "https://it.wikipedia.org/wiki/Aeroporto_di_Bologna-Borgo_Panigale",
    officialUrl: "https://www.bologna-airport.it/",
  },
  air_rmi: {
    id: "air_rmi",
    code: "RMI",
    shortName: "Aeroporto di Rimini",
    name: "Aeroporto Internazionale Federico Fellini",
    kind: "airport",
    kindLabel: "Aeroporto internazionale",
    city: "Rimini",
    prov: "RN",
    metric: "340K passeggeri/anno",
    operator: "AIRiminum 2014 S.p.A.",
    connections: "SS16 Adriatica, A14 Rimini Sud e Metromare Rimini–Riccione",
    desc: "Scalo costiero della Romagna e di San Marino situato a Miramare tra Rimini e Riccione, orientato ai flussi turistici estivi ed europei.",
    highlights: [
      "Serve l'intera Riviera romagnola, la Repubblica di San Marino e il Montefeltro",
      "Intitolato al regista riminese Federico Fellini, con pista da 2.964 metri",
      "Forte stagionalità turistica con collegamenti charter e di linea verso l'Europa centro-orientale",
    ],
    wikiUrl: "https://it.wikipedia.org/wiki/Aeroporto_di_Rimini-Miramare",
    officialUrl: "https://riminiairport.com/",
  },
  air_pmf: {
    id: "air_pmf",
    code: "PMF",
    shortName: "Aeroporto di Parma",
    name: "Aeroporto Giuseppe Verdi di Parma",
    kind: "airport",
    kindLabel: "Aeroporto regionale e cargo",
    city: "Parma",
    prov: "PR",
    metric: "135K passeggeri/anno",
    operator: "SOGEAP S.p.A.",
    connections: "Tangenziale Nord di Parma, A1 Parma Centro e vicinanza Fiere di Parma",
    desc: "Scalo dell'Emilia occidentale a servizio di Parma, Piacenza e Reggio Emilia, con traffico di linea regionale, aviazione generale e progetti cargo.",
    highlights: [
      "Intitolato al compositore Giuseppe Verdi, distante circa 4 km dal centro di Parma",
      "Strategico per l'aviazione d'affari, il polo fieristico (Cibus) e la Food Valley",
      "Pista di 2.124 metri adatta a velivoli di medio raggio",
    ],
    wikiUrl: "https://it.wikipedia.org/wiki/Aeroporto_di_Parma",
    officialUrl: "https://www.parma-airport.it/",
  },
  air_frl: {
    id: "air_frl",
    code: "FRL",
    shortName: "Aeroporto di Forlì",
    name: "Aeroporto Luigi Ridolfi di Forlì",
    kind: "airport",
    kindLabel: "Aeroporto regionale e polo aeronautico",
    city: "Forlì",
    prov: "FC",
    metric: "130K passeggeri/anno",
    operator: "F.A. S.r.l. (Forlì Airport)",
    connections: "Tangenziale Est di Forlì, A14 Forlì e E45 Cesena",
    desc: "Storico aeroporto della Romagna e sede di uno dei più importanti poli didattici e tecnologici aeronautici italiani (ENAV, scuole di volo e manutenzione).",
    highlights: [
      "Sede del Polo Tecnologico Aeronautico con l'Istituto Tecnico Aeronautico e corsi universitari di Ingegneria Aerospaziale",
      "Rilanciato ai voli civili passeggeri dal 2021 per la Romagna centrale",
      "Ospita attività di manutenzione aeromobili e aviazione sanitaria/emergenza",
    ],
    wikiUrl: "https://it.wikipedia.org/wiki/Aeroporto_di_Forl%C3%AC",
    officialUrl: "https://www.forli-airport.com/",
  },
};

export const ER_ROADS_LIST: RoadProfile[] = Object.values(ROADS_CATALOG);
export const ER_RAILS_LIST: RailProfile[] = Object.values(RAILS_CATALOG);
export const ER_HUBS_LIST: HubProfile[] = Object.values(HUBS_CATALOG);

export function getRoadProfile(code: string | null | undefined): RoadProfile | null {
  if (!code) return null;
  const norm = code.trim();
  if (ROADS_CATALOG[norm]) return ROADS_CATALOG[norm];
  const lower = norm.toLowerCase();
  return ER_ROADS_LIST.find((r) => r.code.toLowerCase() === lower) ?? null;
}

export function getRailProfile(id: string | null | undefined): RailProfile | null {
  if (!id) return null;
  const norm = id.trim();
  return RAILS_CATALOG[norm] ?? null;
}

export function getHubProfile(id: string | null | undefined): HubProfile | null {
  if (!id) return null;
  const norm = id.trim();
  return HUBS_CATALOG[norm] ?? null;
}
