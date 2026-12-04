import type { RefObject } from "react";
import {
  BIOME_COLORS,
  type EmiliaCivData,
  type ParkRow,
  fmtCompact,
} from "../../civTypes";
import { getParkWikiUrl } from "../../data/wikiCatalog";
import { CivTip } from "../CivTooltip";

interface ParkViewProps {
  sidebarRef: RefObject<HTMLElement>;
  data: EmiliaCivData;
  activePark: ParkRow;
  parkReturnTo?: { label: string; onBack: () => void } | null;
  onSelectRegion: () => void;
  onSelectComune: (comIdx: number) => void;
  onSelectPark: (parkIdx: number, returnTo?: { label: string; onBack: () => void }) => void;
  onClose: () => void;
}

export function ParkView({
  sidebarRef,
  data,
  activePark,
  parkReturnTo,
  onSelectRegion,
  onSelectComune,
  onSelectPark,
  onClose,
}: ParkViewProps) {
  const kindLabel =
    activePark.kind === "nazionale"
      ? "PARCO NAZIONALE"
      : activePark.kind === "interregionale"
      ? "PARCO INTERREGIONALE"
      : "PARCO NATURALE REGIONALE";
  const isNat =
    activePark.kind === "nazionale" || activePark.kind === "interregionale";
  const parkWiki = getParkWikiUrl(activePark.id);

  return (
    <aside ref={sidebarRef} className="civ-right-sidebar" aria-label={`Scheda ${activePark.shortName}`}>
      <div className="park-top-nav">
        <button
          className="park-return-btn"
          onClick={() =>
            parkReturnTo ? parkReturnTo.onBack() : onSelectRegion()
          }
        >
          ← Torna a {parkReturnTo ? parkReturnTo.label : "Emilia-Romagna"}
        </button>
        <span className="park-scope-badge">AREA PROTETTA</span>
      </div>

      <div className="park-hero">
        <div className={`park-emblem ${isNat ? "nat" : "reg"}`}>🌲</div>
        <div className="civ-city-hero-text">
          <div className="civ-eyebrow park-eyebrow">{kindLabel}</div>
          <h2 className="civ-serif-title">{activePark.shortName.toUpperCase()}</h2>
          <div className="civ-city-subtitle">
            {activePark.name} · Istituito nel {activePark.year}
          </div>
          <div className="park-ente-line">{activePark.ente}</div>
        </div>
        <CivTip body="Chiudi scheda parco (torna a Emilia-Romagna)">
          <button className="civ-close-btn" onClick={onClose} aria-label="Chiudi scheda parco">
            ✕
          </button>
        </CivTip>
      </div>

      <div className="park-desc-box">
        {activePark.desc}
        {parkWiki && (
          <div style={{ marginTop: "7px" }}>
            <a
              className="civ-wiki-link"
              href={parkWiki}
              target="_blank"
              rel="noopener noreferrer"
            >
              📖 Leggi su Wikipedia ↗
            </a>
          </div>
        )}
      </div>

      <div className="park-kpi-grid">
        <CivTip body="Superficie ufficiale dell'area protetta all'interno dell'Emilia-Romagna (Geoportale RER 2026) e quota sul territorio regionale.">
          <div className="civ-kpi-card park-kpi">
            <span className="kpi-eyebrow">🗺 SUPERFICIE IN ER</span>
            <strong>{activePark.areaKm2.toLocaleString("it-IT")} km²</strong>
            <small className="civ-muted">
              {activePark.erShare.toFixed(2).replace(".", ",")}% della regione
            </small>
          </div>
        </CivTip>
        <CivTip body="Numero di esagoni EmiliaCiv (9,35 km² ciascuno) coperti dal perimetro del parco.">
          <div className="civ-kpi-card park-kpi">
            <span className="kpi-eyebrow">⬡ ESAGONI</span>
            <strong>{activePark.hexCount}</strong>
            <small className="civ-muted">perimetro esagonale Civ</small>
          </div>
        </CivTip>
        <CivTip body="Escursione altimetrica media e massima negli esagoni del parco (Copernicus DEM GLO-90).">
          <div className="civ-kpi-card park-kpi">
            <span className="kpi-eyebrow">⛰ ALTITUDINE</span>
            <strong>
              {activePark.elevMin}–{activePark.elevMax} m
            </strong>
            <small className="civ-muted">media {activePark.elevMean} m s.l.m.</small>
          </div>
        </CivTip>
        <CivTip body="Popolazione residente stimata negli esagoni attraversati dal parco (ISTAT 2025).">
          <div className="civ-kpi-card park-kpi">
            <span className="kpi-eyebrow">👥 RESIDENTI AREA</span>
            <strong>≈ {fmtCompact(activePark.pop)}</strong>
            <small className="civ-muted">nei territori del parco</small>
          </div>
        </CivTip>
      </div>

      <div className="civ-section-rule">
        <span>COPERTURA DEL SUOLO PREVALENTE (WORLDCOVER)</span>
      </div>

      <div className="park-biome-bar">
        {activePark.biomes.map((b) => {
          const rgb = BIOME_COLORS[b.biome] ?? [92, 134, 72];
          return (
            <div
              key={b.biome}
              title={`${b.name}: ${Math.round(b.share * 100)}%`}
              style={{
                width: `${Math.max(4, b.share * 100)}%`,
                background: `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`,
              }}
            />
          );
        })}
      </div>
      <div className="park-biome-legend">
        {activePark.biomes.map((b) => {
          const rgb = BIOME_COLORS[b.biome] ?? [92, 134, 72];
          return (
            <span key={b.biome} className="pbl-item">
              <i style={{ background: `rgb(${rgb[0]},${rgb[1]},${rgb[2]})` }} />
              {b.name} <b>{Math.round(b.share * 100)}%</b>
            </span>
          );
        })}
      </div>

      <div className="civ-section-rule">
        <span>COMUNI ATTRAVERSATI ({activePark.comuni.length})</span>
      </div>

      <div className="civ-sll-list">
        {activePark.comuni.map((c) => (
          <button
            key={c.comIdx}
            className="civ-sll-row"
            onClick={() => onSelectComune(c.comIdx)}
          >
            <div>
              <strong>{c.name}</strong>{" "}
              <small className="civ-muted">({c.sigla})</small>
            </div>
            <div className="civ-sll-right">
              <strong>{Math.max(1, Math.round(c.share * 100))}%</strong>
              <small>del parco →</small>
            </div>
          </button>
        ))}
      </div>

      <div className="civ-section-rule">
        <span>TUTTI I PARCHI DELL'EMILIA-ROMAGNA ({(data.parks ?? []).length})</span>
      </div>

      <div className="park-pills-wrap">
        {(data.parks ?? []).map((pk) => (
          <button
            key={pk.id}
            className={`park-pill ${pk.idx === activePark.idx ? "active" : ""} ${
              pk.kind !== "regionale" ? "nat" : ""
            }`}
            onClick={() => onSelectPark(pk.idx, parkReturnTo ?? undefined)}
          >
            🌲 {pk.shortName}
          </button>
        ))}
      </div>
    </aside>
  );
}
