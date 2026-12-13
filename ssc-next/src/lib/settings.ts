import { prisma } from "./prisma";

export type VotingSwitch = {
  enable_vote: number;
  enable_login: number;
  enable_guest: number;
  enable_site: number;
  enable_test_vote: number;
};

const DEFAULTS: VotingSwitch = {
  enable_vote: 1,
  enable_login: 1,
  enable_guest: 1,
  enable_site: 1,
  enable_test_vote: 0,
};

/** votingswitch table has no primary key, so it is read/written with raw SQL. */
export async function getSwitch(): Promise<VotingSwitch> {
  const rows = await prisma.$queryRawUnsafe<VotingSwitch[]>(
    "SELECT enable_vote, enable_login, enable_guest, enable_site, enable_test_vote FROM votingswitch LIMIT 1"
  );
  return rows[0] ?? DEFAULTS;
}

export async function updateSwitch(patch: Partial<VotingSwitch>) {
  const current = await getSwitch();
  const next = { ...current, ...patch };
  const count = await prisma.$queryRawUnsafe<{ c: bigint }[]>(
    "SELECT COUNT(*) as c FROM votingswitch"
  );
  if (Number(count[0]?.c ?? 0) === 0) {
    await prisma.$executeRawUnsafe(
      "INSERT INTO votingswitch (enable_vote, enable_login, enable_guest, enable_site, enable_test_vote) VALUES (?, ?, ?, ?, ?)",
      next.enable_vote,
      next.enable_login,
      next.enable_guest,
      next.enable_site,
      next.enable_test_vote
    );
  } else {
    await prisma.$executeRawUnsafe(
      "UPDATE votingswitch SET enable_vote=?, enable_login=?, enable_guest=?, enable_site=?, enable_test_vote=? LIMIT 1",
      next.enable_vote,
      next.enable_login,
      next.enable_guest,
      next.enable_site,
      next.enable_test_vote
    );
  }
  return next;
}
