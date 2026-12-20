const roleService = require("../services/roleService");

function deny(req, res, message) {
  if (req.originalUrl.startsWith("/api")) {
    return res.status(403).json({ error: message });
  }
  return res.status(403).send(message);
}

// Samo administrator platforme. Koristi se nakon requireLogin.
function requireAdmin(req, res, next) {
  if (!req.user || !req.user.isAdmin) return deny(req, res, "Potrebne su ovlasti administratora.");
  next();
}

// Korisnik mora imati jednu od navedenih uloga na konferenciji iz rute
// (:conferenceId ili :id). Administrator uvijek prolazi.
// Primjer: router.get("/:conferenceId/decisions", requireLogin, requireConferenceRole("chair"), ...)
function requireConferenceRole(...roles) {
  return async (req, res, next) => {
    try {
      const conferenceId = Number(req.params.conferenceId ?? req.params.id);
      if (!Number.isInteger(conferenceId)) {
        return res.status(400).json({ error: "Neispravan ID konferencije." });
      }
      const allowed = await roleService.hasConferenceRole(req.user, conferenceId, roles);
      if (!allowed) return deny(req, res, "Nemate ovlasti za ovu konferenciju.");
      req.conferenceId = conferenceId;
      next();
    } catch (error) {
      console.error("Greška pri provjeri uloge:", error);
      res.status(500).json({ error: "Greška pri provjeri ovlasti." });
    }
  };
}

// Korisnik mora biti predsjednik barem jedne konferencije (ili administrator)
async function requireAnyChair(req, res, next) {
  try {
    if (req.user.isAdmin || (await roleService.isChairOfAnyConference(req.user.id))) return next();
    return deny(req, res, "Potrebne su ovlasti predsjednika programskog odbora.");
  } catch (error) {
    console.error("Greška pri provjeri uloge:", error);
    res.status(500).json({ error: "Greška pri provjeri ovlasti." });
  }
}

module.exports = { requireAdmin, requireConferenceRole, requireAnyChair };
