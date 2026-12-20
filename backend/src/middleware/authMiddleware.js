const { verifyToken } = require("../services/tokenService");
const prisma = require("../config/prisma");

// Provjerava token, učitava korisnika iz baze i odbija deaktivirane račune.
// Stanje računa čita se pri svakom zahtjevu pa deaktivacija vrijedi odmah,
// a ne tek kad istekne već izdani token.
async function requireLogin(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const bearer = header.startsWith("Bearer ") ? header.slice(7) : null;
    const token = bearer || req.session.token;

    const payload = token ? verifyToken(token) : null;
    const wantsJson = Boolean(bearer) || req.originalUrl.startsWith("/api");

    if (!payload) {
      if (wantsJson) return res.status(401).json({ error: "Neautoriziran pristup." });
      return res.redirect("/login");
    }

    const user = await prisma.users.findUnique({
      where: { id: Number(payload.sub) },
      select: { id: true, is_admin: true, is_active: true },
    });

    if (!user) {
      if (wantsJson) return res.status(401).json({ error: "Neautoriziran pristup." });
      return res.redirect("/login");
    }

    if (user.is_active === false) {
      if (wantsJson) return res.status(403).json({ error: "Korisnički račun je deaktiviran." });
      return req.session.destroy(() => {
        res.clearCookie("konftrack.sid");
        res.redirect("/login");
      });
    }

    req.userId = user.id;
    req.user = { id: user.id, isAdmin: Boolean(user.is_admin) };
    next();
  } catch (error) {
    console.error("Greška pri provjeri prijave:", error);
    res.status(500).json({ error: "Greška pri provjeri prijave." });
  }
}

module.exports = requireLogin;
