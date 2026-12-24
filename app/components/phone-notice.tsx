import type { ReactNode } from "react";
import { Logo } from "./icons";

/** What a notification looks like on somebody's phone. */
export function PhoneNotice({ title, children, at = "now" }: { title: string; children: ReactNode; at?: string }) {
  return (
    <div className="flex gap-3 rounded-[20px] bg-white p-4 text-left text-ink shadow-[0_1px_2px_rgb(23_19_15/0.08),0_10px_28px_rgb(23_19_15/0.08)]">
      <span className="mt-0.5 shrink-0">
        <Logo size={20} bare />
      </span>
      <div className="min-w-0 flex-1 text-[15px] leading-snug">
        <p className="flex justify-between gap-3">
          <b className="font-semibold">{title}</b>
          <span className="shrink-0 text-[13px] text-soft">{at}</span>
        </p>
        <p>{children}</p>
      </div>
    </div>
  );
}
