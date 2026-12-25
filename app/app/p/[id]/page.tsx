import type { Metadata } from "next";
import { Suspense } from "react";
import { ready, shelf } from "@/lib/server/setup";
import { SHARE } from "@/lib/share";
import { price } from "@/lib/words";
import { find, Glance, say, soon } from "./glance";
import { PreorderPage } from "./preorder";

type Props = { params: Promise<{ id: string }> };

/** What a shared link shows. If Stellar's slow, it's only the number. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const p = await find(id);
  if (!p) return { title: `Preorder ${id}` };
  const listing = ready().store ? await soon(shelf().listing(p.id)) : null;

  const { terms: t } = p;
  const title = `${t.item}, ${price(t.price)}`;
  const description = `Preorder from ${t.shop}. ${say(p)}`;
  const images = listing?.photo ? [{ url: `/api/preorders/${id}/photo?${listing.photo}`, alt: t.item }] : SHARE;
  return {
    title,
    description,
    openGraph: { type: "website", siteName: "Ask Nine", title, description, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  return (
    <PreorderPage
      id={id}
      first={
        <Suspense fallback={<h1 className="text-[32px]">One moment</h1>}>
          <Glance id={id} />
        </Suspense>
      }
    />
  );
}
