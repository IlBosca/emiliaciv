import type { RefObject } from "react";
import { type ComuneRow, type EmiliaCivData, fmtCompact } from "../../civTypes";
import {
  ER_HUBS_LIST,
  ER_RAILS_LIST,
  ER_ROADS_LIST,
  type HubProfile,
  type RailProfile,
  type RoadProfile,
} from "../../data/infraCatalog";
import { CivTip } from "../CivTooltip";

type InfrastructureViewProps =
  | {
      mode: "road";
      sidebarRef: RefObject<HTMLElement>;
      data: EmiliaCivData;
      road: RoadProfile;
      crossedComuni: ComuneRow[];
      returnTo?: { label: string; onBack: () => void } | null;
      onSelectRegion: () => void;
      onSelectComune: (comIdx: number) => void;
      onSelectRoad: (code: string) => void;
      onSelectRail: (id: string) => void;
      onSelectHub: (id: string) => void;
      onClose: () => void;
    }
  | {
      mode: "rail";
      sidebarRef: RefObject<HTMLElement>;
      data: EmiliaCivData;
      rail: RailProfile;
      crossedComuni: ComuneRow[];
      returnTo?: { label: string; onBack: () => void } | null;
      onSelectRegion: () => void;
      onSelectComune: (comIdx: number) => void;
      onSelectRoad: (code: string) => void;
      onSelectRail: (id: string) => void;
      onSelectHub: (id: string) => void;
      onClose: () => void;
    }
  | {
      mode: "hub";
      sidebarRef: RefObject<HTMLElement>;
      data: EmiliaCivData;
      hub: HubProfile;
      hostComune: ComuneRow | null;
      returnTo?: { label: string; onBack: () => void } | null;
      onSelectRegion: () => void;
      onSelectComune: (comIdx: number) => void;
      onSelectRoad: (code: string) => void;
      onSelectRail: (id: string) => void;
      onSelectHub: (id: string) => void;
      onClose: () => void;
    };

