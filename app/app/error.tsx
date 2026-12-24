"use client";

import { PhoneBar, Stage } from "@/components/stage";
import { Button, quietLink, Screen } from "@/components/ui";

export default function Broke({ reset }: { reset: () => void }) {
  return (
    <Stage steps={<PhoneBar />}>
      <Screen
        actions={
          <>
            <Button onClick={reset}>Try again</Button>
            {/* A full load, in case what broke is still in memory. */}
            <a href="/" className={quietLink}>
              Go to the start
            </a>
          </>
        }
      >
        <h1 className="text-[32px]">This page stopped working</h1>
        <p>Your orders and money are on Stellar, not on this page.</p>
      </Screen>
    </Stage>
  );
}
