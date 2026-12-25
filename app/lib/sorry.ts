// What to tell someone when something didn't work.
import { ContractError } from "./chain.ts";

const SAID: Record<number, string> = {
  5: "It’s not taking orders any more.",
  6: "The last place just went.",
  7: "You’ve already got a place.",
  9: "It’s still taking orders.",
  16: "Time’s up for answers.",
};

export function sorry(e: unknown) {
  if (e instanceof ContractError) return SAID[e.code] ?? "That can’t be done right now. Try again.";
  if (e instanceof DOMException) return "Your phone didn’t finish that. Try again.";
  if (e instanceof Error && e.message.startsWith("HostError")) return "That can’t be done right now. Try again.";
  if (e instanceof Error && !("isAxiosError" in e)) return e.message;
  return "The connection dropped. Try again.";
}
