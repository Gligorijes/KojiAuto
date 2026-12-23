import type { CSSProperties } from "react";

/**
 * Original, license-free vector illustration of a car in side profile.
 * It is deliberately stylised (not a photo of a specific real vehicle) so the
 * app can show images for every model without copying copyrighted photos.
 * The silhouette depends on the body type; colours are picked deterministically
 * from the make + model name.
 */

const PALETTES = [
  { body: "#2f6b57", dark: "#1c4739", bg: "#e4ede8", accent: "#f3c9a9", glass: "#d7e5e8" },
  { body: "#d65a2a", dark: "#9d3f1a", bg: "#f5e5da", accent: "#f1c8a8", glass: "#e3e7e4" },
  { body: "#3d5a80", dark: "#293f5e", bg: "#e5ebf2", accent: "#bfd3e8", glass: "#d9e3ec" },
  { body: "#b58b2a", dark: "#82621b", bg: "#f2ecde", accent: "#e6d3a7", glass: "#e1e6e4" },
  { body: "#8c2f39", dark: "#621f28", bg: "#f1e2e2", accent: "#e6c1c4", glass: "#e3e2e8" },
  { body: "#4a4e69", dark: "#2f3247", bg: "#eae9f0", accent: "#cdd0e0", glass: "#dde1ea" },
] as const;

type CarShape = {
  lowerBody: string;
  cabin: string;
  windows: string[];
  wheelFrontX: number;
  wheelRearX: number;
  wheelY: number;
  wheelRadius: number;
  lightY: number;
  railY?: number;
  mirrorX: number;
  mirrorY: number;
};

const SHAPES: Record<string, CarShape> = {
  hatchback: {
    lowerBody:
      "M64 238 L64 212 Q78 194 122 186 L516 176 Q558 184 574 208 L578 236 Q578 248 560 248 L82 248 Q64 248 64 238 Z",
    cabin: "M128 190 L186 134 Q204 118 234 116 L394 116 Q430 118 458 140 L514 184 L514 194 L128 194 Z",
    windows: [
      "M172 180 L206 138 Q218 128 238 126 L322 126 L322 180 Z",
      "M338 126 L390 126 Q416 130 440 148 L480 180 L338 180 Z",
    ],
    wheelRearX: 190,
    wheelFrontX: 468,
    wheelY: 240,
    wheelRadius: 38,
    lightY: 204,
    mirrorX: 452,
    mirrorY: 148,
  },
  sedan: {
    lowerBody:
      "M56 238 L56 214 Q72 198 114 190 L522 176 Q560 184 576 208 L580 236 Q580 248 562 248 L74 248 Q56 248 56 238 Z",
    cabin: "M166 190 L222 134 Q238 120 266 118 L382 118 Q414 120 440 140 L496 186 L166 194 Z",
    windows: [
      "M202 180 L234 138 Q246 128 268 126 L320 126 L320 180 Z",
      "M334 126 L380 126 Q404 130 428 148 L462 180 L334 180 Z",
    ],
    wheelRearX: 194,
    wheelFrontX: 470,
    wheelY: 240,
    wheelRadius: 38,
    lightY: 204,
    mirrorX: 456,
    mirrorY: 148,
  },
  wagon: {
    lowerBody:
      "M58 238 L58 210 Q72 194 114 184 L520 174 Q560 182 576 206 L580 236 Q580 248 562 248 L76 248 Q58 248 58 238 Z",
    cabin: "M98 188 L152 132 Q170 118 200 116 L390 116 Q426 118 456 140 L516 182 L516 194 L98 194 Z",
    windows: [
      "M122 178 L162 136 Q174 128 194 126 L250 126 L250 178 Z",
      "M264 126 L316 126 L316 178 L264 178 Z",
      "M330 126 L390 126 Q416 130 440 148 L480 178 L330 178 Z",
    ],
    wheelRearX: 188,
    wheelFrontX: 470,
    wheelY: 240,
    wheelRadius: 38,
    lightY: 202,
    railY: 110,
    mirrorX: 456,
    mirrorY: 146,
  },
  suv: {
    lowerBody:
      "M58 240 L58 202 Q74 184 116 172 L524 160 Q566 168 580 196 L582 238 Q582 250 564 250 L76 250 Q58 250 58 240 Z",
    cabin: "M108 176 L150 106 Q168 90 200 88 L396 88 Q432 90 460 114 L520 164 L520 178 L108 178 Z",
    windows: [
      "M132 164 L166 110 Q178 100 202 98 L254 98 L254 164 Z",
      "M268 98 L322 98 L322 164 L268 164 Z",
      "M336 98 L394 98 Q420 102 444 122 L484 164 L336 164 Z",
    ],
    wheelRearX: 186,
    wheelFrontX: 474,
    wheelY: 240,
    wheelRadius: 42,
    lightY: 192,
    railY: 84,
    mirrorX: 460,
    mirrorY: 124,
  },
  mpv: {
    lowerBody:
      "M58 238 L58 206 Q72 188 114 178 L520 168 Q562 176 578 202 L580 236 Q580 248 562 248 L76 248 Q58 248 58 238 Z",
    cabin: "M98 186 L128 108 Q144 92 174 90 L424 90 Q456 94 482 122 L530 176 L530 192 L98 194 Z",
    windows: [
      "M122 176 L146 114 Q158 104 178 102 L238 102 L238 176 Z",
      "M252 102 L318 102 L318 176 L252 176 Z",
      "M332 102 L418 102 Q444 106 464 132 L488 176 L332 176 Z",
    ],
    wheelRearX: 190,
    wheelFrontX: 472,
    wheelY: 240,
    wheelRadius: 38,
    lightY: 198,
    mirrorX: 462,
    mirrorY: 130,
  },
  coupe: {
    lowerBody:
      "M54 240 L54 220 Q70 204 116 196 L524 190 Q562 196 578 214 L582 238 Q582 248 564 248 L72 248 Q54 248 54 240 Z",
    cabin: "M184 194 L252 146 Q272 134 302 134 L370 134 Q400 136 422 150 L474 192 L474 196 Z",
    windows: [
      "M220 184 L260 152 Q274 144 300 144 L330 144 L330 184 Z",
      "M344 144 L366 144 Q390 146 408 160 L440 184 L344 184 Z",
    ],
    wheelRearX: 194,
    wheelFrontX: 468,
    wheelY: 240,
    wheelRadius: 36,
    lightY: 214,
    mirrorX: 448,
    mirrorY: 160,
  },
};

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function Wheel({ x, y, radius }: { x: number; y: number; radius: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={radius} fill="#1c2622" />
      <circle cx={x} cy={y} r={radius * 0.56} fill="#e8ebe6" />
      <circle cx={x} cy={y} r={radius * 0.56} fill="none" stroke="#98a39d" strokeWidth="3" />
      <circle cx={x} cy={y} r={radius * 0.17} fill="#5b6962" />
      <g stroke="#adb6b0" strokeWidth="2.4" strokeLinecap="round">
        <line x1={x} y1={y - radius * 0.44} x2={x} y2={y + radius * 0.44} />
        <line x1={x - radius * 0.38} y1={y - radius * 0.22} x2={x + radius * 0.38} y2={y + radius * 0.22} />
        <line x1={x - radius * 0.38} y1={y + radius * 0.22} x2={x + radius * 0.38} y2={y - radius * 0.22} />
      </g>
    </g>
  );
}

