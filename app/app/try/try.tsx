"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { PhoneBar, Stage } from "@/components/stage";
import { Button, Oops, Screen } from "@/components/ui";
import type { Goods } from "@/lib/example";
import { practicePreorder, SETTING_UP, sorry } from "@/lib/live";
import { dollars } from "@/lib/market";
import { photo } from "@/lib/photos";
import { price } from "@/lib/words";

/** Sets up a fresh practice preorder, so everyone who tries it gets their own. */
export function Try({ goods }: { goods: Goods }) {
  const router = useRouter();
  const [problem, setProblem] = useState("");
  const [at, setAt] = useState(0);
  const started = useRef(false);
  // It carries on after they leave, and mustn't take them away from whatever they went to.
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  function start() {
    setProblem("");
    practicePreorder(goods, setAt).then(
      (id) => {
        if (!here.current) return;
        setAt(SETTING_UP.length);
        router.replace(`/p/${id}`);
      },
      (e) => setProblem(sorry(e)),
    );
  }
  useEffect(() => {
    if (!started.current) start();
    started.current = true;
  });

  const upfront = (goods.price * 3n) / 10n;
  const picture = <img src={photo(goods.photo, 1400)} alt={`${goods.item}, an example photo`} className={`h-full w-full object-cover ${goods.at}`} />;
  return (
    <Stage
      picture={
        <>
          {picture}
          <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-[13px] font-semibold text-ink">Example photo</span>
        </>
      }
    >
      <PhoneBar practice />
      <Screen actions={problem && <Button onClick={start}>Try again</Button>}>
        <div className="flex items-center gap-5">
          <div className="aspect-[4/5] w-[128px] shrink-0 overflow-hidden rounded-[24px] bg-wall lg:hidden">{picture}</div>
          <div className="space-y-2">
            <h1 className="text-[27px] lg:text-[32px]">Setting up your practice preorder</h1>
            <p>
              <b className="block">{goods.item}</b> {price(goods.price)}
            </p>
            <p className="text-[14px] text-soft lg:hidden">Example photo</p>
          </div>
        </div>
        <ol aria-label="Setting up" className="space-y-3 rounded-[24px] bg-sun p-5">
          {SETTING_UP.map((name, i) => (
            <li key={name} aria-current={i === at ? "step" : undefined} className={`flex items-center gap-3 ${i === at ? "font-semibold" : ""}`}>
              <span className={`flex size-7 shrink-0 items-center justify-center rounded-full border-[1.5px] border-ink ${i < at ? "bg-ink text-white" : ""}`}>
                {i < at && <Icon name="tick" size={16} />}
                {i === at && <span className={`size-3 rounded-full bg-ink ${problem ? "" : "animate-pulse"}`} />}
              </span>
              <span>
                {name}
                {i < at && <span className="sr-only">, done</span>}
              </span>
            </li>
          ))}
        </ol>
        {problem ? (
          <Oops>{problem}</Oops>
        ) : (
          <>
            <p>About 30 seconds. Then you’ll:</p>
            <ol className="list-decimal space-y-2 pl-5 marker:font-semibold">
              <li>
                <b>Order it with practice money.</b> {dollars(goods.price - upfront)} of the {dollars(goods.price)} is held,
                not paid.
              </li>
              <li>
                <b>Skip to delivery day,</b> and choose how many really arrived.
              </li>
              <li>
                <b>Watch nine buyers get asked.</b> 7 yes pays the shop. 3 or fewer and you get the held part back, and
                the shop’s bond. In between, more buyers are asked.
              </li>
            </ol>
          </>
        )}
      </Screen>
    </Stage>
  );
}
