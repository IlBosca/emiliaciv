# EmiliaCiv — L'Emilia-Romagna come una mappa di strategia (Scala 10×)

Adattamento ad alta risoluzione (**10×**) di *ItaliaCiv* (ispirato a *usaciv* di Andrej Karpathy) dedicato all'**Emilia-Romagna**: una mappa strategica **2D su `<canvas>`** in stile *Civilization* costruita interamente su dati pubblici ufficiali (ISTAT, MEF, Eurostat, Copernicus, ESA WorldCover, Natural Earth, WRI).

- **2.401 esagoni regolari *flat-top*** da **3,8 km** vertice-vertice ($9{,}35\text{ km}^2$ ciascuno, esattamente $\frac{1}{10}$ dell'area degli esagoni da 12 km / $93{,}5\text{ km}^2$ di ItaliaCiv, dove l'Emilia-Romagna conta ~241 esagoni).
- **Zero librerie pesanti 3D**: motore grafico HTML5 `<canvas>` 2D ad alto DPI (~72 KB JS compresso) con biomi illustrati, rilievo ombreggiato NO, coste, fiumi, strade, ferrovie, meraviglie UNESCO, parchi nazionali, porti/aeroporti, centrali elettriche e minimappa.
- **Completezza dati**:
  - **7 Rese regionali** (*Popolazione*, *Cibo*, *Produzione*, *Oro/PIL*, *Scienza*, *Cultura*, *Disoccupazione*)
  - **16 Lenti in 6 categorie** con legenda a istogramma filtrabile
  - **35 Sistemi Locali del Lavoro (SLL)** con **Vista Città** (perimetro ciano, 17 specializzazioni ufficiali ISTAT 2026, fino a 5 Distretti con $\text{QL} \ge 1{,}25$, 6 tab analitici e pittogrammi)
  - **330 Comuni** e **9 Province** esplorabili sulla mappa e nei **8 Consiglieri** (*Custode del focolare* con scatter plot, *Tesoriere*, *Custode del censimento*, *Studioso di corte*, *Agrimensore*, *Meraviglie*, *Energia*, *Cartografo*) + **Almanacco a 7 pagine**.

## Struttura del progetto

```plaintext
emilia-romagna-h3/
├── pipeline/                              # Pipeline dati Python (offline / una tantum)
│   ├── download_istat.py                  # Sezioni di censimento ISTAT R08 (60.171 poligoni)
│   ├── download_emiliaciv_sources.py      # SLL, Specializzazioni, POSAS 2022/2025, MEF IRPEF, ASIA, Eurostat, Natural Earth, WRI
│   ├── download_rasters_er.py             # Overview COG Copernicus DEM GLO-90 + ESA WorldCover 2021
│   ├── build_emiliaciv.py                 # Costruisce web/public/data/emiliaciv.json (620 KB) in ~5s
│   └── requirements.txt
└── web/                                   # Web app 100% statica (React + TypeScript + Canvas 2D)
    ├── public/data/emiliaciv.json         # Dataset completo statico (~620 KB, ~160 KB gzip)
    └── src/
        ├── civTypes.ts                    # Tipi, palette delle 16 lenti e scale colore
        ├── components/CivMapCanvas.tsx    # Motore 2D Canvas Civilization + Minimappa + Tooltip
        ├── components/CityAndRegionSidebar.tsx # Scheda Regione + Vista Città a 6 tab
        ├── components/AdvisorsAndModals.tsx    # 8 Consiglieri, Scatter plot, Cartografo e Almanacco
        ├── App.tsx                        # Topbar 7 rese, dock lenti, legenda istogramma e URL sync
        └── styles.css                     # Tema oro antico / pergamena / blu notte
```

## Avvio locale e Build statico

```powershell
cd web
npm run dev      # sviluppo locale
npm run build    # genera il sito statico pronto per Cloudflare Pages / GitHub Pages / Netlify in web/dist/
```
