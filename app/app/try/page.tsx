"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Parcels } from "@/components/parcels";
import { Button, Oops, Screen } from "@/components/ui";
import { PhoneBar, Stage } from "@/components/stage";
import { practicePreorder, sorry } from "@/lib/live";
import { closeUp } from "@/lib/photos";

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
    <Stage picture={<img src={closeUp("raincoat", 1400)} alt="" className="h-full w-full object-cover object-top" />}>
      <PhoneBar practice />
      <Screen actions={problem && <Button onClick={start}>Try again</Button>}>
        <h1 className="text-[32px]">Setting up your practice preorder</h1>
        <p>About 30 seconds. While you wait, here’s what you’ll do:</p>
        <ol className="space-y-3.5">
          {[
            ["Preorder a jacket", "with practice money. Most of it is held, not paid."],
            ["Skip to delivery day", "and choose how many jackets really arrived."],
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
          <Parcels
            alt="Setting up"
            parcels={Array.from({ length: 9 }, (_, i) => ({ n: i + 1, state: i < lit ? "shut" : "empty" }))}
          />
        )}
      </Screen>
    </Stage>
  );
}
