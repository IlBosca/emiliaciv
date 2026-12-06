export type LensId =
  | "terrain"
  | "density"
  | "age"
  | "over65"
  | "under15"
  | "growth"
  | "foreign"
  | "income"
  | "degrees"
  | "agri_share"
  | "industry_share"
  | "knowledge_share"
  | "unemployment"
  | "elevation"
  | "forest"
  | "farmland"
  | "developed";

export type LensCategory =
  | "Mappa di base"
  | "Persone"
  | "Prosperità"
  | "Conoscenza"
  | "Lavoro"
  | "Territorio";

export interface LensMeta {
  id: LensId;
  category: LensCategory;
  name: string;
  unit: string;
  tupleIndex: number; // -1 per terrain, 11..25 per lenti quantitative
  log?: boolean;
  ramp: string[];
  format: (v: number) => string;
  shortFormat: (v: number) => string;
  sourceNote: string;
  desc: string;
}

// Palette e definizioni fedeli al 100% a ItaliaCiv
export const LENSES: LensMeta[] = [
  {
    id: "terrain",
    category: "Mappa di base",
    name: "Terreno",
    unit: "",
    tupleIndex: -1,
    ramp: ["#2f5d34", "#5c8233", "#c8b362", "#8e7f68", "#d9dee6"],
    format: () => "",
    shortFormat: () => "",
    sourceNote: "Copernicus DEM GLO-90 · ESA WorldCover 2021",
    desc: "Copertura del suolo prevalente e classe di rilievo con ombreggiatura da nord-ovest.",
  },
  {
    id: "density",
    category: "Persone",
    name: "Popolazione",
    unit: "ab/km²",
    tupleIndex: 11,
    log: true,
    ramp: ["#1b1035", "#4b2377", "#9a3b8a", "#e0645e", "#f9b24a", "#fff3a8"],
    format: (v) => `${Math.round(v).toLocaleString("it-IT")} ab/km²`,
    shortFormat: (v) => `${Math.round(v).toLocaleString("it-IT")}`,
    sourceNote: "ISTAT POSAS 2025 + Sezioni di Censimento (scala log)",
    desc: "Residenti per km² al 1° gennaio 2025 distribuiti sulle sezioni sub-comunali.",
  },
  {
    id: "age",
    category: "Persone",
    name: "Età mediana",
    unit: "anni",
    tupleIndex: 12,
    ramp: ["#00224e", "#35456c", "#666970", "#948e77", "#c8b866", "#fee838"],
    format: (v) => `${v.toFixed(1).replace(".", ",")} anni`,
    shortFormat: (v) => `${v.toFixed(1).replace(".", ",")} anni`,
    sourceNote: "ISTAT POSAS 1° gennaio 2025",
    desc: "Età mediana calcolata dalla popolazione per singolo anno di età.",
  },
  {
    id: "over65",
    category: "Persone",
    name: "Over 65",
    unit: "%",
    tupleIndex: 13,
    ramp: ["#0b0405", "#382a54", "#395d9c", "#3497a9", "#60ceac", "#def5e5"],
    format: (v) => `${(v * 100).toFixed(1).replace(".", ",")}%`,
    shortFormat: (v) => `${(v * 100).toFixed(0)}%`,
    sourceNote: "ISTAT POSAS 1° gennaio 2025",
    desc: "Quota di residenti di 65 anni e più sul totale della popolazione.",
  },
  {
    id: "under15",
    category: "Persone",
    name: "Under 15",
    unit: "%",
    tupleIndex: 14,
    ramp: ["#1a0a2e", "#3f1d6b", "#6a3fa0", "#9a72c9", "#c9a9e6", "#f3e8ff"],
    format: (v) => `${(v * 100).toFixed(1).replace(".", ",")}%`,
    shortFormat: (v) => `${(v * 100).toFixed(1).replace(".", ",")}%`,
    sourceNote: "ISTAT POSAS 1° gennaio 2025",
    desc: "Quota di residenti con meno di 15 anni sul totale.",
  },
  {
    id: "growth",
    category: "Persone",
    name: "Crescita",
    unit: "%",
    tupleIndex: 15,
    ramp: ["#67001f", "#d6604d", "#f7f7f7", "#92c5de", "#2166ac", "#053061"],
    format: (v) => `${v >= 0 ? "+" : ""}${(v * 100).toFixed(1).replace(".", ",")}%`,
    shortFormat: (v) => `${v >= 0 ? "+" : ""}${(v * 100).toFixed(1).replace(".", ",")}%`,
    sourceNote: "ISTAT POSAS 2022–2025",
    desc: "Variazione percentuale della popolazione residente tra il 2022 e il 2025.",
  },
  {
    id: "foreign",
    category: "Persone",
    name: "Stranieri",
    unit: "%",
    tupleIndex: 16,
    ramp: ["#0b0405", "#382a54", "#395d9c", "#3497a9", "#60ceac", "#def5e5"],
    format: (v) => `${(v * 100).toFixed(1).replace(".", ",")}%`,
    shortFormat: (v) => `${(v * 100).toFixed(1).replace(".", ",")}%`,
    sourceNote: "Censimento permanente ISTAT 2024 (9+ anni)",
    desc: "Quota di residenti di 9 anni e più con cittadinanza straniera o apolidi.",
  },
  {
    id: "income",
    category: "Prosperità",
    name: "Reddito",
    unit: "€",
    tupleIndex: 17,
    ramp: ["#3a1c0b", "#7a4413", "#b8781f", "#e3b23c", "#f6e27f", "#fffbe0"],
    format: (v) => `€${Math.round(v).toLocaleString("it-IT")}`,
    shortFormat: (v) => `€${(v / 1000).toFixed(1).replace(".", ",")}K`,
    sourceNote: "MEF Dipartimento delle Finanze, IRPEF 2023",
    desc: "Reddito complessivo IRPEF medio per contribuente.",
  },
  {
    id: "degrees",
    category: "Conoscenza",
    name: "Laureati",
    unit: "%",
    tupleIndex: 18,
    ramp: ["#08203e", "#0f4c81", "#2a7fc1", "#5fa8e0", "#a6d1f2", "#eaf5ff"],
    format: (v) => `${(v * 100).toFixed(1).replace(".", ",")}%`,
    shortFormat: (v) => `${(v * 100).toFixed(1).replace(".", ",")}%`,
    sourceNote: "Censimento permanente ISTAT 2024 (9+ anni)",
    desc: "Quota di residenti (9+ anni) con laurea triennale, magistrale o dottorato.",
  },
  {
    id: "agri_share",
    category: "Lavoro",
    name: "Agricoltura",
    unit: "%",
    tupleIndex: 19,
    ramp: ["#141d05", "#2f4510", "#557019", "#84a02a", "#b8cf55", "#eef7b8"],
    format: (v) => `${(v * 100).toFixed(1).replace(".", ",")}%`,
    shortFormat: (v) => `${(v * 100).toFixed(0)}%`,
    sourceNote: "Censimento permanente ISTAT (sezione Ateco A)",
    desc: "Occupati residenti in agricoltura, silvicoltura e pesca sul totale.",
  },
  {
    id: "industry_share",
    category: "Lavoro",
    name: "Industria",
    unit: "%",
    tupleIndex: 20,
    ramp: ["#1a0d05", "#4a2310", "#7e3d16", "#b8641f", "#e39a45", "#fbe0b0"],
    format: (v) => `${(v * 100).toFixed(1).replace(".", ",")}%`,
    shortFormat: (v) => `${(v * 100).toFixed(0)}%`,
    sourceNote: "Censimento permanente ISTAT (sezioni Ateco B–F)",
    desc: "Occupati residenti in manifattura, estrazione, energia e costruzioni.",
  },
  {
    id: "knowledge_share",
    category: "Lavoro",
    name: "Servizi avanzati",
    unit: "%",
    tupleIndex: 21,
    ramp: ["#08203e", "#0f4c81", "#2a7fc1", "#5fa8e0", "#a6d1f2", "#eaf5ff"],
    format: (v) => `${(v * 100).toFixed(1).replace(".", ",")}%`,
    shortFormat: (v) => `${(v * 100).toFixed(1).replace(".", ",")}%`,
    sourceNote: "Censimento permanente ISTAT (sezioni Ateco K–N)",
    desc: "Occupati in finanza, immobiliare, professioni scientifiche/tecniche e supporto imprese.",
  },
  {
    id: "unemployment",
    category: "Lavoro",
    name: "Disoccupazione",
    unit: "%",
    tupleIndex: 22,
    ramp: ["#03051a", "#4c1d4b", "#a11a5b", "#e83f3f", "#f69c73", "#faebdd"],
    format: (v) => `${(v * 100).toFixed(1).replace(".", ",")}%`,
    shortFormat: (v) => `${(v * 100).toFixed(1).replace(".", ",")}%`,
    sourceNote: "Censimento permanente ISTAT 2024 (15+ anni)",
    desc: "Persone in cerca di occupazione diviso le forze di lavoro.",
  },
  {
    id: "elevation",
    category: "Territorio",
    name: "Orografia",
    unit: "m",
    tupleIndex: 5,
    ramp: [
      "#5fa8c8",
      "#6fb57d",
      "#98c97a",
      "#d5d887",
      "#e2be76",
      "#c98f55",
      "#9e623d",
      "#8c7a72",
      "#e6eaef",
    ],
    format: (v) => `${Math.round(v).toLocaleString("it-IT")} m s.l.m.`,
    shortFormat: (v) => `${Math.round(v).toLocaleString("it-IT")} m`,
    sourceNote: "Copernicus DEM GLO-90 (quota media esagono + ombreggiatura NW)",
    desc: "Altimetria ipsometrica non lineare: evidenzia le depressioni sotto il livello del mare (< 0 m), la fascia della Via Emilia e il crinale appenninico.",
  },
  {
    id: "forest",
    category: "Territorio",
    name: "Boschi",
    unit: "%",
    tupleIndex: 23,
    ramp: ["#0b1f0f", "#14401c", "#1f6b2b", "#3a9443", "#7fc07a", "#d5efcd"],
    format: (v) => `${Math.round(v * 100)}%`,
    shortFormat: (v) => `${Math.round(v * 100)}%`,
    sourceNote: "ESA WorldCover 2021 v200 (classe 10)",
    desc: "Quota della terra dell'esagono coperta da alberi e boschi.",
  },
  {
    id: "farmland",
    category: "Territorio",
    name: "Coltivi",
    unit: "%",
    tupleIndex: 24,
    ramp: ["#141d05", "#2f4510", "#557019", "#84a02a", "#b8cf55", "#eef7b8"],
    format: (v) => `${Math.round(v * 100)}%`,
    shortFormat: (v) => `${Math.round(v * 100)}%`,
    sourceNote: "ESA WorldCover 2021 v200 (classe 40)",
    desc: "Quota della terra dell'esagono occupata da campi coltivati.",
  },
  {
    id: "developed",
    category: "Territorio",
    name: "Costruito",
    unit: "%",
    tupleIndex: 25,
    ramp: ["#121218", "#2c2c3c", "#4b4b66", "#727294", "#a3a3c2", "#e2e2f0"],
    format: (v) => `${Math.round(v * 100)}%`,
    shortFormat: (v) => `${Math.round(v * 100)}%`,
    sourceNote: "ESA WorldCover 2021 v200 (classe 50)",
    desc: "Quota della terra dell'esagono coperta da edifici e infrastrutture.",
  },
];

