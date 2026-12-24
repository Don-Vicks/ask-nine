import type { Metadata } from "next";
import { PhoneBar, Stage } from "@/components/stage";
import { ButtonLink, Screen } from "@/components/ui";

export const metadata: Metadata = { title: "Nothing here" };

export default function NotFound() {
  return (
    <Stage steps={<PhoneBar />}>
      <Screen
        actions={<ButtonLink href="/">Go to the start</ButtonLink>}
      >
        <h1 className="text-[32px]">There’s nothing here</h1>
        <p>Check the link you were sent.</p>
      </Screen>
    </Stage>
  );
}
