"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Nav } from "@/components/ui";
import examples from "@/lib/examples.json";
import { useSaved } from "@/lib/saved";

export default function Find() {
  const router = useRouter();
  const [id, setId] = useState("");
  const [wrong, setWrong] = useState(false);
  const { runs } = useSaved();
  const mine = Object.keys(runs).reverse().slice(0, 5);
  return (
    <div className="min-h-dvh bg-pale text-lg font-medium leading-[1.45]">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-8">
        <Nav />
        <main className="max-w-[640px] pb-20 pt-8">
          <h1 className="text-[44px] sm:text-[56px]">Check a draw</h1>
          <p className="mb-8 mt-5 text-xl">
            Your browser will fetch the random number itself, pick the nine again, and open the answers. It
            doesn’t take our word for anything.
          </p>
          <form
            className="flex items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              const ok = /^\d{1,18}$/.test(id.trim());
              setWrong(!ok);
              if (ok) router.push(`/p/${id.trim()}/draw`);
            }}
          >
            <label className="flex-1 text-base font-semibold">
              Preorder number
              <input
                value={id}
                onChange={(e) => setId(e.target.value)}
                inputMode="numeric"
                aria-invalid={wrong}
                aria-describedby={wrong ? "wrong" : undefined}
                className="mt-1 h-[58px] w-full rounded-box border-2 border-ink bg-white px-4 text-xl font-semibold"
              />
            </label>
            <Button type="submit" className="!w-auto">
              Check it
            </Button>
          </form>
          {wrong && (
            <p id="wrong" role="alert" className="mt-3 text-base font-semibold">
              Type just the number, like 12. It’s at the end of the preorder’s link.
            </p>
          )}
          {mine.length > 0 && (
            <List title="Yours" items={mine.map((id) => ({ id, what: runs[id].practice ? "One you tried" : "A real one" }))} />
          )}
          <List title="Or try one of these" items={examples} />
        </main>
      </div>
    </div>
  );
}

const List = ({ title, items }: { title: string; items: { id: string; what: string }[] }) => (
  <section className="mt-11">
    <h2 className="mb-3 text-[26px]">{title}</h2>
    <ul>
      {items.map(({ id, what }) => (
        <li key={id} className="border-t-2 border-rule">
          <Link href={`/p/${id}/draw`} className="flex min-h-14 items-center justify-between gap-4 hover:underline">
            <span className="font-semibold">{what}</span>
            <span className="whitespace-nowrap font-extrabold">Number {id}</span>
          </Link>
        </li>
      ))}
    </ul>
  </section>
);