export const BIOME_NAMES: Record<number, string> = {
  0: "Acqua / Valli",
  1: "Bosco e macchia",
  2: "Bosco di latifoglie",
  3: "Bosco di conifere",
  4: "Arbusteto",
  5: "Prateria",
  6: "Coltivi",
  7: "Zona umida",
  8: "Urbano",
  9: "Roccia e suolo nudo",
  10: "Neve e ghiaccio",
};

export const RELIEF_NAMES: Record<number, string> = {
  0: "Pianura",
  1: "Colline",
  2: "Montagne",
  3: "Vette",
};

// Colori di base Civilization per i biomi (palette pittorica ItaliaCiv)
export const BIOME_COLORS: Record<number, [number, number, number]> = {
  0: [54, 108, 146],   // Acqua interna / Valli di Comacchio
  1: [112, 134, 82],   // Bosco e macchia (<500m)
  2: [92, 118, 72],    // Bosco di latifoglie (500-1300m)
  3: [68, 96, 70],     // Bosco di conifere (>=1300m)
  4: [136, 146, 86],   // Arbusteto
  5: [160, 176, 102],  // Prateria
  6: [186, 172, 96],   // Coltivi (base grano/ocra)
  7: [88, 128, 112],   // Zona umida
  8: [152, 136, 98],   // Urbano (lastricato caldo e cotto sotto gli isolati)
  9: [132, 134, 118],  // Roccia / calanchi
  10: [216, 224, 232], // Neve
};

