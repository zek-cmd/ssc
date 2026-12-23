import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { requireVoter, getSessionUser } from "@/lib/auth";
import { ensureVoterSession } from "@/lib/guest";
import { getSwitch } from "@/lib/settings";

/** The old VoteController set $_SESSION['global_vote_cooldown_until'] = time() + 60
    so the next voter gets 60 seconds to take the seat. The cookie is the same idea. */
const COOLDOWN_SECONDS = 60;
function setVoteCooldown(res: NextResponse) {
  res.cookies.set("ssc_vote_cooldown", String(Math.floor(Date.now() / 1000) + COOLDOWN_SECONDS), {
    path: "/",
    maxAge: COOLDOWN_SECONDS,
    sameSite: "lax",
  });
  return res;
}

/** Same Cloudflare Turnstile check the PHP VoteController ran. */
async function turnstileOk(token: string | undefined) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (!token) return false;
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret, response: token }),
    });
    const data = await res.json();
    return !!data.success;
  } catch {
    return false;
  }
}

/** GET election ballot: positions with their candidates and partylists. */
export async function GET() {
  if (!(await requireVoter()))
    return NextResponse.json(
      { success: false, error: "Session expired" },
      { status: 401 }
    );
  const sw = await getSwitch();
  if (!sw.enable_vote)
    return NextResponse.json(
      { success: false, error: "Voting is currently closed" },
      { status: 503 }
    );
  const positions = await prisma.position.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      candidates: {
        include: { partylist: true },
        orderBy: [{ name: "asc" }],
      },
    },
  });
  const sections = await prisma.section.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true },
  });
  return NextResponse.json({
    success: true,
    data: positions,
    sections,
    isTestVote: !!sw.enable_test_vote,
  });
}

/**
 * POST { selections: { [positionId]: candidateId }, name, email, sectionId }
 * Mirrors VoteController::submitVote. vote_counts is maintained by the
 * MySQL triggers on vote_details, exactly like in the PHP system.
 */
export async function POST(req: Request) {
  const voter = await ensureVoterSession(await getSessionUser());
  if (!voter)
    return NextResponse.json(
      { success: false, error: "Session expired" },
      { status: 401 }
    );
  const sw = await getSwitch();
  if (!sw.enable_vote)
    return NextResponse.json(
      { success: false, error: "Voting is currently closed" },
      { status: 503 }
    );

  const body = await req.json().catch(() => ({}));

  if (!(await turnstileOk(body.turnstileToken)))
    return NextResponse.json(
      { success: false, error: "Bot check failed. Please try again." },
      { status: 403 }
    );

  const selections: Record<string, number> = body.selections || {};
  let name = String(body.name || "").trim();
  let email = String(body.email || "").trim();
  let sectionId: number | null = body.sectionId ? Number(body.sectionId) : null;
  const isTestVote = !!sw.enable_test_vote;

  if (!isTestVote) {
    if (!name)
      return NextResponse.json({ success: false, error: "Please enter your full name" }, { status: 422 });
    if (!email)
      return NextResponse.json({ success: false, error: "Please enter your email address" }, { status: 422 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return NextResponse.json({ success: false, error: "Please enter a valid email address" }, { status: 422 });
    if (!sectionId || !(await prisma.section.findUnique({ where: { id: sectionId } })))
      return NextResponse.json({ success: false, error: "Please select your section" }, { status: 422 });
  } else {
    name = "TEST VOTE";
    email = "";
    sectionId = null;
  }

  const entries = Object.entries(selections).map(([p, c]) => [Number(p), Number(c)] as const);
  if (entries.length === 0)
    return NextResponse.json({ success: false, error: "Please select a candidate for each position" }, { status: 422 });
  const positionCount = await prisma.position.count();
  if (entries.length < positionCount)
    return NextResponse.json({ success: false, error: "Please select a candidate for each position" }, { status: 422 });

  for (const [positionId, candidateId] of entries) {
    const ok = await prisma.candidate.findFirst({ where: { id: candidateId, positionId } });
    if (!ok)
      return NextResponse.json({ success: false, error: "Invalid candidate selection" }, { status: 422 });
  }

  const voterIdentifier = randomBytes(6).toString("hex");
  try {
    const vote = await prisma.$transaction(async (tx) => {
      const v = await tx.vote.create({
        data: { voterIdentifier, voterName: name, email: email || null, sectionId },
      });
      for (const [positionId, candidateId] of entries) {
        await tx.voteDetail.create({ data: { voteId: v.id, positionId, candidateId } });
      }
      return v;
    });

    // Queue the receipt email like the PHP system (email_queue table).
    // The sending cron/worker's job is unchanged; rows are picked up there.
    if (email && !isTestVote) {
      const named: Record<string, unknown> = {};
      for (const [positionId, candidateId] of entries) {
        const c = await prisma.candidate.findUnique({
          where: { id: candidateId },
          include: { position: true, partylist: true },
        });
        if (c)
          named[c.position.name] = {
            candidate_name: c.name,
            partylist_name: c.partylist?.name || "",
            partylist_badge_color: c.partylist?.badgeColor || "#1e40af",
            partylist_badge_text_color: c.partylist?.badgeTextColor || "#ffffff",
          };
      }
      await prisma.emailQueue.create({
        data: {
          studentId: voterIdentifier,
          email,
          voteData: JSON.stringify({
            voted_at: new Date().toISOString(),
            named_vote_data: named,
          }),
          status: "pending",
        },
      });
    }

    return setVoteCooldown(
      NextResponse.json({
        success: true,
        message: "Vote submitted successfully",
        voterIdentifier: vote.id ? voterIdentifier : voterIdentifier,
      })
    );
  } catch (e) {
    console.error(e);
    return NextResponse.json({ success: false, error: "Could not save your vote" }, { status: 500 });
  }
}
