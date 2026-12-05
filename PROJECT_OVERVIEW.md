# EmiliaCiv — Project Overview (LLM & Developer Quick Reference)

> **Scopo di questo documento**: fornire a qualsiasi sviluppatore o modello LLM una mappa completa, precisa e autosufficiente dell'architettura, dei file, dello schema dati, della pipeline geografica e delle decisioni tecniche di **EmiliaCiv**, evitando di dover scansionare l'intero repository prima di intervenire.

---

## 1. Scopo, Stack Tecnologico e Deployment

**EmiliaCiv** è un adattamento ad alta risoluzione (**scala 10×** rispetto a *ItaliaCiv*) dedicato all'**Emilia-Romagna**: una mappa strategica interattiva 2D in stile *Civilization* costruita interamente su dati pubblici ufficiali (ISTAT, MEF, Eurostat, Copernicus, ESA WorldCover, Natural Earth, WRI, MASE, Regione Emilia-Romagna).

- **Architettura runtime**: applicazione **100% statica client-side** (nessun backend o server applicativo a runtime).
- **Frontend**: React + TypeScript + Vite (`web/`), rendering custom su **HTML5 `<canvas>` 2D** ad alto DPI senza librerie 3D.
- **Dati & Asset runtime**:
  - Dataset statico precomputato: `web/public/data/emiliaciv.json` (`913.698` byte ≈ `0,87 MB`).
  - Stemmi araldici comunali locali: `web/public/coats/` (`330` file locali, uno per ciascuno dei 330 comuni).
- **Pipeline offline**: script Python (`pipeline/`) eseguiti offline tramite `pipeline/.venv\Scripts\python.exe` per scaricare fonti geografiche/statistiche, riparare geometrie idrografiche, generare la griglia esagonale e validare `emiliaciv.json`.
- **URL Live (Production)**: <https://ilbosca.github.io/emiliaciv/>
- **Repository Git**: <https://github.com/IlBosca/emiliaciv> (branch `main`)
- **CI/CD**: `.github/workflows/deploy-pages.yml` esegue automaticamente la build di `web/` su Node 20 e pubblica `web/dist/` (con `.nojekyll` e `base: "./"`) su GitHub Pages ad ogni push su `main`.

---

## 2. Mappa Completa dei File

