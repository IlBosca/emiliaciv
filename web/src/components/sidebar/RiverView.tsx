import { useEffect, useState, type RefObject } from "react";
import { type ComuneRow, type RiverBasinData, fmtCompact } from "../../civTypes";
import { ER_RIVERS_LIST, type RiverProfile } from "../../data/riversCatalog";
import { CivTip } from "../CivTooltip";

interface RiverViewProps {
  sidebarRef: RefObject<HTMLElement>;
  activeRiver: RiverProfile;
  crossedComuni: ComuneRow[];
  basinData?: RiverBasinData | null;
  basinComuni?: ComuneRow[];
  showRiverBasin: boolean;
  isOrographyLens: boolean;
  riverReturnTo?: { label: string; onBack: () => void } | null;
  onToggleRiverBasin: () => void;
  onSwitchToOrography: () => void;
  onSelectRegion: () => void;
  onSelectComune: (comIdx: number) => void;
  onSelectRiver: (riverName: string, returnTo?: { label: string; onBack: () => void }) => void;
  onClose: () => void;
}

export function RiverView({
  sidebarRef,
  activeRiver,
  crossedComuni,
  basinData,
  basinComuni = [],
  showRiverBasin,
  isOrographyLens,
  riverReturnTo,
  onToggleRiverBasin,
  onSwitchToOrography,
  onSelectRegion,
  onSelectComune,
  onSelectRiver,
  onClose,
}: RiverViewProps) {
  const [comTab, setComTab] = useState<"crossed" | "basin">("crossed");

  useEffect(() => {
    setComTab("crossed");
  }, [activeRiver.name]);

  const activeComuniList =
    comTab === "basin" && basinComuni.length > 0 ? basinComuni : crossedComuni;

  return (
    <aside ref={sidebarRef} className="civ-right-sidebar" aria-label={`Scheda ${activeRiver.displayTitle}`}>
      <div className="park-top-nav">
        <button
          className="river-return-btn"
          onClick={() =>
            riverReturnTo ? riverReturnTo.onBack() : onSelectRegion()
          }
        >
          ← Torna a {riverReturnTo ? riverReturnTo.label : "Emilia-Romagna"}
        </button>
        <span className="river-scope-badge">IDROGRAFIA</span>
      </div>

      <div className="park-hero">
        <div className="river-emblem">🌊</div>
        <div className="civ-city-hero-text">
          <div className="civ-eyebrow river-eyebrow">
            {activeRiver.kind.toUpperCase()}
          </div>
          <h2 className="civ-serif-title">
            {activeRiver.displayTitle.toUpperCase()}
          </h2>
          <div className="civ-city-subtitle">
            {activeRiver.source} → {activeRiver.mouth}
          </div>
        </div>
        <CivTip body="Chiudi scheda fiume">
          <button className="civ-close-btn" onClick={onClose} aria-label="Chiudi scheda fiume">
            ✕
          </button>
        </CivTip>
      </div>

      <div className="river-desc-box">
        {activeRiver.desc}
        <div style={{ marginTop: "7px" }}>
          <a
            className="civ-wiki-link"
            href={activeRiver.wikiUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            📖 Leggi su Wikipedia ↗
          </a>
        </div>
      </div>

      <div className="river-actions-row">
        {basinData && (
          <button
            className={`river-action-btn ${showRiverBasin ? "active" : ""}`}
            onClick={onToggleRiverBasin}
            title="Mostra o nascondi lo spartiacque del bacino sulla mappa"
          >
            🗺 Bacino in mappa {showRiverBasin ? "ON" : "OFF"}
          </button>
        )}
        <button
          className={`river-action-btn ${isOrographyLens ? "active" : ""}`}
          onClick={onSwitchToOrography}
          aria-pressed={isOrographyLens}
          title={
            isOrographyLens
              ? "Disattiva Orografia e torna alla mappa Terreno"
              : "Attiva la lente altimetrica per leggere rilievi, depressioni e valli del bacino"
          }
        >
          ⛰ {isOrographyLens ? "Torna a Terreno" : "Vedi su Orografia"}
        </button>
      </div>

      {basinData?.scopeNote && (
        <div className="river-scope-note">ℹ {basinData.scopeNote}</div>
      )}

      <div className="park-kpi-grid">
        <CivTip body="Lunghezza complessiva del corso d'acqua principale e classificazione cartografica in EmiliaCiv.">
          <div className="civ-kpi-card river-kpi">
            <span className="kpi-eyebrow">📏 LUNGHEZZA</span>
            <strong>{activeRiver.lengthKm.toLocaleString("it-IT")} km</strong>
            <small className="civ-muted">
              {activeRiver.rank === 1
                ? "Corso principale"
                : activeRiver.rank === 2
                ? "Fiume maggiore"
                : "Corso secondario / ramo"}
            </small>
          </div>
        </CivTip>
        <CivTip
          body={
            basinData
              ? `Superficie idrografica totale ${activeRiver.basinKm2.toLocaleString("it-IT")} km² (${basinData.areaErKm2.toLocaleString("it-IT")} km² nella griglia ER). Fonte: ${basinData.source}.`
              : "Superficie indicativa del bacino idrografico drenato dal corso d'acqua."
          }
        >
          <div className="civ-kpi-card river-kpi">
            <span className="kpi-eyebrow">🗺 BACINO</span>
            <strong>{activeRiver.basinKm2.toLocaleString("it-IT")} km²</strong>
            <small className="civ-muted">
              {basinData
                ? `${basinData.areaErKm2.toLocaleString("it-IT")} km² in ER`
                : "bacino idrografico"}
            </small>
          </div>
        </CivTip>
        <CivTip body="Portata media annua indicativa alla sezione di chiusura / foce.">
          <div className="civ-kpi-card river-kpi">
            <span className="kpi-eyebrow">💧 PORTATA MEDIA</span>
            <strong>{activeRiver.avgFlowM3s}</strong>
            <small className="civ-muted">media alla foce</small>
          </div>
        </CivTip>
        <CivTip body="Andamento stagionale dei deflussi tra piene autunnali/primaverili e magre estive.">
          <div className="civ-kpi-card river-kpi">
            <span className="kpi-eyebrow">⛰ REGIME</span>
            <strong style={{ fontSize: "13px", lineHeight: 1.25 }}>
              {activeRiver.regime}
            </strong>
            <small className="civ-muted">andamento idrologico</small>
          </div>
        </CivTip>
      </div>

      <div className="civ-kv-table">
        <div className="civ-kv-row">
          <span>Sorgente</span>
          <strong>{activeRiver.source}</strong>
        </div>
        <div className="civ-kv-row">
          <span>Foce / Confluenza</span>
          <strong>{activeRiver.mouth}</strong>
        </div>
        <div className="civ-kv-row">
          <span>Province interessate</span>
          <strong>{activeRiver.provinces.join(" · ")}</strong>
        </div>
        <div className="civ-kv-row">
          <span>Centri principali</span>
          <strong>{activeRiver.mainTowns.join(", ")}</strong>
        </div>
        {basinData && (
          <>
            <div className="civ-kv-row">
              <span>Altimetria bacino (ER)</span>
              <strong>
                {basinData.elevMin}–{basinData.elevMax.toLocaleString("it-IT")} m s.l.m.
              </strong>
            </div>
            <div className="civ-kv-row">
              <span>Residenti nel bacino (ER)</span>
              <strong>{fmtCompact(basinData.pop)} ab.</strong>
            </div>
          </>
        )}
      </div>

      {basinData?.subBasins && basinData.subBasins.length > 0 && (
        <>
          <div className="civ-section-rule">
            <span>SOTTOBACINI AFFLUENTI ({basinData.subBasins.length})</span>
          </div>
          <div className="park-pills-wrap">
            {basinData.subBasins.map((subName) => (
              <button
                key={subName}
                className="river-pill"
                onClick={() =>
                  onSelectRiver(subName, {
                    label: activeRiver.displayTitle,
                    onBack: () => onSelectRiver(activeRiver.name, riverReturnTo ?? undefined),
                  })
                }
              >
                ↘ {subName}
              </button>
            ))}
          </div>
        </>
      )}

      {(crossedComuni.length > 0 || basinComuni.length > 0) && (
        <>
          <div className="civ-section-rule">
            <span>COMUNI E TERRITORIO</span>
          </div>
          {basinComuni.length > 0 ? (
            <div className="river-com-tabs">
              <button
                className={`river-com-tab ${comTab === "crossed" ? "active" : ""}`}
                onClick={() => setComTab("crossed")}
              >
                Attraversati ({crossedComuni.length})
              </button>
              <button
                className={`river-com-tab ${comTab === "basin" ? "active" : ""}`}
                onClick={() => setComTab("basin")}
              >
                Nel bacino ({basinComuni.length})
              </button>
            </div>
          ) : null}
          <div className="civ-sll-list">
            {activeComuniList.map((c) => (
              <button
                key={c.idx}
                className="civ-sll-row"
                onClick={() => onSelectComune(c.idx)}
              >
                <div>
                  <strong>{c.name}</strong>{" "}
                  <small className="civ-muted">({c.sigla})</small>
                </div>
                <div className="civ-sll-right">
                  <strong>{fmtCompact(c.pop)} ab.</strong>
                  <small>Apri Comune →</small>
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      <div className="civ-section-rule">
        <span>FIUMI PRINCIPALI IN ER ({ER_RIVERS_LIST.length})</span>
      </div>

      <div className="park-pills-wrap">
        {ER_RIVERS_LIST.map((rv) => (
          <button
            key={rv.name}
            className={`river-pill ${rv.name === activeRiver.name ? "active" : ""}`}
            onClick={() => onSelectRiver(rv.name, riverReturnTo ?? undefined)}
          >
            🌊 {rv.name} <small>{rv.lengthKm} km</small>
          </button>
        ))}
      </div>
    </aside>
  );
}
