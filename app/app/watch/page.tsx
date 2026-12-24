import type { Metadata } from "next";
import { ReplayPlayer } from "@/components/replay";
import { Nav } from "@/components/ui";

export const metadata: Metadata = {
  title: "Watch a preorder",
  description: "A whole preorder in about 30 seconds, played back from what happened on Stellar.",
};

type Props = { searchParams: Promise<{ nothing?: string }> };

export default async function Watch({ searchParams }: Props) {
  // The front page links straight to the one where nothing came.
  const first = (await searchParams).nothing === undefined ? 0 : 1;
  return (
    <div className="mx-auto max-w-[1240px] px-5 pb-20 text-[17px] leading-[1.5] sm:px-8">
      <Nav />
      <main>
        <h1 className="mb-3 text-[28px] sm:mb-5 sm:mt-2 sm:text-[44px]">A preorder in 30 seconds</h1>
        <ReplayPlayer key={first} first={first} />
        <p className="mt-8 max-w-[640px] text-[16px] text-soft">
          These three were played on Stellar’s test network on 23 December. We ran the shop and the buyers. Every step
          links to its record. The phone messages are what Ask Nine sends at each step now.
        </p>
      </main>
    </div>
  );
}