```text
emilia-romagna-h3/
├── .github/
│   └── workflows/
│       └── deploy-pages.yml          # Build Vite + deploy automatico su GitHub Pages (push su main)
├── .gitignore                        # Esclude pipeline/.venv, data_raw, data_out, node_modules, dist, *.zip
├── README.md                         # Introduzione rapida al progetto e link a PROJECT_OVERVIEW.md
├── PROJECT_OVERVIEW.md               # Questo file di riferimento completo per sviluppatori e LLM
│
├── pipeline/                         # Pipeline geospaziale e statistica offline (Python)
│   ├── requirements.txt              # Dipendenze Python (shapely, geopandas/pyproj/rasterio, ecc.)
│   ├── build_emiliaciv.py            # Orchestratore principale: costruisce griglia 112x55 e emiliaciv.json
│   ├── build_h3_grid.py              # Script ausiliario/storico per griglia H3
│   ├── download_emiliaciv_sources.py # Download fonti base (confini, reti, indicatori)
│   ├── download_istat.py             # Scaricamento/parsing microdati ISTAT e SLL 2026
│   ├── download_rasters_er.py        # Scaricamento dati raster (DEM/orografia, land cover)
│   ├── download_parks_er.py          # Scaricamento confini aree protette / parchi ER
│   ├── download_rivers_er.py         # Scaricamento e riparazione reticolo fluviale ER (OSM + MASE WFS)
│   ├── download_basins_er.py         # Scaricamento bacini fluviali ER da geoportale MASE
│   ├── fetch_heraldry.py             # Download e normalizzazione dei 330 stemmi comunali in web/public/coats/
│   └── validate_emiliaciv.py         # Suite di validazione integrità e vincoli su emiliaciv.json
│
└── web/                              # Frontend React + TypeScript + Vite + Canvas 2D
    ├── index.html
    ├── package.json                  # Script npm (dev, build, test) e dipendenze React/Vite/Vitest
    ├── package-lock.json
    ├── tsconfig.json
    ├── vite.config.ts                # Configurazione Vite (base: "./" per GitHub Pages /emiliaciv/)
    ├── public/
    │   ├── _headers                  # Header statici opzionali
    │   ├── coats/                    # 330 file locali per gli stemmi dei comuni
    │   └── data/
    │       └── emiliaciv.json        # Dataset master precomputato (~0,87 MB)
    └── src/
        ├── main.tsx                  # Entry point React
        ├── App.tsx                   # Stato globale, hash URL, tastiera, search, topbar, lens dock, routing sidebar
        ├── civTypes.ts               # Tipi TS, EmiliaCivData, LENSES (17), BIOME_COLORS, HEX_IDX (0..30), stops ipsometrici
        ├── styles.css                # Tema UI completo, responsive PC/tablet, pannelli laterali e modali
        ├── __tests__/
        │   └── core.test.ts          # 9 unit test Vitest su geometria, indici, lenti e helper core
        ├── data/
        │   ├── riversCatalog.ts      # Catalogo dettagliato di 31 profili fluviali (27 ER + 4 contesto)
        │   └── wikiCatalog.ts        # Catalogo link Wikipedia/ISTAT/UNESCO + WonderDetail storico per le 5 Meraviglie
        ├── map/
        │   ├── mapGeometry.ts        # Matematica griglia esagonale flat-top e proiezioni/distanze su canvas
        │   └── urbanTopology.ts      # Topologia perimetri urbani SLL / cluster comunali e contorni mappa
        └── components/
            ├── CivMapCanvas.tsx      # Motore di rendering Canvas 2D, layer stack, collision guard, minimap, hit-test
            ├── civSprites.ts         # Sprite procedurali 2.5D/vettoriali (biomi, città, hub, centrali, icone)
            ├── civWonderSprites.ts   # 5 sprite 2.5D dedicati stile Civilization per le Meraviglie UNESCO
            ├── CityAndRegionSidebar.tsx # Contenitore sidebar contestuale (switch fra le viste entità)
            ├── AdvisorsAndModals.tsx # 8 Consiglieri + Almanacco a 7 pagine + modali informativi
            ├── CivTooltip.tsx        # Tooltip dinamico al passaggio mouse sugli esagoni ed entità mappa
            ├── Gonfalone.tsx         # Rendering gonfalone/stemma comunale con fallback sicuro
            └── sidebar/
                ├── RegionView.tsx    # Vista riepilogativa Emilia-Romagna e 9 Province
                ├── SllCityView.tsx   # Vista Città (35 SLL, 17 specializzazioni ISTAT, distretti QL >= 1,25, 6 tab)
                ├── ComuneView.tsx    # Scheda dettaglio singolo Comune (su 330 comuni)
                ├── ParkView.tsx      # Scheda Parco / Area Protetta (17 parchi)
                ├── RiverView.tsx     # Scheda Fiume + evidenziazione bacino idrografico
                ├── WonderView.tsx    # Scheda Meraviglia UNESCO (storia, punti chiave, citazione, link ufficiali)
                └── PictogramBar.tsx  # Grafici a pittogrammi riutilizzabili nelle schede laterali
```

> **Directory non tracciate da `.gitignore`**: `pipeline/.venv/`, `pipeline/__pycache__/`, `pipeline/data_raw/`, `pipeline/data_out/`, `web/node_modules/`, `web/dist/`, `web/tsconfig.tsbuildinfo`.

---

## 3. Dataset `emiliaciv.json` & Indici Esagoni (`HEX_IDX`)

