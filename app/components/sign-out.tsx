"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { Person } from "@/lib/chain";
import { onlyHere, signOut } from "@/lib/live";
import { Button, quietLink } from "./ui";

export function SignOut({ me }: { me: Person }) {
  const [sure, setSure] = useState(false);
  const queries = useQueryClient();
  const leave = () => {
    signOut();
    // Addresses and orders shouldn't stay behind for the next person.
    queries.clear();
    window.scrollTo(0, 0);
  };
  if (!sure) {
    const go = () => (onlyHere(me) ? setSure(true) : leave());
    return (
      <button type="button" onClick={go} className={`${quietLink} mt-3`}>
        Sign out
      </button>
    );
  }
  return (
    <div role="group" aria-labelledby="lose" className="mt-5 space-y-3 rounded-box bg-wall p-5">
      <h3 id="lose" className="text-[26px]">
        You won’t be able to get back in
      </h3>
      <p>
        This account has no fingerprint, so only this browser can open it. Sign out, and its orders, sales and
        test money are gone for good.
      </p>
      <Button look="ink" autoFocus onClick={() => setSure(false)}>
        Stay signed in
      </Button>
      <Button look="line" onClick={leave}>
        Sign out and lose it
      </Button>
    </div>
  );
}
