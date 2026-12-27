const userModel = require("../models/userModel");
const roleService = require("./roleService");

// Podaci o korisniku koje očekuju dijelovi stranice (sidebar.ejs)
async function getViewUser(userId) {
  const user = await userModel.findUserById(userId);
  if (!user) return null;
  return {
    id: user.id,
    ime: user.firstName || "",
    prezime: user.lastName || "",
    ustanova: user.institution || "",
    email: user.email || "",
    orcidId: user.orcidId || null,
    isAdmin: user.isAdmin,
    isChair: await roleService.isChairOfAnyConference(user.id),
  };
}

module.exports = { getViewUser };
