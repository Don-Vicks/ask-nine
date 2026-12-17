"use client";

import { type ReactNode, useEffect, useState } from "react";
import { passkeysWork } from "@/lib/account";
import { openMine, sorry } from "@/lib/live";
import { Icon } from "./doors";
import { Button, Oops, quietLink, Screen, Small } from "./ui";

/** Makes someone's account. Their fingerprint or face is the only key to it. */
export function Fingerprint({
  back,
  done,
  children,
}: {
  back: () => void;
  done: () => void;
  children: ReactNode;
}) {
  const [works, setWorks] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    passkeysWork().then(setWorks);
  }, []);

  async function go(how: "passkey" | "browser") {
    setBusy(true);
    setProblem("");
    try {
      await openMine(how);
      done();
    } catch (e) {
      setProblem(sorry(e));
      setBusy(false);
    }
  }

  return (
    <Screen
      back={back}
      actions={
        <>
          {problem && <Oops>{problem}</Oops>}
          {busy ? (
            <Button disabled>Opening your account…</Button>
          ) : works === false ? (
            <>
              <Button onClick={() => go("browser")}>Carry on without one</Button>
              <Small>
                This browser can’t use a fingerprint, so your key stays in the browser. That’s fine for
                practice.
              </Small>
            </>
          ) : (
            <>
              <Button icon="finger" onClick={() => go("passkey")} disabled={works === null}>
                Use my fingerprint
              </Button>
              <Small>Or your face, if that’s how you unlock this device.</Small>
              <button type="button" className={quietLink} onClick={() => go("browser")}>
                Practise without it
              </button>
            </>
          )}
        </>
      }
    >
      <div className="mb-5 mt-12 flex size-[104px] items-center justify-center rounded-full bg-lit">
        <Icon name="finger" size={58} weight={1.8} />
      </div>
      <h1 className="text-[38px]">Your fingerprint is your key</h1>
      <p className="text-lg">{children}</p>
    </Screen>
  );
}
