import type { SVGProps } from "react";

/**
 * Official Backtest Live waveform icon matching the supplied waveform silhouette.
 * Inherits currentColor inside the sidebar and supports custom sizes/colors elsewhere.
 */
export function BacktestWaveformIcon({
  size = 18,
  className,
  ...props
}: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M2.5 12 H7 L10.2 4.5 L13.8 19.5 L17 12 H21.5" />
    </svg>
  );
}
