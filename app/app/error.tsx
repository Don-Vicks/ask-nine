"use client";

import { Stage } from "@/components/stage";
import { Button, quietLink, Screen } from "@/components/ui";

export default function Broke({ reset }: { reset: () => void }) {
  return (
    <Stage>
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
        <p>Your money and orders aren’t kept on this page, so they’re safe.</p>
      </Screen>
    </Stage>
  );
}