export const PLACE_KIND_LABELS: Record<number, string> = {
  0: "Comune",
  1: "Quartiere",
  2: "Frazione",
  3: "Nucleo abitato",
  4: "Polo produttivo",
  5: "Territorio",
};

export const SPEC_EXPLANATIONS: Record<string, string> = {
  "Metropoli dei servizi":
    "Classificazione ISTAT 2026: polo metropolitano terziario con altissima concentrazione di servizi avanzati, ICT, ricerca, finanza e pubblica amministrazione.",
  "Città dei servizi":
    "Sistema locale urbano pluri-specializzato in cui convivono servizi avanzati, commercio, turismo e funzioni direzionali.",
  "Città di servizi":
    "Sistema locale urbano di dimensione intermedia con prevalenza di attività terziarie, commercio e servizi alla persona.",
  "Città delle macchine":
    "Distretto meccanico ed elettromeccanico ad alta specializzazione produttiva (packaging, motoristica, automazione industriale e meccatronica).",
  "Città dei motori":
    "Sistema locale specializzato nella fabbricazione di autoveicoli, motocicli e componentistica ad alte prestazioni.",
  "Città della ceramica":
    "Distretto leader nella produzione di materiali da costruzione, piastrelle ceramiche e vetro.",
  "Città del cibo":
    "Sistema locale dell'agroalimentare e delle filiere DOP/IGP di trasformazione alimentare e bevande.",
  "Città della moda":
    "Distretto tessile, abbigliamento e maglieria ad alta densità di imprese artigiane e manifatturiere.",
  "Città della scarpa":
    "Distretto specializzato nella lavorazione di pelli, cuoio e calzature.",
  "Città del mobile":
    "Distretto specializzato nella lavorazione del legno e produzione di mobili e arredamento.",
  "Città della chimica":
    "Sistema locale specializzato in chimica, gomma, materie plastiche e farmaceutica.",
  "Città portuale":
    "Sistema locale imperniato su scali marittimi, cantieristica navale e logistica portuale.",
  "Località turistica":
    "Sistema locale a forte vocazione turistica e ricettiva (costiera o appenninica) con alta incidenza di alloggio e ristorazione.",
  "–":
    "Sistema locale non specializzato in un singolo settore dominante, con economia equilibrata tra più attività.",
};

