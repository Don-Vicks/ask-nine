import type { Metadata } from "next";
import { Shop } from "./shop";

export const metadata: Metadata = {
  title: "For shops",
  description: "Take preorders for clothes you sew in batches. Every order is paid before you cut the fabric.",
};

export default function Page() {
  return <Shop />;
}
