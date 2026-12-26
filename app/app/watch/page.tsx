import type { Metadata } from "next";
import { ReplayPlayer } from "@/components/replay";
import { Nav } from "@/components/ui";

export const metadata: Metadata = {
  title: "Watch a whole preorder",
  description: "A whole preorder in under a minute, played back from what happened on Stellar.",
};

type Props = { searchParams: Promise<{ nothing?: string; few?: string; nobond?: string }> };

export default async function Watch({ searchParams }: Props) {
  // The front page links straight to the one where nothing came, and the README to the one where few reply.
  // ?nobond is the one where nothing came and the shop had put up no bond.
  const { nothing, few, nobond } = await searchParams;
  const first = nothing !== undefined ? 1 : few !== undefined ? 3 : nobond !== undefined ? 4 : 0;
  return (
    <div className="mx-auto max-w-[1240px] px-5 pb-20 text-[17px] leading-[1.5] sm:px-8">
      <Nav />
      <main>
        <h1 className="mb-3 text-[28px] sm:mb-5 sm:mt-2 sm:text-[44px]">Watch a whole preorder</h1>
        <ReplayPlayer key={first} first={first} />
        <p className="mt-8 max-w-[640px] text-[16px] text-soft">
          All five were played on Stellar’s test network, and we ran the shop and the buyers. “It’s close” is from 23
          December, three are from 25 December and “No bond” is from 26 December. In “It’s close”,
          our practice contract played 39 of the 40 buyers. In the others, every buyer signed with a key of its own. In “Few reply”, 12 of the 40 would ever reply, and one of those lied. We settled that before
          anyone was picked. Every step links to its record. The phone messages are what Ask Nine sends at each step now.
        </p>
      </main>
    </div>
  );
}
