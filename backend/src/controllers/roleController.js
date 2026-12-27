const prisma = require("../config/prisma");
const roleService = require("../services/roleService");

function roleJson(r) {
  return {
    id: r.id,
    role: r.role,
    createdAt: r.created_at,
    user: {
      id: r.users.id,
      firstName: r.users.first_name,
      lastName: r.users.last_name,
      email: r.users.email,
    },
  };
}

// GET /api/conferences/:conferenceId/roles
exports.list = async (req, res) => {
  try {
    const roles = await prisma.conference_roles.findMany({
      where: { conference_id: req.conferenceId },
      include: { users: true },
      orderBy: [{ role: "asc" }, { id: "asc" }],
    });
    res.json(roles.map(roleJson));
  } catch (error) {
    console.error("Greška pri dohvatu uloga:", error);
    res.status(500).json({ error: "Greška pri dohvatu uloga." });
  }
};

// POST /api/conferences/:conferenceId/roles  { userId | email, role }
exports.assign = async (req, res) => {
  try {
    const { userId, email, role } = req.body || {};

    if (!roleService.CONFERENCE_ROLES.includes(role)) {
      return res.status(400).json({ error: "Nepoznata uloga." });
    }
    // Recenzenti se pozivaju pozivnicom (POST /api/conferences/:id/invitations),
    // a ulogu dobivaju tek kad pozivnicu prihvate
    if (role === "reviewer") {
      return res.status(400).json({ error: "Recenzenta treba pozvati pozivnicom." });
    }
    // Predsjednika imenuje samo administrator
    if (role === "chair" && !req.user.isAdmin) {
      return res
        .status(403)
        .json({ error: "Predsjednika programskog odbora imenuje administrator." });
    }

    const target = userId
      ? await prisma.users.findUnique({ where: { id: Number(userId) } })
      : email
        ? await prisma.users.findUnique({ where: { email: String(email).toLowerCase().trim() } })
        : null;
    if (!target) return res.status(404).json({ error: "Korisnik nije pronađen." });
    if (target.is_active === false) {
      return res.status(400).json({ error: "Korisnički račun je deaktiviran." });
    }

    const conference = await prisma.conferences.findUnique({ where: { id: req.conferenceId } });
    if (!conference) return res.status(404).json({ error: "Konferencija nije pronađena." });

    const created = await prisma.$transaction(async (tx) => {
      const record = await tx.conference_roles.upsert({
        where: {
          user_id_conference_id_role: {
            user_id: target.id,
            conference_id: req.conferenceId,
            role,
          },
        },
        update: {},
        create: {
          user_id: target.id,
          conference_id: req.conferenceId,
          role,
          assigned_by: req.user.id,
        },
        include: { users: true },
      });
      // chair_id ostaje usklađen jer ga koristi ostatak sustava
      if (role === "chair") {
        await tx.conferences.update({
          where: { id: req.conferenceId },
          data: { chair_id: target.id },
        });
      }
      return record;
    });

    res.status(201).json(roleJson(created));
  } catch (error) {
    console.error("Greška pri dodjeli uloge:", error);
    res.status(500).json({ error: "Greška pri dodjeli uloge." });
  }
};

// DELETE /api/conferences/:conferenceId/roles/:roleId
exports.revoke = async (req, res) => {
  try {
    const roleId = Number(req.params.roleId);
    if (!Number.isInteger(roleId)) return res.status(400).json({ error: "Neispravan ID uloge." });

    const record = await prisma.conference_roles.findUnique({ where: { id: roleId } });
    // Uloga mora pripadati konferenciji iz rute, inače bi chair jedne konferencije brisao tuđe uloge
    if (!record || record.conference_id !== req.conferenceId) {
      return res.status(404).json({ error: "Uloga nije pronađena." });
    }
    if (record.role === "chair" && !req.user.isAdmin) {
      return res.status(403).json({ error: "Ulogu predsjednika uklanja administrator." });
    }

    await prisma.$transaction(async (tx) => {
      await tx.conference_roles.delete({ where: { id: roleId } });
      if (record.role === "reviewer") {
        await tx.committee_members.deleteMany({
          where: { conference_id: req.conferenceId, user_id: record.user_id },
        });
      }
      if (record.role === "chair") {
        await tx.conferences.updateMany({
          where: { id: req.conferenceId, chair_id: record.user_id },
          data: { chair_id: null },
        });
      }
    });

    res.status(204).end();
  } catch (error) {
    console.error("Greška pri uklanjanju uloge:", error);
    res.status(500).json({ error: "Greška pri uklanjanju uloge." });
  }
};
