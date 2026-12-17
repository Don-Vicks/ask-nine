import type { Metadata } from "next";
import { Draw } from "./draw";

export const metadata: Metadata = {
  title: "Check the draw",
  description: "Work out again who was asked and what they said, in your own browser.",
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <Draw id={(await params).id} />;
}
