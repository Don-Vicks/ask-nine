import { Doors } from "@/components/doors";
import { Stage } from "@/components/stage";
import { ButtonLink, Screen } from "@/components/ui";

export default function NotFound() {
  return (
    <Stage>
      <Screen
        ground="pale"
        picture={
          <Doors
            alt=""
            className="mx-auto w-[60%] pt-8"
            onLight
            doors={Array.from({ length: 9 }, (_, i) => ({ n: i, state: "empty" }))}
          />
        }
        actions={<ButtonLink href="/">Go to the start</ButtonLink>}
      >
        <h1 className="text-[32px]">There’s nothing here</h1>
        <p>Check the link you were sent.</p>
      </Screen>
    </Stage>
  );
}
