import { useEffect, useMemo, useRef, type RefObject } from "react";
import { type EmiliaCivData, type WonderItem } from "../../civTypes";
import { getWonderInfo } from "../../data/wikiCatalog";
import { CivTip } from "../CivTooltip";
import { createWonderSprites } from "../civWonderSprites";

let cachedWonderSprites: Record<string, HTMLCanvasElement> | null = null;
function getWonderSpritesMap(): Record<string, HTMLCanvasElement> {
  if (!cachedWonderSprites) {
    cachedWonderSprites = createWonderSprites();
  }
  return cachedWonderSprites;
}

interface WonderViewProps {
  sidebarRef: RefObject<HTMLElement>;
  data: EmiliaCivData;
  activeWonder: WonderItem;
  wonderReturnTo?: { label: string; onBack: () => void } | null;
  onSelectRegion: () => void;
  onSelectComune: (comIdx: number) => void;
  onSelectPark: (parkIdx: number, returnTo?: { label: string; onBack: () => void }) => void;
  onSelectWonder: (wonderId: string, returnTo?: { label: string; onBack: () => void }) => void;
  onClose: () => void;
}

export function WonderView({
  sidebarRef,
  data,
  activeWonder,
  wonderReturnTo,
  onSelectRegion,
  onSelectComune,
  onSelectPark,
  onSelectWonder,
  onClose,
}: WonderViewProps) {
  const emblemCanvasRef = useRef<HTMLCanvasElement>(null);
  const detail = getWonderInfo(activeWonder.id);

  const allUnesco = useMemo(
    () => data.overlays.wonders.filter((w) => w.kind === "unesco"),
    [data.overlays.wonders]
  );

  const relatedComuni = useMemo(() => {
    const names = detail?.relatedComuni ?? [activeWonder.city];
    return names
      .map((n) => data.comuni.find((c) => c.name === n))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
  }, [activeWonder.city, data.comuni, detail?.relatedComuni]);

  const relatedParks = useMemo(() => {
    const ids = detail?.relatedParkIds ?? [];
    if (!ids.length) return [];
    return (data.parks ?? []).filter((p) => ids.includes(p.id));
  }, [data.parks, detail?.relatedParkIds]);

  useEffect(() => {
    const c = emblemCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const size = 64;
    c.width = Math.round(size * dpr);
    c.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const sprite = getWonderSpritesMap()[activeWonder.id];
    if (sprite) {
      ctx.drawImage(sprite, 2, 0, 60, 60);
    }
  }, [activeWonder.id]);

  return (
    <aside
      ref={sidebarRef}
      className="civ-right-sidebar"
      aria-label={`Scheda ${detail?.shortTitle ?? activeWonder.name}`}
    >
      <div className="park-top-nav">
        <button
          className="wonder-return-btn"
          onClick={() =>
            wonderReturnTo ? wonderReturnTo.onBack() : onSelectRegion()
          }
        >
          ← Torna a {wonderReturnTo ? wonderReturnTo.label : "Emilia-Romagna"}
        </button>
        <span className="wonder-scope-badge">MERAVIGLIA UNESCO</span>
      </div>

      <div className="park-hero">
        <div className="wonder-emblem" title={activeWonder.name}>
          <canvas
            ref={emblemCanvasRef}
            style={{ width: 64, height: 64, display: "block" }}
          />
        </div>
        <div className="civ-city-hero-text">
          <div className="civ-eyebrow wonder-eyebrow">
            {(detail?.category ?? "Patrimonio UNESCO").toUpperCase()}
            {detail ? ` · UNESCO #${detail.unescoId}` : ""}
          </div>
          <h2 className="civ-serif-title">
            {(detail?.shortTitle ?? activeWonder.name).toUpperCase()}
          </h2>
          <div className="civ-city-subtitle">
            {activeWonder.city} · Iscritto nel {activeWonder.year}
          </div>
        </div>
        <CivTip body="Chiudi scheda Meraviglia UNESCO">
          <button
            className="civ-close-btn"
            onClick={onClose}
            aria-label="Chiudi scheda Meraviglia"
          >
            ✕
          </button>
        </CivTip>
      </div>

      {detail && (
        <div className="wonder-desc-box">
          <div style={{ fontWeight: 600, color: "#fff1c7", marginBottom: "5px" }}>
            {activeWonder.name}
          </div>
          {detail.desc}
          <div className="wonder-links-row">
            <a
              className="civ-wiki-link"
              href={detail.wikiUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              📖 Wikipedia ↗
            </a>
            <a
              className="civ-wiki-link"
              href={detail.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              🏛 {detail.officialLabel} ↗
            </a>
            <a
              className="civ-wiki-link"
              href={detail.unescoUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              🌐 Scheda UNESCO ↗
            </a>
          </div>
        </div>
      )}

      {detail && (
        <div className="park-kpi-grid">
          <CivTip body="Anno di iscrizione nella Lista del Patrimonio Mondiale UNESCO.">
            <div className="civ-kpi-card wonder-kpi">
              <span className="kpi-eyebrow">📅 ISCRIZIONE</span>
              <strong>{activeWonder.year}</strong>
              <small className="civ-muted">Patrimonio UNESCO</small>
            </div>
          </CivTip>
          <CivTip body="Dato distintivo principale del sito UNESCO.">
            <div className="civ-kpi-card wonder-kpi">
              <span className="kpi-eyebrow">✨ {detail.keyMetricLabel}</span>
              <strong>{detail.keyMetricValue}</strong>
              <small className="civ-muted">{detail.keyMetricSub}</small>
            </div>
          </CivTip>
          <CivTip body="Arco cronologico o geologico di formazione del sito.">
            <div className="civ-kpi-card wonder-kpi">
              <span className="kpi-eyebrow">🏺 EPOCA</span>
              <strong style={{ fontSize: "13px", lineHeight: 1.25 }}>
                {detail.era}
              </strong>
              <small className="civ-muted">origini e sviluppo</small>
            </div>
          </CivTip>
          <CivTip body="Criteri ufficiali con cui il Comitato UNESCO ha riconosciuto il valore universale eccezionale.">
            <div className="civ-kpi-card wonder-kpi">
              <span className="kpi-eyebrow">🌍 CRITERI UNESCO</span>
              <strong style={{ fontSize: "13px", lineHeight: 1.25 }}>
                {detail.unescoCriteria}
              </strong>
              <small className="civ-muted">#{detail.unescoId} Lista Mondiale</small>
            </div>
          </CivTip>
        </div>
      )}

      {detail?.quote && (
        <blockquote className="wonder-quote-box">{detail.quote}</blockquote>
      )}

      {detail?.history && detail.history.length > 0 && (
        <>
          <div className="civ-section-rule">
            <span>STORIA E SIGNIFICATO</span>
          </div>
          <div className="wonder-history-box">
            {detail.history.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>
        </>
      )}

      {detail?.highlights && detail.highlights.length > 0 && (
        <>
          <div className="civ-section-rule">
            <span>LUOGHI SIMBOLO ({detail.highlights.length})</span>
          </div>
          <div className="civ-sll-list">
            {detail.highlights.map((hl) => (
              <div key={hl.title} className="wonder-highlight-item">
                <strong>★ {hl.title}</strong>
                <span>{hl.detail}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {(relatedComuni.length > 0 || relatedParks.length > 0) && (
        <>
          <div className="civ-section-rule">
            <span>ESPLORA SULLA MAPPA</span>
          </div>
          <div className="park-pills-wrap">
            {relatedComuni.map((c) => (
              <button
                key={c.idx}
                className="wonder-pill"
                onClick={() => onSelectComune(c.idx)}
              >
                🏙 Comune di {c.name} <small>({c.sigla})</small>
              </button>
            ))}
            {relatedParks.map((pk) => (
              <button
                key={pk.id}
                className="park-pill"
                onClick={() =>
                  onSelectPark(pk.idx, {
                    label: detail?.shortTitle ?? activeWonder.name,
                    onBack: () =>
                      onSelectWonder(
                        activeWonder.id,
                        wonderReturnTo ?? undefined
                      ),
                  })
                }
              >
                🌲 {pk.shortName}
              </button>
            ))}
          </div>
        </>
      )}

      <div className="civ-section-rule">
        <span>LE {allUnesco.length} MERAVIGLIE UNESCO IN ER</span>
      </div>
      <div className="park-pills-wrap">
        {allUnesco.map((w) => {
          const wd = getWonderInfo(w.id);
          return (
            <button
              key={w.id}
              className={`wonder-pill ${w.id === activeWonder.id ? "active" : ""}`}
              onClick={() =>
                onSelectWonder(w.id, wonderReturnTo ?? undefined)
              }
            >
              ★ {wd?.shortTitle ?? w.city} <small>{w.year}</small>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