export function CarIllustration({
  make,
  model,
  body,
  className = "",
}: {
  make: string;
  model: string;
  body: string;
  className?: string;
}) {
  const shape = SHAPES[body] ?? SHAPES.hatchback!;
  const palette = PALETTES[hashString(`${make} ${model}`) % PALETTES.length]!;
  const label = `Ilustracija automobila ${make} ${model}`;
  const printStyle: CSSProperties = {
    WebkitPrintColorAdjust: "exact",
    printColorAdjust: "exact",
  };

  return (
    <svg
      viewBox="0 0 640 320"
      role="img"
      aria-label={label}
      preserveAspectRatio="xMidYMid slice"
      className={className}
      style={printStyle}
    >
      <title>{label}</title>
      <rect width="640" height="320" fill={palette.bg} />
      <circle cx="534" cy="72" r="48" fill={palette.accent} opacity="0.75" />
      <path
        d="M0 232 C120 196 214 238 334 214 C430 194 532 220 640 190 L640 320 L0 320 Z"
        fill={palette.body}
        opacity="0.08"
      />
      <rect y="262" width="640" height="58" fill="#13251e" opacity="0.06" />
      <path
        d="M24 290 H616"
        stroke="#13251e"
        strokeOpacity="0.18"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray="30 24"
      />

      <ellipse cx="320" cy="262" rx="232" ry="15" fill="#13251e" opacity="0.16" />

      {/* shadow + body */}
      <path d={shape.cabin} fill={palette.body} />
      <path d={shape.lowerBody} fill={palette.dark} opacity="0.35" transform="translate(0 4)" />
      <path d={shape.lowerBody} fill={palette.body} />

      {/* windows */}
      {shape.windows.map((windowPath) => (
        <path key={windowPath} d={windowPath} fill={palette.glass} opacity="0.95" />
      ))}
      {/* window highlight */}
      {shape.windows.map((windowPath) => (
        <path
          key={`${windowPath}-shine`}
          d={windowPath}
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.5"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      ))}

      {/* roof rails for wagon / SUV */}
      {shape.railY !== undefined ? (
        <g stroke={palette.dark} strokeWidth="5" strokeLinecap="round">
          <line x1="178" y1={shape.railY} x2="388" y2={shape.railY} />
          <line x1="180" y1={shape.railY} x2="186" y2={shape.railY + 14} />
          <line x1="386" y1={shape.railY} x2="380" y2={shape.railY + 14} />
        </g>
      ) : null}

      {/* door lines and handles */}
      <g stroke={palette.dark} strokeOpacity="0.45" strokeWidth="2.5" strokeLinecap="round">
        <line x1="328" y1="128" x2="328" y2="232" />
        <line x1="186" y1="186" x2="186" y2="232" />
      </g>
      <g fill={palette.accent}>
        <rect x="302" y="196" width="18" height="5" rx="2.5" />
        <rect x="408" y="196" width="18" height="5" rx="2.5" />
      </g>

      {/* mirror */}
      <rect
        x={shape.mirrorX}
        y={shape.mirrorY}
        width="22"
        height="10"
        rx="5"
        fill={palette.dark}
      />

      {/* lights */}
      <rect x="548" y={shape.lightY} width="24" height="11" rx="5" fill="#f8e6a6" />
      <rect x="62" y={shape.lightY} width="16" height="11" rx="5" fill="#e2574c" />
      {/* bumpers */}
      <rect x="562" y={shape.lightY + 24} width="16" height="9" rx="4" fill={palette.dark} opacity="0.7" />
      <rect x="58" y={shape.lightY + 24} width="16" height="9" rx="4" fill={palette.dark} opacity="0.7" />

      {/* side highlight */}
      <path
        d="M100 204 H520"
        stroke="#ffffff"
        strokeOpacity="0.22"
        strokeWidth="3"
        strokeLinecap="round"
      />

      <Wheel x={shape.wheelRearX} y={shape.wheelY} radius={shape.wheelRadius} />
      <Wheel x={shape.wheelFrontX} y={shape.wheelY} radius={shape.wheelRadius} />
    </svg>
  );
}
