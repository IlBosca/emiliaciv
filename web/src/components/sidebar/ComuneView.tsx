import { useState, type RefObject } from "react";
import {
  BIOME_NAMES,
  type ComuneRow,
  type EmiliaCivData,
  HEX_IDX,
  PLACE_KIND_LABELS,
  RELIEF_NAMES,
} from "../../civTypes";
import { getCityInfo, getComuneWikiUrl, getWonderInfo } from "../../data/wikiCatalog";
import { CivTip } from "../CivTooltip";
import { Gonfalone } from "../Gonfalone";
import { PictogramBar } from "./PictogramBar";

export type ComuneTab = "cittadini" | "frazioni" | "confronta";

interface ComuneViewProps {
  sidebarRef: RefObject<HTMLElement>;
  data: EmiliaCivData;
  activeCom: ComuneRow;
  selectedHexKey: string | null;
  onSelectRegion: () => void;
  onSelectSll: (sllIdx: number, enterCityView: boolean) => void;
  onSelectComune: (comIdx: number) => void;
  onSelectPark: (parkIdx: number, returnTo?: { label: string; onBack: () => void }) => void;
  onSelectHexCoords: (col: number, row: number) => void;
  onClose: () => void;
}

export function ComuneView({
  sidebarRef,
  data,
  activeCom,
  selectedHexKey,
  onSelectRegion,
  onSelectSll,
  onSelectComune,
  onSelectPark,
  onSelectHexCoords,
  onClose,
}: ComuneViewProps) {
  const [comTab, setComTab] = useState<ComuneTab>("cittadini");
  const reg = data.region;
  const parentSll = data.slls[activeCom.sllIdx];
  const parentProv = data.provinces[activeCom.provIdx];
  const comHexes = data.hexes
    .filter((h) => h[HEX_IDX.KIND] === 4 && h[HEX_IDX.COM_IDX] === activeCom.idx)
    .sort((a, b) => (b[HEX_IDX.POP] ?? 0) - (a[HEX_IDX.POP] ?? 0));

  const comInfo = getCityInfo(activeCom.name);
  const comWonders = data.overlays.wonders.filter((w) => {
    const h = data.hexes.find(
      (hx) => hx[HEX_IDX.COL] === w.col && hx[HEX_IDX.ROW] === w.row
    );
    return h && h[HEX_IDX.KIND] === 4 && h[HEX_IDX.COM_IDX] === activeCom.idx;
  });

  return (
    <aside ref={sidebarRef} className="civ-right-sidebar" aria-label={`Comune di ${activeCom.name}`}>
      <nav className="civ-breadcrumb">
        <button onClick={onSelectRegion}>Emilia-Romagna</button>
        <span>›</span>
        {parentSll && (
          <>
            <button onClick={() => onSelectSll(parentSll.idx, true)}>
              SLL {parentSll.name}
            </button>
            <span>›</span>
          </>
        )}
        <strong className="bc-current">{activeCom.name}</strong>
      </nav>

      <div className="civ-city-hero">
        <Gonfalone comune={activeCom} />
        <div className="civ-city-hero-text">
          <div className="civ-eyebrow">
            VISTA COMUNE · PROVINCIA DI {parentProv?.name.toUpperCase()} ({activeCom.sigla})
          </div>
          <h2 className="civ-serif-title">{activeCom.name.toUpperCase()}</h2>
          <div className="civ-city-subtitle">
            {activeCom.hexCount}{" "}
            {activeCom.hexCount === 1 ? "esagono" : "esagoni"} ·{" "}
            {activeCom.areaKm2.toLocaleString("it-IT")} km² · Densità{" "}
            {Math.round(activeCom.density).toLocaleString("it-IT")} ab/km²
          </div>
          <div className="civ-badge-row">
            {parentSll && (
              <CivTip
                title={
                  parentSll.isERLead
                    ? "Sistema Locale del Lavoro (SLL)"
                    : "SLL extra-regionale (fuori classifica ER)"
                }
                body={
                  parentSll.isERLead
                    ? `Il Comune di ${activeCom.name} fa parte del Sistema Locale del Lavoro di ${parentSll.name} (${parentSll.specTitle !== "–" ? parentSll.specTitle : "economia mista"}). Clicca per aprire la Vista Città.`
                    : `Per flussi di pendolarismo ISTAT, ${activeCom.name} ricade nello SLL di ${parentSll.name} (${parentSll.regLabel}), il cui capoluogo è fuori dall'Emilia-Romagna ed è escluso dalle classifiche regionali.`
                }
                inline
              >
                <button
                  className="civ-spec-pill clickable"
                  onClick={() => onSelectSll(parentSll.idx, true)}
                >
                  ⬡ SLL {parentSll.name.toUpperCase()}
                  {!parentSll.isERLead
                    ? ` (${parentSll.regLabel} · fuori ER)`
                    : ""}{" "}
                  →
                </button>
              </CivTip>
            )}
            <span className="civ-reg-tag">ISTAT {activeCom.code}</span>
            <a
              className="civ-wiki-link inline-mini"
              href={getComuneWikiUrl(activeCom.name, activeCom.wikiUrl)}
              target="_blank"
              rel="noopener noreferrer"
            >
              📖 Wikipedia ↗
            </a>
            {(activeCom.parkIdxs ?? []).map((pidx) => {
              const pk = (data.parks ?? [])[pidx];
              if (!pk) return null;
              return (
                <button
                  key={pk.id}
                  className={`park-pill inline-mini ${
                    pk.kind !== "regionale" ? "nat" : ""
                  }`}
                  onClick={() =>
                    onSelectPark(pk.idx, {
                      label: activeCom.name,
                      onBack: () => onSelectComune(activeCom.idx),
                    })
                  }
                >
                  🌲 {pk.shortName} →
                </button>
              );
            })}
          </div>
        </div>
        <CivTip body="Torna al Sistema Locale">
          <button className="civ-close-btn" onClick={onClose} aria-label="Torna al Sistema Locale">
            ✕
          </button>
        </CivTip>
      </div>

      {(comInfo || comWonders.length > 0) && (
        <div className="civ-wiki-card">
          {comInfo && <p>{comInfo.desc}</p>}
          {comWonders.map((w) => {
            const wi = getWonderInfo(w.id);
            return (
              <p key={w.id}>
                <strong>🏛 {w.name} ({w.year})</strong>
                {wi ? ` — ${wi.desc}` : ""}{" "}
                {wi && (
                  <a
                    className="civ-wiki-link inline-mini"
                    href={wi.wikiUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    📖 UNESCO ↗
                  </a>
                )}
              </p>
            );
          })}
        </div>
      )}

      <div className="civ-dual-kpi">
        <div className="civ-kpi-card">
          <span className="kpi-eyebrow">👥 POPOLAZIONE</span>
          <strong>{activeCom.pop.toLocaleString("it-IT")}</strong>
          <small className={activeCom.growth >= 0 ? "civ-pos" : "civ-neg"}>
            {activeCom.growth >= 0 ? "▲" : "▼"}{" "}
            {Math.abs(activeCom.growth * 100).toFixed(1).replace(".", ",")}% dal 2022
          </small>
        </div>
        <div className="civ-kpi-card">
          <span className="kpi-eyebrow">$ REDDITO IRPEF</span>
          <strong>€{activeCom.income.toLocaleString("it-IT")}</strong>
          <small className="civ-muted">
            PIL stimato: €
            {activeCom.gdpMln >= 1000
              ? `${(activeCom.gdpMln / 1000).toFixed(2).replace(".", ",")} mld`
              : `${Math.round(activeCom.gdpMln)} mln`}
          </small>
        </div>
      </div>

      {/* 4 Medaglie Rango tra i 330 Comuni dell'Emilia-Romagna */}
      <div className="civ-medals-row">
        <CivTip
          title="Classifica regionale · Popolazione"
          badge={`${activeCom.ranksReg.pop}° su 330 Comuni`}
          body={`${activeCom.name} è al ${activeCom.ranksReg.pop}° posto in Emilia-Romagna per numero di residenti su 330 comuni.`}
        >
          <div className="civ-medal-item">
            <div
              className={`civ-medal ${
                activeCom.ranksReg.pop <= 10
                  ? "gold"
                  : activeCom.ranksReg.pop <= 40
                  ? "silver"
                  : "bronze"
              }`}
            >
              #{activeCom.ranksReg.pop}
            </div>
            <span>POPOLAZ. (ER)</span>
          </div>
        </CivTip>

        <CivTip
          title="Classifica regionale · Reddito IRPEF"
          badge={`${activeCom.ranksReg.income}° su 330 Comuni`}
          body={`Posizione di ${activeCom.name} nella graduatoria dei 330 comuni emiliano-romagnoli per reddito medio per contribuente.`}
        >
          <div className="civ-medal-item">
            <div
              className={`civ-medal ${
                activeCom.ranksReg.income <= 10
                  ? "gold"
                  : activeCom.ranksReg.income <= 40
                  ? "silver"
                  : "bronze"
              }`}
            >
              #{activeCom.ranksReg.income}
            </div>
            <span>REDDITO (ER)</span>
          </div>
        </CivTip>

        <CivTip
          title="Classifica regionale · Laureati"
          badge={`${activeCom.ranksReg.degrees}° su 330 Comuni`}
          body={`Posizione di ${activeCom.name} su 330 comuni per quota di residenti (9+ anni) con titolo terziario.`}
        >
          <div className="civ-medal-item">
            <div
              className={`civ-medal ${
                activeCom.ranksReg.degrees <= 10
                  ? "gold"
                  : activeCom.ranksReg.degrees <= 40
                  ? "silver"
                  : "bronze"
              }`}
            >
              #{activeCom.ranksReg.degrees}
            </div>
            <span>LAUREATI (ER)</span>
          </div>
        </CivTip>

        <CivTip
          title="Classifica regionale · Crescita"
          badge={`${activeCom.ranksReg.growth}° su 330 Comuni`}
          body={`Posizione di ${activeCom.name} su 330 comuni per variazione demografica 2022–2025.`}
        >
          <div className="civ-medal-item">
            <div
              className={`civ-medal ${
                activeCom.ranksReg.growth <= 15
                  ? "gold"
                  : activeCom.ranksReg.growth <= 50
                  ? "silver"
                  : "bronze"
              }`}
            >
              #{activeCom.ranksReg.growth}
            </div>
            <span>CRESCITA (ER)</span>
          </div>
        </CivTip>
      </div>

      {/* 3 Tab di Vista Comune */}
      <div className="civ-city-tabs com-tabs">
        <CivTip body="Demografia, occupati, generazioni, istruzione e cittadinanza del Comune">
          <button
            className={`civ-tab-btn ${comTab === "cittadini" ? "active" : ""}`}
            onClick={() => setComTab("cittadini")}
          >
            👥 CITTADINI
          </button>
        </CivTip>
        <CivTip body="Elenco di tutti gli esagoni del Comune con frazione/quartiere ISTAT, bioma e abitanti">
          <button
            className={`civ-tab-btn ${comTab === "frazioni" ? "active" : ""}`}
            onClick={() => setComTab("frazioni")}
          >
            ⬡ FRAZIONI ({comHexes.length})
          </button>
        </CivTip>
        <CivTip body="Confronto con il Sistema Locale, la media regionale e i comuni di taglia simile">
          <button
            className={`civ-tab-btn ${comTab === "confronta" ? "active" : ""}`}
            onClick={() => setComTab("confronta")}
          >
            ⚖ CONFRONTA
          </button>
        </CivTip>
      </div>

      {comTab === "cittadini" && (
        <div className="civ-tab-body">
          <div className="civ-tri-stats">
            <CivTip body={`Età mediana comunale rispetto alla media dell'Emilia-Romagna (${reg.medianAge.toFixed(1)} anni).`}>
              <div className="civ-mini-stat">
                <strong>{activeCom.age.toFixed(1).replace(".", ",")}</strong>
                <span>ETÀ MEDIANA</span>
                <small>ER {reg.medianAge.toFixed(1).replace(".", ",")}</small>
              </div>
            </CivTip>
            <CivTip body={`Quota di laureati (9+ anni) rispetto alla media regionale (${Math.round(reg.degrees * 100)}%).`}>
              <div className="civ-mini-stat">
                <strong>{(activeCom.degrees * 100).toFixed(1).replace(".", ",")}%</strong>
                <span>LAUREATI</span>
                <small>ER {(reg.degrees * 100).toFixed(1).replace(".", ",")}%</small>
              </div>
            </CivTip>
            <CivTip body={`Quota di cittadini stranieri (9+ anni) rispetto alla media regionale (${Math.round(reg.foreign * 100)}%).`}>
              <div className="civ-mini-stat">
                <strong>{(activeCom.foreign * 100).toFixed(1).replace(".", ",")}%</strong>
                <span>STRANIERI</span>
                <small>ER {(reg.foreign * 100).toFixed(1).replace(".", ",")}%</small>
              </div>
            </CivTip>
          </div>

          <div className="civ-card-box">
            <div className="civ-box-head">
              <strong>LAVORO</strong> <span>passa o clicca sugli omini</span>
            </div>
            <PictogramBar
              totalBase={activeCom.empTot}
              unitWord="occupati"
              totalLabel={`${activeCom.empTot.toLocaleString("it-IT")} occupati residenti · Disoccupazione ${(activeCom.unemp * 100).toFixed(1).replace(".", ",")}%`}
              segments={[
                { label: "Industria", share: activeCom.pictograms.work[1], color: "#d9823b" },
                { label: "Commercio & tur.", share: activeCom.pictograms.work[2], color: "#e0645e" },
                { label: "Servizi avanzati", share: activeCom.pictograms.work[3], color: "#5fa8e0" },
                { label: "PA, sanità, altri", share: activeCom.pictograms.work[4], color: "#b37feb" },
                { label: "Agricoltura", share: activeCom.pictograms.work[0], color: "#7fbf3f" },
              ].filter((s) => s.share > 0.005)}
            />
          </div>

          <div className="civ-card-box">
            <div className="civ-box-head">
              <strong>GENERAZIONI</strong> <span>per fascia d'età</span>
            </div>
            <PictogramBar
              totalBase={activeCom.pop}
              unitWord="residenti"
              totalLabel={`${activeCom.pop.toLocaleString("it-IT")} residenti · Età mediana ${activeCom.age.toFixed(1).replace(".", ",")} anni`}
              segments={[
                { label: "Sotto i 18", share: activeCom.pictograms.gen[0], color: "#5fa8e0" },
                { label: "18–34", share: activeCom.pictograms.gen[1], color: "#60ceac" },
                { label: "35–64", share: activeCom.pictograms.gen[2], color: "#e3b23c" },
                { label: "65+", share: activeCom.pictograms.gen[3], color: "#d8cfc2" },
              ]}
            />
          </div>

          <div className="civ-card-box">
            <div className="civ-box-head">
              <strong>ISTRUZIONE</strong> <span>residenti di 9 anni e più</span>
            </div>
            <PictogramBar
              totalBase={Math.round(activeCom.pop * 0.92)}
              unitWord="residenti 9+"
              totalLabel={`Censimento ISTAT 2024 · Laureati ${(activeCom.degrees * 100).toFixed(1).replace(".", ",")}%`}
              segments={[
                { label: "Elementare/nessuno", share: activeCom.pictograms.edu[0], color: "#6e6a63" },
                { label: "Media", share: activeCom.pictograms.edu[1], color: "#9c8565" },
                { label: "Diploma", share: activeCom.pictograms.edu[2], color: "#5fa8e0" },
                { label: "Laurea", share: activeCom.pictograms.edu[3], color: "#f2c94c" },
              ]}
            />
          </div>

          <div className="civ-card-box">
            <div className="civ-box-head">
              <strong>CITTADINANZA</strong> <span>residenti di 9 anni e più</span>
            </div>
            <PictogramBar
              totalBase={Math.round(activeCom.pop * 0.92)}
              unitWord="residenti 9+"
              totalLabel={`Cittadini italiani ${((1 - activeCom.foreign) * 100).toFixed(1).replace(".", ",")}% · Stranieri ${(activeCom.foreign * 100).toFixed(1).replace(".", ",")}%`}
              segments={[
                { label: "Cittadini italiani", share: 1 - activeCom.foreign, color: "#60ceac" },
                { label: "Cittadini stranieri", share: activeCom.foreign, color: "#f2c94c" },
              ]}
            />
          </div>
        </div>
      )}

      {comTab === "frazioni" && (
        <div className="civ-tab-body">
          <div className="civ-rule-note">
            Ogni esagono di <strong>{activeCom.name}</strong> porta il nome
            del quartiere o della frazione ISTAT più popolosa al suo interno.
            Clicca una riga per centrare ed evidenziare quell'esagono sulla
            mappa.
          </div>
          <div className="civ-sll-list">
            {comHexes.map((h) => {
              const key = `${h[HEX_IDX.COL]},${h[HEX_IDX.ROW]}`;
              const isPinned = selectedHexKey === key;
              const fraz = String(h[HEX_IDX.PLACE_NAME] ?? activeCom.name);
              const fkind = PLACE_KIND_LABELS[h[HEX_IDX.PLACE_KIND] ?? 5] ?? "Località";
              return (
                <button
                  key={key}
                  className={`civ-sll-row ${isPinned ? "selected" : ""}`}
                  onClick={() => onSelectHexCoords(h[HEX_IDX.COL], h[HEX_IDX.ROW])}
                >
                  <div>
                    <strong>{fraz}</strong>
                    <div className="civ-sll-spec-sub">
                      {fkind} · {BIOME_NAMES[h[HEX_IDX.BIOME]]} (
                      {RELIEF_NAMES[h[HEX_IDX.RELIEF]]}, {h[HEX_IDX.ELEV]} m)
                    </div>
                  </div>
                  <div className="civ-sll-right">
                    <strong>≈ {(h[HEX_IDX.POP] ?? 0).toLocaleString("it-IT")}</strong>
                    <small>{Math.round(h[HEX_IDX.DENSITY] ?? 0)} ab/km²</small>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {comTab === "confronta" && (
        <div className="civ-tab-body">
          <div className="civ-kv-table">
            <div className="civ-kv-row">
              <span>Reddito medio</span>
              <strong>
                €{activeCom.income.toLocaleString("it-IT")}{" "}
                <small className={activeCom.income >= reg.income ? "civ-pos" : "civ-neg"}>
                  (ER €{reg.income.toLocaleString("it-IT")})
                </small>
              </strong>
            </div>
            <div className="civ-kv-row">
              <span>Disoccupazione</span>
              <strong>
                {(activeCom.unemp * 100).toFixed(1).replace(".", ",")}%{" "}
                <small className={activeCom.unemp <= reg.unemp ? "civ-pos" : "civ-neg"}>
                  (ER {(reg.unemp * 100).toFixed(1).replace(".", ",")}%)
                </small>
              </strong>
            </div>
            <div className="civ-kv-row">
              <span>Quota Over 65</span>
              <strong>
                {(activeCom.over65 * 100).toFixed(1).replace(".", ",")}%{" "}
                <small className="civ-muted">
                  (ER {(reg.over65 * 100).toFixed(1).replace(".", ",")}%)
                </small>
              </strong>
            </div>
          </div>

          <div className="civ-section-rule">
            <span>COMUNI DELL'EMILIA-ROMAGNA DI TAGLIA SIMILE</span>
          </div>
          <div className="civ-sll-list">
            {activeCom.peers.map((pid) => {
              const peer = data.comuni[pid];
              if (!peer) return null;
              return (
                <button
                  key={peer.code}
                  className="civ-sll-row"
                  onClick={() => onSelectComune(peer.idx)}
                >
                  <div>
                    <strong>{peer.name}</strong> <small>({peer.sigla})</small>
                    <div className="civ-sll-spec-sub">
                      {peer.hexCount} esagoni · Età {peer.age.toFixed(1).replace(".", ",")} anni
                    </div>
                  </div>
                  <div className="civ-sll-right">
                    <strong>{peer.pop.toLocaleString("it-IT")}</strong>
                    <small>€{(peer.income / 1000).toFixed(1).replace(".", ",")}K</small>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
}
