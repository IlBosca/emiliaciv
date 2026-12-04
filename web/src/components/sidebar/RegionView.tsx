import type { RefObject } from "react";
import { type EmiliaCivData, type SllCity, fmtCompact } from "../../civTypes";
import { ER_RIVERS_LIST } from "../../data/riversCatalog";
import { CivTip } from "../CivTooltip";

interface RegionViewProps {
  sidebarRef: RefObject<HTMLElement>;
  data: EmiliaCivData;
  erLeadSlls: SllCity[];
  borderSlls: SllCity[];
  onSelectSll: (sllIdx: number, enterCityView: boolean) => void;
  onSelectPark: (parkIdx: number) => void;
  onSelectRiver: (riverName: string) => void;
  onClose: () => void;
}

export function RegionView({
  sidebarRef,
  data,
  erLeadSlls,
  borderSlls,
  onSelectSll,
  onSelectPark,
  onSelectRiver,
  onClose,
}: RegionViewProps) {
  const reg = data.region;

  return (
    <aside ref={sidebarRef} className="civ-right-sidebar" aria-label="Scheda Emilia-Romagna">
      <div className="civ-sb-header">
        <div>
          <div className="civ-eyebrow">REGIONE</div>
          <h2 className="civ-serif-title">{reg.name}</h2>
          <div className="civ-subcode">
            {reg.code} · {reg.hexCount.toLocaleString("it-IT")} esagoni (10× ItaliaCiv)
          </div>
        </div>
        <CivTip body="Chiudi pannello laterale (riaprilo dal pulsante in alto a destra)">
          <button className="civ-close-btn" onClick={onClose} aria-label="Chiudi scheda regione">
            ✕
          </button>
        </CivTip>
      </div>

      <div className="civ-pop-headline">
        <span>
          👥 <strong>{reg.pop.toLocaleString("it-IT")}</strong> abitanti ·{" "}
          {reg.employed.toLocaleString("it-IT")} occupati
        </span>
        <div className={reg.growth >= 0 ? "civ-pos" : "civ-neg"}>
          {reg.growth >= 0 ? "▲" : "▼"}{" "}
          {Math.abs(reg.growth * 100).toFixed(1).replace(".", ",")}% dal 2022
        </div>
      </div>

      <div className="civ-section-rule">
        <span>RESE · POSIZIONE TRA LE 20 REGIONI ITALIANE</span>
      </div>

      <div className="civ-yield-5grid">
        <CivTip
          title="Cibo (Agricoltura)"
          badge={`#${reg.itRanks.food} in Italia`}
          body="Occupati residenti in agricoltura, silvicoltura e pesca (Censimento ISTAT)."
        >
          <div className="civ-yield-card" style={{ borderColor: "#4f7729" }}>
            <span className="yc-icon">🌾</span>
            <strong style={{ color: "#7fbf3f" }}>
              {fmtCompact(reg.yields.food)}
            </strong>
            <span className="yc-name">CIBO</span>
            <small>#{reg.itRanks.food} su 20</small>
          </div>
        </CivTip>

        <CivTip
          title="Produzione"
          badge={`#${reg.itRanks.prod} in Italia`}
          body="Addetti medi annui delle unità locali in manifattura, estrazione, energia e costruzioni (ISTAT ASIA 2024)."
        >
          <div className="civ-yield-card" style={{ borderColor: "#8a5224" }}>
            <span className="yc-icon">⚙</span>
            <strong style={{ color: "#d9823b" }}>
              {fmtCompact(reg.yields.prod)}
            </strong>
            <span className="yc-name">PRODUZIONE</span>
            <small>#{reg.itRanks.prod} su 20</small>
          </div>
        </CivTip>

        <CivTip
          title="Oro (PIL Regionale)"
          badge={`#${reg.itRanks.gold} in Italia`}
          body="Prodotto interno lordo a prezzi correnti (Eurostat / ISTAT conti territoriali 2023)."
        >
          <div className="civ-yield-card" style={{ borderColor: "#9c8030" }}>
            <span className="yc-icon">🪙</span>
            <strong style={{ color: "#f2c94c" }}>
              €{Math.round(reg.yields.gold)} mld
            </strong>
            <span className="yc-name">PIL</span>
            <small>#{reg.itRanks.gold} su 20</small>
          </div>
        </CivTip>

        <CivTip
          title="Scienza e Conoscenza"
          badge={`#${reg.itRanks.sci} in Italia`}
          body="Addetti in informazione, telecomunicazioni e attività professionali, scientifiche e tecniche (ISTAT ASIA 2024, Ateco J e M)."
        >
          <div className="civ-yield-card" style={{ borderColor: "#38688c" }}>
            <span className="yc-icon">🧪</span>
            <strong style={{ color: "#5fa8e0" }}>
              {fmtCompact(reg.yields.sci)}
            </strong>
            <span className="yc-name">SCIENZA</span>
            <small>#{reg.itRanks.sci} su 20</small>
          </div>
        </CivTip>

        <CivTip
          title="Cultura e Intrattenimento"
          badge={`#${reg.itRanks.cul} in Italia`}
          body="Addetti in attività artistiche, teatri, musei, sport e intrattenimento (ISTAT ASIA 2024, Ateco R)."
        >
          <div className="civ-yield-card" style={{ borderColor: "#6f4d94" }}>
            <span className="yc-icon">🎭</span>
            <strong style={{ color: "#b37feb" }}>
              {fmtCompact(reg.yields.cul)}
            </strong>
            <span className="yc-name">CULTURA</span>
            <small>#{reg.itRanks.cul} su 20</small>
          </div>
        </CivTip>
      </div>

      <div className="civ-section-rule">
        <span>BENESSERE</span>
      </div>

      <div className="civ-kv-table">
        <CivTip
          title="Tasso di disoccupazione"
          body="Persone di 15+ anni in cerca di lavoro sulle forze di lavoro (Censimento ISTAT 2024). Confrontato con la media italiana (7,1%)."
        >
          <div className="civ-kv-row">
            <span>💼 Disoccupazione</span>
            <div>
              <strong>{(reg.unemp * 100).toFixed(1).replace(".", ",")}%</strong>{" "}
              <small className="civ-pos">
                ▼ IT {(reg.itBenchmarks.unemp * 100).toFixed(1).replace(".", ",")}%
              </small>
            </div>
          </div>
        </CivTip>

        <CivTip
          title="Reddito IRPEF per contribuente"
          body="Reddito complessivo dichiarato diviso i contribuenti (MEF, anno d'imposta 2023). Media per singolo contribuente."
        >
          <div className="civ-kv-row">
            <span>$ Reddito medio per contribuente</span>
            <div>
              <strong>€{reg.income.toLocaleString("it-IT")}</strong>{" "}
              <small className="civ-pos">
                ▲ IT €{reg.itBenchmarks.income.toLocaleString("it-IT")}
              </small>
            </div>
          </div>
        </CivTip>

        <CivTip
          title="Laureati (9+ anni)"
          body="Quota di residenti con laurea triennale, magistrale o dottorato (Censimento ISTAT 2024)."
        >
          <div className="civ-kv-row">
            <span>🎓 Laureati (9 anni e più)</span>
            <div>
              <strong>{(reg.degrees * 100).toFixed(1).replace(".", ",")}%</strong>{" "}
              <small className="civ-pos">
                ▲ IT {(reg.itBenchmarks.degrees * 100).toFixed(1).replace(".", ",")}%
              </small>
            </div>
          </div>
        </CivTip>

        <CivTip
          title="Popolazione Over 65"
          body="Quota di residenti con 65 anni e più al 1° gennaio 2025 (ISTAT POSAS)."
        >
          <div className="civ-kv-row">
            <span>⏳ Over 65</span>
            <div>
              <strong>{(reg.over65 * 100).toFixed(1).replace(".", ",")}%</strong>{" "}
              <small className="civ-muted">
                ≈ IT {(reg.itBenchmarks.over65 * 100).toFixed(1).replace(".", ",")}%
              </small>
            </div>
          </div>
        </CivTip>

        <CivTip
          title="PIL Pro Capite"
          body="PIL regionale a prezzi correnti diviso i residenti 2025."
        >
          <div className="civ-kv-row">
            <span>🪙 PIL (2023)</span>
            <div>
              <strong>€{reg.gdpMld.toFixed(0)} mld</strong>{" "}
              <small className="civ-muted">
                €{(reg.gdpPerCap / 1000).toFixed(1).replace(".", ",")}K / ab.
              </small>
            </div>
          </div>
        </CivTip>
      </div>

      <div className="civ-section-rule">
        <span>SETTORI PRINCIPALI · DOVE SI LAVORA</span>
      </div>

      <div className="civ-sector-bars">
        {reg.topSectors.slice(0, 8).map((sec) => {
          const maxSh = reg.topSectors[0]?.share || 0.25;
          return (
            <div key={sec.code} className="civ-sec-item">
              <div className="civ-sec-head">
                <span className="civ-sec-title">
                  {sec.name}
                  {sec.lq >= 1.15 && (
                    <CivTip
                      title="Quoziente di Localizzazione (QL)"
                      body={`In Emilia-Romagna questo settore pesa ${sec.lq.toFixed(2).replace(".", ",")}× la media italiana.`}
                      inline
                    >
                      <em className="civ-lq-pill">
                        ×{sec.lq.toFixed(1).replace(".", ",")}
                      </em>
                    </CivTip>
                  )}
                </span>
                <span className="civ-sec-num">
                  {fmtCompact(sec.jobs)} · {Math.round(sec.share * 100)}%
                </span>
              </div>
              <div className="civ-bar-bg">
                <div
                  className="civ-bar-fill"
                  style={{
                    width: `${Math.min(100, (sec.share / maxSh) * 100)}%`,
                    background: sec.lq >= 1.15 ? "#7fbf3f" : "#d99b3b",
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="civ-section-rule">
        <span>SISTEMI LOCALI DELL'EMILIA-ROMAGNA ({erLeadSlls.length})</span>
      </div>

      <div className="civ-sll-list">
        {erLeadSlls.map((s) => (
          <button
            key={s.id}
            className="civ-sll-row"
            onClick={() => onSelectSll(s.idx, true)}
          >
            <div>
              <strong>{s.name}</strong>{" "}
              <small className="civ-muted">({s.regLabel})</small>
              {s.specTitle !== "–" && (
                <div className="civ-sll-spec-sub">{s.specTitle}</div>
              )}
            </div>
            <div className="civ-sll-right">
              <strong>{fmtCompact(s.pop)}</strong>
              <small>
                {s.hexCount} esagoni · #{s.ranksReg?.pop ?? "–"} ER
              </small>
            </div>
          </button>
        ))}
      </div>

      {borderSlls.length > 0 && (
        <>
          <div className="civ-section-rule">
            <span>SLL EXTRA-REGIONALI DI CONFINE ({borderSlls.length})</span>
          </div>
          <div className="civ-sll-list">
            {borderSlls.map((s) => (
              <button
                key={s.id}
                className="civ-sll-row"
                onClick={() => onSelectSll(s.idx, true)}
              >
                <div>
                  <strong>{s.name}</strong>{" "}
                  <small className="civ-muted">({s.regLabel})</small>
                  <div className="civ-sll-spec-sub">
                    {(s.erPop ?? 0).toLocaleString("it-IT")} ab. in ER (
                    {s.erComuniCount ?? 0}{" "}
                    {(s.erComuniCount ?? 0) === 1 ? "comune" : "comuni"})
                  </div>
                </div>
                <div className="civ-sll-right">
                  <strong>{fmtCompact(s.pop)}</strong>
                  <small>SLL intera · fuori ER</small>
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      {(data.parks ?? []).length > 0 && (
        <>
          <div className="civ-section-rule">
            <span>PARCHI NATURALI DELL'EMILIA-ROMAGNA ({data.parks.length})</span>
          </div>
          <div className="park-pills-wrap">
            {data.parks.map((pk) => (
              <button
                key={pk.id}
                className={`park-pill ${pk.kind !== "regionale" ? "nat" : ""}`}
                onClick={() => onSelectPark(pk.idx)}
              >
                🌲 {pk.shortName} <small>{pk.areaKm2} km²</small>
              </button>
            ))}
          </div>
        </>
      )}

      <div className="civ-section-rule">
        <span>FIUMI PRINCIPALI DELL'EMILIA-ROMAGNA ({ER_RIVERS_LIST.length})</span>
      </div>
      <div className="park-pills-wrap">
        {ER_RIVERS_LIST.map((rv) => (
          <button
            key={rv.name}
            className="river-pill"
            onClick={() => onSelectRiver(rv.name)}
          >
            🌊 {rv.name} <small>{rv.lengthKm} km</small>
          </button>
        ))}
      </div>
    </aside>
  );
}
