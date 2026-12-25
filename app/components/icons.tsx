import type { ReactNode } from "react";

/** Nine buyers, and the one being asked. */
export function Logo({ size = 21, onSun = false, bare = false }: { size?: number; onSun?: boolean; /** Only the nine squares. */ bare?: boolean }) {
  return (
    <span
      className="inline-flex items-center font-semibold leading-none tracking-[-0.035em] text-ink"
      style={{ fontSize: size, gap: size * 0.38 }}
    >
      <svg aria-hidden viewBox="0 0 34 34" width={size * 0.95} fill="currentColor">
        {[0, 1, 2].flatMap((x) =>
          [0, 1, 2].map((y) => (
            <rect
              key={`${x}${y}`}
              x={x * 12}
              y={y * 12}
              width={10}
              height={10}
              rx={2.5}
              className={x === 1 && y === 1 ? (onSun ? "fill-white" : "fill-sun") : undefined}
            />
          )),
        )}
      </svg>
      {!bare && "Ask Nine"}
    </span>
  );
}

const ICONS = {
  back: "M15 5l-7 7 7 7",
  tick: "M5 12.5l4.5 4.5L19 7.5",
  cross: "M6 6l12 12M18 6L6 18",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  finger:
    "M7 18c-1.5-2-2-4-2-6a7 7 0 0 1 14 0v2M9 20c-.8-2-1.2-4.5-1.2-8a4.2 4.2 0 0 1 8.4 0c0 3 .3 4.5 1 6.5M12 12c0 4 .4 6.5 1.5 9",
  bell: "M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 21h4",
  look: "M10.5 4.5a6 6 0 1 0 0 12a6 6 0 0 0 0-12zM15 15l5 5",
  share: "M12 15V4M8 8l4-4 4 4M5 13v7h14v-7",
};

export function Icon({
  name,
  size = 22,
  weight = 2.4,
  className = "",
}: {
  name: keyof typeof ICONS;
  size?: number;
  weight?: number;
  className?: string;
}): ReactNode {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={weight}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d={ICONS[name]} />
    </svg>
  );
}
