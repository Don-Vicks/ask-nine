// Every buyer is a front door. When it comes, the door opens and the light goes on.
import type { ReactNode } from "react";

const INK = "#12302C";
const WALL = "#1B4B44";
const DIM = "#2C655C";
const LIT = "#FFD35C";
const PALE = "#E6F0EA";
const TOM = "#E8492E";
const COLOURS = ["#E8492E", "#F4B73B", "#7EC4E6", "#F7F3E8", "#F49BB4", "#2F7D6B"];
/** Door frames need more weight on light backgrounds. */
export const FRAME_ON_LIGHT = "#A9C4B8";

export type DoorState = "empty" | "shut" | "asked" | "open";

// A door's look is fixed by its order number, so number 47 is the same red door everywhere.
const kinds: Record<number, number> = { 47: 0, 12: 1, 31: 2, 68: 3, 90: 4, 134: 13, 158: 9, 186: 8 };
const kindOf = (n: number) => kinds[n] ?? n % 30;

export function Door({
  n,
  state = "shut",
  label,
  frame = PALE,
}: {
  n: number;
  state?: DoorState;
  label?: string;
  frame?: string;
}) {
  const kind = kindOf(n);
  const arch = kind % 2 === 1;
  const outside = arch ? "M8 150V50A42 42 0 0 1 92 50V150Z" : "M8 150V20H92V150Z";
  const inside = arch ? "M18 150V50A32 32 0 0 1 82 50V150Z" : "M18 150V30H82V150Z";
  if (state === "empty") {
    return (
      <path
        d={outside}
        fill="none"
        stroke="#6F9388"
        strokeWidth={3}
        strokeDasharray="3 8"
        strokeLinecap="round"
      />
    );
  }
  const colour = COLOURS[kind % 6];
  const lamp = arch ? -10 : 4;
  return (
    <>
      {state === "asked" && (
        <g className="light-on">
          <circle cx={50} cy={lamp} r={24} fill={LIT} opacity={0.28} />
          <circle cx={50} cy={lamp} r={9} fill={LIT} />
        </g>
      )}
      <path d={outside} fill={frame} />
      {state === "open" ? (
        <g className="light-on">
          <path d={inside} fill={LIT} />
          <path d={`M18 ${arch ? 50 : 30}L2 ${arch ? 44 : 22}V156L18 150Z`} fill={colour} />
          <g transform="translate(34 112)">
            <rect width={40} height={34} fill="#B9733A" />
            <rect x={16} width={8} height={34} fill="#F3DDB3" />
          </g>
        </g>
      ) : (
        <>
          <path d={inside} fill={colour} />
          <Panels kind={kind % 3} />
          <circle cx={76} cy={95} r={3.5} fill={INK} />
        </>
      )}
      <rect x={2} y={150} width={96} height={8} fill={frame} />
      {label && (
        <text x={50} y={184} textAnchor="middle" fontWeight={700} fontSize={22} fill="currentColor">
          {label}
        </text>
      )}
    </>
  );
}

function Panels({ kind }: { kind: number }) {
  const line = { fill: "none", stroke: INK, strokeWidth: 3 };
  if (kind === 0) {
    return [25, 49].map((x) => (
      <g key={x} {...line}>
        <rect x={x} y={58} width={19} height={32} />
        <rect x={x} y={100} width={19} height={34} />
      </g>
    ));
  }
  if (kind === 1) {
    return (
      <g {...line}>
        <circle cx={50} cy={62} r={14} fill={PALE} />
        <path d="M30 100H70M30 112H70M30 124H70" />
      </g>
    );
  }
  return <path d="M34 56V136M50 48V136M66 56V136" {...line} />;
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
  const lamps = doors.some((d) => d.state === "asked");
  const rowHeight = lamps ? 222 : 196;
  const top = lamps ? -34 : -6;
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
            frame={onLight ? FRAME_ON_LIGHT : PALE}
          />
        </g>
      ))}
    </svg>
  );
}

/** One small door to sit beside words. */
export function LoneDoor({ n, state, className }: { n: number; state: DoorState; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 -34 100 194" className={className}>
      <Door n={n} state={state} frame={FRAME_ON_LIGHT} />
    </svg>
  );
}