export function InfrastructureView(props: InfrastructureViewProps) {
  const {
    mode,
    sidebarRef,
    returnTo,
    onSelectRegion,
    onSelectComune,
    onSelectRoad,
    onSelectRail,
    onSelectHub,
    onClose,
  } = props;

  const themeClass =
    mode === "road"
      ? "infra-road"
      : mode === "rail"
      ? props.rail.kind === "av"
        ? "infra-rail-av"
        : "infra-rail"
      : "infra-hub";

  const scopeBadge =
    mode === "road"
      ? props.road.kind === "autostrada"
        ? "AUTOSTRADA"
        : props.road.kind === "raccordo"
        ? "RACCORDO"
        : props.road.kind === "superstrada"
        ? "SUPERSTRADA"
        : "STATALE"
      : mode === "rail"
      ? props.rail.kind === "av"
        ? "ALTA VELOCITÀ"
        : props.rail.kind === "main"
        ? "DORSALE FERROVIARIA"
        : "LINEA REGIONALE"
      : props.hub.kind === "port"
      ? "PORTO"
      : "AEROPORTO";

  const emblem =
    mode === "road"
      ? props.road.code
      : mode === "rail"
      ? props.rail.kind === "av"
        ? "🚄"
        : "🚆"
      : props.hub.kind === "port"
      ? "⚓"
      : "✈";

  const ariaLabel =
    mode === "road"
      ? `Scheda ${props.road.displayTitle}`
      : mode === "rail"
      ? `Scheda ${props.rail.shortName}`
      : `Scheda ${props.hub.shortName}`;

  return (
    <aside
      ref={sidebarRef}
      className={`civ-right-sidebar ${themeClass}`}
      aria-label={ariaLabel}
    >
      <div className={`infra-top-nav ${themeClass}`}>
        <button
          className={`infra-return-btn ${themeClass}`}
          onClick={() => (returnTo ? returnTo.onBack() : onSelectRegion())}
        >
          ← Torna a {returnTo ? returnTo.label : "Emilia-Romagna"}
        </button>
        <span className={`infra-scope-badge ${themeClass}`}>{scopeBadge}</span>
      </div>

      <div className="park-hero">
        <div className={`infra-emblem ${themeClass}`}>{emblem}</div>
        <div className="civ-city-hero-text">
          <div className={`civ-eyebrow infra-eyebrow ${themeClass}`}>
            {mode === "road"
              ? props.road.kindLabel.toUpperCase()
              : mode === "rail"
              ? props.rail.kindLabel.toUpperCase()
              : props.hub.kindLabel.toUpperCase()}
          </div>
          <h2 className="civ-serif-title">
            {mode === "road"
              ? props.road.name.toUpperCase()
              : mode === "rail"
              ? props.rail.shortName.toUpperCase()
              : props.hub.shortName.toUpperCase()}
          </h2>
          <div className="civ-city-subtitle">
            {mode === "road"
              ? props.road.route
              : mode === "rail"
              ? props.rail.route
              : `${props.hub.city} (${props.hub.prov}) · Codice ${props.hub.code}`}
          </div>
        </div>
        <CivTip body="Chiudi scheda">
          <button
            className="civ-close-btn"
            onClick={onClose}
            aria-label="Chiudi scheda infrastruttura"
          >
            ✕
          </button>
        </CivTip>
      </div>

      <div className={`infra-desc-box ${themeClass}`}>
        {mode === "road"
          ? props.road.desc
          : mode === "rail"
          ? props.rail.desc
          : props.hub.desc}
        <div className="wonder-links-row">
          <a
            className="civ-wiki-link"
            href={
              mode === "road"
                ? props.road.wikiUrl
                : mode === "rail"
                ? props.rail.wikiUrl
                : props.hub.wikiUrl
            }
            target="_blank"
            rel="noopener noreferrer"
          >
            📖 Wikipedia ↗
          </a>
          {mode === "hub" && (
            <a
              className="civ-wiki-link"
              href={props.hub.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              🌐 Sito ufficiale ↗
            </a>
          )}
        </div>
      </div>

      {mode === "road" && (
        <>
          <div className="park-kpi-grid">
            <div className="civ-kpi-card infra-kpi">
              <span className="kpi-eyebrow">📏 TRATTA IN ER</span>
              <strong>{props.road.lengthErKm} km</strong>
              <small className="civ-muted">estensione regionale</small>
            </div>
            <div className="civ-kpi-card infra-kpi">
              <span className="kpi-eyebrow">🛣 ESTESA TOTALE</span>
              <strong>{props.road.totalLengthKm} km</strong>
              <small className="civ-muted">intero tracciato</small>
            </div>
            <div className="civ-kpi-card infra-kpi">
              <span className="kpi-eyebrow">🚦 SEZIONE TIPO</span>
              <strong style={{ fontSize: "13px", lineHeight: 1.25 }}>
                {props.road.lanes}
              </strong>
              <small className="civ-muted">carreggiata</small>
            </div>
            <div className="civ-kpi-card infra-kpi">
              <span className="kpi-eyebrow">🏢 GESTORE</span>
              <strong style={{ fontSize: "12.5px", lineHeight: 1.25 }}>
                {props.road.operator}
              </strong>
              <small className="civ-muted">concessionario / ente</small>
            </div>
          </div>

          <div className="civ-kv-table">
            <div className="civ-kv-row">
              <span>Tratta regionale</span>
              <strong style={{ textAlign: "right", maxWidth: "62%" }}>
                {props.road.erSection}
              </strong>
            </div>
            <div className="civ-kv-row">
              <span>Nodi e svincoli chiave</span>
              <strong style={{ textAlign: "right", maxWidth: "62%" }}>
                {props.road.keyJunctions.join(" · ")}
              </strong>
            </div>
            <div className="civ-kv-row">
              <span>Province attraversate</span>
              <strong>{props.road.provinces.join(" · ")}</strong>
            </div>
          </div>

          <div className="civ-section-rule">
            <span>CENNI STORICI</span>
          </div>
          <div className="civ-wiki-card">
            <p>{props.road.history}</p>
          </div>
        </>
      )}

      {mode === "rail" && (
        <>
          <div className="park-kpi-grid">
            <div className="civ-kpi-card infra-kpi">
              <span className="kpi-eyebrow">⚡ VELOCITÀ MAX</span>
              <strong>{props.rail.maxSpeedKmh} km/h</strong>
              <small className="civ-muted">velocità di linea</small>
            </div>
            <div className="civ-kpi-card infra-kpi">
              <span className="kpi-eyebrow">📏 TRATTA IN ER</span>
              <strong>{props.rail.lengthErKm} km</strong>
              <small className="civ-muted">estensione regionale</small>
            </div>
            <div className="civ-kpi-card infra-kpi">
              <span className="kpi-eyebrow">🛤 INFRASTRUTTURA</span>
              <strong style={{ fontSize: "12.5px", lineHeight: 1.25 }}>
                {props.rail.tracks}
              </strong>
              <small className="civ-muted">armamento</small>
            </div>
            <div className="civ-kpi-card infra-kpi">
              <span className="kpi-eyebrow">🏢 GESTORE</span>
              <strong style={{ fontSize: "12.5px", lineHeight: 1.25 }}>
                {props.rail.operator}
              </strong>
              <small className="civ-muted">rete ferroviaria</small>
            </div>
          </div>

          <div className="civ-kv-table">
            <div className="civ-kv-row">
              <span>Stazioni principali</span>
              <strong style={{ textAlign: "right", maxWidth: "62%" }}>
                {props.rail.mainStations.join(" · ")}
              </strong>
            </div>
            <div className="civ-kv-row">
              <span>Province servite</span>
              <strong>{props.rail.provinces.join(" · ")}</strong>
            </div>
          </div>

          <div className="civ-section-rule">
            <span>STORIA DELLA LINEA</span>
          </div>
          <div className="civ-wiki-card">
            <p>{props.rail.history}</p>
          </div>
        </>
      )}

      {mode === "hub" && (
        <>
          <div className="park-kpi-grid">
            <div className="civ-kpi-card infra-kpi">
              <span className="kpi-eyebrow">📊 TRAFFICO</span>
              <strong style={{ fontSize: "13px", lineHeight: 1.25 }}>
                {props.hub.metric}
              </strong>
              <small className="civ-muted">rilevamento recente</small>
            </div>
            <div className="civ-kpi-card infra-kpi">
              <span className="kpi-eyebrow">🏷 CODICE / PROV.</span>
              <strong>
                {props.hub.code} · {props.hub.prov}
              </strong>
              <small className="civ-muted">{props.hub.city}</small>
            </div>
          </div>

          <div className="civ-kv-table">
            <div className="civ-kv-row">
              <span>Gestore</span>
              <strong style={{ textAlign: "right", maxWidth: "64%" }}>
                {props.hub.operator}
              </strong>
            </div>
            <div className="civ-kv-row">
              <span>Collegamenti</span>
              <strong style={{ textAlign: "right", maxWidth: "64%" }}>
                {props.hub.connections}
              </strong>
            </div>
          </div>

          <div className="civ-section-rule">
            <span>PUNTI CHIAVE</span>
          </div>
          <div className="civ-dist-cards">
            {props.hub.highlights.map((hl) => (
              <div key={hl} className="wonder-highlight-item">
                <span>{hl}</span>
              </div>
            ))}
          </div>

          {props.hostComune && (
            <>
              <div className="civ-section-rule">
                <span>COMUNE OSPITANTE</span>
              </div>
              <button
                className="civ-sll-row"
                onClick={() => onSelectComune(props.hostComune!.idx)}
              >
                <div>
                  <strong>{props.hostComune.name}</strong>{" "}
                  <small>({props.hostComune.sigla})</small>
                  <div className="civ-sll-spec-sub">Apri scheda Comune</div>
                </div>
                <div className="civ-sll-right">
                  <strong>{fmtCompact(props.hostComune.pop)} ab.</strong>
                  <small>€{(props.hostComune.income / 1000).toFixed(1)}K</small>
                </div>
              </button>
            </>
          )}
        </>
      )}

      {(mode === "road" || mode === "rail") && (
        <>
          <div className="civ-section-rule">
            <span>
              COMUNI ATTRAVERSATI IN ER ({props.crossedComuni.length})
            </span>
          </div>
          <div className="civ-sll-list">
            {props.crossedComuni.slice(0, 14).map((c) => (
              <button
                key={c.code}
                className="civ-sll-row"
                onClick={() => onSelectComune(c.idx)}
              >
                <div>
                  <strong>{c.name}</strong> <small>({c.sigla})</small>
                </div>
                <div className="civ-sll-right">
                  <strong>{fmtCompact(c.pop)} ab.</strong>
                  <small>€{(c.income / 1000).toFixed(1)}K</small>
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      <div className="civ-section-rule">
        <span>
          {mode === "road"
            ? `TUTTE LE ARTERIE STRADALI (${ER_ROADS_LIST.length})`
            : mode === "rail"
            ? `TUTTE LE LINEE FERROVIARIE (${ER_RAILS_LIST.length})`
            : `TUTTI GLI HUB STRATEGICI (${ER_HUBS_LIST.length})`}
        </span>
      </div>
      <div className="park-pills-wrap">
        {mode === "road" &&
          ER_ROADS_LIST.map((r) => (
            <button
              key={r.code}
              className={`infra-pill infra-road ${
                r.code === props.road.code ? "active" : ""
              }`}
              onClick={() => onSelectRoad(r.code)}
            >
              <span>{r.code}</span>
            </button>
          ))}
        {mode === "rail" &&
          ER_RAILS_LIST.map((rw) => (
            <button
              key={rw.id}
              className={`infra-pill ${
                rw.kind === "av" ? "infra-rail-av" : "infra-rail"
              } ${rw.id === props.rail.id ? "active" : ""}`}
              onClick={() => onSelectRail(rw.id)}
            >
              <span>{rw.shortName}</span>
            </button>
          ))}
        {mode === "hub" &&
          ER_HUBS_LIST.map((hb) => (
            <button
              key={hb.id}
              className={`infra-pill infra-hub ${
                hb.id === props.hub.id ? "active" : ""
              }`}
              onClick={() => onSelectHub(hb.id)}
            >
              <span>
                {hb.kind === "port" ? "⚓" : "✈"} {hb.code}
              </span>
            </button>
          ))}
      </div>
    </aside>
  );
}
