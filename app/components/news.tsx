"use client";

// What the shop tells its buyers while they wait.
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { Person } from "@/lib/chain";
import { sorry } from "@/lib/live";
import type { Preorder } from "@/lib/market";
import { saveRun, useSaved } from "@/lib/saved";
import { LONGEST_NEWS, newsPhotoUrl, postNews, useLatest } from "@/lib/shop";
import { PhotoInput } from "./photo-input";
import { Button, day, Oops, Screen, Small } from "./ui";

export function News({ p }: { p: Preorder }) {
  const live = useLatest(p.id).news;
  const news = useSaved().runs[String(p.id)]?.news ?? live;
  if (!news.length) return null;
  return (
    <section aria-labelledby="news">
      <h2 id="news" className="mb-2 text-[20px]">
        From the shop
      </h2>
      <ul className="space-y-2.5">
        {news.map(({ at, words, photo }) => (
          <li key={at} className="break-words rounded-box bg-wall px-4.5 py-3.5">
            <span className="block text-[14px] text-soft">{day(BigInt(Math.floor(at / 1000)))}</span>
            <span className="whitespace-pre-line">{words}</span>
            {photo && (
              <img src={newsPhotoUrl(p.id, { at })} alt="Photo from the shop" loading="lazy" className="mt-3 max-h-[460px] w-full rounded-[12px] object-contain" />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PostNews({ p, me, practice, back }: { p: Preorder; me: Person; practice: boolean; back: () => void }) {
  const before = useSaved().runs[String(p.id)]?.news ?? [];
  const client = useQueryClient();
  const [words, setWords] = useState("");
  const [photo, setPhoto] = useState("");
  const [preparing, setPreparing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function post() {
    if (practice) {
      saveRun(p.id, { news: [{ at: Date.now(), words: words.trim() }, ...before] });
      return back();
    }
    setBusy(true);
    setProblem("");
    try {
      await postNews(me, p.id, words.trim(), photo || undefined);
      await client.invalidateQueries({ queryKey: ["news", String(p.id)] });
      back();
    } catch (e) {
      setProblem(sorry(e));
      setBusy(false);
    }
  }

  return (
    <Screen
      back={busy ? undefined : back}
      top={busy ? [""] : undefined}
      actions={
        <>
          {problem && <Oops>{problem}</Oops>}
          <Button onClick={post} disabled={busy || preparing || !words.trim()}>
            {busy ? "Posting…" : preparing ? "One moment…" : "Post it"}
          </Button>
          <Small>Anyone with the link can see it, and you can’t take it back.</Small>
        </>
      }
    >
      <h1 className="text-[32px]">Tell your buyers how it’s going</h1>
      <label className="block text-[15px] font-semibold">
        Update
        <textarea
          className="mt-1 block w-full rounded-box border-[1.5px] border-line bg-white px-4 py-3 text-[17px] font-normal leading-snug placeholder:text-soft/80"
          rows={4}
          maxLength={LONGEST_NEWS}
          placeholder="The fabric’s here and we’ve started cutting."
          value={words}
          onChange={(e) => setWords(e.target.value)}
        />
      </label>
      {!practice && <PhotoInput value={photo} onChange={setPhoto} onBusy={setPreparing} />}
      <News p={p} />
    </Screen>
  );
}