### 3.1 Dimensioni e Conteggi Verificati
- **Griglia mappa**: matrice esagonale **flat-top** di `112 × 55` celle (`6.160` esagoni totali di board).
- **Esagoni di terra Emilia-Romagna**: `2.401` esagoni (`kind == 4`), ciascuno da **`3,8 km`** vertice-vertice e **`9,35 km²`** di superficie.
- **Altimetria ER (`elevation`)**: intervallo esagoni da **`-4 m`** a **`1.736 m`** (`130` esagoni sotto il livello del mare `< 0 m`, mediana `116 m`; vetta più alta Monte Cimone `2.165 m` in `peaks`).
- **Entità censite**:
  - `comuni`: **`330`** comuni (ciascuno con `wikiUrl` e stemma locale in `web/public/coats/`).
  - `provinces`: **`9`** province emiliano-romagnole.
  - `slls`: **`35`** Sistemi Locali del Lavoro (`31` a guida Emilia-Romagna + `4` extra-regionali), con **17 specializzazioni ufficiali ISTAT 2026** e fino a 5 distretti per SLL con Quoziente di Localizzazione $\text{QL} \ge 1{,}25$.
  - `parks`: **`17`** aree protette (**2 Nazionali**, **1 Interregionale**, **14 Regionali**), distribuite su **`293` esagoni ER**.
  - `rivers`: **`27`** fiumi in ER (con `31` profili nel catalogo `riversCatalog.ts` inclusi 4 di contesto e `28` chiavi `riverComuni`).
  - `riverBasins`: **`26`** bacini fluviali MASE + gestione dedicata per Montone, Savena, Stirone e Rubicone (nessun segmento fluviale oltre `3,5 km` fuori dal proprio bacino).
  - `peaks`: **`15`** principali vette e passi appenninici.
  - `wonders`: **`5`** siti/Meraviglie UNESCO in Emilia-Romagna (`unesco_bo`, `unesco_ra`, `unesco_mo`, `unesco_fe`, `unesco_gessi`).
  - `resources`: **`9`** centrali elettriche/impianti energetici principali.
  - `hubs`: **`5`** infrastrutture strategiche (porto di Ravenna + aeroporti di Bologna, Rimini, Parma, Forlì).

