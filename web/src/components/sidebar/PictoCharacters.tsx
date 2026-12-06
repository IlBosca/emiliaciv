import type { ReactNode } from "react";

export type PictoRole =
  | "manufacturing"
  | "tech"
  | "finance"
  | "commerce"
  | "construction"
  | "health_culture"
  | "agriculture"
  | "under18"
  | "age18_34"
  | "age35_64"
  | "over65"
  | "edu_primary"
  | "edu_middle"
  | "edu_high"
  | "edu_degree"
  | "citizen_it"
  | "citizen_foreign"
  | "generic";

export function inferPictoRole(label: string): PictoRole {
  const s = label.toLowerCase();
  if (s.includes("manifattura") || s.includes("industria")) return "manufacturing";
  if (s.includes("conoscenza") || s.includes("ict") || s.includes("servizi avanzati")) return "tech";
  if (s.includes("finanza") || s.includes("imprese")) return "finance";
  if (s.includes("commercio") || s.includes("tur")) return "commerce";
  if (s.includes("costruzioni") || s.includes("energia")) return "construction";
  if (s.includes("sanit") || s.includes("cultura") || s.includes("pa,")) return "health_culture";
  if (s.includes("agricoltura")) return "agriculture";

  if (s.includes("sotto i 18")) return "under18";
  if (s.includes("18") && s.includes("34")) return "age18_34";
  if (s.includes("35") && s.includes("64")) return "age35_64";
  if (s.includes("65+")) return "over65";

  if (s.includes("elementare")) return "edu_primary";
  if (s.includes("media")) return "edu_middle";
  if (s.includes("diploma")) return "edu_high";
  if (s.includes("laurea")) return "edu_degree";

  if (s.includes("italiani")) return "citizen_it";
  if (s.includes("stranieri")) return "citizen_foreign";
  return "generic";
}

const SKIN = "#f0d2b0";
const PANTS = "#212e3f";
const SHOES = "#121a24";
const HAIR_TONES = ["#3b291c", "#6a4728", "#c89748", "#241e1a"];

function BaseBody({
  color,
  variant,
  hair,
  skirt = false,
  shirtCol,
  overalls = false,
  labCoat = false,
  childScale = false,
  leftArm,
  rightArm,
  headExtra,
  torsoExtra,
  prop,
}: {
  color: string;
  variant: number;
  hair?: string;
  skirt?: boolean;
  shirtCol?: string;
  overalls?: boolean;
  labCoat?: boolean;
  childScale?: boolean;
  leftArm?: ReactNode;
  rightArm?: ReactNode;
  headExtra?: ReactNode;
  torsoExtra?: ReactNode;
  prop?: ReactNode;
}) {
  const hairCol = hair ?? HAIR_TONES[variant % HAIR_TONES.length];
  const body = (
    <>
      {/* Ombra a terra leggera */}
      <ellipse cx="11" cy="30.6" rx="5.6" ry="1.1" fill="rgba(0,0,0,0.28)" />

      {/* Gambe / gonna / scarpe */}
      {skirt ? (
        <>
          <path d="M6.4 18.8 L15.6 18.8 L17.0 24.4 L5.0 24.4 Z" fill={color} opacity="0.92" />
          <rect x="7.5" y="24.0" width="2.5" height="5.5" rx="1.1" fill={SKIN} />
          <rect x="12.0" y="24.0" width="2.5" height="5.5" rx="1.1" fill={SKIN} />
          <rect x="7.0" y="28.6" width="3.3" height="1.9" rx="0.9" fill={SHOES} />
          <rect x="11.7" y="28.6" width="3.3" height="1.9" rx="0.9" fill={SHOES} />
        </>
      ) : (
        <>
          <rect x="7.2" y="19.2" width="3.1" height="9.8" rx="1.2" fill={overalls ? color : PANTS} />
          <rect x="11.7" y="19.2" width="3.1" height="9.8" rx="1.2" fill={overalls ? color : PANTS} />
          <rect x="6.7" y="28.4" width="3.6" height="2.0" rx="0.9" fill={SHOES} />
          <rect x="11.7" y="28.4" width="3.6" height="2.0" rx="0.9" fill={SHOES} />
        </>
      )}

      {/* Braccio sinistro (default o custom) */}
      {leftArm ?? (
        <>
          <rect x="4.0" y="12.6" width="2.5" height="7.4" rx="1.2" fill={labCoat ? "#eef3f8" : color} />
          <circle cx="5.25" cy="20.4" r="1.25" fill={SKIN} />
        </>
      )}

      {/* Busto */}
      {shirtCol && (
        <rect x="6.5" y="12.2" width="9.0" height="8.2" rx="2.0" fill={shirtCol} />
      )}
      {overalls ? (
        <>
          <rect x="6.6" y="14.2" width="8.8" height="6.4" rx="1.4" fill={color} />
          <rect x="7.4" y="12.0" width="1.6" height="3.2" fill={color} />
          <rect x="13.0" y="12.0" width="1.6" height="3.2" fill={color} />
          <rect x="8.8" y="15.8" width="4.4" height="2.2" rx="0.5" fill="rgba(255,255,255,0.22)" />
        </>
      ) : labCoat ? (
        <>
          <rect x="6.3" y="12.0" width="9.4" height="10.4" rx="2.0" fill="#eef4fa" />
          <path d="M9.0 12.0 L11.0 15.6 L13.0 12.0 Z" fill={color} />
        </>
      ) : (
        <rect x="6.5" y="12.2" width="9.0" height="8.4" rx="2.0" fill={color} />
      )}
      {torsoExtra}

      {/* Braccio destro (default o custom) */}
      {rightArm ?? (
        <>
          <rect x="15.5" y="12.6" width="2.5" height="7.4" rx="1.2" fill={labCoat ? "#eef3f8" : color} />
          <circle cx="16.75" cy="20.4" r="1.25" fill={SKIN} />
        </>
      )}

      {/* Testa + capelli base */}
      <circle cx="11" cy="7.6" r="3.7" fill={SKIN} />
      <path d="M7.3 7.2 C7.3 4.2, 14.7 4.2, 14.7 7.2 C13.5 5.8, 8.5 5.8, 7.3 7.2 Z" fill={hairCol} />
      {headExtra}

      {/* Attrezzo / oggetto di ruolo in primo piano */}
      {prop}
    </>
  );

  if (childScale) {
    return <g transform="translate(1.5, 4.2) scale(0.86)">{body}</g>;
  }
  return body;
}