export const HEX_IDX = {
  COL: 0,
  ROW: 1,
  KIND: 2,
  BIOME: 3,
  RELIEF: 4,
  ELEV: 5,
  SHADE: 6,
  COM_IDX: 7,
  SLL_IDX: 8,
  PROV_IDX: 9,
  POP: 10,
  DENSITY: 11,
  AGE: 12,
  OVER65: 13,
  UNDER15: 14,
  GROWTH: 15,
  FOREIGN: 16,
  INCOME: 17,
  DEGREES: 18,
  AGRI: 19,
  IND: 20,
  ADV: 21,
  UNEMP: 22,
  FOREST: 23,
  FARMLAND: 24,
  DEVELOPED: 25,
  DOM_PCT: 26,
  PLACE_NAME: 27,
  PLACE_KIND: 28,
  PARK_IDX: 29,
  PARK_SHARE: 30,
} as const;

export type RawHexTuple =
  | [number, number, number, number, number, number, number, number, number, number]
  | [
      number, number, number, number, number, number, number, number, number, number,
      number, number, number, number, number, number, number, number, number, number,
      number, number, number, number, number, number, number, string, number,
      number?, number?
    ];

export type ParkKind = "nazionale" | "interregionale" | "regionale";

export interface ParkBiomeRow {
  biome: number;
  name: string;
  share: number;
}

