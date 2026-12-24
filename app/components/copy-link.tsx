"use client";

import { useState } from "react";
import { Button, Oops } from "./ui";

/** Copies this page's address, to open somewhere else. */
export function CopyLink({ children }: { children: string }) {
  const [copied, setCopied] = useState(false);
  const [problem, setProblem] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
    } catch {
      setProblem(`Copy this: ${location.href}`);
    }
  }
  return (
    <>
      {problem && <Oops>{problem}</Oops>}
      <Button icon="share" onClick={copy}>
        {copied ? "Copied. Now open your browser" : children}
      </Button>
    </>
  );
}
