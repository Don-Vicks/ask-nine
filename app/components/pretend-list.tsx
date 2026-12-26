// What a shop works from once orders close, with made-up buyers, for shops still deciding.
import { PRETEND_SIZES, pretendParcels } from "@/lib/pretend";
import { countSizes } from "@/lib/sizes";
import { Icon } from "./icons";

const SENT = 3;

export function PretendList() {
  // As many as the example around it has to make.
  const list = pretendParcels(40, false);
  return (
    <div className="rounded-[24px] bg-white p-5 sm:p-6">
      <p className="text-[14px] text-soft">Example, with made-up buyers</p>
      <h4 className="mb-3 text-[20px] font-semibold tracking-[-0.03em]">How many of each size</h4>
      <ul className="grid grid-cols-4 gap-2">
        {countSizes(PRETEND_SIZES, list).map(({ size, count }) => (
          <li key={size} className="rounded-[14px] bg-sun px-3.5 py-2.5">
            <span className="block text-[14px] font-medium leading-tight">{size}</span>
            <b className="block text-[24px] leading-tight tracking-[-0.03em]">{count}</b>
          </li>
        ))}
      </ul>
      <h4 className="mt-6 text-[20px] font-semibold tracking-[-0.03em]">
        {SENT} of {list.length} sent
      </h4>
      <ul>
        {list.slice(0, SENT).map(({ ref, name, address, size }) => (
          <li key={ref} className="flex items-center gap-3 border-b border-rule py-3 leading-snug last:border-0">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-[9px] bg-yes text-white">
              <Icon name="tick" size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <b>{name}</b>
              <span className="text-[15px] text-soft"> · sent</span>
              <span className="block text-[15px] text-soft">{address}</span>
            </span>
            <span className="shrink-0 rounded-[10px] bg-wall px-3 py-1 font-semibold">{size}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
