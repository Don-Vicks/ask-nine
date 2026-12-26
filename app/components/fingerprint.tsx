"use client";

import { type ReactNode, useEffect, useState } from "react";
import { passkeysWork } from "@/lib/account";
import { market, openMine, signIn, sorry } from "@/lib/live";
import { useSaved } from "@/lib/saved";
import { CopyLink } from "./copy-link";
import { Icon } from "./icons";
import { Button, Oops, quietLink, Screen, Small } from "./ui";

/** Links opened inside these apps get a browser of the app's own, with its own memory. */
const IN_APP = /Instagram|FBAN|FBAV|FB_IAB|WhatsApp|musical_ly|TikTok|BytedanceWebview|; wv\)/;

type Way = "new" | "back" | "browser";

/** Makes someone's account, or finds the one they have. Their fingerprint or face is the only key to it. */
export function Fingerprint({
  back,
  done,
  children,
  start = "new",
}: {
  back: () => void;
  done: () => void;
  children: ReactNode;
  /** Which of the two to offer first. */
  start?: "new" | "back";
}) {
  const { opening } = useSaved();
  const [works, setWorks] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<Way | null>(null);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    passkeysWork().then(setWorks);
    market().chain.warmUp();
  }, []);

  async function go(way: Way) {
    setBusy(way);
    setProblem("");
    try {
      await (way === "back" ? signIn() : openMine(way === "new" ? "passkey" : "browser"));
      done();
    } catch (e) {
      setProblem(wrong(e, way));
      setBusy(null);
    }
  }

  const inApp = works === false && IN_APP.test(navigator.userAgent);
  const returning = start === "back";
  const makeOne = opening ? "Finish my account" : returning ? "Make a new account" : "Use my fingerprint";
  return (
    <Screen
      back={busy ? undefined : back}
      top={busy ? [""] : undefined}
      actions={
        <>
          {problem && <Oops>{problem}</Oops>}
          {busy ? (
            <Button disabled>{busy === "back" ? "Finding your account…" : "Opening your account…"}</Button>
          ) : works === false ? (
            <>
              {inApp && <CopyLink>Copy the link</CopyLink>}
              <Button look={inApp ? "line" : undefined} onClick={() => go("browser")}>
                Carry on {inApp ? "here anyway" : "without one"}
              </Button>
              <Small>That account only works in this browser. Clear the browser, and it’s gone.</Small>
              <Button look="line" onClick={() => go("back")}>
                I already have one
              </Button>
            </>
          ) : (
            <>
              <Button icon="finger" onClick={() => go(start)} disabled={works === null}>
                {returning ? "Use my fingerprint" : makeOne}
              </Button>
              <Button look="line" onClick={() => go(returning ? "new" : "back")} disabled={works === null}>
                {returning ? makeOne : "I already have one"}
              </Button>
              <div className="text-center">
                <button type="button" className={quietLink} onClick={() => go("browser")}>
                  Carry on without a fingerprint
                </button>
                <Small>That account only works in this browser.</Small>
              </div>
            </>
          )}
        </>
      }
    >
      <div className="mb-5 mt-8 flex size-[104px] items-center justify-center rounded-full bg-sun text-ink">
        <Icon name="finger" size={58} weight={1.8} />
      </div>
      <h1 className="text-[32px]">
        {inApp ? "Open this in your browser" : works === false ? "No fingerprint here" : returning ? "Welcome back" : "Make your account"}
      </h1>
      <p>
        {inApp
          ? "You’re inside another app. An account made here stays here, so you might not find your order again. Copy the link and open it in Chrome or Safari."
          : works === false ? "This browser can’t check your fingerprint or your face." : children}
      </p>
      {!returning && !inApp && (
        <p>
          You get a Stellar account of your own. What you pay comes out of it, and anything you’re paid or refunded goes
          into it. There’s no wallet app to install.
        </p>
      )}
      {works !== false && <Small>Use your face instead, if that’s how you unlock this device.</Small>}
    </Screen>
  );
}

function wrong(e: unknown, way: Way) {
  // Phones say this when someone cancels, and when there's no account to offer.
  // They don't say which.
  if (e instanceof DOMException && e.name === "NotAllowedError") {
    return way === "back"
      ? "We didn’t get your fingerprint. Try again, or make a new account if you don’t have one."
      : "We didn’t get your fingerprint, so nothing was made. Try again when you’re ready.";
  }
  return sorry(e);
}
