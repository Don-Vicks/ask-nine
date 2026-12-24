// A reminder for a phone's own calendar, for anyone who can't get notifications. It has
// nothing about the buyer in it: not their size, their address or which place they hold.
import { dollars, type Preorder } from "./market.ts";

const DAY = 86_400;
const stamp = (time: number) => new Date(time * 1000).toISOString().replace(/[-:]|\.\d+/g, "");
/** Commas, semicolons and new lines mean something in these files. */
const plain = (words: string) => words.replace(/[\\;,]/g, "\\$&").replace(/\s*\n\s*/g, "\\n");

/** A line can only be 75 bytes, so long ones carry on after a space. */
function fold(line: string) {
  const parts = [""];
  for (const letter of line) {
    const last = parts.length - 1;
    if (Buffer.byteLength(parts[last] + letter) > 73) parts.push(letter);
    else parts[last] += letter;
  }
  return parts.join("\r\n ");
}

export function calendar(p: Preorder, link: string, now: number) {
  const { terms: t } = p;
  const event = (name: string, at: bigint, title: string, words: string) => [
    "BEGIN:VEVENT",
    `UID:${name}-${p.id}@asknine`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(Number(at))}`,
    `DTEND:${stamp(Number(at) + 1800)}`,
    `SUMMARY:${plain(title)}`,
    `DESCRIPTION:${plain(`${words}\n${link}`)}`,
    `URL:${link}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:PT0M",
    `DESCRIPTION:${plain(title)}`,
    "END:VALARM",
    "END:VEVENT",
  ];
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Ask Nine//EN",
    ...event("due", t.deliver_by, `Has your ${t.item} come?`, `${t.shop} said it would by now. Open this to see if you’ve been asked.`),
    ...event("last", t.deliver_by + t.grace - BigInt(DAY), `Check on your ${t.item}`, `If the shop hasn’t said it’s delivered by tomorrow, you get ${dollars(t.price - t.upfront + t.bond)} back. Open this to collect it.`),
    "END:VCALENDAR",
  ];
  return `${lines.map(fold).join("\r\n")}\r\n`;
}
