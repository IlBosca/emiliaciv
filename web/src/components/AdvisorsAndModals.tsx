import { useMemo, useState } from "react";
import {
  BIOME_COLORS,
  type EmiliaCivData,
  type LensId,
  fmtCompact,
} from "../civTypes";
import { getParkWikiUrl, getWonderInfo } from "../data/wikiCatalog";
import { ER_RIVERS_LIST } from "../data/riversCatalog";

export type AdvisorId =
  | "prosperity"
  | "economy"
  | "census"
  | "scholar"
  | "surveyor"
  | "wonders"
  | "energy"
  | "cartographer";

const ADVISOR_TABS: { id: AdvisorId; icon: string; role: string; title: string; subtitle: string }[] = [
  {
    id: "prosperity",
    icon: "🏠",
    role: "CUSTODE DEL FOCOLARE",
    title: "PROSPERITÀ",
    subtitle: "Redditi IRPEF, disoccupazione e divari tra pianura, costa e montagna.",
  },
  {
    id: "economy",
    icon: "🪙",
    role: "TESORIERE DI CORTE",
    title: "ECONOMIA E PRODUZIONE",
    subtitle: "PIL territoriale, specializzazioni del Made in Italy e distretti industriali.",
  },
  {
    id: "census",
    icon: "👥",
    role: "CUSTODE DEL CENSIMENTO",
    title: "DEMOGRAFIA",
    subtitle: "Crescita 2022–2025, inverno demografico appenninico e nuovi cittadini.",
  },
  {
    id: "scholar",
    icon: "🎓",
    role: "STUDIOSO DI CORTE",
    title: "CONOSCENZA",
    subtitle: "Atenei storici, concentrazione dei laureati ed economia della ricerca.",
  },
  {
    id: "surveyor",
    icon: "🧭",
    role: "AGRIMENSORE GENERALE",
    title: "USO DEL SUOLO",
    subtitle: "I 2.401 esagoni dell'Emilia-Romagna suddivisi per bioma ESA WorldCover.",
  },
  {
    id: "wonders",
    icon: "🏛",
    role: "CUSTODE DELLE MERAVIGLIE",
    title: "UNESCO E PARCHI",
    subtitle: "Patrimoni dell'Umanità e Parchi Nazionali tra Via Emilia, Delta e Crinale.",
  },
  {
    id: "energy",
    icon: "⚡",
    role: "MINISTRO DELL'ENERGIA E TRAFFICI",
    title: "RETI, PORTI E CENTRALI",
    subtitle: "Grandi impianti energetici WRI, Porto di Ravenna e scali aeroportuali.",
  },
  {
    id: "cartographer",
    icon: "🗺",
    role: "CARTOGRAFO",
    title: "ATLANTE TABELLARE",
    subtitle: "Esplora e ordina le 9 Province, i 31 Sistemi Locali ER e tutti i 330 Comuni.",
  },
];

interface AdvisorsPanelProps {
  data: EmiliaCivData;
  activeAdvisor: AdvisorId;
  onChangeAdvisor: (id: AdvisorId) => void;
  onSelectLens: (lens: LensId) => void;
  onSelectSll: (sllIdx: number) => void;
  onSelectComune: (comIdx: number) => void;
  onSelectRiver: (riverName: string) => void;
  onSelectWonder: (wonderId: string) => void;
  onFlyToGrid: (gx: number, gy: number, scale?: number) => void;
  onClose: () => void;
}

