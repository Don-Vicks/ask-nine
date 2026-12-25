"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Stage } from "@/components/stage";
import { Screen } from "@/components/ui";
import { Sell } from "./sell";

export default function Page() {
  return (
    <Suspense
      fallback={
        <Stage>
          <Screen>
            <h1 className="text-[34px]">Open a preorder</h1>
            <p>Say what you’re making, the price, and how many. Then share the link with your customers.</p>
          </Screen>
        </Stage>
      }
    >
      <Choose />
    </Suspense>
  );
}

function Choose() {
  const asked = useSearchParams();
  const practice = asked.has("practice");
  const again = (!practice && /^\d{1,18}$/.exec(asked.get("again") ?? "")?.[0]) || "";
  return <Sell key={`${practice} ${again}`} practice={practice} again={again} />;
}
