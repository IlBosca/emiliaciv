import { useState } from "react";

export function tierHexBg(pop: number): string {
  if (pop >= 500_000) return "linear-gradient(135deg, #279fc2, #186285)";
  if (pop >= 250_000) return "linear-gradient(135deg, #4ba85c, #276835)";
  if (pop >= 120_000) return "linear-gradient(135deg, #d18134, #874b16)";
  if (pop >= 50_000) return "linear-gradient(135deg, #8e64c4, #52347d)";
  return "linear-gradient(135deg, #8c7a5b, #544834)";
}

export interface PictoSeg {
  label: string;
  share: number;
  color: string;
  absCount?: number;
  unitLabel?: string;
}

export function PictogramBar({
  segments,
  totalLabel,
  totalBase,
  unitWord = "persone",
}: {
  segments: PictoSeg[];
  totalLabel: string;
  totalBase?: number;
  unitWord?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [pinnedIdx, setPinnedIdx] = useState<number | null>(null);

  const activeIdx = pinnedIdx ?? hoveredIdx;

  // 20 omini stilizzati stile Civilization / ItaliaCiv con indice categoria
  const totalIcons = 20;
  const icons: { color: string; label: string; segIdx: number }[] = [];
  segments.forEach((seg, segIdx) => {
    const cnt = Math.round(seg.share * totalIcons);
    for (let i = 0; i < cnt && icons.length < totalIcons; i++) {
      icons.push({ color: seg.color, label: seg.label, segIdx });
    }
  });
  while (icons.length < totalIcons && segments.length > 0) {
    const lastIdx = segments.length - 1;
    icons.push({
      color: segments[lastIdx].color,
      label: segments[lastIdx].label,
      segIdx: lastIdx,
    });
  }

  const activeSeg = activeIdx !== null ? segments[activeIdx] : null;
  const estCount =
    activeSeg && totalBase
      ? Math.round(activeSeg.share * totalBase)
      : activeSeg?.absCount;

  const togglePin = (idx: number) => {
    setPinnedIdx((prev) => (prev === idx ? null : idx));
  };

  return (
    <div className="picto-block">
      <div className="picto-figures">
        {icons.map((ic, idx) => {
          const isLit = activeIdx === null || activeIdx === ic.segIdx;
          const isFocus = activeIdx === ic.segIdx;
          return (
            <button
              key={idx}
              type="button"
              className={`picto-person ${isFocus ? "focused" : ""} ${
                !isLit ? "dimmed" : ""
              }`}
              style={{ color: ic.color }}
              title={`${ic.label} (clicca per bloccare)`}
              onMouseEnter={() => setHoveredIdx(ic.segIdx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => togglePin(ic.segIdx)}
            >
              ♟
            </button>
          );
        })}
      </div>

      <div className="picto-stacked-line">
        {segments.map((s, idx) => (
          <div
            key={idx}
            className={activeIdx !== null && activeIdx !== idx ? "dimmed" : ""}
            style={{
              width: `${Math.max(1.5, s.share * 100)}%`,
              background: s.color,
            }}
            onMouseEnter={() => setHoveredIdx(idx)}
            onMouseLeave={() => setHoveredIdx(null)}
            onClick={() => togglePin(idx)}
          />
        ))}
      </div>

      {activeSeg ? (
        <div className="picto-active-readout" style={{ borderColor: activeSeg.color }}>
          <span className="par-dot" style={{ background: activeSeg.color }} />
          <strong>{activeSeg.label}</strong>
          <span>
            {(activeSeg.share * 100).toFixed(1).replace(".", ",")}%
            {estCount !== undefined &&
              ` · ≈ ${estCount.toLocaleString("it-IT")} ${activeSeg.unitLabel ?? unitWord}`}
          </span>
          {pinnedIdx !== null && (
            <button
              type="button"
              className="par-unpin"
              onClick={() => setPinnedIdx(null)}
              title="Sblocca selezione"
              aria-label="Sblocca selezione"
            >
              ✕
            </button>
          )}
        </div>
      ) : (
        <div className="picto-caption">{totalLabel}</div>
      )}

      <div className="picto-legend">
        {segments.map((s, idx) => {
          const isSelected = activeIdx === idx;
          return (
            <button
              key={idx}
              type="button"
              className={`picto-leg-item ${isSelected ? "active" : ""} ${
                activeIdx !== null && !isSelected ? "dimmed" : ""
              }`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => togglePin(idx)}
            >
              <i style={{ background: s.color }} />
              <span>{s.label}</span>
              <b>{Math.round(s.share * 100)}%</b>
            </button>
          );
        })}
      </div>
    </div>
  );
}
