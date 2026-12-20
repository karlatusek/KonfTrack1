const prisma = require("../config/prisma");

// Uloge koje se dodjeljuju po konferenciji. Administrator je globalna uloga (users.is_admin).
const CONFERENCE_ROLES = ["chair", "reviewer", "author"];

// Uloge koje smije dodjeljivati predsjednik programskog odbora (chair dodjeljuje samo administrator)
const CHAIR_ASSIGNABLE = ["reviewer", "author"];

// Skup uloga korisnika na jednoj konferenciji.
// Autorom se smatra i svatko tko ima rad na toj konferenciji.
async function getRolesOnConference(userId, conferenceId) {
  const roles = new Set();

  const [conference, explicit, authored] = await Promise.all([
    prisma.conferences.findUnique({ where: { id: conferenceId }, select: { chair_id: true } }),
    prisma.conference_roles.findMany({
      where: { user_id: userId, conference_id: conferenceId },
      select: { role: true },
    }),
    prisma.papers.findFirst({
      where: {
        conference_id: conferenceId,
        OR: [
          { created_by: userId },
          { paper_authors_paper_authors_paper_idTopapers: { some: { user_id: userId } } },
        ],
      },
      select: { id: true },
    }),
  ]);

  if (conference && conference.chair_id === userId) roles.add("chair");
  explicit.forEach((r) => roles.add(r.role));
  if (authored) roles.add("author");

  return roles;
}

async function hasConferenceRole(user, conferenceId, allowedRoles) {
  if (user.isAdmin) return true;
  const roles = await getRolesOnConference(user.id, conferenceId);
  return allowedRoles.some((r) => roles.has(r));
}

async function isChairOfAnyConference(userId) {
  const [byColumn, byRole] = await Promise.all([
    prisma.conferences.count({ where: { chair_id: userId } }),
    prisma.conference_roles.count({ where: { user_id: userId, role: "chair" } }),
  ]);
  return byColumn + byRole > 0;
}

// Sve uloge korisnika (za /api/me)
async function getUserRoles(userId) {
  const [user, explicit, chaired, authored] = await Promise.all([
    prisma.users.findUnique({ where: { id: userId }, select: { is_admin: true } }),
    prisma.conference_roles.findMany({
      where: { user_id: userId },
      include: { conferences: { select: { id: true, name: true } } },
    }),
    prisma.conferences.findMany({
      where: { chair_id: userId },
      select: { id: true, name: true },
    }),
    prisma.papers.findMany({
      where: {
        OR: [
          { created_by: userId },
          { paper_authors_paper_authors_paper_idTopapers: { some: { user_id: userId } } },
        ],
      },
      select: { conferences: { select: { id: true, name: true } } },
    }),
  ]);

  const map = new Map(); // "confId:role" -> zapis
  const add = (conf, role) => {
    if (conf)
      map.set(`${conf.id}:${role}`, { conferenceId: conf.id, conferenceName: conf.name, role });
  };
  explicit.forEach((r) => add(r.conferences, r.role));
  chaired.forEach((c) => add(c, "chair"));
  authored.forEach((p) => add(p.conferences, "author"));

  return { isAdmin: Boolean(user && user.is_admin), conferences: [...map.values()] };
}

module.exports = {
  CONFERENCE_ROLES,
  CHAIR_ASSIGNABLE,
  getRolesOnConference,
  hasConferenceRole,
  isChairOfAnyConference,
  getUserRoles,
};
