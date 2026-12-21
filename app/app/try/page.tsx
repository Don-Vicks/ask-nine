"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Doors } from "@/components/doors";
import { Button, Oops, Screen } from "@/components/ui";
import { Stage } from "@/components/stage";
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

  return (
    <Stage>
      <Screen
        ground="wall"
        picture={
          <Doors
            className="mx-auto w-[70%] pt-8"
            alt="Nine doors"
            doors={[12, 31, 47, 68, 90, 113, 134, 158, 186].map((n, i) => ({
              n,
              state: i < lit ? "asked" : "shut",
            }))}
          />
        }
        actions={problem && <Button onClick={start}>Try again</Button>}
      >
        <h1 className="text-[32px]">Setting up your practice preorder</h1>
        <p>About 30 seconds. While you wait, here’s what you’ll do:</p>
        <ol className="space-y-2.5">
          {[
            ["Preorder a jacket", "with practice money. Most of it is held, not paid."],
            ["Skip to delivery day", "and choose how many jackets really arrived."],
            ["Watch nine buyers vote", "7 yes pays the shop. 3 or fewer and you get the held part back. In between, 12 more are asked."],
          ].map(([what, more], i) => (
            <li key={what} className="flex gap-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-[13px] text-white">
                {i + 1}
              </span>
              <span>
                <b>{what}</b> {more}
              </span>
            </li>
          ))}
        </ol>
        {problem && <Oops>{problem}</Oops>}
      </Screen>
    </Stage>
  );
}
