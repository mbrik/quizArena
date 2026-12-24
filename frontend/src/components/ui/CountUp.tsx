import { useCountUp } from "../../hooks/useCountUp";

interface CountUpProps {
  value: number;
  durationMs?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

/**
 * Declarative tabular-nums count-up display.
 * Automatically snaps to final value under prefers-reduced-motion.
 */
export function CountUp({
  value,
  durationMs = 460,
  prefix = "",
  suffix = "",
  className = "",
}: CountUpProps) {
  const animated = useCountUp(value, durationMs);
  return (
    <span className={`tabular-num ${className}`}>
      {prefix}
      {animated}
      {suffix}
    </span>
  );
}
