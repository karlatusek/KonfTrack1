const express = require("express");
const router = express.Router();

const adminController = require("../controllers/adminController");
const requireLogin = require("../middleware/authMiddleware");
const userModel = require("../models/userModel");
const { requireAdmin, requireAnyChair } = require("../middleware/roleMiddleware");

// Stranice
router.get("/admin", requireLogin, requireAdmin, async (req, res) => {
  const user = await userModel.findUserById(req.userId);
  res.render("admin", {
    korisnik: {
      ime: user.firstName,
      prezime: user.lastName,
      ustanova: user.institution || "",
      isAdmin: true,
    },
    aktivno: "admin",
  });
});
router.get("/ppo", requireLogin, requireAnyChair, (req, res) => res.render("ppo"));

/**
 * @openapi
 * /api/admin/users:
 *   get:
 *     summary: Popis korisnika (samo administrator)
 *     tags: [Admin]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: search, schema: { type: string } }
 *       - { in: query, name: page, schema: { type: integer } }
 *     responses:
 *       200: { description: Popis korisnika }
 *       403: { description: Nije administrator }
 */
router.get("/api/admin/users", requireLogin, requireAdmin, adminController.listUsers);

/**
 * @openapi
 * /api/admin/users/{id}/deactivate:
 *   patch:
 *     summary: Deaktivacija korisničkog računa
 *     tags: [Admin]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Deaktivirani korisnik }
 *       403: { description: Nije administrator }
 */
router.patch(
  "/api/admin/users/:id/deactivate",
  requireLogin,
  requireAdmin,
  adminController.deactivateUser,
);
router.patch(
  "/api/admin/users/:id/activate",
  requireLogin,
  requireAdmin,
  adminController.activateUser,
);
router.put("/api/admin/users/:id/admin", requireLogin, requireAdmin, adminController.setAdmin);

module.exports = router;
