const prisma = require("../config/prisma");
const env = require("../config/env");
const { sendMail } = require("../services/mailService");

const STATUS_ZA_PRIKAZ = ["pending", "accepted", "declined"];

function memberJson(m) {
  return {
    id: m.id,
    status: m.invitation_status,
    user: m.users
      ? {
          id: m.users.id,
          firstName: m.users.first_name,
          lastName: m.users.last_name,
          email: m.users.email,
        }
      : null,
  };
}

// ---------- Predsjednik ----------

// GET /api/conferences/:conferenceId/invitations
exports.listForConference = async (req, res) => {
  try {
    const members = await prisma.committee_members.findMany({
      where: { conference_id: req.conferenceId },
      include: { users: true },
      orderBy: { id: "asc" },
    });
    res.json(members.map(memberJson));
  } catch (error) {
    console.error("Greška pri dohvatu pozivnica:", error);
    res.status(500).json({ error: "Greška pri dohvatu pozivnica." });
  }
};

// POST /api/conferences/:conferenceId/invitations  { email | userId }
exports.create = async (req, res) => {
  try {
    const { email, userId } = req.body || {};

    const target = userId
      ? await prisma.users.findUnique({ where: { id: Number(userId) } })
      : email
        ? await prisma.users.findUnique({ where: { email: String(email).toLowerCase().trim() } })
        : null;
    if (!target) {
      return res.status(404).json({ error: "Korisnik s tom e-poštom nije registriran u sustavu." });
    }
    if (target.is_active === false) {
      return res.status(400).json({ error: "Korisnički račun je deaktiviran." });
    }

    const conference = await prisma.conferences.findUnique({ where: { id: req.conferenceId } });
    if (!conference) return res.status(404).json({ error: "Konferencija nije pronađena." });

    const [existing, alreadyReviewer] = await Promise.all([
      prisma.committee_members.findFirst({
        where: { conference_id: req.conferenceId, user_id: target.id },
      }),
      prisma.conference_roles.findFirst({
        where: { conference_id: req.conferenceId, user_id: target.id, role: "reviewer" },
      }),
    ]);

    if (alreadyReviewer || (existing && existing.invitation_status === "accepted")) {
      return res.status(409).json({ error: "Korisnik je već recenzent na ovoj konferenciji." });
    }
    if (existing && existing.invitation_status === "pending") {
      return res.status(409).json({ error: "Korisnik je već pozvan, čeka se odgovor." });
    }

    // odbijena pozivnica može se ponoviti
    const member = existing
      ? await prisma.committee_members.update({
          where: { id: existing.id },
          data: { invitation_status: "pending" },
          include: { users: true },
        })
      : await prisma.committee_members.create({
          data: {
            conference_id: req.conferenceId,
            user_id: target.id,
            invitation_status: "pending",
          },
          include: { users: true },
        });

    await sendMail({
      to: target.email,
      subject: `Poziv u programski odbor: ${conference.name}`,
      text:
        `Poštovani/a ${target.first_name},\n\n` +
        `pozvani ste da budete recenzent na konferenciji "${conference.name}".\n` +
        `Poziv možete prihvatiti ili odbiti na: ${env.APP_URL}/korisnik/pozivnice\n\n` +
        `KonfTrack`,
    });

    res.status(201).json(memberJson(member));
  } catch (error) {
    console.error("Greška pri slanju pozivnice:", error);
    res.status(500).json({ error: "Greška pri slanju pozivnice." });
  }
};

// DELETE /api/conferences/:conferenceId/invitations/:invitationId  (povlačenje pozivnice na čekanju)
exports.cancel = async (req, res) => {
  try {
    const id = Number(req.params.invitationId);
    if (!Number.isInteger(id)) return res.status(400).json({ error: "Neispravan ID pozivnice." });

    const member = await prisma.committee_members.findUnique({ where: { id } });
    if (!member || member.conference_id !== req.conferenceId) {
      return res.status(404).json({ error: "Pozivnica nije pronađena." });
    }
    if (member.invitation_status !== "pending") {
      return res.status(409).json({ error: "Povući se mogu samo pozivnice na čekanju." });
    }

    await prisma.committee_members.delete({ where: { id } });
    res.status(204).end();
  } catch (error) {
    console.error("Greška pri povlačenju pozivnice:", error);
    res.status(500).json({ error: "Greška pri povlačenju pozivnice." });
  }
};

// ---------- Pozvani korisnik ----------

// GET /api/me/invitations
exports.listMine = async (req, res) => {
  try {
    const members = await prisma.committee_members.findMany({
      where: { user_id: req.user.id, invitation_status: { in: STATUS_ZA_PRIKAZ } },
      include: { conferences: { select: { id: true, name: true, location: true } } },
      orderBy: { id: "desc" },
    });
    res.json(
      members.map((m) => ({
        id: m.id,
        status: m.invitation_status,
        conference: m.conferences,
      })),
    );
  } catch (error) {
    console.error("Greška pri dohvatu pozivnica:", error);
    res.status(500).json({ error: "Greška pri dohvatu pozivnica." });
  }
};

async function respond(req, res, accept) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: "Neispravan ID pozivnice." });

    const member = await prisma.committee_members.findUnique({ where: { id } });
    // tuđa pozivnica se ne otkriva: isti odgovor kao da ne postoji
    if (!member || member.user_id !== req.user.id) {
      return res.status(404).json({ error: "Pozivnica nije pronađena." });
    }
    if (member.invitation_status !== "pending") {
      return res.status(409).json({ error: "Na ovu pozivnicu već ste odgovorili." });
    }

    await prisma.$transaction(async (tx) => {
      await tx.committee_members.update({
        where: { id },
        data: { invitation_status: accept ? "accepted" : "declined" },
      });
      // uloga recenzenta dodjeljuje se tek prihvaćanjem
      if (accept) {
        await tx.conference_roles.upsert({
          where: {
            user_id_conference_id_role: {
              user_id: req.user.id,
              conference_id: member.conference_id,
              role: "reviewer",
            },
          },
          update: {},
          create: { user_id: req.user.id, conference_id: member.conference_id, role: "reviewer" },
        });
      }
    });

    res.json({ id, status: accept ? "accepted" : "declined" });
  } catch (error) {
    console.error("Greška pri odgovoru na pozivnicu:", error);
    res.status(500).json({ error: "Greška pri odgovoru na pozivnicu." });
  }
}

exports.accept = (req, res) => respond(req, res, true);
exports.decline = (req, res) => respond(req, res, false);
