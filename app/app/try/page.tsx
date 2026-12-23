"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Tiles } from "@/components/board";
import { Button, Oops, Screen } from "@/components/ui";
import { PhoneBar, Stage } from "@/components/stage";
import { practicePreorder, sorry } from "@/lib/live";

/** Sets up a fresh practice preorder, so everyone who tries it gets their own. */
export default function Try() {
  const router = useRouter();
  const [problem, setProblem] = useState("");
  const [lit, setLit] = useState(0);
  const started = useRef(false);

  function start() {
    setProblem("");
    practicePreorder().then(
      (id) => router.replace(`/p/${id}`),
      (e) => setProblem(sorry(e)),
    );
  }
  useEffect(() => {
    if (!started.current) start();
    started.current = true;
    const t = setInterval(() => setLit((n) => Math.min(n + 1, 9)), 4500);
    return () => clearInterval(t);
  });

  const setting = (fill: boolean) => (
    <Tiles
      fill={fill}
      alt="Setting up"
      tiles={Array.from({ length: 9 }, (_, i) => ({ n: i + 1, state: i < lit ? "shut" : "empty" }))}
    />
  );

  return (
    <Stage picture={<div className="flex h-full flex-col gap-6 bg-sun p-8"><p className="text-[34px] font-semibold leading-none tracking-[-0.03em]">Finding you nine buyers</p><div className="min-h-0 flex-1">{setting(true)}</div></div>}>
      <PhoneBar practice />
      <Screen actions={problem && <Button onClick={start}>Try again</Button>}>
        <h1 className="text-[32px]">Setting up your practice preorder</h1>
        <p>About 30 seconds. While you wait, here’s what you’ll do:</p>
        <ol className="space-y-3.5">
          {[
            ["Preorder an Ankara two-piece", "with practice money. Most of it is held, not paid."],
            ["Skip to delivery day", "and choose how many really arrived."],
            ["Watch nine buyers vote.", "7 yes pays the shop. 3 or fewer and you get the held part back. In between, more buyers are asked."],
          ].map(([what, more], i) => (
            <li key={what} className="flex gap-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink text-[14px] font-semibold text-white">
                {i + 1}
              </span>
              <span>
                <b>{what}</b> {more}
              </span>
            </li>
          ))}
        </ol>
        {problem ? (
          <Oops>{problem}</Oops>
        ) : (
          <div className="rounded-[24px] bg-sun p-4 lg:hidden">{setting(false)}</div>
        )}
      </Screen>
    </Stage>
  );
}
