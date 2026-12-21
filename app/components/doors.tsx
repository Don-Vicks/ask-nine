// Every buyer is a seat on the jury: a square that fills in black when they've answered.
import type { ReactNode } from "react";

const INK = "#111110";
const PAPER = "#F3F2EE";
const LINE = "#BDBDB8";
const TOM = "#B93C12";
/** Kept for callers; seats look the same on any ground. */
export const FRAME_ON_LIGHT = LINE;

export type DoorState = "empty" | "shut" | "asked" | "open" | "no";

/** One buyer. Empty: nobody yet. Shut: ordered. Asked: picked to answer. Open: it came. */
export function Door({
  state = "shut",
  label,
}: {
  n?: number;
  state?: DoorState;
  label?: string;
  frame?: string;
}) {
  const box = { x: 10, y: 40, width: 80, height: 104, rx: 16 };
  return (
    <>
      {state === "empty" ? (
        <rect {...box} fill="none" stroke={LINE} strokeWidth={3} strokeDasharray="6 7" />
      ) : state === "open" ? (
        <g className="light-on">
          <rect {...box} fill={INK} />
          <path d="M32 92l12 12 24-26" fill="none" stroke="#fff" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : state === "no" ? (
        <g className="light-on">
          <rect {...box} fill="#fff" stroke={TOM} strokeWidth={4} />
          <path d="M38 80l24 24M62 80l-24 24" stroke={TOM} strokeWidth={6} strokeLinecap="round" />
        </g>
      ) : state === "asked" ? (
        <g className="light-on">
          <rect {...box} fill="#fff" stroke={INK} strokeWidth={5} />
          <circle cx={50} cy={92} r={9} fill={INK} />
        </g>
      ) : (
        <rect {...box} fill={PAPER} stroke={LINE} strokeWidth={2} />
      )}
      {label && (
        <text x={50} y={184} textAnchor="middle" fontWeight={600} fontSize={22} fill="currentColor" fontFamily="var(--font-mono)">
          {label}
        </text>
      )}
    </>
  );
}

export const doorNumber = (n: number) => String(n).padStart(3, "0");

/** A block of doors, numbered. */
export function Doors({
  doors,
  columns = 3,
  alt,
  onLight = false,
  className,
}: {
  doors: { n: number; state: DoorState }[];
  columns?: number;
  alt: string;
  onLight?: boolean;
  className?: string;
}) {
  const rowHeight = 196;
  const top = 30;
  const rows = Math.ceil(doors.length / columns);
  return (
    <svg
      role="img"
      aria-label={alt}
      viewBox={`0 ${top} ${132 * (columns - 1) + 100} ${rowHeight * (rows - 1) + 190 - top}`}
      className={className}
    >
      {doors.map(({ n, state }, i) => (
        <g
          key={n}
          transform={`translate(${(i % columns) * 132} ${Math.floor(i / columns) * rowHeight})`}
        >
          <Door
            n={n}
            state={state}
            label={state === "empty" ? undefined : doorNumber(n)}
          />
        </g>
      ))}
    </svg>
  );
}

/** One small door to sit beside words. */
export function LoneDoor({ n, state, className }: { n: number; state: DoorState; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 30 100 124" className={className}>
      <Door n={n} state={state} />
    </svg>
  );
}

/** Your own order, as the top of a receipt. */
export function Street({
  n,
  state,
  height = 300,
  lamp = false,
}: {
  n: number;
  state: "shut" | "open";
  height?: number;
  lamp?: boolean;
}) {
  return (
    <div
      role="img"
      aria-label={state === "open" ? `Order ${n}: it came` : `Order ${n}`}
      className="flex w-full flex-col justify-end bg-wall px-6 pb-6"
      style={{ height: Math.round(height * 0.45) }}
    >
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="font-mono text-[13px] tracking-[0.08em] text-soft">YOUR ORDER NUMBER</div>
          <div className="font-mono text-[56px] font-semibold leading-none tracking-[-0.03em]">
            {String(n).padStart(3, "0")}
          </div>
        </div>
        {state === "open" ? (
          <span className="light-on flex items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-[14px] font-semibold text-white">
            <Icon name="tick" size={16} weight={3} />
            It came
          </span>
        ) : lamp ? (
          <span className="light-on rounded-full border-2 border-ink bg-white px-3 py-1 text-[14px] font-semibold">
            You were picked
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** Every place at once: coloured in when it's taken. */
export function Terrace({ taken, places }: { taken: number; places: number }) {
  const columns = places > 60 ? 20 : 10;
  return (
    <svg
      role="img"
      aria-label={`${places} places, ${taken} of them taken`}
      viewBox={`0 0 ${columns * 20 - 5} ${Math.ceil(places / columns) * 28 - 4}`}
      className="block w-full"
    >
      {Array.from({ length: places }, (_, i) => (
        <path
          key={i}
          transform={`translate(${(i % columns) * 20} ${Math.floor(i / columns) * 28})`}
          d="M0 4a4 4 0 0 1 4-4h7a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4z"
          fill={i < taken ? INK : "#DCDBD5"}
        />
      ))}
    </svg>
  );
}

export function Jacket({ className }: { className?: string }) {
  return (
    <svg role="img" aria-label="A rain jacket" viewBox="0 0 120 120" className={className}>
      <g fill="none" stroke={INK} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round">
        <path d="M40 28 L60 20 L80 28 L98 44 L90 56 L82 50 L82 100 L38 100 L38 50 L30 56 L22 44 Z" />
        <path d="M60 20 L60 100M46 76H54M66 76H74" />
      </g>
    </svg>
  );
}

export function Logo({ size = 21, light = false }: { size?: number; light?: boolean }) {
  return (
    <span
      className={`inline-flex items-center font-bold leading-none tracking-[-0.03em] ${light ? "text-white" : "text-ink"}`}
      style={{ fontSize: size, gap: size * 0.38 }}
    >
      <svg aria-hidden viewBox="0 0 34 34" width={size * 0.9} fill="currentColor">
        {[0, 1, 2].flatMap((x) =>
          [0, 1, 2].map((y) => (
            <rect key={`${x}${y}`} x={x * 12} y={y * 12} width={10} height={10} rx={2.5} fill={x === 1 && y === 1 ? TOM : undefined} />
          )),
        )}
      </svg>
      Ask Nine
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