const BRICKS = [
  [22, 44], [60, 60], [308, 34], [340, 50], [26, -108], [318, -96], [64, -92], [352, -112],
];

/** Your own door, from across the road. */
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
  const scale = (height - 62) / 158;
  const half = 50 * scale;
  const lampX = 195 + half + 26;
  const lampY = height * 0.4;
  const plateX = 195 - half - 74;
  return (
    <svg
      role="img"
      aria-label={
        state === "open" ? `Door ${n}, open with the light on and a parcel inside` : `Door ${n}, shut`
      }
      viewBox={`0 0 390 ${height}`}
      className="block w-full bg-wall"
    >
      {BRICKS.map(([x, y]) => (
        <rect key={`${x} ${y}`} x={x} y={y < 0 ? height + y : y} width={34} height={11} fill={DIM} />
      ))}
      <rect y={height - 26} width={390} height={26} fill={INK} />
      <g transform={`translate(${195 - half} ${height - 26 - 158 * scale}) scale(${scale})`}>
        <Door n={n} state={state} />
      </g>
      {lamp && <circle cx={lampX} cy={lampY} r={52} fill={LIT} opacity={0.22} className="light-on" />}
      <rect x={lampX - 11} y={lampY - 14} width={22} height={28} rx={5} fill={lamp ? LIT : DIM} />
      <rect x={lampX - 14} y={lampY - 20} width={28} height={7} fill={PALE} />
      <rect x={plateX} y={height * 0.36} width={62} height={36} rx={4} fill={PALE} />
      <text
        x={plateX + 31}
        y={height * 0.36 + 26}
        textAnchor="middle"
        fontWeight={800}
        fontSize={24}
        fill={INK}
      >
        {n}
      </text>
    </svg>
  );
}

/** Every place at once: coloured in when it's taken. */
export function Terrace({ taken, places }: { taken: number; places: number }) {
  const columns = places > 60 ? 20 : 10;
  return (
    <svg
      role="img"
      aria-label={`${places} small doors, ${taken} of them coloured in`}
      viewBox={`0 0 ${columns * 20 - 5} ${Math.ceil(places / columns) * 28 - 4}`}
      className="block w-full"
    >
      {Array.from({ length: places }, (_, i) => (
        <path
          key={i}
          transform={`translate(${(i % columns) * 20} ${Math.floor(i / columns) * 28})`}
          d="M0 24V7.5a7.5 7.5 0 0 1 15 0V24z"
          fill={i < taken ? COLOURS[(i * 7 + Math.floor(i / columns)) % 5] : DIM}
        />
      ))}
    </svg>
  );
}

export function Jacket({ className }: { className?: string }) {
  return (
    <svg role="img" aria-label="A yellow rain jacket" viewBox="0 0 200 190" className={className}>
      <path
        d="M70 62L38 82 20 150 48 158 58 122V178H142V122L152 158 180 150 162 82 130 62Z"
        fill={LIT}
      />
      <path d="M64 70C56 18 144 18 136 70 120 84 80 84 64 70Z" fill="#F4B73B" />
      <ellipse cx={100} cy={56} rx={22} ry={17} fill={INK} />
      <path d="M100 80V178" stroke={INK} strokeWidth={4} />
      <path d="M66 134H86M114 134H134" stroke={INK} strokeWidth={4} strokeLinecap="round" />
      <path d="M58 108H142" stroke={PALE} strokeWidth={8} />
    </svg>
  );
}

export function Logo({ size = 21, light = false }: { size?: number; light?: boolean }) {
  return (
    <span
      className={`inline-flex items-center font-extrabold leading-none tracking-[-0.04em] ${light ? "text-white" : "text-ink"}`}
      style={{ fontSize: size, gap: size * 0.38 }}
    >
      <svg aria-hidden viewBox="0 0 36 42" width={size * 0.95} fill="currentColor">
        {[0, 1, 2].flatMap((x) =>
          [0, 1, 2].map((y) => (
            <path
              key={`${x}${y}`}
              d={`M${x * 13} ${y * 15 + 12}V${y * 15 + 5}a5 5 0 0 1 10 0v7z`}
              fill={x === 1 && y === 1 ? (light ? LIT : TOM) : undefined}
            />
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
