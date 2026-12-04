import { useEffect, useState } from "react";
import type { ComuneRow } from "../civTypes";
import { CivTip } from "./CivTooltip";

// Colori araldici provinciali per il drappo del Gonfalone
const PROV_HERALDRY: Record<
  string,
  { c1: string; c2: string; label: string }
> = {
  BO: { c1: "#9e2424", c2: "#1e3b6e", label: "Bologna (rosso e blu)" },
  PR: { c1: "#d4a72c", c2: "#1e3b6e", label: "Parma (oro e blu)" },
  MO: { c1: "#d4a72c", c2: "#1d427d", label: "Modena (oro e blu)" },
  RE: { c1: "#d8d4c8", c2: "#a82424", label: "Reggio Emilia (bianco e rosso)" },
  FE: { c1: "#1a1c22", c2: "#e4dfd2", label: "Ferrara (nero e argento)" },
  RA: { c1: "#a82424", c2: "#d4a72c", label: "Ravenna (rosso e oro)" },
  RN: { c1: "#a82424", c2: "#e6e0d4", label: "Rimini (rosso e argento)" },
  FC: { c1: "#d4a72c", c2: "#9e2424", label: "Forlì-Cesena (oro e rosso)" },
  PC: { c1: "#a82424", c2: "#e6e0d4", label: "Piacenza (rosso e argento)" },
};

export function Gonfalone({
  comune,
  badgeText,
  badgeBg,
}: {
  comune: ComuneRow;
  badgeText?: string;
  badgeBg?: string;
}) {
  const [imgFailed, setImgFailed] = useState<boolean>(false);

  useEffect(() => {
    setImgFailed(false);
  }, [comune.code, comune.coatUrl]);

  const colors = PROV_HERALDRY[comune.sigla] ?? {
    c1: "#9e2424",
    c2: "#1e3b6e",
    label: "Emilia-Romagna",
  };
  const hasRealCoat = Boolean(comune.coatUrl) && !imgFailed;

  const tipTitle = hasRealCoat
    ? `Stemma ufficiale · ${comune.name}`
    : `Stemma araldico · ${comune.name}`;
  const tipBadge = hasRealCoat ? "Wikipedia / Commons" : "Araldica Civ";
  const tipBody = hasRealCoat
    ? `Stemma ufficiale del Comune di ${comune.name} (${comune.sigla}) da Wikipedia / Wikimedia Commons.`
    : `Scudo araldico civico di ${comune.name} (${comune.sigla}) con i colori della provincia di ${colors.label}.`;

  return (
    <CivTip title={tipTitle} badge={tipBadge} body={tipBody} inline>
      <div className="civ-stemma-wrap">
        <div className="civ-stemma-frame">
          {hasRealCoat ? (
            <img
              className="civ-stemma-img"
              src={comune.coatUrl!}
              alt={`Stemma di ${comune.name}`}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
            />
          ) : (
            <svg viewBox="0 0 36 42" className="gf-fallback-shield">
              {/* Corona turrita */}
              <path
                d="M9 9 L9 4 L13 4 L13 6.5 L16 6.5 L16 3.5 L20 3.5 L20 6.5 L23 6.5 L23 4 L27 4 L27 9 Z"
                fill="#f2c94c"
                stroke="#2a1e0a"
                strokeWidth="0.9"
              />
              {/* Scudo sannitico */}
              <path
                d="M6 10 L30 10 L30 24 C30 32 18 39 18 39 C18 39 6 32 6 24 Z"
                fill="#152232"
                stroke="#f2c94c"
                strokeWidth="1.6"
              />
              <path
                d="M8 12 L18 12 L18 36 C12 32 8 27 8 23 Z"
                fill={colors.c1}
                opacity="0.85"
              />
              <path
                d="M18 12 L28 12 L28 23 C28 27 24 32 18 36 Z"
                fill={colors.c2}
                opacity="0.85"
              />
              <text
                x="18"
                y="25"
                textAnchor="middle"
                fill="#fff5dc"
                fontSize="8.5"
                fontWeight="700"
                fontFamily="Cinzel, serif"
              >
                {comune.sigla}
              </text>
            </svg>
          )}
        </div>
        {badgeText && (
          <div
            className="civ-stemma-pop-pill"
            style={{ background: badgeBg ?? "#8c7a5b" }}
          >
            {badgeText}
          </div>
        )}
      </div>
    </CivTip>
  );
}