export interface ParkComuneRow {
  comIdx: number;
  name: string;
  sigla: string;
  share: number;
}

export interface ParkRow {
  idx: number;
  id: string;
  name: string;
  shortName: string;
  kind: ParkKind;
  year: number;
  ente: string;
  desc: string;
  areaKm2: number;
  erShare: number;
  hexCount: number;
  col: number;
  row: number;
  gx: number;
  gy: number;
  elevMin: number;
  elevMean: number;
  elevMax: number;
  pop: number;
  biomes: ParkBiomeRow[];
  comuni: ParkComuneRow[];
  hexes: [number, number][];
}

export interface DistrictItem {
  id: string;
  name: string;
  color: string;
  desc: string;
  jobs: number;
  share: number;
  lq: number;
  excess: number;
  col: number;
  row: number;
}

export interface SectorItem {
  code: string;
  name: string;
  jobs: number;
  share: number;
  lq: number;
}

export interface SllCity {
  idx: number;
  id: number;
  code: string;
  name: string;
  regLabel: string;
  isERLead: boolean;
  hqCol: number;
  hqRow: number;
  specCode: string;
  specTitle: string;
  hexCount: number;
  areaKm2: number;
  pop: number;
  erPop?: number;
  erComuniCount?: number;
  totalComuniCount?: number;
  growth: number;
  gdpMln: number;
  gdpPerCap: number;
  income: number;
  medianAge: number;
  degrees: number;
  foreign: number;
  unemp: number;
  over65: number;
  under15: number;
  yields: {
    food: number;
    prod: number;
    gold: number;
    sci: number;
    cul: number;
  };
  ranksNat: {
    pop: number;
    gdp: number;
    gdpCap: number;
    growth: number;
  };
  ranksReg: {
    pop: number;
    gdp: number;
    gdpCap: number;
    growth: number;
  } | null;
  pictograms: {
    gen: [number, number, number, number];
    edu: [number, number, number, number];
  };
  asiaTotal: number;
  sectors: SectorItem[];
  districts: DistrictItem[];
  comuniIds: number[];
  parkIdxs?: number[];
  peers: number[];
}

export interface ComuneRow {
  idx: number;
  code: string;
  name: string;
  provIdx: number;
  sigla: string;
  sllIdx: number;
  gx: number;
  gy: number;
  areaKm2: number;
  hexCount: number;
  pop: number;
  density: number;
  age: number;
  over65: number;
  under15: number;
  growth: number;
  foreign: number;
  income: number;
  degrees: number;
  agri: number;
  ind: number;
  adv: number;
  unemp: number;
  gdpMln: number;
  empTot: number;
  coatUrl: string | null;
  flagUrl: string | null;
  wikiUrl?: string | null;
  pictograms: {
    gen: [number, number, number, number];
    edu: [number, number, number, number];
    work: [number, number, number, number, number];
  };
  ranksReg: {
    pop: number;
    income: number;
    degrees: number;
    growth: number;
  };
  parkIdxs?: number[];
  peers: number[];
}

