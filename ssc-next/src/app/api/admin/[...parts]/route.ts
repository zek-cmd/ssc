import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, adminPermissions, audit, hashPassword, verifyPassword, getSessionUser, securityEvent } from "@/lib/auth";
import { getSwitch, updateSwitch } from "@/lib/settings";
import { accountAccess } from "@/lib/accounts";

const ENTITIES = ["positions", "candidates", "partylists", "sections", "users"] as const;
type Entity = (typeof ENTITIES)[number];

// Only these fields may be written from the client, per entity.
const FIELDS: Record<Entity, string[]> = {
  positions: ["name", "description", "sortOrder"],
  partylists: ["name", "description", "badgeColor", "badgeTextColor", "sortOrder"],
  candidates: ["name", "platform", "positionId", "partylistId", "imagePath", "isDefaultWinner"],
  sections: ["name", "sortOrder"],
  users: ["username", "name", "role", "enabled", "canManageAuditLogs", "canManageAccounts", "canDeleteElection", "canExportCsv", "canEditInfo", "canManageVote", "canManageSessions", "canModifyOwnPasswordOnly"],
};

/* Audit rows keep the readable field map, never the raw table row: ids,
   hashed passwords and timestamps would otherwise end up in Old/New Values. */
const AUDIT_SKIP = new Set([
  "id",
  "password",
  "createdAt",
  "updatedAt",
  "sortOrder",
]);

function describe(row: any): Record<string, unknown> | null {
  if (!row) return null;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (AUDIT_SKIP.has(k)) continue;
    if (v === null || v === undefined || v === "") continue;
    if (typeof v === "object") continue;
    if (typeof v === "boolean") {
      out[k] = v ? "Yes" : "No";
      continue;
    }
    out[k] = v;
  }
  return Object.keys(out).length ? out : null;
}

function delegate(entity: Entity): any {
  switch (entity) {
    case "positions": return prisma.position;
    case "candidates": return prisma.candidate;
    case "partylists": return prisma.partylist;
    case "sections": return prisma.section;
    case "users": return prisma.user;
  }
}

function clean(entity: Entity, body: any, isUpdate: boolean) {
  const data: any = {};
  for (const k of FIELDS[entity]) {
    if (body[k] !== undefined) data[k] = body[k];
  }
  if (entity === "candidates") {
    if (data.positionId !== undefined) data.positionId = Number(data.positionId);
    if (data.partylistId !== undefined) data.partylistId = data.partylistId ? Number(data.partylistId) : null;
    if (data.isDefaultWinner !== undefined) data.isDefaultWinner = !!data.isDefaultWinner;
  }
  if ((entity === "positions" || entity === "partylists" || entity === "sections") && data.sortOrder !== undefined)
    data.sortOrder = Number(data.sortOrder);
  if (entity === "users" && body.password) data._password = String(body.password);
  if (entity === "users" && !isUpdate) data._password = String(body.password || "");
  return data;
}

async function listEntity(entity: Entity, access?: "full" | "manage" | "password" | "none", meId?: number) {
  const d = delegate(entity);
  if (entity === "candidates")
    return d.findMany({
      include: { position: { select: { id: true, name: true } }, partylist: { select: { id: true, name: true } } },
      orderBy: [{ positionId: "asc" }, { name: "asc" }],
    });
  if (entity === "users") {
    /* The old AccountController narrowed the list per access level: a plain
       manager never saw superadmin rows, and a password-only admin saw just
       voter accounts plus its own row. */
    let where: any = undefined;
    if (access === "manage") where = { role: { not: "superadmin" } };
    if (access === "password") where = { OR: [{ role: "voter" }, { id: meId ?? -1 }] };
    const rows = await d.findMany({ where, orderBy: { createdAt: "desc" } });
    return rows.map(({ password, ...rest }: any) => rest);
  }
  return d.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
}

