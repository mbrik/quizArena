interface EditorialBotanicalAccentProps {
  className?: string;
}

/**
 * Whisper-subtle architectural & botanical linework ornament inspired by the
 * Landing/Auth illustrations. Pure inline SVG (< 1 KB), strictly decorative.
 */
export function EditorialBotanicalAccent({
  className = "",
}: EditorialBotanicalAccentProps) {
  return (
    <svg
      viewBox="0 0 240 240"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      {/* Delicate geometric drafting arcs */}
      <circle
        cx="192"
        cy="48"
        r="112"
        stroke="currentColor"
        strokeWidth="0.8"
        strokeOpacity="0.22"
      />
      <circle
        cx="192"
        cy="48"
        r="78"
        stroke="currentColor"
        strokeWidth="0.8"
        strokeDasharray="3 5"
        strokeOpacity="0.25"
      />

      {/* Minimal botanical olive/laurel sprig */}
      <path
        d="M84 214C112 168 148 122 204 72"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeOpacity="0.32"
      />
      <path
        d="M124 156C106 150 96 138 94 122C110 124 122 136 124 156Z"
        stroke="currentColor"
        strokeWidth="1"
        strokeOpacity="0.26"
      />
      <path
        d="M148 126C132 121 123 110 121 96C136 98 146 109 148 126Z"
        stroke="currentColor"
        strokeWidth="1"
        strokeOpacity="0.26"
      />
      <path
        d="M138 142C155 144 168 137 177 125C162 122 148 128 138 142Z"
        stroke="currentColor"
        strokeWidth="1"
        strokeOpacity="0.24"
      />
      <path
        d="M166 108C181 110 194 103 202 92C188 89 175 95 166 108Z"
        stroke="currentColor"
        strokeWidth="1"
        strokeOpacity="0.24"
      />

      {/* Fine corner crosshair registration mark */}
      <path
        d="M192 40V56M184 48H200"
        stroke="#d6a34b"
        strokeWidth="1"
        strokeOpacity="0.55"
      />
    </svg>
  );
}
