import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

interface CivTipProps {
  title?: string;
  body: string;
  badge?: string;
  children: ReactNode;
  className?: string;
  inline?: boolean;
}

/**
 * Tooltip a scomparsa in stile Civilization, renderizzato via Portal
 * con posizionamento fixed clamped al viewport (non viene mai tagliato dai pannelli scrollabili).
 */
export function CivTip({
  title,
  body,
  badge,
  children,
  className = "",
  inline = false,
}: CivTipProps) {
  const triggerRef = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<{
    left: number;
    top: number;
    above: boolean;
  } | null>(null);

  const updatePos = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const tipW = 264;
    const left = Math.max(
      10,
      Math.min(window.innerWidth - tipW - 10, rect.left + rect.width * 0.5 - tipW * 0.5)
    );
    const above = rect.top > 130;
    const top = above ? rect.top - 8 : rect.bottom + 8;
    setPos({ left, top, above });
  }, []);

  const hide = useCallback(() => setPos(null), []);

  useEffect(() => {
    if (!pos) return;
    const onScroll = () => setPos(null);
    window.addEventListener("scroll", onScroll, true);
    return () => window.removeEventListener("scroll", onScroll, true);
  }, [pos]);

  return (
    <span
      ref={triggerRef}
      className={`civ-tip-trigger ${inline ? "inline" : ""} ${className}`}
      onMouseEnter={updatePos}
      onMouseLeave={hide}
    >
      {children}
      {pos &&
        createPortal(
          <div
            className={`civ-ui-tooltip ${pos.above ? "above" : "below"}`}
            style={{ left: pos.left, top: pos.top }}
          >
            {(title || badge) && (
              <div className="cut-head">
                {title && <span className="cut-title">{title}</span>}
                {badge && <span className="cut-badge">{badge}</span>}
              </div>
            )}
            <div className="cut-body">{body}</div>
          </div>,
          document.body
        )}
    </span>
  );
}