// Positions and partylists may only be deleted while no candidate is assigned to them.
async function deleteBlocked(entity: Entity, ids: number[]): Promise<string | null> {
  if (entity !== "positions" && entity !== "partylists") return null;
  const valid = ids.filter((id) => Number.isFinite(id));
  if (!valid.length) return null;
  const where = entity === "positions" ? { positionId: { in: valid } } : { partylistId: { in: valid } };
  const inUse = await prisma.candidate.groupBy({
    by: [entity === "positions" ? "positionId" : "partylistId"],
    where,
    _count: { _all: true },
  });
  if (!inUse.length) return null;
  const label = entity === "positions" ? "position" : "partylist";
  const total = inUse.reduce((sum, row: any) => sum + (row._count?._all ?? 0), 0);
  const names = await delegate(entity).findMany({ where: { id: { in: valid } }, select: { name: true } });
  const listed = names.map((r: any) => r.name).filter(Boolean).join(", ");
  return `Cannot delete: ${total} candidate(s) are still assigned to this ${label}${listed ? ` (${listed})` : ""}. Remove or reassign them first.`;
}

async function handleStats() {
  const [positions, candidates, partylists, sections, users, votes, auditLogs, securityEvents] = await Promise.all([
    prisma.position.count(), prisma.candidate.count(), prisma.partylist.count(),
    prisma.section.count(), prisma.user.count(), prisma.vote.count(),
    prisma.auditLog.count(), prisma.securityEvent.count(),
  ]);
  return NextResponse.json({
    success: true,
    data: { positions, candidates, partylists, sections, users, votes, auditLogs, securityEvents, settings: await getSwitch() },
  });
}

async function handleResults() {
  const [positions, counts, totalVotes] = await Promise.all([
    prisma.position.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        candidates: {
          orderBy: { name: "asc" },
          include: { partylist: true },
        },
      },
    }),
    prisma.voteCount.findMany({ select: { candidateId: true, voteCount: true } }),
    prisma.vote.count(),
  ]);

  const byCandidate = new Map<number, number>();
  for (const c of counts) byCandidate.set(c.candidateId, c.voteCount ?? 0);

  /* Every candidate is listed, including those with zero votes, and the
     winning badge follows the highest count per position (ties all win). */
  const data = positions.map((p) => {
    const rows = p.candidates.map((c) => ({
      candidateId: c.id,
      name: c.name,
      partylist: c.partylist?.name || null,
      partylistColor: c.partylist?.badgeColor || "#1e40af",
      partylistTextColor: c.partylist?.badgeTextColor || "#ffffff",
      imagePath: c.imagePath || null,
      votes: byCandidate.get(c.id) ?? 0,
    }));
    rows.sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name));
    const max = rows.reduce((m, r) => Math.max(m, r.votes), 0);
    return {
      positionId: p.id,
      position: p.name,
      candidates: rows.map((r) => ({ ...r, isWinning: max > 0 && r.votes === max })),
    };
  });

  return NextResponse.json({ success: true, data, totalVotes });
}

/* Vote Lookup, the way the old admin screens did it: list the sections with a
   voter count, search voters by name or email, list one section's voters and
   show the picks of one ballot. */
