// Every buyer is a parcel. It came, it didn't, or they're being asked.

/** Empty: nobody yet. Shut: ordered. Asked: picked to answer. Sealed: answered, not opened yet. Came or missing: what they said. */
export type ParcelState = "empty" | "shut" | "asked" | "sealed" | "came" | "missing";

const Box = () => (
  <>
    <path d="M8 20L32 9l24 11v26L32 57 8 46z" fill="#D79A5B" />
    <path d="M8 20l24 11 24-11L32 9z" fill="#EDBE86" />
    <path d="M32 31v26l24-11V20z" fill="#C4854A" />
    <path d="M19 14.5l24 11v9l5-2.3v-9L24 12.2z" fill="#FFF1DC" />
  </>
);
const Gap = () => (
  <path
    d="M8 20L32 9l24 11v26L32 57 8 46zM8 20l24 11 24-11M32 31v26"
    fill="none"
    stroke="#B5ACA2"
    strokeWidth={2.5}
    strokeDasharray="4 4"
    strokeLinejoin="round"
  />
);
const MARKS = {
  came: { fill: "fill-yes", d: "M43 47.5l4.2 4.2 8-9" },
  missing: { fill: "fill-tom", d: "M44.5 42.5l9 9m0-9l-9 9" },
  sealed: { fill: "fill-ink", d: "M44 46h10v7H44zM46 46v-2.2a3 3 0 0 1 6 0V46" },
  asked: { fill: "fill-ink", d: "M45.3 44.5a3.7 3.7 0 1 1 5.3 3.3c-1.1.6-1.6 1.1-1.6 2.2M49 53.2v.1" },
};

export function Parcel({ state, className }: { state: ParcelState; className?: string }) {
  const mark = state === "empty" || state === "shut" ? null : MARKS[state];
  return (
    <svg aria-hidden viewBox="4 6 60 56" className={className}>
      {state === "empty" || state === "missing" ? <Gap /> : <Box />}
      {mark && (
        <>
          <circle cx={49} cy={47} r={13} stroke="#fff" strokeWidth={3} className={mark.fill} />
          <path d={mark.d} fill="none" stroke="#fff" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}

/** A group of buyers, with their order numbers. */
export function Parcels({
  parcels,
  alt,
  className = "",
}: {
  parcels: { n: number; state: ParcelState }[];
  alt: string;
  className?: string;
}) {
  const many = parcels.length > 12;
  const columns = many ? "grid-cols-7 gap-1.5" : parcels.length > 9 ? "grid-cols-4 gap-2" : "grid-cols-3 gap-2";
  return (
    <div role="img" aria-label={alt} className={`grid ${columns} ${className}`}>
      {parcels.map(({ n, state }, i) => (
        <div
          key={n}
          className={`flex flex-col items-center justify-center ${many ? "rounded-[12px] py-2" : "rounded-[18px] pb-2.5 pt-3"} ${state === "missing" ? "bg-[#fbe8e5]" : "bg-wall"}`}
        >
          <span key={state} className="pop" style={{ animationDelay: `${i * 60}ms` }}>
            <Parcel state={state} className={many ? "h-7" : `h-12 ${state === "empty" ? "translate-y-3" : ""}`} />
          </span>
          <span className={`mt-1 text-soft ${many ? "text-[12px]" : "text-[13px]"} ${state === "empty" ? "invisible" : ""}`}>
            {many ? n : `Buyer ${n}`}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Every place at once: filled in when it's taken. */
export function Places({ taken, places }: { taken: number; places: number }) {
  return (
    <div
      role="img"
      aria-label={`${places} places, ${taken} of them taken`}
      className={`grid ${places > 60 ? "grid-cols-[repeat(20,minmax(0,1fr))] gap-1" : "grid-cols-10 gap-1.5"}`}
    >
      {Array.from({ length: places }, (_, i) => (
        <span
          key={i}
          className={`rounded-[5px] transition-colors duration-300 ${places > 60 ? "h-4" : "h-6"} ${i < taken ? "bg-ink" : "bg-dim"}`}
        />
      ))}
    </div>
  );
}
