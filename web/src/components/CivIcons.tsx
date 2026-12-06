import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function baseProps(size = 15, props: IconProps) {
  const { className, style, ...rest } = props;
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.85,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
    className: className ? `civ-svg-icon ${className}` : "civ-svg-icon",
    style,
    ...rest,
  };
}

export function IconStar({ size = 14, ...p }: IconProps) {
  return (
    <svg {...baseProps(size, p)} fill="currentColor" stroke="none">
      <path d="M12 2.4l2.75 5.58 6.16.9-4.46 4.35 1.05 6.13L12 16.46l-5.5 2.9 1.05-6.13-4.46-4.35 6.16-.9L12 2.4z" />
    </svg>
  );
}

export function IconPop({ size = 14, ...p }: IconProps) {
  return (
    <svg {...baseProps(size, p)} color="#d8ccb0">
      <circle cx="9" cy="7.5" r="3.2" />
      <path d="M3.5 19.5a5.5 5.5 0 0 1 11 0" />
      <circle cx="16.5" cy="9" r="2.4" />
      <path d="M16.5 14.5a4.2 4.2 0 0 1 4 4.2" />
    </svg>
  );
}

export function IconFood({ size = 14, ...p }: IconProps) {
  return (
    <svg {...baseProps(size, p)} color="#8ed14b">
      <path d="M12 21V7" />
      <path d="M12 15c-3.5 0-5.5-2-5.5-5 3 0 5.5 1.8 5.5 5z" />
      <path d="M12 12c3.5 0 5.5-2 5.5-5-3 0-5.5 1.8-5.5 5z" />
      <path d="M12 7c-2.2-1.2-3-3.2-2-4.8 1.8.8 2.6 2.5 2 4.8z" />
    </svg>
  );
}

export function IconProd({ size = 14, ...p }: IconProps) {
  return (
    <svg {...baseProps(size, p)} color="#e69148">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

export function IconGold({ size = 14, ...p }: IconProps) {
  return (
    <svg {...baseProps(size, p)} color="#f2c94c">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5v9" />
      <path d="M14.5 9.5a2.5 2.5 0 0 0-5 0c0 1.5 5 1.5 5 3.2a2.5 2.5 0 0 1-5 0" />
    </svg>
  );
}

export function IconScience({ size = 14, ...p }: IconProps) {
  return (
    <svg {...baseProps(size, p)} color="#6ab6ee">
      <path d="M9 3h6" />
      <path d="M10 3v5.5L5.2 17.5A2 2 0 0 0 7 20.4h10a2 2 0 0 0 1.8-2.9L14 8.5V3" />
      <path d="M7.5 15h9" />
    </svg>
  );
}

export function IconCulture({ size = 14, ...p }: IconProps) {
  return (
    <svg {...baseProps(size, p)} color="#bf8ef5">
      <path d="M4 5.5c2.5-1.5 5.5-1.5 8 0v6.5c0 4.2-4 6.5-4 6.5s-4-2.3-4-6.5V5.5z" />
      <path d="M12 8.5c2.5-1.5 5.5-1.5 8 0v5c0 3.8-4 5.8-4 5.8s-2.2-1.1-3.3-3" />
      <circle cx="6.5" cy="9.5" r="0.8" fill="currentColor" stroke="none" />
      <circle cx="9.5" cy="9.5" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconWork({ size = 14, ...p }: IconProps) {
  return (
    <svg {...baseProps(size, p)} color="#d8ccb0">
      <rect x="3.5" y="7.5" width="17" height="12" rx="2" />
      <path d="M8.5 7.5V5.5a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2" />
      <path d="M3.5 12.5h17" />
    </svg>
  );
}

export function IconSearch({ size = 13, ...p }: IconProps) {
  return (
    <svg {...baseProps(size, p)}>
      <circle cx="11" cy="11" r="6.8" />
      <path d="M16.2 16.2l4.2 4.2" />
    </svg>
  );
}

export function IconAdvisors({ size = 14, ...p }: IconProps) {
  return (
    <svg {...baseProps(size, p)}>
      <path d="M3 9.5L12 4l9 5.5H3z" />
      <path d="M6 10v8" />
      <path d="M10 10v8" />
      <path d="M14 10v8" />
      <path d="M18 10v8" />
      <path d="M3.5 19.5h17" />
    </svg>
  );
}

export function IconShare({ size = 14, ...p }: IconProps) {
  return (
    <svg {...baseProps(size, p)}>
      <circle cx="18" cy="5.5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="18.5" r="2.5" />
      <path d="M8.3 10.8l7.4-4.1" />
      <path d="M8.3 13.2l7.4 4.1" />
    </svg>
  );
}

export function IconAlmanac({ size = 14, ...p }: IconProps) {
  return (
    <svg {...baseProps(size, p)}>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v16.5H6.5A2.5 2.5 0 0 0 4 22V5.5z" />
      <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v16.5h5.5A2.5 2.5 0 0 1 20 22V5.5z" />
    </svg>
  );
}

export function IconResources({ size = 13, ...p }: IconProps) {
  return (
    <svg {...baseProps(size, p)} color="#68d2ff">
      <polygon points="12 3 19.5 9.5 12 21 4.5 9.5 12 3" />
      <path d="M4.5 9.5h15" />
      <path d="M9.5 3.5l2.5 6 2.5-6" />
    </svg>
  );
}

export function IconLayers({ size = 13, ...p }: IconProps) {
  return (
    <svg {...baseProps(size, p)} color="#e2c684">
      <polygon points="12 3.5 20.5 8 12 12.5 3.5 8 12 3.5" />
      <path d="M3.5 12.2L12 16.7l8.5-4.5" />
      <path d="M3.5 16.4L12 20.9l8.5-4.5" />
    </svg>
  );
}

export function IconTerrain({ size = 13, ...p }: IconProps) {
  return (
    <svg {...baseProps(size, p)} color="#96cf6e">
      <path d="M3 18.5l5.5-9.5 4 5.5 3.5-4.5 5 8.5H3z" />
    </svg>
  );
}

export function IconAge({ size = 13, ...p }: IconProps) {
  return (
    <svg {...baseProps(size, p)} color="#e2c684">
      <path d="M7 3.5h10" />
      <path d="M7 20.5h10" />
      <path d="M8.5 3.5c0 4.5 3.5 6.5 3.5 8.5s-3.5 4-3.5 8.5" />
      <path d="M15.5 3.5c0 4.5-3.5 6.5-3.5 8.5s3.5 4 3.5 8.5" />
    </svg>
  );
}

export function IconLenses({ size = 13, ...p }: IconProps) {
  return (
    <svg {...baseProps(size, p)} color="#f2c94c">
      <polygon points="12 3.5 19.5 7.8 19.5 16.2 12 20.5 4.5 16.2 4.5 7.8 12 3.5" />
      <circle cx="12" cy="12" r="2.6" />
    </svg>
  );
}

export function IconScroll({ size = 13, ...p }: IconProps) {
  return (
    <svg {...baseProps(size, p)} color="#e8c87a">
      <path d="M18 4H8a3 3 0 0 0-3 3v10a3 3 0 0 1-3 3h11a3 3 0 0 0 3-3V7a3 3 0 0 1 3-3z" />
      <path d="M9 9h4" />
      <path d="M9 13h4" />
    </svg>
  );
}