async function handleVoteLookup(req: Request) {
  const url = new URL(req.url);
  const mode = url.searchParams.get("mode") || "search";

  if (mode === "sections") {
    const [sections, counts] = await Promise.all([
      prisma.section.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
      prisma.vote.groupBy({ by: ["sectionId"], _count: { _all: true } }),
    ]);
    const bySection = new Map<number, number>();
    for (const c of counts) if (c.sectionId != null) bySection.set(c.sectionId, c._count?._all ?? 0);
    return NextResponse.json({
      success: true,
      data: sections.map((s) => ({ id: s.id, name: s.name, voterCount: bySection.get(s.id) ?? 0 })),
    });
  }

  if (mode === "detail") {
    const voterId = url.searchParams.get("voter_id") || "";
    if (!voterId)
      return NextResponse.json({ success: false, error: "Missing voter ID" }, { status: 422 });
    const vote = await prisma.vote.findFirst({
      where: { voterIdentifier: voterId },
      include: {
        details: {
          include: {
            position: { select: { name: true, sortOrder: true } },
            candidate: { include: { partylist: true } },
          },
        },
      },
    });
    if (!vote) return NextResponse.json({ success: false, error: "Vote not found" }, { status: 404 });
    const positions = vote.details
      .slice()
      .sort((a, b) => (a.position?.sortOrder ?? 0) - (b.position?.sortOrder ?? 0))
      .map((d) => ({
        positionId: d.positionId,
        positionName: d.position?.name || "-",
        candidateName: d.candidate?.name || "-",
        imagePath: d.candidate?.imagePath || null,
        partylistName: d.candidate?.partylist?.name || null,
        partylistColor: d.candidate?.partylist?.badgeColor || "#1e40af",
        partylistTextColor: d.candidate?.partylist?.badgeTextColor || "#ffffff",
      }));
    return NextResponse.json({
      success: true,
      data: {
        voterIdentifier: vote.voterIdentifier,
        voterName: vote.voterName || "Unknown",
        email: vote.email || "-",
        votedAt: vote.votedAt ? new Date(vote.votedAt).toLocaleString() : "-",
        positions,
      },
    });
  }

  const q = (url.searchParams.get("q") || "").trim();
  const sectionId = Number(url.searchParams.get("section_id") || 0);

  if (sectionId > 0) {
    const votes = await prisma.vote.findMany({
      where: { sectionId },
      orderBy: { voterName: "asc" },
    });
    return NextResponse.json({
      success: true,
      data: votes.map((v) => ({
        voterIdentifier: v.voterIdentifier,
        voterName: v.voterName || "Unknown",
        email: v.email || "-",
        votedAt: v.votedAt ? new Date(v.votedAt).toLocaleString() : "-",
      })),
    });
  }

  if (q.length < 2) return NextResponse.json({ success: true, data: [] });
  const votes = await prisma.vote.findMany({
    where: { OR: [{ voterName: { contains: q } }, { email: { contains: q } }] },
    orderBy: { votedAt: "desc" },
    take: 20,
  });
  return NextResponse.json({
    success: true,
    data: votes.map((v) => ({
      voterIdentifier: v.voterIdentifier,
      voterName: v.voterName || "Unknown",
      email: v.email || "-",
      votedAt: v.votedAt ? new Date(v.votedAt).toLocaleString() : "-",
    })),
  });
}

async function handleLogs() {
  const [auditLogs, securityEvents] = await Promise.all([
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200, include: { admin: { select: { username: true, name: true } } } }),
    prisma.securityEvent.findMany({ orderBy: { createdAt: "desc" }, take: 200, include: { admin: { select: { username: true, name: true } } } }),
  ]);
  return NextResponse.json({
    success: true,
    data: {
      auditLogs: auditLogs.map((r) => ({ ...r, id: r.id.toString() })),
      securityEvents: securityEvents.map((r) => ({ ...r, id: r.id.toString() })),
    },
  });
}

async function handleSessions() {
  const rows = await prisma.sessionRow.findMany({ orderBy: { lastActivity: "desc" }, take: 200 });
  return NextResponse.json({
    success: true,
    data: rows.map((r) => {
      let meta: any = {};
      try { meta = JSON.parse(r.payload || "{}"); } catch {}
      return {
        id: r.id,
        userType: r.userType,
        userId: r.userId,
        ip: r.ip,
        userAgent: r.userAgent,
        lastActivity: new Date(r.lastActivity * 1000).toISOString(),
        voter: meta.guest
          ? `Guest (${meta.username || "guest"})`
          : meta.name || meta.username || null,
        host: meta.username || null,
      };
    }),
  });
}

