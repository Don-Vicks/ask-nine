import type { Metadata } from "next";
import { Suspense } from "react";
import { Glance } from "../glance";
import { Draw } from "./draw";

export const metadata: Metadata = {
  title: "Check the draw",
  description: "Work out again who was asked and what they said, in your own browser.",
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Draw
      id={id}
      first={
        <Suspense fallback={<h1 className="text-[32px]">One moment</h1>}>
          <Glance id={id}>
            <p>
              Your browser is about to check this for itself. It fetches the public random number, picks the buyers
              again and opens their sealed answers.
            </p>
          </Glance>
        </Suspense>
      }
    />
  );
}
