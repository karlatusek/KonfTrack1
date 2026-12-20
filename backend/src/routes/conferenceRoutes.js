const express = require("express");
const router = express.Router();
const conferenceController = require("../controllers/conferenceController");
const roleController = require("../controllers/roleController");
const requireLogin = require("../middleware/authMiddleware");
const { requireConferenceRole } = require("../middleware/roleMiddleware");

// GET /api/conferences
// otvorene konferencije (javno, bez prijave)
router.get("/", conferenceController.getOpenConferences);

// Upravljanje ulogama na konferenciji (administrator ili predsjednik te konferencije)
router.get(
  "/:conferenceId/roles",
  requireLogin,
  requireConferenceRole("chair"),
  roleController.list,
);
router.post(
  "/:conferenceId/roles",
  requireLogin,
  requireConferenceRole("chair"),
  roleController.assign,
);
router.delete(
  "/:conferenceId/roles/:roleId",
  requireLogin,
  requireConferenceRole("chair"),
  roleController.revoke,
);

module.exports = router;