export interface ProvinceRow {
  idx: number;
  uts: number;
  sigla: string;
  name: string;
  gx: number;
  gy: number;
  areaKm2: number;
  pop: number;
  growth: number;
  gdpMln: number;
  gdpPerCap: number;
  income: number;
  degrees: number;
  unemp: number;
  over65: number;
}

export interface WonderItem {
  id: string;
  kind: "unesco" | "park";
  name: string;
  year: number;
  city: string;
  col: number;
  row: number;
  gx: number;
  gy: number;
}

export interface HubItem {
  id: string;
  kind: "port" | "airport";
  code: string;
  name: string;
  metric: string;
  col: number;
  row: number;
  gx: number;
  gy: number;
}

export interface ResourceItem {
  name: string;
  fuel: string;
  typeLabel: string;
  mw: number;
  col: number;
  row: number;
  gx: number;
  gy: number;
}

export interface EmiliaCivData {
  grid: {
    cols: number;
    rows: number;
    hexRadiusM: number;
    hexDiameterKm: number;
    hexAreaKm2: number;
  };
  region: {
    name: string;
    code: string;
    pop: number;
    employed: number;
    growth: number;
    areaKm2: number;
    hexCount: number;
    italyCivHexCount: number;
    scaleFactor: number;
    gdpMld: number;
    gdpPerCap: number;
    income: number;
    unemp: number;
    degrees: number;
    foreign: number;
    medianAge: number;
    over65: number;
    under15: number;
    yields: {
      food: number;
      prod: number;
      gold: number;
      sci: number;
      cul: number;
    };
    itRanks: {
      food: number;
      prod: number;
      gold: number;
      sci: number;
      cul: number;
    };
    itBenchmarks: {
      unemp: number;
      income: number;
      degrees: number;
      over65: number;
      medianAge: number;
      foreign: number;
    };
    topSectors: SectorItem[];
    landcover: {
      biome: number;
      name: string;
      hexes: number;
      share: number;
      areaKm2: number;
    }[];
  };
  provinces: ProvinceRow[];
  slls: SllCity[];
  comuni: ComuneRow[];
  parks: ParkRow[];
  contextRegions: string[];
  contextLabels: { name: string; gx: number; gy: number }[];
  lensStats: Record<
    string,
    { p02: number; p50: number; p98: number; hist: number[] }
  >;
  overlays: {
    rivers: RiverPolyline[];
    riverComuni?: Record<string, number[]>;
    riverBasins?: Record<string, RiverBasinData>;
    peaks?: PeakItem[];
    roads: RoadPolyline[];
    roadFlares?: number[][][];
    roadComuni?: Record<string, number[]>;
    railways: RailPolyline[];
    railComuni?: Record<string, number[]>;
    wonders: WonderItem[];
    hubs: HubItem[];
    resources: ResourceItem[];
  };
  hexes: RawHexTuple[];
}

export interface PeakItem {
  id: string;
  name: string;
  kind: "peak" | "pass";
  elevM: number;
  prov: string;
  gx: number;
  gy: number;
}

export interface RiverBasinData {
  hexes: [number, number][];
  areaErKm2: number;
  elevMin: number;
  elevMax: number;
  comuniIdxs: number[];
  pop: number;
  source: string;
  scopeNote?: string;
  subBasins?: string[];
}

export interface RiverPolyline {
  n: string;
  r: 1 | 2 | 3;
  p: number[][];
}

export interface RoadPolyline {
  c: "m" | "p" | "s";
  l?: string;
  p: number[][];
}

