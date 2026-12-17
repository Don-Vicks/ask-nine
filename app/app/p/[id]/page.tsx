import type { Metadata } from "next";
import { dollars } from "@/lib/market";
import { market, ready, shelf } from "@/lib/server/setup";
import { PreorderPage } from "./preorder";

type Props = { params: Promise<{ id: string }> };

const PATIENCE_MS = 2000;

/** What a shared link shows. If Stellar's slow, it's the site's own title instead. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(id)) return {};
  const late = new Promise<null>((r) => setTimeout(r, PATIENCE_MS, null));
  const look = <T,>(it: Promise<T>) => Promise.race([it.catch(() => null), late]);
  const [p, listing] = await Promise.all([
    look(market().preorder(BigInt(id))),
    ready().store ? look(shelf().listing(BigInt(id))) : null,
  ]);
  if (!p) return {};

  const { terms: t } = p;
  const title = `${t.item}, ${dollars(t.price)}`;
  const description = `Preorder from ${t.shop}. ${dollars(t.price - t.upfront)} of it stays locked until buyers say it came.`;
  const images = listing?.photo ? [{ url: `/api/preorders/${id}/photo?${listing.photo}`, alt: t.item }] : undefined;
  return {
    title,
    description,
    openGraph: { type: "website", siteName: "Ask Nine", title, description, images },
    twitter: { card: images ? "summary_large_image" : "summary", title, description, images },
  };
}

export default async function Page({ params }: Props) {
  return <PreorderPage id={(await params).id} />;
}
