import type { Metadata } from "next";
import { GOODS } from "@/lib/example";
import { Try } from "./try";

export const metadata: Metadata = {
  title: "Practise ordering",
  description: "Preorder with practice money, then see what the nine buyers say.",
};

type Props = { searchParams: Promise<{ item?: string }> };

export default async function Page({ searchParams }: Props) {
  const item = Number((await searchParams).item);
  return <Try key={item} goods={GOODS[item] ?? GOODS[0]} />;
}
