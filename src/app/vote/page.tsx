import { cookies } from "next/headers";
import VoteBallot from "./vote-ballot";
import { VoteCooldownGate } from "./cooldown-gate";

export const dynamic = "force-dynamic";

/* The ballot is behind the same 60-second wait as the home page: while the
   cooldown cookie is still in the future the voter only sees the countdown. */
export default async function VotePage() {
  const jar = await cookies();
  const until = Number(jar.get("ssc_vote_cooldown")?.value || 0);
  const cooldown = Math.max(0, until - Math.floor(Date.now() / 1000));

  if (cooldown > 0) return <VoteCooldownGate seconds={cooldown} />;
  return <VoteBallot />;
}
