import type { ReactNode } from "react";
import { Nav } from "./ui";

/** A phone screen. On anything wider, it sits beside the practice controls. */
export function Stage({ children, side }: { children: ReactNode; side?: ReactNode }) {
  return (
    <div data-side={!!side} className="group/stage min-h-dvh bg-pale">
      <div className="mx-auto max-w-[1120px] sm:px-8">
        <div className="hidden sm:block">
          <Nav />
        </div>
        <div className="flex flex-col items-center gap-10 sm:pb-14 sm:pt-3 lg:flex-row lg:items-start lg:justify-center lg:gap-14">
          {children}
          {side}
        </div>
      </div>
    </div>
  );
}

/** Things only practice needs: playing the other people. Never part of the product itself. */
export function Practice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="w-full space-y-4 bg-fog px-6 py-7 text-[17px] font-medium leading-[1.42] sm:w-[410px] sm:rounded-[14px] lg:w-[360px]">
      <h2 className="text-[26px]">{title}</h2>
      {children}
    </aside>
  );
}
