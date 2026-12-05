# EmiliaCiv — L'Emilia-Romagna come una mappa di strategia (Scala 10×)

> **Demo Live**: <https://ilbosca.github.io/emiliaciv/>  
> **Documentazione tecnica completa (per sviluppatori e LLM)**: vedi [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md)

Adattamento ad alta risoluzione (**10×**) di *ItaliaCiv* (ispirato a *usaciv* di Andrej Karpathy) dedicato all'**Emilia-Romagna**: una mappa strategica **2D su `<canvas>`** in stile *Civilization* costruita interamente su dati pubblici ufficiali (ISTAT, MEF, Eurostat, Copernicus, ESA WorldCover, Natural Earth, WRI, MASE, Regione Emilia-Romagna).

## Caratteristiche principali

- **Griglia ad alta risoluzione**: **2.401 esagoni regolari *flat-top*** di terraferma emiliano-romagnola (`kind == 4`, su una board totale `112 × 55` = `6.160` celle) da **3,8 km** vertice-vertice ($9{,}35\text{ km}^2$ ciascuno, $\approx \frac{1}{10}$ dell'area rispetto agli esagoni di *ItaliaCiv*).
- **Motore `<canvas>` 2D senza librerie 3D**: rendering ad alto DPI alimentato da un dataset statico precomputato (`web/public/data/emiliaciv.json`, ~**0,87 MB**) e **330 stemmi comunali locali** (`web/public/coats/`), con biomi illustrati, rilievo ombreggiato NO, coste, strade, ferrovie, centrali elettriche (`9`), porti/aeroporti (`5` hub) e minimappa.
- **17 Lenti tematiche** (inclusa **Orografia** con scala ipsometrica dedicata e **15 vette/passi appenninici**, dal livello del mare `-4 m` fino al Monte Cimone `2.165 m`) con legenda a istogramma filtrabile e deep-link nell'URL.
- **Idrografia & Parchi**:
  - **27 Fiumi ER** (+ 4 di contesto) con profilo idrologico, comuni attraversati ed evidenziazione dei **26 bacini idrografici MASE** al click sul fiume.
  - **17 Parchi e Aree Protette** (2 Nazionali, 1 Interregionale, 14 Regionali su `293` esagoni ER) con scheda dedicata.
- **5 Meraviglie UNESCO in stile 2.5D**: sprite esclusivi stile *Civilization* integrati sulle città/aree di competenza (Bologna, Ravenna, Modena, Ferrara, Carsismo e Grotte nei Gessi) con scheda storica (`WonderView`), citazioni e link ufficiali/Wikipedia/UNESCO.
- **Dati socio-economici & istituzionali**:
  - **7 Rese regionali** (*Popolazione*, *Cibo*, *Produzione*, *Oro/PIL*, *Scienza*, *Cultura*, *Disoccupazione*)
  - **35 Sistemi Locali del Lavoro (SLL)** con **Vista Città** (perimetro ciano, 17 specializzazioni ufficiali ISTAT 2026, fino a 5 Distretti con $\text{QL} \ge 1{,}25$, 6 tab analitici e pittogrammi)
  - **330 Comuni** e **9 Province** esplorabili sulla mappa, nei **8 Consiglieri** (incluso *Custode delle Meraviglie*) e nell'**Almanacco a 7 pagine**.

## Avvio rapido

### Frontend (`web/`)
```bash
cd web
npm install
npm run dev      # Sviluppo locale con Vite
npm test         # 9 unit test Vitest (src/__tests__/core.test.ts)
npm run build    # TypeScript check + build statica in web/dist/
```

### Pipeline dati Python (`pipeline/`)
```powershell
pipeline\.venv\Scripts\python.exe pipeline/build_emiliaciv.py
pipeline\.venv\Scripts\python.exe pipeline/validate_emiliaciv.py
```

Per l'architettura dettagliata, lo schema di `emiliaciv.json` / `HEX_IDX`, i gotcha tecnici e la mappa completa dei file consulta [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md).