export async function GET(req: Request, ctx: { params: Promise<{ parts: string[] }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ success: false, error: "Admin login required" }, { status: 401 });
  const seg = (await ctx.params).parts[0];
  const perms = await adminPermissions(admin.userId);
  const isSuper = admin.role === "superadmin";
  try {
    /* Accounts, audit logs and sessions are permission-gated on the server too,
       so hiding a menu item is not the only thing stopping access. */
    if (seg === "users" && accountAccess(admin.role, perms) === "none")
      return NextResponse.json({ success: false, error: "You are not allowed to manage accounts" }, { status: 403 });
    if (seg === "logs" && !isSuper && !perms.canManageAuditLogs)
      return NextResponse.json({ success: false, error: "You are not allowed to view audit logs" }, { status: 403 });
    if (seg === "sessions" && !isSuper && !perms.canManageSessions)
      return NextResponse.json({ success: false, error: "You are not allowed to manage sessions" }, { status: 403 });
    if (seg === "stats") return await handleStats();
    if (seg === "results") return await handleResults();
    if (seg === "votes") return await handleVoteLookup(req);
    if (seg === "logs") return await handleLogs();
    if (seg === "sessions") return await handleSessions();
    if (seg === "settings") return NextResponse.json({ success: true, data: await getSwitch() });
    if ((ENTITIES as readonly string[]).includes(seg)) {
      if (seg === "users") {
        const access = accountAccess(admin.role, perms);
        return NextResponse.json({
          success: true,
          data: await listEntity("users", access, admin.userId),
          access,
          meId: admin.userId,
        });
      }
      return NextResponse.json({ success: true, data: await listEntity(seg as Entity) });
    }
    return NextResponse.json({ success: false, error: "Unknown admin endpoint" }, { status: 404 });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e?.message || "Request failed" }, { status: 500 });
  }
}

