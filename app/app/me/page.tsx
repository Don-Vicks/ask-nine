import type { Metadata } from "next";
import { Me } from "./me";

export const metadata: Metadata = {
  title: "My orders",
  description: "What you’ve ordered, what you’re selling, and anything waiting for you.",
};

export default function Page() {
  return <Me />;
}
