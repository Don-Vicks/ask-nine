"use client";

// What a buyer sees, or anyone who isn't the shop. This picks the screen, and each stage has its own file.
import { useState } from "react";
import { usePlace } from "@/lib/live";
import { useSaved } from "@/lib/saved";
import { Asking, Picking } from "./buyer/asked";
import { Ended } from "./buyer/ended";
import { Order } from "./buyer/ordering";
import type { Details, Props, Top, Ways } from "./buyer/shared";
import { Waiting } from "./buyer/waiting";
import { BLANK, keepDraft, readDraft } from "./delivery-form";
import { Fingerprint } from "./fingerprint";
import { ItemLine } from "./item";
import { Counting } from "./results";
import { Button, quietLink, Screen, Small, useNow, useTop } from "./ui";

export function BuyerScreen(props: Props) {
  const { p, me, place, looking, selling, practice } = props;
  const now = useNow();
  const { quick } = useSaved();
  const find = usePlace(p.id, me?.address, p.orders);
  const [going, setGoing] = useState(false);
  const [signing, setSigning] = useState(false);
  const [signed, setSigned] = useState(false);
  const [draft, setDraft] = useState(() => readDraft(p.id));
  useTop(signing);
  const details: Details = {
    draft,
    change(next) {
      setDraft(next);
      keepDraft(p.id, next);
    },
    clear() {
      setDraft(BLANK);
      keepDraft(p.id, null);
    },
    going,
    setGoing,
  };
  const top: Top = [<ItemLine key="item" p={p} big />];

  if (signing) {
    return (
      <Fingerprint
        start="back"
        back={() => setSigning(false)}
        done={() => {
          setSigning(false);
          setSigned(true);
        }}
      >
        Then we can find your order.
      </Fingerprint>
    );
  }

  // Without an answer, this could be a buyer looking at a stranger's screen. It stays while we ask again.
  if (me && !selling && find.data === undefined && find.errorUpdateCount > 0) {
    return (
      <Screen
        top={[<ItemLine key="item" p={p} />]}
        actions={
          <Button onClick={() => find.refetch()} disabled={find.isFetching}>
            {find.isFetching ? "Looking…" : "Try again"}
          </Button>
        }
      >
        <h1 className="text-[32px]">We couldn’t check if you’ve ordered this</h1>
        <p>Stellar didn’t answer. If you have ordered, nothing about your order has changed.</p>
      </Screen>
    );
  }

  // One we opened for practice isn't how they'd have ordered for real.
  const signIn = (me && !quick) || practice ? undefined : () => setSigning(true);
  const foot = signIn ? (
    <button type="button" className={quietLink} onClick={signIn}>
      Ordered this, or selling it? Sign in
    </button>
  ) : signed && !place && !looking ? (
    <Small>You’re signed in, but this account hasn’t ordered this.</Small>
  ) : null;
  const ways: Ways = { foot, signIn };

  if (p.status === "Open") {
    return place && me ? (
      <Waiting p={p} me={me} place={place} now={now} practice={practice} details={details} foot={foot} />
    ) : (
      <Order {...props} {...ways} details={details} now={now} />
    );
  }
  if (p.status === "Drawing") return <Picking p={p} place={place} top={top} practice={practice} foot={foot} />;
  if (p.status === "Asking") {
    if (now > Number(p.closes)) return <Counting p={p} you={place} top={top} actions={foot} />;
    return <Asking {...props} {...ways} top={top} now={now} />;
  }
  return <Ended p={p} me={me} place={place} top={top} now={now} practice={practice} foot={foot} />;
}