export async function POST(req: Request, ctx: { params: Promise<{ parts: string[] }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ success: false, error: "Admin login required" }, { status: 401 });
  const seg = (await ctx.params).parts[0];
  const body = await req.json().catch(() => ({}));
  const perms = await adminPermissions(admin.userId);
  const isSuper = admin.role === "superadmin";
  try {
    if (seg === "users" && accountAccess(admin.role, perms) === "none")
      return NextResponse.json({ success: false, error: "You are not allowed to manage accounts" }, { status: 403 });
    if (seg === "logs" && !isSuper && !perms.canManageAuditLogs)
      return NextResponse.json({ success: false, error: "You are not allowed to manage audit logs" }, { status: 403 });
    if (seg === "sessions" && !isSuper && !perms.canManageSessions)
      return NextResponse.json({ success: false, error: "You are not allowed to manage sessions" }, { status: 403 });
    if (seg === "settings" && !isSuper && !perms.canManageVote)
      return NextResponse.json({ success: false, error: "You are not allowed to change voting controls" }, { status: 403 });
    /* Positions, candidates, partylists and sections are the election info the
       old dashboard gated behind can_edit_info. An account without it sees the
       lists read-only, so the write endpoint refuses instead of relying on the
       hidden buttons. */
    if (
      (seg === "positions" || seg === "candidates" || seg === "partylists" || seg === "sections") &&
      !isSuper &&
      !perms.canEditInfo
    )
      return NextResponse.json(
        { success: false, error: "You do not have permission to edit election information" },
        { status: 403 },
      );
    if (seg === "settings") {
      const patch: any = {};
      for (const k of ["enable_vote", "enable_login", "enable_guest", "enable_site", "enable_test_vote"])
        if (body[k] !== undefined) patch[k] = body[k] ? 1 : 0;
      const before = await getSwitch();
      const next = await updateSwitch(patch);
      await audit(
        req,
        admin.userId,
        "UPDATE",
        "votingswitch",
        1,
        `Updated election switches ${JSON.stringify(patch)}`,
        before,
        next,
      );
      return NextResponse.json({ success: true, data: next });
    }
    if (seg === "verify-password") {
      const me = await getSessionUser();
      const password = String(body.password || "");
      if (!me || !password)
        return NextResponse.json({ success: false, error: "Password required" }, { status: 422 });
      const user = await prisma.user.findUnique({ where: { id: me.userId } });
      if (!user || !(await verifyPassword(password, user.password))) {
        await securityEvent(req, me.userId, "RESULTS_PASSWORD_FAILED", "Wrong password when showing results");
        return NextResponse.json({ success: false, error: "Incorrect password." }, { status: 401 });
      }
      return NextResponse.json({ success: true });
    }
    if (seg === "sessions" && body.action === "revoke" && body.id) {
      await prisma.sessionRow.delete({ where: { id: String(body.id) } }).catch(() => {});
      await audit(req, admin.userId, "DELETE", "sessions", String(body.id), "Revoked a session");
      return NextResponse.json({ success: true });
    }
    if (seg === "sessions" && body.action === "revoke-all") {
      const gone = await prisma.sessionRow.deleteMany({});
      await audit(req, admin.userId, "DELETE", "sessions", null, `Revoked all sessions (${gone.count})`);
      return NextResponse.json({ success: true, count: gone.count });
    }
    if (seg === "results" && body.action === "delete-all") {
      if (admin.role !== "superadmin")
        return NextResponse.json({ success: false, error: "Only superadmin can delete election data" }, { status: 403 });
      /* Results are read from vote_counts, which is only kept in step by the MySQL
         triggers on vote_details. A cascading delete of votes does NOT fire those
         triggers, so the tally survived and looked stale after a refresh. The old
         ResultsController cleared both tables; do the same here. */
      const before = await prisma.vote.count();
      await prisma.voteDetail.deleteMany({});
      await prisma.vote.deleteMany({});
      await prisma.voteCount.deleteMany({});
      await audit(req, admin.userId, "CLEAR", "votes", null, `Deleted all election votes (${before})`);
      return NextResponse.json({ success: true });
    }
    if (seg === "logs" && body.action === "clear") {
      await prisma.auditLog.deleteMany({});
      return NextResponse.json({ success: true });
    }
    if (!(ENTITIES as readonly string[]).includes(seg))
      return NextResponse.json({ success: false, error: "Unknown admin endpoint" }, { status: 404 });

    const entity = seg as Entity;
    const d = delegate(entity);
    /* Account rules from the old AccountController: only a superadmin may add
       or delete accounts, a manager may edit but never a superadmin row, and a
       password-only admin may change nothing but the password of a voter
       account (or its own). */
    const access = entity === "users" ? accountAccess(admin.role, perms) : "full";
    if (entity === "users") {
      const targetId = body.id ? Number(body.id) : null;
      const target = targetId ? await prisma.user.findUnique({ where: { id: targetId } }).catch(() => null) : null;
      if ((body.action === "delete" || body.action === "bulk-delete") && access !== "full")
        return NextResponse.json({ success: false, error: "Only a superadmin can delete accounts" }, { status: 403 });
      if (body.action === "delete" && Number(body.id) === admin.userId)
        return NextResponse.json({ success: false, error: "You cannot delete your own account" }, { status: 422 });
      if (body.action === "bulk-delete") {
        const ids = (body.ids || []).map(Number).filter(Boolean);
        if (ids.includes(admin.userId))
          return NextResponse.json({ success: false, error: "You cannot delete your own account" }, { status: 422 });
      }
      if (body.action !== "delete" && body.action !== "bulk-delete") {
        if (!targetId && access !== "full")
          return NextResponse.json({ success: false, error: "Only a superadmin can add accounts" }, { status: 403 });
        if (target && access === "manage" && target.role === "superadmin")
          return NextResponse.json({ success: false, error: "You cannot modify a superadmin account" }, { status: 403 });
        if (target && access === "password") {
          const own = target.id === admin.userId;
          if (target.role !== "voter" && !own)
            return NextResponse.json({ success: false, error: "You can only change voter passwords" }, { status: 403 });
          if (!own && !body.password)
            return NextResponse.json({ success: false, error: "Password is required" }, { status: 422 });
        }
        if (targetId === admin.userId) {
          if (body.enabled === false)
            return NextResponse.json({ success: false, error: "You cannot disable your own account" }, { status: 422 });
          if (target && body.role && body.role !== target.role)
            return NextResponse.json({ success: false, error: "You cannot change your own role" }, { status: 422 });
        }
      }
    }
    if (body.action === "reorder") {
      const order = (body.order || []).map((o: any) => ({ id: Number(o.id), sortOrder: Number(o.sortOrder) })).filter((o: any) => o.id);
      for (const o of order) await d.update({ where: { id: o.id }, data: { sortOrder: o.sortOrder } });
      await audit(req, admin.userId, "UPDATE", entity, order.map((o: any) => o.id).join(","), `Reordered ${entity}`);
      return NextResponse.json({ success: true });
    }
    if (body.action === "delete") {
      const blocked = await deleteBlocked(entity, [Number(body.id)]);
      if (blocked) return NextResponse.json({ success: false, error: blocked }, { status: 409 });
      const before = await d.findUnique({ where: { id: Number(body.id) } }).catch(() => null);
      await d.delete({ where: { id: Number(body.id) } });
      await audit(req, admin.userId, "DELETE", entity, body.id, `Deleted ${entity} ${body.id}`, describe(before), null);
      return NextResponse.json({ success: true });
    }
    if (body.action === "bulk-delete") {
      const ids = (body.ids || []).map(Number).filter(Boolean);
      const blocked = await deleteBlocked(entity, ids);
      if (blocked) return NextResponse.json({ success: false, error: blocked }, { status: 409 });
      const before = await d.findMany({ where: { id: { in: ids } } }).catch(() => []);
      await d.deleteMany({ where: { id: { in: ids } } });
      await audit(
        req,
        admin.userId,
        "DELETE",
        entity,
        ids.join(","),
        `Deleted ${entity} ${ids.join(", ")}`,
        before.map(describe),
        null,
      );
      return NextResponse.json({ success: true });
    }
    const id = body.id ? Number(body.id) : undefined;
    /* Required fields, checked on the server as well as in the modal: a record
       can never be saved half filled. */
    if (entity !== "users") {
      const name = body.name === undefined ? undefined : String(body.name).trim();
      if ((!id && !name) || (id && name === ""))
        return NextResponse.json({ success: false, error: "Name is required" }, { status: 422 });
      if (entity === "candidates" && !id && !Number(body.positionId))
        return NextResponse.json({ success: false, error: "Position is required" }, { status: 422 });
    }
    let data = clean(entity, body, !!id);
    /* A password-only admin sends exactly one thing: the new password. */
    if (entity === "users" && access === "password") {
      data = {};
      if (body.password) data._password = String(body.password);
      if (!data._password)
        return NextResponse.json({ success: false, error: "Password is required" }, { status: 422 });
    }
    const pw = data._password;
    delete data._password;
    if (pw) data.password = await hashPassword(pw);
    /* Only one default winner per position: marking this candidate clears the
       flag on the others in the same position, so the ballot lock is never
       ambiguous. */
    if (entity === "candidates" && data.isDefaultWinner === true) {
      const posId = data.positionId ?? (id ? (await d.findUnique({ where: { id } }))?.positionId : null);
      if (posId)
        await d.updateMany({
          where: { positionId: Number(posId), isDefaultWinner: true, ...(id ? { id: { not: id } } : {}) },
          data: { isDefaultWinner: false },
        });
    }
    const before = id ? await d.findUnique({ where: { id } }).catch(() => null) : null;
    const row = id ? await d.update({ where: { id }, data }) : await d.create({ data });
    const label = row.name ?? row.username ?? row.id;
    await audit(
      req,
      admin.userId,
      id ? "UPDATE" : "CREATE",
      entity,
      row.id,
      `${id ? "Updated" : "Created"} ${entity} ${label}`,
      id ? describe(before) : null,
      describe(row),
    );
    const { password, ...safe } = row as any;
    return NextResponse.json({ success: true, data: safe });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e?.message || "Save failed" }, { status: 422 });
  }
}