export type RailKind = "av" | "main" | "reg" | "ctx";

export interface RailPolyline {
  id: string;
  k: RailKind;
  p: number[][];
}

export interface MapLayerFlags {
  rivers: boolean;
  roads: boolean;
  railways: boolean;
  hubs: boolean;
  wonders: boolean;
  parks: boolean;
  resources: boolean;
  comBorders: boolean;
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

export function sampleRamp(
  val: number,
  p02: number,
  p98: number,
  ramp: string[],
  isLog?: boolean
): [number, number, number] {
  let t = 0;
  if (isLog) {
    const lo = Math.log10(Math.max(p02, 0.5));
    const hi = Math.log10(Math.max(p98, 1.0));
    const lv = Math.log10(Math.max(val, 0.5));
    t = hi > lo ? (lv - lo) / (hi - lo) : 0.5;
  } else {
    t = p98 > p02 ? (val - p02) / (p98 - p02) : 0.5;
  }
  t = Math.max(0, Math.min(1, t));
  const scaled = t * (ramp.length - 1);
  const idx = Math.min(Math.floor(scaled), ramp.length - 2);
  const frac = scaled - idx;
  const c0 = hexToRgb(ramp[idx]);
  const c1 = hexToRgb(ramp[idx + 1]);
  return [
    Math.round(c0[0] + (c1[0] - c0[0]) * frac),
    Math.round(c0[1] + (c1[1] - c0[1]) * frac),
    Math.round(c0[2] + (c1[2] - c0[2]) * frac),
  ];
}

export const HYPSOMETRIC_STOPS: [number, string][] = [
  [-5, "#4a93b8"],
  [0, "#6fb57d"],
  [25, "#98c97a"],
  [100, "#d5d887"],
  [250, "#e2be76"],
  [550, "#c98f55"],
  [950, "#9e623d"],
  [1350, "#8c7a72"],
  [1750, "#e6eaef"],
];

function lerpRgbStops(
  val: number,
  stops: [number, string][]
): [number, number, number] {
  if (val <= stops[0][0]) return hexToRgb(stops[0][1]);
  const last = stops[stops.length - 1];
  if (val >= last[0]) return hexToRgb(last[1]);
  for (let i = 0; i < stops.length - 1; i++) {
    const [e0, h0] = stops[i];
    const [e1, h1] = stops[i + 1];
    if (val <= e1) {
      const t = e1 > e0 ? (val - e0) / (e1 - e0) : 0;
      const c0 = hexToRgb(h0);
      const c1 = hexToRgb(h1);
      return [
        Math.round(c0[0] + (c1[0] - c0[0]) * t),
        Math.round(c0[1] + (c1[1] - c0[1]) * t),
        Math.round(c0[2] + (c1[2] - c0[2]) * t),
      ];
    }
  }
  return hexToRgb(last[1]);
}

export function sampleHypsometric(elevM: number): [number, number, number] {
  if (elevM < 0) {
    return lerpRgbStops(elevM, [
      [-5, "#4a93b8"],
      [-0.1, "#7ec0d8"],
    ]);
  }
  return lerpRgbStops(elevM, HYPSOMETRIC_STOPS.slice(1));
}

export function elevationBand(elevM: number): number {
  if (elevM < 0) return 0;
  if (elevM < 100) return 1;
  if (elevM < 300) return 2;
  if (elevM < 600) return 3;
  if (elevM < 1000) return 4;
  if (elevM < 1400) return 5;
  return 6;
}

export function fmtCompact(n: number): string {
  if (Math.abs(n) >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(2).replace(".", ",")}M`;
  }
  if (Math.abs(n) >= 10_000) {
    return `${Math.round(n / 1000)}K`;
  }
  if (Math.abs(n) >= 1_000) {
    return `${(n / 1000).toFixed(1).replace(".", ",")}K`;
  }
  return Math.round(n).toLocaleString("it-IT");
}
