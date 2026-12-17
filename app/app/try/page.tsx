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
    const t = setInterval(() => setLit((n) => Math.min(n + 1, 9)), 2500);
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
        <h1 className="text-4xl">Setting up a preorder for you</h1>
        <p>
          It’s a real one, on Stellar’s test network, with practice money. It takes about 20 seconds.
        </p>
        {problem && <Oops>{problem}</Oops>}
      </Screen>
    </Stage>
  );
}