export function AdvisorsPanel({
  data,
  activeAdvisor,
  onChangeAdvisor,
  onSelectLens,
  onSelectSll,
  onSelectComune,
  onSelectRiver,
  onSelectWonder,
  onFlyToGrid,
  onClose,
}: AdvisorsPanelProps) {
  const [scatterMode, setScatterMode] = useState<"sll" | "comuni">("comuni");
  const [cartoScope, setCartoScope] = useState<"sll" | "comuni" | "prov" | "rivers">("sll");
  const [cartoSearch, setCartoSearch] = useState<string>("");
  const [cartoSort, setCartoSort] = useState<
    "pop" | "income" | "age" | "degrees" | "unemp" | "growth"
  >("pop");
  const [riverSort, setRiverSort] = useState<"lengthKm" | "basinKm2" | "rank">("lengthKm");

  const meta =
    ADVISOR_TABS.find((a) => a.id === activeAdvisor) ?? ADVISOR_TABS[0];
  const reg = data.region;

  const erSlls = useMemo(
    () => data.slls.filter((s) => s.isERLead),
    [data.slls]
  );

  // Ordinamento tabella Cartografo
  const sortedComuni = useMemo(() => {
    const q = cartoSearch.trim().toLowerCase();
    return data.comuni
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.sigla.toLowerCase() === q
      )
      .slice()
      .sort((a, b) => b[cartoSort] - a[cartoSort]);
  }, [data.comuni, cartoSearch, cartoSort]);

  const sortedSlls = useMemo(() => {
    const q = cartoSearch.trim().toLowerCase();
    return erSlls
      .filter((s) => !q || s.name.toLowerCase().includes(q))
      .slice()
      .sort((a, b) => {
        if (cartoSort === "age") return b.medianAge - a.medianAge;
        return b[cartoSort] - a[cartoSort];
      });
  }, [erSlls, cartoSearch, cartoSort]);

  const sortedRivers = useMemo(() => {
    const q = cartoSearch.trim().toLowerCase();
    return ER_RIVERS_LIST.filter(
      (rv) =>
        !q ||
        rv.name.toLowerCase().includes(q) ||
        rv.displayTitle.toLowerCase().includes(q) ||
        rv.provinces.some((p) => p.toLowerCase().includes(q))
    )
      .slice()
      .sort((a, b) => {
        if (riverSort === "rank") return a.rank - b.rank || b.lengthKm - a.lengthKm;
        return b[riverSort] - a[riverSort];
      });
  }, [cartoSearch, riverSort]);

  return (
    <aside className="civ-left-advisor" aria-label="Consiglieri e Cartografo">
      {/* Icon bar superiore dei Consiglieri (identica a step_96.png!) */}
      <div className="civ-adv-iconbar">
        {ADVISOR_TABS.map((item) => (
          <button
            key={item.id}
            className={`civ-adv-circle ${activeAdvisor === item.id ? "active" : ""}`}
            onClick={() => onChangeAdvisor(item.id)}
            title={`${item.role} — ${item.title}`}
            aria-label={`${item.role} — ${item.title}`}
          >
            {item.icon}
          </button>
        ))}
        <button
          className="civ-close-btn ml-auto"
          onClick={onClose}
          aria-label="Chiudi Consiglieri"
        >
          ✕
        </button>
      </div>

      <div className="civ-adv-hero">
        <div className="civ-adv-medallion">{meta.icon}</div>
        <div>
          <div className="civ-eyebrow">{meta.role}</div>
          <h2 className="civ-serif-title">{meta.title}</h2>
          <p className="civ-adv-sub">{meta.subtitle}</p>
        </div>
      </div>

      <div className="civ-adv-scroll">
        {/* 1. CUSTODE DEL FOCOLARE (Scatter Reddito vs Disoccupazione identico a step_96.png!) */}
        {activeAdvisor === "prosperity" && (
          <>
            <div className="civ-tri-stats">
              <div className="civ-mini-stat">
                <strong>€{reg.income.toLocaleString("it-IT")}</strong>
                <span>REDDITO MEDIO</span>
                <small>MEF IRPEF 2023</small>
              </div>
              <div className="civ-mini-stat">
                <strong>{(reg.unemp * 100).toFixed(1).replace(".", ",")}%</strong>
                <span>DISOCCUPAZIONE</span>
                <small>Censimento 2024</small>
              </div>
              <div className="civ-mini-stat">
                <strong>{(reg.degrees * 100).toFixed(1).replace(".", ",")}%</strong>
                <span>LAUREATI</span>
                <small>residenti 9+</small>
              </div>
            </div>

            <div className="civ-adv-actions">
              <div className="civ-seg-toggle">
                <button
                  className={scatterMode === "sll" ? "active" : ""}
                  onClick={() => setScatterMode("sll")}
                >
                  Sistemi locali ({erSlls.length})
                </button>
                <button
                  className={scatterMode === "comuni" ? "active" : ""}
                  onClick={() => setScatterMode("comuni")}
                >
                  Comuni (330)
                </button>
              </div>
              <button
                className="civ-gold-mini-btn"
                onClick={() => onSelectLens("income")}
              >
                $ Lente reddito
              </button>
              <button
                className="civ-gold-mini-btn"
                onClick={() => onSelectLens("unemployment")}
              >
                💼 Lente disocc.
              </button>
            </div>

            <div className="civ-scatter-card">
              <h4>Reddito e lavoro ({scatterMode === "sll" ? `${erSlls.length} SLL` : "330 Comuni"})</h4>
              <p>
                Asse X: Reddito IRPEF (€18K–€34K) · Asse Y: Disoccupazione (2%–11%) ·
                Colore: quota laureati. Clicca un cerchio per volare lì.
              </p>
              <svg viewBox="0 0 320 220" className="civ-scatter-svg">
                {/* Griglia */}
                {[0.03, 0.05, 0.07, 0.09].map((u) => {
                  const y = 195 - ((u - 0.02) / 0.09) * 175;
                  return (
                    <g key={u}>
                      <line x1={34} y1={y} x2={308} y2={y} stroke="rgba(201,164,92,0.14)" />
                      <text x={30} y={y + 3} textAnchor="end" fill="#9c9382" fontSize="8.5">
                        {Math.round(u * 100)}%
                      </text>
                    </g>
                  );
                })}
                {[20000, 24000, 28000, 32000].map((inc) => {
                  const x = 34 + ((inc - 17500) / 16500) * 274;
                  return (
                    <g key={inc}>
                      <line x1={x} y1={18} x2={x} y2={195} stroke="rgba(201,164,92,0.14)" />
                      <text x={x} y={210} textAnchor="middle" fill="#9c9382" fontSize="8.5">
                        €{inc / 1000}K
                      </text>
                    </g>
                  );
                })}

                {scatterMode === "comuni"
                  ? data.comuni.map((c) => {
                      const cx = Math.max(
                        36,
                        Math.min(306, 34 + ((c.income - 17500) / 16500) * 274)
                      );
                      const cy = Math.max(
                        20,
                        Math.min(193, 195 - ((c.unemp - 0.02) / 0.09) * 175)
                      );
                      const rad = Math.max(2.2, Math.min(10, Math.sqrt(c.pop) / 62));
                      const degT = Math.min(1, Math.max(0, (c.degrees - 0.08) / 0.22));
                      const fill = `rgb(${Math.round(45 + 195 * degT)}, ${Math.round(145 + 85 * degT)}, ${Math.round(190 - 110 * degT)})`;
                      return (
                        <circle
                          key={c.code}
                          cx={cx}
                          cy={cy}
                          r={rad}
                          fill={fill}
                          fillOpacity={0.78}
                          stroke="#0d1520"
                          strokeWidth={0.7}
                          style={{ cursor: "pointer" }}
                          onClick={() => onSelectComune(c.idx)}
                        >
                          <title>
                            {c.name} ({c.sigla}) — €{c.income.toLocaleString("it-IT")} · Disocc. {(c.unemp * 100).toFixed(1)}% · Laureati {(c.degrees * 100).toFixed(1)}%
                          </title>
                        </circle>
                      );
                    })
                  : erSlls.map((s) => {
                      const cx = Math.max(
                        36,
                        Math.min(306, 34 + ((s.income - 17500) / 16500) * 274)
                      );
                      const cy = Math.max(
                        20,
                        Math.min(193, 195 - ((s.unemp - 0.02) / 0.09) * 175)
                      );
                      const rad = Math.max(3.5, Math.min(13, Math.sqrt(s.pop) / 72));
                      const degT = Math.min(1, Math.max(0, (s.degrees - 0.08) / 0.18));
                      const fill = `rgb(${Math.round(50 + 195 * degT)}, ${Math.round(150 + 80 * degT)}, ${Math.round(190 - 110 * degT)})`;
                      return (
                        <g
                          key={s.id}
                          style={{ cursor: "pointer" }}
                          onClick={() => onSelectSll(s.idx)}
                        >
                          <circle
                            cx={cx}
                            cy={cy}
                            r={rad}
                            fill={fill}
                            fillOpacity={0.85}
                            stroke="#f4ebd4"
                            strokeWidth={0.8}
                          >
                            <title>
                              {s.name} — €{s.income.toLocaleString("it-IT")} · Disocc. {(s.unemp * 100).toFixed(1)}%
                            </title>
                          </circle>
                          {s.pop >= 160_000 && (
                            <text
                              x={cx}
                              y={cy - rad - 3}
                              textAnchor="middle"
                              fill="#e8dcc0"
                              fontSize="8"
                              fontWeight="600"
                            >
                              {s.name}
                            </text>
                          )}
                        </g>
                      );
                    })}
              </svg>
            </div>
          </>
        )}

        {/* 2. TESORIERE (Economia provinciale & SLL) */}
        {activeAdvisor === "economy" && (
          <>
            <div className="civ-adv-actions">
              <button
                className="civ-gold-mini-btn"
                onClick={() => onSelectLens("industry_share")}
              >
                ⚙ Lente Industria
              </button>
              <button
                className="civ-gold-mini-btn"
                onClick={() => onSelectLens("agri_share")}
              >
                🌾 Lente Agricoltura
              </button>
            </div>
            <div className="civ-section-rule">
              <span>PIL PER PROVINCIA (EUROSTAT NUTS 3, 2023)</span>
            </div>
            <div className="civ-sll-list">
              {data.provinces
                .slice()
                .sort((a, b) => b.gdpMln - a.gdpMln)
                .map((p) => (
                  <button
                    key={p.uts}
                    className="civ-sll-row"
                    onClick={() => onFlyToGrid(p.gx, p.gy, 13)}
                  >
                    <div>
                      <strong>{p.name}</strong> <small>({p.sigla})</small>
                      <div className="civ-sll-spec-sub">
                        {p.pop.toLocaleString("it-IT")} abitanti
                      </div>
                    </div>
                    <div className="civ-sll-right">
                      <strong>
                        €{(p.gdpMln / 1000).toFixed(1).replace(".", ",")} mld
                      </strong>
                      <small>
                        €{(p.gdpPerCap / 1000).toFixed(1).replace(".", ",")}K/ab
                      </small>
                    </div>
                  </button>
                ))}
            </div>
          </>
        )}

        {/* 3. CUSTODE DEL CENSIMENTO */}
        {activeAdvisor === "census" && (
          <>
            <div className="civ-adv-actions">
              <button className="civ-gold-mini-btn" onClick={() => onSelectLens("density")}>
                👥 Densità
              </button>
              <button className="civ-gold-mini-btn" onClick={() => onSelectLens("age")}>
                ⏳ Età mediana
              </button>
              <button className="civ-gold-mini-btn" onClick={() => onSelectLens("growth")}>
                📈 Crescita
              </button>
            </div>
            <div className="civ-section-rule">
              <span>COMUNI IN MAGGIORE CRESCITA (2022–2025)</span>
            </div>
            <div className="civ-sll-list">
              {data.comuni
                .filter((c) => c.pop >= 2000)
                .sort((a, b) => b.growth - a.growth)
                .slice(0, 8)
                .map((c) => (
                  <button
                    key={c.code}
                    className="civ-sll-row"
                    onClick={() => onSelectComune(c.idx)}
                  >
                    <div>
                      <strong>{c.name}</strong> <small>({c.sigla})</small>
                    </div>
                    <div className="civ-sll-right">
                      <strong className="civ-pos">
                        +{(c.growth * 100).toFixed(1).replace(".", ",")}%
                      </strong>
                      <small>{c.pop.toLocaleString("it-IT")} ab.</small>
                    </div>
                  </button>
                ))}
            </div>

            <div className="civ-section-rule">
              <span>COMUNI PIÙ ANZIANI (ETÀ MEDIANA 2025)</span>
            </div>
            <div className="civ-sll-list">
              {data.comuni
                .slice()
                .sort((a, b) => b.age - a.age)
                .slice(0, 8)
                .map((c) => (
                  <button
                    key={c.code}
                    className="civ-sll-row"
                    onClick={() => onSelectComune(c.idx)}
                  >
                    <div>
                      <strong>{c.name}</strong> <small>({c.sigla})</small>
                    </div>
                    <div className="civ-sll-right">
                      <strong>{c.age.toFixed(1).replace(".", ",")} anni</strong>
                      <small>Over65 {Math.round(c.over65 * 100)}%</small>
                    </div>
                  </button>
                ))}
            </div>
          </>
        )}

        {/* 4. STUDIOSO DI CORTE */}
        {activeAdvisor === "scholar" && (
          <>
            <div className="civ-adv-actions">
              <button className="civ-gold-mini-btn" onClick={() => onSelectLens("degrees")}>
                🎓 Lente Laureati
              </button>
              <button
                className="civ-gold-mini-btn"
                onClick={() => onSelectLens("knowledge_share")}
              >
                🧪 Servizi avanzati
              </button>
            </div>
            <div className="civ-section-rule">
              <span>POLI DELLA CONOSCENZA (QUOTA LAUREATI 9+)</span>
            </div>
            <div className="civ-sll-list">
              {data.comuni
                .slice()
                .sort((a, b) => b.degrees - a.degrees)
                .slice(0, 12)
                .map((c) => (
                  <button
                    key={c.code}
                    className="civ-sll-row"
                    onClick={() => onSelectComune(c.idx)}
                  >
                    <div>
                      <strong>{c.name}</strong> <small>({c.sigla})</small>
                    </div>
                    <div className="civ-sll-right">
                      <strong>
                        {(c.degrees * 100).toFixed(1).replace(".", ",")}%
                      </strong>
                      <small>{fmtCompact(c.pop)} ab.</small>
                    </div>
                  </button>
                ))}
            </div>
          </>
        )}

        {/* 5. AGRIMENSORE GENERALE (Uso del suolo sui 2.401 esagoni!) */}
        {activeAdvisor === "surveyor" && (
          <>
            <div className="civ-adv-actions">
              <button className="civ-gold-mini-btn" onClick={() => onSelectLens("terrain")}>
                🗺 Terreno
              </button>
              <button className="civ-gold-mini-btn" onClick={() => onSelectLens("forest")}>
                🌲 Boschi
              </button>
              <button className="civ-gold-mini-btn" onClick={() => onSelectLens("farmland")}>
                🌾 Coltivi
              </button>
              <button className="civ-gold-mini-btn" onClick={() => onSelectLens("developed")}>
                🏙 Costruito
              </button>
            </div>
            <div className="civ-section-rule">
              <span>RIPARTIZIONE DEI {reg.hexCount.toLocaleString("it-IT")} ESAGONI REGIONALI</span>
            </div>
            <div className="civ-sector-bars">
              {reg.landcover.map((lc) => {
                const rgb = BIOME_COLORS[lc.biome] ?? [120, 140, 80];
                return (
                  <div key={lc.biome} className="civ-sec-item">
                    <div className="civ-sec-head">
                      <span className="civ-sec-title">{lc.name}</span>
                      <span className="civ-sec-num">
                        {lc.hexes} esagoni · {(lc.share * 100).toFixed(1).replace(".", ",")}%
                      </span>
                    </div>
                    <div className="civ-bar-bg">
                      <div
                        className="civ-bar-fill"
                        style={{
                          width: `${Math.min(100, lc.share * 165)}%`,
                          background: `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* 6. CUSTODE DELLE MERAVIGLIE */}
        {activeAdvisor === "wonders" && (
          <>
            <div className="civ-section-rule">
              <span>SITI PATRIMONIO UNESCO ({data.overlays.wonders.length})</span>
            </div>
            <div className="civ-sll-list">
              {data.overlays.wonders.map((w) => {
                const wInfo = getWonderInfo(w.id);
                return (
                  <div key={w.id} className="civ-wonder-item">
                    <button
                      type="button"
                      className="civ-wonder-fly"
                      onClick={() => {
                        onSelectWonder(w.id);
                        onClose();
                      }}
                    >
                      <strong>
                        {w.kind === "unesco" ? "🏛 " : "🌲 "}
                        {w.name}
                      </strong>
                      <span className="civ-sll-spec-sub">
                        {w.city} · Iscritto nel {w.year}
                      </span>
                    </button>
                    {wInfo && <p className="civ-wonder-desc">{wInfo.desc}</p>}
                    <div className="civ-wonder-foot">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectWonder(w.id);
                          onClose();
                        }}
                      >
                        Apri scheda Meraviglia →
                      </button>
                      {wInfo && (
                        <a
                          className="civ-wiki-link inline-mini"
                          href={wInfo.wikiUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          📖 Wikipedia ↗
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {(data.parks ?? []).length > 0 && (
              <>
                <div className="civ-section-rule" style={{ marginTop: "10px" }}>
                  <span>PARCHI NATURALI ({data.parks.length})</span>
                </div>
                <div className="civ-sll-list">
                  {data.parks.map((pk) => {
                    const parkWiki = getParkWikiUrl(pk.id);
                    return (
                      <div key={pk.id} className="civ-wonder-item">
                        <button
                          type="button"
                          className="civ-wonder-fly"
                          onClick={() => onFlyToGrid(pk.gx, pk.gy, 15)}
                        >
                          <strong>🌲 {pk.shortName}</strong>
                          <span className="civ-sll-spec-sub">
                            {pk.name} · {pk.areaKm2} km² ({pk.year})
                          </span>
                        </button>
                        <p className="civ-wonder-desc">{pk.desc}</p>
                        <div className="civ-wonder-foot">
                          <button
                            type="button"
                            onClick={() => onFlyToGrid(pk.gx, pk.gy, 15)}
                          >
                            Centra sul parco →
                          </button>
                          {parkWiki && (
                            <a
                              className="civ-wiki-link inline-mini"
                              href={parkWiki}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              📖 Wikipedia ↗
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}

        {/* 7. MINISTRO DELL'ENERGIA E TRAFFICI */}
        {activeAdvisor === "energy" && (
          <>
            <div className="civ-section-rule">
              <span>PORTI E AEROPORTI ({data.overlays.hubs.length})</span>
            </div>
            <div className="civ-sll-list">
              {data.overlays.hubs.map((hb) => (
                <button
                  key={hb.id}
                  className="civ-sll-row"
                  onClick={() => onFlyToGrid(hb.gx, hb.gy, 18)}
                >
                  <div>
                    <strong>
                      {hb.kind === "port" ? "⚓ " : "✈ "}
                      {hb.name}
                    </strong>
                    <div className="civ-sll-spec-sub">{hb.metric}</div>
                  </div>
                  <span className="civ-reg-tag">{hb.code}</span>
                </button>
              ))}
            </div>

            <div className="civ-section-rule">
              <span>CENTRALI ELETTRICHE WRI ({data.overlays.resources.length})</span>
            </div>
            <div className="civ-sll-list">
              {data.overlays.resources.map((r, i) => (
                <button
                  key={i}
                  className="civ-sll-row"
                  onClick={() => onFlyToGrid(r.gx, r.gy, 18)}
                >
                  <div>
                    <strong>
                      {r.fuel === "hydro" ? "💧 " : "🔥 "}
                      {r.name}
                    </strong>
                    <div className="civ-sll-spec-sub">{r.typeLabel}</div>
                  </div>
                  <div className="civ-sll-right">
                    <strong>{r.mw} MW</strong>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}

        {/* 8. CARTOGRAFO (Esploratore tabellare completo!) */}
        {activeAdvisor === "cartographer" && (
          <>
            <div className="civ-adv-actions">
              <div className="civ-seg-toggle">
                <button
                  className={cartoScope === "sll" ? "active" : ""}
                  onClick={() => setCartoScope("sll")}
                >
                  SLL ({erSlls.length})
                </button>
                <button
                  className={cartoScope === "comuni" ? "active" : ""}
                  onClick={() => setCartoScope("comuni")}
                >
                  Comuni (330)
                </button>
                <button
                  className={cartoScope === "prov" ? "active" : ""}
                  onClick={() => setCartoScope("prov")}
                >
                  Province (9)
                </button>
                <button
                  className={cartoScope === "rivers" ? "active" : ""}
                  onClick={() => setCartoScope("rivers")}
                >
                  Fiumi ({ER_RIVERS_LIST.length})
                </button>
              </div>
            </div>

            <div className="civ-carto-filters">
              <input
                type="text"
                placeholder={
                  cartoScope === "rivers"
                    ? "Filtra fiume o provincia..."
                    : "Filtra per nome o sigla..."
                }
                value={cartoSearch}
                onChange={(e) => setCartoSearch(e.target.value)}
              />
              {cartoScope === "rivers" ? (
                <select
                  value={riverSort}
                  onChange={(e) =>
                    setRiverSort(e.target.value as typeof riverSort)
                  }
                >
                  <option value="lengthKm">Ordina: Lunghezza (km)</option>
                  <option value="basinKm2">Ordina: Bacino (km²)</option>
                  <option value="rank">Ordina: Rango idrografico</option>
                </select>
              ) : (
                <select
                  value={cartoSort}
                  onChange={(e) =>
                    setCartoSort(e.target.value as typeof cartoSort)
                  }
                >
                  <option value="pop">Ordina: Popolazione</option>
                  <option value="income">Ordina: Reddito IRPEF</option>
                  <option value="degrees">Ordina: Laureati %</option>
                  <option value="age">Ordina: Età mediana</option>
                  <option value="unemp">Ordina: Disoccupazione</option>
                  <option value="growth">Ordina: Crescita 22-25</option>
                </select>
              )}
            </div>

            <div className="civ-sll-list">
              {cartoScope === "rivers" &&
                sortedRivers.map((rv) => (
                  <button
                    key={rv.name}
                    className="civ-sll-row"
                    onClick={() => onSelectRiver(rv.name)}
                  >
                    <div>
                      <strong>🌊 {rv.displayTitle}</strong>{" "}
                      <small>({rv.provinces.join("·")})</small>
                      <div className="civ-sll-spec-sub">
                        {rv.kind} · {rv.avgFlowM3s}
                      </div>
                    </div>
                    <div className="civ-sll-right">
                      <strong>{rv.lengthKm} km</strong>
                      <small>{rv.basinKm2.toLocaleString("it-IT")} km²</small>
                    </div>
                  </button>
                ))}

              {cartoScope === "prov" &&
                data.provinces.map((p) => (
                  <button
                    key={p.uts}
                    className="civ-sll-row"
                    onClick={() => onFlyToGrid(p.gx, p.gy, 13)}
                  >
                    <div>
                      <strong>{p.name}</strong> <small>({p.sigla})</small>
                    </div>
                    <div className="civ-sll-right">
                      <strong>{fmtCompact(p.pop)}</strong>
                      <small>€{(p.income / 1000).toFixed(1)}K</small>
                    </div>
                  </button>
                ))}

              {cartoScope === "sll" &&
                sortedSlls.map((s) => (
                  <button
                    key={s.id}
                    className="civ-sll-row"
                    onClick={() => onSelectSll(s.idx)}
                  >
                    <div>
                      <strong>{s.name}</strong> <small>({s.regLabel})</small>
                      <div className="civ-sll-spec-sub">{s.specTitle}</div>
                    </div>
                    <div className="civ-sll-right">
                      <strong>{fmtCompact(s.pop)}</strong>
                      <small>
                        €{(s.income / 1000).toFixed(1)}K ·{" "}
                        {(s.degrees * 100).toFixed(0)}%🎓
                      </small>
                    </div>
                  </button>
                ))}

              {cartoScope === "comuni" &&
                sortedComuni.slice(0, 80).map((c) => (
                  <button
                    key={c.code}
                    className="civ-sll-row"
                    onClick={() => onSelectComune(c.idx)}
                  >
                    <div>
                      <strong>{c.name}</strong> <small>({c.sigla})</small>
                    </div>
                    <div className="civ-sll-right">
                      <strong>{c.pop.toLocaleString("it-IT")}</strong>
                      <small>
                        €{(c.income / 1000).toFixed(1)}K ·{" "}
                        {c.age.toFixed(1)}a
                      </small>
                    </div>
                  </button>
                ))}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}

/* --- MODALE ALMANACCO A 7 PAGINE (Fedele all'originale ItaliaCiv!) --- */
const ALMANAC_PAGES = [
  {
    id: "mappa",
    title: "Questa mappa",
    body: [
      "Questa è l'Emilia-Romagna vera, disegnata come un gioco di strategia alla Civilization. Niente è inventato: ogni esagono, sistema locale, comune e numero proviene da dataset pubblici ufficiali (ISTAT, MEF, Eurostat, ESA, Copernicus, WRI).",
      "Riprende fedelmente il modello e il linguaggio visivo di ItaliaCiv (a sua volta ispirato a usaciv di Andrej Karpathy), ma con una risoluzione spaziale spinta esattamente di 10× sull'Emilia-Romagna: mentre in ItaliaCiv l'Emilia-Romagna conta ~241 esagoni da 12 km (93,5 km²), qui è tassellata in 2.401 esagoni regolari flat-top da 3,8 km da vertice a vertice (9,35 km² ciascuno) in proiezione metrica UTM 32N (EPSG:32632).",
      "Le città sulla mappa sono i 31 Sistemi Locali del Lavoro ISTAT 2021 con capoluogo in Emilia-Romagna (più 4 SLL extra-regionali su 5 comuni di confine, esclusi dalle classifiche regionali): aree di comuni contigui definite sui flussi reali di pendolarismo casa-lavoro. Ad esempio il Sistema Locale di Bologna conta 278 esagoni (contro i 28 di ItaliaCiv) e 907.154 abitanti.",
      "Comandi rapidi: trascina o usa WASD/Frecce per muoverti · rotellina o +/– per lo zoom · clicca una città per entrare in Vista Città · / per cercare qualsiasi comune o città · L per scorrere le 16 lenti · R per le centrali energetiche · Esc per chiudere i pannelli.",
    ],
  },
  {
    id: "rese",
    title: "Rese",
    body: [
      "Le 5 rese classiche di Civilization tradotte in misure statistiche reali:",
      "• Cibo (🌾): Occupati in agricoltura, silvicoltura e pesca contati dove vivono (Censimento permanente ISTAT).",
      "• Produzione (⚙): Addetti medi annui delle unità locali in manifattura, estrazione, energia e costruzioni (ISTAT ASIA 2024, sezioni B–F).",
      "• Oro / PIL (🪙): Prodotto interno lordo a prezzi correnti (conti territoriali ISTAT/Eurostat NUTS 3, €194,4 miliardi per l'Emilia-Romagna), ripartito tra i comuni di ciascuna provincia in proporzione agli occupati residenti e sommato per Sistema Locale.",
      "• Scienza (🧪): Addetti in informazione/comunicazione e attività professionali, scientifiche e tecniche (ISTAT ASIA 2024, sezioni J e M).",
      "• Cultura (🎭): Addetti in arti, teatri, sport e intrattenimento (ISTAT ASIA 2024, sezione R).",
    ],
  },
  {
    id: "regioni",
    title: "Sistemi locali e Comuni",
    body: [
      "EmiliaCiv adotta una gerarchia territoriale a 4 livelli: Regione → Sistema Locale del Lavoro (31 ER + 4 extra-regionali di confine) → Comune (330) → Esagono (2.401 frazioni e quartieri).",
      "Cliccando la targa di una città si apre la Vista Città del suo Sistema Locale del Lavoro (perimetro ciano, ranghi regionali su 31 SLL ER, classificazione ISTAT 2026 e fino a 5 Distretti con QL ≥ 1,25).",
      "Cliccando un qualsiasi esagono o cercando un comune si entra nella Vista Comune (perimetro oro, gonfalone con stemma Wikimedia Commons o araldica provinciale, ranghi regionali su 330 Comuni e lista interattiva di tutte le frazioni o quartieri ufficiali ISTAT).",
    ],
  },
  {
    id: "terreno",
    title: "Terreno",
    body: [
      "Le quote provengono dal modello digitale Copernicus DEM GLO-90, con ombreggiatura calcolata dalla pendenza nord-ovest / sud-est tra esagoni adiacenti.",
      "La copertura del suolo proviene da ESA WorldCover 2021 (10 m): Urbano quando l'edificato supera il 20% dell'esagono; altrimenti la classe prevalente tra Coltivi, Boschi (<500m macchia, 500–1300m latifoglie, ≥1300m conifere), Praterie, Arbusteti, Zone umide (es. Valli di Comacchio) e Roccia.",
      "Il rilievo distingue Pianura, Colline (fascia pedecollinare emiliano-romagnola), Montagne (dorsale appenninica) e Vette innevate (Monte Cimone 2.165 m, Monte Cusna 2.121 m, Alpe di Succiso, Corno alle Scale).",
    ],
  },
  {
    id: "lenti",
    title: "Lenti",
    body: [
      "Le 15 lenti quantitative ricolorano i 2.401 esagoni dell'Emilia-Romagna tra il 2° e il 98° percentile regionale.",
      "La densità abitativa (Popolazione) fonde i totali comunali ISTAT POSAS al 1° gennaio 2025 con la distribuzione spaziale sub-comunale delle 60.171 sezioni di censimento ISTAT, distinguendo nitidamente centri urbani, frazioni lungo la Via Emilia e aree agricole.",
      "Aprendo l'istogramma '+' nella legenda in alto a destra puoi trascinare o cliccare sulle barre per filtrare in tempo reale sulla mappa solo gli esagoni compresi in una fascia di valori.",
    ],
  },
  {
    id: "risorse",
    title: "Risorse, Parchi e Meraviglie",
    body: [
      "Premendo R (o il pulsante Risorse in basso a sinistra) compaiono le principali centrali elettriche regionali censite dal Global Power Plant Database del World Resources Institute (WRI): i grandi cicli combinati a gas (La Casella 1.466 MW, Piacenza 806 MW, Porto Corsini Ravenna 750 MW, Sarmato, San Quirico) e le centrali idroelettriche storiche (Bargi/Suviana 281 MW, Provvidenza/Brasimone, Ponte Morasco, Isola Serafini sul Po).",
      "Il menu Mappa consente di attivare o spegnere Parchi naturali (i 17 parchi nazionali, interregionali e regionali dell'Emilia-Romagna dal Geoportale RER, con Vista Parco dedicata e perimetri esagonali), Confini comunali, Strade, Ferrovie, Porti e Aeroporti e i 5 siti UNESCO regionali.",
    ],
  },
  {
    id: "fonti",
    title: "Fonti",
    body: [
      "• Confini amministrativi 2025 e Basi territoriali sezioni 2021 (60.171 poligoni R08) — ISTAT (CC BY 4.0)",
      "• Parchi nazionali, interregionali e regionali dell'Emilia-Romagna (17 aree protette, ed. 2026) — Geoportale Regione Emilia-Romagna (CC BY 4.0) / EUAP MASE",
      "• Sistemi Locali del Lavoro 2021 e Specializzazione produttiva prevalente (febbraio 2026) — ISTAT",
      "• Popolazione residente per singolo anno di età POSAS 2022 e 2025 — ISTAT (demo.istat.it)",
      "• Censimento permanente della popolazione 2021–2024 (istruzione, stranieri, disoccupazione, settori) — ISTAT IstatData SDMX",
      "• Registro statistico unità locali delle imprese ASIA 2024 per SLL e Ateco — ISTAT",
      "• Redditi e variabili IRPEF su base comunale (anno d'imposta 2023) — MEF Dipartimento delle Finanze",
      "• Conti territoriali PIL NUTS 3 (nama_10r_3gdp) — Eurostat / ISTAT",
      "• Copernicus DEM GLO-90 & ESA WorldCover 2021 v200 — Agenzia Spaziale Europea / UE",
      "• Reti stradali, ferroviarie e batimetria 1:10m — Natural Earth (Pubblico dominio)",
      "• Idrografia dei 27 corsi d'acqua principali e rami deltizi — OpenStreetMap (ODbL) via Overpass API, con valori idrografici di riferimento Arpae / Autorità di Bacino Distrettuale del Fiume Po",
      "• Stemmi ufficiali dei 330 Comuni — Wikimedia Commons / Wikidata e voci ufficiali Wikipedia (cache locale statica)",
      "• Global Power Plant Database v1.3 — World Resources Institute (CC BY 4.0)",
    ],
  },
];

export function AlmanacModal({ onClose }: { onClose: () => void }) {
  const [pageId, setPageId] = useState<string>("mappa");
  const page = ALMANAC_PAGES.find((p) => p.id === pageId) ?? ALMANAC_PAGES[0];

  return (
    <div className="civ-modal-backdrop" onClick={onClose}>
      <div
        className="civ-almanac-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Almanacco di EmiliaCiv"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="civ-modal-header">
          <div>
            <div className="civ-eyebrow">ENCICLOPEDIA METODOLOGICA</div>
            <h2 className="civ-serif-title">ALMANACCO DI EMILIACIV</h2>
          </div>
          <button
            className="civ-close-btn"
            onClick={onClose}
            aria-label="Chiudi Almanacco"
          >
            ✕
          </button>
        </div>
        <div className="civ-almanac-body">
          <nav className="civ-almanac-nav">
            {ALMANAC_PAGES.map((p) => (
              <button
                key={p.id}
                className={pageId === p.id ? "active" : ""}
                onClick={() => setPageId(p.id)}
              >
                {p.title}
              </button>
            ))}
          </nav>
          <article className="civ-almanac-article">
            <h3>{page.title}</h3>
            {page.body.map((par, i) => (
              <p key={i}>{par}</p>
            ))}
          </article>
        </div>
      </div>
    </div>
  );
}