### 3.2 `HEX_IDX` (`0..30`) e `EmiliaCivData` (`web/src/civTypes.ts`)
Ogni esagono nel payload compatto `emiliaciv.json` è codificato come array posizionale indicizzato tramite le costanti **`HEX_IDX`** (indici da **`0` a `30`**) definite in `web/src/civTypes.ts` — modificare sempre `HEX_IDX` in sincronia con `pipeline/build_emiliaciv.py` e `pipeline/validate_emiliaciv.py`:
- Tipologia cella (`kind`, dove `kind === 4` identifica la terraferma dell'Emilia-Romagna rispetto a mare e territori confinanti di contesto).
- Bioma (`BIOME_COLORS`), elevazione in metri, copertura del suolo (`forest`, `farmland`, `developed`), appartenenza amministrativa (`comune`, `province`, `sll`), indicatori demografici ed economici proiettati su esagono, appartenenza a parchi, reti stradali/ferroviarie e idrografia.
- L'interfaccia radice **`EmiliaCivData`** raccoglie la griglia esagoni, i dizionari delle entità (`comuni`, `provinces`, `slls`, `parks`, `rivers`, `riverBasins`, `riverComuni`, `peaks`, `wonders`, `resources`, `hubs`) e i metadati aggregati regionali per topbar, consiglieri e almanacco.

---

## 4. Architettura Frontend: Canvas, Lenti, UI & Schede

### 4.1 Stato Centrale e Deep-Linking (`web/src/App.tsx`)
`App.tsx` coordina lo stato applicativo e lo sincronizza nell'hash URL:
- **Formato hash URL**: `#lens=...&wonder|river|park|city|com=...&at=x,y,z&view=wonder|river|park|comune|city`
- Gestisce:
  - Selezione lente attiva e filtri interattivi sulla legenda a istogramma.
  - Barra superiore con **7 Rese regionali** (*Popolazione*, *Cibo*, *Produzione*, *Oro/PIL*, *Scienza*, *Cultura*, *Disoccupazione*).
  - Ricerca globale (comuni, SLL, parchi, fiumi, meraviglie) e scorciatoie da tastiera.
  - Apertura della sidebar contestuale o dei modali dei Consiglieri e dell'Almanacco.

### 4.2 Le 17 Lenti (`LENSES` in `web/src/civTypes.ts`)
Le lenti mappano metriche geografiche, demografiche, economiche e ambientali sulla griglia esagonale:
1. `terrain` — Mappa fisica / Biomi illustrati
2. `density` — Densità abitativa
3. `age` — Età media
4. `over65` — Indice anziani (65+)
5. `under15` — Fascia giovanile (<15)
6. `growth` — Dinamica demografica
7. `foreign` — Popolazione straniera
8. `income` — Reddito medio (MEF)
9. `degrees` — Laureati / Istruzione terziaria
10. `agri_share` — Quota addetti agricoltura
11. `industry_share` — Quota addetti industria
12. `knowledge_share` — Quota economia della conoscenza
13. `unemployment` — Tasso di disoccupazione
14. `elevation` — **Lente Orografia** con scala ipsometrica dedicata (`HYPSOMETRIC_STOPS`, `sampleHypsometric`, `elevationBand`) e visualizzazione di **15 Vette e Passi appenninici** (`peaks`)
15. `forest` — Copertura boschiva
16. `farmland` — Superficie agricola
17. `developed` — Suolo urbanizzato / artificiale

### 4.3 Motore Canvas 2D (`web/src/components/CivMapCanvas.tsx`)
Il canvas renderizza una pila ordinata di layer ad alto DPI più un canvas secondario di hover/selezione e una minimappa interattiva:
- **Layer geografici base**: biomi (`BIOME_COLORS`) o valori della lente attiva, ombreggiatura orografica NO (*hillshade*), coste e mari.
- **Layer tematici & reti**: bacino idrografico evidenziato quando un fiume è selezionato, perimetro SLL (ciano) e perimetri parchi, fiumi, strade, ferrovie.
- **Layer 2.5D & marker**: centrali elettriche (`resources`), porte/aeroporti (`hubs`), vette/passi (`peaks`), città/banner comunali e **5 Meraviglie UNESCO** (`civWonderSprites.ts`: `unesco_bo`, `unesco_ra`, `unesco_mo`, `unesco_fe`, `unesco_gessi` creati con `createWonderSprites()`).
- **Priorità Hit-Test (click/hover)**:
  `Banner -> Park -> Wonder -> River -> Hex`

### 4.4 Schede Laterali, Consiglieri e Almanacco
- **Sidebar (`CityAndRegionSidebar.tsx` -> `components/sidebar/`)**:
  - `RegionView.tsx`: panoramica Emilia-Romagna e 9 Province.
  - `SllCityView.tsx`: "Vista Città" per i 35 SLL con perimetro ciano, specializzazione ISTAT, fino a 5 Distretti (`QL >= 1,25`), 6 tab analitici e `PictogramBar.tsx`.
  - `ComuneView.tsx`: dettaglio per ciascuno dei 330 comuni con `Gonfalone.tsx` e link `wikiUrl`.
  - `ParkView.tsx`: scheda per i 17 parchi nazionali/interregionali/regionali.
  - `RiverView.tsx`: profilo idrologico del fiume da `riversCatalog.ts`, elenco comuni attraversati (`riverComuni`) ed evidenziazione del bacino su mappa.
  - `WonderView.tsx`: scheda storica e culturale delle 5 Meraviglie UNESCO alimentata da `WonderDetail` (`wikiCatalog.ts`: `history`, `highlights`, `quote`, `wikiUrl`, `officialUrl`, `unescoUrl`).
- **Consiglieri & Almanacco (`AdvisorsAndModals.tsx`)**:
  - **8 Consiglieri** (tra cui *Custode delle Meraviglie*, *Custode del focolare*, *Tesoriere*, *Custode del censimento*, *Studioso di corte*, *Agrimensore*, *Energia*, *Cartografo*).
  - **Almanacco a 7 pagine** per confronti regionali, provinciali e SLL.

---

## 5. Pipeline Python & Fonti Dati (`pipeline/`)

La pipeline scarica i dataset grezzi in `pipeline/data_raw/`, produce output intermedi in `pipeline/data_out/` e scrive il risultato finale in `web/public/data/emiliaciv.json`:
1. `download_emiliaciv_sources.py`, `download_istat.py`, `download_rasters_er.py`: scaricano confini amministrativi, dati ISTAT/SLL/MEF e layer raster (altimetria DEM, ESA WorldCover / Copernicus).
2. `download_parks_er.py`: raccoglie le geometrie dei 17 parchi nazionali, interregionali e regionali.
3. `download_basins_er.py`: scarica i **26 bacini idrografici** dell'Emilia-Romagna dal geoportale **MASE**.
4. `download_rivers_er.py`: estrae il reticolo fluviale e include la modalità **`--repair-only`** (vedi Gotchas).
5. `fetch_heraldry.py`: recupera e salva in locale i **330 stemmi** in `web/public/coats/`.
6. `build_emiliaciv.py`: campiona tutti i layer sulla griglia `112 × 55`, calcola metriche SLL/QL, allinea entità e genera `emiliaciv.json`.
7. `validate_emiliaciv.py`: verifica coerenza strutturale, conteggi, assenza di anomalie sui fiumi/bacini, elevazioni e schemi.

---

## 6. Gotchas & Decisioni Tecniche Importanti

1. **Path relativi obbligatori per GitHub Pages (`/emiliaciv/`)**:
   - `web/vite.config.ts` usa `base: "./"`.
   - Tutti i fetch e asset runtime devono usare path relativi (`./data/emiliaciv.json`, `./coats/...`) — **mai** iniziare con `/` assoluto o si rompono sul subpath `/emiliaciv/`.
2. **Riparazione fiumi e omonimi (`download_rivers_er.py --repair-only`)**:
   - Problema storico risolto: Overpass/OSM restituiva segmenti omonimi del **Samoggia** in Romagna (tra Lamone e Montone) e buchi di continuità su **Parma** (zona Langhirano–Porporano), **Arda** e **Savena**.
   - Soluzione implementata: il flag `--repair-only` riesegue pulizia/ricostruzione offline senza interrogare Overpass (spesso soggetto a rate-limit), filtrando i segmenti rispetto a `er_river_basins.geojson` e integrando la continuità tramite **MASE WFS (`ID.RETICOLO.FIUMI_TORRENTI`)**. Vincolo verificato: zero segmenti fluviali fuori dal proprio bacino oltre `3,5 km`.
3. **Posizionamento 2.5D delle Meraviglie UNESCO (`WONDER_BOARD_OFFSETS`) & collisioni**:
   - Per evitare che monumenti urbani come il Duomo di Modena o il Castello Estense finiscano in campagna fuori dal nucleo cittadino, `CivMapCanvas.tsx` applica `WONDER_BOARD_OFFSETS` (`unesco_bo: [-1.11, 0.50]`; `unesco_mo`, `unesco_fe`, `unesco_ra`, `unesco_gessi`: `[0, 0]`).
   - I City Banner si sollevano automaticamente sopra le bounding box delle meraviglie (`wonderScreenBoxes`) per non coprire gli sprite 2.5D.
   - Le etichette dei comuni ad alto zoom (`R >= 22`) saltano il rendering in caso di collisione geometrica vicino alle meraviglie UNESCO.
4. **SLL con codici extra-regionali**:
   - Dei `35` SLL presenti sulla mappa, `31` hanno comune capofila in ER e `4` sono SLL di confine con capofila extra-regionale.
5. **Validazione prima del push**:
   - Il workflow `.github/workflows/deploy-pages.yml` deploya automaticamente su `https://ilbosca.github.io/emiliaciv/` ad ogni push su `main`: eseguire sempre test e build (`npm test` e `npm run build` in `web/`) prima di pushare modifiche al codice.

---

## 7. Comandi Rapidi

### Frontend (`web/`)
```powershell
# Sviluppo locale (con HMR Vite)
cd web
npm run dev

# Test unitari (9 test Vitest in src/__tests__/core.test.ts)
npm test

# Build di produzione (TypeScript check + Vite bundle in web/dist/)
npm run build
```

### Pipeline Dati (`pipeline/`)
```powershell
# Esecuzione riparazione fiumi/bacini offline senza Overpass
pipeline\.venv\Scripts\python.exe pipeline/download_rivers_er.py --repair-only

# Rigenerazione completa del dataset web/public/data/emiliaciv.json
pipeline\.venv\Scripts\python.exe pipeline/build_emiliaciv.py

# Validazione integrità del JSON generato
pipeline\.venv\Scripts\python.exe pipeline/validate_emiliaciv.py
```

### GitHub CLI (`gh`) su questa macchina
- Eseguibile disponibile in: `C:\Users\ilbos\AppData\Local\Programs\gh-cli\bin\gh.exe` (autenticato con scope `repo,workflow`).