export function PictoCharacterSvg({
  role,
  color,
  variant = 0,
}: {
  role: PictoRole;
  color: string;
  variant?: number;
}) {
  const renderRole = (): ReactNode => {
    switch (role) {
      case "manufacturing": {
        const v = variant % 3;
        if (v === 0) {
          // Operaio in salopette con berretto da officina e chiave inglese alzata
          return (
            <BaseBody
              color={color}
              variant={variant}
              overalls
              shirtCol="#cfd9e3"
              rightArm={
                <>
                  <path d="M15.4 13.0 L18.2 9.2" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
                  <circle cx="18.3" cy="9.0" r="1.25" fill={SKIN} />
                </>
              }
              headExtra={
                <>
                  <path d="M7.2 6.0 C7.5 3.4, 14.5 3.4, 14.8 6.0 Z" fill={color} />
                  <rect x="10.8" y="5.1" width="5.2" height="1.4" rx="0.7" fill={color} />
                </>
              }
              prop={
                <g transform="translate(18.5, 8.5) rotate(-25)">
                  <rect x="-0.9" y="-5.8" width="1.8" height="7.4" rx="0.8" fill="#dce6f2" />
                  <path d="M-2.2 -6.8 A2.3 2.3 0 1 1 2.2 -6.8 L1.1 -5.2 L-1.1 -5.2 Z" fill="#dce6f2" />
                </g>
              }
            />
          );
        }
        if (v === 1) {
          // Operaia con coda di cavallo, tuta da lavoro e cacciavite/chiave laterale
          return (
            <BaseBody
              color={color}
              variant={variant}
              overalls
              shirtCol="#e5ecf3"
              headExtra={
                <>
                  <circle cx="6.3" cy="7.4" r="1.7" fill="#593a22" />
                  <path d="M7.3 6.8 C7.7 4.2, 14.3 4.2, 14.7 6.8" fill="#593a22" />
                </>
              }
              leftArm={
                <>
                  <path d="M6.4 13.2 L3.4 16.4" stroke="#e5ecf3" strokeWidth="2.3" strokeLinecap="round" />
                  <circle cx="3.3" cy="16.6" r="1.25" fill={SKIN} />
                </>
              }
              prop={
                <g transform="translate(3.0, 16.5) rotate(22)">
                  <rect x="-0.8" y="-6.0" width="1.6" height="6.8" rx="0.6" fill="#dce6f2" />
                  <circle cx="0" cy="-6.2" r="2.0" fill="none" stroke="#dce6f2" strokeWidth="1.3" />
                </g>
              }
            />
          );
        }
        // Meccanico con occhiali protettivi sulla fronte e ingranaggio
        return (
          <BaseBody
            color={color}
            variant={variant}
            torsoExtra={<rect x="6.5" y="16.2" width="9.0" height="1.4" fill="#182230" />}
            headExtra={
              <>
                <rect x="7.5" y="4.8" width="7.0" height="1.9" rx="0.8" fill="#8fd8ff" stroke="#223244" strokeWidth="0.7" />
                <line x1="11" y1="4.8" x2="11" y2="6.7" stroke="#223244" strokeWidth="0.7" />
              </>
            }
            rightArm={
              <>
                <path d="M15.4 13.2 L18.0 15.8" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
                <circle cx="18.1" cy="16.0" r="1.2" fill={SKIN} />
              </>
            }
            prop={
              <g transform="translate(18.6, 14.8)">
                <circle cx="0" cy="0" r="2.5" fill="#dce6f2" />
                <circle cx="0" cy="0" r="1.0" fill="#182230" />
              </g>
            }
          />
        );
      }

      case "tech": {
        const v = variant % 2;
        if (v === 0) {
          // Developer con cuffie e laptop aperto
          return (
            <BaseBody
              color={color}
              variant={variant}
              headExtra={
                <>
                  <path d="M7.0 7.6 A4.2 4.2 0 0 1 15.0 7.6" fill="none" stroke="#dce6f2" strokeWidth="1.2" />
                  <rect x="6.2" y="6.4" width="1.6" height="3.0" rx="0.8" fill="#dce6f2" />
                  <rect x="14.2" y="6.4" width="1.6" height="3.0" rx="0.8" fill="#dce6f2" />
                </>
              }
              rightArm={
                <>
                  <path d="M15.4 13.2 L16.2 17.2" stroke={color} strokeWidth="2.3" strokeLinecap="round" />
                  <circle cx="16.2" cy="17.4" r="1.15" fill={SKIN} />
                </>
              }
              prop={
                <g transform="translate(12.2, 14.8)">
                  <polygon points="1,0 7.8,-1.2 6.8,3.6 0,4.5" fill="#9fe6ff" stroke="#18283a" strokeWidth="0.7" />
                  <polygon points="0,4.5 6.8,3.6 8.2,4.8 1.2,5.6" fill="#dce6f2" />
                </g>
              }
            />
          );
        }
        // Ricercatrice con occhiali e tablet
        return (
          <BaseBody
            color={color}
            variant={variant}
            skirt
            headExtra={
              <>
                <circle cx="9.4" cy="8.0" r="1.15" fill="none" stroke="#1f2c3c" strokeWidth="0.75" />
                <circle cx="12.6" cy="8.0" r="1.15" fill="none" stroke="#1f2c3c" strokeWidth="0.75" />
                <line x1="10.55" y1="8.0" x2="11.45" y2="8.0" stroke="#1f2c3c" strokeWidth="0.7" />
              </>
            }
            prop={<rect x="14.5" y="13.5" width="4.8" height="6.2" rx="0.8" fill="#bfefff" stroke="#1e2d3f" strokeWidth="0.8" />}
          />
        );
      }

      case "finance": {
        const v = variant % 2;
        if (v === 0) {
          // Manager in giacca con cravatta e valigetta 24h
          return (
            <BaseBody
              color={color}
              variant={variant}
              torsoExtra={
                <>
                  <polygon points="9.6,12.2 12.4,12.2 11.0,15.8" fill="#f7f4ec" />
                  <polygon points="10.6,12.8 11.4,12.8 11.0,17.2" fill="#2a3548" />
                </>
              }
              prop={
                <g transform="translate(15.2, 19.6)">
                  <rect x="0" y="1.0" width="5.6" height="4.4" rx="0.8" fill="#3a2a1c" stroke="#f7e8b8" strokeWidth="0.6" />
                  <path d="M1.6 1.0 L1.6 0 L4.0 0 L4.0 1.0" fill="none" stroke="#f7e8b8" strokeWidth="0.8" />
                </g>
              }
            />
          );
        }
        // Consulente donna con tailleur e cartella/documento
        return (
          <BaseBody
            color={color}
            variant={variant}
            skirt
            hair="#6a4728"
            headExtra={<path d="M6.9 7.2 Q6.6 11.2 7.8 11.8 M15.1 7.2 Q15.4 11.2 14.2 11.8" stroke="#6a4728" strokeWidth="1.6" fill="none" />}
            torsoExtra={<polygon points="9.7,12.2 12.3,12.2 11.0,15.4" fill="#fff7e2" />}
            prop={<rect x="2.2" y="15.0" width="4.4" height="5.5" rx="0.6" fill="#f7e8b8" stroke="#2c2418" strokeWidth="0.7" />}
          />
        );
      }

      case "commerce": {
        const v = variant % 3;
        if (v === 0) {
          // Chef / ristorazione con cappello bianco da cuoco e vassoio
          return (
            <BaseBody
              color={color}
              variant={variant}
              torsoExtra={<rect x="7.8" y="14.5" width="6.4" height="6.2" rx="0.8" fill="#ffffff" opacity="0.85" />}
              headExtra={
                <path
                  d="M7.4 5.4 C6.4 3.2, 8.8 1.4, 11.0 2.0 C13.2 1.4, 15.6 3.2, 14.6 5.4 Z"
                  fill="#ffffff"
                  stroke="#382520"
                  strokeWidth="0.6"
                />
              }
              rightArm={
                <>
                  <path d="M15.4 13.0 L18.2 14.4" stroke={color} strokeWidth="2.3" strokeLinecap="round" />
                  <circle cx="18.4" cy="14.5" r="1.15" fill={SKIN} />
                </>
              }
              prop={
                <g transform="translate(15.2, 12.0)">
                  <ellipse cx="3.2" cy="1.5" rx="3.4" ry="1.0" fill="#e6edf5" />
                  <path d="M1.2 1.4 A2.0 2.0 0 0 1 5.2 1.4 Z" fill="#f7e8b8" />
                </g>
              }
            />
          );
        }
        if (v === 1) {
          // Commerciante con borsa shopping
          return (
            <BaseBody
              color={color}
              variant={variant}
              skirt
              prop={
                <g transform="translate(15.2, 18.6)">
                  <rect x="0" y="1.4" width="5.0" height="5.2" rx="0.8" fill="#f7e8b8" stroke="#362418" strokeWidth="0.7" />
                  <path d="M1.3 1.4 A1.2 1.2 0 0 1 3.7 1.4" fill="none" stroke="#362418" strokeWidth="0.9" />
                </g>
              }
            />
          );
        }
        // Turismo / accoglienza con trolley
        return (
          <BaseBody
            color={color}
            variant={variant}
            headExtra={
              <>
                <path d="M7.4 5.8 C7.8 3.6, 14.2 3.6, 14.6 5.8 Z" fill={color} />
                <rect x="10.4" y="5.0" width="4.8" height="1.2" rx="0.6" fill="#fff5dc" />
              </>
            }
            prop={
              <g transform="translate(16.0, 20.6)">
                <line x1="2.2" y1="-3.5" x2="2.2" y2="0.5" stroke="#dce6f2" strokeWidth="1.0" />
                <rect x="0" y="0.5" width="4.4" height="6.8" rx="0.9" fill="#f5d491" stroke="#2a2216" strokeWidth="0.7" />
                <circle cx="1.0" cy="7.8" r="0.8" fill="#18222e" />
                <circle cx="3.4" cy="7.8" r="0.8" fill="#18222e" />
              </g>
            }
          />
        );
      }

      case "construction": {
        const v = variant % 2;
        if (v === 0) {
          // Operaio edile con casco giallo e martello
          return (
            <BaseBody
              color={color}
              variant={variant}
              torsoExtra={<rect x="6.5" y="15.2" width="9.0" height="1.6" fill="#f6e05e" />}
              headExtra={
                <>
                  <path d="M7.0 6.2 C7.3 2.8, 14.7 2.8, 15.0 6.2 Z" fill="#f6d13c" stroke="#3a2c10" strokeWidth="0.6" />
                  <rect x="6.3" y="5.6" width="9.4" height="1.2" rx="0.6" fill="#f6d13c" />
                </>
              }
              rightArm={
                <>
                  <path d="M15.4 13.0 L18.0 10.0" stroke={color} strokeWidth="2.3" strokeLinecap="round" />
                  <circle cx="18.1" cy="9.8" r="1.2" fill={SKIN} />
                </>
              }
              prop={
                <g transform="translate(18.2, 9.2) rotate(-20)">
                  <rect x="-0.7" y="-5.2" width="1.4" height="6.6" fill="#8b5a2b" />
                  <rect x="-2.4" y="-6.2" width="4.8" height="2.0" rx="0.5" fill="#dce6f2" />
                </g>
              }
            />
          );
        }
        // Tecnico energia / impianti con casco bianco e rotolo progetti
        return (
          <BaseBody
            color={color}
            variant={variant}
            torsoExtra={<rect x="6.5" y="15.2" width="9.0" height="1.4" fill="#dce6f2" />}
            headExtra={
              <>
                <path d="M7.0 6.2 C7.3 2.8, 14.7 2.8, 15.0 6.2 Z" fill="#eef4fa" stroke="#223040" strokeWidth="0.6" />
                <rect x="6.3" y="5.6" width="9.4" height="1.2" rx="0.6" fill="#eef4fa" />
              </>
            }
            prop={
              <polygon
                points="17.5,11.5 15.2,16.2 17.2,16.2 16.4,20.5 19.8,15.2 17.7,15.2"
                fill="#ffe566"
                stroke="#2e240c"
                strokeWidth="0.6"
              />
            }
          />
        );
      }

      case "health_culture": {
        const v = variant % 2;
        if (v === 0) {
          // Medico / sanità con camice bianco, risvolti colorati e stetoscopio
          return (
            <BaseBody
              color={color}
              variant={variant}
              labCoat
              torsoExtra={
                <>
                  <path d="M8.6 12.2 C8.4 16.0, 13.6 16.0, 13.4 12.2" fill="none" stroke="#2c3e52" strokeWidth="1.0" />
                  <circle cx="11.0" cy="16.4" r="1.0" fill={color} />
                </>
              }
              prop={
                <g transform="translate(15.6, 16.2)">
                  <rect x="0" y="0" width="4.4" height="4.4" rx="0.8" fill="#ffffff" stroke={color} strokeWidth="0.8" />
                  <path d="M2.2 1.0 V3.4 M1.0 2.2 H3.4" stroke={color} strokeWidth="1.1" />
                </g>
              }
            />
          );
        }
        // Cultura / istruzione con libro aperto
        return (
          <BaseBody
            color={color}
            variant={variant}
            skirt
            prop={
              <g transform="translate(14.5, 14.6)">
                <path d="M0 1.0 L2.6 0 L5.2 1.0 L5.2 5.4 L2.6 4.4 L0 5.4 Z" fill="#fff8e6" stroke="#2c2418" strokeWidth="0.7" />
                <line x1="2.6" y1="0" x2="2.6" y2="4.4" stroke="#8a7452" strokeWidth="0.7" />
              </g>
            }
          />
        );
      }

      case "agriculture": {
        const v = variant % 2;
        if (v === 0) {
          // Agricoltore con cappello di paglia e forcone
          return (
            <BaseBody
              color={color}
              variant={variant}
              overalls
              shirtCol="#e6d6aa"
              headExtra={
                <>
                  <path d="M7.6 5.2 C8.0 2.5, 14.0 2.5, 14.4 5.2 Z" fill="#e6c35a" stroke="#5c4514" strokeWidth="0.6" />
                  <ellipse cx="11" cy="5.4" rx="5.8" ry="1.2" fill="#eed06b" stroke="#5c4514" strokeWidth="0.6" />
                </>
              }
              prop={
                <g transform="translate(17.8, 16.2)">
                  <line x1="0" y1="-9.5" x2="0" y2="11.5" stroke="#8a5d2e" strokeWidth="1.2" />
                  <path d="M-1.8 -12.5 L-1.8 -9.0 L1.8 -9.0 L1.8 -12.5 M0 -12.8 L0 -9.0" fill="none" stroke="#dce6f2" strokeWidth="1.0" />
                </g>
              }
            />
          );
        }
        // Agricoltrice con cappello di paglia e cesta/spiga
        return (
          <BaseBody
            color={color}
            variant={variant}
            skirt
            headExtra={
              <>
                <path d="M7.6 5.2 C8.0 2.5, 14.0 2.5, 14.4 5.2 Z" fill="#e6c35a" stroke="#5c4514" strokeWidth="0.6" />
                <ellipse cx="11" cy="5.4" rx="5.6" ry="1.2" fill="#eed06b" stroke="#5c4514" strokeWidth="0.6" />
              </>
            }
            prop={
              <g transform="translate(16.8, 17.0)">
                <line x1="0" y1="-6.5" x2="0" y2="4.5" stroke="#f2d66b" strokeWidth="1.1" />
                <ellipse cx="-1.1" cy="-4.5" rx="0.9" ry="1.6" transform="rotate(-25 -1.1 -4.5)" fill="#f2d66b" />
                <ellipse cx="1.1" cy="-3.5" rx="0.9" ry="1.6" transform="rotate(25 1.1 -3.5)" fill="#f2d66b" />
              </g>
            }
          />
        );
      }

      case "under18": {
        const v = variant % 2;
        return (
          <BaseBody
            color={color}
            variant={variant}
            childScale
            skirt={v === 1}
            headExtra={
              v === 0 ? (
                <>
                  <path d="M7.4 5.8 C7.8 3.6, 14.2 3.6, 14.6 5.8 Z" fill={color} />
                  <rect x="10.8" y="5.0" width="4.6" height="1.2" rx="0.6" fill="#ffffff" opacity="0.8" />
                </>
              ) : (
                <>
                  <circle cx="6.5" cy="7.2" r="1.5" fill="#5b3a22" />
                  <circle cx="15.5" cy="7.2" r="1.5" fill="#5b3a22" />
                </>
              )
            }
            prop={
              <rect x="15.0" y="13.2" width="3.6" height="5.4" rx="1.2" fill="#f7e8b8" stroke="#223040" strokeWidth="0.7" />
            }
          />
        );
      }

      case "age18_34": {
        const v = variant % 2;
        return (
          <BaseBody
            color={color}
            variant={variant}
            skirt={v === 1}
            headExtra={
              v === 0 ? (
                <path d="M7.0 7.6 A4.2 4.2 0 0 1 15.0 7.6" fill="none" stroke="#eef4fa" strokeWidth="1.1" />
              ) : (
                <path d="M7.0 7.2 Q6.6 11.2 7.8 11.8 M15.0 7.2 Q15.4 11.2 14.2 11.8" stroke="#4a301e" strokeWidth="1.6" fill="none" />
              )
            }
            prop={
              v === 0 ? (
                <rect x="15.0" y="13.5" width="3.2" height="5.4" rx="1.0" fill="#2c3e52" stroke="#dce6f2" strokeWidth="0.6" />
              ) : (
                <rect x="15.2" y="18.2" width="4.2" height="4.2" rx="0.9" fill="#e6c896" stroke="#2e2214" strokeWidth="0.6" />
              )
            }
          />
        );
      }

      case "age35_64": {
        const v = variant % 2;
        return (
          <BaseBody
            color={color}
            variant={variant}
            skirt={v === 1}
            torsoExtra={
              <polygon points="9.6,12.2 12.4,12.2 11.0,15.5" fill="#eef4fa" opacity="0.85" />
            }
            prop={
              v === 0 ? (
                <rect x="15.2" y="19.8" width="4.8" height="3.8" rx="0.7" fill="#3a2a1c" stroke="#d8ccb0" strokeWidth="0.6" />
              ) : undefined
            }
          />
        );
      }

      case "over65": {
        const v = variant % 2;
        return (
          <BaseBody
            color={color}
            variant={variant}
            hair="#d4dce4"
            skirt={v === 1}
            headExtra={
              v === 0 ? (
                <>
                  <circle cx="9.5" cy="8.1" r="1.05" fill="none" stroke="#2c3a4c" strokeWidth="0.65" />
                  <circle cx="12.5" cy="8.1" r="1.05" fill="none" stroke="#2c3a4c" strokeWidth="0.65" />
                </>
              ) : (
                <circle cx="11" cy="3.6" r="1.8" fill="#d4dce4" />
              )
            }
            prop={
              <g transform="translate(17.5, 19.8)">
                <path d="M0 0 A1.4 1.4 0 0 1 2.6 0" fill="none" stroke="#a67c4e" strokeWidth="1.3" strokeLinecap="round" />
                <line x1="0" y1="0" x2="0" y2="10.4" stroke="#a67c4e" strokeWidth="1.3" strokeLinecap="round" />
              </g>
            }
          />
        );
      }

      case "edu_primary":
        return (
          <BaseBody
            color={color}
            variant={variant}
            childScale={variant % 2 === 1}
            prop={<rect x="15.4" y="15.4" width="3.8" height="4.8" rx="0.6" fill="#efe6cf" stroke="#362c1e" strokeWidth="0.6" />}
          />
        );

      case "edu_middle":
        return (
          <BaseBody
            color={color}
            variant={variant}
            skirt={variant % 2 === 1}
            prop={<rect x="15.0" y="14.2" width="4.2" height="5.4" rx="0.9" fill="#5fa8e0" stroke="#18283a" strokeWidth="0.6" />}
          />
        );

      case "edu_high":
        return (
          <BaseBody
            color={color}
            variant={variant}
            skirt={variant % 2 === 1}
            prop={
              <g transform="translate(15.2, 14.5)">
                <rect x="0" y="0" width="4.4" height="5.6" rx="0.6" fill="#f7e8b8" stroke="#2a2418" strokeWidth="0.7" />
                <line x1="0.8" y1="1.6" x2="3.6" y2="1.6" stroke="#2a2418" strokeWidth="0.6" />
                <line x1="0.8" y1="3.0" x2="3.6" y2="3.0" stroke="#2a2418" strokeWidth="0.6" />
              </g>
            }
          />
        );

      case "edu_degree":
        // Laureato con tocco universitario quadrato, nappina oro e pergamena
        return (
          <BaseBody
            color={color}
            variant={variant}
            skirt={variant % 2 === 1}
            torsoExtra={<polygon points="9.6,12.2 12.4,12.2 11.0,16.2" fill="#fff7e2" />}
            headExtra={
              <>
                <polygon points="11.0,1.4 16.6,3.4 11.0,5.2 5.4,3.4" fill="#182230" stroke="#f2c94c" strokeWidth="0.55" />
                <rect x="8.2" y="4.2" width="5.6" height="1.5" fill="#182230" />
                <line x1="15.6" y1="3.6" x2="15.6" y2="7.0" stroke="#f2c94c" strokeWidth="0.9" />
              </>
            }
            prop={
              <g transform="translate(16.4, 15.2) rotate(18)">
                <rect x="-1.2" y="-3.2" width="2.4" height="6.8" rx="0.9" fill="#fff5dc" stroke="#362818" strokeWidth="0.5" />
                <rect x="-1.3" y="-0.3" width="2.6" height="1.0" fill="#d9483b" />
              </g>
            }
          />
        );

      case "citizen_it":
        return (
          <BaseBody
            color={color}
            variant={variant}
            skirt={variant % 2 === 1}
            torsoExtra={
              <g transform="translate(8.8, 14.0)">
                <rect x="0" y="0" width="1.4" height="2.4" fill="#44b856" />
                <rect x="1.4" y="0" width="1.4" height="2.4" fill="#ffffff" />
                <rect x="2.8" y="0" width="1.4" height="2.4" fill="#e05248" />
              </g>
            }
          />
        );

      case "citizen_foreign":
        return (
          <BaseBody
            color={color}
            variant={variant}
            skirt={variant % 2 === 1}
            prop={
              <g transform="translate(17.6, 17.6)">
                <circle cx="0" cy="0" r="2.6" fill="#3a8fd4" stroke="#f7e8b8" strokeWidth="0.6" />
                <ellipse cx="0" cy="0" rx="1.2" ry="2.5" fill="none" stroke="#f7e8b8" strokeWidth="0.5" />
                <line x1="-2.5" y1="0" x2="2.5" y2="0" stroke="#f7e8b8" strokeWidth="0.5" />
              </g>
            }
          />
        );

      default:
        return <BaseBody color={color} variant={variant} />;
    }
  };

  return (
    <svg
      width="17"
      height="25"
      viewBox="0 0 22 32"
      aria-hidden="true"
      className="picto-person-svg"
    >
      {renderRole()}
    </svg>
  );
}
