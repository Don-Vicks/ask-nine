import { say } from "@/lib/server/http";
import { ready } from "@/lib/server/setup";

// Asked of the running server, because that's where the settings are.
export const dynamic = "force-dynamic";

/** What this server has been set up to do. */
export const GET = () => say(ready());
