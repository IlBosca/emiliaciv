import { useState, type RefObject } from "react";
import {
  type EmiliaCivData,
  HEX_IDX,
  SPEC_EXPLANATIONS,
  type SllCity,
  fmtCompact,
} from "../../civTypes";
import { getCityInfo, getWonderInfo } from "../../data/wikiCatalog";
import { CivTip } from "../CivTooltip";
import { Gonfalone } from "../Gonfalone";
import { type PictoSeg, PictogramBar, tierHexBg } from "./PictogramBar";

export type CityTab =
  | "cittadini"
  | "distretti"
  | "economia"
  | "lavoro"
  | "risorse"
  | "confronta";

interface SllCityViewProps {
  sidebarRef: RefObject<HTMLElement>;
  data: EmiliaCivData;
  sllCity: SllCity;
  erLeadCount: number;
  onSelectRegion: () => void;
  onSelectSll: (sllIdx: number, enterCityView: boolean) => void;
  onSelectComune: (comIdx: number) => void;
  onSelectPark: (parkIdx: number, returnTo?: { label: string; onBack: () => void }) => void;
  onClose: () => void;
}

export function SllCityView({
  sidebarRef,
  data,
  sllCity,
  erLeadCount,
  onSelectRegion,
  onSelectSll,
  onSelectComune,
  onSelectPark,
  onClose,
}: SllCityViewProps) {
  const [cityTab, setCityTab] = useState<CityTab>("cittadini");
  const [showDistRule, setShowDistRule] = useState<boolean>(false);

  const reg = data.region;
  const sllComuni = sllCity.comuniIds
    .map((cid) => data.comuni[cid])
    .filter(Boolean);

  const jobsByCode = Object.fromEntries(
    sllCity.sectors.map((s) => [s.code, s.jobs])
  );
  const totWork = Math.max(sllCity.asiaTotal + sllCity.yields.food, 1);
  const workSegments: PictoSeg[] = [
    {
      label: "Manifattura",
      share: ((jobsByCode.B ?? 0) + (jobsByCode.C ?? 0)) / totWork,
      color: "#d9823b",
    },
    {
      label: "Conoscenza & ICT",
      share: ((jobsByCode.J ?? 0) + (jobsByCode.M ?? 0)) / totWork,
      color: "#5fa8e0",
    },
    {
      label: "Finanza & imprese",
      share:
        ((jobsByCode.K ?? 0) + (jobsByCode.L ?? 0) + (jobsByCode.N ?? 0)) /
        totWork,
      color: "#f2c94c",
    },
    {
      label: "Commercio & turismo",
      share:
        ((jobsByCode.G ?? 0) + (jobsByCode.H ?? 0) + (jobsByCode.I ?? 0)) /
        totWork,
      color: "#e0645e",
    },
    {
      label: "Costruzioni & energia",
      share:
        ((jobsByCode.D ?? 0) + (jobsByCode.E ?? 0) + (jobsByCode.F ?? 0)) /
        totWork,
      color: "#c9a45c",
    },
    {
      label: "Sanità, cultura, altri",
      share:
        ((jobsByCode.P ?? 0) +
          (jobsByCode.Q ?? 0) +
          (jobsByCode.R ?? 0) +
          (jobsByCode.S ?? 0)) /
        totWork,
      color: "#b37feb",
    },
    {
      label: "Agricoltura",
      share: sllCity.yields.food / totWork,
      color: "#7fbf3f",
    },
  ].filter((s) => s.share >= 0.015);

  const cityPlants = data.overlays.resources.filter((r) => {
    const h = data.hexes.find(
      (hx) => hx[HEX_IDX.COL] === r.col && hx[HEX_IDX.ROW] === r.row
    );
    return h && h[HEX_IDX.KIND] === 4 && h[HEX_IDX.SLL_IDX] === sllCity.idx;
  });
  const cityWonders = data.overlays.wonders.filter((w) => {
    const h = data.hexes.find(
      (hx) => hx[HEX_IDX.COL] === w.col && hx[HEX_IDX.ROW] === w.row
    );
    return h && h[HEX_IDX.KIND] === 4 && h[HEX_IDX.SLL_IDX] === sllCity.idx;
  });

  const specDesc =
    SPEC_EXPLANATIONS[sllCity.specTitle] ??
    "Classificazione ufficiale ISTAT sulla specializzazione produttiva prevalente del Sistema Locale del Lavoro.";

  const capoluogoCom = sllCity.isERLead
    ? sllComuni.find(
        (c) => c.name.toLowerCase() === sllCity.name.toLowerCase()
      ) ??
      sllComuni[0] ??
      null
    : null;

  const cityWiki = getCityInfo(sllCity.name);

  return (
    <aside ref={sidebarRef} className="civ-right-sidebar" aria-label={`Sistema Locale ${sllCity.name}`}>
      <nav className="civ-breadcrumb">
        <button onClick={onSelectRegion}>Emilia-Romagna</button>
        <span>›</span>
        <strong className="bc-current">SLL {sllCity.name}</strong>
      </nav>

      <div className="civ-city-hero">
        {capoluogoCom?.coatUrl ? (
          <Gonfalone
            comune={capoluogoCom}
            badgeText={fmtCompact(sllCity.pop)}
            badgeBg={tierHexBg(sllCity.pop)}
          />
        ) : (
          <div
            className="civ-hex-shield"
            style={{ background: tierHexBg(sllCity.pop) }}
          >
            <strong>{fmtCompact(sllCity.pop)}</strong>
          </div>
        )}
        <div className="civ-city-hero-text">
          <div className="civ-eyebrow">VISTA CITTÀ · SISTEMA LOCALE DEL LAVORO</div>
          <h2 className="civ-serif-title">{sllCity.name.toUpperCase()}</h2>
          <div className="civ-city-subtitle">
            Sistema locale del lavoro di {sllCity.name} ({sllCity.hexCount} esagoni)
          </div>
          <div className="civ-badge-row">
            {sllCity.specTitle !== "–" && (
              <CivTip
                title={sllCity.specTitle}
                badge="Classificazione ISTAT"
                body={specDesc}
                inline
              >
                <span className="civ-spec-pill">
                  ★ {sllCity.specTitle.toUpperCase()}
                </span>
              </CivTip>
            )}
            <CivTip
              title="Ambito territoriale del SLL"
              body={
                !sllCity.isERLead
                  ? `Sistema Locale extra-regionale (${sllCity.regLabel}): il capoluogo è fuori dall'Emilia-Romagna; è consultabile per i suoi comuni di confine ma escluso dalla graduatoria dei ${erLeadCount} SLL regionali.`
                  : sllCity.regLabel.includes("–")
                  ? `Sistema Locale interregionale (${sllCity.regLabel}): area di pendolarismo a guida Emilia-Romagna che include anche comuni limitrofi oltre confine.`
                  : "Sistema Locale del Lavoro interamente in Emilia-Romagna (codice ISTAT 08)."
              }
              inline
            >
              <span className="civ-reg-tag">{sllCity.regLabel}</span>
            </CivTip>
            {!sllCity.isERLead && (
              <span className="civ-reg-tag">↗ FUORI CLASSIFICA ER</span>
            )}
            {(sllCity.parkIdxs ?? []).slice(0, 3).map((pidx) => {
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
                      label: `SLL ${sllCity.name}`,
                      onBack: () => onSelectSll(sllCity.idx, true),
                    })
                  }
                >
                  🌲 {pk.shortName} →
                </button>
              );
            })}
          </div>
        </div>
        <CivTip body="Torna alla scheda Regione Emilia-Romagna">
          <button
            className="civ-close-btn"
            onClick={onClose}
            aria-label="Torna alla scheda Regione"
          >
            ✕
          </button>
        </CivTip>
      </div>

      {cityWiki && (
        <div className="civ-wiki-card">
          <p>{cityWiki.desc}</p>
          <a
            className="civ-wiki-link"
            href={cityWiki.wikiUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            📖 Wikipedia ↗
          </a>
        </div>
      )}

      {!sllCity.isERLead && (
        <div
          style={{
            margin: "0 0 10px 0",
            padding: "8px 10px",
            borderRadius: "6px",
            background: "rgba(217, 155, 59, 0.12)",
            border: "1px solid rgba(217, 155, 59, 0.36)",
            fontSize: "11.5px",
            lineHeight: 1.4,
            color: "#efe2c2",
          }}
        >
          Il capoluogo (<strong>{sllCity.name}</strong>) si trova fuori
          dall'Emilia-Romagna ({sllCity.regLabel}). Solo{" "}
          <strong>
            {sllCity.erComuniCount ?? sllComuni.length}{" "}
            {(sllCity.erComuniCount ?? sllComuni.length) === 1
              ? "comune"
              : "comuni"}
          </strong>{" "}
          ({(sllCity.erPop ?? 0).toLocaleString("it-IT")} ab. su{" "}
          {sllCity.pop.toLocaleString("it-IT")}){" "}
          {(sllCity.erComuniCount ?? sllComuni.length) === 1
            ? "ricade"
            : "ricadono"}{" "}
          in Emilia-Romagna: lo SLL è escluso dalle classifiche regionali.
        </div>
      )}

      {/* 2 box principali Popolazione & PIL */}
      <div className="civ-dual-kpi">
        <CivTip
          title="Popolazione del Sistema Locale"
          body={
            sllCity.erPop != null && sllCity.pop - sllCity.erPop > 0
              ? `Residenti al 1° gennaio 2025 nell'intero SLL (${sllCity.totalComuniCount ?? "?"} comuni, di cui ${sllCity.erComuniCount ?? sllComuni.length} in Emilia-Romagna con ${sllCity.erPop.toLocaleString("it-IT")} ab.).`
              : `Somma dei residenti al 1° gennaio 2025 nei ${sllComuni.length} comuni del bacino di pendolarismo.`
          }
        >
          <div className="civ-kpi-card">
            <span className="kpi-eyebrow">👥 POPOLAZIONE</span>
            <strong>{sllCity.pop.toLocaleString("it-IT")}</strong>
            <small className={sllCity.growth >= 0 ? "civ-pos" : "civ-neg"}>
              {sllCity.growth >= 0 ? "▲" : "▼"}{" "}
              {Math.abs(sllCity.growth * 100).toFixed(1).replace(".", ",")}% dal 2022
            </small>
            {sllCity.isERLead &&
              sllCity.erPop != null &&
              sllCity.pop - sllCity.erPop > 0 && (
                <small className="civ-muted" style={{ display: "block", marginTop: "2px" }}>
                  di cui {sllCity.erPop.toLocaleString("it-IT")} in ER (
                  {Math.round((sllCity.erPop / Math.max(sllCity.pop, 1)) * 100)}
                  %) · {sllCity.erComuniCount}/{sllCity.totalComuniCount} comuni
                </small>
              )}
          </div>
        </CivTip>

        <CivTip
          title="PIL stimato (Eurostat NUTS 3)"
          body="PIL provinciale Eurostat 2023 ripartito sui comuni in proporzione agli occupati residenti e aggregato per Sistema Locale."
        >
          <div className="civ-kpi-card">
            <span className="kpi-eyebrow">🪙 PIL 2023</span>
            <strong>
              €
              {sllCity.gdpMln >= 1000
                ? `${(sllCity.gdpMln / 1000).toFixed(1).replace(".", ",")} mld`
                : `${Math.round(sllCity.gdpMln)} mln`}
            </strong>
            <small className="civ-muted">
              €{(sllCity.gdpPerCap / 1000).toFixed(1).replace(".", ",")}K per abitante
            </small>
          </div>
        </CivTip>
      </div>

      {/* 4 Medaglie Rango REGIONALE (su 31 SLL ER) oppure NAZIONALE se SLL extra-regionale */}
      {sllCity.isERLead && sllCity.ranksReg ? (
        <div className="civ-medals-row">
          <CivTip
            title="Classifica regionale · Popolazione"
            badge={`${sllCity.ranksReg.pop}° su ${erLeadCount} SLL in ER`}
            body={`${sllCity.name} è al ${sllCity.ranksReg.pop}° posto tra i ${erLeadCount} Sistemi Locali dell'Emilia-Romagna (${sllCity.ranksNat.pop}° su 515 in Italia).`}
          >
            <div className="civ-medal-item">
              <div
                className={`civ-medal ${
                  sllCity.ranksReg.pop <= 3
                    ? "gold"
                    : sllCity.ranksReg.pop <= 10
                    ? "silver"
                    : "bronze"
                }`}
              >
                #{sllCity.ranksReg.pop}
              </div>
              <span>POPOLAZ. (ER)</span>
            </div>
          </CivTip>

          <CivTip
            title="Classifica regionale · PIL"
            badge={`${sllCity.ranksReg.gdp}° su ${erLeadCount} SLL in ER`}
            body={`${sllCity.name} è al ${sllCity.ranksReg.gdp}° posto in Emilia-Romagna per PIL complessivo (${sllCity.ranksNat.gdp}° su 515 in Italia).`}
          >
            <div className="civ-medal-item">
              <div
                className={`civ-medal ${
                  sllCity.ranksReg.gdp <= 3
                    ? "gold"
                    : sllCity.ranksReg.gdp <= 10
                    ? "silver"
                    : "bronze"
                }`}
              >
                #{sllCity.ranksReg.gdp}
              </div>
              <span>PIL (ER)</span>
            </div>
          </CivTip>

          <CivTip
            title="Classifica regionale · PIL pro capite"
            badge={`${sllCity.ranksReg.gdpCap}° su ${erLeadCount} SLL in ER`}
            body={`${sllCity.name} è al ${sllCity.ranksReg.gdpCap}° posto su ${erLeadCount} in Emilia-Romagna per PIL per abitante (${sllCity.ranksNat.gdpCap}° su 515 in Italia).`}
          >
            <div className="civ-medal-item">
              <div
                className={`civ-medal ${
                  sllCity.ranksReg.gdpCap <= 3
                    ? "gold"
                    : sllCity.ranksReg.gdpCap <= 10
                    ? "silver"
                    : "bronze"
                }`}
              >
                #{sllCity.ranksReg.gdpCap}
              </div>
              <span>PIL / AB. (ER)</span>
            </div>
          </CivTip>

          <CivTip
            title="Classifica regionale · Crescita 2022–2025"
            badge={`${sllCity.ranksReg.growth}° su ${erLeadCount} SLL in ER`}
            body={`${sllCity.name} è al ${sllCity.ranksReg.growth}° posto tra i ${erLeadCount} Sistemi Locali dell'Emilia-Romagna per crescita demografica (${sllCity.ranksNat.growth}° su 515 in Italia).`}
          >
            <div className="civ-medal-item">
              <div
                className={`civ-medal ${
                  sllCity.ranksReg.growth <= 3
                    ? "gold"
                    : sllCity.ranksReg.growth <= 10
                    ? "silver"
                    : "bronze"
                }`}
              >
                #{sllCity.ranksReg.growth}
              </div>
              <span>CRESCITA (ER)</span>
            </div>
          </CivTip>
        </div>
      ) : (
        <div className="civ-medals-row">
          <CivTip
            title="Classifica nazionale · Popolazione"
            badge={`${sllCity.ranksNat.pop}° su 515 SLL in Italia`}
            body={`SLL extra-regionale (escluso dai ${erLeadCount} SLL in classifica ER): ${sllCity.name} è al ${sllCity.ranksNat.pop}° posto su 515 SLL in Italia.`}
          >
            <div className="civ-medal-item">
              <div className="civ-medal bronze">#{sllCity.ranksNat.pop}</div>
              <span>POPOLAZ. (ITA)</span>
            </div>
          </CivTip>

          <CivTip
            title="Classifica nazionale · PIL"
            badge={`${sllCity.ranksNat.gdp}° su 515 SLL in Italia`}
            body={`SLL extra-regionale (escluso dalla classifica ER): ${sllCity.name} è al ${sllCity.ranksNat.gdp}° posto in Italia per PIL complessivo.`}
          >
            <div className="civ-medal-item">
              <div className="civ-medal bronze">#{sllCity.ranksNat.gdp}</div>
              <span>PIL (ITA)</span>
            </div>
          </CivTip>

          <CivTip
            title="Classifica nazionale · PIL pro capite"
            badge={`${sllCity.ranksNat.gdpCap}° su 515 SLL in Italia`}
            body={`SLL extra-regionale (escluso dalla classifica ER): ${sllCity.name} è al ${sllCity.ranksNat.gdpCap}° posto in Italia per PIL per abitante.`}
          >
            <div className="civ-medal-item">
              <div className="civ-medal bronze">#{sllCity.ranksNat.gdpCap}</div>
              <span>PIL / AB. (ITA)</span>
            </div>
          </CivTip>

          <CivTip
            title="Classifica nazionale · Crescita 2022–2025"
            badge={`${sllCity.ranksNat.growth}° su 515 SLL in Italia`}
            body={`SLL extra-regionale (escluso dalla classifica ER): ${sllCity.name} è al ${sllCity.ranksNat.growth}° posto in Italia per crescita demografica.`}
          >
            <div className="civ-medal-item">
              <div className="civ-medal bronze">#{sllCity.ranksNat.growth}</div>
              <span>CRESCITA (ITA)</span>
            </div>
          </CivTip>
        </div>
      )}

      {/* Barra delle 6 Tab di Vista Città */}
      <div className="civ-city-tabs">
        {(
          [
            ["cittadini", "👥 CITTADINI", "Demografia, istruzione, pittogrammi interattivi e lista Comuni"],
            ["distretti", "🏭 DISTRETTI", "Specializzazioni produttive con Quoziente di Localizzazione ≥ 1,25"],
            ["economia", "🪙 ECONOMIA", "Le 5 rese cittadine, peso sul PIL regionale e redditi"],
            ["lavoro", "⚙ LAVORO", "Tutti i 17 settori Ateco ISTAT ASIA 2024"],
            ["risorse", "💎 RISORSE", "Centrali elettriche, patrimoni UNESCO e Parchi Nazionali nel SLL"],
            ["confronta", "⚖ CONFRONTA", "Sistemi Locali dell'Emilia-Romagna di taglia demografica simile"],
          ] as const
        ).map(([id, label, tip]) => (
          <CivTip key={id} body={tip}>
            <button
              className={`civ-tab-btn ${cityTab === id ? "active" : ""}`}
              onClick={() => setCityTab(id)}
            >
              {label}
            </button>
          </CivTip>
        ))}
      </div>

      {cityTab === "cittadini" && (
        <div className="civ-tab-body">
          <div className="civ-tri-stats">
            <CivTip body={`Età mediana nel SLL di ${sllCity.name} rispetto alla media regionale (${reg.medianAge.toFixed(1)} anni).`}>
              <div className="civ-mini-stat">
                <strong>{sllCity.medianAge.toFixed(1).replace(".", ",")}</strong>
                <span>ETÀ MEDIANA</span>
                <small>ER {reg.medianAge.toFixed(1).replace(".", ",")}</small>
              </div>
            </CivTip>
            <CivTip body={`Quota di residenti (9+ anni) con laurea o dottorato rispetto alla media regionale (${Math.round(reg.degrees * 100)}%).`}>
              <div className="civ-mini-stat">
                <strong>{Math.round(sllCity.degrees * 100)}%</strong>
                <span>LAUREATI</span>
                <small>ER {Math.round(reg.degrees * 100)}%</small>
              </div>
            </CivTip>
            <CivTip body={`Quota di residenti (9+ anni) con cittadinanza straniera rispetto alla media regionale (${Math.round(reg.foreign * 100)}%).`}>
              <div className="civ-mini-stat">
                <strong>{Math.round(sllCity.foreign * 100)}%</strong>
                <span>STRANIERI</span>
                <small>ER {Math.round(reg.foreign * 100)}%</small>
              </div>
            </CivTip>
          </div>

          <div className="civ-card-box">
            <div className="civ-box-head">
              <strong>LAVORO</strong> <span>passa o clicca sugli omini</span>
            </div>
            <PictogramBar
              segments={workSegments}
              totalBase={totWork}
              unitWord="addetti"
              totalLabel={`${totWork.toLocaleString("it-IT")} addetti complessivi nel sistema locale`}
            />
          </div>

          <div className="civ-card-box">
            <div className="civ-box-head">
              <strong>GENERAZIONI</strong> <span>per fascia d'età</span>
            </div>
            <PictogramBar
              totalBase={sllCity.pop}
              unitWord="residenti"
              segments={[
                { label: "Sotto i 18", share: sllCity.pictograms.gen[0], color: "#5fa8e0" },
                { label: "18–34", share: sllCity.pictograms.gen[1], color: "#60ceac" },
                { label: "35–64", share: sllCity.pictograms.gen[2], color: "#e3b23c" },
                { label: "65+", share: sllCity.pictograms.gen[3], color: "#d8cfc2" },
              ]}
              totalLabel={`Età mediana ${sllCity.medianAge.toFixed(1).replace(".", ",")} anni · ${sllCity.hexCount} esagoni (${sllCity.areaKm2.toLocaleString("it-IT")} km²)`}
            />
          </div>

          <div className="civ-card-box">
            <div className="civ-box-head">
              <strong>ISTRUZIONE</strong> <span>residenti di 9 anni e più</span>
            </div>
            <PictogramBar
              totalBase={Math.round(sllCity.pop * 0.92)}
              unitWord="residenti 9+"
              segments={[
                { label: "Elementare/nessuno", share: sllCity.pictograms.edu[0], color: "#6e6a63" },
                { label: "Media", share: sllCity.pictograms.edu[1], color: "#9c8565" },
                { label: "Diploma", share: sllCity.pictograms.edu[2], color: "#5fa8e0" },
                { label: "Laurea", share: sllCity.pictograms.edu[3], color: "#f2c94c" },
              ]}
              totalLabel={`Reddito IRPEF medio: €${sllCity.income.toLocaleString("it-IT")} · Disoccupazione: ${(sllCity.unemp * 100).toFixed(1).replace(".", ",")}%`}
            />
          </div>

          <div className="civ-section-rule">
            <span>COMUNI EMILIANO-ROMAGNOLI DEL SISTEMA ({sllComuni.length})</span>
          </div>
          <div className="civ-sll-list">
            {sllComuni.map((c) => (
              <button
                key={c.code}
                className="civ-sll-row"
                onClick={() => onSelectComune(c.idx)}
              >
                <div>
                  <strong>{c.name}</strong> <small>({c.sigla})</small>
                  <div className="civ-sll-spec-sub">
                    {c.hexCount} {c.hexCount === 1 ? "esagono" : "esagoni"} · Apri Vista Comune
                  </div>
                </div>
                <div className="civ-sll-right">
                  <strong>{c.pop.toLocaleString("it-IT")}</strong>
                  <small>€{(c.income / 1000).toFixed(1).replace(".", ",")}K</small>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {cityTab === "distretti" && (
        <div className="civ-tab-body">
          <div className="civ-dist-header-row">
            <span>Distretti specializzati (QL ≥ 1,25)</span>
            <button
              className="civ-link-btn"
              onClick={() => setShowDistRule((v) => !v)}
            >
              {showDistRule ? "Nascondi regole" : "Come si scelgono?"}
            </button>
          </div>

          {showDistRule && (
            <div className="civ-rule-note">
              Un distretto appare quando la quota di addetti del sistema locale
              (ISTAT ASIA 2024) è almeno <strong>1,25 volte</strong> la media
              nazionale (QL ≥ 1,25) con almeno 1.000 addetti o l'1% degli
              addetti locali. Sono ordinati per addetti eccedenti la media
              nazionale (fino a 5) e posizionati schematicamente attorno al
              capoluogo.
            </div>
          )}

          {sllCity.districts.length === 0 ? (
            <div className="civ-empty-box">
              <strong>Economia diversificata</strong>
              <p>
                {sllCity.name} distribuisce i suoi{" "}
                {sllCity.asiaTotal.toLocaleString("it-IT")} addetti in modo
                equilibrato su tutti i settori senza superare la soglia di
                concentrazione QL ≥ 1,25 in un singolo distretto.
              </p>
            </div>
          ) : (
            <div className="civ-dist-cards">
              {sllCity.districts.map((d) => (
                <div
                  key={d.id}
                  className="civ-dist-card"
                  style={{ borderLeftColor: d.color }}
                >
                  <div className="civ-dist-card-top">
                    <strong style={{ color: d.color }}>{d.name}</strong>
                    <CivTip
                      title="Quoziente di Localizzazione"
                      body={`Settore concentrato ${d.lq.toFixed(2).replace(".", ",")}× rispetto alla media nazionale (+${d.excess.toLocaleString("it-IT")} addetti oltre la norma).`}
                      inline
                    >
                      <span className="civ-lq-pill">
                        QL ×{d.lq.toFixed(2).replace(".", ",")}
                      </span>
                    </CivTip>
                  </div>
                  <p>{d.desc}</p>
                  <div className="civ-dist-stats">
                    <span>{d.jobs.toLocaleString("it-IT")} addetti</span>
                    <span>{(d.share * 100).toFixed(1).replace(".", ",")}% locale</span>
                    <span>+{d.excess.toLocaleString("it-IT")} oltre norma IT</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {cityTab === "economia" && (
        <div className="civ-tab-body">
          <div className="civ-yield-5grid">
            <CivTip title="Cibo" body="Occupati residenti in agricoltura, silvicoltura e pesca (Censimento ISTAT).">
              <div className="civ-yield-card">
                <span className="yc-icon">🌾</span>
                <strong style={{ color: "#7fbf3f" }}>
                  {fmtCompact(sllCity.yields.food)}
                </strong>
                <span className="yc-name">CIBO</span>
              </div>
            </CivTip>
            <CivTip title="Produzione" body="Addetti in manifattura, estrazione, energia e costruzioni (ASIA 2024).">
              <div className="civ-yield-card">
                <span className="yc-icon">⚙</span>
                <strong style={{ color: "#d9823b" }}>
                  {fmtCompact(sllCity.yields.prod)}
                </strong>
                <span className="yc-name">PRODUZ.</span>
              </div>
            </CivTip>
            <CivTip title="Oro (PIL)" body="PIL territoriale stimato dai conti provinciali Eurostat 2023.">
              <div className="civ-yield-card">
                <span className="yc-icon">🪙</span>
                <strong style={{ color: "#f2c94c" }}>
                  {(sllCity.yields.gold / 1000).toFixed(1).replace(".", ",")} mld
                </strong>
                <span className="yc-name">ORO (PIL)</span>
              </div>
            </CivTip>
            <CivTip title="Scienza" body="Addetti in ICT, ricerca e professioni scientifiche/tecniche (ASIA 2024).">
              <div className="civ-yield-card">
                <span className="yc-icon">🧪</span>
                <strong style={{ color: "#5fa8e0" }}>
                  {fmtCompact(sllCity.yields.sci)}
                </strong>
                <span className="yc-name">SCIENZA</span>
              </div>
            </CivTip>
            <CivTip title="Cultura" body="Addetti in arte, sport, spettacolo e intrattenimento (ASIA 2024).">
              <div className="civ-yield-card">
                <span className="yc-icon">🎭</span>
                <strong style={{ color: "#b37feb" }}>
                  {fmtCompact(sllCity.yields.cul)}
                </strong>
                <span className="yc-name">CULTURA</span>
              </div>
            </CivTip>
          </div>

          <div className="civ-kv-table">
            <div className="civ-kv-row">
              <span>Quota sul PIL dell'Emilia-Romagna</span>
              <strong>
                {((sllCity.gdpMln / (reg.gdpMld * 1000)) * 100)
                  .toFixed(1)
                  .replace(".", ",")}
                %
              </strong>
            </div>
            <div className="civ-kv-row">
              <span>Reddito IRPEF medio (2023)</span>
              <strong>€{sllCity.income.toLocaleString("it-IT")}</strong>
            </div>
            <div className="civ-kv-row">
              <span>Addetti imprese (ASIA 2024)</span>
              <strong>{sllCity.asiaTotal.toLocaleString("it-IT")}</strong>
            </div>
            <div className="civ-kv-row">
              <span>Superficie e tassellazione 10×</span>
              <strong>
                {sllCity.areaKm2.toLocaleString("it-IT")} km² · {sllCity.hexCount} esagoni
              </strong>
            </div>
          </div>
        </div>
      )}

      {cityTab === "lavoro" && (
        <div className="civ-tab-body">
          <div className="civ-sector-bars">
            {sllCity.sectors
              .slice()
              .sort((a, b) => b.jobs - a.jobs)
              .map((sec) => (
                <div key={sec.code} className="civ-sec-item">
                  <div className="civ-sec-head">
                    <span className="civ-sec-title">
                      <b>[{sec.code}]</b> {sec.name}
                      {sec.lq >= 1.25 && (
                        <CivTip
                          title={`Specializzazione Ateco ${sec.code}`}
                          body={`Concentrazione ${sec.lq.toFixed(2).replace(".", ",")}× rispetto alla media nazionale (soglia distretto ≥ 1,25).`}
                          inline
                        >
                          <em className="civ-lq-pill">
                            ×{sec.lq.toFixed(2).replace(".", ",")}
                          </em>
                        </CivTip>
                      )}
                    </span>
                    <span className="civ-sec-num">
                      {sec.jobs.toLocaleString("it-IT")} (
                      {(sec.share * 100).toFixed(1).replace(".", ",")}%)
                    </span>
                  </div>
                  <div className="civ-bar-bg">
                    <div
                      className="civ-bar-fill"
                      style={{
                        width: `${Math.min(100, sec.share * 320)}%`,
                        background: sec.lq >= 1.25 ? "#7fbf3f" : "#5fa8e0",
                      }}
                    />
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {cityTab === "risorse" && (
        <div className="civ-tab-body">
          {cityPlants.length === 0 &&
          cityWonders.length === 0 &&
          (sllCity.parkIdxs ?? []).length === 0 ? (
            <div className="civ-empty-box">
              <strong>Nessuna grande centrale o sito UNESCO nel perimetro</strong>
              <p>
                Attiva i livelli <em>Parchi naturali</em>, <em>Meraviglie</em> o{" "}
                <em>Risorse</em> in basso a sinistra per esplorare tutti gli impianti e le aree protette.
              </p>
            </div>
          ) : (
            <div className="civ-dist-cards">
              {(sllCity.parkIdxs ?? []).map((pidx) => {
                const pk = (data.parks ?? [])[pidx];
                if (!pk) return null;
                return (
                  <button
                    key={pk.id}
                    className="civ-dist-card clickable-card"
                    style={{ borderLeftColor: "#38d678", textAlign: "left", cursor: "pointer" }}
                    onClick={() =>
                      onSelectPark(pk.idx, {
                        label: `SLL ${sllCity.name}`,
                        onBack: () => onSelectSll(sllCity.idx, true),
                      })
                    }
                  >
                    <strong>🌲 {pk.shortName}</strong>
                    <p>
                      {pk.name} ({pk.areaKm2} km²) — Clicca per aprire Vista Parco →
                    </p>
                  </button>
                );
              })}
              {cityWonders.map((w) => {
                const wInfo = getWonderInfo(w.id);
                return (
                  <div
                    key={w.id}
                    className="civ-dist-card"
                    style={{ borderLeftColor: "#f2c94c" }}
                  >
                    <strong>
                      {w.kind === "unesco" ? "🏛 Patrimonio UNESCO" : "🌲 Parco Nazionale"}
                    </strong>
                    <p>
                      <strong>{w.name} ({w.year})</strong>
                      {wInfo ? ` — ${wInfo.desc}` : ""}
                    </p>
                    {wInfo && (
                      <div style={{ marginTop: "6px" }}>
                        <a
                          className="civ-wiki-link inline-mini"
                          href={wInfo.wikiUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          📖 Wikipedia ↗
                        </a>
                      </div>
                    )}
                  </div>
                );
              })}
              {cityPlants.map((p, idx) => (
                <div
                  key={idx}
                  className="civ-dist-card"
                  style={{ borderLeftColor: "#4fc3f7" }}
                >
                  <strong>
                    ⚡ {p.name} ({p.mw} MW)
                  </strong>
                  <p>{p.typeLabel} — Fonte: WRI Global Power Plant Database</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {cityTab === "confronta" && (
        <div className="civ-tab-body">
          <div className="civ-section-rule">
            <span>SISTEMI LOCALI DI TAGLIA SIMILE</span>
          </div>
          <div className="civ-sll-list">
            {sllCity.peers.map((pIdx) => {
              const peer = data.slls[pIdx];
              if (!peer) return null;
              return (
                <button
                  key={peer.id}
                  className="civ-sll-row"
                  onClick={() => onSelectSll(peer.idx, true)}
                >
                  <div>
                    <strong>{peer.name}</strong>{" "}
                    <small className="civ-muted">({peer.regLabel})</small>
                    <div className="civ-sll-spec-sub">{peer.specTitle}</div>
                  </div>
                  <div className="civ-sll-right">
                    <strong>{fmtCompact(peer.pop)}</strong>
                    <small>
                      €{(peer.gdpPerCap / 1000).toFixed(1).replace(".", ",")}K PIL/ab
                    </small>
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
