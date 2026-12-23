/**
 * Prisma seed: creates (or resets) the sample admin account.
 *
 * Run it with:
 *   npx prisma db seed
 *
 * It is safe to run again: the account is looked up by username and updated
 * instead of duplicated, so the password is always reset to the one below.
 */

import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

// Local MySQL used when DATABASE_URL is not set in .env
const DEFAULT_URL = "mysql://root@127.0.0.1:3306/thrufxlf_ssc";
if (!process.env.DATABASE_URL) process.env.DATABASE_URL = DEFAULT_URL;

const ADMIN = {
  username: "admin",
  password: "admin123",
  name: "Sample Admin",
  // "superadmin" is the top role: it sees every account (including other
  // superadmins), and every permission flag below is switched on anyway.
  role: "superadmin",
};

const prisma = new PrismaClient({ log: ["error"] });

async function main() {
  // Same hashing as src/lib/auth.ts (bcrypt, 10 rounds)
  const password = await bcrypt.hash(ADMIN.password, 10);

  const user = await prisma.user.upsert({
    where: { username: ADMIN.username },
    update: {
      password,
      name: ADMIN.name,
      role: ADMIN.role,
      enabled: true,
      canManageAuditLogs: true,
      canManageAccounts: true,
      canDeleteElection: true,
      canExportCsv: true,
      canEditInfo: true,
      canManageVote: true,
      canManageSessions: true,
      canModifyOwnPasswordOnly: false,
    },
    create: {
      username: ADMIN.username,
      password,
      name: ADMIN.name,
      role: ADMIN.role,
      enabled: true,
      canManageAuditLogs: true,
      canManageAccounts: true,
      canDeleteElection: true,
      canExportCsv: true,
      canEditInfo: true,
      canManageVote: true,
      canManageSessions: true,
      canModifyOwnPasswordOnly: false,
    },
  });

  console.log(
    `Seeded superadmin account -> id ${user.id} | username: ${user.username} | password: ${ADMIN.password} | role: ${user.role}`
  );
}

main()
  .catch((error) => {
    console.error("Seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
