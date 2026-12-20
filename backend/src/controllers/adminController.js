const prisma = require("../config/prisma");

function userJson(u) {
  return {
    id: u.id,
    email: u.email,
    firstName: u.first_name,
    lastName: u.last_name,
    institution: u.institution || "",
    orcidId: u.orcid,
    isAdmin: Boolean(u.is_admin),
    isActive: u.is_active !== false,
    createdAt: u.created_at,
  };
}

// GET /api/admin/users?search=&page=1
exports.listUsers = async (req, res) => {
  try {
    const search = String(req.query.search || "").trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = 50;

    const where = search
      ? {
          OR: [
            { email: { contains: search, mode: "insensitive" } },
            { first_name: { contains: search, mode: "insensitive" } },
            { last_name: { contains: search, mode: "insensitive" } },
            { orcid: { contains: search } },
          ],
        }
      : {};

    const [total, users] = await Promise.all([
      prisma.users.count({ where }),
      prisma.users.findMany({
        where,
        orderBy: { id: "asc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    res.json({ total, page, pageSize, users: users.map(userJson) });
  } catch (error) {
    console.error("Greška pri dohvatu korisnika:", error);
    res.status(500).json({ error: "Greška pri dohvatu korisnika." });
  }
};

async function setActive(req, res, active) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: "Neispravan ID korisnika." });
    if (id === req.user.id && !active) {
      return res.status(400).json({ error: "Ne možete deaktivirati vlastiti račun." });
    }

    const user = await prisma.users.findUnique({ where: { id } });
    if (!user) return res.status(404).json({ error: "Korisnik nije pronađen." });

    const updated = await prisma.users.update({ where: { id }, data: { is_active: active } });

    // Pri deaktivaciji opozivamo i refresh tokene
    if (!active) {
      await prisma.auth_tokens.updateMany({
        where: { user_id: id, type: "refresh", revoked_at: null },
        data: { revoked_at: new Date() },
      });
    }

    res.json(userJson(updated));
  } catch (error) {
    console.error("Greška pri promjeni statusa računa:", error);
    res.status(500).json({ error: "Greška pri promjeni statusa računa." });
  }
}

exports.deactivateUser = (req, res) => setActive(req, res, false);
exports.activateUser = (req, res) => setActive(req, res, true);

// PUT /api/admin/users/:id/admin  { isAdmin: boolean }
exports.setAdmin = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const isAdmin = req.body && req.body.isAdmin;
    if (!Number.isInteger(id) || typeof isAdmin !== "boolean") {
      return res.status(400).json({ error: "Neispravni podaci." });
    }
    if (id === req.user.id && !isAdmin) {
      return res.status(400).json({ error: "Ne možete sami sebi ukloniti ulogu administratora." });
    }

    const user = await prisma.users.findUnique({ where: { id } });
    if (!user) return res.status(404).json({ error: "Korisnik nije pronađen." });

    const updated = await prisma.users.update({ where: { id }, data: { is_admin: isAdmin } });
    res.json(userJson(updated));
  } catch (error) {
    console.error("Greška pri promjeni uloge administratora:", error);
    res.status(500).json({ error: "Greška pri promjeni uloge." });
  }
};
