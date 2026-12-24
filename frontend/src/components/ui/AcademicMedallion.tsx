import { useId } from "react";

export type MedallionTier = "gold" | "silver" | "bronze" | "forest";

interface AcademicMedallionProps {
  tier: MedallionTier;
  /** Short center emblem mark such as "1", "2", "3", "I", or "★". */
  emblem?: string;
  size?: number;
  className?: string;
}

const PALETTE: Record<
  MedallionTier,
  {
    rimLight: string;
    rimDark: string;
    faceLight: string;
    faceDark: string;
    ringStroke: string;
    ink: string;
    accent: string;
  }
> = {
  gold: {
    rimLight: "#ecd08c",
    rimDark: "#a67924",
    faceLight: "#fcf6e6",
    faceDark: "#e6c882",
    ringStroke: "#b6882c",
    ink: "#5e400b",
    accent: "#34554a",
  },
  silver: {
    rimLight: "#e3e8ee",
    rimDark: "#798796",
    faceLight: "#f7f9fb",
    faceDark: "#cfd8e1",
    ringStroke: "#7f8d9c",
    ink: "#2f3a46",
    accent: "#34554a",
  },
  bronze: {
    rimLight: "#e3bba0",
    rimDark: "#8c4f28",
    faceLight: "#fbf2eb",
    faceDark: "#d7a17d",
    ringStroke: "#995830",
    ink: "#592e14",
    accent: "#34554a",
  },
  forest: {
    rimLight: "#658c7e",
    rimDark: "#243d34",
    faceLight: "#eef3ef",
    faceDark: "#c8d9ce",
    ringStroke: "#34554a",
    ink: "#1f372f",
    accent: "#d6a34b",
  },
};

/**
 * Embossed editorial SVG academic seal / medallion.
 * Serves as the refined 2D archival craft alternative whenever WebGL/.glb
 * assets are not bundled on the branch.
 */
export function AcademicMedallion({
  tier,
  emblem = "1",
  size = 64,
  className = "",
}: AcademicMedallionProps) {
  const uid = useId().replace(/:/g, "");
  const p = PALETTE[tier];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 88 88"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient
          id={`rim-${uid}`}
          x1="12"
          y1="8"
          x2="76"
          y2="80"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={p.rimLight} />
          <stop offset="55%" stopColor={p.ringStroke} />
          <stop offset="100%" stopColor={p.rimDark} />
        </linearGradient>
        <linearGradient
          id={`face-${uid}`}
          x1="18"
          y1="16"
          x2="70"
          y2="74"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={p.faceLight} />
          <stop offset="100%" stopColor={p.faceDark} />
        </linearGradient>
      </defs>

      {/* Outer chamfered octagonal seal frame */}
      <polygon
        points="44,4 72,15 84,44 72,73 44,84 16,73 4,44 16,15"
        fill={`url(#rim-${uid})`}
      />
      <polygon
        points="44,9 68.5,19 79,44 68.5,69 44,79 19.5,69 9,44 19.5,19"
        fill={`url(#face-${uid})`}
        stroke="#ffffff"
        strokeOpacity="0.6"
        strokeWidth="1"
      />

      {/* Concentric engraved hairline rings */}
      <circle
        cx="44"
        cy="44"
        r="27"
        stroke={p.ringStroke}
        strokeOpacity="0.45"
        strokeWidth="1"
        strokeDasharray="2 3"
      />
      <circle
        cx="44"
        cy="44"
        r="22.5"
        stroke={p.ringStroke}
        strokeOpacity="0.7"
        strokeWidth="1"
      />

      {/* Restrained botanical laurel ticks (left & right) */}
      <path
        d="M22 52C20 46 21 38 25 33M25 56C23 51 23.5 44 27 39"
        stroke={p.accent}
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeOpacity="0.75"
      />
      <path
        d="M66 52C68 46 67 38 63 33M63 56C65 51 64.5 44 61 39"
        stroke={p.accent}
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeOpacity="0.75"
      />

      {/* Center engraved serif mark */}
      <text
        x="44"
        y="52"
        textAnchor="middle"
        fill={p.ink}
        fontFamily="'Playfair Display', Georgia, serif"
        fontSize="26"
        fontWeight="700"
      >
        {emblem}
      </text>

      {/* Tiny accent diamond below emblem */}
      <polygon points="44,61 47,64 44,67 41,64" fill={p.accent} fillOpacity="0.85" />
    </svg>
  );
}
